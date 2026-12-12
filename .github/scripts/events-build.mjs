/* CurveScout biker events - r129 (owner 2026-12-07: "a festival calendar ... upcoming festivities on the map and globe and
 * in a table ... ALL the biker events anywhere ... with nice pics and links and all the info and timing and contact and
 * all the facts ... always fresh and updated").
 * ONE source: data/events/master.json (one record per event series, dates exact only where the organiser or championship
 * published them). This script renders everything from it, with TODAY's date, so nothing on the site ever shows a past
 * edition as the next one:
 *   events/index.html                the calendar: the next 12 months in a filterable table, the next 30 days on top
 *   events/<country>.html            one page per country with 5+ events
 *   events/e/<id>.html               one page per event: when, where, type, organiser, contact, photo, facts, rides and
 *                                    passes nearby, add-to-calendar, the card for organisers to embed
 *   de/motorradtreffen.html          Switzerland, Austria and Germany, in German
 *   events/curvescout-events.ics     every confirmed date of the next 12 months, for calendar apps
 *   data/events.json                 the app's feed (map, globe, roadbook), next occurrence of each scheduled event
 *   data/events/upcoming.json        the feed for the embeddable cards
 * Run at release build time and by the pass-feed job every 3 hours (pass-status.mjs), which stages the changes.
 * With --photos it also fetches up to a few freely licensed photographs per run from Wikimedia Commons (title must name
 * the event, licence CC0 / CC BY / CC BY-SA / public domain, credit and licence shown under the photo).
 * usage: node events-build.mjs [site] [--today YYYY-MM-DD] [--photos] [--stage] */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const B = 'https://curvescout.com';
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MDE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const CLS = { race: 'Racing', rally_festival: 'Rally & festival', expo_show: 'Show & expo', adventure_festival: 'Adventure festival', brand_festival: 'Brand festival',
  brand_adventure: 'Brand adventure event', scooter_festival: 'Scooter festival', community_event: 'Rider meet', custom_festival: 'Custom bike festival', charity: 'Charity ride',
  vintage_festival: 'Vintage festival', adventure_race: 'Adventure race', adventure_ride: 'Adventure ride', community_ride: 'Group ride', touring_event: 'Touring event',
  scooter_ride: 'Scooter ride', heritage_ride: 'Heritage ride', swap_meet: 'Swap meet', team_enduro: 'Team enduro', motorsport_festival: 'Motorsport festival', brand_ride: 'Brand ride',
  brand_training: 'Riding training', brand_tour: 'Brand tour', film_festival: 'Film festival', scooter_race: 'Scooter race', concours: 'Concours', safety_event: 'Safety day',
  community_festival: 'Community festival', custom_ride: 'Custom ride', custom_race_series: 'Custom race series', brand_meeting: 'Brand meeting', race_festival: 'Race festival', auction: 'Auction' };
const CLS_DE = { race: 'Rennen', rally_festival: 'Treffen & Festival', expo_show: 'Messe & Ausstellung', adventure_festival: 'Adventure-Festival', brand_festival: 'Marken-Festival',
  scooter_festival: 'Roller-Festival', community_event: 'Bikertreffen', custom_festival: 'Custom-Festival', charity: 'Benefizfahrt', vintage_festival: 'Oldtimer-Treffen' };
/* broader groups for the filter, so the type menu stays short */
const GROUP = c => /race|enduro/.test(c) ? 'Racing' : /expo|auction|swap|concours|film/.test(c) ? 'Shows & expos' : /charity|safety|training/.test(c) ? 'Charity & training'
  : /adventure/.test(c) ? 'Adventure' : /brand/.test(c) ? 'Brand events' : /scooter/.test(c) ? 'Scooters' : /vintage|heritage/.test(c) ? 'Vintage' : /custom/.test(c) ? 'Custom' : 'Rallies & meets';
const ICON = c => /race|enduro/.test(c) ? '🏁' : /expo/.test(c) ? '🏛' : /concours/.test(c) ? '🏆' : /auction/.test(c) ? '🔨' : /swap/.test(c) ? '🔧' : c === 'charity' ? '❤' : /film/.test(c) ? '🎬'
  : /safety/.test(c) ? '🦺' : /training/.test(c) ? '🎓' : /vintage|heritage/.test(c) ? '🕰' : /scooter/.test(c) ? '🛵' : '🏍';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => d.toISOString().slice(0, 10);
