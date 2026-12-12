/*! (c) 2026 CurveScout. All rights reserved. https://curvescout.com/legal.html#use
 * r140 (owner 12 Dec 2026: "show if passes have restaurants and opening hours and links and details"; "have a list of
 * biker hotels"): on every pass page, what is at the top and around it - restaurants, cafes and mountain huts within 2 km
 * of the summit with their opening hours read out in plain words (open now / closes at / season), website, phone and map;
 * beds within 8 km; and hotels that tell the map they welcome motorcyclists within 30 km. From OpenStreetMap (ODbL), one
 * small query per pass, kept a week in this browser. No booking site is read, nothing is invented: a place without
 * published hours says so. */
(function boot() {
  'use strict';
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); return; }
  if (document.getElementById('passTop')) return;
  var ld = null; function findGeo(x, d) { if (!x || typeof x !== 'object' || d > 6 || ld) return; if (x.geo && x.geo.latitude != null) { ld = x; return; } for (var k in x) findGeo(x[k], d + 1); }
  [].forEach.call(document.querySelectorAll('script[type="application/ld+json"]'), function (s) { try { findGeo(JSON.parse(s.textContent), 0); } catch (e) {} });
  if (!ld) return;
  var LAT = +ld.geo.latitude, LON = +ld.geo.longitude, NAME = ld.name || (document.querySelector('h1') || {}).textContent || 'this pass';
  if (!isFinite(LAT) || !isFinite(LON)) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dist(a, b, c, d) { var R = Math.PI / 180, x = Math.pow(Math.sin((c - a) * R / 2), 2) + Math.cos(a * R) * Math.cos(c * R) * Math.pow(Math.sin((d - b) * R / 2), 2); return 12742 * Math.asin(Math.sqrt(x)); }

  /* ---- opening_hours, the common forms, in plain words. Anything it cannot read is shown as published. ---- */
  var DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTH_NAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function inRange(v, a, b, n) { return a <= b ? v >= a && v <= b : v >= a || v <= b; }
  function daySet(tok) { var set = {}; tok.split(',').forEach(function (p) { var m = p.split('-'), a = DAYS.indexOf(m[0]), b = DAYS.indexOf(m[1] || m[0]); if (a < 0 || b < 0) return; for (var i = 0; i < 7; i++) if (inRange(i, a, b)) set[i] = 1; }); return set; }
  function monSet(tok) { var set = {}, ok = false; tok.split(',').forEach(function (p) { var m = p.trim().split('-'), a = MON.indexOf(m[0].slice(0, 3)), b = MON.indexOf((m[1] || m[0]).slice(0, 3)); if (a < 0 || b < 0) return; ok = true; for (var i = 0; i < 12; i++) if (inRange(i, a, b)) set[i] = 1; }); return ok ? set : null; }
  function mins(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(t); return m ? +m[1] * 60 + +m[2] : null; }
  function parseOH(raw) {
    raw = String(raw || '').trim(); if (!raw) return null; if (raw === '24/7') return { always: true };
    var rules = [], bad = false;
    raw.split(/\s*;\s*/).forEach(function (r) { if (!r || /^PH\b|^SH\b/.test(r)) return; var t = r.split(/\s+/), rule = { months: null, days: null, spans: [], off: false };
      while (t.length) { var w = t[0];
        if (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.test(w) && !/\d:\d/.test(w)) { rule.months = monSet(w.replace(/:$/, '')); if (!rule.months) { bad = true; } t.shift(); continue; }
        if (/^(Mo|Tu|We|Th|Fr|Sa|Su)([-,](Mo|Tu|We|Th|Fr|Sa|Su))*(,PH)?$/.test(w.replace(/,PH$/, ''))) { rule.days = daySet(w.replace(/,?PH/, '')); t.shift(); continue; }
        if (/^(off|closed)$/i.test(w)) { rule.off = true; t.shift(); continue; }
        if (/\d:\d/.test(w)) { w.split(',').forEach(function (sp) { var m = sp.split('-'), a = mins(m[0]), b = mins((m[1] || '').replace(/\+$/, '')); if (a == null || b == null) bad = true; else rule.spans.push([a, b === 0 ? 1440 : b]); }); t.shift(); continue; }
        bad = true; t.shift(); }
      rules.push(rule); });
    return bad || !rules.length ? null : { rules: rules };
  }
  function stateAt(oh, d) { /* later rules override earlier ones for the days they name, as in the OSM syntax */
    var dow = d.getDay(), mo = d.getMonth(), now = d.getHours() * 60 + d.getMinutes(), spans = null, known = false;
    oh.rules.forEach(function (r) { if (r.months && !r.months[mo]) return; if (r.days && !r.days[dow]) return; if (!r.days && !r.spans.length && !r.off && !r.months) return; known = true; spans = r.off ? [] : (r.spans.length ? r.spans : [[0, 1440]]); });
    if (!known) return { open: false, today: [] };
    var open = spans.some(function (s) { return s[1] > s[0] ? now >= s[0] && now < s[1] : now >= s[0] || now < s[1]; });
    return { open: open, today: spans };
  }
  function hm(m) { m = m % 1440; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function season(oh) { var ms = null; oh.rules.forEach(function (r) { if (r.months && !r.off) { ms = ms || {}; for (var k in r.months) ms[k] = 1; } }); if (!ms) return '';
    var on = Object.keys(ms).map(Number).sort(function (a, b) { return a - b; }); if (on.length >= 12) return ''; var start = on[0], end = on[on.length - 1];
    for (var i = 1; i < on.length; i++) if (on[i] !== on[i - 1] + 1) { start = on[i]; end = on[i - 1]; }
    return 'Season ' + MONTH_NAME[start] + ' to ' + MONTH_NAME[end]; }
  function hoursLine(raw) {
    if (!raw) return '<span class="ptH none">Opening hours not published - call ahead</span>';
    var oh = parseOH(raw); if (!oh) return '<span class="ptH">Hours: ' + esc(String(raw).slice(0, 90)) + '</span>';
    if (oh.always) return '<span class="ptH open">Open 24 hours</span>';
    var d = new Date(), st = stateAt(oh, d), now = d.getHours() * 60 + d.getMinutes(), se = season(oh), txt;
    if (st.open) { var end = null; st.today.forEach(function (s) { if (now >= s[0] && now < s[1]) end = s[1]; }); txt = '<b class="open">Open now</b>' + (end != null && end < 1440 ? ' · until ' + hm(end) : ''); }
    else { var next = null; st.today.forEach(function (s) { if (s[0] > now && (next == null || s[0] < next)) next = s[0]; });
      if (next != null) txt = '<b class="shut">Closed now</b> · opens ' + hm(next);
      else { var nd = null; for (var k = 1; k <= 7 && nd == null; k++) { var dd = new Date(d.getTime() + k * 864e5), s2 = stateAt(oh, dd); if (s2.today.length) nd = { k: k, d: dd, t: s2.today[0][0] }; }
        txt = nd ? '<b class="shut">Closed now</b> · opens ' + (nd.k === 1 ? 'tomorrow' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][nd.d.getDay()]) + ' ' + hm(nd.t) : se ? '<b class="shut">Closed for the season</b>' : '<b class="shut">Closed this week</b>'; } }
    return '<span class="ptH">' + txt + (se ? ' · ' + se : '') + '</span><span class="ptRaw">' + esc(String(raw).slice(0, 120)) + '</span>';
  }

  var KIND = { restaurant: 'Restaurant', cafe: 'Café', biergarten: 'Beer garden', fast_food: 'Snack bar', bar: 'Bar', pub: 'Pub', alpine_hut: 'Mountain hut', wilderness_hut: 'Hut', hotel: 'Hotel', guest_house: 'Guesthouse', motel: 'Motel', chalet: 'Chalet', hostel: 'Hostel' };
  var BIKER = /\b(biker|bikers|motorrad|motorradfahrer|moto|motard|motorcycl|motorbike|harley)\w*/i;
  function item(e) { var t = e.tags || {}, lat = e.lat != null ? e.lat : e.center && e.center.lat, lon = e.lon != null ? e.lon : e.center && e.center.lon;
    var addr = [[t['addr:street'] || '', t['addr:housenumber'] || ''].join(' ').trim(), [t['addr:postcode'] || '', t['addr:city'] || t['addr:place'] || ''].join(' ').trim()].filter(Boolean).join(', ');
    return { id: e.type + '/' + e.id, n: t.name, k: t.amenity || t.tourism, lat: lat, lon: lon, d: dist(LAT, LON, lat, lon), oh: t.opening_hours || '', w: t.website || t['contact:website'] || t.url || '', ph: t.phone || t['contact:phone'] || '',
      menu: t['website:menu'] || t.menu || '', c: (t.cuisine || '').replace(/_/g, ' ').replace(/;/g, ', '), st: t.stars || '', ad: addr, ele: t.ele || '', beds: t.beds || t.capacity || '',
      bike: /yes|designated/.test(t.motorcycle || t['motorcycle:friendly'] || '') || BIKER.test(t.name || '') || BIKER.test(t.description || ''), sat: t.outdoor_seating === 'yes', park: !!(t['parking'] || t['motorcycle:parking']) }; }
  function km(d) { return d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(d < 10 ? 1 : 0) + ' km'; }
  function row(x, isStay) {
    var tel = String(x.ph).split(/[;,]/)[0].trim(), links = [];
    if (/^https?:\/\//.test(x.w)) links.push('<a href="' + esc(x.w) + '" target="_blank" rel="noopener nofollow">Website</a>');
    if (/^https?:\/\//.test(x.menu)) links.push('<a href="' + esc(x.menu) + '" target="_blank" rel="noopener nofollow">Menu</a>');
    if (tel) links.push('<a href="tel:' + esc(tel.replace(/[^\d+]/g, '')) + '">' + esc(tel) + '</a>');
    links.push('<a href="https://www.openstreetmap.org/' + esc(x.id) + '" target="_blank" rel="noopener">Map</a>');
    var facts = [KIND[x.k] || x.k, km(x.d) + (isStay ? '' : ' from the top')]; if (x.st) facts.push(esc(x.st) + '\u2605'); if (x.c) facts.push(esc(x.c)); if (x.sat) facts.push('terrace'); if (x.beds && /hut/.test(x.k)) facts.push(esc(x.beds) + ' beds');
    return '<li class="ptRow"><div class="ptT"><b>' + esc(x.n) + '</b>' + (x.bike ? '<span class="ptBike">\ud83c\udfcd Riders welcome</span>' : '') + '</div><span class="ptF">' + facts.join(' \u00b7 ') + '</span>' +
      (isStay ? '' : hoursLine(x.oh)) + (x.ad ? '<span class="ptA">' + esc(x.ad) + '</span>' : '') + '<span class="ptL">' + links.join(' \u00b7 ') + '</span></li>'; }
  var CSS = '#passTop .ptGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;list-style:none;margin:12px 0;padding:0}.ptRow{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border-radius:12px;border:1px solid #2f343c;background:#16191e;min-width:0}' +
    '.ptT{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}.ptT b{font-size:16px;overflow-wrap:anywhere}.ptBike{font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px;background:#e11b2b;color:#fff}.ptF,.ptA,.ptRaw{font-size:13px;color:#aab3bd;overflow-wrap:anywhere}.ptRaw{font-family:ui-monospace,Menlo,monospace;font-size:12px;opacity:.75}' +
    '.ptH{font-size:14px}.ptH .open,.ptH.open{color:#7fe0a4}.ptH .shut{color:#ffb4ab}.ptH.none{color:#aab3bd;font-style:italic}.ptL{font-size:14px;display:flex;flex-wrap:wrap;gap:4px 10px}.ptNote{font-size:13px;color:#aab3bd}#passTop h3{margin:18px 0 4px;font-size:18px}.ptLoad{color:#aab3bd}';
  var sec = document.createElement('section'); sec.className = 'prose'; sec.id = 'passTop';
  sec.innerHTML = '<style>' + CSS + '</style><h2>Food, drink and beds at ' + esc(NAME) + '</h2><p class="ptLoad">Looking up what is mapped at the top and around it\u2026</p>';
  var anchor = document.querySelectorAll('main section.prose')[0]; if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(sec, anchor.nextSibling); else { var m = document.querySelector('main'); if (!m) return; m.appendChild(sec); }
  var KEY = 'csTop:' + LAT.toFixed(3) + ',' + LON.toFixed(3);
  function cached() { try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.at < 7 * 864e5) return c.els; } catch (e) {} return null; }
  function ask(urls, q) { var u = urls.shift(); if (!u) return Promise.reject(new Error('no answer'));
    return fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { if (j.remark && /error|timed out|busy/i.test(j.remark) && !(j.elements || []).length) throw new Error('busy'); return j.elements || []; }).catch(function () { return ask(urls, q); }); }
  function load() { var c = cached(); if (c) return Promise.resolve(c);
    var A = LAT.toFixed(5) + ',' + LON.toFixed(5), q = '[out:json][timeout:20];(nwr(around:2000,' + A + ')[amenity~"^(restaurant|cafe|biergarten|fast_food|bar|pub)$"][name];nwr(around:2500,' + A + ')[tourism~"^(alpine_hut|wilderness_hut)$"][name];' +
      'nwr(around:8000,' + A + ')[tourism~"^(hotel|guest_house|motel|chalet|hostel)$"][name];nwr(around:30000,' + A + ')[tourism~"^(hotel|guest_house|motel)$"][name]["motorcycle"~"yes|designated"];nwr(around:30000,' + A + ')[tourism~"^(hotel|guest_house|motel)$"][name~"[Bb]iker|[Mm]otorrad|[Mm]oto"];);out center tags 120;';
    return ask(['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'], q).then(function (els) { try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), els: els })); } catch (e) {} return els; }); }
  var started = false;
  function go() { if (started) return; started = true;
    load().then(function (els) {
      var all = els.map(item).filter(function (x) { return x.n && isFinite(x.lat); }), seen = {};
      all = all.filter(function (x) { if (seen[x.id]) return false; seen[x.id] = 1; return true; });
      var food = all.filter(function (x) { return /restaurant|cafe|biergarten|fast_food|bar|pub|alpine_hut|wilderness_hut/.test(x.k) && x.d <= 2.6; })
        .sort(function (a, b) { return (b.oh ? 1 : 0) - (a.oh ? 1 : 0) || a.d - b.d; }).slice(0, 8);
      var beds = all.filter(function (x) { return /hotel|guest_house|motel|chalet|hostel|alpine_hut/.test(x.k) && x.d <= 8.2; })
        .sort(function (a, b) { return (b.bike ? 1 : 0) - (a.bike ? 1 : 0) || (b.ph || b.w ? 1 : 0) - (a.ph || a.w ? 1 : 0) || a.d - b.d; }).slice(0, 6);
      var bikers = all.filter(function (x) { return x.bike && /hotel|guest_house|motel/.test(x.k) && beds.indexOf(x) < 0; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 6);
      var h = '<h2>Food, drink and beds at ' + esc(NAME) + '</h2>';
      h += '<h3>At the top - eat and drink</h3>' + (food.length ? '<ul class="ptGrid">' + food.map(function (x) { return row(x, false); }).join('') + '</ul>'
        : '<p class="ptNote">Nothing to eat or drink is mapped within 2 km of the top. Bring water and a snack, and plan lunch in the valley.</p>');
      h += '<h3>Beds near the pass</h3>' + (beds.length ? '<ul class="ptGrid">' + beds.map(function (x) { return row(x, true); }).join('') + '</ul>' : '<p class="ptNote">No hotel or hut is mapped within 8 km of the top.</p>');
      if (bikers.length) h += '<h3>\ud83c\udfcd Biker hotels within 30 km</h3><ul class="ptGrid">' + bikers.map(function (x) { return row(x, true); }).join('') + '</ul>';
      h += '<p class="ptNote">From OpenStreetMap (\u00a9 OpenStreetMap contributors, ODbL), read live for this page. "Riders welcome" means the place says so on the map or in its name. Opening hours are as the place published them, shown in your own time - mountain places change them with the weather, so call ahead before you count on lunch. Missing or wrong? Anyone can fix it on OpenStreetMap.</p>';
      sec.innerHTML = '<style>' + CSS + '</style>' + h;
    }).catch(function () { sec.innerHTML = '<style>' + CSS + '</style><h2>Food, drink and beds at ' + esc(NAME) + '</h2><p class="ptNote">The map service did not answer just now. Reload the page in a minute to see the restaurants, huts and hotels around the pass.</p>'; });
  }
  /* ask only when the reader gets near the section - most visitors to a pass page scroll to it, bots do not */
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); go(); } }, { rootMargin: '600px' }); io.observe(sec); } else go();
  window.csPassTop = { parseOH: parseOH, stateAt: stateAt, hoursLine: hoursLine };
})();
