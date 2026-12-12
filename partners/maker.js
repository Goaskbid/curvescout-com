/*! CurveScout partner card maker (r140): pick a card, your place, size and colours - copy one snippet. Nothing is stored. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var t = $('pT'), la = $('pLat'), lo = $('pLon'), ev = $('pE'), th = $('pTh'), sz = $('pSz'), ac = $('pAc'), out = $('pCode'), pv = $('pPrev'), B = 'https://curvescout.com';
  if (!t || !out) return;
  var rides = null, passes = null;
  function j(u) { return fetch(u).then(function (r) { return r.json(); }); }
  function dist(a, b, c, d) { var R = Math.PI / 180, x = Math.pow(Math.sin((c - a) * R / 2), 2) + Math.cos(a * R) * Math.cos(c * R) * Math.pow(Math.sin((d - b) * R / 2), 2); return 12742 * Math.asin(Math.sqrt(x)); }
  function nearestRide() { var a = +la.value, b = +lo.value, best = null; (rides || []).forEach(function (r) { var d = dist(a, b, r[2], r[3]); if (d <= 80 && r[6] && (!best || r[5] - d / 20 > best.v)) best = { id: r[0], v: r[5] - d / 20 }; }); return best && best.id; }
  function nearestPass() { var a = +la.value, b = +lo.value, best = null; (passes || []).forEach(function (p) { var d = dist(a, b, p[2], p[3]); if (!best || d < best.d) best = { id: p[0], d: d }; }); return best && best.d < 150 && best.id; }
  function attrs() { var x = t.value, a = '';
    if (x === 'event') a = ' data-event="' + ev.value + '"';
    else if (x === 'ride') { var r = nearestRide(); a = r ? ' data-ride="' + r + '"' : ''; }
    else if (x === 'pass') { var p = nearestPass(); a = ' data-pass="' + (p || 'stelvio-pass') + '"'; }
    else a = ' data-lat="' + (+la.value || 0).toFixed(4) + '" data-lon="' + (+lo.value || 0).toFixed(4) + '"';
    if (sz && sz.value && sz.value !== 'standard') a += ' data-size="' + sz.value + '"';
    if (th.value) a += ' data-theme="' + th.value + '"';
    if (ac && /^#[0-9a-f]{6}$/i.test(ac.value) && ac.value.toLowerCase() !== '#e11b2b') a += ' data-accent="' + ac.value + '"';
    return a; }
  function code() { return '<div class="curvescout-embed" data-type="' + t.value + '"' + attrs() + '><a href="' + B + '/">Rides by CurveScout</a></div>\n<script src="' + B + '/embed/cs.js" async></' + 'script>'; }
  var timer = 0;
  function upd() { clearTimeout(timer); timer = setTimeout(function () { var c = code(); out.value = c; ev.hidden = t.value !== 'event'; $('pWhere').hidden = t.value === 'event';
    if (window.CSFrame) { pv.className = ''; CSFrame.mount(pv, c.split('\n')[0], t.value, th.value === 'dark'); } else pv.innerHTML = c.split('\n')[0]; var ifr = $('pIf'); if (ifr) { var m = c.split('\n')[0], u = []; m.replace(/data-([a-z]+)="([^"]*)"/g, function (_, k, v) { u.push(k + '=' + encodeURIComponent(v)); }); ifr.textContent = '<iframe src="' + B + '/embed/card.html?' + u.join('&amp;').replace(/&amp;/g, '&') + '" title="Rides by CurveScout" style="width:100%;max-width:600px;height:' + (t.value === 'around' || /near/.test(t.value) ? 760 : sz.value === 'compact' ? 200 : 640) + 'px;border:0" loading="lazy"></iframe>'; } if (!window.CSFrame) pv.className = th.value === 'dark' ? 'pvDark' : ''; if (window.CurveScoutCards) CurveScoutCards.refresh(); }, 120); }
  window.csPartnerUpd = upd;
  [t, la, lo, ev, th, sz, ac].forEach(function (e) { if (e) { e.addEventListener('change', upd); e.addEventListener('input', upd); } });
  $('pCopy').addEventListener('click', function (e) { e.preventDefault(); out.select(); var self = this;
    var done = function () { self.textContent = '✓ Copied - now paste it into your website'; };
    try { navigator.clipboard.writeText(out.value).then(done, function () { document.execCommand('copy'); done(); }); } catch (x) { document.execCommand('copy'); done(); } });
  Promise.all([j('/data/embed/rides.json'), j('/data/embed/passes.json')]).then(function (a) { rides = a[0].rides; passes = a[1].passes; upd(); }).catch(upd);
  var q = /[?&]card=([a-z-]+)/.exec(location.search); if (q && t.querySelector('option[value="' + q[1] + '"]')) t.value = q[1];
  upd();
})();
