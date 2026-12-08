/* CurveScout pass status page (r88, owner 2026-11-24: "this stuff all needs to make its way into google - we need to be
 * found"). r134 (owner 8 Dec 2026: "make it easier to find ... global pass statuses"): the page now covers EVERY pass in
 * data/passes.json, worldwide. Each pass gets today's state:
 *   - a live report where an open feed covers it (South Tyrol today), judged by the SAME policy the app and the pass
 *     pages use (assets/pass-policy.js, run here in a sandbox);
 *   - otherwise what its usual season says for today's month (hemisphere-aware), labelled as the usual season - never
 *     as a live report.
 * Writes passes/status.html (table, filters, search, map) and data/passes-today.json (the same states for the pass pages,
 * the site search and the home page). Called by pass-status.mjs after each feed read (it stages both files so the feed
 * commit carries them) and once at release build time.
 * usage: node .github/scripts/pass-page.mjs [site-root] */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { execFileSync } from 'node:child_process';
const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = n => String(n).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pass';
const hm = ms => new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const clean = x => String(x || '').replace(/https?:\/\/\S+/gi, '').replace(/Nähere Infos unter:?/gi, '').replace(/&#x?[0-9a-f]+;/gi, ' ').replace(/\s+/g, ' ').replace(/[\s.]+$/, '').slice(0, 220);
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const flag = cc => cc && /^[a-z]{2}$/i.test(cc) ? String.fromCodePoint(...[...cc.toUpperCase()].map(c => 127397 + c.charCodeAt(0))) : '';
let DN = null; try { DN = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
const cname = cc => { if (!cc) return ''; const o = { TR: 'Türkiye', CZ: 'Czechia' }[cc.toUpperCase()]; if (o) return o; try { return DN ? DN.of(cc.toUpperCase()) : cc.toUpperCase(); } catch (e) { return cc.toUpperCase(); } };

/* the states, in the order the page lists its filters */
export const STATES = {
  'live-closed': ['Closed - live report', 'A live feed reports a closure now.'],
  'live-restricted': ['Restricted - live report', 'A live feed reports a restriction now.'],
  'winter-closed': ['Closed for winter', 'Its usual season: summer only. Closed in this month most years.'],
  'edge': ['Opening or closing now', 'Its season usually starts or ends around this month - check before you go.'],
  'in-season': ['In season', 'A summer-only pass in its usual open months.'],
  'winter-open': ['Open - winter conditions', 'Open all year; snow, ice or short closures possible this month.'],
  'winter-risk': ['Open - winter closures possible', 'Usually open; winter weather can close it at short notice this month.'],
  'controls': ['Permits or controls', 'Border, permit or security rules apply.'],
  'check': ['Check before you go', 'No reliable winter pattern - ask the road authority.'],
  'open': ['Usually open', 'Usually open; local closures possible.']
};
/* what the usual season says for a month. Months are counted in the pass's own hemisphere; no winter in the tropics. */
export function seasonState(p, month) {
  const s = String(p.season || '').toLowerCase(), lat = +(p.at || [0])[0];
  const mm = lat < 0 ? ((month + 5) % 12) + 1 : month, tropic = Math.abs(lat) < 23.5, winter = !tropic && [11, 12, 1, 2, 3].includes(mm);
  const summerOnly = /summer (opening )?only|summer only|open only in summer|short summer season|not cleared in winter|closed in winter|seasonal (winter )?closure(?! possible)|^winter closure$|summit road seasonal|seasonal border road|high-altitude seasonal|restricted and seasonal|seasonal closures and maintenance|seasonal and (weather|tunnel)|several passes summer only/.test(s);
  if (summerOnly && !tropic) {
    const may = /early may to early november/.test(s), open = may ? [5, 10] : [6, 10];
    if (mm >= open[0] && mm <= open[1]) return 'in-season';
    if (mm === open[0] - 1 || mm === open[1] + 1) return 'edge';
    return 'winter-closed';
  }
  if (/not confirmed|often closed/.test(s)) return 'check';
  if (/permit|security|border/.test(s)) return 'controls';
  if (/open all year/.test(s)) return winter ? 'winter-open' : 'open';
  if (/winter|snow|avalanche|ice/.test(s)) return winter ? 'winter-risk' : 'open';
  /* a high road in winter is never just "usually open", whatever its season line says */
  return winter && (+p.alt >= 2000 || /weather/.test(s)) ? 'winter-risk' : 'open';
}
/* the country a pass lies in: point in polygon over the Natural Earth 1:50m outlines the globe already ships; a pass on a
   border line or a coast the outline misses takes the nearest outline within about 30 km */
let WORLD = null;
function countryAt(root, lat, lon) {
  if (!WORLD) { try { WORLD = JSON.parse(fs.readFileSync(path.join(root, 'assets/vendor/globe-countries-50m.json'), 'utf8')).countries.map(c => { let a = 180, b = -180, d = 90, e = -90; for (const r of c.r) for (const [x, y] of r) { if (x < a) a = x; if (x > b) b = x; if (y < d) d = y; if (y > e) e = y; } return { c: c.c.toLowerCase(), r: c.r, bb: [a, d, b, e] }; }); } catch (e) { WORLD = []; } }
  for (const c of WORLD) { if (lon < c.bb[0] || lon > c.bb[2] || lat < c.bb[1] || lat > c.bb[3]) continue; let ins = false;
    for (const r of c.r) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) ins = !ins; }
    if (ins) return c.c; }
  let best = '', bd = 0.3 * 0.3; for (const c of WORLD) { if (lon < c.bb[0] - 0.5 || lon > c.bb[2] + 0.5 || lat < c.bb[1] - 0.5 || lat > c.bb[3] + 0.5) continue; const k = Math.cos(lat * Math.PI / 180);
    for (const r of c.r) for (const [x, y] of r) { const d = ((x - lon) * k) ** 2 + (y - lat) ** 2; if (d < bd) { bd = d; best = c.c; } } }
  return best;
}

