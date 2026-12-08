/* CurveScout release gates (r125, owner mandate 7 Dec 2026, parts F, G, J, L, M, N). Offline checks over the built site
   folder. Every release runs this before it is packaged; the deploy job runs it again on the deployed tree
   (release-gate.mjs). A gate may only be weakened with the owner's written approval (docs/ANTI-REGRESSION.md).
     node .github/scripts/site-gates.mjs <site-folder> [--json out.json]
   Exit 1 when any gate fails. No dependencies. */
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const ROOT = path.resolve(process.argv[2] || '.'); const JOUT = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const HOST = 'https://curvescout.com';
const R = {}; const fail = (g, msg) => { (R[g] ||= { fail: [], n: 0 }).fail.push(msg); }; const pass = g => { (R[g] ||= { fail: [], n: 0 }).n++; };
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8'); const ex = p => fs.existsSync(path.join(ROOT, p));
const SKIP = /^(\.git|\.github|node_modules|inbox|cloudflare|ops|data|assets|vendor|docs|tools)$/;
function walk(d, out = []) { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const r = d ? d + '/' + e.name : e.name;
  if (e.isDirectory()) { if (!(d === '' && SKIP.test(e.name))) walk(r, out); } else if (e.name.endsWith('.html')) out.push(r); } return out; }
const urlOf = rel => HOST + '/' + rel.replace(/(^|\/)index\.html$/, '$1');
const relOf = u => { let p = u.replace(HOST, '').split('#')[0].split('?')[0]; if (!p.startsWith('/')) return null; p = decodeURIComponent(p.slice(1)); if (p === '' || p.endsWith('/')) p += 'index.html'; return p; };
const vis = s => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
const attr = (s, re) => { const m = s.match(re); return m ? m[1] : null; };

/* 1 build: core files, one version everywhere */
for (const f of ['index.html', 'app.js', 'sw.js', 'styles.css', 'config.js', 'robots.txt', 'sitemap.xml', '404.html', 'data/index/site-counts.json']) ex(f) ? pass('01-build') : fail('01-build', 'missing ' + f);
const V = (rd('sw.js').match(/const V = '([^']+)'/) || [])[1]; const VC = (rd('config.js').match(/curvescout-app-[a-z0-9.-]+/) || [])[0];
V && V === VC ? pass('01-build') : fail('01-build', 'sw.js version ' + V + ' differs from config.js ' + VC);