const D = s => new Date(s + 'T00:00:00Z');
const dayMs = 86400000;
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hav = (a, b, c, d) => { const R = Math.PI / 180, x = Math.sin((c - a) * R / 2) ** 2 + Math.cos(a * R) * Math.cos(c * R) * Math.sin((d - b) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

/* ---- the next edition of each event, as of `today` ---- */
export function nextOf(e, today) {
  const T = D(today);
  if (e.status === 'cancelled' || e.status === 'paused') return { kind: e.status };
  if (e.prec === 'x' && e.start) {
    const a = D(e.start), b = D(e.end || e.start);
    if (b >= T) return { kind: 'exact', a, b, days: Math.round((a - T) / dayMs), on: a <= T };
    /* this year's edition is over: the next one is "usually <month>" until the organiser publishes it */
    let y = a.getUTCFullYear() + 1; const m = a.getUTCMonth();
    while (Date.UTC(y, m + 1, 0) < T) y++;
    return { kind: 'window', y, m, last: [a, b] };
  }
  const nx = m => { let y = e.start ? D(e.start).getUTCFullYear() : T.getUTCFullYear(); while (Date.UTC(y, m + 1, 0) < T) y++; return { kind: 'window', y, m }; };
  const m = (e.month ? +e.month : (e.start ? D(e.start).getUTCMonth() + 1 : 0)) - 1;
  if (m < 0) return { kind: 'unknown' };
  /* the source gave two different months for some series: say both, list it at the earlier one */
  if (e.altMonth && +e.altMonth - 1 !== m) { const a = nx(m), b = nx(+e.altMonth - 1); const [p, q] = Date.UTC(a.y, a.m, 1) <= Date.UTC(b.y, b.m, 1) ? [a, b] : [b, a]; return { ...p, alt: q.m, altY: q.y }; }
  return nx(m);
}
const sortDate = n => n.kind === 'exact' ? n.a.getTime() : n.kind === 'window' ? Date.UTC(n.y, n.m, 1) + 0.5 * dayMs : 9e15;
function whenText(n, de = false) {
  const MM = de ? MDE : M;
  if (n.kind === 'exact') {
    const a = n.a, b = n.b, fa = d => de ? d.getUTCDate() + '. ' + MM[d.getUTCMonth()] : d.getUTCDate() + ' ' + MM[d.getUTCMonth()];
    if (+a === +b) return fa(a) + ' ' + a.getUTCFullYear();
    if (a.getUTCMonth() === b.getUTCMonth()) return (de ? a.getUTCDate() + '.–' : a.getUTCDate() + '–') + fa(b) + ' ' + b.getUTCFullYear();
    return fa(a) + (a.getUTCFullYear() !== b.getUTCFullYear() ? ' ' + a.getUTCFullYear() : '') + ' – ' + fa(b) + ' ' + b.getUTCFullYear();
  }
  if (n.kind === 'window' && n.alt != null) return de ? 'meist im ' + MM[n.m] + ' oder ' + MM[n.alt] + ' · Datum beim Veranstalter prüfen' : 'usually ' + MM[n.m] + ' or ' + MM[n.alt] + ' · check the organiser for the date';
  if (n.kind === 'window') return de ? 'meist im ' + MM[n.m] + ' · Daten ' + n.y + ' noch nicht veröffentlicht' : 'usually ' + MM[n.m] + ' · ' + n.y + ' dates not yet published';
  if (n.kind === 'cancelled') return de ? 'abgesagt' : 'cancelled this year';
  if (n.kind === 'paused') return de ? 'dieses Jahr nicht im Kalender' : 'not on this year’s calendar';
  return de ? 'Datum nicht veröffentlicht' : 'date not published';
}
const shortWhen = n => n.kind === 'exact' ? (n.a.getUTCDate() + ' ' + M[n.a.getUTCMonth()].slice(0, 3) + (+n.a !== +n.b ? ' – ' + n.b.getUTCDate() + ' ' + M[n.b.getUTCMonth()].slice(0, 3) : '') + ' ' + n.b.getUTCFullYear())
  : n.kind === 'window' ? M[n.m] + ' ' + n.y + (n.alt != null ? ' or ' + M[n.alt] + ' ' + n.altY : '') + ' (usual month)' : n.kind === 'cancelled' ? 'Cancelled' : n.kind === 'paused' ? 'Not held this year' : 'Date open';
const countdown = n => n.kind !== 'exact' ? '' : n.on ? 'on now' : n.days === 1 ? 'tomorrow' : 'in ' + n.days + ' days';

/* ---- page shell, taken from the site's own About page so header, footer, fonts and back-to-top stay the site's ---- */
function shell(root) {
  const s = fs.readFileSync(path.join(root, 'about.html'), 'utf8'), head = s.split('</head>')[0];
  return { css: (head.match(/<link rel="stylesheet"[^>]*>|<style>[\s\S]*?<\/style>/g) || []).join(''),
    header: (s.match(/<header class="top">[\s\S]*?<\/header>/) || [''])[0], footer: (s.match(/<footer>[\s\S]*<\/footer>/) || ['<footer></footer>'])[0] };
}
const STYLE = '<style>' +
  '.ev .lede{font-size:18px;line-height:1.55;color:#c9ccd1}.ev h2{font-size:21px;margin:30px 0 10px}.ev .fine{font-size:14px;color:#a9adb3}' +
  '.evNav{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.evNav a{display:inline-block;padding:6px 12px;border:1px solid rgba(255,255,255,.18);border-radius:999px;text-decoration:none;font-size:14px}' +
  '.evSoon{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin:12px 0 6px;padding:0;list-style:none}' +
  '.evCard{border:1px solid rgba(255,255,255,.12);border-radius:12px;overflow:hidden;background:rgba(255,255,255,.03)}.evCard a{display:block;text-decoration:none;color:inherit}' +
  '.evCard img,.evCard .evPoster{display:block;width:100%;height:150px;object-fit:cover;background:#12151a}.evFig .evPoster{display:block;width:100%;height:auto;border-radius:12px}.evCard div{padding:10px 12px}.evCard b{display:block;font-size:16px;line-height:1.3}' +
  '.evCard span{display:block;font-size:13px;color:#b8bdc4;margin-top:3px}.evCard em{font-style:normal;color:#ff9f43;font-weight:600}' +
  '.evTools{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.evTools input,.evTools select{font:inherit;font-size:15px;min-height:44px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.22);background:#14171c;color:inherit;max-width:100%}' +
  '.evTools input[type=search]{flex:1 1 220px}.evTools label{display:inline-flex;align-items:center;gap:6px;font-size:14px;min-height:44px}' +
  '.evT{width:100%;border-collapse:collapse;font-size:15px}.evT th{text-align:left;font-size:13px;color:#a9adb3;font-weight:600;padding:8px 6px;border-bottom:1px solid rgba(255,255,255,.2)}' +
  '.evT td{padding:9px 6px;border-bottom:1px solid rgba(255,255,255,.08);vertical-align:top}.evT td a{font-weight:600}.evT .k{color:#ff9f43;font-size:13px;display:block}' +
  '.evT .st{font-size:12px;padding:2px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.2);white-space:nowrap}.evT .st.x{border-color:#2fbf71;color:#7be0a8}' +
  '@media(max-width:720px){.evT thead{display:none}.evT,.evT tbody,.evT tr,.evT td{display:block;width:100%}.evT tr{padding:10px 0;border-bottom:1px solid rgba(255,255,255,.1)}.evT td{border:0;padding:2px 0}}' +
  '.evFig{margin:18px 0}.evFig img{display:block;width:100%;max-height:440px;object-fit:cover;border-radius:12px;background:#12151a}.evFig figcaption{font-size:13px;color:#a9adb3;margin-top:6px}' +
  '.evFacts{display:grid;grid-template-columns:minmax(110px,max-content) 1fr;gap:8px 16px;margin:16px 0;font-size:16px}.evFacts dt{color:#a9adb3}.evFacts dd{margin:0;overflow-wrap:anywhere}' +
  '.evPill{display:inline-block;font-size:13px;font-weight:600;padding:4px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.25);margin:0 6px 6px 0}.evPill.x{border-color:#2fbf71;color:#7be0a8}.evPill.c{border-color:#e5484d;color:#ff8d8f}' +
  '.evList{list-style:none;padding:0;margin:0}.evList li{padding:9px 0;border-bottom:1px solid rgba(255,255,255,.08)}.evList b{display:block}.evList span{display:block;font-size:14px;color:#b8bdc4}' +
  '.evBtns{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.evBtns a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.25);text-decoration:none;font-weight:600}' +
  '.evMapBox{margin:18px 0}.evTabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}.evTabs button{font:inherit;font-weight:600;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:transparent;color:inherit;cursor:pointer}' +
  '.evTabs button[aria-selected=true]{background:#f4f5f7;color:#0b0c0e}.evTabs #evNearBtn{margin-left:auto}.evMap{height:440px;border-radius:12px;overflow:hidden;background:#12151a}@media(max-width:720px){.evMap{height:340px}.evTabs #evNearBtn{margin-left:0}}' +
  '.evGlobe[hidden],.evGlobePop[hidden]{display:none!important}.evMap{position:relative;z-index:0;isolation:isolate}.evBtns a:nth-child(4):last-child{grid-column:1/-1}.evCard a,.evCard a *{text-decoration:none!important}@media(max-width:640px){.evBtns{display:grid;grid-template-columns:1fr 1fr}.evBtns a{justify-content:center;text-align:center;padding:8px 10px;font-size:14px;line-height:1.25}.evBtns a.p,.evBtns a:nth-child(4):last-child{grid-column:1/-1}}' +
  '.evGlobe{display:block;margin:0 auto;touch-action:none;cursor:grab;max-width:100%}.evGlobePop{margin:8px auto;max-width:520px;padding:10px 14px;border:1px solid rgba(255,255,255,.18);border-radius:10px}.evGlobePop b,.evGlobePop span,.evGlobePop a{display:block}.evGlobePop span{font-size:14px;color:#b8bdc4}' +
  '.evRing i{display:block;width:34px;height:34px;border-radius:50%;border:3px solid #ff9f43;box-sizing:border-box;animation:evPulse 1.6s ease-out infinite}@keyframes evPulse{0%{transform:scale(.35);opacity:1}100%{transform:scale(1.25);opacity:0}}@media(prefers-reduced-motion:reduce){.evRing i{animation:none;opacity:.8}}' +
  '.evSoonTxt{color:#c2410c;font-style:normal;font-weight:700}.evT tr.soon td:first-child{box-shadow:inset 3px 0 0 #ff9f43}.evT tr.near{background:rgba(90,169,255,.07)}.evT tr.hot{background:rgba(255,159,67,.13)}.evT tr.hot td:first-child{box-shadow:inset 4px 0 0 #ff9f43}.evKm{display:block;font-size:13px;color:#8fc3ff}' +
  '#evNearBox{margin:14px 0;padding:12px 16px;border:1px solid rgba(255,159,67,.45);border-radius:12px;background:rgba(255,159,67,.06)}#evNearBox h2{margin:0 0 4px}.evNearL{list-style:none;margin:8px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px}' +
  '.evNearL a{display:block;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.12);text-decoration:none;color:inherit}.evNearL li.hot a{border-color:#ff9f43}.evNearL b,.evNearL span{display:block}.evNearL span{font-size:13px;color:#b8bdc4}.evNearL em{font-style:normal;color:#ff9f43;font-weight:700}' +
  '.evTags{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}.evTag{display:inline-block;font-size:12px;font-weight:600;line-height:1.2;padding:3px 8px;border-radius:999px;border:1px solid}.evTag.brand{border-color:#d4a72c;color:#f0c75e;background:rgba(212,167,44,.1)}.evTag.discipline{border-color:#5aa9ff;color:#8fc3ff;background:rgba(90,169,255,.08)}.evTag.era{border-color:#2fbf71;color:#7be0a8;background:rgba(47,191,113,.08)}' +
  '.evRot{position:relative}.evRot .evSlide{display:none}.evRot .evSlide.on{display:block}.evRot .evSlide img{display:block;width:100%;max-height:440px;object-fit:cover;border-radius:12px;background:#12151a}.evDots{display:flex;justify-content:center;gap:10px;margin:8px 0 0}.evDots button{width:14px;height:14px;min-width:14px;padding:0;border-radius:50%;border:2px solid #c9ccd1;background:transparent;cursor:pointer}.evDots button[aria-current=true]{background:#ff9f43;border-color:#ff9f43}.evLogo{display:block;max-height:56px;width:auto;margin:14px 0 0;background:#fff;border-radius:8px;padding:6px}' +
  '.csAddCta{margin:28px 0;padding:18px 20px;border:2px solid #e11b2b;border-radius:14px;background:rgba(225,27,43,.07)}.csAddCta h2{margin:0 0 6px}.csAddCta a.p{display:inline-flex;align-items:center;min-height:52px;padding:0 22px;border-radius:12px;background:#e11b2b;color:#fff;font-weight:700;text-decoration:none;font-size:17px}' +
  '.evPill.hot{border-color:#ff9f43;color:#ffb871}.evPill.near{border-color:#5aa9ff;color:#8fc3ff}' +
  '.evBtns a.p{background:#e11b2b;border-color:#e11b2b;color:#fff}.evCode{display:block;width:100%;min-height:96px;font:13px/1.4 ui-monospace,Menlo,Consolas,monospace;padding:8px;border-radius:8px;background:#0e1014;color:#d6d9de;border:1px solid rgba(255,255,255,.15);white-space:pre-wrap;overflow-wrap:anywhere}' +
  '</style>';
function page(sh, { url, title, desc, body, lang = 'en', alt = null, ld = null, img = null, imgAlt = '', noindex = false }) {
  const hl = alt ? Object.entries(alt).map(([k, v]) => '<link rel="alternate" hreflang="' + k + '" href="' + v + '">').join('') : '';
  const og = img ? '<meta property="og:image" content="' + esc(img) + '"><meta property="og:image:alt" content="' + esc(imgAlt || title) + '"><meta name="twitter:image" content="' + esc(img) + '">' : '';
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title>' +
    '<meta name="description" content="' + esc(desc) + '">' + (noindex ? '<meta name="robots" content="noindex,follow">' : '') + '<link rel="canonical" href="' + url + '">' +
    '<link rel="icon" type="image/png" href="/assets/curvescout-mark-192.png"><meta property="og:type" content="website"><meta property="og:title" content="' + esc(title) + '">' +
    '<meta property="og:description" content="' + esc(desc) + '"><meta property="og:url" content="' + url + '"><meta name="twitter:card" content="summary_large_image">' + og + hl +
    '<link rel="alternate" type="text/calendar" title="CurveScout motorcycle events" href="/events/curvescout-events.ics">' +
    sh.css + STYLE + (ld ? '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>' : '') +
    '</head><body>' + sh.header + '<main class="w ev">' + body + '</main>' + sh.footer + '</body></html>';
}
function write(root, rel, s, changed) {
  const p = path.join(root, rel); let old = null; try { old = fs.readFileSync(p, 'utf8'); } catch (e) {}
  if (old === s) return; fs.mkdirSync(path.dirname(p), { recursive: true }); try { fs.unlinkSync(p); } catch (e) {} fs.writeFileSync(p, s); changed.push(rel);
}

/* ---- Wikimedia Commons photographs (runs in GitHub Actions, which can reach Commons) ---- */
const GENERIC = new Set(('motorcycle motorcycles moto motor motos bike bikes biker bikers week weeks rally rallye rallies festival fest days day show shows expo meeting meet treffen ride rides ' +
  'run international national annual the of and de la le du des del der die das und in on at for tour club grand prix gp round race races racing world championship superbike worldsbk ' +
  'motogp mxgp speedway trial trialgp event events travellers travelers meeting horizons unlimited open house experience owners riders rider spring fall autumn summer winter ' +
  'american british german italian french spanish dutch czech austrian australian japanese malaysian indonesian thai qatar brazilian argentine portuguese hungarian catalan valencian ' +
  'community classic classics vintage custom adventure dual sport new york san la').split(' '));
const STOPW = new Set('the of and de la le du des del der die das und in on at for a an motorcycle motorcycles moto motos motorrad'.split(' '));
/* r131: every significant word of the event's name, as whole words (r130 matched single words inside others:
   "Africa Eco Race" took photographs of African elephants, "24 Heures Motos" a 1957 car race at Reims) */
export function nameWords(name) { return slug(name).split('-').filter(w => w && !STOPW.has(w)); }
export function titleMatches(name, fileTitle) { const tw = new Set(slug(String(fileTitle).replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '')).split('-')); const nw = nameWords(name);
  /* a one-word name (Elefantentreffen, Erzbergrodeo) needs a long word AND a motorcycle word in the title (Pinguinos must not bring penguins) */
  if (nw.length === 1) return nw[0].length >= 8 && tw.has(nw[0]) && [...tw].some(w => /^(moto|motos|motorrad|motorraeder|motorcycle|motorcycles|motorbike|bike|bikes|biker|bikers|rally|treffen|rodeo|enduro|race|racing|rider|riders|ktm|bmw|harley)$/.test(w));
  if ([...tw].some(w => /^(car|cars|toyota|peugeot|buggy|buggies|truck|trucks|lorry|automobile|porsche|ferrari|audi|ford|nissan|mitsubishi|hilux|elephant|elephants|bird|birds)$/.test(w))) return false;   /* not a motorcycle picture */
  return nw.length >= 2 && nw.every(w => tw.has(w) || tw.has(w + 's') || (w.endsWith('s') && tw.has(w.slice(0, -1)))); }
/* a logo must name the whole event, motorcycle words included ("Logo 24 heures" is the car race at Le Mans, not the 24 Heures Motos) */
export function logoMatches(name, fileTitle) { const tw = new Set(slug(String(fileTitle).replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '')).split('-'));
  const nw = slug(name).split('-').filter(w => w && !/^(the|of|and|de|la|le|du|des|del|der|die|das|und|in|on|at|for|a|an)$/.test(w)); return tw.has('logo') && nw.length >= 2 && nw.every(w => tw.has(w)); }
export function photoTokens(name) { return slug(name).split('-').filter(t => t.length >= 5 && !GENERIC.has(t) && !/^\d+$/.test(t)); }
async function photos(root, events, budget = 8) {
  /* r130 (owner: "biker events need 3 rotating pics each and a logo"): up to three photographs and one logo per event.
     Photographs: the event's name in the file title, CC0 / CC BY / CC BY-SA / public domain, 800 px wide, credit kept.
     Logo: only a file Commons itself publishes under a free licence or as public domain (text logos mostly) - never a
     copied trademark file from somewhere else. Where Commons has nothing, the page keeps its map poster. */
  const F = path.join(root, 'data/events/photos.json'); let db = {}; try { db = JSON.parse(fs.readFileSync(F, 'utf8')); } catch (e) {}
  for (const [k, v] of Object.entries(db)) if (v && v.file && !v.files) db[k] = { files: [{ file: v.file, w: v.w, h: v.h, page: v.page, license: v.license, licenseUrl: v.licenseUrl, artist: v.artist }], tried: v.tried };
  const dir = path.join(root, 'assets/events'); fs.mkdirSync(dir, { recursive: true });
  let bytes = 0; for (const f of fs.readdirSync(dir)) bytes += fs.statSync(path.join(dir, f)).size;
  const CAP = 18 * 1024 * 1024, now = Date.now(), UA = { 'User-Agent': 'CurveScout/1.0 (https://curvescout.com; events calendar photo credits)' };
  const ok = /^(CC0|CC BY(-SA)? [1-4]\.0|CC BY(-SA)? [1-4]\.0 .*|Public domain|PD.*)$/i;
  const todo = events.filter(e => { const r = db[e.id]; const n = r && r.files ? r.files.length : 0; return nameWords(e.name).length >= 1 && n < 3 && (!r || now - Date.parse(r.tried || 0) > 30 * dayMs); }).slice(0, budget);
  const credit = md => ((md.Artist || {}).value || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Wikimedia Commons contributor';
  const search = async (q, w) => { const api = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=' + encodeURIComponent(q) +
      '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=' + w + '&iiextmetadatafilter=LicenseShortName|LicenseUrl|Artist';
    const j = await (await fetch(api, { headers: UA, signal: AbortSignal.timeout(12000) })).json(); return Object.values((j.query || {}).pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0)); };
  let got = 0;
  for (const e of todo) {
    if (bytes > CAP) break;
    const tok = photoTokens(e.name), rec = db[e.id] && db[e.id].files ? db[e.id] : { files: [] }; rec.tried = new Date().toISOString(); db[e.id] = rec;
    const have = new Set(rec.files.map(f => f.page));
    try {
      const q = nameWords(e.name).map(t => 'intitle:' + t).join(' ');
      for (const p of await search(q + ' filetype:bitmap', 800)) {
        if (rec.files.length >= 3 || bytes > CAP) break;
        const ii = (p.imageinfo || [])[0]; if (!ii || have.has(ii.descriptionurl)) continue;
        const title = slug(p.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''));
        if (!titleMatches(e.name, p.title)) continue;
        if (/logo|map|karte|poster|plakat|flyer|ticket|badge|patch|sticker|diagram|chart|coat-of-arms|wappen|portrait|signature/.test(title)) continue;
        if (!/jpeg|png/.test(ii.mime || '') || (ii.width || 0) < 800 || (ii.height || 0) < 450) continue;
        const md = ii.extmetadata || {}, lic = ((md.LicenseShortName || {}).value || '').trim(); if (!ok.test(lic)) continue;
        const buf = Buffer.from(await (await fetch(ii.thumburl || ii.url, { headers: UA, signal: AbortSignal.timeout(20000) })).arrayBuffer());
        if (buf.length < 15000 || buf.length > 300000) continue;
        const file = 'assets/events/' + e.id + (rec.files.length ? '-' + (rec.files.length + 1) : '') + '.jpg'; fs.writeFileSync(path.join(root, file), buf); bytes += buf.length; got++;
        rec.files.push({ file, w: ii.thumbwidth || 800, h: ii.thumbheight || null, page: ii.descriptionurl, license: lic, licenseUrl: (md.LicenseUrl || {}).value || null, artist: credit(md) }); have.add(ii.descriptionurl);
      }
      if (!rec.logo) for (const p of await search(q + ' intitle:logo', 320)) {
        const ii = (p.imageinfo || [])[0]; if (!ii) continue;
        const title = slug(p.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, '')); if (!logoMatches(e.name, p.title)) continue;
        const md = ii.extmetadata || {}, lic = ((md.LicenseShortName || {}).value || '').trim(); if (!ok.test(lic)) continue;
        const buf = Buffer.from(await (await fetch(ii.thumburl || ii.url, { headers: UA, signal: AbortSignal.timeout(20000) })).arrayBuffer());
        if (buf.length < 500 || buf.length > 120000) continue;
        const file = 'assets/events/' + e.id + '-logo.png'; fs.writeFileSync(path.join(root, file), buf); bytes += buf.length;
        rec.logo = { file, page: ii.descriptionurl, license: lic, licenseUrl: (md.LicenseUrl || {}).value || null, artist: credit(md) }; break;
      }
    } catch (err) { rec.error = String(err && err.message || err).slice(0, 80); }
  }
  fs.mkdirSync(path.dirname(F), { recursive: true }); try { fs.unlinkSync(F); } catch (e) {} fs.writeFileSync(F, JSON.stringify(db, null, 0));
  return { looked: todo.length, got, mb: +(bytes / 1048576).toFixed(1) };
}

