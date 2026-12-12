/*! (c) 2026 CurveScout. All rights reserved. https://curvescout.com/legal.html#use
 * r141 (owner 12 Dec 2026, category audit tasks CS-04 and CS-07, "work down all open items"):
 *  - every ride page says how its figures were obtained and when the route was last checked (from the ride record);
 *  - "Rider services along the way": fuel, motorcycle shops and repairs, tyre shops, motorcycle parking and charging
 *    points within 2 km of each stop, from OpenStreetMap (ODbL), asked once when the reader reaches the section and
 *    kept a week in this browser. Nothing invented: a stop with nothing mapped says so. */
(function boot() {
  'use strict';
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); return; }
  var m = /^\/rides\/([a-z0-9][a-z0-9-]*)\.html$/.exec(location.pathname); if (!m || window.__csRX) return; window.__csRX = 1; /*r145*/ var STATIC = document.querySelector('#csRideX[data-static]');
  var ID = m[1];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bucket(id) { var h = 0x811c9dc5; for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } var b = h % 2048; return ('0' + (b >> 5).toString(16)).slice(-2) + '/' + ('0' + (b & 31).toString(16)).slice(-2); }
  function dist(a, b, c, d) { var R = Math.PI / 180, x = Math.pow(Math.sin((c - a) * R / 2), 2) + Math.cos(a * R) * Math.cos(c * R) * Math.pow(Math.sin((d - b) * R / 2), 2); return 12742 * Math.asin(Math.sqrt(x)); }
  function getRide() { return fetch('/data/ride/' + bucket(ID) + '.json.gz').then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function (b) {
      var a = new Uint8Array(b); if (a[0] === 0x1f && a[1] === 0x8b) { if (typeof DecompressionStream === 'undefined') throw new Error('gzip'); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json(); }
      return JSON.parse(new TextDecoder().decode(a)); }).then(function (j) { var r = (j.rides || {})[ID]; if (!r) throw new Error('none'); return r; }); }
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function day(s) { var d = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return d ? (+d[3]) + ' ' + MON[+d[2] - 1] + ' ' + d[1] : ''; }
  var CSS = '#csRideX{margin:18px 0}.rxProv{display:flex;flex-wrap:wrap;gap:6px 10px;margin:8px 0 4px;padding:0;list-style:none}.rxProv li{font-size:13px;padding:5px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.16);color:#c9cdd3}.rxProv li b{color:#fff;font-weight:600}' +
    '#csRideSvc .rxGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;list-style:none;margin:12px 0;padding:0}.rxStop{padding:12px 14px;border-radius:12px;border:1px solid #2f343c;background:#16191e;min-width:0}.rxStop h3{margin:0 0 6px;font-size:16px;overflow-wrap:anywhere}' +
    '.rxStop ul{list-style:none;margin:0;padding:0}.rxStop li{font-size:14px;padding:3px 0;overflow-wrap:anywhere}.rxStop li span{color:#aab3bd;font-size:13px}.rxStop a{color:inherit}.rxNote{font-size:13px;color:#aab3bd}';
  var anchor = document.querySelector('.cs-prime-panel') || document.querySelector('main section'); if (!anchor) return;
  var box = STATIC; if (!box) { box = document.createElement('section'); box.id = 'csRideX'; box.className = 'cs-copy'; box.innerHTML = '<style>' + CSS + '</style>'; anchor.parentNode.insertBefore(box, anchor.nextSibling); } else { var st0 = document.createElement('style'); st0.textContent = CSS.replace(/#csRideX\{[^}]*\}/, ''); document.head.appendChild(st0); }
  var svc = document.createElement('section'); svc.id = 'csRideSvc'; svc.className = 'cs-copy'; svc.innerHTML = '<h2>Rider services along the way</h2><p class="rxNote">Looking up fuel, workshops and parking near the stops…</p>';
  var near = document.getElementById('nearby-rides'); if (near) near.parentNode.insertBefore(svc, near); else box.parentNode.insertBefore(svc, box.nextSibling);
  getRide().then(function (r) {
    var f = [];
    if (r.kmBasis) f.push('<li>Distance: <b>' + esc(r.kmBasis) + '</b></li>');
    if (r.geometryCheckedAt) f.push('<li>Route checked: <b>' + esc(day(r.geometryCheckedAt)) + '</b></li>');
    var rev = r.contentIntegrity && r.contentIntegrity.reviewedOn; if (rev) f.push('<li>Roadbook reviewed: <b>' + esc(day(rev)) + '</b></li>');
    if (r.altitudeSource) f.push('<li>Heights: <b>' + (/estimate/.test(r.altitudeSource) ? 'estimated from terrain data' : 'measured') + '</b></li>');
    if (r.score) f.push('<li>Curve Score: <b>' + esc(r.score) + ' / 100</b> <a href="/curve-score.html">how</a></li>');
    if (f.length && !STATIC) box.innerHTML = '<style>' + CSS + '</style><h2>How we know</h2><ul class="rxProv">' + f.join('') + '</ul>' + (r.provenance ? '<p class="rxNote">' + esc(r.provenance) + '</p>' : '');
    /* r142: the ride as a schema.org TouristTrip for search engines and AI assistants (they read structured data that a
       page adds): its stops in order with coordinates, distance and riding time, who it is for. Facts from the record only. */
    try { if (!document.getElementById('csTripLd')) { var wps = (r.waypoints || []).filter(function (w) { return isFinite(w.lat) && w.name; }).slice(0, 20);
      var ld = { '@context': 'https://schema.org', '@type': 'TouristTrip', '@id': location.origin + location.pathname + '#trip', name: r.title, description: r.slogan || r.story || undefined, url: location.origin + location.pathname,
        touristType: 'Motorcyclists', provider: { '@type': 'Organization', name: 'CurveScout', url: location.origin + '/' },
        itinerary: { '@type': 'ItemList', numberOfItems: wps.length, itemListElement: wps.map(function (w, i) { return { '@type': 'ListItem', position: i + 1, item: { '@type': 'Place', name: w.name, geo: { '@type': 'GeoCoordinates', latitude: +(+w.lat).toFixed(5), longitude: +(+w.lon).toFixed(5) } } }; }) } };
      if (r.km) ld.additionalProperty = [{ '@type': 'PropertyValue', name: 'distance', value: Math.round(+r.km), unitText: 'km' }].concat(r.minutes ? [{ '@type': 'PropertyValue', name: 'riding time', value: Math.round(+r.minutes), unitText: 'min' }] : []).concat(r.score ? [{ '@type': 'PropertyValue', name: 'Curve Score', value: +r.score, maxValue: 100 }] : []);
      var sc = document.createElement('script'); sc.type = 'application/ld+json'; sc.id = 'csTripLd'; sc.textContent = JSON.stringify(ld); document.head.appendChild(sc); } } catch (e) {}
    var stops = (r.waypoints || []).filter(function (w) { return isFinite(w.lat) && isFinite(w.lon); }).slice(0, 12); if (!stops.length) { svc.remove(); return; }
    var go = function () { services(stops); };
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); go(); } }, { rootMargin: '600px' }); io.observe(svc); } else go();
  }).catch(function () { if (!STATIC) box.remove(); svc.remove(); });
  function ask(urls, q) { var u = urls.shift(); if (!u) return Promise.reject(new Error('no answer'));
    return fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { return j.elements || []; }).catch(function () { return ask(urls, q); }); }
  var KIND = [['fuel', '⛽', 'Fuel'], ['moto', '🔧', 'Motorcycle shop or workshop'], ['tyres', '🛞', 'Tyres'], ['park', '🅿', 'Motorcycle parking'], ['ev', '🔌', 'Charging']];
  function kindOf(t) { return t.amenity === 'fuel' ? 'fuel' : t.shop === 'motorcycle' || t.shop === 'motorcycle_repair' || t.craft === 'motorcycle_repair' || t['service:vehicle:motorcycle'] === 'yes' ? 'moto' : t.shop === 'tyres' ? 'tyres' : t.amenity === 'motorcycle_parking' ? 'park' : t.amenity === 'charging_station' ? 'ev' : ''; }
  function services(stops) {
    var key = 'csSvc:' + ID, c = null; try { c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.at > 7 * 864e5) c = null; } catch (e) {}
    var A = stops.map(function (w) { return (+w.lat).toFixed(5) + ',' + (+w.lon).toFixed(5); }).join(',');
    var q = '[out:json][timeout:25];(nwr(around:2000,' + A + ')[amenity=fuel];nwr(around:3000,' + A + ')[shop~"^(motorcycle|motorcycle_repair|tyres)$"];nwr(around:3000,' + A + ')[craft=motorcycle_repair];nwr(around:1500,' + A + ')[amenity=motorcycle_parking];nwr(around:2000,' + A + ')[amenity=charging_station]["motorcycle"~"yes|designated"];);out center tags 300;';
    (c ? Promise.resolve(c.els) : ask(['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'], q).then(function (els) { try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), els: els })); } catch (e) {} return els; }))
      .then(function (els) {
        var items = els.map(function (e) { var t = e.tags || {}, la = e.lat != null ? e.lat : e.center && e.center.lat, lo = e.lon != null ? e.lon : e.center && e.center.lon; return { k: kindOf(t), n: t.name || t.brand || '', lat: la, lon: lo, w: t.website || t['contact:website'] || '', ph: t.phone || t['contact:phone'] || '', oh: t.opening_hours || '', id: e.type + '/' + e.id }; }).filter(function (x) { return x.k && isFinite(x.lat); });
        var used = {}, html = stops.map(function (s, i) {
          var mine = items.filter(function (x) { return !used[x.id] && dist(s.lat, s.lon, x.lat, x.lon) <= (x.k === 'moto' || x.k === 'tyres' ? 3.1 : 2.1); }).map(function (x) { x.d = dist(s.lat, s.lon, x.lat, x.lon); return x; });
          var rows = []; KIND.forEach(function (K) { var best = mine.filter(function (x) { return x.k === K[0]; }).sort(function (a, b) { return a.d - b.d; })[0]; if (!best) return; used[best.id] = 1;
            var links = []; if (/^https?:\/\//.test(best.w)) links.push('<a href="' + esc(best.w) + '" target="_blank" rel="noopener nofollow">web</a>'); var tel = String(best.ph).split(/[;,]/)[0].trim(); if (tel) links.push('<a href="tel:' + esc(tel.replace(/[^\d+]/g, '')) + '">' + esc(tel) + '</a>');
            links.push('<a href="https://www.openstreetmap.org/' + esc(best.id) + '" target="_blank" rel="noopener">map</a>');
            rows.push('<li>' + K[1] + ' <b>' + esc(best.n || K[2]) + '</b> <span>' + (best.n ? K[2].toLowerCase() + ' · ' : '') + (best.d < 1 ? Math.round(best.d * 1000) + ' m' : best.d.toFixed(1) + ' km') + (best.oh ? ' · ' + esc(best.oh.slice(0, 40)) : '') + ' · ' + links.join(' · ') + '</span></li>'); });
          return '<li class="rxStop"><h3>' + (i + 1) + '. ' + esc(s.name || 'Stop') + '</h3>' + (rows.length ? '<ul>' + rows.join('') + '</ul>' : '<p class="rxNote">No fuel, workshop or parking is mapped within 2 km of this stop.</p>') + '</li>'; }).join('');
        svc.innerHTML = '<h2>Rider services along the way</h2><ul class="rxGrid">' + html + '</ul><p class="rxNote">Fuel, motorcycle shops and workshops, tyres, motorcycle parking and charging points nearest each stop, from OpenStreetMap (© OpenStreetMap contributors, ODbL), read live for this page. Opening hours as the place published them.</p>';
      }).catch(function () { svc.innerHTML = '<h2>Rider services along the way</h2><p class="rxNote">The map service did not answer just now. Reload the page in a minute to see fuel, workshops and parking near the stops.</p>'; });
  }
})();
/* r143 (audit task CS-03): "Rules on this ride" - for every country the ride crosses, the rules that change how you ride
   there (vignette, filtering, noise, camera warnings), each linked to the sourced, dated entry on /rules/. */
