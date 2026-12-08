/*! (c) 2026 CurveScout. All rights reserved. Use outside curvescout.com is not licensed. https://curvescout.com/legal.html#use */
/* r134 (owner 8 Dec 2026: "make it easier to find biker festivals and global pass statuses and other things"):
   one find bar under the header of every content page - the main destinations one tap away, and one search box over
   passes (with today's state), biker events (always the fresh feed), countries, rankings, guides and roadbooks.
   Results open in the page flow (nothing floats over the content). No tracking, nothing stored. */
(function () {
  'use strict';
  if (window.__csFind) return; window.__csFind = 1;
  try { if (window.top !== window) return; } catch (e) { return; }
  if (/^\/(widget|embed)\//.test(location.pathname) || document.getElementById('searchCard')) return;
  var LINKS = [['/events/', '🏍', 'Biker events calendar', 'Biker events'], ['/passes/status.html', '⛰', 'Pass status today', 'Pass status'], ['/rankings/', '🏆', 'Best roads', 'Best roads'], ['/rides.html', '🌍', 'Rides by country', 'Countries'], ['/passes/', '🗻', 'All passes', 'All passes'], ['/calendar/', '📅', 'Road calendars', 'Calendars', 1], ['/#/', '➜', 'Plan a ride', 'Plan a ride']];
  var TYPE = { country: 'Country', pass: 'Pass', event: 'Event', ranking: 'Ranking', guide: 'Guide', roadbook: 'Roadbook', season: 'Calendar', page: 'Page' };
  var ORDER = { page: 0, country: 1, pass: 2, event: 3, ranking: 4, roadbook: 5, guide: 6, season: 7 };
  var css = '.csFind{background:#101216;border-bottom:1px solid rgba(255,255,255,.08);color:#eef0f3;font:15px/1.4 "Public Sans",system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '.csFindIn{max-width:1180px;margin:0 auto;padding:12px 18px;display:grid;grid-template-columns:minmax(220px,300px) repeat(7,minmax(0,1fr));gap:8px;align-items:stretch}' +
    '.csFind form{margin:0;display:flex;min-width:0}.csFind input{flex:1;min-width:0;min-height:54px;border-radius:12px;border:1px solid #353941;background:#0b0c0e;color:#eef0f3;padding:0 14px;font:15px "Public Sans",system-ui,sans-serif}' +
    '.csFind input:focus{outline:2px solid #ff9f43;outline-offset:1px}.csFindL{display:contents}' +
    '.csFindL a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:54px;min-width:0;padding:6px 4px;border-radius:12px;border:1px solid #2c3139;background:#15181d;color:#eef0f3!important;text-decoration:none!important;font:700 14px/1.1 "Bricolage Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.04em;text-transform:uppercase;text-align:center}' +
    '.csFindL a .i{font-size:18px;line-height:1}.csFindL a .l{display:none}.csFindL a:hover,.csFindL a[aria-current]{border-color:#ff9f43;background:rgba(255,159,67,.12)}' +
    '.csFindR{grid-column:1/-1;margin:0;padding:0;list-style:none;border:1px solid #2c3139;border-radius:12px;overflow:hidden}.csFindR[hidden]{display:none}' +
    '.csFindR li+li{border-top:1px solid #23272e}.csFindR a{display:flex;gap:10px;align-items:baseline;padding:10px 12px;color:#eef0f3!important;text-decoration:none!important}.csFindR a:hover,.csFindR a.on{background:#1a1e24}' +
    '.csFindR i{font-style:normal;flex:0 0 auto;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#ff9f43;min-width:64px}.csFindR b{font-weight:600;overflow-wrap:anywhere}.csFindR span{color:#aab3bd;font-size:13px;overflow-wrap:anywhere}.csFindR p{margin:0;padding:10px 12px;color:#aab3bd;font-size:14px}' +
    '@media(max-width:1100px){.csFindIn{grid-template-columns:repeat(7,minmax(0,1fr))}.csFind form{grid-column:1/-1}}' +
    '@media(max-width:640px){.csFindIn{grid-template-columns:repeat(3,minmax(0,1fr));padding:10px 14px;gap:6px}.csFindL a.x{display:none}.csFindL a{min-height:50px;font-size:13px}.csFind input{min-height:46px}.csFindR a{flex-wrap:wrap;gap:2px 10px}}';
  var st = document.createElement('style'); st.id = 'csFindCss'; st.textContent = css; document.head.appendChild(st);
  var here = location.pathname.replace(/index\.html$/, '');
  var nav = document.createElement('nav'); nav.className = 'csFind'; nav.setAttribute('aria-label', 'Find on CurveScout');
  nav.innerHTML = '<div class="csFindIn"><form role="search" action="/passes/status.html"><input type="search" name="q" placeholder="Search passes, biker events, countries…" aria-label="Search CurveScout" autocomplete="off" enterkeyhint="go"></form>' +
    '<div class="csFindL">' + LINKS.map(function (l) { return '<a href="' + l[0] + '"' + (l[4] ? ' class="x"' : '') + (here === l[0] ? ' aria-current="page"' : '') + ' title="' + l[2] + '"><span class="i" aria-hidden="true">' + l[1] + '</span><span class="l">' + l[2] + '</span><span class="s">' + l[3] + '</span></a>'; }).join('') + '</div>' +
    '<ul class="csFindR" hidden aria-live="polite"></ul></div>';
  var hd = document.querySelector('body > header, header.top, header.cs-top');
  if (hd && hd.parentNode) hd.parentNode.insertBefore(nav, hd.nextSibling); else document.body.insertBefore(nav, document.body.firstChild);
  /* line the bar up with the page's own text column */
  function align() { try { var m = document.querySelector('main') || document.querySelector('.wrap, .w'), inn = nav.firstChild; if (!m) return;
    var r = m.getBoundingClientRect(), cs = getComputedStyle(m), l = r.left + parseFloat(cs.paddingLeft || 0), w = r.width - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
    if (w > 300) { inn.style.maxWidth = w + 'px'; inn.style.paddingLeft = inn.style.paddingRight = '0'; inn.style.marginLeft = l + 'px'; inn.style.marginRight = 'auto'; } } catch (e) {} }
  align(); addEventListener('resize', align);
  /* r135: the map with the page's recommendations */
  try { if (!document.getElementById('csMapJs')) { var ms = document.createElement('script'); ms.id = 'csMapJs'; ms.src = '/assets/map.js'; ms.defer = true; document.head.appendChild(ms); } } catch (e) {}
  var inp = nav.querySelector('input'), out = nav.querySelector('.csFindR'), form = nav.querySelector('form');
  var IDX = null, loading = null, cur = 0, hits = [];
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var DN = null; try { DN = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
  var cn = function (cc) { try { return cc ? ({ tr: 'Türkiye', cz: 'Czechia' }[cc] || (DN ? DN.of(cc.toUpperCase()) : cc.toUpperCase())) : ''; } catch (e) { return cc; } };
  var path = function (u) { return String(u || '').replace(/^https:\/\/curvescout\.com/, ''); };
  var get = function (u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return null; }); };
  function add(list, t, n, s, u, k) { list.push({ t: t, n: n, s: s || '', u: u, h: norm(n), k: norm(t === 'page' ? n + ' ' + (k || '') : ''), x: norm(n + ' ' + (s || '') + ' ' + (k || '') + ' ' + (TYPE[t] || '')) }); }
  function ensure() {
    if (IDX || loading) return loading;
    loading = Promise.all([get('/data/find.json'), get('/data/passes-today.json'), get('/data/events/upcoming.json')]).then(function (r) {
      var L = [];
      ((r[0] || {}).items || []).forEach(function (i) { add(L, i[0], i[1], i[2], i[3], i[4]); });
      var pt = r[1]; if (pt && pt.passes) pt.passes.forEach(function (p) { var lab = (pt.states || {})[p[4]] || ''; add(L, 'pass', p[1], (p[2] ? p[2].toLocaleString('en') + ' m · ' : '') + cn(p[3]) + (lab ? ' · Today: ' + lab : ''), '/passes/' + p[0] + '.html', 'pass col passo paso joch ' + (p[3] || '')); });
      var ev = r[2]; if (ev && ev.events) ev.events.forEach(function (e) { add(L, 'event', e.name, (e.when || '') + (e.place ? ' · ' + e.place : ''), path(e.page) || '/events/', [e.type, (e.tags || []).join(' '), e.series || '', cn(e.cc), 'festival rally meeting event treffen'].join(' ')); });
      IDX = L; return L;
    });
    return loading;
  }
  function search(q) {
    var w = norm(q).trim().split(/\s+/).filter(Boolean); if (!w.length) return [];
    var j = w.join(' '), r = [];
    IDX.forEach(function (i) { if (!w.every(function (x) { return i.x.indexOf(x) >= 0; })) return;
      var sc = i.t === 'page' && w.every(function (x) { return (' ' + i.k + ' ').indexOf(' ' + x + ' ') >= 0; }) ? -1 : i.h === j || i.h.indexOf(j + ' ') === 0 ? 0 : i.h.indexOf(j) === 0 ? 1 : (' ' + i.h).indexOf(' ' + w[0]) >= 0 ? 2 : i.h.indexOf(w[0]) >= 0 ? 3 : 4; r.push([sc, ORDER[i.t] || 9, i.n.length, i]); });
    r.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
    return r.slice(0, 10).map(function (x) { return x[3]; });
  }
  function show() {
    var q = inp.value; if (!q.trim()) { out.hidden = true; out.innerHTML = ''; return; }
    if (!IDX) { out.hidden = false; out.innerHTML = '<li><p>Loading…</p></li>'; ensure().then(show); return; }
    hits = search(q); cur = 0; out.hidden = false;
    out.innerHTML = hits.length ? hits.map(function (h, n) { return '<li><a href="' + esc(h.u) + '"' + (n === 0 ? ' class="on"' : '') + '><i>' + esc(TYPE[h.t] || '') + '</i><span><b>' + esc(h.n) + '</b><br>' + esc(h.s) + '</span></a></li>'; }).join('')
      : '<li><p>Nothing found for "' + esc(q) + '". Try a pass, a country, an event or a brand - or <a href="/#/" style="color:#8fc3ff">plan a ride from any town</a>.</p></li>';
  }
  /* on a pass page: today's state in the live box, so a rider sees "closed for winter" even where no live feed reaches */
  var pm = location.pathname.match(/^\/passes\/([a-z0-9-]+)\.html$/), box = document.getElementById('cspLive');
  if (pm && box && pm[1] !== 'status') get('/data/passes-today.json').then(function (pt) {
    if (!pt || !pt.passes) return; var p = pt.passes.filter(function (x) { return x[0] === pm[1]; })[0]; if (!p) return;
    var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var el = document.createElement('p'); el.className = 'csTodayLine'; el.style.cssText = 'margin:6px 0;font-size:14px';
    el.innerHTML = (/^live/.test(p[4]) ? 'Today: <b>' : 'Usual season for ' + MON[(pt.month || 1) - 1] + ': <b>') + esc((pt.states || {})[p[4]] || '') + '</b> · <a href="/passes/status.html">status of all passes</a>';
    var t = document.getElementById('cspLiveT'); box.insertBefore(el, t || null);
  });
  inp.addEventListener('focus', ensure); inp.addEventListener('input', show);
  inp.addEventListener('keydown', function (e) {
    var a = out.querySelectorAll('a'); if (!a.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); a[cur].classList.remove('on'); cur = (cur + (e.key === 'ArrowDown' ? 1 : a.length - 1)) % a.length; a[cur].classList.add('on'); }
    if (e.key === 'Escape') { inp.value = ''; show(); }
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); if (hits.length) location.href = hits[cur].u; });
})();
