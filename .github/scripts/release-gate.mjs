/* CurveScout post-deploy release gate (r125, owner mandate 7 Dec 2026, part O). Called by pass-status.mjs, which
   .github/workflows/cs-upload.yml runs right after every deploy and every 6 hours. Never throws.
   1. Offline gates on the deployed tree (site-gates.mjs).
   2. A multi-part release whose later parts arrived after the deploy started (GitHub's upload page saves every file
      as its own commit): the parts left in the root are deployed here and now, with the same limits as the upload
      job (site under 950 MiB, no file over 10 MB, core files present, workflow files never touched).
   2b. The sitemap is rebuilt from the deployed pages and committed (pushes made by the job itself start no other
      workflow, so the sitemap job would not run).
   3. Live check: waits until https://curvescout.com serves this version, then fetches the key pages and checks status,
      canonical, title, structured data, the registry count on the home page and a real 404.
   4. Writes ops/live-check.json (closed to crawlers by robots.txt) and commits it.
   5. Rolls back only when the site itself is broken: core files missing in the deployed tree, or the home page, app or
      service worker not answering 200 once the version is live. Rollback = git revert of the deploy commit, once per
      version. Everything else is reported, not reverted, and the owner is told in the delivery report.
   node .github/scripts/release-gate.mjs [--no-wait] [--no-commit]   (standalone run for a manual check) */
import fs from 'node:fs'; import { execFileSync, spawnSync } from 'node:child_process';
const HOST = process.env.CS_GATE_HOST || 'https://curvescout.com'; const OUT = 'ops/live-check.json';
const sh = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...o }).trim();
/* r133: the pull before a retry stashes the job's other uncommitted work (pass feed, status page) and lets our commit win a
   conflict on generated files (sitemaps, calendar pages); a half-done rebase is aborted so the next try starts clean.
   Before r133 a plain pull refused to run on the dirty tree, so when the sitemap workflow pushed first, nothing was pushed. */