(function rules() {
  'use strict';
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', rules); return; }
  var m = /^\/rides\/([a-z0-9][a-z0-9-]*)\.html$/.exec(location.pathname); if (!m || document.getElementById('csRideRules')) return;
  var ID = m[1];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bucket(id) { var h = 0x811c9dc5; for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } var b = h % 2048; return ('0' + (b >> 5).toString(16)).slice(-2) + '/' + ('0' + (b & 31).toString(16)).slice(-2); }
  function gz(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function (b) { var a = new Uint8Array(b);
      if (a[0] === 0x1f && a[1] === 0x8b) return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json(); return JSON.parse(new TextDecoder().decode(a)); }); }
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function day(s) { var d = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return d ? (+d[3]) + ' ' + MON[+d[2] - 1] + ' ' + d[1] : ''; }
  var once = false;
  function go() {
    if (once) return; once = true;
    Promise.all([gz('/data/ride/' + bucket(ID) + '.json.gz'), fetch('/data/rules/riders.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })]).then(function (x) {
      var ride = (x[0].rides || {})[ID]; var seq = ride && ride.countrySeq || []; if (!seq.length) return;
      var by = {}; (x[1].countries || []).forEach(function (c) { by[c.cc] = c; });
      var seen = {}, cs = seq.map(function (c) { return String(c).toLowerCase(); }).filter(function (c) { if (seen[c]) return false; seen[c] = 1; return true; });
      var known = cs.filter(function (c) { return by[c]; }); if (!known.length) return;
      var flag = function (cc) { return cc.replace(/./g, function (ch) { return String.fromCodePoint(0x1F1E6 + ch.charCodeAt(0) - 97); }); };
      var html = '<style>#csRideRules .rrC{padding:12px 14px;border-radius:12px;border:1px solid #2f3440;margin:10px 0}#csRideRules h3{margin:0 0 6px;font-size:16px}#csRideRules ul{margin:0;padding-left:18px}#csRideRules li{margin:3px 0;line-height:1.45;overflow-wrap:anywhere}#csRideRules .rrN{font-size:13px;color:#aab3bd}#csRideRules a{color:inherit}</style>' +
        '<h2>Rules on this ride</h2>' + known.map(function (cc) { var c = by[cc];
          return '<div class="rrC"><h3>' + flag(cc) + ' ' + esc(c.name) + '</h3><ul>' + c.rules.map(function (r) { return '<li><b>' + esc(r.title) + '.</b> ' + esc(r.text) + '</li>'; }).join('') + '</ul><p class="rrN"><a href="/rules/#' + cc + '">Sources and dates for ' + esc(c.name) + '</a></p></div>'; }).join('') +
        (known.length < cs.length ? '<p class="rrN">This ride also crosses countries we have not checked yet - see <a href="/rules/">the rules register</a>.</p>' : '') +
        '<p class="rrN">Checked ' + esc(day(x[1].checked)) + '. A planning aid, not legal advice: signs, police and the law decide.</p>';
      box.innerHTML = html; box.hidden = false;
    }).catch(function () {});
  }
  var box = document.createElement('section'); box.id = 'csRideRules'; box.className = 'cs-copy'; box.hidden = true;
  var near = document.getElementById('csRideSvc') || document.getElementById('nearby-rides');
  if (near) near.parentNode.insertBefore(box, near); else { var a = document.querySelector('main'); if (!a) return; a.appendChild(box); }
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (e) { if (e.some(function (v) { return v.isIntersecting; })) { io.disconnect(); go(); } }, { rootMargin: '600px' }); io.observe(box); box.hidden = false; box.style.minHeight = '1px'; }
  else go();
})();
