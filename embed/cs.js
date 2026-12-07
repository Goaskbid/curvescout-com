/*! CurveScout cards for other websites - free, no account, no cookies, no tracking. https://curvescout.com/partners/
 * <div class="curvescout-embed" data-type="events-near" data-lat="46.57" data-lon="13.92"><a href="https://curvescout.com/events/">Motorcycle events by CurveScout</a></div>
 * <script src="https://curvescout.com/embed/cs.js" async></script>
 * types: event (data-event), events-near, ride (data-ride), rides-near, pass (data-pass), passes-near (data-lat, data-lon, data-km, data-limit).
 * data-theme="dark" for dark pages. The link inside the div stays as it is: the card is drawn above it. */
(function () {
  'use strict';
  var B = 'https://curvescout.com', C = {};
  try { var me = document.currentScript && document.currentScript.src; if (me) B = new URL(me).origin; } catch (e) {}
  function get(u) { if (!C[u]) C[u] = fetch(B + u, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); return C[u]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function km(a, b, c, d) { var R = Math.PI / 180, x = Math.pow(Math.sin((c - a) * R / 2), 2) + Math.cos(a * R) * Math.cos(c * R) * Math.pow(Math.sin((d - b) * R / 2), 2); return 12742 * Math.asin(Math.sqrt(x)); }
  function href(r) { return r[6] ? B + '/rides/' + r[0] + '.html' : B + '/#/ride/' + encodeURIComponent(r[0]); }
  function num(v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; }
  var CSS = ':host{all:initial;display:block;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#15181d;max-width:100%}' +
    '.w{border:1px solid #d9dde3;border-radius:12px;background:#fff;overflow:hidden;max-width:520px}.dark .w,.w.dark{background:#15181d;border-color:#2c3139;color:#eef0f3}' +
    '.h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-bottom:1px solid #e6e9ee;font-weight:700;font-size:14px}.dark .h{border-color:#2c3139}' +
    '.h b{color:#e11b2b}.l{list-style:none;margin:0;padding:0}.l li{border-bottom:1px solid #eef0f3}.dark .l li{border-color:#23272e}.l li:last-child{border:0}' +
    '.l a{display:flex;gap:12px;align-items:center;padding:10px 14px;text-decoration:none;color:inherit}.l a:hover{background:rgba(225,27,43,.06)}' +
    '.l img{width:72px;height:48px;object-fit:cover;border-radius:6px;flex:0 0 auto;background:#e9ecf0}.t{min-width:0}.t b{display:block;font-size:15px;overflow-wrap:anywhere}' +
    '.t span{display:block;font-size:13px;color:#5b6470}.dark .t span{color:#a9b0ba}.k{color:#c2410c;font-weight:600}.dark .k{color:#ff9f43}' +
    '.f{padding:8px 14px;font-size:12px;color:#5b6470;border-top:1px solid #e6e9ee}.dark .f{border-color:#2c3139;color:#a9b0ba}.f a{color:inherit}.e{padding:12px 14px;color:#5b6470}';
  function frame(el, title, items, more) {
    var dark = (el.getAttribute('data-theme') || '') === 'dark';
    var host = document.createElement('div'); host.setAttribute('data-curvescout-card', '');
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.innerHTML = '<style>' + CSS + '</style><div class="w' + (dark ? ' dark' : '') + '"><div class="h"><span>' + esc(title) + '</span><span>Curve<b>Scout</b></span></div>' +
      (items.length ? '<ul class="l">' + items.map(function (i) {
        return '<li><a href="' + esc(i.href) + '" target="_blank" rel="noopener">' + (i.img ? '<img src="' + esc(i.img) + '" alt="" loading="lazy">' : '') +
          '<span class="t"><b>' + esc(i.title) + '</b>' + (i.k ? '<span class="k">' + esc(i.k) + '</span>' : '') + (i.sub ? '<span>' + esc(i.sub) + '</span>' : '') + '</span></a></li>'; }).join('') + '</ul>'
        : '<div class="e">Nothing to show here right now.</div>') +
      '<div class="f">' + (more ? '<a href="' + esc(more) + '" target="_blank" rel="noopener">More on CurveScout</a> · ' : '') + 'Updated automatically · © CurveScout</div></div>';
    el.insertBefore(host, el.firstChild);
  }
  function soon(e) {
    if (!e.exact || !e.start) return '';
    var n = new Date(), t0 = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()), d = Math.round((Date.parse(e.start) - t0) / 864e5), end = Date.parse(e.end) + 864e5;
    return d <= 0 && t0 < end ? 'on now' : d === 1 ? 'tomorrow' : d > 1 ? 'in ' + d + ' days' : '';
  }
  var R = {
    event: function (el) { return get('/data/events/upcoming.json').then(function (j) { var id = el.getAttribute('data-event'), e = (j.events || []).filter(function (x) { return x.id === id; })[0];
      frame(el, 'Motorcycle event', e ? [{ href: e.page, img: e.img, title: e.name, k: soon(e), sub: e.when + ' · ' + e.place }] : [], e ? e.page : B + '/events/'); }); },
    'events-near': function (el) { return get('/data/events/upcoming.json').then(function (j) { var la = num(el.getAttribute('data-lat')), lo = num(el.getAttribute('data-lon')), r = num(el.getAttribute('data-km'), 200), n = num(el.getAttribute('data-limit'), 5);
      var l = (j.events || []).map(function (e) { return { e: e, d: km(la, lo, e.lat, e.lon) }; }).filter(function (x) { return x.d <= r; }).slice(0, n);
      frame(el, 'Motorcycle events nearby', l.map(function (x) { return { href: x.e.page, img: x.e.img, title: x.e.name, k: soon(x.e), sub: x.e.when + ' · ' + Math.round(x.d) + ' km' }; }), B + '/events/'); }); },
    'events-country': function (el) { return get('/data/events/upcoming.json').then(function (j) { var cc = el.getAttribute('data-cc'), n = num(el.getAttribute('data-limit'), 6);
      var l = (j.events || []).filter(function (e) { return e.cc === cc; }).slice(0, n);
      frame(el, 'Next motorcycle events', l.map(function (e) { return { href: e.page, img: e.img, title: e.name, k: soon(e), sub: e.when + ' · ' + e.place }; }), B + '/events/'); }); },
    ride: function (el) { return get('/data/embed/rides.json').then(function (j) { var id = el.getAttribute('data-ride'), r = (j.rides || []).filter(function (x) { return x[0] === id; })[0];
      frame(el, 'Motorcycle ride', r ? [{ href: href(r), title: r[1], sub: r[4] + ' km · Curve Score ' + r[5] }] : [], r ? href(r) : B + '/rides.html'); }); },
    'rides-near': function (el) { return get('/data/embed/rides.json').then(function (j) { var la = num(el.getAttribute('data-lat')), lo = num(el.getAttribute('data-lon')), r = num(el.getAttribute('data-km'), 60), n = num(el.getAttribute('data-limit'), 5);
      var l = (j.rides || []).map(function (x) { return { x: x, d: km(la, lo, x[2], x[3]) }; }).filter(function (o) { return o.d <= r; }).sort(function (a, b) { return b.x[5] - a.x[5] || a.d - b.d; }).slice(0, n);
      frame(el, 'The best motorcycle rides nearby', l.map(function (o) { return { href: href(o.x), title: o.x[1], sub: o.x[4] + ' km · Curve Score ' + o.x[5] + ' · starts ' + Math.round(o.d) + ' km away' }; }), B + '/?q=' + la + ',' + lo); }); },
    pass: function (el) { return get('/data/embed/passes.json').then(function (j) { var id = el.getAttribute('data-pass'), p = (j.passes || []).filter(function (x) { return x[0] === id; })[0];
      frame(el, 'Mountain pass', p ? [{ href: B + (p[6] || '/passes/'), title: p[1], sub: (p[4] ? p[4] + ' m · ' : '') + (p[5] || '') }] : [], B + '/passes/status.html'); }); },
    'passes-near': function (el) { return get('/data/embed/passes.json').then(function (j) { var la = num(el.getAttribute('data-lat')), lo = num(el.getAttribute('data-lon')), r = num(el.getAttribute('data-km'), 120), n = num(el.getAttribute('data-limit'), 5);
      var l = (j.passes || []).map(function (p) { return { p: p, d: km(la, lo, p[2], p[3]) }; }).filter(function (o) { return o.d <= r; }).sort(function (a, b) { return a.d - b.d; }).slice(0, n);
      frame(el, 'Mountain passes nearby', l.map(function (o) { return { href: B + (o.p[6] || '/passes/'), title: o.p[1], sub: (o.p[4] ? o.p[4] + ' m · ' : '') + Math.round(o.d) + ' km · ' + (o.p[5] || '') }; }), B + '/passes/status.html'); }); }
  };
  function run() {
    var els = document.querySelectorAll('.curvescout-embed:not([data-cs-done])');
    for (var i = 0; i < els.length; i++) { var el = els[i], t = el.getAttribute('data-type') || 'events-near'; el.setAttribute('data-cs-done', '1'); if (R[t]) R[t](el).catch(function () {}); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  window.CurveScoutCards = { refresh: run };
})();
