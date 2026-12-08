/*! CurveScout partner cards: find your place by address or on the map (no coordinates to type). r131.
 * Address search: Photon (komoot, OpenStreetMap data), the same service the planner uses. The map: Leaflet with the
 * planner's OpenFreeMap street style (OpenStreetMap tiles where WebGL is missing). Nothing is stored. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var la = $('pLat'), lo = $('pLon'), sel = $('pSel'), hits = $('pHits'), addr = $('pAddr'), go = $('pGo'), host = $('pMap');
  if (!la || !host) return;
  var map = null, pin = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function set(lat, lon, label, zoom) {
    la.value = (+lat).toFixed(4); lo.value = (+lon).toFixed(4);
    sel.textContent = 'Selected: ' + (label || 'the place you marked on the map') + '. Tap the map or drag the pin to change it.';
    if (map) { if (!pin) { pin = L.marker([lat, lon], { draggable: true, title: 'Your place', keyboard: true }).addTo(map); pin.on('dragend', function () { var p = pin.getLatLng(); set(p.lat, p.lng, 'the place you marked on the map'); }); }
      else pin.setLatLng([lat, lon]); if (zoom) map.setView([lat, lon], zoom); }
    if (window.csPartnerUpd) window.csPartnerUpd();
  }
  function label(f) { var p = f.properties || {}; return [p.name, p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : null, p.city || p.town || p.village, p.country].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(', '); }
  function search() {
    var q = (addr.value || '').trim(); if (q.length < 3) { addr.focus(); return; }
    go.disabled = true; go.textContent = 'Searching…';
    fetch('https://photon.komoot.io/api/?limit=6&lang=en&q=' + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (j) {
      var fs = (j.features || []).filter(function (f) { return f.geometry && f.geometry.coordinates; });
      hits.hidden = false;
      hits.innerHTML = fs.length ? fs.map(function (f, i) { var p = f.properties || {}; return '<li><button type="button" data-i="' + i + '">' + esc(label(f) || q) + '<small>' + esc([p.osm_value, p.state].filter(Boolean).join(' · ')) + '</small></button></li>'; }).join('')
        : '<li><button type="button" disabled>Nothing found - try the town name, or tap your place on the map.</button></li>';
      var bs = hits.querySelectorAll('button[data-i]'); for (var k = 0; k < bs.length; k++) bs[k].addEventListener('click', function () {
        var f = fs[+this.getAttribute('data-i')], c = f.geometry.coordinates; set(c[1], c[0], label(f), 13); hits.hidden = true; });
      if (fs.length === 1) { var c = fs[0].geometry.coordinates; set(c[1], c[0], label(fs[0]), 13); hits.hidden = true; }
    }).catch(function () { hits.hidden = false; hits.innerHTML = '<li><button type="button" disabled>The address search did not answer - tap your place on the map instead.</button></li>'; })
      .then(function () { go.disabled = false; go.textContent = 'Find'; });
  }
  go.addEventListener('click', search);
  addr.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); search(); } });
  function load(src, css) { return new Promise(function (ok, no) { var el = document.createElement(css ? 'link' : 'script'); if (css) { el.rel = 'stylesheet'; el.href = src; } else { el.src = src; el.async = false; } el.onload = ok; el.onerror = no; document.head.appendChild(el); }); }
  function webgl() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; } }
  var gl = webgl(), chain = load('/assets/vendor/leaflet.css', true).then(function () { return load('/assets/vendor/leaflet.js'); });
  if (gl) chain = chain.then(function () { return Promise.all([load('/assets/vendor/maplibre-gl.css', true), load('/assets/vendor/maplibre-gl.js')]); }).then(function () { return load('/assets/vendor/leaflet-maplibre-gl.js'); });
  chain.then(function () {
    host.classList.add('csMapWait'); var shownM = false, showM = function () { if (shownM) return; shownM = true; host.classList.remove('csMapWait'); }; setTimeout(showM, 6000);
    if (!document.getElementById('csMapWaitCss')) { var wc = document.createElement('style'); wc.id = 'csMapWaitCss'; wc.textContent = '.leaflet-container .leaflet-map-pane,.leaflet-container .leaflet-control-container{transition:opacity .35s ease}.csMapWait .leaflet-map-pane,.csMapWait .leaflet-control-container{opacity:0}.csMapWait{position:relative}.csMapWait::after{content:"Loading the map\\2026";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#7d8794;font:500 14px system-ui,sans-serif}'; document.head.appendChild(wc); }
    map = L.map(host, { scrollWheelZoom: false }).setView([+la.value, +lo.value], 9);
    var credit = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · OpenFreeMap · OpenMapTiles';
    try { if (gl && L.maplibreGL) { var gb = L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/liberty', attribution: credit, interactive: false }).addTo(map); try { var gm = gb.getMaplibreMap(); gm.once('idle', showM); gm.once('error', function () { setTimeout(showM, 1500); }); } catch (x) { showM(); } } else throw 0; }
    catch (e) { host.style.background = '#1b2027'; showM(); }   /* r136: no third-party raster tiles (legal rule r75) */
    set(+la.value, +lo.value, 'Faak am See, Austria (example)');
    map.on('click', function (e) { set(e.latlng.lat, e.latlng.lng, 'the place you marked on the map'); });
  }).catch(function () { host.innerHTML = '<p class="fine">The map could not load - use the address search.</p>'; });
})();