export function slugs(passes) { const seen = {}; return passes.map(p => { const s = slug(p.n); seen[s] = (seen[s] || 0) + 1; return seen[s] === 1 ? s : s + '-' + seen[s]; }); }
export function render(root = '.', now = Date.now()) {
  const pol = fs.readFileSync(path.join(root, 'assets/pass-policy.js'), 'utf8'), box = { window: {}, Number, Date, Math, isFinite };
  vm.createContext(box); vm.runInContext(pol, box); const P = box.window.CSPassPolicy; if (!P) throw Error('pass policy missing');
  const live = JSON.parse(fs.readFileSync(path.join(root, 'data/live/passes.json'), 'utf8'));
  const passes = (JSON.parse(fs.readFileSync(path.join(root, 'data/passes.json'), 'utf8')).passes || []);
  const sl = slugs(passes); passes.forEach((p, i) => { p.slug = sl[i]; p.cc = countryAt(root, +p.at[0], +p.at[1]); });
  const cov = live.coverage || [], inCov = p => cov.some(g => g.bbox && p.at[0] >= g.bbox[0] && p.at[0] <= g.bbox[2] && p.at[1] >= g.bbox[1] && p.at[1] <= g.bbox[3] && (!g.only || g.only.includes(p.n.toLowerCase()) || !!(live.passes || {})[p.n.toLowerCase()]));
  const fresh = P.fresh(live, now), chk = P.instant(live.checked || live.updated || ''), src = (live.sources || []).map(s => s.name).join(', ') || 'the live feed';
  const month = new Date(now).getUTCMonth() + 1;
  const rows = passes.map(p => {
    const covered = inCov(p), st = covered ? (live.passes || {})[p.n.toLowerCase()] : null, ph = covered ? (fresh ? P.phase(st, fresh, now) : 'stale') : null;
    const usual = seasonState(p, month), state = ph === 'closed' ? 'live-closed' : ph === 'restricted' ? 'live-restricted' : usual;
    let liveTxt = '';
    if (covered) liveTxt = ['closed', 'restricted', 'scheduled', 'schedule-started'].includes(ph) && st ? clean(st.text) + (st.since ? ' (from ' + hm(P.instant(st.since)) + ')' : '') + (st.until ? ' (until ' + hm(P.instant(st.until)) + ')' : '')
      : ph === 'ended' ? 'the last report ended ' + hm(P.instant(st.until)) + ' - not a confirmation that the road is open.' : ph === 'none' ? (usual === 'winter-closed' ? 'no incident reported (winter closures are not always in the feed).' : 'no closure or restriction reported.') : 'not current - no live status shown.';
    return { p, covered, ph, state, usual, liveTxt };
  });
  const order = Object.keys(STATES), cnt = {}; for (const r of rows) cnt[r.state] = (cnt[r.state] || 0) + 1;
  rows.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || cname(a.p.cc).localeCompare(cname(b.p.cc)) || (b.p.alt || 0) - (a.p.alt || 0));
  const nLive = rows.filter(r => r.covered).length, nLiveBad = (cnt['live-closed'] || 0) + (cnt['live-restricted'] || 0);
  const countries = [...new Set(rows.map(r => r.p.cc).filter(Boolean))].sort((a, b) => cname(a).localeCompare(cname(b)));
  const mname = MON[month - 1];
  const title = 'Mountain pass status today - ' + passes.length + ' passes worldwide';
  const desc = 'Which mountain passes are open in ' + mname + ': ' + passes.length + ' road passes in ' + countries.length + ' countries - ' + (cnt['winter-closed'] || 0) + ' usually closed for winter this month, ' +
    (nLiveBad ? nLiveBad + ' with a live closure or restriction, ' : '') + 'live reports for ' + nLive + ' passes' + (isFinite(chk) && fresh ? ' (checked ' + hm(chk) + ')' : '') + '.';
  const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage', '@id': 'https://curvescout.com/passes/status.html#page', url: 'https://curvescout.com/passes/status.html', name: title, description: desc, dateModified: isFinite(chk) ? new Date(chk).toISOString() : undefined, inLanguage: 'en', isPartOf: { '@id': 'https://curvescout.com/#website' } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'CurveScout', item: 'https://curvescout.com/' }, { '@type': 'ListItem', position: 2, name: 'Mountain passes', item: 'https://curvescout.com/passes/' }, { '@type': 'ListItem', position: 3, name: 'Pass status today', item: 'https://curvescout.com/passes/status.html' }] }] };
  const line = r => '<tr data-s="' + r.state + '" data-cc="' + r.p.cc + '" data-ll="' + r.p.at[0] + ',' + r.p.at[1] + '"><td><a href="/passes/' + r.p.slug + '.html">' + E(r.p.n) + '</a><br><span class="k">' + (r.p.alt ? r.p.alt.toLocaleString('en') + ' m' : '') + (r.p.cc ? ' · ' + flag(r.p.cc) + ' ' + E(cname(r.p.cc)) : '') + '</span></td>' +
    '<td><span class="tag s-' + r.state + '">' + E(STATES[r.state][0]) + '</span>' + (r.covered ? '<br><span class="k">Live feed: ' + E(r.liveTxt) + '</span>' : '') + '</td><td>' + E(r.p.season || '') + (r.state.startsWith('live') && r.usual !== 'open' ? '<br><span class="k">Usual season this month: ' + E(STATES[r.usual][0]) + '</span>' : '') + '</td></tr>';
  const chips = '<button type="button" class="chip on" data-f="">All ' + rows.length + '</button>' + order.filter(k => cnt[k]).map(k => '<button type="button" class="chip" data-f="' + k + '"><i class="dot s-' + k + '"></i>' + E(STATES[k][0]) + ' ' + cnt[k] + '</button>').join('');
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + E(title) + '</title><meta name="description" content="' + E(desc) + '"><link rel="canonical" href="https://curvescout.com/passes/status.html"><meta name="robots" content="index,follow"><meta property="og:title" content="' + E(title) + '"><meta property="og:description" content="' + E(desc) + '"><meta property="og:type" content="website"><meta property="og:url" content="https://curvescout.com/passes/status.html"><meta property="og:image" content="https://curvescout.com/assets/og/page/passes-status-html.png"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="' + E(title) + '"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://curvescout.com/assets/og/page/passes-status-html.png"><link rel="icon" href="/assets/curvescout-mark-192.png"><link rel="stylesheet" href="/assets/seo-plan.css?v=e4948ab4ac87">' +
    '<style>table{width:100%;border-collapse:collapse;font-size:15px;table-layout:fixed}td,th{text-align:left;padding:9px 8px;border-bottom:1px solid #2a2e35;vertical-align:top;overflow-wrap:anywhere}th{color:#aab3bd}th:nth-child(1){width:34%}th:nth-child(2){width:30%}.k{color:#aab3bd;font-size:13px}.tag{display:inline-block;padding:2px 9px;border-radius:999px;font-size:13px;font-weight:700;background:#2a2e35;color:#fff}' +
    '.s-live-closed,.s-winter-closed{background:#5a1f1c!important;color:#ffd3cf!important}.s-live-restricted,.s-edge,.s-winter-risk{background:#5a3d12!important;color:#ffe2b8!important}.s-in-season,.s-open{background:#173d27!important;color:#c9f2d6!important}.s-winter-open{background:#18324a!important;color:#cfe6ff!important}.s-controls,.s-check{background:#3a3550!important;color:#e2dcff!important}' +
    '.pst-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0}.pst-tools input,.pst-tools select{min-height:42px;border-radius:10px;border:1px solid #353941;background:#121418;color:#eef0f3;padding:0 12px;font-size:15px;max-width:100%}.pst-tools input{flex:1 1 220px}' +
    '.chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px}.chip{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid #353941;background:#15181d;color:#eef0f3;font-size:14px;cursor:pointer}.chip.on{border-color:#ff9f43;background:rgba(255,159,67,.12)}.dot{display:inline-block;width:10px;height:10px;border-radius:50%}' +
    '#pstMap{position:relative;z-index:0;isolation:isolate;height:360px;border-radius:14px;overflow:hidden;border:1px solid #2a2e35;margin:12px 0;background:#161a1f}.pst-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0;padding:0;list-style:none}.pst-sum li{border:1px solid #353941;border-radius:12px;padding:10px 12px;background:#181b20;color:#aab3bd;font-size:13px}.pst-sum b{display:block;font-size:22px;color:#eef0f3}' +
    '@media(max-width:640px){table{font-size:14px}th:nth-child(3),td:nth-child(3){display:none}th:nth-child(1){width:52%}th:nth-child(2){width:48%}#pstMap{height:280px}}</style>' +
    '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script></head><body class="cs-seo"><header class="top"><div class="wrap"><a class="brand" href="/">Curve<span>Scout</span></a><nav aria-label="Main navigation"><a href="/read/index.html">Roadbooks</a><a href="/passes/">Mountain passes</a><a href="/guides/">Plan a ride</a><a href="/calendar/">Road calendars</a></nav></div></header>' +
    '<main id="main" class="wrap"><section class="hero"><p class="eyebrow">CURVESCOUT / MOUNTAIN PASSES / STATUS TODAY</p><h1>Mountain pass status today</h1><p class="stand">' + E(desc) + '</p></section>' +
    '<ul class="pst-sum"><li><b>' + rows.length + '</b>passes in ' + countries.length + ' countries</li><li><b>' + (cnt['winter-closed'] || 0) + '</b>closed for winter in ' + mname + '</li><li><b>' + ((cnt['in-season'] || 0) + (cnt.open || 0) + (cnt['winter-open'] || 0) + (cnt['winter-risk'] || 0)) + '</b>usually open now</li><li><b>' + nLive + '</b>with a live report' + (nLiveBad ? ' - ' + nLiveBad + ' closed or restricted' : '') + '</li></ul>' +
    '<div class="pst-tools"><input id="pstQ" type="search" placeholder="Find a pass, e.g. Stelvio, Furka, Sani" aria-label="Find a pass" autocomplete="off"><select id="pstC" aria-label="Country"><option value="">All countries</option>' + countries.map(c => '<option value="' + c + '">' + E(cname(c)) + '</option>').join('') + '</select><button type="button" class="chip" id="pstNear">📍 Near me</button></div>' +
    '<div class="chips" id="pstF">' + chips + '</div><p class="k" id="pstN" aria-live="polite"></p><div id="pstMap" role="region" aria-label="Map of the passes and their state today"></div>' +
    '<table><thead><tr><th>Pass</th><th>Today</th><th>Usual season</th></tr></thead><tbody id="pstT">' + rows.map(line).join('') + '</tbody></table>' +
    '<section class="prose"><h2>How to read it</h2><p>"Live report" is what an open traffic feed reported at the checked time - today the South Tyrol feed (' + E(src) + '), rewritten several times a day. Every other state is the pass\'s usual season for ' + mname + ', counted in its own hemisphere: a summer-only pass is shown as closed for winter in the months it is closed most years, and as opening or closing in the month its season usually starts or ends. That is the usual pattern, not a road report - opening dates move with the snow, so check the road authority before you go. The signs on the road always decide.</p>' +
    '<p><a href="/passes/">All ' + passes.length + ' mountain passes</a> · <a href="/guides/pass-openings-versus-riding-season/">Pass openings and riding season</a> · <a href="/events/">Biker events calendar</a> · <a href="/rankings/">Best motorcycle roads</a></p></section></main>' +
    '<footer><div class="wrap"><p class="small">Live status from ' + E(src) + ' (open data), judged by the same rules as the CurveScout app. Usual seasons: CurveScout pass register. © 2026 CurveScout - <a href="/legal.html#use">terms of use</a>.</p></div></footer><a href="#" aria-label="Back to the top" style="display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:8px auto 22px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:#15171b;color:#fff;text-decoration:none;font-size:20px">↑</a>' +
    '<script src="/passes/status.js" defer></script><script src="/assets/find.js" defer></script></body></html>';
  fs.mkdirSync(path.join(root, 'passes'), { recursive: true }); const f = path.join(root, 'passes/status.html');
  const old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; if (old !== html) { try { fs.unlinkSync(f); } catch (e) {} fs.writeFileSync(f, html); }
  /* the same states for the pass pages, the site search and the home page */
  const today = { note: 'Mountain pass state for ' + mname + ': a live report where an open feed covers the pass, otherwise its usual season for this month (not a road report). Built by .github/scripts/pass-page.mjs. © CurveScout, https://curvescout.com/legal.html#use', month, checked: isFinite(chk) && fresh ? new Date(chk).toISOString() : null,
    states: Object.fromEntries(order.map(k => [k, STATES[k][0]])), fields: ['slug', 'name', 'alt', 'cc', 'state', 'live', 'lat', 'lon'],
    passes: rows.map(r => [r.p.slug, r.p.n, r.p.alt || 0, r.p.cc, r.state, r.covered ? r.liveTxt : '', +r.p.at[0], +r.p.at[1]]).sort((a, b) => a[0] < b[0] ? -1 : 1) };
  const tf = path.join(root, 'data/passes-today.json'), tj = JSON.stringify(today), told = fs.existsSync(tf) ? fs.readFileSync(tf, 'utf8') : '';
  if (told !== tj) { fs.mkdirSync(path.dirname(tf), { recursive: true }); try { fs.unlinkSync(tf); } catch (e) {} fs.writeFileSync(tf, tj); }
  return { rows: rows.length, live: nLive, current: nLiveBad, winterClosed: cnt['winter-closed'] || 0, changed: old !== html || told !== tj };
}
export function renderAndStage(root = '.') { const r = render(root); if (r.changed) { try { execFileSync('git', ['add', 'passes/status.html', 'data/passes-today.json'], { cwd: root, stdio: 'ignore' }); } catch (e) {} } return r; }
if (import.meta.url === 'file://' + process.argv[1]) console.log(JSON.stringify(render(process.argv[2] || '.')));