const pullOver = () => { try { sh('git', ['-c', 'rebase.autoStash=true', 'pull', '-q', '--rebase', '-X', 'theirs', 'origin', 'main']); } catch (e) { try { sh('git', ['rebase', '--abort']); } catch {} throw e; } };
const push = () => { for (let i = 0; i < 4; i++) { try { sh('git', ['push', '-q', 'origin', 'HEAD:main']); return; } catch { try { pullOver(); } catch {} } } throw new Error('push failed'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(u, tries = 2) { for (let i = 0; i < tries; i++) { try { const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(15000), headers: { 'cache-control': 'no-cache', 'user-agent': 'curvescout-release-gate' } }); return { status: r.status, text: r.status < 300 ? await r.text() : '' }; } catch (e) { await sleep(4000); } } return { status: 0, text: '' }; }
export async function run({ wait = true, commit = true } = {}) {
  let prevRep = {}; try { prevRep = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch {}
  const rep = { at: new Date().toISOString(), version: null, offline: {}, live: {}, actions: [], status: 'pass' };
  try {
    const V = (fs.readFileSync('sw.js', 'utf8').match(/const V = '([^']+)'/) || [])[1]; rep.version = V;
    let prev = {}; try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch {}
    /* 2 parts left behind: deploy them now */
    const left = fs.readdirSync('.').filter(f => /\.zip$/i.test(f) && !/roads/i.test(f)).sort();
    if (left.length) { try {
        for (const z of left) sh('unzip', ['-tq', z]);
        for (const z of left) sh('unzip', ['-oq', z, '-x', '.github/workflows/*', '-d', '.']);
        const mib = +sh('sh', ['-c', 'du -sm --apparent-size --exclude=.git --exclude=inbox --exclude="*.zip" . | cut -f1']);
        const big = sh('sh', ['-c', "find . -path ./.git -prune -o -name '*.zip' -prune -o -type f -size +10M -print | head -1"]);
        const core = ['index.html', 'app.js', 'sw.js'].every(f => fs.existsSync(f) && fs.statSync(f).size > 0);
        if (mib >= 950 || big || !core) { sh('git', ['checkout', '--', '.']); sh('git', ['clean', '-fdq', '-e', '*.zip', '-e', 'inbox']); rep.actions.push('parts left behind NOT deployed: limits (site ' + mib + ' MiB, big file ' + (big || 'none') + ', core ' + core + ')'); }
        else { for (const z of left) { sh('git', ['rm', '-q', '--cached', z]); fs.rmSync(z); }
          sh('git', ['add', '-A']); const V2 = (fs.readFileSync('sw.js', 'utf8').match(/const V = '([^']+)'/) || [])[1]; rep.version = V2;
          sh('git', ['-c', 'user.name=curvescout-autopilot', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-qm', 'Autopilot: ' + V2 + ' (parts left behind: ' + left.join(', ') + ')']);
          push(); rep.actions.push('deployed parts left behind: ' + left.join(', ') + ' (site ' + mib + ' MiB)'); } }
      catch (e) { rep.actions.push('parts left behind, deploy failed: ' + String(e.message).slice(0, 160)); try { sh('git', ['checkout', '--', '.']); } catch {} } }
    /* 2a r131: the events calendar rebuilt on the deployed tree with today's date - removes pictures that fail the
       naming rule and pages of events that left the calendar (a release zip can add files, never delete them) */
    try { const r = await (await import('./events-build.mjs')).build('.', { stage: true }); if (r.changed) rep.actions.push('events calendar rebuilt (' + r.changed + ' files)'); }
    catch (e) { rep.actions.push('events rebuild failed: ' + String(e.message).slice(0, 160)); }
    /* 2b sitemap from the deployed pages */
    try { sh(process.execPath, ['.github/scripts/build-sitemap.mjs', '.']); sh(process.execPath, ['.github/scripts/build-sitemap.mjs', '.', '--check-only']);
      sh('git', ['add', '-A', '--', 'sitemap.xml', ':(glob)sitemap-*.xml', 'sitemap-state.json.gz']);
      let changed = true; try { sh('git', ['diff', '--cached', '--quiet']); changed = false; } catch {}
      if (changed) { sh('git', ['-c', 'user.name=curvescout-sitemap', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-qm', 'Sitemap: rebuilt after deployment (release gate)']); push(); rep.actions.push('sitemap rebuilt and published'); } }
    catch (e) { rep.actions.push('sitemap rebuild failed: ' + String(e.message).slice(0, 160)); try { sh('sh', ['-c', 'git checkout -- sitemap.xml sitemap-state.json.gz sitemap-*.xml']); } catch {} }
    /* 1 offline */
    const g = spawnSync(process.execPath, ['.github/scripts/site-gates.mjs', '.', '--json', '/tmp/site-gates.json'], { encoding: 'utf8', maxBuffer: 64 << 20 });
    let gj = {}; try { gj = JSON.parse(fs.readFileSync('/tmp/site-gates.json', 'utf8')); } catch {}
    const failed = Object.entries(gj.gates || {}).filter(([, v]) => v.failures.length).map(([k, v]) => ({ gate: k, failures: v.failures.length, first: v.failures.slice(0, 3) }));
    rep.offline = { exit: g.status, pages: gj.pages, indexable: gj.indexable, siteMiB: gj.siteMiB, failed };
    const coreBroken = failed.some(x => x.gate === '01-build');
    /* Thursday runway: warn four weeks before the last written edition */
    try { const th = JSON.parse(fs.readFileSync('data/thursday.json', 'utf8')); const last = (th.editions || []).slice(-1)[0];
      if (last && (Date.parse(last.date) - Date.now()) / 864e5 < 28) rep.actions.push('Thursday Ride: the last written edition is ' + last.date + ' - new editions are needed'); } catch {}
    /* 3 live */
    let liveV = null; const until = Date.now() + (wait ? 14 * 60e3 : 0);
    do { const r = await get(HOST + '/sw.js?gate=' + Date.now(), 1); liveV = (r.text.match(/const V = '([^']+)'/) || [])[1] || null; if (liveV === V || Date.now() > until) break; await sleep(30e3); } while (true);
    rep.live.versionServed = liveV; rep.live.versionMatches = liveV === V;
    const reg = JSON.parse(fs.readFileSync('data/index/site-counts.json', 'utf8'));
    /* sample pages from the sitemap just built here (the live one can lag a few minutes behind) */
    const sample = []; for (const f of fs.readdirSync('.').filter(f => /^sitemap-.*\.xml$/.test(f)).sort()) { const locs = [...fs.readFileSync(f, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]); if (locs.length) sample.push(locs[Math.floor(locs.length / 2)].replace('https://curvescout.com', HOST)); }
    const urls = [HOST + '/', HOST + '/facts.html', HOST + '/compare/', HOST + '/de/', HOST + '/rides.html', HOST + '/passes/', ...sample];
    const checks = [];
    for (const u of urls) { const r = await get(u); const c = { url: u, status: r.status };
      if (r.status === 200) { const can = (r.text.match(/<link rel="canonical" href="([^"]+)"/) || [])[1]; c.canonicalOk = can === u; c.title = !!(r.text.match(/<title>[^<]{10,}<\/title>/));
        c.jsonLd = [...r.text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].every(m => { try { JSON.parse(m[1]); return true; } catch { return false; } });
        if (u === HOST + '/') c.countOk = r.text.includes(reg.ridesInPlanner.toLocaleString('en-US')); }
      c.ok = r.status === 200 && c.canonicalOk !== false && c.title && c.jsonLd && c.countOk !== false; checks.push(c); }
    for (const [u, want] of [[HOST + '/app.js', 200], [HOST + '/sw.js', 200], [HOST + '/robots.txt', 200], [HOST + '/sitemap.xml', 200], [HOST + '/this-page-does-not-exist-' + Date.now() + '.html', 404]]) { const r = await get(u); checks.push({ url: u, status: r.status, ok: r.status === want }); }
    rep.live.checks = checks; rep.live.failed = checks.filter(c => !c.ok).map(c => c.url);
    const siteDown = rep.live.versionMatches && checks.filter(c => [HOST + '/', HOST + '/app.js', HOST + '/sw.js'].includes(c.url)).some(c => c.status !== 200);
    if (failed.length || rep.live.failed.length || !rep.live.versionMatches) rep.status = 'fail';
    /* 5 rollback, once per version, only for a broken site */
    if ((coreBroken || siteDown) && prev.rolledBack !== V) {
      try { const sha = sh('git', ['log', '-1', '--format=%H', '--grep=^Autopilot: ', '--since=4 hours ago']);
        if (sha) { sh('git', ['-c', 'user.name=curvescout-release-gate', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'revert', '--no-edit', sha]); rep.rolledBack = V; rep.actions.push('rolled back ' + sha.slice(0, 9) + ' (' + (coreBroken ? 'core files' : 'site not answering') + ')'); } }
      catch (e) { rep.actions.push('rollback failed: ' + String(e.message).slice(0, 160)); } }
    else if (prev.rolledBack) rep.rolledBack = prev.rolledBack;
  } catch (e) { rep.status = 'error'; rep.error = String(e && e.message || e).slice(0, 300); }
  /* 4 record */
  try { fs.mkdirSync('ops', { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(rep, null, 1));
    const dig = r => JSON.stringify([r.version, r.status, r.offline && r.offline.failed, r.live && r.live.failed, r.actions, r.rolledBack]);
    if (commit && dig(rep) !== dig(prevRep)) { sh('git', ['add', OUT]); try { sh('git', ['diff', '--cached', '--quiet']); } catch { sh('git', ['-c', 'user.name=curvescout-release-gate', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-qm', 'Release gate: ' + rep.status + ' ' + (rep.version || '')]);
      try { push(); } catch (e) { console.log('release gate: report not pushed:', String(e.message).slice(0, 120)); } } }
  } catch (e) { console.log('release gate: could not record', String(e.message).slice(0, 160)); }
  console.log('release gate', rep.status, rep.version, JSON.stringify({ offline: rep.offline.failed, live: rep.live.failed, actions: rep.actions }).slice(0, 1200));
  return rep;
}
if (import.meta.url === 'file://' + process.argv[1]) run({ wait: !process.argv.includes('--no-wait'), commit: !process.argv.includes('--no-commit') });
