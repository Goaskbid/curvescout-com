/* CurveScout post-deploy release gate (r125, owner mandate 7 Dec 2026, part O). Called by pass-status.mjs, which
   .github/workflows/cs-upload.yml runs right after every deploy and every 6 hours. Never throws.
   1. Offline gates on the deployed tree (site-gates.mjs).
   2. A multi-part release whose later parts arrived after the deploy started (zips left in the root): starts the
      upload job again so the missing parts are deployed now, not 6 hours later.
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
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(u, tries = 3) { for (let i = 0; i < tries; i++) { try { const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'cache-control': 'no-cache', 'user-agent': 'curvescout-release-gate' } }); return { status: r.status, text: r.status < 300 ? await r.text() : '' }; } catch (e) { await sleep(4000); } } return { status: 0, text: '' }; }
export async function run({ wait = true, commit = true } = {}) {
  let prevRep = {}; try { prevRep = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch {}
  const rep = { at: new Date().toISOString(), version: null, offline: {}, live: {}, actions: [], status: 'pass' };
  try {
    const V = (fs.readFileSync('sw.js', 'utf8').match(/const V = '([^']+)'/) || [])[1]; rep.version = V;
    let prev = {}; try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch {}
    /* 1 offline */
    const g = spawnSync(process.execPath, ['.github/scripts/site-gates.mjs', '.', '--json', '/tmp/site-gates.json'], { encoding: 'utf8', maxBuffer: 64 << 20 });
    let gj = {}; try { gj = JSON.parse(fs.readFileSync('/tmp/site-gates.json', 'utf8')); } catch {}
    const failed = Object.entries(gj.gates || {}).filter(([, v]) => v.failures.length).map(([k, v]) => ({ gate: k, failures: v.failures.length, first: v.failures.slice(0, 3) }));
    rep.offline = { exit: g.status, pages: gj.pages, indexable: gj.indexable, siteMiB: gj.siteMiB, failed };
    const coreBroken = failed.some(x => x.gate === '01-build');
    /* 2 parts left behind */
    const left = fs.readdirSync('.').filter(f => /\.zip$/i.test(f) && !/roads/i.test(f));
    if (left.length && process.env.GH_TOKEN) { try { sh('gh', ['workflow', 'run', 'cs-upload.yml', '--ref', 'main']); rep.actions.push('release parts still waiting (' + left.join(', ') + '): upload job started again'); } catch (e) { rep.actions.push('parts waiting, restart failed: ' + String(e.message).slice(0, 120)); } }
    /* 3 live */
    let liveV = null; const until = Date.now() + (wait ? 14 * 60e3 : 0);
    do { const r = await get(HOST + '/sw.js?gate=' + Date.now(), 1); liveV = (r.text.match(/const V = '([^']+)'/) || [])[1] || null; if (liveV === V || Date.now() > until) break; await sleep(30e3); } while (true);
    rep.live.versionServed = liveV; rep.live.versionMatches = liveV === V;
    const reg = JSON.parse(fs.readFileSync('data/index/site-counts.json', 'utf8'));
    const sm = (await get(HOST + '/sitemap.xml')).text; const parts = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    const sample = []; for (const p of parts.slice(0, 4)) { const t = (await get(p)).text; const locs = [...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]); if (locs.length) sample.push(locs[Math.floor(locs.length / 2)]); }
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
      for (let i = 0; i < 3; i++) { try { sh('git', ['push', '-q', 'origin', 'HEAD:main']); break; } catch { try { sh('git', ['pull', '-q', '--rebase', 'origin', 'main']); } catch {} } } } }
  } catch (e) { console.log('release gate: could not record', String(e.message).slice(0, 160)); }
  console.log('release gate', rep.status, rep.version, JSON.stringify({ offline: rep.offline.failed, live: rep.live.failed, actions: rep.actions }).slice(0, 1200));
  return rep;
}
if (import.meta.url === 'file://' + process.argv[1]) run({ wait: !process.argv.includes('--no-wait'), commit: !process.argv.includes('--no-commit') });