/* ---- what an event is associated with: the make, the kind of racing, the era (owner: "highlight brand associations
   ie harley or era or speedway vs motogp") - read from the name, the type and the championship, never guessed beyond them ---- */
const BRANDS = [['Harley-Davidson', /harley|h\.o\.g\.|\bhog\b|european bike week|bike week faak/i], ['Ducati', /ducati/i], ['BMW Motorrad', /\bbmw\b/i], ['KTM', /\bktm\b/i], ['Triumph', /triumph/i],
  ['Royal Enfield', /royal enfield/i], ['Vespa', /vespa/i], ['Lambretta', /lambretta/i], ['Kawasaki', /kawasaki/i], ['Yamaha', /yamaha/i], ['Honda', /honda/i], ['Suzuki', /suzuki/i], ['Aprilia', /aprilia/i],
  ['Moto Guzzi', /moto guzzi/i], ['Indian Motorcycle', /indian (motorcycle|riders)/i], ['Can-Am', /can-am/i], ['Husqvarna', /husqvarna/i], ['GasGas', /gas ?gas/i], ['Beta', /^beta /i], ['Ural', /\bural\b/i], ['Touratech', /touratech/i]];
function tagsOf(e) {
  const n = e.name, s = e.series || '', t = [];
  for (const [b, re] of BRANDS) if (re.test(n)) t.push({ k: 'brand', v: b });
  const d = s === 'MotoGP' ? 'MotoGP'
    : /WorldSBK|Superbike|MotoAmerica|ASBK|Asia Road Racing/i.test(s + ' ' + n) ? 'Superbike' : /Endurance|24 Heures|8 Hours|Bol d/i.test(s + ' ' + n) ? 'Endurance'
    : /speedway/i.test(n) ? 'Speedway' : /supercross/i.test(s + ' ' + n) ? 'Supercross' : /MXGP|motocross|Pro Motocross/i.test(s + ' ' + n) ? 'Motocross'
    : /trial/i.test(n) ? 'Trial' : /\bTT\b|North West 200|Southern 100|Cookstown|Tandragee|Armoy|Skerries|Walderstown|Manx Grand Prix|Macau|road races|Pre-TT|Imatranajo|Hengelo|Frohburg|Chimay/i.test(n) ? 'Road racing on public roads'
    : /dakar|baja|rally raid|rallye du maroc|desert|africa eco|sertoes|finke|hattah|morocco desert/i.test(n) ? 'Rally raid' : /hard enduro|erzberg|romaniacs|getzen|roof of africa|sea to sky|abestone|hixpania|silver kings|wildwood|valleys xtreme/i.test(n) ? 'Hard enduro'
    : /enduro|enduropale|beach race|sand race|sand storm/i.test(n) ? 'Enduro & beach racing' : /sprint|drag|bonneville|speed trials|malle mile|flat track/i.test(n) ? 'Sprint & land speed' : e.cls === 'race' ? 'Racing' : null;
  if (d) t.push({ k: 'discipline', v: d });
  if (/vintage|heritage|concours/.test(e.cls) || /classic|vintage|oldtimer|d'epoca|revival|cannonball|legende|amca|milano-taranto/i.test(n)) t.push({ k: 'era', v: 'Classic & vintage' });
  if (/custom/.test(e.cls) || /custom|hot rod|bike shed|born-free|mama tried|handbuilt|wheels and waves|glemseck|cafe racer|swank/i.test(n)) t.push({ k: 'era', v: 'Custom & café racer' });
  if (/scooter/.test(e.cls) || /vespa|lambretta|scooter/i.test(n)) { if (!t.some(x => x.v === 'Scooters')) t.push({ k: 'era', v: 'Scooters' }); }
  if (/adventure/.test(e.cls) || /adventure|overland|horizons unlimited|gs trophy|ténéré|tenere|dual ?sport/i.test(n)) t.push({ k: 'era', v: 'Adventure' });
  return t;
}
const chips = (t, cls = '') => t.map(x => '<span class="evTag ' + x.k + cls + '">' + esc(x.v) + '</span>').join('');

/* ---- the picture of an event without a photograph: a map poster drawn from the site's own data ----
   The region around the event (country outlines, Natural Earth 1:50m, as the globe uses), the start of every CurveScout
   ride nearby as a red speck, the event as an orange ring, and the date, name and place set in the site's type. */
const ROT_JS = '<script>(function(){var f=document.querySelector(".evRot");if(!f)return;var s=f.querySelectorAll(".evSlide"),d=f.querySelectorAll(".evDots button"),i=0,t=null,still=false;try{still=matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){}' +
  'function go(n){s[i].classList.remove("on");if(d[i])d[i].removeAttribute("aria-current");i=(n+s.length)%s.length;s[i].classList.add("on");if(d[i])d[i].setAttribute("aria-current","true")}' +
  'for(var k=0;k<d.length;k++)(function(k){d[k].addEventListener("click",function(){go(k);stop()})})(k);function stop(){if(t){clearInterval(t);t=null}}' +
  'if(!still)t=setInterval(function(){go(i+1)},5000);f.addEventListener("mouseenter",stop);f.addEventListener("focusin",stop)})();</script>';
const placeOf = e => [e.town ? ((e.townKm || 0) > 6 ? 'near ' : '') + e.town : null, e.country].filter(Boolean).join(', ');
let WORLD = null;
function world(root) { if (WORLD) return WORLD; try {
  /* 1:110m outlines where they exist (light enough for a page), 1:50m only for the small countries 1:110m leaves out */
  const c110 = JSON.parse(fs.readFileSync(path.join(root, 'assets/vendor/globe-countries.json'), 'utf8')).countries, have = new Set(c110.map(c => c.c));
  const c50 = JSON.parse(fs.readFileSync(path.join(root, 'assets/vendor/globe-countries-50m.json'), 'utf8')).countries.filter(c => !have.has(c.c));
  WORLD = c110.concat(c50).map(c => {
  let a = 180, b = -180, cmin = 90, cmax = -90; for (const ring of c.r) for (const [x, y] of ring) { if (x < a) a = x; if (x > b) b = x; if (y < cmin) cmin = y; if (y > cmax) cmax = y; }
  return { c: c.c, r: c.r, bb: [a, cmin, b, cmax] }; }); } catch (e) { WORLD = []; } return WORLD; }
const MON3 = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function posterSVG(root, e, n, rides, place, compact = false) {
  const W = 1200, Hh = 630, k = compact ? 315 / 2.4 : 315 / 3.2, cl = Math.cos(e.lat * Math.PI / 180), X = lon => +(W * (compact ? 0.5 : 0.36) + (lon - e.lon) * cl * k).toFixed(1), Y = lat => +(Hh / 2 - (lat - e.lat) * k).toFixed(1);
  const hw = (W * 0.7) / (cl * k), hh = 3.6, box = [e.lon - hw, e.lat - hh, e.lon + hw, e.lat + hh];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let land = '', mine = '';
  for (const c of world(root)) { if (c.bb[2] < box[0] || c.bb[0] > box[2] || c.bb[3] < box[1] || c.bb[1] > box[3]) continue;
    let d = ''; for (const ring of c.r) {
      let ra = 180, rb = -180, rc = 90, rd = -90; for (const [x, y] of ring) { if (x < ra) ra = x; if (x > rb) rb = x; if (y < rc) rc = y; if (y > rd) rd = y; }
      if (rb < box[0] || ra > box[2] || rd < box[1] || rc > box[3]) continue;
      /* one point every 5 px is all the eye needs at this size; points far outside the frame collapse onto its margin */
      let lx = 1e9, ly = 1e9, pts = 0, seg = '';
      for (const [x, y] of ring) { const px = Math.round(clamp(X(x), -40, W + 40)), py = Math.round(clamp(Y(y), -40, Hh + 40)); if (Math.abs(px - lx) + Math.abs(py - ly) < 9) continue; seg += (pts ? 'L' : 'M') + px + ' ' + py; lx = px; ly = py; pts++; }
      if (pts > 2) d += seg + 'Z'; }
    if (!d) continue; if (c.c === (e.cc || '').toUpperCase()) mine += d; else land += d; }
  const seen = new Set(), specks = rides.filter(r => Math.abs(r.la - e.lat) < hh && Math.abs(r.lo - e.lon) < hw).map(r => Math.round(X(r.lo) / 4) * 4 + ' ' + Math.round(Y(r.la) / 4) * 4).filter(p => !seen.has(p) && seen.add(p)).slice(0, 300).map(p => 'M' + p + 'h0').join('');
  const big = n.kind === 'exact' ? (n.a.getUTCMonth() === n.b.getUTCMonth() ? (+n.a === +n.b ? n.a.getUTCDate() : n.a.getUTCDate() + '–' + n.b.getUTCDate()) + ' ' + MON3[n.a.getUTCMonth()] : n.a.getUTCDate() + ' ' + MON3[n.a.getUTCMonth()] + ' – ' + n.b.getUTCDate() + ' ' + MON3[n.b.getUTCMonth()])
    : n.kind === 'window' ? (n.alt != null ? MON3[n.m] + ' / ' + MON3[n.alt] : 'USUALLY ' + MON3[n.m]) : n.kind === 'cancelled' ? 'CANCELLED' : 'NOT THIS YEAR';
  const yr = n.kind === 'exact' ? String(n.b.getUTCFullYear()) : n.kind === 'window' ? String(n.y) + ' · dates to come' : '';
  const words = String(e.name).split(/\s+/), lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > 20 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) lines.push(cur);
  const L = lines.slice(0, 3); if (lines.length > 3) L[2] = L[2].replace(/\s*\S*$/, '') + '…';
  const fs1 = L.length > 2 ? 54 : 62, y0 = 300 - (L.length - 1) * fs1 * 0.5;
  const ex = X(e.lon), ey = Y(e.lat);
  return '<svg class="evPoster" viewBox="0 0 1200 630" role="img" aria-label="' + esc('Map: ' + e.name + ', ' + place) + '" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">' +
    '<defs><linearGradient id="g' + e.id + '" x1="0" x2="1"><stop offset=".38" stop-color="#0b0c0e" stop-opacity="0"/><stop offset=".62" stop-color="#0b0c0e" stop-opacity=".93"/></linearGradient>' +
    '<radialGradient id="h' + e.id + '"><stop offset="0" stop-color="#ff9f43" stop-opacity=".55"/><stop offset="1" stop-color="#ff9f43" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="1200" height="630" fill="#0d1620"/><path d="' + land + '" fill="#1a2028" stroke="#323b47" stroke-width="1.2"/><path d="' + mine + '" fill="#232d38" stroke="#4a5666" stroke-width="1.6"/>' +
    '<path d="' + specks + '" stroke="#e11b2b" stroke-opacity=".6" stroke-width="6" stroke-linecap="round"/><circle cx="' + ex + '" cy="' + ey + '" r="70" fill="url(#h' + e.id + ')"/><circle cx="' + ex + '" cy="' + ey + '" r="15" fill="none" stroke="#ff9f43" stroke-width="5"/><circle cx="' + ex + '" cy="' + ey + '" r="6" fill="#ff9f43"/>' +
    (compact ? '</svg>' : '') + (compact ? '' : '<rect width="1200" height="630" fill="url(#g' + e.id + ')"/><g font-family="\'Barlow Condensed\',\'Bricolage Grotesque\',system-ui,sans-serif" fill="#f4f5f7">' +
    '<text x="1150" y="' + (y0 - fs1 - 46) + '" text-anchor="end" font-size="64" font-weight="700" fill="#ff9f43">' + esc(big) + '</text>' +
    '<text x="1150" y="' + (y0 - fs1 + 2) + '" text-anchor="end" font-size="30" fill="#c9ccd1">' + esc(yr) + '</text>' +
    L.map((l, i) => '<text x="1150" y="' + (y0 + i * fs1 + 18) + '" text-anchor="end" font-size="' + fs1 + '" font-weight="700">' + esc(l) + '</text>').join('') +
    '<text x="1150" y="' + (y0 + L.length * fs1 + 30) + '" text-anchor="end" font-size="28" fill="#c9ccd1">' + esc((CLS[e.cls] || 'Motorcycle event') + ' · ' + place) + '</text>' +
    '<text x="1150" y="600" text-anchor="end" font-size="22" fill="#8b929c">CurveScout · red: rides starting nearby</text></g></svg>');
}

