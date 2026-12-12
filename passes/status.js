/*! (c) 2026 CurveScout. All rights reserved. https://curvescout.com/legal.html#use */
/* r134: pass status today - filters by state and country, search, near me, and the map (Leaflet + OpenFreeMap like the
   events calendar; loaded only when the map comes into view). The table is the page; this only filters it. */
(function () {
  'use strict';
  var T = document.getElementById('pstT'); if (!T) return;
  var rows = [].slice.call(T.rows), Q = document.getElementById('pstQ'), C = document.getElementById('pstC'), F = document.getElementById('pstF'), N = document.getElementById('pstN'), NB = document.getElementById('pstNear');
  var COL = { 'live-closed': '#ff5a4e', 'winter-closed': '#e0483e', 'live-restricted': '#ff9f43', edge: '#ff9f43', 'winter-risk': '#f2b452', 'in-season': '#4fce7f', open: '#4fce7f', 'winter-open': '#6fb3ff', controls: '#b7a6ff', check: '#b7a6ff' };
  var f = '', loc = null, map = null, layer = null, you = null;
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var hav = function (a, b, c, d) { var R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
  rows.forEach(function (tr) { var ll = (tr.getAttribute('data-ll') || '').split(','); tr._lat = +ll[0]; tr._lon = +ll[1]; tr._t = norm(tr.textContent); });
  function shown(tr) {
    if (f && tr.getAttribute('data-s') !== f) return false;
    if (C && C.value && tr.getAttribute('data-cc') !== C.value) return false;
    var q = norm(Q && Q.value).trim(); if (q && !q.split(/\s+/).every(function (w) { return tr._t.indexOf(w) >= 0; })) return false;
    return true;
  }
  function paint() {
    var vis = rows.filter(shown);
    if (loc) { vis.sort(function (a, b) { return a._km - b._km; }); vis.forEach(function (tr) { T.appendChild(tr); }); }
    rows.forEach(function (tr) { tr.hidden = vis.indexOf(tr) < 0; });
    if (N) N.textContent = vis.length + ' of ' + rows.length + ' passes shown' + (loc ? ', nearest first' : '') + '.';
    paintMap(vis);
  }
  if (F) F.addEventListener('click', function (e) { var b = e.target.closest('button[data-f]'); if (!b) return; f = b.getAttribute('data-f'); [].forEach.call(F.children, function (x) { x.classList.toggle('on', x === b); }); paint(); });
  if (Q) Q.addEventListener('input', paint); if (C) C.addEventListener('change', paint);
  try { var h = new URLSearchParams(location.search); if (h.get('q') && Q) Q.value = h.get('q'); if (h.get('cc') && C) C.value = h.get('cc'); } catch (e) {}
  function setLoc(l) { loc = l; rows.forEach(function (tr) { tr._km = hav(l.lat, l.lon, tr._lat, tr._lon); });
    if (NB) NB.textContent = '📍 Nearest first'; paint(); if (map) { if (you) map.removeLayer(you); you = L.circleMarker([l.lat, l.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#2d8cff', fillOpacity: 1 }).bindTooltip('You').addTo(map); fit(); } }
  if (NB) NB.addEventListener('click', function () {
    if (!navigator.geolocation) { NB.textContent = '📍 Location not available'; return; } NB.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(function (p) { setLoc({ lat: p.coords.latitude, lon: p.coords.longitude }); }, function () { NB.textContent = '📍 Location not shared'; }, { maximumAge: 6e5, timeout: 15000 });
  });
  try { var h0 = JSON.parse(sessionStorage.getItem('csEvLoc') || localStorage.getItem('cs_home') || 'null'); if (h0 && isFinite(+h0.lat)) setLoc({ lat: +h0.lat, lon: +h0.lon }); } catch (e) {}
  /* the map */
  function load(src, css) { return new Promise(function (ok, no) { var el = document.createElement(css ? 'link' : 'script'); if (css) { el.rel = 'stylesheet'; el.href = src; } else { el.src = src; el.async = false; } el.onload = ok; el.onerror = no; document.head.appendChild(el); }); }
  function webgl() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; } }
  function startMap() {
    var host = document.getElementById('pstMap'); if (!host || map) return; host.classList.add('csMapWait'); if (!document.getElementById('csMapWaitCss')) { var wc = document.createElement('style'); wc.id = 'csMapWaitCss'; wc.textContent = '.leaflet-container .leaflet-map-pane,.leaflet-container .leaflet-control-container{transition:opacity .35s ease}.csMapWait .leaflet-map-pane,.csMapWait .leaflet-control-container{opacity:0}.csMapWait{position:relative}.csMapWait::after{content:"Loading the map\\2026";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#7d8794;font:500 14px system-ui,sans-serif}'; document.head.appendChild(wc); } var gl = webgl();
    var chain = load('/assets/vendor/leaflet.css', true).then(function () { return load('/assets/vendor/leaflet.js'); });
    if (gl) chain = chain.then(function () { return Promise.all([load('/assets/vendor/maplibre-gl.css', true), load('/assets/vendor/maplibre-gl.js')]); }).then(function () { return load('/assets/vendor/leaflet-maplibre-gl.js'); });
    chain.then(function () {
      map = L.map(host, { worldCopyJump: true, scrollWheelZoom: false }).setView([35, 10], 2);
      var credit = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · OpenFreeMap · OpenMapTiles';
      /* r136: marks appear together with the map, not before it */ host.classList.add('csMapWait'); var shownM = false, showM = function () { if (shownM) return; shownM = true; host.classList.remove('csMapWait'); }; setTimeout(showM, 6000);
      try { if (gl && L.maplibreGL) { var gb = L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/liberty', attribution: credit, interactive: false }).addTo(map); try { var gm = gb.getMaplibreMap(); gm.once('idle', showM); gm.once('error', function () { setTimeout(showM, 1500); }); } catch (x) { showM(); } } else throw 0; }
      catch (e) { host.style.background = '#1b2027'; showM(); }   /* r136: no third-party raster tiles (legal rule r75) */
      layer = L.layerGroup().addTo(map); paint(); if (loc) setLoc(loc);
    }).catch(function () { host.innerHTML = '<p class="k" style="padding:12px">The map could not load - the list below has every pass.</p>'; });
  }
  /*r145*/ var lastVis = [], mk = new Map();
  (function () { var st = document.createElement('style'); st.textContent = Object.keys(COL).map(function (k) { return '#pstF .dot.s-' + k + '{background:' + COL[k] + '!important}'; }).join('') +
    '#pstT tr.pstOn td{background:rgba(255,159,67,.14)}#pstT tr[data-ll]{cursor:pointer}#pstT tr[data-ll] td:first-child a{cursor:pointer}.pstPop b{display:block;font-size:14px}.pstPop span{display:block;color:#555;margin:2px 0}.pstPop a{display:inline-block;margin-top:6px;font-weight:600}.pstPop button{margin-top:6px;margin-left:10px;border:0;background:none;color:#0a66c2;cursor:pointer;padding:0;font:inherit;text-decoration:underline}';
    document.head.appendChild(st); })();
  function esc(x) { return String(x || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fit() { if (!map) return; var pts = lastVis.map(function (tr) { return [tr._lat, tr._lon]; }).filter(function (x) { return isFinite(x[0]) && isFinite(x[1]); });
    var filtered = !!(f || (C && C.value) || (Q && Q.value && Q.value.trim()));
    if (!filtered && loc) { var near = lastVis.slice().sort(function (a, b) { return a._km - b._km; }).slice(0, 8).map(function (tr) { return [tr._lat, tr._lon]; }); pts = near.concat([[loc.lat, loc.lon]]); }
    if (!pts.length) return;
    try { if (pts.length === 1) map.setView(pts[0], 9); else map.fitBounds(L.latLngBounds(pts).pad(0.15), { maxZoom: 9, padding: [24, 24] }); } catch (e) {} }
  function mark(tr, open) { rows.forEach(function (r) { r.classList.toggle('pstOn', r === tr); }); var m = mk.get(tr); if (m && open) { map.setView(m.getLatLng(), Math.max(map.getZoom(), 8)); m.openPopup(); } }
  function paintMap(vis) {
    lastVis = vis; if (!map || !layer) return; layer.clearLayers(); mk.clear();
    vis.forEach(function (tr) { if (!isFinite(tr._lat) || !isFinite(tr._lon)) return; var s = tr.getAttribute('data-s'), a = tr.querySelector('a'), tag = tr.querySelector('.tag'), k = tr.querySelector('.k'), cells = tr.cells;
      var html = '<div class="pstPop"><b>' + esc(a.textContent) + '</b><span>' + esc(tag ? tag.textContent : '') + (k ? ' · ' + esc(k.textContent) : '') + '</span>' + (cells[2] ? '<span>' + esc(cells[2].textContent) + '</span>' : '') +
        '<a href="' + esc(a.getAttribute('href')) + '">Height, season and rides →</a><button type="button" data-row>Show in the list</button></div>';
      var dot = L.circleMarker([tr._lat, tr._lon], { radius: 7, weight: 1.5, color: '#0b0c0e', fillColor: COL[s] || '#9aa7b6', fillOpacity: 0.95 }).bindPopup(html, { maxWidth: 260, autoPanPaddingTopLeft: L.point(60, 14), autoPanPaddingBottomRight: L.point(14, 30) }).addTo(layer);
      var hit = L.circleMarker([tr._lat, tr._lon], { radius: 15, stroke: false, fillColor: '#000', fillOpacity: 0.001 }).addTo(layer);
      hit.on('click', function () { dot.openPopup(); });
      dot.on('popupopen', function (ev) { mark(tr, false); var b = ev.popup.getElement && ev.popup.getElement().querySelector('[data-row]'); if (b) b.onclick = function () { tr.scrollIntoView({ behavior: 'smooth', block: 'center' }); }; });
      mk.set(tr, dot); });
    fit();
  }
  T.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-ll]'); if (!tr || e.target.closest('a') || !map) return; var h = document.getElementById('pstMap'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'center' }); mark(tr, true); });
  var host = document.getElementById('pstMap');
  if (host && 'IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); startMap(); } }, { rootMargin: '300px' }); io.observe(host); } else startMap();
  paint();
})();