/* read every page once */
const files = walk(''); const P = new Map();
for (const f of files) { const s = rd(f); const head = s.slice(0, 6000);
  const stub = /http-equiv="refresh"/i.test(head); const noindex = /<meta name="robots" content="[^"]*noindex/i.test(head);
  P.set(f, { s, stub, noindex, idx: !stub && !noindex && f !== '404.html', canon: attr(head, /<link rel="canonical" href="([^"]+)"/) }); }
const IDX = [...P].filter(([, p]) => p.idx).map(([f]) => f);

/* 2 URL patterns: lower-case ascii file names, no spaces, no double extensions */
for (const f of files) /^[a-z0-9][a-z0-9._\/-]*\.html$/.test(f) && !/\.html\.html$|--|\/\//.test(f) ? pass('02-url-patterns') : fail('02-url-patterns', f);

/* 4 internal links + 17 assets, from indexable pages; redirect stubs must land on a real page in one hop */
const exists = rel => rel && (ex(rel) || ex(rel.replace(/\.html$/, '') + '/index.html'));
const stubTarget = f => { const t = attr(P.get(f).s.slice(0, 2000), /url=([^"'>]+)/i); return t ? relOf(t.startsWith('/') ? t : '/' + t) : null; };
let checkedLinks = 0; const badLinks = new Map();
for (const f of IDX) { const s = P.get(f).s.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, '');
  for (const m of s.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) { const u = m[1]; if (u === '/' || u.startsWith('//')) continue; const rel = relOf(u); checkedLinks++;
    if (!exists(rel)) badLinks.set(f + ' -> ' + u, 1); } }
badLinks.size ? [...badLinks.keys()].slice(0, 40).forEach(k => fail('04-internal-links', k)) : pass('04-internal-links');
if (badLinks.size > 40) fail('04-internal-links', '... ' + (badLinks.size - 40) + ' more');
for (const [f, p] of P) if (p.stub) { const t = stubTarget(f); if (!t || !exists(t)) fail('04-redirect-stubs', f + ' -> ' + t); else if (P.get(t)?.stub) fail('04-redirect-chains', f + ' -> ' + t + ' -> ' + stubTarget(t)); else pass('04-redirect-stubs'); }

/* 5 canonicals */
for (const f of IDX) { const p = P.get(f); p.canon === urlOf(f) ? pass('05-canonicals') : fail('05-canonicals', f + ' canonical ' + p.canon); }
for (const [f, p] of P) if (!p.idx && p.canon && !p.stub) { const t = relOf(p.canon); exists(t) ? pass('05-canonicals') : fail('05-canonicals', f + ' canonical points nowhere: ' + p.canon); }

/* 6 robots: crawlable, sitemap listed, /ops/ closed, no promise to AI training crawlers */
const rob = rd('robots.txt'); const star = (rob.split(/User-agent:\s*\*/i)[1] || '').split(/User-agent:/i)[0];
/Disallow:\s*\/\s*$/m.test(star) ? fail('06-robots', 'User-agent * disallows everything') : pass('06-robots');
/^Sitemap:\s*https:\/\/curvescout\.com\/sitemap\.xml/m.test(rob) ? pass('06-robots') : fail('06-robots', 'no Sitemap line');
/Disallow:\s*\/ops\//.test(star) ? pass('06-robots') : fail('06-robots', '/ops/ not disallowed');
for (const bot of ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended']) new RegExp('User-agent:\\s*' + bot + '\\s*\\nDisallow:\\s*/\\s*\\n').test(rob) ? pass('06-robots') : fail('06-robots', bot + ' training crawler not closed although legal.html reserves training');

/* 7 sitemap: every listed URL exists, is indexable, is its own canonical; homepage and every indexable page listed */
const locs = []; const smf = ['sitemap.xml', ...fs.readdirSync(ROOT).filter(f => /^sitemap-.*\.xml$/.test(f))];
for (const f of smf) for (const m of rd(f).matchAll(/<loc>([^<]+)<\/loc>/g)) if (!/sitemap[^/]*\.xml$/.test(m[1])) locs.push(m[1]);
const seen = new Set();
for (const u of locs) { if (seen.has(u)) { fail('07-sitemap', 'listed twice ' + u); continue; } seen.add(u); const rel = relOf(u); const p = P.get(rel) || P.get(rel.replace(/\.html$/, '/index.html'));
  if (!p) fail('07-sitemap', 'listed but no page ' + u); else if (!p.idx) fail('07-sitemap', 'listed but not indexable ' + u); else pass('07-sitemap'); }
seen.has(HOST + '/') ? pass('07-sitemap') : fail('07-sitemap', 'homepage missing from sitemap');
const missingFromSm = IDX.filter(f => !seen.has(urlOf(f))); missingFromSm.length ? fail('07-sitemap', missingFromSm.length + ' indexable pages not in the sitemap, e.g. ' + missingFromSm.slice(0, 5).join(', ')) : pass('07-sitemap');

/* 8 metadata: title and description present and unique among indexable pages; 9 one H1 and real text; 10 server-rendered */
const T = new Map(), D = new Map();
for (const f of IDX) { const s = P.get(f).s; const t = attr(s, /<title>([^<]*)<\/title>/); const d = attr(s, /<meta name="description" content="([^"]*)"/);
  if (!t || t.trim().length < 10) fail('08-metadata', f + ' title missing'); else if ((t.match(/\(/g) || []).length !== (t.match(/\)/g) || []).length) fail('08-metadata', f + ' title cut off: ' + t); else { (T.get(t) || T.set(t, []).get(t)).push(f); }
  if (!d || d.trim().length < 50) fail('08-metadata', f + ' description missing or short'); else { (D.get(d) || D.set(d, []).get(d)).push(f); }
  const h1 = (s.match(/<h1[\s>]/g) || []).length; h1 === 1 ? pass('09-h1') : fail('09-h1', f + ' has ' + h1 + ' H1');
  const main = (s.match(/<main[\s\S]*?<\/main>/) || [s])[0]; const words = vis(main).split(' ').length; words >= 80 ? pass('10-server-rendered') : fail('10-server-rendered', f + ' only ' + words + ' words in the HTML'); }
for (const [t, fs_] of T) fs_.length > 1 ? fail('08-metadata', 'title used ' + fs_.length + 'x: "' + t.slice(0, 70) + '" ' + fs_.slice(0, 3).join(', ')) : pass('08-metadata');
for (const [d, fs_] of D) fs_.length > 1 ? fail('08-metadata', 'description used ' + fs_.length + 'x: ' + fs_.slice(0, 3).join(', ')) : pass('08-metadata');

/* lang + hreflang: every page declares a language; German pages say de; hreflang pairs point at each other */
const HL = new Map();
for (const f of IDX) { const s = P.get(f).s; const lang = attr(s, /<html[^>]*\slang="([^"]+)"/); const want = f.startsWith('de/') ? 'de' : 'en';
  lang === want ? pass('11-language') : fail('11-language', f + ' lang=' + lang + ' expected ' + want);
  const alts = [...s.slice(0, s.indexOf('</head>')).matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m => [m[1], m[2]]); if (alts.length) HL.set(urlOf(f), alts); }
for (const [u, alts] of HL) for (const [l, h] of alts) { if (l === 'x-default') continue; const back = HL.get(h); if (h === u) continue;
  back && back.some(([, hh]) => hh === u) ? pass('11-hreflang') : fail('11-hreflang', u + ' -> ' + l + ' ' + h + ' has no link back'); }

/* 12 structured data: every JSON-LD block parses, uses schema.org, known types only, BreadcrumbList items are real pages */
const TYPES = new Set(['WebSite', 'WebPage', 'WebApplication', 'Organization', 'Person', 'BreadcrumbList', 'ListItem', 'Dataset', 'Article', 'NewsArticle', 'Place', 'TouristAttraction', 'TouristTrip', 'Trip', 'ItemList', 'Event', 'SportsEvent', 'FAQPage', 'Question', 'Answer', 'CollectionPage', 'AboutPage', 'ContactPage', 'Mountain', 'Landform', 'GeoCoordinates', 'PostalAddress', 'ImageObject', 'DataDownload', 'PropertyValue', 'Offer', 'Country', 'AdministrativeArea', 'City', 'Road', 'Map', 'SearchAction', 'EntryPoint', 'HowTo', 'HowToStep', 'Review', 'Rating', 'AggregateRating', 'DefinedTerm', 'TechArticle', 'MediaObject', 'VirtualLocation', 'Service', 'ContactPoint', 'Thing', 'CreativeWork', 'Report', 'Table', 'QuantitativeValue', 'SoftwareApplication', 'Brand', 'MonetaryAmount', 'OpeningHoursSpecification', 'GeoShape', 'LocalBusiness', 'LodgingBusiness', 'Museum', 'Landmark', 'LandmarksOrHistoricalBuildings', 'Park', 'NaturalFeature', 'BodyOfWater', 'Lake', 'Beach', 'Accommodation', 'Restaurant', 'CafeOrCoffeeShop', 'GasStation', 'Church', 'PlaceOfWorship', 'Castle', 'Organization', 'Dataset', 'DataCatalog', 'Periodical', 'PublicationIssue', 'Blog', 'BlogPosting', 'Series', 'CreativeWorkSeries', 'EventSeries', 'Audience', 'Language', 'SpeakableSpecification', 'Distance', 'Duration']);
const walkLd = (o, cb) => { if (Array.isArray(o)) o.forEach(x => walkLd(x, cb)); else if (o && typeof o === 'object') { cb(o); Object.values(o).forEach(x => walkLd(x, cb)); } };
for (const [f, p] of P) { if (p.stub) continue; for (const m of p.s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { let j;
  try { j = JSON.parse(m[1]); } catch (e) { fail('12-structured-data', f + ' JSON-LD does not parse'); continue; }
  const ctx = JSON.stringify(j).includes('schema.org'); ctx ? pass('12-structured-data') : fail('12-structured-data', f + ' JSON-LD without schema.org context');
  walkLd(j, o => { const ts = [].concat(o['@type'] || []); for (const t of ts) if (!TYPES.has(t)) fail('12-structured-data', f + ' unexpected @type ' + t);
    if (ts.includes('ListItem') && typeof o.item === 'string' && o.item.startsWith(HOST) && !exists(relOf(o.item))) fail('12-structured-data', f + ' breadcrumb to missing page ' + o.item); }); } }

/* 13 count consistency: every page that states a headline count states the registry's number */
const REG = JSON.parse(rd('data/index/site-counts.json')); const fmt = n => n.toLocaleString('en-US'); const fmtDe = n => n.toLocaleString('de-CH').replace(/[’']/g, '.');
const CLAIMS = [[/([\d,.]+) rides? in ([\d,.]+) countries/gi, (a, b) => [a, b], [REG.ridesInPlanner, REG.countries]], [/([\d,.]+) Touren in ([\d,.]+) Ländern/gi, (a, b) => [a, b], [REG.ridesInPlanner, REG.countries]], [/<b class="num">([\d,]+)<\/b><span>countries/g, a => [a], [REG.countries], 1], [/<b class="num">([\d,]+)<\/b><span>rides<\/span>/g, a => [a], [REG.ridesInPlanner], 1], [/([\d,.]{3,}) (?:mountain |Alpine )?passes (?:with their own page|we track|tracked|with a page)/gi, a => [a], [REG.passes]]];
for (const [f, p] of P) { if (p.stub) continue; const t = vis(p.s);
  for (const [re, pick, want, raw] of CLAIMS) for (const m of (raw ? p.s : t).matchAll(re)) { const got = pick(m[1], m[2]).map(x => +x.replace(/[,.]/g, ''));
    got.every((g, i) => g === want[i]) ? pass('13-count-consistency') : fail('13-count-consistency', f + ': "' + m[0] + '" but the registry says ' + want.map(fmt).join(' / ')); } }

{ const nIdxRides = IDX.filter(f => f.startsWith('rides/') && !f.startsWith('rides/motorcycle-roads-')).length;
  nIdxRides === REG.ridePagesIndexable ? pass('13-count-consistency') : fail('13-count-consistency', 'registry says ' + REG.ridePagesIndexable + ' indexable ride pages, the site has ' + nIdxRides); }
/* 14 empty template variables and 15 placeholders / working titles in visible text of indexable pages */
const TPL = /\{\{|\}\}|\$\{|\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b(?! (?:hypothesis|island))/; const PH = /lorem ipsum|\bTODO\b|\bTBD\b|\bFIXME\b|\bXXX\b|\bplaceholder\b|\b(?:Seed|Scout) \d|short arc\b|\bSegment \d|Near Near/i; const PH2 = /Named road road|\d h {2}(?:in|riding|of)/;
for (const f of IDX) { const t = vis(P.get(f).s); const a = t.match(TPL), b = t.match(PH) || t.match(PH2);
  const dbl = [...P.get(f).s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').matchAll(/>([^<]{8,})</g)].map(m => m[1].match(/\b([a-z]{4,}) \1\b/)).find(Boolean);
  dbl ? fail('15-placeholders', f + ': doubled word "' + dbl[0] + '"') : pass('15-placeholders');
  a ? fail('14-template-vars', f + ': "' + t.slice(Math.max(0, a.index - 40), a.index + 30) + '"') : pass('14-template-vars');
  b ? fail('15-placeholders', f + ': "' + t.slice(Math.max(0, b.index - 40), b.index + 40) + '"') : pass('15-placeholders'); }

/* 16 dev panels and test hooks never ship */
for (const f of ['index.html', 'app.js', 'sw.js', 'config.js']) { const s = rd(f); /localhost:|127\.0\.0\.1|debugger;|\bdevPanel\b|__DEV__\s*=\s*true/.test(s) ? fail('16-dev-exposure', f) : pass('16-dev-exposure'); }
for (const f of IDX) /localhost:|127\.0\.0\.1/.test(P.get(f).s) ? fail('16-dev-exposure', f) : pass('16-dev-exposure');

/* 17 duplicates: one indexable page per canonical; x.html and x/index.html never both indexable */
const C = new Map(); for (const f of IDX) { const c = P.get(f).canon; if (C.has(c)) fail('17-duplicate-urls', c + ' claimed by ' + C.get(c) + ' and ' + f); else C.set(c, f); }
for (const f of IDX) if (f.endsWith('/index.html') && P.get(f.replace(/\/index\.html$/, '.html'))?.idx) fail('17-duplicate-urls', f + ' and ' + f.replace(/\/index\.html$/, '.html'));
pass('17-duplicate-urls');

/* 18 images: og:image exists and has its size; every <img> has alt; 19 mobile: viewport on every page */
for (const f of IDX) { const s = P.get(f).s; const og = attr(s, /<meta property="og:image" content="([^"]+)"/);
  if (!og) fail('18-images', f + ' no og:image'); else if (og.startsWith(HOST) && !exists(relOf(og))) fail('18-images', f + ' og:image missing ' + og); else pass('18-images');
  for (const m of s.matchAll(/<img\b[^>]*>/g)) /\salt="/.test(m[0]) ? pass('18-images') : fail('18-images', f + ' img without alt: ' + m[0].slice(0, 80));
  /<meta name="viewport" content="width=device-width/.test(s) ? pass('19-mobile') : fail('19-mobile', f + ' no viewport'); }

/* 21 Thursday Ride: an edition before its date is not indexable and no server-rendered list links to it */
if (ex('data/thursday.json')) { const TD = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date());
  const TJ = JSON.parse(rd('data/thursday.json')); const ed = TJ.editions || []; const fut = ed.filter(e => TJ.dormant || e.date > TD).map(e => 'thursday/' + e.slug + '.html');
  for (const f of fut) { const p = P.get(f); if (p && p.idx) fail('21-thursday', f + ' is indexable before its date'); else pass('21-thursday'); }
  for (const e of ed) { const p = P.get('thursday/' + e.slug + '.html'); if (!p) { fail('21-thursday', 'edition page missing ' + e.slug); continue; }
    const secs = p.s.match(/<section class="stop"[\s\S]*?<\/section>/g) || []; const empty = secs.filter(x => !/<p>/.test(x)).length;
    secs.length && empty / secs.length <= 0.4 ? pass('21-thursday') : fail('21-thursday', e.slug + ' has ' + empty + ' of ' + secs.length + ' stops without text'); }
  const futSet = new Set(fut.map(f => '/' + f));
  for (const f of ['thursday.html', 'site-index.html', ...ed.filter(e => !TJ.dormant && e.date <= TD).map(e => 'thursday/' + e.slug + '.html')]) { const p = P.get(f); if (!p) continue;
    const html = p.s.replace(/<script[\s\S]*?<\/script>/g, ''); const bad = [...html.matchAll(/href="(\/thursday\/[^"]+)"/g)].map(m => m[1]).filter(h => futSet.has(h));
    bad.length ? fail('21-thursday', f + ' links an edition before its date: ' + bad[0]) : pass('21-thursday'); } }
/* 22 planner integrity: no ride in the planner takes a car-carrying train, and no list offers a held ride */
try { const flags = JSON.parse(rd('data/route-flags.json')); const B = new Set(Object.keys(flags.blocked || {}));
  const core = JSON.parse(rd('data/index/core.json')); const FI = core.fields.indexOf('tier'); const TR = (core.codes || {}).tier || [];
  const offered = new Set(core.rows.filter(r => !B.has(r[0]) && !(Number.isInteger(r[FI]) && TR[r[FI]] === 'REJECTED')).map(r => r[0]));
  const TRAIN = /Autoverlad|Autozug|Autoschleuse|Tauernschleuse|Le Shuttle|Eurotunnel|Motorail|car ?train/i; let trains = 0;
  (function scan(d) { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const r = d + '/' + e.name;
    if (e.isDirectory()) scan(r); else if (r.endsWith('.json.gz')) { const rides = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, r)))).rides || {};
      for (const [k, v] of Object.entries(rides)) if (offered.has(k) && (v.sections || []).some(s => (s.roads || []).some(x => TRAIN.test(x)))) { trains++; fail('22-planner-integrity', k + ' in the planner takes a car train'); } } } })('data/ride');
  if (!trains) pass('22-planner-integrity');
  const LIST = [...P.keys()].filter(f => /^(rides\.html|site-index\.html|index\.html|passes\/|de\/|rankings\/|guides\/|rides\/motorcycle-roads-)/.test(f));
  for (const f of LIST) { if (!P.get(f).idx) continue; const s = P.get(f).s.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, '');
    const bad = [...s.matchAll(/href="(?:https:\/\/curvescout\.com)?\/(?:rides\/([^"#?\/]+)\.html|#\/ride\/([^"#?&]+))"/g)].map(m => m[1] || m[2]).filter(i => B.has(i) && !i.startsWith('motorcycle-roads'));
    bad.length ? fail('22-planner-integrity', f + ' offers a held ride: ' + bad[0]) : pass('22-planner-integrity'); } }
catch (e) { fail('22-planner-integrity', 'check could not run: ' + e.message); }
/* 23 events (r129): the calendar is current - no past edition offered as the next one, no held country, the table and the
   feed agree, every event page is complete, photographs carry their credit, and the 3-hourly rebuild is alive */
try { const TD = new Date().toISOString().slice(0, 10), G = '23-events';
  const master = JSON.parse(rd('data/events/master.json')); master.events.length > 400 ? pass(G) : fail(G, 'master.json holds only ' + master.events.length + ' events');
  const up = JSON.parse(rd('data/events/upcoming.json')); const feed = JSON.parse(rd('data/events.json'));
  const age = (Date.parse(TD) - Date.parse(feed.updated || '2000-01-01')) / 864e5; age <= 2 ? pass(G) : fail(G, 'the events feed was last rebuilt ' + feed.updated + ' - the 3-hourly rebuild is not running');
  for (const r of feed.rows) (r[6] !== 'x' || r[5] >= TD) ? pass(G) : fail(G, 'data/events.json offers a past date: ' + r[2] + ' ' + r[5]);
  let held = []; try { held = JSON.parse(rd('data/events/held-countries.json')).cc || []; } catch (e) {}
  for (const e of up.events) held.includes(e.cc) ? fail(G, e.name + ' is in a held country (' + e.cc + ')') : pass(G);
  const idx = P.get('events/index.html'); if (!idx || !idx.idx) fail(G, 'events/index.html missing or not indexable'); else {
    const rows = (idx.s.match(/<tr data-id=/g) || []).length; rows === up.events.length ? pass(G) : fail(G, 'calendar table has ' + rows + ' rows, the feed ' + up.events.length); }
  const pages = [...P.keys()].filter(f => /^events\/e\/[^/]+\.html$/.test(f)); pages.length >= master.events.length - 20 ? pass(G) : fail(G, 'only ' + pages.length + ' event pages');
  for (const f of pages) { const p = P.get(f), s = p.s;
    if (!/<h1>[^<]+<\/h1>/.test(s) || p.canon !== urlOf(f)) { fail(G, f + ' lacks a heading or its own canonical'); continue; }
    const ends = [...s.matchAll(/"endDate":"(\d{4}-\d\d-\d\d)"/g)].map(m => m[1]).filter(d => d < TD); ends.length ? fail(G, f + ' marks up a past date ' + ends[0]) : pass(G); }
  let ph = {}; try { ph = JSON.parse(rd('data/events/photos.json')); } catch (e) {}
  let bytes = 0; if (ex('assets/events')) for (const f of fs.readdirSync(path.join(ROOT, 'assets/events'))) { bytes += fs.statSync(path.join(ROOT, 'assets/events', f)).size;
    const all = Object.values(ph).flatMap(x => [].concat(x.files || (x.file ? [x] : []), x.logo ? [x.logo] : [])); const r = all.find(x => x.file === 'assets/events/' + f);
    r && r.license && r.page && r.artist ? pass(G) : fail(G, 'assets/events/' + f + ' has no recorded licence and credit'); }
  { const EB = await import(path.join(path.dirname(new URL(import.meta.url).pathname), 'events-build.mjs')); const byId = Object.fromEntries(master.events.map(e => [e.id, e]));
    for (const [id, r] of Object.entries(ph)) for (const f of [].concat(r.files || [], r.logo ? [r.logo] : [])) { const t = decodeURIComponent(String(f.page || '').split('/File:').pop());
      byId[id] && (f === r.logo ? EB.logoMatches(byId[id].name, t) : EB.titleMatches(byId[id].name, t)) ? pass(G) : fail(G, f.file + ' does not name the event "' + (byId[id] || {}).name + '" (' + t.slice(0, 60) + ')'); } }
  bytes <= 18 * 1048576 ? pass(G) : fail(G, 'event photographs take ' + (bytes / 1048576).toFixed(1) + ' MiB (cap 18)'); }
catch (e) { fail('23-events', 'check could not run: ' + e.message); }
/* 25 find bar and pass status (r134): every pass has today's state, a summer-only pass is never shown open in its closed
   months, the state is from this month, and the find bar, its index and the home shortcuts are in place */
try { const G = '25-find-and-pass-status', PP = await import(path.join(path.dirname(new URL(import.meta.url).pathname), 'pass-page.mjs'));
  const reg = JSON.parse(rd('data/passes.json')).passes || [], pt = JSON.parse(rd('data/passes-today.json')), m = new Date().getUTCMonth() + 1;
  pt.passes.length === reg.length ? pass(G) : fail(G, 'data/passes-today.json has ' + pt.passes.length + ' passes, the register ' + reg.length);
  pt.month === m ? pass(G) : fail(G, 'data/passes-today.json is for month ' + pt.month + ', not this month (' + m + ') - the pass status job is not running');
  const sl = PP.slugs(reg), bySlug = Object.fromEntries(reg.map((p, i) => [sl[i], p]));
  for (const x of pt.passes) { const p = bySlug[x[0]]; if (!p) { fail(G, 'passes-today names an unknown pass ' + x[0]); continue; }
    (x[4].startsWith('live') || x[4] === PP.seasonState(p, pt.month)) ? pass(G) : fail(G, x[1] + ' shown as ' + x[4] + ', its usual season says ' + PP.seasonState(p, pt.month)); }
  const st = P.get('passes/status.html'); if (!st || !st.idx) fail(G, 'passes/status.html missing or not indexable'); else { const n = (st.s.match(/<tr data-s=/g) || []).length; n === reg.length ? pass(G) : fail(G, 'passes/status.html lists ' + n + ' passes, the register ' + reg.length); }
  const fi = JSON.parse(rd('data/find.json')); fi.items.length > 50 ? pass(G) : fail(G, 'data/find.json holds only ' + fi.items.length + ' entries');
  for (const i of fi.items) { const r = i[3] === '/#/' ? 'index.html' : relOf(HOST + i[3]); r && ex(r) ? pass(G) : fail(G, 'find index links a missing page ' + i[3]); }
  ex('assets/find.js') ? pass(G) : fail(G, 'assets/find.js missing');
  const home = rd('index.html'); /class="heroFind"/.test(home) && /id="evBtnTop"/.test(home) ? pass(G) : fail(G, 'home shortcuts to events and pass status missing');
  for (const f of ['assets/content-prime.js', 'assets/pass-policy.js', 'events/events.js']) rd(f).includes('/assets/find.js') ? pass(G) : fail(G, f + ' no longer loads the find bar');
  /* r135 maps: the find bar loads the map, every ride page has its map data, hub pages carry their rides inline */
  ex('assets/map.js') && rd('assets/find.js').includes('/assets/map.js') ? pass(G) : fail(G, 'the find bar no longer loads assets/map.js');
  pt.passes.every(x => isFinite(x[6]) && isFinite(x[7])) ? pass(G) : fail(G, 'data/passes-today.json lacks pass positions');
  { const RM = new Set(); let nb = 0; if (ex('data/ride')) for (const d of fs.readdirSync(path.join(ROOT, 'data/ride'))) { if (!/^[0-9a-f]{2}$/.test(d)) continue; for (const f of fs.readdirSync(path.join(ROOT, 'data/ride', d))) { if (!/\.json\.gz$/.test(f)) continue; try { for (const k of Object.keys(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'data/ride', d, f)))).rides || {})) RM.add(k); nb++; } catch (e) {} } }
    nb >= 2000 ? pass(G) : fail(G, 'data/ride holds ' + nb + ' ride files, expected 2048');
    let miss = 0, first = ''; for (const [f, p] of P) { const m = f.match(/^rides\/([a-z0-9-]+)\.html$/); if (!m || p.stub || /^motorcycle-r(oad|ide)s-/.test(m[1])) continue; if (!RM.has(m[1])) { miss++; first = first || f; } }
    miss ? fail(G, miss + ' ride pages have no map data in data/ride, e.g. ' + first) : pass(G); }
  /<script type="application\/json" id="csMapRides">/.test(rd('rides.html')) ? pass(G) : fail(G, 'rides.html carries no ride positions for its map'); }
