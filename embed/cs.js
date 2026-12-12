/*! CurveScout cards for other websites - free, no account, no cookies, no tracking. (c) 2026 CurveScout, https://curvescout.com/partners/
 * <div class="curvescout-embed" data-type="ride" data-ride="stelvio-umbrail-bormio-loop"><a href="https://curvescout.com/rides/stelvio-umbrail-bormio-loop.html">Stelvio ride by CurveScout</a></div>
 * <script src="https://curvescout.com/embed/cs.js" async></script>
 * types: ride (data-ride; without it: the ride of the day), rides-near, pass (data-pass), passes-near, event (data-event),
 *        events-near, events-country (data-cc), around (rides, passes and events around one place - for hotels and tourism)
 * data-lat / data-lon / data-km / data-limit, data-size = compact | standard | expanded, data-theme = light | dark | auto,
 * data-accent = #rrggbb, data-title = your own heading. The link inside the div stays: the card is drawn above it.
 * r140 (owner 10 Dec 2026: "the widgets should look great when integrated on the client side and there should already be some
 * imported information, a ride score, a pic and weather"): every card arrives filled - photograph, Curve Score, today's
 * riding weather and the pass state - and holds its size while it loads. Pictures: Wikimedia Commons, judged by the same
 * filter the CurveScout app uses (cs-pics.js), credited on the picture. Weather: MET Norway (CC BY 4.0), at the place. */