/* ---- the build ---- */
export async function build(root = '.', { today = null, withPhotos = false, stage = false } = {}) {
  today = today || iso(new Date());
  const T = D(today), H = new Date(T.getTime() + 366 * dayMs);
  const master = JSON.parse(fs.readFileSync(path.join(root, 'data/events/master.json'), 'utf8'));
  /* the travel-advice zones the planner holds (r126) stay out of the calendar too */
  let held = new Set(); try { const z = JSON.parse(fs.readFileSync(path.join(root, 'data/events/held-countries.json'), 'utf8')); held = new Set(z.cc || []); } catch (e) {}
  const all = master.events.filter(e => !held.has(e.cc));
  let photoRun = null; if (withPhotos) { try { photoRun = await photos(root, all.filter(e => e.status === 'scheduled')); } catch (e) { photoRun = { error: String(e.message || e).slice(0, 80) }; } }
  const sh = shell(root), changed = [];
  let PH = {}; try { PH = JSON.parse(fs.readFileSync(path.join(root, 'data/events/photos.json'), 'utf8')); } catch (e) {}
  /* every stored photograph and logo is checked against the rule again on every run; one that fails it is deleted */
  { const byId = Object.fromEntries(all.map(e => [e.id, e])); let purged = 0; const rm = f => { try { fs.rmSync(path.join(root, f)); } catch (e) {} purged++; };
    for (const [id, r] of Object.entries(PH)) { const e = byId[id]; const t = f => decodeURIComponent(String(f.page || '').split('/File:').pop() || '');
      const fl = r.files || (r.file ? [r] : []); const keep = fl.filter(f => e && titleMatches(e.name, t(f))); fl.filter(f => !keep.includes(f)).forEach(f => rm(f.file));
      if (r.logo && !(e && logoMatches(e.name, t(r.logo)))) { rm(r.logo.file); delete r.logo; }
      PH[id] = { files: keep.map((f, i) => f), tried: r.tried, ...(r.logo ? { logo: r.logo } : {}) }; }
    const known = new Set(Object.values(PH).flatMap(r => [].concat(r.files || [], r.logo ? [r.logo] : []).map(f => f.file)));
    const ad = path.join(root, 'assets/events'); if (fs.existsSync(ad)) for (const f of fs.readdirSync(ad)) if (!known.has('assets/events/' + f)) { rm('assets/events/' + f); changed.push('assets/events/' + f); }
    if (purged) { const pf = path.join(root, 'data/events/photos.json'); try { fs.unlinkSync(pf); } catch (e) {} fs.writeFileSync(pf, JSON.stringify(PH)); changed.push('data/events/photos.json'); } }
  const photosOf = e => { const p = PH[e.id]; const fl = p && (p.files || (p.file ? [p] : [])) || []; return fl.filter(f => f.file && fs.existsSync(path.join(root, f.file))).slice(0, 3); };
  const logoOf = e => { const p = PH[e.id]; return p && p.logo && fs.existsSync(path.join(root, p.logo.file)) ? p.logo : null; };
  const ogOf = e => { const f = photosOf(e)[0]; if (f) return { src: '/' + f.file, abs: B + '/' + f.file, photo: f };
    const c = 'assets/og/' + e.cc + '.png'; return fs.existsSync(path.join(root, c)) ? { src: '/' + c, abs: B + '/' + c, photo: null } : { src: '/assets/og-default.png', abs: B + '/assets/og-default.png', photo: null }; };
  { const bySer = {}; for (const e of all) if (e.series && e.prec === 'x' && e.status === 'scheduled') (bySer[e.series] = bySer[e.series] || []).push(e);
    for (const list of Object.values(bySer)) { list.sort((a, b) => a.start.localeCompare(b.start)); list.forEach((e, i) => { e.round = i + 1; e.rounds = list.length; }); } }
  for (const e of all) { e.tags = tagsOf(e); }
  for (const e of all) { e.n = nextOf(e, today); e.t = sortDate(e.n); e.url_ = '/events/e/' + e.id + '.html'; }
  const sched = all.filter(e => e.n.kind === 'exact' || e.n.kind === 'window');
  const upcoming = sched.filter(e => e.t <= H.getTime()).sort((a, b) => a.t - b.t || a.name.localeCompare(b.name));
  const soon = upcoming.filter(e => e.n.kind === 'exact' && (e.n.on || e.n.days <= 60)).slice(0, 12);
  const countries = {}; for (const e of all) (countries[e.country] = countries[e.country] || []).push(e);
  const cpage = Object.fromEntries(Object.entries(countries).filter(([, v]) => v.length >= 5).map(([c]) => [c, '/events/' + slug(c) + '.html']));

  /* rides and passes nearby, from what the site already holds */
  let rides = []; try { const c = JSON.parse(fs.readFileSync(path.join(root, 'data/index/core.json'), 'utf8')); const F = c.fields, ix = n => F.indexOf(n);
    const pages = new Set(); for (const f of fs.readdirSync(root).filter(f => /^sitemap-rides-.*\.xml$/.test(f))) for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/\/rides\/([^<]+)\.html</g)) pages.add(m[1]);
    const TI = ix('tier'), TR = (c.codes || {}).tier || [];
    rides = c.rows.filter(r => !(Number.isInteger(r[TI]) && TR[r[TI]] === 'REJECTED')).map(r => ({ i: r[ix('i')], la: +r[ix('la')], lo: +r[ix('lo')], km: r[ix('km')], s: r[ix('s')], t: r[ix('t')], page: pages.has(r[ix('i')]) })).filter(r => Number.isFinite(r.la));
  } catch (e) { rides = []; }
  let flags = new Set(); try { flags = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data/route-flags.json'), 'utf8')).blocked || {})); } catch (e) {}
  /* rides held by the quality rules (misleading name, duplicate) are not recommended from event pages or cards */
  try { for (const k of Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data/index/ride-quality.json'), 'utf8')))) flags.add(k); } catch (e) {}
  rides = rides.filter(r => !flags.has(r.i));
  let passes = []; try { passes = (JSON.parse(fs.readFileSync(path.join(root, 'data/passes.json'), 'utf8')).passes || []).filter(p => Array.isArray(p.at)); } catch (e) {}
  const passPage = p => { const f = 'passes/' + slug(p.n) + '.html'; return fs.existsSync(path.join(root, f)) ? '/' + f : null; };
  const ridesNear = e => { const near = rides.map(r => ({ r, km: hav(e.lat, e.lon, r.la, r.lo) })).filter(x => x.km <= 90).sort((a, b) => (b.r.s || 0) - (a.r.s || 0) || a.km - b.km);
    const withPage = near.filter(x => x.r.page).slice(0, 6); return withPage.length >= 4 ? withPage : withPage.concat(near.filter(x => !x.r.page).slice(0, 6 - withPage.length)); };
  const rideHref = r => r.page ? '/rides/' + r.i + '.html' : '/#/ride/' + encodeURIComponent(r.i);
  const passesNear = e => passes.map(p => ({ p, km: hav(e.lat, e.lon, p.at[0], p.at[1]) })).filter(x => x.km <= 120).sort((a, b) => a.km - b.km).slice(0, 6);

  const cell = e => { const o = ogOf(e); return '<li class="evCard"><a href="' + e.url_ + '">' + (o.photo ? '<img src="' + o.src + '" alt="" loading="lazy" width="600" height="315">' : posterSVG(root, e, e.n, rides, placeOf(e), true)) + '<div><em>' + esc(countdown(e.n)) + '</em><b>' + esc(e.name) + '</b>' + (e.tags.length ? '<span class="evTags">' + chips(e.tags) + '</span>' : '') + '<span>' +
    esc(whenText(e.n)) + '</span><span>' + esc(placeOf(e)) + '</span></div></a></li>'; };
  const row = e => '<tr data-id="' + e.id + '" data-s="' + esc(e.series || '') + '" data-b="' + esc(e.tags.filter(x => x.k === 'brand').map(x => x.v).join('|')) + '" data-d="' + esc((e.tags.find(x => x.k === 'discipline') || {}).v || '') + '" data-c="' + esc(e.country) + '" data-g="' + esc(GROUP(e.cls)) + '" data-m="' + (e.n.kind === 'exact' ? e.n.a.getUTCMonth() : e.n.m) + '" data-x="' + (e.n.kind === 'exact' ? 1 : 0) + '">' +
    '<td>' + esc(shortWhen(e.n)) + (countdown(e.n) ? '<span class="k">' + esc(countdown(e.n)) + '</span>' : '') + '</td>' +
    '<td><a href="' + e.url_ + '">' + ICON(e.cls) + ' ' + esc(e.name) + '</a>' + (e.tags.length ? '<span class="evTags">' + chips(e.tags) + '</span>' : '') + '</td><td>' + esc(CLS[e.cls] || e.cls) + (e.series ? '<span class="k">' + esc(e.series) + (e.round ? ', round ' + e.round + ' of ' + e.rounds : '') + '</span>' : '') + '</td><td>' + esc(placeOf(e)) + '<span class="evKm"></span></td>' +
    '<td><span class="st' + (e.n.kind === 'exact' ? ' x' : '') + '">' + (e.n.kind === 'exact' ? 'Dates confirmed' : 'Usual month') + '</span></td></tr>';
  const table = (list, id) => '<table class="evT" id="' + id + '"><thead><tr><th scope="col">When</th><th scope="col">Event</th><th scope="col">Type</th><th scope="col">Where</th><th scope="col">Dates</th></tr></thead><tbody>' + list.map(row).join('') + '</tbody></table>';
  const tools = list => { const cs = [...new Set(list.map(e => e.country))].sort(), gs = [...new Set(list.map(e => GROUP(e.cls)))].sort();
    return '<div class="evTools" role="search"><input type="search" id="evQ" placeholder="Search events or places" aria-label="Search events or places">' +
      '<select id="evC" aria-label="Country"><option value="">All countries</option>' + cs.map(c => '<option>' + esc(c) + '</option>').join('') + '</select>' +
      '<select id="evG" aria-label="Type"><option value="">All types</option>' + gs.map(c => '<option>' + esc(c) + '</option>').join('') + '</select>' +
      (list.some(e => e.series) ? '<select id="evS" aria-label="Championship"><option value="">All championships</option>' + [...new Set(list.map(e => e.series).filter(Boolean))].sort().map(c => '<option>' + esc(c) + '</option>').join('') + '</select>' : '') +
      (brandsL => brandsL.length ? '<select id="evB" aria-label="Make"><option value="">All makes</option>' + brandsL.map(c => '<option>' + esc(c) + '</option>').join('') + '</select>' : '')([...new Set(list.flatMap(e => e.tags.filter(x => x.k === 'brand').map(x => x.v)))].sort()) +
      (dl => dl.length ? '<select id="evD" aria-label="Kind of racing"><option value="">All kinds of racing</option>' + dl.map(c => '<option>' + esc(c) + '</option>').join('') + '</select>' : '')([...new Set(list.map(e => (e.tags.find(x => x.k === 'discipline') || {}).v).filter(Boolean))].sort()) +
      '<select id="evM" aria-label="Month"><option value="">Any month</option>' + M.map((m, i) => '<option value="' + i + '">' + m + '</option>').join('') + '</select>' +
      '<label><input type="checkbox" id="evX"> Confirmed dates only</label></div><p class="fine" id="evN" aria-live="polite"></p>'; };
  const FILTER_JS = '<script>(function(){var q=document.getElementById("evQ");if(!q)return;var c=document.getElementById("evC"),g=document.getElementById("evG"),m=document.getElementById("evM"),x=document.getElementById("evX"),n=document.getElementById("evN"),sr=document.getElementById("evS")||{value:""},br=document.getElementById("evB")||{value:""},di=document.getElementById("evD")||{value:""},rows=[].slice.call(document.querySelectorAll(".evT tbody tr"));' +
    'function f(){var s=q.value.toLowerCase().trim(),k=0;rows.forEach(function(r){var ok=(!s||r.textContent.toLowerCase().indexOf(s)>=0)&&(!c.value||r.dataset.c===c.value)&&(!g.value||r.dataset.g===g.value)&&(!m.value||r.dataset.m===m.value)&&(!x.checked||r.dataset.x==="1")&&(!sr.value||r.dataset.s===sr.value)&&(!br.value||(r.dataset.b||"").split("|").indexOf(br.value)>=0)&&(!di.value||r.dataset.d===di.value);r.hidden=!ok;if(ok)k++});n.textContent=k+" of "+rows.length+" events shown"}' +
    '[q,c,g,m,x,sr,br,di].forEach(function(el){if(!el.addEventListener)return;el.addEventListener("input",f);el.addEventListener("change",f)});f()})();</script>';
  const mapBox = (sc, what) => '<section class="evMapBox" id="evApp" data-scope="' + sc + '" aria-label="' + esc(what) + ' on the map"><div class="evTabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-v="map">Map</button><button type="button" role="tab" aria-selected="false" data-v="globe">Globe</button><button type="button" id="evNearBtn">📍 Near me</button></div>' +
    '<div id="evMap" class="evMap"></div><canvas id="evGlobe" class="evGlobe" hidden aria-label="Globe with the events"></canvas><div id="evGlobePop" class="evGlobePop" hidden></div>' +
    '<p class="fine">Orange: dates confirmed · grey: usual month · pulsing ring: on now or within six weeks. “Near me” uses the start you set in the planner, or asks your browser - it stays on your device. <a href="/#/world">Open the CurveScout globe</a> · <a href="/#/atlas">Open the ride atlas</a></p></section><div id="evNearBox" hidden></div>';
  const stamp = d => d.getUTCDate() + ' ' + M[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  const NOTE = '<p class="fine">Dates come from the organisers and championships. A confirmed date is shown as a date; where only the usual month is known, it says so - organisers often publish the next dates a few months ahead. Check the organiser’s page before you ride a long way. This calendar is rebuilt automatically several times a day; last rebuilt ' + stamp(T) + '.</p>';

  /* ---- the calendar ---- */
  const ldList = list => list.filter(e => e.n.kind === 'exact').slice(0, 60).map(e => evLd(e, ogOf(e).abs));
  const evLd = (e, img) => ({ '@type': 'Event', name: e.name, startDate: iso(e.n.a), endDate: iso(e.n.b), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url: B + e.url_, image: [img], description: (e.note || (CLS[e.cls] || 'Motorcycle event') + ' in ' + placeOf(e)).slice(0, 300),
    location: { '@type': 'Place', name: placeOf(e), address: { '@type': 'PostalAddress', addressLocality: e.town || undefined, addressCountry: (e.cc || '').toUpperCase() }, geo: { '@type': 'GeoCoordinates', latitude: e.lat, longitude: e.lon } },
    ...(e.official && e.url ? { organizer: { '@type': 'Organization', name: e.organiser || host(e.url), url: e.url } } : {}) });
  const nExact = upcoming.filter(e => e.n.kind === 'exact').length, nCountries = new Set(all.map(e => e.country)).size;
  const cnav = '<nav class="evNav" aria-label="Countries">' + Object.entries(cpage).sort((a, b) => countries[b[0]].length - countries[a[0]].length).map(([c, u]) => '<a href="' + u + '">' + esc(c) + ' (' + countries[c].length + ')</a>').join('') + '</nav>';
  const stopped = all.filter(e => e.n.kind === 'cancelled' || e.n.kind === 'paused');
  const idxBody = '<nav class="crumb"><a href="/">CurveScout</a> › Motorcycle events</nav><h1>Motorcycle events calendar: rallies, festivals, races and shows</h1>' +
    '<p class="lede">' + all.length + ' biker events in ' + nCountries + ' countries - bike weeks, winter rallies, adventure festivals, brand meets, vintage runs, charity rides, races and shows. ' +
    upcoming.length + ' of them happen in the next twelve months, ' + nExact + ' with confirmed dates. Every event has its own page with the dates, the place, the organiser and the best rides around it.</p>' +
    '<div class="evBtns"><a class="p" href="#calendar">Open the calendar</a><a href="/events/curvescout-events.ics">Add the dates to your calendar</a><a href="/#/world">See them on the globe</a><a href="/partners/">Put events on your website</a></div>' +
    mapBox('all', 'Motorcycle events') +
    (soon.length ? '<h2>Coming up</h2><ul class="evSoon">' + soon.map(cell).join('') + '</ul>' : '') +
    '<h2 id="calendar">The next twelve months</h2>' + NOTE + tools(upcoming) + table(upcoming, 'evAll') +
    (stopped.length ? '<h2>Not running this year</h2><ul class="evList">' + stopped.map(e => '<li><b><a href="' + e.url_ + '">' + esc(e.name) + '</a></b><span>' + esc(whenText(e.n)) + (e.note ? ' - ' + esc(e.note) : '') + '</span></li>').join('') + '</ul>' : '') +
    '<section class="csAddCta"><h2>Put biker events on your website - free</h2><p>Hotels, clubs, organisers and rental shops: a small card with the next events near you, the best rides from your door or your own event. It updates itself and links back here. Type your address, click once, paste.</p><a class="p" href="/partners/">📋 Get the card for my website</a></section>' +
    '<h2>By country</h2>' + cnav + '<p><a href="/de/motorradtreffen.html" hreflang="de" lang="de">Motorradtreffen in der Schweiz, Österreich und Deutschland (Deutsch)</a></p>' +
    '<p class="fine">Know an event that is missing, or a date that changed? <a href="/corrections.html">Tell us</a> - organisers too.</p>' + FILTER_JS + '<script src="/events/events.js" defer></script>';
  write(root, 'events/index.html', page(sh, { url: B + '/events/', title: 'Motorcycle events calendar ' + T.getUTCFullYear() + '-' + (T.getUTCFullYear() + 1) + ': rallies, festivals, races | CurveScout',
    desc: upcoming.length + ' biker events in the next 12 months, ' + nExact + ' with confirmed dates: bike weeks, rallies, festivals, races and shows in ' + nCountries + ' countries, with organiser links and rides nearby.',
    body: idxBody, img: B + '/assets/og/page/events-index-html.png', imgAlt: 'Motorcycle events calendar', alt: { en: B + '/events/', de: B + '/de/motorradtreffen.html', 'x-default': B + '/events/' },
    ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', url: B + '/events/', name: 'Motorcycle events calendar', dateModified: today }, ...ldList(upcoming)] } }), changed);

  for (const [c, u] of Object.entries(cpage)) {
    const list = countries[c].filter(e => e.t <= H.getTime() && (e.n.kind === 'exact' || e.n.kind === 'window')).sort((a, b) => a.t - b.t);
    const off = countries[c].filter(e => !list.includes(e));
    const cc = countries[c][0].cc, road = 'rides/motorcycle-roads-' + slug(c) + '.html';
    const body = '<nav class="crumb"><a href="/">CurveScout</a> › <a href="/events/">Motorcycle events</a> › ' + esc(c) + '</nav><h1>Motorcycle events in ' + esc(c) + '</h1>' +
      '<p class="lede">' + countries[c].length + ' biker events in ' + esc(c) + ', ' + list.length + ' of them in the next twelve months, in date order. Each one has its own page with the dates, the place and the rides around it.</p>' + mapBox('cc:' + cc, 'Motorcycle events in ' + c) + NOTE +
      tools(list) + table(list, 'evC_' + cc) + (off.length ? '<h2>Not running this year</h2><ul class="evList">' + off.map(e => '<li><b><a href="' + e.url_ + '">' + esc(e.name) + '</a></b><span>' + esc(whenText(e.n)) + '</span></li>').join('') + '</ul>' : '') +
      (fs.existsSync(path.join(root, road)) ? '<p><a href="/' + road + '">Motorcycle roads in ' + esc(c) + ' →</a></p>' : '') + '<p><a href="/events/">All motorcycle events →</a></p>' + FILTER_JS + '<script src="/events/events.js" defer></script><script src="/embed/add.js" defer></script>';
    write(root, u.slice(1), page(sh, { url: B + u, title: (t => t.length > 70 ? 'Motorcycle events in ' + c + ' | CurveScout' : t)('Motorcycle events in ' + c + ' ' + T.getUTCFullYear() + '-' + (T.getUTCFullYear() + 1) + ' | CurveScout'),
      desc: list.length + ' motorcycle events in ' + c + ' in the next 12 months - rallies, festivals, races and shows - with dates as published, organiser links and rides nearby.', body,
      img: B + '/assets/og/' + cc + '.png', imgAlt: 'Motorcycle events in ' + c, ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', url: B + u, name: 'Motorcycle events in ' + c }, ...ldList(list)] } }), changed);
  }

  /* ---- one page per event ---- */
  const ids = new Set(), seenN = new Set(), dupName = new Set(); for (const e of all) { if (seenN.has(e.name)) dupName.add(e.name); seenN.add(e.name); }
  for (const e of all) {
    ids.add(e.id); const n = e.n, o = ogOf(e), place = placeOf(e);
    const pill = n.kind === 'exact' ? '<span class="evPill x">Dates confirmed</span>' : n.kind === 'window' ? '<span class="evPill">Usual month - dates not yet published</span>' : '<span class="evPill c">' + esc(whenText(n)) + '</span>';
    const prov = e.note && /provisional/i.test(e.note) ? '<span class="evPill">Provisional</span>' : '';
    const dur = n.kind === 'exact' ? Math.round((n.b - n.a) / dayMs) + 1 : 0;
    const whenLine = n.kind === 'exact' ? whenText(n) + ' (' + WD[n.a.getUTCDay()] + (dur > 1 ? ' to ' + WD[n.b.getUTCDay()] + ', ' + dur + ' days' : '') + ')' + (countdown(n) ? ' - ' + countdown(n) : '') : whenText(n);
    const rn = ridesNear(e), pn = passesNear(e);
    const nearEv = sched.filter(x => x !== e && hav(e.lat, e.lon, x.lat, x.lon) <= 250 && x.t <= H.getTime()).sort((a, b) => a.t - b.t).slice(0, 6);
    const ics = n.kind === 'exact' ? 'data:text/calendar;charset=utf-8,' + encodeURIComponent(icsOf([e])) : null;
    const noun = /race|enduro/.test(e.cls) ? 'motorcycle race' : e.cls === 'expo_show' ? 'motorcycle show' : (CLS[e.cls] || 'motorcycle event').toLowerCase().replace(/ & /g, ' and ');
    const lead = esc(e.name) + ' is ' + (/^[aeiou]/i.test(noun) ? 'an ' : 'a ') + esc(noun) + (place ? ' in ' + esc(place) : '') + '. ' +
      (n.kind === 'exact' ? 'The next edition runs ' + esc(whenText(n)) + '.' : n.kind === 'window' && n.alt != null ? 'It has been held in ' + M[n.m] + ' and in ' + M[n.alt] + ' - check the organiser for the next date.' : n.kind === 'window' ? 'It usually takes place in ' + M[n.m] + '; the ' + n.y + ' dates have not been published yet.' : esc(whenText(n)) + '.');
    const facts = [['When', esc(whenLine)], ...(n.last ? [['Last edition', esc(whenText({ kind: 'exact', a: n.last[0], b: n.last[1] }))]] : []),
      ...(e.series ? [['Championship', esc(e.series) + (e.round ? ', round ' + e.round + ' of ' + e.rounds : '') + (e.note && /provisional/i.test(e.note) ? ' (provisional)' : '')]] : []),
      ...(e.tags.length ? [['Associated with', e.tags.map(x => esc(x.v)).join(' · ')]] : []),
      ['Where', esc(place || e.country) + ' · <a href="/?q=' + e.lat.toFixed(4) + ',' + e.lon.toFixed(4) + '">open on the map</a>'], ['Type', esc(CLS[e.cls] || e.cls)],
      ['Organiser', e.url ? (e.official ? '<a href="' + esc(e.url) + '" rel="noopener" target="_blank">' + esc(e.organiser || host(e.url)) + ' ↗</a>' : 'listed on <a href="' + esc(e.url) + '" rel="noopener nofollow" target="_blank">' + esc(host(e.url)) + ' ↗</a> (not the organiser’s own site)') : (/informal|no organiser/i.test(e.note || '') ? 'none - an informal meet' : 'no official website on file yet - search the name before you travel')],
      ['Contact', e.contact ? esc(e.contact) : (e.url && e.official ? 'through the <a href="' + esc(e.url) + '" rel="noopener" target="_blank">official website</a>' : 'no published contact')],
      ['Dates from', (e.source ? '<a href="' + esc(e.source) + '" rel="noopener nofollow" target="_blank">' + esc(host(e.source)) + ' ↗</a>' : esc(host(e.url) || 'the organiser')) + ', checked ' + esc(stamp(D(e.checked || today)))]];
    const ph = photosOf(e), lg = logoOf(e);
    const slides = ph.map((f, i) => '<div class="evSlide' + (i ? '' : ' on') + '"><img src="/' + f.file + '" alt="' + esc(e.name + ' - photograph ' + (i + 1)) + '" width="1200" height="630"' + (i ? ' loading="lazy"' : '') + '></div>');
    if (slides.length < 3) slides.push('<div class="evSlide' + (slides.length ? '' : ' on') + '">' + posterSVG(root, e, n, rides, place) + '</div>');
    const caps = ph.map((f, i) => (ph.length > 1 ? (i + 1) + ': ' : '') + esc(f.artist) + ', <a href="' + esc(f.licenseUrl || f.page) + '" rel="noopener nofollow" target="_blank">' + esc(f.license) + '</a>').join(' · ');
    const fig = '<figure class="evFig evRot" data-n="' + slides.length + '">' + slides.join('') + (slides.length > 1 ? '<div class="evDots" role="group" aria-label="Pictures">' + slides.map((s, i) => '<button type="button" aria-label="Picture ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + '></button>').join('') + '</div>' : '') +
      (ph.length ? '<figcaption>Photos: ' + caps + ', via Wikimedia Commons. Photographs may show an earlier edition.' + (lg ? ' Logo: ' + esc(lg.artist) + ', <a href="' + esc(lg.page) + '" rel="noopener nofollow" target="_blank">' + esc(lg.license) + ', Wikimedia Commons</a>.' : '') + '</figcaption>' : (lg ? '<figcaption>Logo: ' + esc(lg.artist) + ', <a href="' + esc(lg.page) + '" rel="noopener nofollow" target="_blank">' + esc(lg.license) + ', Wikimedia Commons</a>.</figcaption>' : '')) + '</figure>';
    const embed = '<div class="curvescout-embed" data-type="event" data-event="' + e.id + '"><a href="' + B + e.url_ + '">' + esc(e.name) + ' - dates and rides nearby on CurveScout</a></div>\n<script src="' + B + '/embed/cs.js" async></script>';
    const body = '<nav class="crumb"><a href="/">CurveScout</a> › <a href="/events/">Motorcycle events</a> › ' + (cpage[e.country] ? '<a href="' + cpage[e.country] + '">' + esc(e.country) + '</a> › ' : '') + esc(e.name) + '</nav>' +
      (lg ? '<img class="evLogo" src="/' + lg.file + '" alt="' + esc(e.name) + ' logo" height="56">' : '') + '<h1>' + esc(e.name) + '</h1><p>' + pill + prov + '<span class="evPill">' + ICON(e.cls) + ' ' + esc(CLS[e.cls] || e.cls) + '</span>' + (e.series ? '<span class="evPill">' + esc(e.series) + '</span>' : '') + '</p>' + (e.tags.length ? '<p class="evTags">' + chips(e.tags) + '</p>' : '') + '<p id="evNearMe"></p>' + fig +
      '<p class="lede">' + lead + (e.series && e.round ? ' It is round ' + e.round + ' of ' + e.rounds + ' of the ' + esc(e.series) + ' ' + (n.kind === 'exact' ? n.a.getUTCFullYear() : '') + ' season.' : '') + (e.tags.some(x => x.k === 'brand') ? ' A ' + esc(e.tags.filter(x => x.k === 'brand').map(x => x.v).join(' and ')) + ' event.' : '') + (e.note ? ' ' + esc(e.note) : '') + '</p><dl class="evFacts">' + facts.map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>').join('') + '</dl>' +
      '<div class="evBtns">' + (e.url ? '<a class="p" href="' + esc(e.url) + '" rel="noopener' + (e.official ? '' : ' nofollow') + '" target="_blank">' + (e.official ? 'Official website' : 'Event listing') + ' ↗</a>' : '') +
      (ics ? '<a href="' + ics + '" download="' + e.id + '.ics">Add to my calendar</a>' : '') + '<a href="/?q=' + e.lat.toFixed(4) + ',' + e.lon.toFixed(4) + '">Rides around it</a><a href="/#/trip">Plan the trip there</a></div>' +
      (rn.length ? '<h2>The best rides near ' + esc(e.town || e.name) + '</h2><ul class="evList">' + rn.map(x => '<li><b><a href="' + esc(rideHref(x.r)) + '">' + esc(x.r.t || x.r.i) + '</a></b><span>' + Math.round(x.r.km || 0) + ' km · Curve Score ' + (x.r.s || '-') + ' · starts ' + Math.round(x.km) + ' km from the event</span></li>').join('') + '</ul>' : '') +
      (pn.length ? '<h2>Mountain passes nearby</h2><ul class="evList">' + pn.map(x => { const u = passPage(x.p); return '<li><b>' + (u ? '<a href="' + u + '">' + esc(x.p.n) + '</a>' : esc(x.p.n)) + '</b><span>' + (x.p.alt ? x.p.alt.toLocaleString('en-GB') + ' m · ' : '') + Math.round(x.km) + ' km away' + (x.p.season ? ' · ' + esc(x.p.season) : '') + '</span></li>'; }).join('') + '</ul><p class="fine"><a href="/passes/status.html">Live pass status</a> - closures and restrictions as the road authorities report them.</p>' : '') +
      (nearEv.length ? '<h2>Other events within 250 km</h2><ul class="evList">' + nearEv.map(x => '<li><b><a href="' + x.url_ + '">' + esc(x.name) + '</a></b><span>' + esc(shortWhen(x.n)) + ' · ' + esc(placeOf(x)) + '</span></li>').join('') + '</ul>' : '') +

      '<p class="fine">Something wrong or out of date? <a href="/corrections.html">Tell us</a> and we correct it.</p><div id="evApp" data-scope="event:' + e.id + '" hidden></div><script src="/events/events.js" defer></script><script src="/embed/add.js" defer></script>' + (slides.length > 1 ? ROT_JS : '');
    const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Motorcycle events', item: B + '/events/' }, { '@type': 'ListItem', position: 2, name: e.name, item: B + e.url_ }] },
      ...(n.kind === 'exact' ? [evLd(e, o.abs)] : [])] };
    const nm = dupName.has(e.name) ? e.name + ' (' + e.country + ')' : e.name;
    const title = (nm + (n.kind === 'exact' ? ' ' + n.a.getUTCFullYear() + ': dates, place, rides' : n.kind === 'window' ? ' ' + n.y + ': usual dates and rides nearby' : '') + ' | CurveScout');
    write(root, 'events/e/' + e.id + '.html', page(sh, { url: B + e.url_, title: title.length > 75 ? nm + (n.kind === 'exact' ? ' ' + n.a.getUTCFullYear() : n.kind === 'window' ? ' ' + n.y : '') + ' | CurveScout' : title,
      desc: (e.name + ': ' + whenText(n) + (place ? ', ' + place : '') + '. ' + (CLS[e.cls] || 'Motorcycle event') + ' - organiser, contact, photos and the best motorcycle rides nearby.').slice(0, 300),
      body, img: o.abs, imgAlt: o.photo ? e.name : 'Motorcycle events in ' + e.country, ld, noindex: e.status === 'cancelled' }), changed);
  }
  /* pages of events that left the master file go with them */
  const edir = path.join(root, 'events/e'); if (fs.existsSync(edir)) for (const f of fs.readdirSync(edir)) if (f.endsWith('.html') && !ids.has(f.slice(0, -5))) { fs.rmSync(path.join(edir, f)); changed.push('events/e/' + f); }

  /* ---- German page: Switzerland, Austria, Germany ---- */
  const LAND = { ch: 'Schweiz', at: 'Österreich', de: 'Deutschland' };
  const dach = upcoming.filter(e => LAND[e.cc]);
  const deBody = '<nav class="crumb"><a href="/de/">CurveScout auf Deutsch</a> › Motorradtreffen</nav><h1>Motorradtreffen, Festivals und Messen in der Schweiz, in Österreich und Deutschland</h1>' +
    '<p class="lede">' + dach.length + ' Motorrad-Events in den nächsten zwölf Monaten, nach Datum. Jeder Eintrag führt zu einer Seite mit Datum, Ort, Veranstalter und den besten Touren in der Nähe (auf Englisch).</p>' +
    '<p class="fine">Die Daten stammen von den Veranstaltern. Wo nur der übliche Monat bekannt ist, steht das so da. Vor der Anfahrt bitte auf der Seite des Veranstalters prüfen. Zuletzt aktualisiert am ' + T.getUTCDate() + '. ' + MDE[T.getUTCMonth()] + ' ' + T.getUTCFullYear() + '.</p>' +
    '<ul class="evList">' + dach.map(e => '<li><b><a href="' + e.url_ + '" hreflang="en">' + ICON(e.cls) + ' ' + esc(e.name) + '</a></b><span>' + esc(whenText(e.n, true)) + ' · ' + esc(CLS_DE[e.cls] || CLS[e.cls] || e.cls) + ' · ' + esc([e.town, LAND[e.cc]].filter(Boolean).join(', ')) + '</span></li>').join('') + '</ul>' +
    '<p><a href="/events/" hreflang="en">Alle Motorrad-Events weltweit (Englisch)</a></p>';
  write(root, 'de/motorradtreffen.html', page(sh, { url: B + '/de/motorradtreffen.html', title: 'Motorradtreffen ' + T.getUTCFullYear() + '–' + (T.getUTCFullYear() + 1) + ': Schweiz, Österreich, Deutschland | CurveScout',
    desc: dach.length + ' Motorradtreffen, Festivals, Messen und Rennen in der Schweiz, in Österreich und Deutschland – mit Datum, Veranstalter und Touren in der Nähe.', body: deBody, lang: 'de',
    img: B + '/assets/og/de.png', alt: { en: B + '/events/', de: B + '/de/motorradtreffen.html', 'x-default': B + '/events/' } }), changed);

  /* ---- feeds ---- */
  write(root, 'events/curvescout-events.ics', icsOf(upcoming.filter(e => e.n.kind === 'exact')), changed);
  const fields = ['lat', 'lon', 'name', 'class', 'start', 'end', 'precision', 'usualMonth', 'url', 'id'];
  const rowsOut = sched.sort((a, b) => a.t - b.t).map(e => { const n = e.n, s = n.kind === 'exact' ? iso(n.a) : iso(new Date(Date.UTC(n.y, n.m, 1))), en = n.kind === 'exact' ? iso(n.b) : iso(new Date(Date.UTC(n.y, n.m + 1, 0)));
    return [e.lat, e.lon, e.name, e.cls, s, en, n.kind === 'exact' ? 'x' : 'w', (n.kind === 'exact' ? n.a.getUTCMonth() : n.m) + 1, e.url || '', e.id]; });
  const grid = {}; rowsOut.forEach((r, i) => { const k = Math.floor(r[0] / 2) + '|' + Math.floor(r[1] / 2); (grid[k] = grid[k] || []).push(i); });
  write(root, 'data/events.json', JSON.stringify({ note: 'Recurring motorcycle events, next edition of each as of ' + today + '. Dates are marked exact (x) or a month window (w) and are never rounded into a certainty. Built from data/events/master.json.', fields, cell: 2, count: rowsOut.length, grid, rows: rowsOut, updated: today }), changed);
  write(root, 'data/events/upcoming.json', JSON.stringify({ updated: today, licence: '© CurveScout. For the CurveScout cards on partner websites only; no copying or bulk reuse. https://curvescout.com/legal.html#use', events: upcoming.map(e => ({ id: e.id, name: e.name, type: CLS[e.cls] || e.cls, when: whenText(e.n), exact: e.n.kind === 'exact',
    start: e.n.kind === 'exact' ? iso(e.n.a) : null, end: e.n.kind === 'exact' ? iso(e.n.b) : null, month: (e.n.kind === 'exact' ? e.n.a.getUTCMonth() : e.n.m) + 1, year: e.n.kind === 'exact' ? e.n.a.getUTCFullYear() : e.n.y,
    lat: e.lat, lon: e.lon, place: placeOf(e), cc: e.cc, series: e.series || null, tags: e.tags.map(x => x.v), page: B + e.url_, img: ogOf(e).abs })) }), changed);
  /* ---- the event counts quoted elsewhere on the site follow the calendar ---- */
  for (const f of ['capabilities/index.html', 'llms.txt', 'llms-full.txt']) { const p = path.join(root, f); if (!fs.existsSync(p)) continue;
    const s = fs.readFileSync(p, 'utf8'), t = s.replace(/\b\d{3,4} recurring rallies/g, all.length + ' recurring rallies').replace(/Coverage:(\s*(?:<\/b>)?\s*)\d{3,4} events, \d+\+? countries/g, 'Coverage:$1' + all.length + ' events, ' + nCountries + ' countries');
    if (t !== s) write(root, f, t, changed); }
  /* ---- feeds for the embeddable cards (r129 partners kit) ---- */
  { const best = new Map(); for (const r of rides) { const k = Math.round(r.la * 2) + '|' + Math.round(r.lo * 2), b = best.get(k); if (!b || (r.s || 0) > (b.s || 0)) best.set(k, r); }
    const pick = rides.filter(r => r.page || best.get(Math.round(r.la * 2) + '|' + Math.round(r.lo * 2)) === r);
    write(root, 'data/embed/rides.json', JSON.stringify({ updated: today, licence: '© CurveScout. For the CurveScout cards only. https://curvescout.com/legal.html#use', fields: ['id', 'name', 'lat', 'lon', 'km', 'score', 'page'], rides: pick.map(r => [r.i, r.t || r.i, +r.la.toFixed(3), +r.lo.toFixed(3), Math.round(r.km || 0), r.s || 0, r.page ? 1 : 0]) }), changed); }
  write(root, 'data/embed/passes.json', JSON.stringify({ updated: today, licence: '© CurveScout. For the CurveScout cards only. https://curvescout.com/legal.html#use', fields: ['id', 'name', 'lat', 'lon', 'alt', 'season', 'page'], passes: passes.map(p => [slug(p.n), p.n, +(+p.at[0]).toFixed(4), +(+p.at[1]).toFixed(4), p.alt || null, p.season || '', passPage(p)]) }), changed);
  write(root, 'partners/index.html', partnersPage(sh, upcoming, today), changed);
  for (const k of Object.keys(SEGS)) write(root, 'partners/' + k + '/index.html', partnerSegPage(sh, k, today), changed);
  if (stage && changed.length) { try { execFileSync('git', ['add', '-A', '--', 'events', 'partners', 'de/motorradtreffen.html', 'data/events.json', 'data/events', 'assets/events'], { cwd: root }); } catch (e) {} }
  return { today, events: all.length, upcoming: upcoming.length, exact: nExact, pages: ids.size, countries: Object.keys(cpage).length, dach: dach.length, changed: changed.length, photos: photoRun };
}
/* r140: the partner kit as a product - one maker page, four pages for the people who use it, and install steps for the
   website builders they actually have. The cards arrive filled (photo, Curve Score, today's weather, pass state). */
const PCSS = '<style>.pLab{display:block;font-weight:600;margin:6px 0}.pFind{display:flex;gap:8px;flex-wrap:wrap}.pFind input{flex:1 1 240px;font:inherit;font-size:16px;min-height:44px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:#14171c;color:inherit}' +
  '.pFind button{font:inherit;font-weight:600;min-height:44px;padding:0 18px;border-radius:10px;border:0;background:#e11b2b;color:#fff;cursor:pointer}.pHits{list-style:none;margin:8px 0;padding:0;border:1px solid rgba(255,255,255,.15);border-radius:10px;overflow:hidden}' +
  '.pHits button{display:block;width:100%;text-align:left;font:inherit;padding:10px 12px;min-height:44px;background:transparent;color:inherit;border:0;border-bottom:1px solid rgba(255,255,255,.08);cursor:pointer}.pHits button:hover,.pHits button:focus{background:rgba(255,255,255,.06)}.pHits small{display:block;color:#a9adb3}' +
  '.pSteps{font-size:16px;line-height:1.55;padding-left:22px}.pSteps li{margin:4px 0}.evBtns a.pBig{min-height:56px;font-size:18px;padding:0 24px}.pMap{position:relative;z-index:0;isolation:isolate;height:320px;border-radius:12px;overflow:hidden;margin:8px 0 14px;background:#12151a}' +
  '.pOpt{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:8px 0 14px}.pOpt label{display:flex;flex-direction:column;gap:4px;font-size:14px;font-weight:600}.pOpt select,.pOpt input{font:inherit;font-size:16px;min-height:44px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:#14171c;color:inherit;width:100%;box-sizing:border-box}.pOpt input[type=color]{padding:4px}' +
  '#pPrev,.pDemo{padding:18px;border-radius:14px;background:#eef0f3;max-width:600px;overflow:hidden}#pPrev.pvDark{background:#0b0d10}.pDemo.d{background:#0b0d10}.pDemoCap{font-size:13px;color:#a9adb3;margin:6px 0 18px}' +
  '.pSeg{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin:10px 0 20px}.pSeg a{display:block;padding:16px;border-radius:14px;border:1px solid rgba(255,255,255,.14);text-decoration:none;color:inherit;background:rgba(255,255,255,.03)}.pSeg a:hover{border-color:#e11b2b}.pSeg b{display:block;font-size:17px;margin-bottom:4px}.pSeg span{color:#a9adb3;font-size:14px;line-height:1.45}' +
  '.pHow details{border:1px solid rgba(255,255,255,.14);border-radius:12px;margin:8px 0;padding:0 14px}.pHow summary{cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center}.pHow ol{margin:0 0 12px;padding-left:20px;line-height:1.55}' +
  '.pFaq dt{font-weight:700;margin-top:14px}.pFaq dd{margin:4px 0 0;line-height:1.6;color:#d4d7db}.pFrame{min-height:560px}@media(max-width:600px){#pPrev,.pDemo{padding:8px}}</style>';
const SEGS = {
  hotels: { name: 'Hotels, guesthouses and campsites', short: 'Hotels & stays', card: 'around', lat: 46.6363, lon: 8.5939, where: 'Andermatt',
    title: 'Motorcycle rides for your hotel website - free card for biker-friendly stays | CurveScout',
    desc: 'A free card for biker-friendly hotels, guesthouses and campsites: the best rides from your door, passes open today and the weather - on your own website, updated daily.',
    h1: 'The best rides from your door, on your hotel website',
    lede: 'Riders choose where to sleep by the roads around it. Show them those roads - the best-scored rides that start near you, which passes are open today, the riding weather right now, and the rallies within a day\'s ride. Free, no account, no cookies.',
    why: ['<b>Answer the first question guests ask.</b> "Which pass tomorrow?" is the conversation at every biker breakfast table. The card answers it before they book, and again at the reception screen.',
      '<b>Stay current without lifting a finger.</b> Pass states follow the season and the road reports we publish every few hours. Past events drop off by themselves. You never edit anything.',
      '<b>Look like part of your site.</b> Light or dark, your own accent colour, three sizes. The card sits in its own frame and never changes your fonts or layout.',
      '<b>Send guests to a proper roadbook.</b> Every ride opens with its map, height profile, stops and GPX download - free for your guests, no app to install.'],
    place: '<p>Most hotels put the card on the page riders read before booking - usually "Motorcyclists welcome", "Activities" or "Location". It also works full-screen on a reception display: open your own page on the screen and leave it there.</p><p>Writing your biker page anyway? Tell riders what you actually offer - a lockable garage, a drying room for wet kit, an early breakfast, a pressure washer - and let the card handle the roads.</p>',
    faq: [['We are not in the mountains. Does it still work?', 'Yes. The card looks up to 80 km around you; flat-country rides along rivers, coasts and lakes are in CurveScout too. If nothing scores near you, it says so plainly instead of showing filler.'],
      ['Can I show one particular ride?', 'Yes - choose "One ride" in the maker. It picks the best-scored ride near you, and you can swap the ride id in the code for any ride on CurveScout.'],
      ['Our booking site is on a booking platform, not our own site.', 'Then use the plain link at the bottom of the maker in your property description, or put the card on your own small website or blog.']] },
  tourism: { name: 'Tourism boards, regions and pass roads', short: 'Tourism & regions', card: 'rides-near', lat: 46.4973, lon: 11.8736, where: 'Arabba, Dolomites',
    title: 'Motorcycle touring content for tourism websites - free ride and pass cards | CurveScout',
    desc: 'Free cards for tourism boards and regions: the best motorcycle rides, mountain pass status and biker events in your area - on your website, kept up to date automatically.',
    h1: 'Motorcycle touring on your tourism website - kept current for you',
    lede: 'Riders plan a region by its roads, its passes and its weekend events. Put all three on your motorcycling page without writing or maintaining a word of it: the best-scored rides in your area, the passes and their state today, and the events within reach.',
    why: ['<b>Season-aware without editors.</b> When a pass closes for winter or opens in spring, the card shows it. Your page is never the one still advertising a closed road.',
      '<b>Real routes, measured.</b> Every ride is routed on OpenStreetMap roads with distance, riding time and height measured - not a copywriter\'s guess.',
      '<b>Fits several pages.</b> One card per valley, pass or town: set the place in the maker and paste. Each card only shows what is near its own place.',
      '<b>Your colours.</b> Pick your accent colour so the card reads as part of your page.'],
    place: '<p>A good pattern for a region: one "around" card on the motorcycling landing page, one "passes nearby" card on the mountain-roads page, and one "events near" card on the events calendar. Town pages can each carry a "best rides" card set to that town.</p><p>Running a pass road association or a toll road? Use the single-pass card: name, height, today\'s state, the weather at the top, and the rides that cross it.</p>',
    faq: [['Can we correct a route or an event in our area?', 'Yes, and we welcome it - send it through the corrections page. Local knowledge beats any map.'],
      ['Is the content licensed for our use?', 'Yes, free on your own website with the link back the code already contains. Copying the data out of the cards is not allowed - see the terms of use.'],
      ['Do you offer the cards in German, French or Italian?', 'The cards are in English today. Ride names and places appear as they are known locally.']] },
  'motorcycle-events': { name: 'Event organisers and clubs', short: 'Events & clubs', card: 'event', ev: 'european-bike-week', lat: 46.576, lon: 13.917, where: 'Faak am See',
    title: 'Free card for motorcycle event organisers and clubs - your event, the rides around it | CurveScout',
    desc: 'Free cards for rally, festival and race organisers and motorcycle clubs: your next dates, the best rides on the way and the biker events nearby - on your website.',
    h1: 'Your event and the roads to it - on your own website',
    lede: 'Most of your visitors arrive on two wheels, and many make a tour of it. Give them your next dates in a clean card, plus the best rides within reach of your venue - so the ride there becomes part of the weekend.',
    why: ['<b>Your dates, everywhere.</b> Your event appears on CurveScout\'s calendar, in the calendar feed riders subscribe to, and on your own site with the same card.',
      '<b>The weekend around it.</b> A "best rides near" card set to your venue shows the routes your visitors can do on the Saturday morning or on the way home.',
      '<b>Clubs:</b> put the "events near" card on your club page and your members always see what is on within 200 km - no one has to update a list.',
      '<b>Corrections are quick.</b> New date, moved venue, cancelled year: tell us once and every card follows.'],
    place: '<p>Put the event card on your home page or tickets page, and a "best rides near" card on the travel or camping page. Clubs usually place "events near" on the member area or the news page.</p><p>Your event is not listed yet? Send it through the corrections page with the organiser\'s link - we add events with published dates and a real organiser.</p>',
    faq: [['Our dates are not fixed yet.', 'The card then shows the usual month and says the date is to be confirmed. As soon as you publish the dates, tell us and they appear everywhere.'],
      ['Can you list our event if we are small?', 'Yes. Rallies of every size are on CurveScout - what matters is that it is a real, public event with an organiser.'],
      ['Do you sell tickets?', 'No. The card links to your own page for tickets and details.']] },
  dealers: { name: 'Dealers, rental shops and tour operators', short: 'Dealers & rentals', card: 'ride', lat: 47.2669, lon: 8.6447, where: 'Meilen, Lake Zurich',
    title: 'Ride of the day for motorcycle dealers, rentals and tour operators - free card | CurveScout',
    desc: 'A free card for motorcycle dealers, rental shops and tour operators: a ride of the day from your shop with photo, Curve Score and today\'s weather, or the best rides around you.',
    h1: 'A ride of the day from your shop door',
    lede: 'Give riders a reason to come back to your website - and to pick up the bike. The ride card shows one great route near you with a photograph, its Curve Score, distance and riding time, and the weather at the start right now.',
    why: ['<b>Rental shops:</b> customers ask where to go. Put the "best rides near" card on the booking page and the answer is there before they arrive.',
      '<b>Dealers:</b> a ride of the day on your home page gives returning visitors something new, and test-ride weekends a route to suggest.',
      '<b>Tour operators:</b> use the single-ride card to show a day of your tour, with the real distance and height measured on the road.',
      '<b>No upkeep.</b> Weather, photographs and pass states refresh by themselves.'],
    place: '<p>Home page or "Rentals" page for the ride card; the "best rides near" list works well on a "Routes from our shop" page. If you print route sheets for customers, the roadbook behind each card prints cleanly too.</p>',
    faq: [['Can I advertise my bikes in the card?', 'No - the card stays neutral, which is why riders trust it. Your own page around it is yours.'],
      ['Can I link to a ride from my newsletter?', 'Yes. Every ride has its own page; copy its address from the card\'s button.'],
      ['Is there a fee or a catch?', 'No fee, no account, no tracking. The card carries a small "Rides by CurveScout" link - that is the whole deal.']] }
};
function pInstall() {
  const s = (h, b) => '<details><summary>' + h + '</summary><ol>' + b.map(x => '<li>' + x + '</li>').join('') + '</ol></details>';
  return '<h2 id="install">Put it on your website</h2><div class="pHow">' +
    s('WordPress', ['Edit the page and click <b>+</b> to add a block.', 'Choose <b>Custom HTML</b> and paste the code.', 'Click <b>Update</b>. In the classic editor, switch to the <b>Text</b> tab and paste there.']) +
    s('Wix', ['In the editor choose <b>Add Elements → Embed Code → Embed HTML</b>.', 'Click <b>Enter Code</b>, keep "Code" selected and paste.', 'Click <b>Update</b> and drag the box to about 600 × 640 px (the card fits inside; a list with photos needs about 760 px of height).']) +
    s('Squarespace', ['Edit the page, click <b>Add block</b> and choose <b>Code</b>.', 'Paste the code and leave "Display source" off.', 'Save. On plans without custom code, use the iframe code below in an <b>Embed</b> block instead.']) +
    s('Jimdo, Webflow, Shopify and others', ['Jimdo: <b>Add element → Widget/HTML</b>. Webflow: drag in an <b>Embed</b> element. Shopify: a <b>Custom liquid</b> or <b>Custom HTML</b> section.', 'Paste the code and publish.']) +
    s('Plain HTML, or a builder that blocks scripts', ['Paste the code where the card should appear - it works anywhere.', 'If your builder refuses scripts, use the iframe code from the maker: it shows the same card inside a frame.']) +
    '</div>';
}
/* r140: the card shown inside a partner's web page (embed/frame.js draws the page around the live card) */
function pDemo(seg, dark) { const g = SEGS[seg];
  const a = g.card === 'event' ? ' data-event="' + g.ev + '"' : g.card === 'ride' ? '' : ' data-lat="' + g.lat + '" data-lon="' + g.lon + '"';
  const card = '<div class="curvescout-embed" data-type="' + g.card + '"' + a + (dark ? ' data-theme="dark"' : '') + '><a href="' + B + '/">Rides by CurveScout</a></div>';
  return '<div class="csFrameMount pFrame" data-type="' + g.card + '"' + (dark ? ' data-dark' : '') + ' data-card="' + esc(card) + '"></div>'; }
function partnersPage(sh, upcoming, today) {
  const ex = upcoming.find(e => e.id === 'european-bike-week') || upcoming[0];
  const opt = (v, l) => '<option value="' + v + '">' + l + '</option>';
  const body = '<nav class="crumb"><a href="/">CurveScout</a> › For partners</nav><h1>Free CurveScout cards for hotels, regions, organisers and shops</h1>' +
    '<p class="lede">A small card on your own website that shows riders what they came for: the best rides from your door with a photograph and their Curve Score, the riding weather right now, which mountain passes are open today and the next biker events nearby. We keep it up to date. Free, no account, no cookies, no tracking.</p>' +
    '<div class="pSeg">' + Object.entries(SEGS).map(([k, g]) => '<a href="/partners/' + k + '/"><b>' + g.name + '</b><span>' + esc(g.lede.split('. ')[0]) + '.</span></a>').join('') + '</div>' +
    '<h2>What a card looks like</h2>' + pDemo('dealers') + '<p class="pDemoCap">The ride card on a sample hotel page: today\'s ride with its photograph, Curve Score and the weather at the start - live, click it.</p>' +
    '<ol class="pSteps"><li><b>Choose a card and your place</b> - type your address or tap the map.</li><li><b>Pick size and colours</b> to match your page.</li><li><b>Copy the code and paste it</b> into your website editor - steps for each builder are below.</li></ol>' +
    '<h2>Make your card</h2><div class="pOpt"><label>Card<select id="pT">' + opt('around', 'Rides, passes and events around you') + opt('ride', 'One ride - the best near you') + opt('rides-near', 'Best rides near a place') + opt('pass', 'One mountain pass - nearest to you') + opt('passes-near', 'Mountain passes near a place') + opt('events-near', 'Biker events near a place') + opt('event', 'One event') + '</select></label>' +
    '<label>Size<select id="pSz">' + opt('standard', 'Standard') + opt('compact', 'Compact - for a sidebar') + opt('expanded', 'Large - with the stops') + '</select></label>' +
    '<label>Your page<select id="pTh"><option value="">Light background</option><option value="dark">Dark background</option><option value="auto">Follow the visitor\'s setting</option></select></label>' +
    '<label>Accent colour<input type="color" id="pAc" value="#e11b2b"></label></div>' +
    '<input type="hidden" id="pLat" value="46.576"><input type="hidden" id="pLon" value="13.917">' +
    '<select id="pE" aria-label="Event" hidden>' + upcoming.slice().sort((a, b) => a.name.localeCompare(b.name)).map(e => '<option value="' + e.id + '"' + (e === ex ? ' selected' : '') + '>' + esc(e.name) + '</option>').join('') + '</select>' +
    '<div id="pWhere"><label class="pLab" for="pAddr">Where are you? Type your address, hotel, club or town</label><div class="pFind"><input id="pAddr" type="search" autocomplete="off" placeholder="e.g. Hotel Sonnegg, Faak am See" aria-describedby="pSel"><button type="button" id="pGo">Find</button></div>' +
    '<ul id="pHits" class="pHits" hidden></ul><p class="fine" id="pSel" aria-live="polite">Selected: Faak am See, Austria (example). Or tap the map to set your place - drag the pin to fine-tune.</p><div id="pMap" class="pMap"></div></div>' +
    '<textarea class="evCode" id="pCode" readonly aria-label="Code to paste"></textarea>' +
    '<div class="evBtns"><a class="p pBig" href="#" id="pCopy">📋 Copy the code for my website</a></div><h2>Preview</h2><div id="pPrev"></div>' +
    '<p class="fine">Builder that refuses scripts? Use this iframe instead (same card): <code id="pIf"></code></p>' + pInstall() +
    '<h2>What each card shows</h2><ul class="evList"><li><b>Around you</b><span>Three tabs - best rides, passes today and events - with the weather where you are. The all-round card for hotels and regions.</span></li>' +
    '<li><b>One ride</b><span>A large photograph, the Curve Score, distance, riding time, highest point and the weather at the start right now. Without a ride chosen it shows a ride of the day from the best-scored rides.</span></li>' +
    '<li><b>Best rides near a place</b><span>The highest-scoring rides that start within 80 km, with photographs, distance and Curve Score.</span></li>' +
    '<li><b>One pass / passes nearby</b><span>Height, today\'s state (open, winter-closed, check before you go), and the weather at the top.</span></li>' +
    '<li><b>Events</b><span>Rallies, festivals, races and shows within 200 km, next first, with "in 12 days" or "on now" when the dates are confirmed.</span></li></ul>' +
    '<h2>Just a link</h2><p>No code at all? A plain link works for everyone:</p><textarea class="evCode" readonly aria-label="Link code">' + esc('<a href="' + B + '/events/">Motorcycle events, rides and passes on CurveScout</a>') + '</textarea>' +
    '<h2>Open feeds</h2><ul class="evList"><li><b><a href="/events/curvescout-events.ics">Calendar feed (.ics)</a></b><span>Every confirmed event date for the next twelve months. Subscribe in Google Calendar, Apple Calendar or Outlook.</span></li>' +
    '<li><b><a href="/data/events/upcoming.json">Upcoming events (JSON)</a></b><span>Next edition of each event, rebuilt several times a day.</span></li>' +
    '<li><b><a href="/datasets.html">All CurveScout datasets</a></b><span>Rides and roads, with their licences.</span></li></ul>' + pFine() + PCSS +
    '<script src="/embed/cs.js"></script><script src="/embed/frame.js"></script><script src="/partners/partners.js" defer></script><script src="/partners/maker.js" defer></script>';
  return page(sh, { url: B + '/partners/', title: 'Free motorcycle ride, pass and event cards for your website | CurveScout',
    desc: 'Free cards for hotels, tourism regions, event organisers and shops: the best motorcycle rides from your door with photos and Curve Score, today\'s weather, pass status and biker events - updated automatically.', body,
    img: B + '/assets/og/page/events-index-html.png', ld: { '@context': 'https://schema.org', '@type': 'WebPage', url: B + '/partners/', name: 'CurveScout cards for partners', dateModified: today } });
}
function pFine() { return '<p class="fine">© 2026 CurveScout. Pictures in the cards come from Wikimedia Commons and carry their author and licence; weather data from MET Norway (CC BY 4.0); road data © OpenStreetMap contributors (ODbL). The cards and their content stay ours: use is free on your own website with the link back the code already contains; copying the data out of the cards or the feeds is not allowed (<a href="/legal.html#use">terms of use</a>). CurveScout has no paid placements - if that ever changes, paid links will be marked and carry rel="sponsored". Questions or a correction: <a href="/corrections.html">write to us</a>.</p>'; }
function partnerSegPage(sh, seg, today) { const g = SEGS[seg], url = B + '/partners/' + seg + '/';
  const body = '<nav class="crumb"><a href="/">CurveScout</a> › <a href="/partners/">For partners</a> › ' + g.short + '</nav><h1>' + g.h1 + '</h1><p class="lede">' + g.lede + '</p>' +
    '<h2>Live example - ' + esc(g.where) + '</h2>' + pDemo(seg) + '<p class="pDemoCap">The real card, live, on a sample page - this is what your guests see.</p>' +
    '<div class="evBtns"><a class="p pBig" href="/partners/?card=' + g.card + '#pT">Make the card for my place</a></div>' +
    '<h2>Why it helps</h2><ul class="evList">' + g.why.map(w => '<li><span>' + w + '</span></li>').join('') + '</ul>' +
    '<h2>Where to put it</h2>' + g.place + '<h2>On a dark page</h2>' + pDemo(seg, true) + pInstall() +
    '<h2>Questions</h2><dl class="pFaq">' + [...g.faq, ['Does it slow my page down?', 'No. The script is small, loads after your page and draws the card in its own frame. Photos load last and only for the card that is on screen.'], ['Cookies and privacy?', 'The card sets no cookies and tracks no one. Visitors\' browsers fetch the card from curvescout.com, the photo from Wikimedia and the weather from MET Norway - mention these three in your privacy notice under embedded content.']].map(([q, a]) => '<dt>' + q + '</dt><dd>' + a + '</dd>').join('') + '</dl>' +
    '<h2>Other partners</h2><div class="pSeg">' + Object.entries(SEGS).filter(([k]) => k !== seg).map(([k, x]) => '<a href="/partners/' + k + '/"><b>' + x.name + '</b><span>' + esc(x.desc.split(': ')[0]) + '.</span></a>').join('') + '</div>' + pFine() + PCSS + '<script src="/embed/cs.js"></script><script src="/embed/frame.js"></script>';
  return page(sh, { url, title: g.title, desc: g.desc, body, img: B + '/assets/og/page/events-index-html.png',
    ld: { '@context': 'https://schema.org', '@type': 'WebPage', url, name: g.h1, dateModified: today, isPartOf: B + '/partners/' } });
}
function icsOf(list) {
  const f = d => iso(d).replace(/-/g, ''), now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const fold = s => s.replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CurveScout//Motorcycle events//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:CurveScout motorcycle events', 'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    ...list.flatMap(e => ['BEGIN:VEVENT', 'UID:' + e.id + '-' + f(e.n.a) + '@curvescout.com', 'DTSTAMP:' + now.replace(/\d{6}Z$/, '000000Z'), 'DTSTART;VALUE=DATE:' + f(e.n.a), 'DTEND;VALUE=DATE:' + f(new Date(e.n.b.getTime() + dayMs)),
      'SUMMARY:' + fold(e.name), 'LOCATION:' + fold(placeOf(e)), 'GEO:' + e.lat + ';' + e.lon, 'URL:' + B + e.url_,
      'DESCRIPTION:' + fold((CLS[e.cls] || 'Motorcycle event') + '. Dates as published by the organiser - check before you ride. ' + B + e.url_), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const a = process.argv.slice(2), i = a.indexOf('--today');
  build(a[0] && !a[0].startsWith('--') ? a[0] : '.', { today: i >= 0 ? a[i + 1] : null, withPhotos: a.includes('--photos'), stage: a.includes('--stage') }).then(r => console.log(JSON.stringify(r)));
}
