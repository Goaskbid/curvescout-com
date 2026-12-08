/*! CurveScout events calendar: map, globe, "near me" and "soon" highlights. r129. No cookies, no tracking.
 * The rider's start comes from the planner (localStorage cs_home) when one is remembered, otherwise only after the
 * rider presses "Near me" (the browser asks). It never leaves the device. */
(function () {
  'use strict';
  var DAY = 864e5, NEAR = 300, SOON = 42;
  var app = document.getElementById('evApp'); if (!app) return;
  var scope = app.getAttribute('data-scope') || 'all';
  function hav(a, b, c, d) { var R = Math.PI / 180, x = Math.pow(Math.sin((c - a) * R / 2), 2) + Math.cos(a * R) * Math.cos(c * R) * Math.pow(Math.sin((d - b) * R / 2), 2); return 12742 * Math.asin(Math.sqrt(x)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function getLoc() {
    try { var s = JSON.parse(sessionStorage.getItem('csEvLoc') || 'null'); if (s && isFinite(s.lat)) return s; } catch (e) {}
    try { var h = JSON.parse(localStorage.getItem('cs_home') || 'null'); if (h && isFinite(+h.lat) && isFinite(+h.lon)) return { lat: +h.lat, lon: +h.lon, label: h.label || 'your start' }; } catch (e) {}
    return null;
  }
  function today0() { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }   /* calendar days, in the rider's own date */
  function days(e) { return e.exact && e.start ? Math.round((Date.parse(e.start) - today0()) / DAY) : null; }
  function running(e) { return e.exact && Date.parse(e.start) <= today0() && today0() < Date.parse(e.end) + DAY; }
  /* soon: a confirmed date within six weeks (or running now); a usual month only when it is this month */
  function soon(e) { var d = days(e); if (d != null) return running(e) || (d >= 0 && d <= SOON); var n = new Date(); return e.month === n.getMonth() + 1 && e.year === n.getFullYear(); }
  function label(e) { var d = days(e); return running(e) ? 'on now' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : d != null && d > 0 ? 'in ' + d + ' days' : 'usually this month'; }
  var EV = [], loc = getLoc(), map = null, layer = null, youL = null;
  function inScope(e) { return scope === 'all' || (scope.indexOf('cc:') === 0 ? e.cc === scope.slice(3) : scope.indexOf('event:') === 0 ? true : true); }

  /* ---- the table and the cards: distance and highlights ---- */
  function paintRows() {
    var byId = {}; EV.forEach(function (e) { byId[e.id] = e; });
    var rows = document.querySelectorAll('.evT tbody tr[data-id]');
    for (var i = 0; i < rows.length; i++) { var r = rows[i], e = byId[r.getAttribute('data-id')]; if (!e) continue;
      var near = false, km = null; if (loc) { km = hav(loc.lat, loc.lon, e.lat, e.lon); near = km <= NEAR; }
      r.classList.toggle('soon', soon(e)); r.classList.toggle('near', near); r.classList.toggle('hot', near && soon(e));
      var c = r.querySelector('.evKm'); if (c) c.textContent = km != null ? Math.round(km).toLocaleString('en-GB') + ' km from ' + (loc.label === 'My location' ? 'you' : 'your start') : ''; }
    var box = document.getElementById('evNearBox'); if (!box) return;
    if (!loc) { box.hidden = true; return; }
    var list = EV.filter(function (e) { return inScope(e) && hav(loc.lat, loc.lon, e.lat, e.lon) <= NEAR; }).sort(function (a, b) { return (a.start || (a.year + '-' + ('0' + a.month).slice(-2))).localeCompare(b.start || (b.year + '-' + ('0' + b.month).slice(-2))); });
    var hot = list.filter(soon);
    box.hidden = false;
    box.innerHTML = '<h2>' + (hot.length ? 'Near you and soon' : 'Near you') + '</h2><p class="fine">Within ' + NEAR + ' km of ' + esc(loc.label === 'My location' ? 'where you are' : (loc.label || 'your start')) +
      ' · <a href="#" id="evLocClear">change</a></p>' + (list.length ? '<ul class="evNearL">' + (hot.length ? hot : list).slice(0, 8).map(function (e) {
        return '<li class="' + (soon(e) ? 'hot' : '') + '"><a href="' + esc(e.page) + '"><b>' + esc(e.name) + '</b><span>' + esc(e.when) + ' · ' + Math.round(hav(loc.lat, loc.lon, e.lat, e.lon)) + ' km' + (soon(e) ? ' · <em>' + esc(label(e)) + '</em>' : '') + '</span></a></li>'; }).join('') + '</ul>' +
        (hot.length && list.length > hot.length ? '<p class="fine">' + (list.length - hot.length) + ' more later in the year within ' + NEAR + ' km - they are marked in the calendar.</p>' : '')
      : '<p>No event on the calendar within ' + NEAR + ' km yet.</p>');
    var cl = document.getElementById('evLocClear'); if (cl) cl.onclick = function (ev) { ev.preventDefault(); try { sessionStorage.removeItem('csEvLoc'); } catch (e) {} askLoc(); };
  }
  function askLoc() {
    var b = document.getElementById('evNearBtn'); if (b) b.textContent = 'Finding you…';
    if (!navigator.geolocation) { if (b) b.textContent = '📍 Near me'; return; }
    navigator.geolocation.getCurrentPosition(function (p) { loc = { lat: p.coords.latitude, lon: p.coords.longitude, label: 'My location' };
      try { sessionStorage.setItem('csEvLoc', JSON.stringify(loc)); } catch (e) {} if (b) b.textContent = '📍 Near me'; paintRows(); paintYou(true); globeDirty(); },
      function () { if (b) b.textContent = '📍 Location not shared'; }, { maximumAge: 6e5, timeout: 15000 });
  }

  /* ---- our map: the same OpenFreeMap street style as the planner, Leaflet + MapLibre, loaded only on this page ---- */
  function load(src, css) { return new Promise(function (ok, no) { var el = document.createElement(css ? 'link' : 'script'); if (css) { el.rel = 'stylesheet'; el.href = src; } else { el.src = src; el.async = false; } el.onload = ok; el.onerror = no; document.head.appendChild(el); }); }
  function webgl() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; } }
  function startMap() {
    var host = document.getElementById('evMap'); if (!host || map) return; host.classList.add('csMapWait'); if (!document.getElementById('csMapWaitCss')) { var wc = document.createElement('style'); wc.id = 'csMapWaitCss'; wc.textContent = '.leaflet-container .leaflet-map-pane,.leaflet-container .leaflet-control-container{transition:opacity .35s ease}.csMapWait .leaflet-map-pane,.csMapWait .leaflet-control-container{opacity:0}.csMapWait{position:relative}.csMapWait::after{content:"Loading the map\\2026";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#7d8794;font:500 14px system-ui,sans-serif}'; document.head.appendChild(wc); }
    var gl = webgl();
    var chain = load('/assets/vendor/leaflet.css', true).then(function () { return load('/assets/vendor/leaflet.js'); });
    if (gl) chain = chain.then(function () { return Promise.all([load('/assets/vendor/maplibre-gl.css', true), load('/assets/vendor/maplibre-gl.js')]); }).then(function () { return load('/assets/vendor/leaflet-maplibre-gl.js'); });
    chain.then(function () {
      map = L.map(host, { worldCopyJump: true, scrollWheelZoom: false, attributionControl: true }).setView([30, 10], 2);
      var credit = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · OpenFreeMap · OpenMapTiles';
      /* r136: marks appear together with the map, not before it */ host.classList.add('csMapWait'); var shownM = false, showM = function () { if (shownM) return; shownM = true; host.classList.remove('csMapWait'); }; setTimeout(showM, 6000);
      try { if (gl && L.maplibreGL) { var gb = L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/liberty', attribution: credit, interactive: false }).addTo(map); try { var gm = gb.getMaplibreMap(); gm.once('idle', showM); gm.once('error', function () { setTimeout(showM, 1500); }); } catch (x) { showM(); } } else throw 0; }
      catch (e) { L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: credit }).once('load', showM).addTo(map); }
      layer = L.layerGroup().addTo(map); paintMap(); paintYou(false);
    }).catch(function () { host.innerHTML = '<p class="fine">The map could not load.</p>'; });
  }
  function paintMap() {
    if (!map || !layer) return; layer.clearLayers(); var pts = [];
    EV.filter(inScope).forEach(function (e) {
      var s = soon(e), col = e.exact ? '#ff9f43' : '#9aa7b6';
      if (s) L.marker([e.lat, e.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'evRing', iconSize: [34, 34], html: '<i></i>' }) }).addTo(layer);
      L.circleMarker([e.lat, e.lon], { radius: s ? 7 : 5, weight: e.exact ? 1.5 : 1, color: '#0b0c0e', fillColor: col, fillOpacity: e.exact ? 0.95 : 0.75, dashArray: e.exact ? null : '2 2' })
        .bindPopup('<b>' + esc(e.name) + '</b><br>' + esc(e.when) + '<br>' + esc(e.place) + (s ? '<br><em class="evSoonTxt">' + esc(label(e)) + '</em>' : '') + (loc ? '<br>' + Math.round(hav(loc.lat, loc.lon, e.lat, e.lon)) + ' km from you' : '') + '<br><a href="' + esc(e.page) + '">Dates, place and rides nearby →</a>')
        .addTo(layer); pts.push([e.lat, e.lon]); });
    if (scope.indexOf('cc:') === 0 && pts.length) { try { map.fitBounds(L.latLngBounds(pts).pad(0.15), { maxZoom: 7 }); } catch (e) {} }
  }
  function paintYou(fit) {
    if (!map || !loc) return; if (youL) map.removeLayer(youL);
    youL = L.layerGroup([L.circle([loc.lat, loc.lon], { radius: NEAR * 1000, color: '#e11b2b', weight: 1.5, fillOpacity: 0.05, interactive: false }),
      L.circleMarker([loc.lat, loc.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#e11b2b', fillOpacity: 1 }).bindTooltip(loc.label === 'My location' ? 'You are here' : 'Your start')]).addTo(map);
    if (fit || scope === 'all') try { map.fitBounds(youL.getLayers()[0].getBounds().pad(0.1)); } catch (e) {}
    paintMap();
  }

  /* ---- our globe: the same outlines and colours as the planner's globe, the events on it ---- */
  var G = { cv: null, ctx: null, W: null, lam: -10, phi: 35, zoom: 1, dirty: true, auto: true, hits: [], raf: 0 };
  function globeDirty() { G.dirty = true; if (G.cv && !G.raf) G.raf = requestAnimationFrame(gloop); }
  var tint = function (cc) { var h = 0; for (var i = 0; i < cc.length; i++) h = (h * 31 + cc.charCodeAt(i)) >>> 0; return 'hsl(' + (88 + h % 52) + ',' + (24 + h % 14) + '%,' + (30 + h % 9) + '%)'; };
  function proj(lon, lat, size) { var R = Math.PI / 180, l = (lon - G.lam) * R, p = lat * R, p0 = G.phi * R, cp = Math.cos(p), rr = size * 0.46 * G.zoom;
    var cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * cp * Math.cos(l); return [size / 2 + rr * cp * Math.sin(l), size / 2 - rr * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * cp * Math.cos(l)), cosc]; }
  function gdraw() {
    var cv = G.cv, ctx = G.ctx, size = cv.width, dpr = size / cv.clientWidth || 1; ctx.clearRect(0, 0, size, size);
    var rr = size * 0.46 * G.zoom; ctx.save(); ctx.beginPath(); ctx.arc(size / 2, size / 2, rr, 0, 7); ctx.fillStyle = '#0e2233'; ctx.fill(); ctx.clip();
    if (G.W) G.W.forEach(function (c) { ctx.fillStyle = tint(c.c); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 0.6 * dpr;
      c.r.forEach(function (ring) { ctx.beginPath(); var on = false, n = 0; for (var i = 0; i < ring.length; i++) { var q = proj(ring[i][0], ring[i][1], size); if (q[2] < 0) { on = false; continue; } if (!on) { ctx.moveTo(q[0], q[1]); on = true; } else ctx.lineTo(q[0], q[1]); n++; } if (n > 2) { ctx.fill(); ctx.stroke(); } }); });
    G.hits = []; var t = (Date.now() % 1600) / 1600, anySoon = false;
    EV.filter(inScope).forEach(function (e) { var q = proj(e.lon, e.lat, size); if (q[2] < 0.08) return; var s = soon(e);
      if (s) { anySoon = true; ctx.beginPath(); ctx.arc(q[0], q[1], (6 + 10 * t) * dpr, 0, 7); ctx.strokeStyle = 'rgba(255,159,67,' + (1 - t).toFixed(2) + ')'; ctx.lineWidth = 2 * dpr; ctx.stroke(); }
      ctx.beginPath(); var r = (s ? 4.5 : 3) * dpr; ctx.moveTo(q[0], q[1] - r); ctx.lineTo(q[0] + r, q[1]); ctx.lineTo(q[0], q[1] + r); ctx.lineTo(q[0] - r, q[1]); ctx.closePath();
      ctx.fillStyle = e.exact ? '#ff9f43' : '#c4ccd6'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1; ctx.stroke(); G.hits.push([q[0] / dpr, q[1] / dpr, e]); });
    if (loc) { var y = proj(loc.lon, loc.lat, size); if (y[2] > 0) { ctx.beginPath(); ctx.arc(y[0], y[1], 5 * dpr, 0, 7); ctx.fillStyle = '#e11b2b'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * dpr; ctx.stroke(); } }
    ctx.restore(); G.anim = anySoon;
  }
  function gloop() { G.raf = 0; var still = false; try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (G.auto && !still) { G.lam -= 0.08; G.dirty = true; } if (G.dirty || G.anim) { gdraw(); G.dirty = false; }
    if (G.cv && !G.cv.hidden && (G.auto || G.anim)) G.raf = requestAnimationFrame(gloop); }
  function startGlobe() {
    var cv = document.getElementById('evGlobe'); if (!cv || G.cv) return; G.cv = cv; G.ctx = cv.getContext('2d');
    var size = function () { var w = Math.min(cv.parentNode.clientWidth, 620), d = Math.min(2, window.devicePixelRatio || 1); cv.style.width = cv.style.height = w + 'px'; cv.width = cv.height = Math.round(w * d); globeDirty(); };
    size(); window.addEventListener('resize', size);
    if (loc) { G.lam = loc.lon; G.phi = Math.max(-60, Math.min(60, loc.lat)); G.auto = false; }
    fetch('/assets/vendor/globe-countries.json').then(function (r) { return r.json(); }).then(function (j) { G.W = j.countries; globeDirty(); }).catch(function () {});
    var drag = null; cv.addEventListener('pointerdown', function (e) { drag = [e.clientX, e.clientY, G.lam, G.phi, false]; G.auto = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) { if (!drag) return; var k = 180 / (cv.clientWidth * G.zoom); if (Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]) > 4) drag[4] = true;
      G.lam = drag[2] - (e.clientX - drag[0]) * k; G.phi = Math.max(-80, Math.min(80, drag[3] + (e.clientY - drag[1]) * k)); globeDirty(); });
    cv.addEventListener('pointerup', function (e) { var moved = drag && drag[4]; drag = null; if (moved) return; var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = null, bd = 14;
      G.hits.forEach(function (h) { var d = Math.hypot(h[0] - x, h[1] - y); if (d < bd) { bd = d; best = h[2]; } });
      var pop = document.getElementById('evGlobePop'); if (!pop) return; if (!best) { pop.hidden = true; return; }
      pop.hidden = false; pop.innerHTML = '<b>' + esc(best.name) + '</b><span>' + esc(best.when) + ' · ' + esc(best.place) + (soon(best) ? ' · <em>' + esc(label(best)) + '</em>' : '') + '</span><a href="' + esc(best.page) + '">Dates, place and rides nearby →</a>'; });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); G.zoom = Math.max(0.8, Math.min(6, G.zoom * (e.deltaY < 0 ? 1.15 : 0.87))); globeDirty(); }, { passive: false });
  }
  function tabs() {
    var bs = document.querySelectorAll('.evTabs [data-v]'); for (var i = 0; i < bs.length; i++) bs[i].addEventListener('click', function () {
      var v = this.getAttribute('data-v'); for (var j = 0; j < bs.length; j++) bs[j].setAttribute('aria-selected', String(bs[j] === this));
      document.getElementById('evMap').hidden = v !== 'map'; document.getElementById('evGlobe').hidden = v !== 'globe'; var pop = document.getElementById('evGlobePop'); if (pop) pop.hidden = true;
      if (v === 'globe') { startGlobe(); globeDirty(); } else if (map) setTimeout(function () { map.invalidateSize(); }, 50); });
    var nb = document.getElementById('evNearBtn'); if (nb) nb.addEventListener('click', function () { if (loc && !this.dataset.asked) { this.dataset.asked = 1; paintRows(); paintYou(true); return; } askLoc(); });
  }
  /* ---- one event's page: how far, and whether it is soon ---- */
  function paintEvent() {
    var id = scope.slice(6), e = EV.filter(function (x) { return x.id === id; })[0], el = document.getElementById('evNearMe'); if (!e || !el) return;
    var parts = []; if (soon(e)) parts.push('<span class="evPill hot">' + esc(label(e)) + '</span>');
    if (loc) { var km = Math.round(hav(loc.lat, loc.lon, e.lat, e.lon)); parts.push('<span class="evPill' + (km <= NEAR ? ' near' : '') + '">' + km.toLocaleString('en-GB') + ' km from ' + (loc.label === 'My location' ? 'you' : 'your start') + '</span>'); }
    el.innerHTML = parts.join('');
  }
  fetch('/data/events/upcoming.json').then(function (r) { return r.json(); }).then(function (j) {
    EV = (j.events || []).filter(function (e) { return isFinite(e.lat) && isFinite(e.lon); });
    if (scope.indexOf('event:') === 0) { paintEvent(); return; }
    paintRows(); tabs(); startMap();
  }).catch(function () {});
})();

/* r134 find bar */!function(){try{if(document.getElementById("csFindJs"))return;var s=document.createElement("script");s.id="csFindJs";s.src="/assets/find.js";s.defer=!0;document.head.appendChild(s)}catch(e){}}();
