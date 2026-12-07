/* CurveScout Thursday Ride publisher (r126). The Thursday pages are written in advance; this script decides, by the date
   in Zurich, which of them are published. Run by pass-status.mjs every 6 hours and after each deploy, and by the release
   build. Idempotent: it only rewrites a file when something changes.
   - an edition before its date: robots noindex,follow, and no server-rendered list links to it
   - from its date on: robots index,follow, listed on /thursday.html (noscript list), in "Other Thursday rides" on
     every published edition and in the site index
   - data/thursday.json "published" field records the current edition and the date of the last change
   node .github/scripts/thursday-publish.mjs [site] [--stage] [--today YYYY-MM-DD] */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
export function publish(root = '.', { stage = false, today = null } = {}) {
  const T = today || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date());
  const P = f => path.join(root, f); const changed = [];
  const data = JSON.parse(fs.readFileSync(P('data/thursday.json'), 'utf8')); const E = data.editions || [];
  const dormant = !!data.dormant;   /* owner 7 Dec 2026: Thursday Ride paused until it is excellent and has social accounts */
  const pub = dormant ? [] : E.filter(e => e.date <= T); const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const write = (f, s0, s) => { if (s !== s0) { fs.writeFileSync(P(f), s); changed.push(f); } };
  const robots = (s, v) => /<meta name="robots" content="[^"]*">/.test(s) ? s.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="' + v + '">') : s.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="' + v + '">');
  const others = self => pub.filter(e => e.slug !== self).slice().reverse().map(e => '<li><a href="/thursday/' + e.slug + '.html">' + esc(e.title) + '</a></li>').join('');
  for (const e of E) { const f = 'thursday/' + e.slug + '.html'; if (!fs.existsSync(P(f))) continue; const s0 = fs.readFileSync(P(f), 'utf8'); let s = s0;
    const live = !dormant && e.date <= T; s = robots(s, live ? 'index,follow' : 'noindex,follow');
    s = s.replace(/(<section class="cs-related" id="csMoreThursday"><h2>Other Thursday rides<\/h2><ul>)[\s\S]*?(<\/ul>)/, (m, a, b) => a + (others(e.slug) || '<li><a href="/thursday.html">All Thursday Rides</a></li>') + b);
    write(f, s0, s); }
  if (fs.existsSync(P('thursday.html'))) { const s0 = fs.readFileSync(P('thursday.html'), 'utf8'); const R0 = s => robots(s, dormant ? 'noindex,follow' : 'index,follow');
    const li = pub.slice().reverse().map(e => '<li><a href="/thursday/' + e.slug + '.html"><b>' + esc(e.title) + '</b><br><small>' + e.date + ' · ' + esc(e.country) + ' · ' + e.km + ' km</small></a></li>').join('');
    const all = dormant ? '[]' : JSON.stringify(E.map(e => ({ d: e.date, s: e.slug, t: e.title, c: e.country, k: e.km, l: String(e.lead || '').replace(/^This Thursday: /, '') }))).replace(/</g, '\\u003c');
    write('thursday.html', s0, R0(s0).replace(/(<noscript><ul class="arch">)[\s\S]*?(<\/ul><\/noscript>)/, (m, a, b) => a + li + b).replace(/var E=\[[\s\S]*?\];(?:if\(!E\.length\)\{[^}]*\})?/, () => 'var E=' + all + ';' + (dormant ? 'if(!E.length){document.getElementById("thnow").innerHTML="<p>Thursday Ride is taking a break. The rides themselves are all in the planner.</p>";var a=document.getElementById("tharch");a.hidden=true;a.previousElementSibling.hidden=true;return;}' : ''))); }
  if (fs.existsSync(P('site-index.html'))) { const s0 = fs.readFileSync(P('site-index.html'), 'utf8');
    const li = pub.map(e => '<li><a href="/thursday/' + e.slug + '.html">' + esc(e.title) + '</a></li>').join('');
    write('site-index.html', s0, s0.replace(/<h2(?: hidden)?>Thursday rides<\/h2><ul class="cols"(?: hidden)?>[\s\S]*?<\/ul>/, () => li ? '<h2>Thursday rides</h2><ul class="cols">' + li + '</ul>' : '<h2 hidden>Thursday rides</h2><ul class="cols" hidden></ul>')); }
  const cur = pub[pub.length - 1]; const st = { current: cur ? cur.n : null, date: cur ? cur.date : null, next: (E.find(e => e.date > T) || {}).date || null, lastEdition: (E[E.length - 1] || {}).date || null };
  if (JSON.stringify(data.published) !== JSON.stringify(st)) { data.published = st; fs.writeFileSync(P('data/thursday.json'), JSON.stringify(data, null, 0)); changed.push('data/thursday.json'); }
  if (stage && changed.length) execFileSync('git', ['add', '--', ...changed], { cwd: root });
  console.log('thursday publish', T, 'published', pub.length, 'of', E.length, 'changed', changed.length);
  return { today: T, published: pub.length, total: E.length, changed };
}
if (import.meta.url === 'file://' + process.argv[1]) { const a = process.argv.slice(2); const i = a.indexOf('--today');
  publish(a[0] && !a[0].startsWith('--') ? a[0] : '.', { stage: a.includes('--stage'), today: i >= 0 ? a[i + 1] : null }); }
