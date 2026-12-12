/*! (c) 2026 CurveScout. All rights reserved. Use outside curvescout.com is not licensed. https://curvescout.com/legal.html#use */
/* r135 (owner 8 Dec 2026: "always add a map to the sites with the recommended things highlighted"): a real map on every
   content page. The page's own ride (its route and numbered stops), pass or event is drawn in red; everything the page
   recommends - the rides, passes and events it links - is numbered in orange in page order; on ride, pass and event pages
   the other passes and biker events nearby are shown small and grey. Data: data/ride/<bucket>.json.gz (the planner's own
   ride files), data/passes-today.json (passes with today's state), data/events.json (events). Loaded only when the map
   comes into view; r136 (owner: "the waypoints are still blinking until the map is fully built - looks cheap"): nothing
   is shown until the base map has drawn, then the map, the route and the marks appear together. */
(function () {
  'use strict';
  if (window.__csMap) return; window.__csMap = 1;
  try { if (window.top !== window) return; } catch (e) { return; }
  var P = location.pathname;
  if (/^\/(widget|embed|partners)\//.test(P) || document.getElementById('searchCard') || document.getElementById('evMap') || document.getElementById('pstMap') || document.querySelector('.maplibregl-map,[data-cs-map="off"]')) return;
  var main = document.querySelector('main') || document.body, m, self = null;
  if ((m = P.match(/^\/rides\/([a-z0-9-]+)\.html$/)) && !/^motorcycle-(roads|rides)-/.test(m[1])) self = { t: 'ride', id: m[1] };
  else if ((m = P.match(/^\/passes\/([a-z0-9-]+)\.html$/)) && m[1] !== 'status') self = { t: 'pass', id: m[1] };
  else if ((m = P.match(/^\/events\/e\/([a-z0-9-]+)\.html$/))) self = { t: 'event', id: m[1] };
  var rec = [], seen = {};
  [].forEach.call(main.querySelectorAll('a[href]'), function (a) {
    if (a.closest('header,footer,.csFind,.csAdd,.cs-crumb,.crumb,.cs-trust-links,.csStudio,.cs-toc,.cs-pagination,.cs-page-jumps,.csMapBox')) return;
    var h = (a.getAttribute('href') || '').replace(/^https:\/\/curvescout\.com/, '').split('#')[0], x, t = null, id = null;
    if ((x = h.match(/^\/rides\/([a-z0-9-]+)\.html$/)) && !/^motorcycle-(roads|rides)-/.test(x[1])) { t = 'ride'; id = x[1]; }
    else if ((x = h.match(/^\/passes\/([a-z0-9-]+)\.html$/)) && x[1] !== 'status') { t = 'pass'; id = x[1]; }
    else if ((x = h.match(/^\/events\/e\/([a-z0-9-]+)\.html$/))) { t = 'event'; id = x[1]; }
    if (!t || (self && self.t === t && self.id === id) || seen[t + id]) return; seen[t + id] = 1;
    rec.push({ t: t, id: id, label: (a.textContent || '').replace(/\s+/g, ' ').trim() });
  });
  if (!self && !rec.length) return;
  if (rec.length > 400) rec = rec.slice(0, 400);
  var inline = {}; try { var dj = document.getElementById('csMapRides'); if (dj) inline = JSON.parse(dj.textContent) || {}; } catch (e) {}
  /* drop ride links we could not place without a fetch per ride: hub pages carry their rides inline; elsewhere at most 12 */
  var nFetch = 0; rec = rec.filter(function (r) { if (r.t !== 'ride' || inline[r.id]) return true; return ++nFetch <= 12; });
  /* the box: on a pass page where its sketch was, elsewhere right under the heading and its first paragraph */
  var box = document.createElement('section'); box.className = 'csMapBox'; box.setAttribute('aria-label', 'Map');
  box.innerHTML = '<div class="csMapEl"></div><p class="csMapKey"></p>';
  var st = document.createElement('style'); st.textContent = '.csMapBox{margin:16px 0 20px}.csMapEl{position:relative;z-index:0;isolation:isolate;height:380px;border-radius:14px;overflow:hidden;border:1px solid #2a2e35;background:#161a1f}.csMapEl .leaflet-map-pane,.csMapEl .leaflet-control-container{transition:opacity .35s ease}.csMapWait .leaflet-map-pane,.csMapWait .leaflet-control-container{opacity:0}.csMapWait::after{content:"Loading the map…";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#7d8794;font:500 14px \'Public Sans\',system-ui,sans-serif}.csMapKey{margin:8px 0 0;font-size:13px;color:#aab3bd;line-height:1.5}.csMapKey i{display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 5px 0 0;vertical-align:-1px}' +
    '.csMapNum{display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#ff9f43;color:#111;font:700 12px/1 system-ui,sans-serif;border:2px solid #0b0c0e;box-shadow:0 1px 4px rgba(0,0,0,.5)}.csMapNum.s{background:#e11b2b;color:#fff;border-color:#fff}' +
    '.csMapPop b{display:block}.csMapPop a{display:inline-block;margin-top:4px}@media(max-width:640px){.csMapEl{height:280px}}';
  document.head.appendChild(st);
  var sketch = document.querySelector('svg.csp-map'), h1 = main.querySelector('h1');
  if (sketch && sketch.parentNode) sketch.parentNode.insertBefore(box, sketch);
  else if (h1) { var after = h1, n = h1.nextElementSibling; if (n && n.tagName === 'P' && (n.textContent || '').length < 900) after = n; after.parentNode.insertBefore(box, after.nextSibling); }
  else main.insertBefore(box, main.firstChild);
  var host = box.querySelector('.csMapEl'), key = box.querySelector('.csMapKey');
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  /* the planner's bucket of a ride's small file: FNV-1a of the id, 2048 buckets as <64>/<32> (csRideBucket in app.js) */
  function bucket(id) { var h = 0x811c9dc5; for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } var b = h % 2048; return ('0' + (b >> 5).toString(16)).slice(-2) + '/' + ('0' + (b & 31).toString(16)).slice(-2); }
  var get = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return null; }); };
  var getZ = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { var a = new Uint8Array(b);
      if (a[0] === 0x1f && a[1] === 0x8b) { if (typeof DecompressionStream === 'undefined') return null; return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json(); }
      return JSON.parse(new TextDecoder().decode(a)); }).catch(function () { return null; }); };
  function load(src, css) { return new Promise(function (ok, no) { var el = document.createElement(css ? 'link' : 'script'); if (css) { el.rel = 'stylesheet'; el.href = src; } else { el.src = src; el.async = false; } el.onload = ok; el.onerror = no; document.head.appendChild(el); }); }
  function webgl() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; } }
  var hav = function (a, b, c, d) { var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
  function start() {
    var needP = !!self || rec.some(function (r) { return r.t === 'pass'; }), needE = !!self || rec.some(function (r) { return r.t === 'event'; });
    var shards = {}; if (self && self.t === 'ride') shards[bucket(self.id)] = 1; rec.forEach(function (r) { if (r.t === 'ride' && !inline[r.id]) shards[bucket(r.id)] = 1; });
    var gl = webgl(), chain = load('/assets/vendor/leaflet.css', true).then(function () { return load('/assets/vendor/leaflet.js'); });
    if (gl) chain = chain.then(function () { return Promise.all([load('/assets/vendor/maplibre-gl.css', true), load('/assets/vendor/maplibre-gl.js')]); }).then(function () { return load('/assets/vendor/leaflet-maplibre-gl.js'); }).catch(function () { gl = false; });
    Promise.all([chain, needP ? get('/data/passes-today.json') : null, needE ? get('/data/events.json') : null].concat(Object.keys(shards).map(function (k) { return getZ('/data/ride/' + k + '.json.gz'); })))
      .then(function (res) { draw(gl, res[1], res[2], res.slice(3)); })
      .catch(function () { box.remove(); });
  }
  function draw(gl, pt, ev, sh) {
    if (!window.L) { box.remove(); return; }
    var R = {}; (sh || []).forEach(function (s) { if (s && s.rides) for (var k in s.rides) { var x = s.rides[k], w = (x.waypoints || []).filter(function (p) { return isFinite(p.lat) && isFinite(p.lon); });
      if (w.length) R[k] = [w[0].lat, w[0].lon, x.title || k, x.km, w.map(function (p) { return [p.lat, p.lon]; }), w.map(function (p) { return p.name || ''; })]; } });
    var PS = {}, ST = (pt && pt.states) || {}; if (pt && pt.passes) pt.passes.forEach(function (p) { if (isFinite(p[6])) PS[p[0]] = p; });
    var EV = {}; if (ev && ev.rows) ev.rows.forEach(function (r) { EV[r[9]] = r; });
    var where = function (t, id) { if (t === 'ride') { var r = R[id] || inline[id]; return r ? { la: r[0], lo: r[1], n: r[2], wp: r[4], km: r[3], u: '/rides/' + id + '.html', sub: r[3] ? r[3] + ' km ride' : 'Ride' } : null; }
      if (t === 'pass') { var p = PS[id]; return p ? { la: p[6], lo: p[7], n: p[1], u: '/passes/' + id + '.html', sub: (p[2] ? p[2].toLocaleString('en') + ' m · ' : '') + (ST[p[4]] || '') } : null; }
      var e = EV[id]; return e ? { la: e[0], lo: e[1], n: e[2], u: '/events/e/' + id + '.html', sub: e[6] === 'x' ? e[4] + (e[5] && e[5] !== e[4] ? ' to ' + e[5] : '') : 'usually ' + ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][e[7] || 0] } : null; };
    var me = self ? where(self.t, self.id) : null, items = [];
    rec.forEach(function (r) { var w = where(r.t, r.id); if (w && isFinite(w.la)) { w.t = r.t; items.push(w); } });
    if (!me && !items.length) { box.remove(); return; }
    /* everything stays hidden until the base map has drawn; then map, route and marks appear together */
    host.classList.add('csMapWait'); var shown = false, show = function () { if (shown) return; shown = true; host.classList.remove('csMapWait'); };
    var map = L.map(host, { worldCopyJump: true, scrollWheelZoom: false, fadeAnimation: false, zoomAnimation: false, markerZoomAnimation: false }), pts = [];
    var credit = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · OpenFreeMap · OpenMapTiles', base = null;
    try { if (gl && L.maplibreGL) base = L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/liberty', attribution: credit, interactive: false }); else throw 0; }
    catch (e) { base = L.layerGroup(); host.style.background = '#1b2027'; }   /* r136: no third-party raster tiles (legal rule r75) - neutral ground without WebGL */
    var pop = function (w, extra) { return '<div class="csMapPop"><b>' + esc(w.n) + '</b>' + esc(w.sub || '') + (extra || '') + (w.u && w.u !== location.pathname ? '<br><a href="' + esc(w.u) + '">Open →</a>' : '') + '</div>'; };
    var num = function (n, s) { return L.divIcon({ className: '', html: '<span class="csMapNum' + (s ? ' s' : '') + '">' + n + '</span>', iconSize: [24, 24], iconAnchor: [12, 12] }); };
    var keyTxt = [];
    /* context first, so the highlights sit on top */
    if (me) { var near = [];
      if (pt && pt.passes) pt.passes.forEach(function (p) { if (!(self.t === 'pass' && p[0] === self.id) && !seen['pass' + p[0]] && hav(me.la, me.lo, p[6], p[7]) < 120) near.push({ la: p[6], lo: p[7], n: p[1], u: '/passes/' + p[0] + '.html', sub: (p[2] ? p[2].toLocaleString('en') + ' m · ' : '') + (ST[p[4]] || '') }); });
      if (ev && ev.rows) ev.rows.forEach(function (e) { if (!(self.t === 'event' && e[9] === self.id) && !seen['event' + e[9]] && hav(me.la, me.lo, e[0], e[1]) < 150) near.push({ la: e[0], lo: e[1], n: e[2], u: '/events/e/' + e[9] + '.html', sub: 'Biker event' }); });
      near.forEach(function (w) { L.circleMarker([w.la, w.lo], { radius: 5, weight: 1, color: '#0b0c0e', fillColor: '#9aa7b6', fillOpacity: 0.85 }).bindPopup(pop(w)).addTo(map); });
      if (near.length) keyTxt.push('<i style="background:#9aa7b6"></i>other passes and biker events nearby'); }
    items.forEach(function (w, i) {
      if (w.t === 'ride' && w.wp && w.wp.length > 1 && items.length <= 12) L.polyline(w.wp, { color: '#ff9f43', weight: 3, opacity: 0.8 }).addTo(map);
      L.marker([w.la, w.lo], { icon: num(i + 1), title: w.n }).bindPopup(pop(w)).addTo(map); pts.push([w.la, w.lo]); });
    if (items.length) keyTxt.unshift('<i style="background:#ff9f43"></i>numbered: the ' + (items.length === 1 ? 'place' : items.length + ' places') + ' recommended on this page, in page order');
    if (me) {
      if (self.t === 'ride' && me.wp && me.wp.length > 1) {
        L.polyline(me.wp, { color: '#0b0c0e', weight: 8, opacity: 0.6 }).addTo(map); L.polyline(me.wp, { color: '#e11b2b', weight: 5 }).addTo(map);
        var names = (R[self.id] && R[self.id][5]) || [];
        var wp = me.wp.slice(); var loop = wp.length > 2 && hav(wp[0][0], wp[0][1], wp[wp.length - 1][0], wp[wp.length - 1][1]) < 0.3; if (loop) wp.pop(); names = names.slice(0, wp.length);
        wp.forEach(function (p, i) { L.marker(p, { icon: num(i + 1, 1), title: names[i] || 'Stop ' + (i + 1), zIndexOffset: 1000 }).bindPopup('<div class="csMapPop"><b>' + esc(names[i] || 'Stop ' + (i + 1)) + '</b>' + (i === 0 ? 'Start' + (loop ? ' and finish' : '') : '') + '</div>').addTo(map); pts.push(p); });
        keyTxt.unshift('<i style="background:#e11b2b"></i>this ride: the route and its numbered stops' + (loop ? ' (a loop)' : ''));
      } else {
        L.circleMarker([me.la, me.lo], { radius: 11, weight: 3, color: '#fff', fillColor: '#e11b2b', fillOpacity: 1 }).bindTooltip(esc(me.n), { permanent: true, direction: 'top', offset: [0, -10] }).addTo(map); pts.push([me.la, me.lo]);
        keyTxt.unshift('<i style="background:#e11b2b"></i>' + (self.t === 'pass' ? 'this pass' : self.t === 'event' ? 'this event' : 'this ride'));
      } }
    if (pts.length > 1) map.fitBounds(L.latLngBounds(pts).pad(0.12), { maxZoom: 11, animate: false }); else map.setView(pts[0], 9, { animate: false });
    base.addTo(map);
    /* r142 (UX audit 12 Dec 2026: numbered marks piled on top of each other on the overview maps): a mark that would sit
       on a mark with a smaller number waits until you zoom in - never two numbers on top of each other. The ride's own
       stops win over the places around it. */
    var declutter = function () { try { var c = map.getContainer(), els = [].slice.call(c.querySelectorAll('.csMapNum')), kept = [];
      els.sort(function (a, b) { var sa = /\bs\b/.test(a.className) ? 0 : 1, sb = /\bs\b/.test(b.className) ? 0 : 1; return sa - sb || (+a.textContent || 0) - (+b.textContent || 0); });
      els.forEach(function (e) { var m = e.parentElement; if (!m) return; m.style.visibility = ''; var r = e.getBoundingClientRect();
        var hit = kept.some(function (k) { return r.left < k.right - 3 && k.left < r.right - 3 && r.top < k.bottom - 3 && k.top < r.bottom - 3; });
        if (hit) m.style.visibility = 'hidden'; else kept.push(r); }); } catch (e) {} };
    map.on('zoomend moveend resize', declutter); setTimeout(declutter, 60); setTimeout(declutter, 700);
    try { if (!base.getMaplibreMap && !base.once) show(); else if (base.getMaplibreMap) { var gm = base.getMaplibreMap(); if (gm.loaded && gm.loaded() && gm.areTilesLoaded && gm.areTilesLoaded()) show(); else { gm.once('idle', show); gm.once('error', function () { setTimeout(show, 1500); }); } } else show(); } catch (e) { show(); }
    setTimeout(show, 6000);
    key.innerHTML = keyTxt.join(' · ') + '. Tap a mark for details.';
    if (sketch) sketch.style.display = 'none';
  }
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: '300px' }); io.observe(box); } else start();
})();