catch (e) { fail('25-find-and-pass-status', 'check could not run: ' + e.message); }
/* 20 performance and GitHub budget: page weight, no file over 10 MB, site under the release budget */
let total = 0, big = [];
(function sz(d) { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { if (d === '' && /^(\.git|inbox)$/.test(e.name)) continue; const r = d ? d + '/' + e.name : e.name;
  if (e.isDirectory()) sz(r); else { const n = fs.statSync(path.join(ROOT, r)).size; total += n; if (n > 10 << 20) big.push(r); } } })('');
big.length ? fail('20-performance', 'files over 10 MB: ' + big.join(', ')) : pass('20-performance');
const MIB = total / 1048576; MIB < 945 ? pass('20-performance') : fail('20-performance', 'site ' + MIB.toFixed(1) + ' MiB - the release budget is 945 MiB (upload STOP at 950)');
for (const f of IDX) { const n = Buffer.byteLength(P.get(f).s); n < 400 * 1024 ? pass('20-performance') : fail('20-performance', f + ' HTML ' + Math.round(n / 1024) + ' KB'); }
for (const f of IDX) /<script src="[^"]+"(?![^>]*\b(?:defer|async)\b)[^>]*><\/script>/.test(P.get(f).s.slice(0, P.get(f).s.indexOf('</head>'))) ? fail('20-performance', f + ' render-blocking script in head') : pass('20-performance');

/* report */
const gates = Object.keys(R).sort(); let failed = 0;
for (const g of gates) { const r = R[g]; const ok = !r.fail.length; if (!ok) failed++;
  console.log((ok ? 'PASS ' : 'FAIL ') + g.padEnd(24) + ' checks ' + String(r.n + r.fail.length).padStart(7) + (ok ? '' : '  failures ' + r.fail.length));
  for (const x of r.fail.slice(0, 8)) console.log('       ' + x); }
console.log(`\n${files.length} pages read, ${IDX.length} indexable, ${checkedLinks} internal links checked, site ${MIB.toFixed(1)} MiB, ${failed} of ${gates.length} gates failed`);
if (JOUT) fs.writeFileSync(JOUT, JSON.stringify({ at: new Date().toISOString(), version: V, pages: files.length, indexable: IDX.length, siteMiB: +MIB.toFixed(1), gates: Object.fromEntries(gates.map(g => [g, { checks: R[g].n + R[g].fail.length, failures: R[g].fail }])) }, null, 1));
process.exit(failed ? 1 : 0);
