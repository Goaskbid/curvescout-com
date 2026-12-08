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
    if (NB) NB.textContent = '📍 Nearest first'; paint(); if (map) { if (you) map.removeLayer(you); you = L.circleMarker([l.lat, l.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#2d8cff', fillOpacity: 1 }).addTo(map); map.setView([l.lat, l.lon], 6); } }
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
      catch (e) { L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: credit }).once('load', showM).addTo(map); }
      layer = L.layerGroup().addTo(map); paint(); if (loc) setLoc(loc);
    }).catch(function () { host.innerHTML = '<p class="k" style="padding:12px">The map could not load - the list below has every pass.</p>'; });
  }
  function paintMap(vis) {
    if (!map || !layer) return; layer.clearLayers(); var pts = [];
    vis.forEach(function (tr) { var s = tr.getAttribute('data-s'), a = tr.querySelector('a'), tag = tr.querySelector('.tag');
      L.circleMarker([tr._lat, tr._lon], { radius: 6, weight: 1, color: '#0b0c0e', fillColor: COL[s] || '#9aa7b6', fillOpacity: 0.95 })
        .bindPopup('<b>' + a.textContent.replace(/</g, '&lt;') + '</b><br>' + tag.textContent + '<br><a href="' + a.getAttribute('href') + '">Height, season and rides →</a>').addTo(layer); pts.push([tr._lat, tr._lon]); });
    if ((C && C.value || (Q && Q.value)) && pts.length) { try { map.fitBounds(L.latLngBounds(pts).pad(0.2), { maxZoom: 8 }); } catch (e) {} }
  }
  var host = document.getElementById('pstMap');
  if (host && 'IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); startMap(); } }, { rootMargin: '300px' }); io.observe(host); } else startMap();
  paint();
})();