(function () {
  'use strict';
  var B = 'https://curvescout.com', C = {};
  try { var me = document.currentScript && document.currentScript.src; if (me) B = new URL(me).origin; } catch (e) {}
  function get(u) { if (!C[u]) C[u] = fetch(u.indexOf('http') === 0 ? u : B + u, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); return C[u]; }
  function getZ(u) { if (!C[u]) C[u] = fetch(B + u, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function (b) {
      var a = new Uint8Array(b); if (a[0] === 0x1f && a[1] === 0x8b) { if (typeof DecompressionStream === 'undefined') throw new Error('gzip'); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json(); }
      return JSON.parse(new TextDecoder().decode(a)); }); return C[u]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dist(a, b, c, d) { var R = Math.PI / 180, x = Math.pow(Math.sin((c - a) * R / 2), 2) + Math.cos(a * R) * Math.cos(c * R) * Math.pow(Math.sin((d - b) * R / 2), 2); return 12742 * Math.asin(Math.sqrt(x)); }
  function num(v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; }
  function hm(min) { min = Math.round(min || 0); return min >= 60 ? Math.floor(min / 60) + ' h ' + ('0' + (min % 60)).slice(-2) : min + ' min'; }
  function rideUrl(id, page) { return page ? B + '/rides/' + id + '.html' : B + '/#/ride/' + encodeURIComponent(id); }
  function bucket(id) { var h = 0x811c9dc5; for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } var b = h % 2048; return ('0' + (b >> 5).toString(16)).slice(-2) + '/' + ('0' + (b & 31).toString(16)).slice(-2); }
  function day() { var d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate(); }
  function store(k, v) { try { if (v === undefined) { var s = sessionStorage.getItem('csCard:' + k); return s ? JSON.parse(s) : null; } sessionStorage.setItem('csCard:' + k, JSON.stringify(v)); } catch (e) { return null; } }

  /* ---- PICTURES: Commons, by name first, then by place; the app's own filter decides ---- */
  var picFilter = null;
  function filterReady() { if (window.CSPicFilter) return Promise.resolve(window.CSPicFilter); if (picFilter) return picFilter;
    picFilter = new Promise(function (ok) { var s = document.createElement('script'); s.src = B + '/embed/cs-pics.js'; s.async = true; s.onload = function () { ok(window.CSPicFilter || null); }; s.onerror = function () { ok(null); }; document.head.appendChild(s); }); return picFilter; }
  var NO_VEHICLE = /\b(automobiles?|cars?|ferrari|porsche|lamborghini|bugatti|maserati|truck|lorry|bus(es)?|tram|train|locomotive|aircraft|airplane|aeroplane|helicopter|logo|map|diagram|poster|stamp|coat of arms|flag|wappen)\b/i;
  function commons(q) { return get('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*' + q + '&prop=imageinfo%7Ccategories%7Ccoordinates&cllimit=30&colimit=1&iiprop=url%7Csize%7Cextmetadata&iiurlwidth=800')
    .then(function (js) { var pages = (js.query && js.query.pages) || {}, out = [];
      for (var k in pages) { var pg = pages[k], ii = pg.imageinfo && pg.imageinfo[0]; if (!ii || !ii.thumburl) continue; var em = ii.extmetadata || {}, st = function (v) { return String(v || '').replace(/<[^>]*>/g, '').trim(); };
        var co = pg.coordinates && pg.coordinates[0];
        out.push({ url: ii.thumburl, page: ii.descriptionurl, wide: (ii.thumbwidth || 0) >= (ii.thumbheight || 0) * 1.2, w: ii.thumbwidth, h: ii.thumbheight, title: st(em.ObjectName && em.ObjectName.value) || pg.title.replace(/^File:|\.\w+$/g, ''),
          cats: (pg.categories || []).map(function (c) { return (c.title || '').replace(/^Category:/, ''); }).join(' \u00b7 '), by: st(em.Artist && em.Artist.value).slice(0, 60), lic: st(em.LicenseShortName && em.LicenseShortName.value) || 'see file page', co: co ? [+co.lat, +co.lon] : null }); }
      return out; }).catch(function () { return []; }); }
  function photoFor(name, lat, lon) {
    var key = 'pic:' + (name || '') + '@' + (+lat).toFixed(2) + ',' + (+lon).toFixed(2), was = store(key); if (was !== null) return Promise.resolve(was || null);
    var q = String(name || '').replace(/\s*\(.*?\)\s*$/, '').replace(/\s+(summit|start|finish|gate|stop|checkpoint|warm-up|entry|return|passlet)$/i, '').trim();
    var words = q.toLowerCase().split(/[^\p{L}\d]+/u).filter(function (w) { return w.length >= 4; });
    return Promise.all([filterReady(), q.length >= 4 ? commons('&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=' + encodeURIComponent(q)) : Promise.resolve([]),
      isFinite(lat) ? commons('&generator=geosearch&ggsnamespace=6&ggsradius=6000&ggslimit=20&ggscoord=' + lat + '%7C' + lon) : Promise.resolve([])]).then(function (r) {
      var F = r[0]; if (!F) return null;
      var byName = r[1].filter(function (p) { if (p.co) return dist(p.co[0], p.co[1], lat, lon) <= 30; var hay = (p.title + ' ' + p.cats).toLowerCase(); return words.length && words.every(function (w) { return hay.indexOf(w) >= 0; }); }).map(function (p) { p.byName = true; return p; });
      var all = byName.concat(r[2]).filter(function (p) { return p.wide && !NO_VEHICLE.test(p.title + ' ' + p.cats); });
      var best = F.scenicPick(all, 1)[0] || null, v = best ? { url: best.url, page: best.page, by: best.by, lic: best.lic } : 0; store(key, v); return v || null; }); }

  /* ---- WEATHER: MET Norway at the place, the next hours, in words a rider uses ---- */
  function weather(lat, lon) {
    var key = 'wx:' + (+lat).toFixed(2) + ',' + (+lon).toFixed(2) + ':' + new Date().getHours(), was = store(key); if (was) return Promise.resolve(was);
    return get('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + (+lat).toFixed(3) + '&lon=' + (+lon).toFixed(3)).then(function (j) {
      var ts = ((j.properties || {}).timeseries || []).filter(function (t) { return Date.parse(t.time) > Date.now() - 36e5; }).slice(0, 8); if (!ts.length) return null;
      var now = ts[0].data, d = now.instant.details, t = Math.round(d.air_temperature), w = Math.round(d.wind_speed * 3.6), sym = ((now.next_1_hours || now.next_6_hours || {}).summary || {}).symbol_code || '';
      var rain = ts.slice(0, 6).reduce(function (a, x) { return a + (((x.data.next_1_hours || {}).details || {}).precipitation_amount || 0); }, 0);
      var verdict = rain >= 1.5 ? 'Rain in the next hours' : t <= 3 ? 'Cold - ice possible on high roads' : w >= 45 ? 'Strong wind' : /fog/.test(sym) ? 'Fog' : t >= 12 && rain < .3 ? 'Good riding weather' : 'Dry, wrap up';
      var v = { t: t, w: w, rain: Math.round(rain * 10) / 10, sym: /rain|sleet|snow/.test(sym) ? (/snow/.test(sym) ? 'snow' : 'rain') : /cloud|fog/.test(sym) ? 'cloud' : /partly/.test(sym) ? 'part' : sym ? 'sun' : 'cloud', verdict: verdict };
      store(key, v); return v; }).catch(function () { return null; }); }
  var ICON = { sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="#f5b301"/><g stroke="#f5b301" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g></svg>',
    part: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="9" r="3.6" fill="#f5b301"/><path d="M8 19h10a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.6A2.8 2.8 0 0 0 8 19z" fill="#9aa7b6"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 19h11a4 4 0 0 0 0-8 6 6 0 0 0-11.5 2A3 3 0 0 0 7 19z" fill="#9aa7b6"/></svg>',
    rain: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 15h11a4 4 0 0 0 0-8 6 6 0 0 0-11.5 2A3 3 0 0 0 7 15z" fill="#8392a3"/><g stroke="#2d8cff" stroke-width="2" stroke-linecap="round"><path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/></g></svg>',
    snow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 15h11a4 4 0 0 0 0-8 6 6 0 0 0-11.5 2A3 3 0 0 0 7 15z" fill="#8392a3"/><g fill="#9cd2ff"><circle cx="9" cy="19" r="1.3"/><circle cx="13" cy="20" r="1.3"/><circle cx="17" cy="19" r="1.3"/></g></svg>' };
  function wxLine(v, where) { if (!v) return ''; return '<div class="wx"><i>' + ICON[v.sym] + '</i><span><b>' + v.t + '\u00b0</b> ' + esc(v.verdict) + (where ? ' <em>' + esc(where) + '</em>' : '') + '</span><small>wind ' + v.w + ' km/h \u00b7 next 6 h ' + v.rain + ' mm</small></div>'; }

  /* ---- THE CARD FRAME: sized before anything arrives, no jump on the partner's page ---- */
  var CSS = ':host{all:initial;display:block;max-width:100%;contain:content;--a:#e11b2b;--bg:#fff;--fg:#14171c;--mut:#5b6470;--line:#e3e6eb;--soft:#f4f5f7;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;color:var(--fg)}' +
    '.w{background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:16px;overflow:hidden;max-width:560px;box-shadow:0 1px 2px rgba(16,24,40,.05),0 8px 24px -12px rgba(16,24,40,.18)}' +
    '.w.dark{--bg:#14171c;--fg:#f1f2f4;--mut:#a7afba;--line:#2a2f37;--soft:#1c2027}.w.x{max-width:760px}' +
    '.top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 16px;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);border-bottom:1px solid var(--line)}' +
    '.brand{display:inline-flex;align-items:center;gap:6px;color:var(--fg);text-decoration:none;letter-spacing:.08em}.brand b{color:var(--a)}' +
    '.hero{position:relative;aspect-ratio:16/9;background:linear-gradient(160deg,#1d2733,#0f1318);overflow:hidden}.hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .4s}.hero img.on{opacity:1}' +
    '.hero svg.sk{position:absolute;inset:0;width:100%;height:100%}.hero .score,.hero .state,.hero .shade{z-index:1}.shade{position:absolute;inset:auto 0 0 0;padding:44px 16px 14px;background:linear-gradient(transparent,rgba(0,0,0,.78));color:#fff}' +
    '.shade h3{margin:0;font-size:21px;line-height:1.15;font-weight:800;letter-spacing:-.01em;text-shadow:0 1px 3px rgba(0,0,0,.4)}.shade p{margin:4px 0 0;font-size:13px;opacity:.88}' +
    '.score{position:absolute;top:12px;left:12px;display:flex;align-items:center;gap:8px;padding:6px 11px 6px 6px;border-radius:999px;background:rgba(10,12,15,.72);color:#fff;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;backdrop-filter:blur(6px)}' +
    '.score b{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--a);font-size:15px;letter-spacing:0}.state{position:absolute;top:12px;right:12px;padding:6px 11px;border-radius:999px;font-size:12px;font-weight:700;background:rgba(10,12,15,.72);color:#fff}' +
    '.state.c{background:#b3261e}.state.o{background:#1e7a45}.state.a{background:#a35c00}.credit{display:block;margin:0 0 10px;font-size:11px;color:var(--mut);text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.credit[hidden]{display:none}' +
    '.body{padding:14px 16px 16px}.chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px;padding:0;list-style:none}.chips li{padding:5px 10px;border-radius:999px;background:var(--soft);font-size:13px;font-weight:600}' +
    '.wx{display:grid;grid-template-columns:34px 1fr;column-gap:10px;align-items:center;padding:10px 12px;border-radius:12px;background:var(--soft);margin:0 0 12px}.wx i{grid-row:span 2;width:34px;height:34px}.wx svg{width:34px;height:34px}.wx span{font-size:14px}.wx span em{font-style:normal;color:var(--mut)}.wx small{color:var(--mut);font-size:12px}' +
    '.go{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border-radius:12px;background:var(--a);color:#fff;font-weight:700;text-decoration:none;font-size:15px}.go:hover{filter:brightness(1.08)}' +
    '.stops{margin:0 0 12px;padding:0;list-style:none;counter-reset:s}.stops li{counter-increment:s;display:flex;gap:10px;align-items:baseline;padding:4px 0;font-size:14px}.stops li:before{content:counter(s);flex:0 0 22px;height:22px;border-radius:50%;background:var(--a);color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center}' +
    '.l{list-style:none;margin:0;padding:0}.l li+li{border-top:1px solid var(--line)}.l a{display:grid;grid-template-columns:92px 1fr auto;gap:12px;align-items:center;padding:10px 16px;text-decoration:none;color:inherit}.l a:hover{background:var(--soft)}' +
    '.th{position:relative;width:92px;height:62px;border-radius:9px;overflow:hidden;background:linear-gradient(160deg,#1d2733,#0f1318)}.th img{width:100%;height:100%;object-fit:cover;display:block}.th svg{width:100%;height:100%}' +
    '.t{min-width:0}.t b{display:block;font-size:15px;line-height:1.25;overflow-wrap:anywhere}.t span{display:block;font-size:13px;color:var(--mut);margin-top:2px}.n{display:grid;place-items:center;min-width:38px;height:38px;border-radius:50%;background:var(--a);color:#fff;font-weight:800;font-size:14px}' +
    '.tag{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;margin-top:4px}.tag.c{background:#fde8e6;color:#9b1c14}.tag.o{background:#e3f4ea;color:#17613a}.tag.a{background:#fff1de;color:#8a4a00}.dark .tag.c{background:#4a1a17;color:#ffd0cb}.dark .tag.o{background:#163a26;color:#c7f0d6}.dark .tag.a{background:#46300f;color:#ffe0b0}' +
    '.tabs{display:flex;gap:4px;padding:8px 12px 0;border-bottom:1px solid var(--line)}.tabs button{all:unset;cursor:pointer;padding:9px 12px;font-size:14px;font-weight:700;color:var(--mut);border-bottom:3px solid transparent}.tabs button[aria-selected=true]{color:var(--fg);border-color:var(--a)}' +
    '.f{display:flex;justify-content:space-between;gap:10px;padding:9px 16px;font-size:12px;color:var(--mut);border-top:1px solid var(--line)}.f a{color:inherit;white-space:nowrap}.e{padding:16px;color:var(--mut)}.sk1{height:220px;background:linear-gradient(90deg,var(--soft),var(--line),var(--soft));background-size:200% 100%;animation:p 1.4s ease infinite}@keyframes p{to{background-position:-200% 0}}' +
    '.cmp .hero{aspect-ratio:auto;height:0;display:none}.cmp .row{display:grid;grid-template-columns:112px 1fr;gap:12px;padding:12px 14px;align-items:center}.cmp .row .th{width:112px;height:76px}.cmp .body{padding:0 14px 14px}' +
    '.w{container-type:inline-size}@container (max-width:430px){.l a{grid-template-columns:68px 1fr auto;gap:10px;padding:10px 12px}.l .th{width:68px;height:50px}.cmp .row{grid-template-columns:84px 1fr auto!important}.cmp .row .th{width:84px;height:60px}.shade h3{font-size:19px}}' +
    '.mms{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:0 0 12px}.mm{margin:0;padding:8px 8px 6px;border-radius:12px;background:var(--soft);min-width:0}.mm svg{display:block;width:100%;height:auto;font-family:inherit}.mm figcaption{font-size:11px;color:var(--mut);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '@media (prefers-reduced-motion:reduce){.sk1{animation:none}.hero img{transition:none}}';
  function shell(el, opts) {
    var th = (el.getAttribute('data-theme') || 'light').toLowerCase(), dark = th === 'dark' || (th === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    var size = (el.getAttribute('data-size') || 'standard').toLowerCase(), acc = el.getAttribute('data-accent');
    var host = document.createElement('div'); host.setAttribute('data-curvescout-card', '');
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.innerHTML = '<style>' + CSS + (acc && /^#[0-9a-f]{3,8}$/i.test(acc) ? ':host{--a:' + acc + '}' : '') + '</style><div class="w' + (dark ? ' dark' : '') + (size === 'expanded' ? ' x' : '') + (size === 'compact' ? ' cmp' : '') + '" role="region" aria-label="' + esc(opts.label) + '"><div class="sk1"></div></div>';
    el.insertBefore(host, el.firstChild);
    /* the partner's own link stays in the page for readers without scripts and for search engines; the card shows the
       same attribution link, so the plain one is kept out of sight rather than shown twice */
    [].forEach.call(el.children, function (c) { if (c !== host && c.tagName === 'A') c.setAttribute('style', 'position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap'); });
    return { root: root, box: root.querySelector('.w'), size: size, title: el.getAttribute('data-title') || '' };
  }
  function top(label, href) { return '<div class="top"><span>' + esc(label) + '</span><a class="brand" href="' + esc(href || B + '/') + '" target="_blank" rel="noopener">Curve<b>Scout</b></a></div>'; }
  function foot(left, href) { return '<div class="f"><span>' + left + '</span><a href="' + esc(href) + '" target="_blank" rel="noopener">\u00a9 CurveScout</a></div>'; }
  /* a ride with no photograph still looks like the ride: its stops drawn as a route on a dark map-like ground */
  function sketch(pts, small) { var BX = small ? [10, 150, 10, 80] : [62, 152, 10, 50];   /* hero: keep clear of the score badge (top left) and the title (bottom) */ pts = (pts || []).filter(function (p) { return isFinite(p[0]) && isFinite(p[1]); }); if (pts.length < 2) return '';
    var la = pts.map(function (p) { return p[0]; }), lo = pts.map(function (p) { return p[1]; }), k = Math.cos(((Math.max.apply(0, la) + Math.min.apply(0, la)) / 2) * Math.PI / 180);
    var x0 = Math.min.apply(0, lo) * k, x1 = Math.max.apply(0, lo) * k, y0 = Math.min.apply(0, la), y1 = Math.max.apply(0, la), W = 160, H = 90, s = Math.min((BX[1] - BX[0]) / ((x1 - x0) || 1e-6), (BX[3] - BX[2]) / ((y1 - y0) || 1e-6));
    var cx = (BX[0] + BX[1]) / 2, cy = (BX[2] + BX[3]) / 2, xy = pts.map(function (p) { return [cx - (x1 - x0) * s / 2 + (p[1] * k - x0) * s, cy + (y1 - y0) * s / 2 - (p[0] - y0) * s]; });
    var d = 'M' + xy.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' L');
    var grid = ''; for (var i = 1; i < 6; i++) grid += '<path d="M0 ' + (i * 15) + ' C40 ' + (i * 15 - 6) + ' 120 ' + (i * 15 + 6) + ' 160 ' + (i * 15) + '" stroke="rgba(255,255,255,.05)" fill="none"/>';
    return '<svg class="sk" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + grid + '<path d="' + d + '" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="var(--a)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>' +
      (small ? '' : xy.map(function (q, n) { return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="2.6" fill="#fff" stroke="var(--a)" stroke-width="1.4"/>'; }).join('')) + '</svg>'; }
  function putPhoto(holder, pic) { if (!pic || !holder) return; var img = new Image(); img.alt = ''; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
    img.onload = function () { holder.insertBefore(img, holder.firstChild); var sk = holder.querySelector('svg.sk'); if (sk) sk.style.display = 'none'; requestAnimationFrame(function () { img.className = 'on'; }); var c = holder.parentNode.querySelector('.credit'); if (c) { c.textContent = '\u00a9 ' + (pic.by || 'Wikimedia Commons') + ' \u00b7 ' + pic.lic; c.href = pic.page; c.hidden = false; } };
    img.src = pic.url; }
  function highlight(r) { var w = (r.waypoints || []).filter(function (x) { return isFinite(x.lat); }); if (!w.length) return null;
    var hi = w.slice().sort(function (a, b) { return (b.alt || b.altEst || 0) - (a.alt || a.altEst || 0); })[0];
    var pass = w.filter(function (x) { return /pass|joch|col\b|passo|summit|h\u00f6he|hoehe/i.test(x.name || ''); })[0];
    return pass || ((hi.alt || hi.altEst) ? hi : w[Math.floor(w.length / 2)]); }
  function stateOf(code, states) { var lab = (states || {})[code] || ''; return { lab: lab, k: /closed/i.test(lab) ? 'c' : /usually open|in season|^open/i.test(lab) ? 'o' : lab ? 'a' : '' }; }

  /* r141 (owner 12 Dec 2026: "add a map to the widget or some more eye candy"): two small panels under the photograph -
     the stops on a little map (a smooth line through them, numbered, start and finish marked; the panel says the roadbook
     has the exact road) and the height profile from the stops' heights. Drawn here: no map tiles, nothing extra loaded. */
  function smoothPath(xy) { if (xy.length < 3) return 'M' + xy.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' L');
    var d = 'M' + xy[0][0].toFixed(1) + ' ' + xy[0][1].toFixed(1);
    for (var i = 0; i < xy.length - 1; i++) { var p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2;
      d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1); }
    return d; }
  function miniMap(w, loop) { var pts = w.filter(function (p) { return isFinite(p.lat) && isFinite(p.lon); }); if (pts.length < 2) return '';
    var la = pts.map(function (p) { return p.lat; }), lo = pts.map(function (p) { return p.lon; }), k = Math.cos(((Math.max.apply(0, la) + Math.min.apply(0, la)) / 2) * Math.PI / 180);
    var x0 = Math.min.apply(0, lo) * k, x1 = Math.max.apply(0, lo) * k, y0 = Math.min.apply(0, la), y1 = Math.max.apply(0, la), W = 200, H = 120, P = 18, sc = Math.min((W - 2 * P) / ((x1 - x0) || 1e-6), (H - 2 * P) / ((y1 - y0) || 1e-6));
    var xy = pts.map(function (p) { return [W / 2 - (x1 - x0) * sc / 2 + (p.lon * k - x0) * sc, H / 2 + (y1 - y0) * sc / 2 - (p.lat - y0) * sc]; });
    var line = smoothPath(loop ? xy.concat([xy[0]]) : xy), g = '';
    for (var i = 0; i < 7; i++) g += '<path d="M-10 ' + (10 + i * 18) + ' C50 ' + (2 + i * 18) + ' 140 ' + (22 + i * 18) + ' 210 ' + (8 + i * 18) + '" fill="none" stroke="var(--line)" stroke-width="1"/>';
    var km = (Math.max(x1 - x0, 1e-6) / k) * 111.32, bar = km > 60 ? 20 : km > 25 ? 10 : km > 8 ? 5 : 1, bw = bar / 111.32 * k * sc;
    return '<figure class="mm"><svg viewBox="0 0 200 120" role="img" aria-label="Stops of the ride on a small map">' + g +
      '<path d="' + line + '" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="' + line + '" fill="none" stroke="var(--a)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      xy.slice(0, 9).map(function (q, n) { var first = n === 0, last = n === xy.length - 1 && !loop; return '<g><circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + (first || last ? 7 : 6) + '" fill="' + (first ? '#1e7a45' : last ? '#14171c' : '#fff') + '" stroke="' + (first || last ? '#fff' : 'var(--a)') + '" stroke-width="2"/>' +
        '<text x="' + q[0].toFixed(1) + '" y="' + (q[1] + 3).toFixed(1) + '" text-anchor="middle" font-size="8" font-weight="700" fill="' + (first || last ? '#fff' : 'var(--fg)') + '">' + (first ? 'S' : last ? 'F' : n) + '</text></g>'; }).join('') +
      (bw > 6 && bw < 120 ? '<path d="M8 112 h' + bw.toFixed(1) + '" stroke="var(--mut)" stroke-width="2"/><text x="' + (12 + bw).toFixed(1) + '" y="115" font-size="8" fill="var(--mut)">' + bar + ' km</text>' : '') +
      '<path d="M190 6 l4 9 h-8z" fill="var(--mut)"/><text x="190" y="24" text-anchor="middle" font-size="7" fill="var(--mut)">N</text></svg><figcaption>Stops \u00b7 the exact road is in the roadbook</figcaption></figure>'; }
  function profile(w) { var h = w.map(function (p) { return +(p.alt || p.altEst || 0); }).filter(function (v) { return v > 0; }); if (h.length < 3) return '';
    var mn = Math.min.apply(0, h), mx = Math.max.apply(0, h); if (mx - mn < 60) return ''; var W = 200, top = 22, bot = 100,
      xy = h.map(function (v, i) { return [8 + i * (W - 16) / (h.length - 1), bot - (v - mn) / (mx - mn) * (bot - top)]; }), line = smoothPath(xy), hi = h.indexOf(mx);
    return '<figure class="mm"><svg viewBox="0 0 200 120" role="img" aria-label="Height profile from ' + Math.round(mn) + ' to ' + Math.round(mx) + ' metres"><defs><linearGradient id="csPg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--a)" stop-opacity=".45"/><stop offset="1" stop-color="var(--a)" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + line + ' L' + (W - 8) + ' ' + bot + ' L8 ' + bot + ' Z" fill="url(#csPg)"/><path d="' + line + '" fill="none" stroke="var(--a)" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<circle cx="' + xy[hi][0].toFixed(1) + '" cy="' + xy[hi][1].toFixed(1) + '" r="3.5" fill="var(--a)" stroke="#fff" stroke-width="1.5"/><text x="' + Math.min(165, Math.max(35, xy[hi][0])).toFixed(1) + '" y="' + Math.max(12, xy[hi][1] - 8).toFixed(1) + '" text-anchor="middle" font-size="9" font-weight="700" fill="var(--fg)">' + Math.round(mx).toLocaleString('en') + ' m</text>' +
      '<path d="M8 ' + bot + ' H192" stroke="var(--line)"/><text x="8" y="115" font-size="8" fill="var(--mut)">low ' + Math.round(mn).toLocaleString('en') + ' m</text></svg><figcaption>Height along the stops</figcaption></figure>'; }
  /* ---- ONE RIDE: photograph, Curve Score, figures, today's weather at its start ---- */
  function rideOfTheDay() { return get('/data/embed/rides.json').then(function (j) { var top = (j.rides || []).filter(function (r) { return r[6]; }).sort(function (a, b) { return b[5] - a[5]; }).slice(0, 60); return top.length ? top[day() % top.length][0] : null; }); }
  function ride(el) { var S = shell(el, { label: 'Motorcycle ride by CurveScout' }), id = el.getAttribute('data-ride');
    return (id ? Promise.resolve(id) : rideOfTheDay()).then(function (rid) { if (!rid) throw new Error('no ride'); id = rid; return Promise.all([getZ('/data/ride/' + bucket(id) + '.json.gz'), get('/data/embed/rides.json').catch(function () { return {}; })]); }).then(function (r) {
      var x = (r[0].rides || {})[id]; if (!x) throw new Error('no ride'); var row = ((r[1] || {}).rides || []).filter(function (q) { return q[0] === id; })[0], url = rideUrl(id, row ? row[6] : 1);
      var w = (x.waypoints || []).filter(function (p) { return isFinite(p.lat); }), hi = highlight(x), top0 = Math.max.apply(0, w.map(function (p) { return p.alt || p.altEst || 0; }));
      var chips = [x.km ? Math.round(x.km) + ' km' : '', x.minutes ? hm(x.minutes) + ' riding' : '', top0 > 400 ? 'up to ' + Math.round(top0).toLocaleString('en') + ' m' : '', ({ loop: 'loop', circuit: 'loop', retrace: 'there and back', a2b: 'one way', 'point to point': 'one way' })[x.shape] || ''].filter(Boolean);
      S.box.innerHTML = (S.size === 'compact' ? '' : top(S.title || (el.getAttribute('data-ride') ? 'Motorcycle ride' : 'Ride of the day'), url)) +
        (S.size === 'compact' ? '<div class="row" style="grid-template-columns:112px 1fr auto"><div class="th">' + sketch(w.map(function (p) { return [p.lat, p.lon]; }), 1) + '</div><div class="t"><b>' + esc(x.title) + '</b><span>' + esc(chips.slice(0, 2).join(' \u00b7 ')) + '</span><span class="cwx"></span></div>' + (x.score ? '<span class="n" title="Curve Score">' + x.score + '</span>' : '') + '</div>' :
        '<div class="hero">' + sketch(w.map(function (p) { return [p.lat, p.lon]; })) + (x.score ? '<div class="score"><b>' + x.score + '</b>Curve Score</div>' : '') + '<div class="shade"><h3>' + esc(x.title) + '</h3><p>' + esc(x.region || '') + '</p></div></div>') +
        '<div class="body">' + (S.size === 'compact' ? '' : '<a class="credit" target="_blank" rel="noopener" hidden></a><ul class="chips">' + chips.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' + (function () { var a = miniMap(w, /circuit|loop/i.test(x.shape || '')), b = profile(w); return a || b ? '<div class="mms">' + a + b + '</div>' : ''; })()) + '<div class="wxh"></div>' +
        (S.size === 'expanded' ? '<ol class="stops">' + w.slice(0, 8).map(function (p) { return '<li>' + esc(p.name) + '</li>'; }).join('') + '</ol>' : '') +
        '<a class="go" href="' + esc(url) + '" target="_blank" rel="noopener">Roadbook, map and GPX <span aria-hidden="true">\u2192</span></a></div>' + foot('Rides by CurveScout', url);
      if (hi) photoFor(hi.name, hi.lat, hi.lon).then(function (p) { if (S.size === 'compact') { if (p) { var t = S.box.querySelector('.th'); t.innerHTML = ''; var im = new Image(); im.alt = ''; im.src = p.url; t.appendChild(im); } } else putPhoto(S.box.querySelector('.hero'), p); });
      if (w[0]) weather(w[0].lat, w[0].lon).then(function (v) { var h = S.box.querySelector(S.size === 'compact' ? '.cwx' : '.wxh'); if (h && v) h.innerHTML = S.size === 'compact' ? esc(v.t + '\u00b0 \u00b7 ' + v.verdict) : wxLine(v, 'at the start, now'); });
    }).catch(function () { S.box.innerHTML = top('Motorcycle ride', B + '/rides.html') + '<div class="e">This ride is not available right now. <a href="' + B + '/rides.html" target="_blank" rel="noopener">See all rides</a>.</div>'; }); }

  /* ---- A LIST: the best rides near a place ---- */
  function nearRows(el, la, lo, r, n) { return get('/data/embed/rides.json').then(function (j) {
      return (j.rides || []).map(function (x) { return { x: x, d: dist(la, lo, x[2], x[3]) }; }).filter(function (o) { return o.d <= r; }).sort(function (a, b) { return b.x[5] - a.x[5] || a.d - b.d; }).slice(0, n); }); }
  function rideRows(l, label) { return '<ul class="l">' + l.map(function (o, i) { return '<li><a href="' + esc(rideUrl(o.x[0], o.x[6])) + '" target="_blank" rel="noopener"><span class="th" data-i="' + i + '"></span><span class="t"><b>' + esc(o.x[1]) + '</b><span>' + o.x[4] + ' km \u00b7 starts ' + Math.round(o.d) + ' km away</span></span><span class="n" title="Curve Score">' + o.x[5] + '</span></a></li>'; }).join('') + '</ul>'; }
  function fillThumbs(S, l) { l.forEach(function (o, i) { var t = S.box.querySelector('.th[data-i="' + i + '"]'); if (!t) return;
      getZ('/data/ride/' + bucket(o.x[0]) + '.json.gz').then(function (b) { var x = (b.rides || {})[o.x[0]]; if (!x) return; t.innerHTML = sketch((x.waypoints || []).map(function (p) { return [p.lat, p.lon]; }), 1);
        if (i < 3) { var h = highlight(x); if (h) photoFor(h.name, h.lat, h.lon).then(function (p) { if (p) { var im = new Image(); im.alt = ''; im.referrerPolicy = 'no-referrer'; im.onload = function () { t.innerHTML = ''; t.appendChild(im); }; im.src = p.url; } }); } }).catch(function () {}); }); }
  function ridesNear(el) { var S = shell(el, { label: 'Motorcycle rides by CurveScout' }), la = num(el.getAttribute('data-lat'), 46.62), lo = num(el.getAttribute('data-lon'), 8.58), r = num(el.getAttribute('data-km'), 80), n = num(el.getAttribute('data-limit'), 5);
    return Promise.all([nearRows(el, la, lo, r, n), weather(la, lo)]).then(function (a) { var l = a[0], more = B + '/?q=' + la + ',' + lo;
      S.box.innerHTML = top(S.title || 'The best rides from here', more) + (a[1] ? '<div class="body" style="padding-bottom:0">' + wxLine(a[1], 'here, now') + '</div>' : '') + (l.length ? rideRows(l) : '<div class="e">No rides in this radius yet - try a larger data-km.</div>') + foot('Rides by CurveScout \u00b7 Curve Score 0-100', more);
      fillThumbs(S, l); }).catch(function () { S.box.innerHTML = top('Rides', B) + '<div class="e">Rides are not available right now.</div>'; }); }

  /* ---- PASSES: photograph, height, today's state, weather at the top ---- */
  function passData() { return Promise.all([get('/data/embed/passes.json'), get('/data/passes-today.json').catch(function () { return {}; })]); }
  function pass(el) { var S = shell(el, { label: 'Mountain pass by CurveScout' }), id = el.getAttribute('data-pass') || 'stelvio-pass';
    return passData().then(function (a) { var p = (a[0].passes || []).filter(function (x) { return x[0] === id; })[0]; if (!p) throw new Error('no pass');
      var td = ((a[1] || {}).passes || []).filter(function (x) { return x[0] === id; })[0], st = stateOf(td && td[4], (a[1] || {}).states), url = B + (p[6] || '/passes/');
      S.box.innerHTML = (S.size === 'compact' ? '' : top(S.title || 'Mountain pass', url)) + (S.size === 'compact' ? '<div class="row"><div class="th"></div><div class="t"><b>' + esc(p[1]) + '</b><span>' + (p[4] ? p[4].toLocaleString('en') + ' m' : '') + '</span>' + (st.lab ? '<span class="tag ' + st.k + '">' + esc(st.lab) + '</span>' : '') + '<span class="cwx"></span></div></div>' :
        '<div class="hero">' + (st.lab ? '<div class="state ' + st.k + '">' + esc(st.lab) + '</div>' : '') + '<div class="shade"><h3>' + esc(p[1]) + '</h3><p>' + (p[4] ? p[4].toLocaleString('en') + ' m above sea level' : '') + '</p></div></div>') +
        '<div class="body">' + (S.size === 'compact' ? '' : '<a class="credit" target="_blank" rel="noopener" hidden></a><ul class="chips"><li>' + esc(p[5] || '') + '</li></ul>') + '<div class="wxh"></div><a class="go" href="' + esc(url) + '" target="_blank" rel="noopener">Season, rides over it and status <span aria-hidden="true">\u2192</span></a></div>' + foot('Pass status by CurveScout', B + '/passes/status.html');
      photoFor(p[1], p[2], p[3]).then(function (q) { if (S.size === 'compact') { if (q) { var t = S.box.querySelector('.th'), im = new Image(); im.alt = ''; im.src = q.url; t.appendChild(im); } } else putPhoto(S.box.querySelector('.hero'), q); });
      weather(p[2], p[3]).then(function (v) { var h = S.box.querySelector(S.size === 'compact' ? '.cwx' : '.wxh'); if (h && v) h.innerHTML = S.size === 'compact' ? esc(v.t + '\u00b0 at the top \u00b7 ' + v.verdict) : wxLine(v, 'at the top, now'); });
    }).catch(function () { S.box.innerHTML = top('Mountain pass', B + '/passes/') + '<div class="e">This pass is not available right now. <a href="' + B + '/passes/status.html" target="_blank" rel="noopener">Pass status today</a>.</div>'; }); }
  function passRows(l, states) { return '<ul class="l">' + l.map(function (o) { var st = stateOf(o.td && o.td[4], states); return '<li><a href="' + esc(B + (o.p[6] || '/passes/')) + '" target="_blank" rel="noopener"><span class="th">' + mount() + '</span><span class="t"><b>' + esc(o.p[1]) + '</b><span>' + (o.p[4] ? o.p[4].toLocaleString('en') + ' m \u00b7 ' : '') + Math.round(o.d) + ' km away</span>' + (st.lab ? '<span class="tag ' + st.k + '">' + esc(st.lab) + '</span>' : '') + '</span><span></span></a></li>'; }).join('') + '</ul>'; }
  function mount() { return '<svg viewBox="0 0 92 62" aria-hidden="true"><path d="M0 62 L24 30 L36 42 L54 16 L92 62Z" fill="#33404e"/><path d="M54 16 L62 27 L57 26 L52 31 L48 25Z" fill="#e9eef3"/><path d="M8 54 C30 50 40 46 52 36 S70 28 86 30" stroke="var(--a)" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>'; }
  function passesNear(el) { var S = shell(el, { label: 'Mountain passes by CurveScout' }), la = num(el.getAttribute('data-lat'), 46.62), lo = num(el.getAttribute('data-lon'), 8.58), r = num(el.getAttribute('data-km'), 120), n = num(el.getAttribute('data-limit'), 5);
    return passData().then(function (a) { var td = {}; ((a[1] || {}).passes || []).forEach(function (x) { td[x[0]] = x; });
      var l = (a[0].passes || []).map(function (p) { return { p: p, d: dist(la, lo, p[2], p[3]), td: td[p[0]] }; }).filter(function (o) { return o.d <= r; }).sort(function (x, y) { return x.d - y.d; }).slice(0, n);
      S.box.innerHTML = top(S.title || 'Mountain passes today', B + '/passes/status.html') + (l.length ? passRows(l, (a[1] || {}).states) : '<div class="e">No passes in this radius.</div>') + foot('Pass status by CurveScout', B + '/passes/status.html'); })
      .catch(function () { S.box.innerHTML = top('Passes', B) + '<div class="e">Pass data is not available right now.</div>'; }); }

  /* ---- EVENTS ---- */
  function soon(e) { if (!e.exact || !e.start) return ''; var n = new Date(), t0 = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()), d = Math.round((Date.parse(e.start) - t0) / 864e5), end = Date.parse(e.end) + 864e5;
    return d <= 0 && t0 < end ? 'on now' : d === 1 ? 'tomorrow' : d > 1 ? 'in ' + d + ' days' : ''; }
  function eventRows(l) { return '<ul class="l">' + l.map(function (o) { var e = o.e || o, k = soon(e); return '<li><a href="' + esc(e.page) + '" target="_blank" rel="noopener"><span class="th">' + (e.img ? '<img src="' + esc(e.img) + '" alt="" loading="lazy">' : '') + '</span><span class="t"><b>' + esc(e.name) + '</b><span>' + esc(e.when) + (o.d != null ? ' \u00b7 ' + Math.round(o.d) + ' km' : ' \u00b7 ' + esc(e.place || '')) + '</span>' + (k ? '<span class="tag a">' + esc(k) + '</span>' : '') + '</span><span></span></a></li>'; }).join('') + '</ul>'; }
  function eventsList(el, title, pick) { var S = shell(el, { label: 'Motorcycle events by CurveScout' });
    return get('/data/events/upcoming.json').then(function (j) { var l = pick(j.events || []);
      S.box.innerHTML = top(S.title || title, B + '/events/') + (l.length ? eventRows(l) : '<div class="e">No events listed here yet.</div>') + foot('Biker events by CurveScout', B + '/events/'); })
      .catch(function () { S.box.innerHTML = top(title, B) + '<div class="e">Events are not available right now.</div>'; }); }

  /* ---- AROUND ONE PLACE: rides, passes and events in tabs - the hotel and tourism card ---- */
  function around(el) { var S = shell(el, { label: 'Motorcycling around here, by CurveScout' }), la = num(el.getAttribute('data-lat'), 46.62), lo = num(el.getAttribute('data-lon'), 8.58), n = num(el.getAttribute('data-limit'), 5);
    return Promise.all([nearRows(el, la, lo, num(el.getAttribute('data-km'), 80), n), passData(), get('/data/events/upcoming.json').catch(function () { return {}; }), weather(la, lo)]).then(function (a) {
      var td = {}; ((a[1][1] || {}).passes || []).forEach(function (x) { td[x[0]] = x; });
      var ps = (a[1][0].passes || []).map(function (p) { return { p: p, d: dist(la, lo, p[2], p[3]), td: td[p[0]] }; }).filter(function (o) { return o.d <= 120; }).sort(function (x, y) { return x.d - y.d; }).slice(0, n);
      var ev = ((a[2] || {}).events || []).map(function (e) { return { e: e, d: dist(la, lo, e.lat, e.lon) }; }).filter(function (o) { return o.d <= 250; }).slice(0, n);
      var tabs = [['Rides', a[0].length ? rideRows(a[0]) : '<div class="e">No rides nearby yet.</div>'], ['Passes today', ps.length ? passRows(ps, (a[1][1] || {}).states) : '<div class="e">No mountain passes within 120 km.</div>'], ['Events', ev.length ? eventRows(ev) : '<div class="e">No biker events within 250 km right now.</div>']];
      S.box.innerHTML = top(S.title || 'Motorcycling from here', B + '/?q=' + la + ',' + lo) + (a[3] ? '<div class="body" style="padding-bottom:0">' + wxLine(a[3], 'here, now') + '</div>' : '') +
        '<div class="tabs" role="tablist">' + tabs.map(function (t, i) { return '<button role="tab" aria-selected="' + (i === 0) + '" data-t="' + i + '">' + t[0] + '</button>'; }).join('') + '</div>' +
        tabs.map(function (t, i) { return '<div role="tabpanel" data-p="' + i + '"' + (i ? ' hidden' : '') + '>' + t[1] + '</div>'; }).join('') + foot('Rides, passes and events by CurveScout', B + '/partners/');
      [].forEach.call(S.box.querySelectorAll('[role=tab]'), function (b) { b.onclick = function () { [].forEach.call(S.box.querySelectorAll('[role=tab]'), function (x) { x.setAttribute('aria-selected', String(x === b)); }); [].forEach.call(S.box.querySelectorAll('[role=tabpanel]'), function (p) { p.hidden = p.getAttribute('data-p') !== b.getAttribute('data-t'); }); }; });
      fillThumbs(S, a[0]); }).catch(function () { S.box.innerHTML = top('Motorcycling', B) + '<div class="e">Not available right now.</div>'; }); }

  var R = { ride: ride, 'rides-near': ridesNear, pass: pass, 'passes-near': passesNear, around: around,
    event: function (el) { var id = el.getAttribute('data-event'); return eventsList(el, 'Motorcycle event', function (l) { return l.filter(function (x) { return x.id === id; }); }); },
    'events-near': function (el) { var la = num(el.getAttribute('data-lat'), 46.62), lo = num(el.getAttribute('data-lon'), 8.58), r = num(el.getAttribute('data-km'), 200), n = num(el.getAttribute('data-limit'), 5);
      return eventsList(el, 'Biker events nearby', function (l) { return l.map(function (e) { return { e: e, d: dist(la, lo, e.lat, e.lon) }; }).filter(function (x) { return x.d <= r; }).slice(0, n); }); },
    'events-country': function (el) { var cc = el.getAttribute('data-cc'), n = num(el.getAttribute('data-limit'), 6); return eventsList(el, 'Next motorcycle events', function (l) { return l.filter(function (e) { return e.cc === cc; }).slice(0, n); }); } };
  function run() { var els = document.querySelectorAll('.curvescout-embed:not([data-cs-done])');
    for (var i = 0; i < els.length; i++) { var el = els[i], t = el.getAttribute('data-type') || 'ride'; el.setAttribute('data-cs-done', '1'); if (R[t]) { try { R[t](el); } catch (e) {} } } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  window.CurveScoutCards = { refresh: run };
})();
