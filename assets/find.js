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
  var de = /^de/i.test(document.documentElement.lang || '') || /^\/de\//.test(location.pathname);
  var NAV = [['/read/index.html', de ? 'Roadbooks' : 'Roadbooks'], ['/rankings/', de ? 'Beste Strassen' : 'Best roads'], ['/rides.html', de ? 'Länder' : 'Countries'], ['/events/', de ? 'Treffen' : 'Biker events'],
    ['/passes/status.html', de ? 'Passstatus' : 'Pass status'], ['/passes/', de ? 'Pässe' : 'All passes'], ['/calendar/', de ? 'Kalender' : 'Calendars'], ['/rules/', de ? 'Regeln' : 'Rules']];
  var css = '.csHead{position:relative;z-index:30;background:#0b0c0e;border-bottom:1px solid rgba(255,255,255,.08);color:#f4f5f7;font-family:"Bricolage Condensed","Arial Narrow",Arial,sans-serif}' +
    '.csHeadIn{max-width:1180px;margin:0 auto;height:64px;padding:0 18px;display:flex;align-items:center;gap:6px;box-sizing:border-box}' +
    '.csHome{display:inline-flex;align-items:center;gap:9px;margin-right:auto;flex:0 0 auto;text-decoration:none!important}.csHome img{width:30px;height:28px;object-fit:contain}' +
    '.csHome span{font:700 17px/1 "Bricolage Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.02em;text-transform:uppercase;color:#f4f5f7}.csHome b{color:#ff3b47;font-weight:700}' +
    '.csNav{display:flex;align-items:center;gap:2px;min-width:0}.csNav a,.csHBtn{font:600 15px/1 "Bricolage Condensed","Arial Narrow",Arial,sans-serif;color:#aab3bd!important;text-decoration:none!important;padding:9px 9px;border-radius:10px;white-space:nowrap;background:none;border:0;cursor:pointer}' +
    '.csNav a:hover,.csHBtn:hover,.csNav a[aria-current]{color:#f4f5f7!important;background:rgba(255,255,255,.07)}.csHBtn{display:inline-flex;align-items:center;gap:6px;min-height:40px}.csHBtn svg{width:18px;height:18px}' +
    '.csCta{flex:0 0 auto;margin-left:6px;display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 16px;border:1.5px solid #ff3b47;border-radius:999px;color:#f4f5f7!important;text-decoration:none!important;font:700 15px/1 "Bricolage Condensed","Arial Narrow",Arial,sans-serif;white-space:nowrap}.csCta:hover{background:rgba(255,59,71,.14)}' +
    '.csHead .csMenuB{display:none!important}.csHead .csHBtn{font:600 15px/1 "Bricolage Condensed","Arial Narrow",Arial,sans-serif!important;color:#aab3bd!important;border:0!important;background:none!important;box-shadow:none!important;margin:0!important;min-width:0!important;width:auto!important}.csHead .csHBtn:hover{background:rgba(255,255,255,.07)!important}.csHead nav.csNav{display:flex!important;position:static!important;background:none!important;border:0!important;padding:0!important;margin:0!important}.csPanel{border-top:1px solid rgba(255,255,255,.06)}.csPanel[hidden]{display:none}.csPanelIn{max-width:1180px;margin:0 auto;padding:12px 18px 14px;box-sizing:border-box;font:15px/1.4 "Public Sans",system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '.csPanel .csMenu{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin:0 0 10px}.csPanel .csMenu a{padding:12px;border:1px solid #2c3139;border-radius:12px;color:#eef0f3!important;text-decoration:none!important;font:600 16px/1.1 "Bricolage Condensed","Arial Narrow",Arial,sans-serif}.csPanel .csMenu a[aria-current]{border-color:#ff3b47}' +
    '.csFind form{margin:0;display:flex;min-width:0}.csFind input{flex:1;min-width:0;min-height:48px;border-radius:12px;border:1px solid #353941;background:#121418;color:#eef0f3;padding:0 14px;font:16px "Public Sans",system-ui,sans-serif}.csFind input:focus{outline:2px solid #ff3b47;outline-offset:1px}' +
    '.csFindR{margin:8px 0 0;padding:0;list-style:none;border:1px solid #2c3139;border-radius:12px;overflow:hidden}.csFindR[hidden]{display:none}' +
    '.csFindR li+li{border-top:1px solid #23272e}.csFindR a{display:flex;gap:10px;align-items:baseline;padding:10px 12px;color:#eef0f3!important;text-decoration:none!important}.csFindR a:hover,.csFindR a.on{background:#1a1e24}' +
    '.csFindR i{font-style:normal;flex:0 0 auto;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#ff9f43;min-width:64px}.csFindR b{font-weight:600;overflow-wrap:anywhere}.csFindR span{color:#aab3bd;font-size:13px;overflow-wrap:anywhere}.csFindR p{margin:0;padding:10px 12px;color:#aab3bd;font-size:14px}' +
    '@media(max-width:1179px){.csHead nav.csNav{display:none!important}.csHead .csMenuB{display:inline-flex!important}}' +
    '@media(min-width:1180px){.csHead .csPanel .csMenu{display:none!important}}' +
    '@media(max-width:640px){.csHeadIn{padding:0 12px;gap:2px}.csHome span{font-size:16px}.csHBtn .t{display:none}.csCta{padding:0 12px;margin-left:4px}.csCta .t2{display:none}.csFindR a{flex-wrap:wrap;gap:2px 10px}}' +
    '@media(max-width:360px){.csHome img{display:none}}';
  var st = document.createElement('style'); st.id = 'csFindCss'; st.textContent = css; document.head.appendChild(st);
  var here = location.pathname.replace(/index\.html$/, '');
  var cur = function (u) { var x = u.replace(/index\.html$/, ''); return here === x || (x.length > 1 && x !== '/passes/' && here.indexOf(x) === 0 && x !== '/'); };
  var ICS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  var ICM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  var links = NAV.map(function (l) { return '<a href="' + l[0] + '"' + (cur(l[0]) ? ' aria-current="page"' : '') + '>' + l[1] + '</a>'; }).join('');
  var head = document.createElement('header'); head.className = 'csHead';
  head.innerHTML = '<div class="csHeadIn"><a class="csHome" href="/" aria-label="CurveScout home"><img src="/assets/curvescout-mark-transparent.png" alt="" width="30" height="28"><span>Curve<b>Scout</b></span></a>' +
    '<nav class="csNav" aria-label="Main">' + links + '</nav>' +
    '<button type="button" class="csHBtn csSearchB" aria-expanded="false" aria-controls="csPanel">' + ICS + '<span class="t">' + (de ? 'Suchen' : 'Search') + '</span></button>' +
    '<button type="button" class="csHBtn csMenuB" aria-expanded="false" aria-controls="csPanel" aria-label="' + (de ? 'Menü' : 'Menu') + '">' + ICM + '</button>' +
    '<a class="csCta" href="/#/">➜ <span class="t2">' + (de ? 'Tour planen' : 'Plan a ride') + '</span></a></div>' +
    '<div class="csPanel csFind" id="csPanel" hidden><div class="csPanelIn"><div class="csMenu">' + links + '</div>' +
    '<form role="search" action="/passes/status.html"><input type="search" name="q" placeholder="' + (de ? 'Pässe, Treffen, Länder suchen…' : 'Search passes, biker events, countries…') + '" aria-label="Search CurveScout" autocomplete="off" enterkeyhint="go"></form>' +
    '<ul class="csFindR" hidden aria-live="polite"></ul></div></div>';
  /* the page's own header goes; the one header takes the top of the page */
  [].forEach.call(document.querySelectorAll('body > header, header.top, header.cs-top, header.topline, header.tb'), function (h) { if (!h.closest('.csHead') && !h.closest('main article')) h.remove(); });
  document.body.insertBefore(head, document.body.firstChild);
  /* pages that draw their own header later (the road calendar) lose it the same way */
  try { var mo = new MutationObserver(function () { [].forEach.call(document.querySelectorAll('header.top, header.cs-top, header.topline, header.tb'), function (h) { if (!h.closest('main article')) h.remove(); }); }); mo.observe(document.body, { childList: true, subtree: true }); setTimeout(function () { mo.disconnect(); }, 15000); } catch (e) {}
  var nav = head, panel = head.querySelector('.csPanel'), sB = head.querySelector('.csSearchB'), mB = head.querySelector('.csMenuB');
  function openP(withSearch) { var open = panel.hidden || (withSearch && document.activeElement !== inp); panel.hidden = !open; sB.setAttribute('aria-expanded', String(open)); mB.setAttribute('aria-expanded', String(open));
    head.querySelector('.csMenu').style.display = withSearch ? 'none' : ''; if (open && withSearch) setTimeout(function () { inp.focus(); }, 30); }
  sB.addEventListener('click', function () { openP(true); }); mB.addEventListener('click', function () { openP(false); });
  document.addEventListener('keydown', function (e) { if (e.key === '/' && !/input|textarea|select/i.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); panel.hidden = true; openP(true); } });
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
    if (e.key === 'Escape') { inp.value = ''; show(); panel.hidden = true; sB.setAttribute('aria-expanded', 'false'); }
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); if (hits.length) location.href = hits[cur].u; });
})();
