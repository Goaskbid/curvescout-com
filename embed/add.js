/*! (c) 2026 CurveScout - Torsten Sauter, Meilen, Switzerland. All rights reserved. https://curvescout.com/legal.html#use
 * "Put this on your website" - one click copies a self-updating CurveScout card for the page the visitor is on
 * (a ride, a pass, an event, a country's events). r133. No cookies, nothing stored. */
(function () {
  'use strict';
  if (document.querySelector('.csAdd')) return;
  var B = 'https://curvescout.com', p = location.pathname, m, kind = null, attr = '', what = '', link = B + p;
  if ((m = p.match(/^\/rides\/([^\/]+)\.html$/)) && !/^motorcycle-roads-/.test(m[1])) { kind = 'ride'; attr = ' data-ride="' + m[1] + '"'; what = 'this ride'; }
  else if ((m = p.match(/^\/passes\/([^\/]+)\.html$/)) && !/^(index|status)$/.test(m[1])) { kind = 'pass'; attr = ' data-pass="' + m[1] + '"'; what = 'this pass'; }
  else if ((m = p.match(/^\/events\/e\/([^\/]+)\.html$/))) { kind = 'event'; attr = ' data-event="' + m[1] + '"'; what = 'this event'; }
  else if ((m = p.match(/^\/events\/([a-z-]+)\.html$/)) && document.getElementById('evApp')) { var sc = (document.getElementById('evApp').getAttribute('data-scope') || '').replace('cc:', ''); if (sc) { kind = 'events-country'; attr = ' data-cc="' + sc + '"'; what = 'the next biker events in this country'; } }
  if (!kind) return;
  var h1 = document.querySelector('h1'), name = h1 ? h1.textContent.trim() : 'CurveScout';
  var code = '<div class="curvescout-embed" data-type="' + kind + '"' + attr + '><a href="' + link + '">' + name.replace(/[<>&"]/g, '') + ' - on CurveScout</a></div>\n<script src="' + B + '/embed/cs.js" async></script>';
  var css = '.csAdd{margin:28px 0;padding:18px 20px;border:2px solid #e11b2b;border-radius:14px;background:rgba(225,27,43,.07);max-width:100%;box-sizing:border-box}' +
    '.csAdd h2{margin:0 0 6px;font-size:21px;line-height:1.25}.csAdd p{margin:0 0 12px;font-size:15px;line-height:1.5}.csAdd ol{margin:0 0 14px;padding-left:20px;font-size:15px;line-height:1.5}' +
    '.csAddBtn{display:inline-flex;align-items:center;gap:8px;min-height:52px;padding:0 22px;border:0;border-radius:12px;background:#e11b2b;color:#fff;font:inherit;font-size:17px;font-weight:700;cursor:pointer}' +
    '.csAddBtn:focus-visible{outline:3px solid #fff;outline-offset:2px}.csAdd .csAddOk{display:block;margin-top:8px;font-weight:600;color:#2fbf71;min-height:1.4em}' +
    '.csAdd details{margin-top:10px;font-size:14px}.csAdd pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.4 ui-monospace,Menlo,Consolas,monospace;padding:8px;border-radius:8px;background:rgba(0,0,0,.35);margin:8px 0 0}' +
    '.csAdd a.csAddMore{font-size:14px}.csAddPrev{margin:4px 0 14px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var box = document.createElement('section'); box.className = 'csAdd'; box.setAttribute('aria-label', 'Put ' + what + ' on your website');
  box.innerHTML = '<h2>Put ' + what + ' on your website</h2>' +
    '<p>Hotels, clubs, organisers and rental shops: show your guests ' + what + ' with a small card that keeps itself up to date. Free, no account, no cookies.</p>' +
    '<div class="csAddPrev"></div>' +
    '<ol><li>Click the button - the code is copied.</li><li>In your website editor, add an HTML or embed block (WordPress: "Custom HTML", Wix: "Embed code", Squarespace: "Code", Jimdo: "Widget/HTML").</li><li>Paste and save. Done.</li></ol>' +
    '<button type="button" class="csAddBtn">📋 Copy the code for my website</button><span class="csAddOk" role="status" aria-live="polite"></span>' +
    '<details><summary>Show the code</summary><pre></pre></details>' +
    '<p style="margin-top:10px"><a class="csAddMore" href="/partners/">More cards: rides, events and passes near your address →</a></p>';
  box.querySelector('pre').textContent = code;
  /* r140: the live card inside a partner's page, so the visitor sees what they get before they copy anything */
  var prev = box.querySelector('.csAddPrev'), cardHtml = '<div class="curvescout-embed" data-type="' + kind + '"' + attr + '><a href="' + link + '">Rides by CurveScout</a></div>';
  function showPrev() { try { window.CSFrame.mount(prev, cardHtml, kind); } catch (e) {} }
  if (window.CSFrame) showPrev(); else { var fs = document.createElement('script'); fs.src = '/embed/frame.js'; fs.async = true; fs.onload = showPrev; document.head.appendChild(fs); }
  var ok = box.querySelector('.csAddOk');
  box.querySelector('.csAddBtn').addEventListener('click', function () {
    var done = function () { ok.textContent = '✓ Copied - now paste it into your website.'; };
    try { navigator.clipboard.writeText(code).then(done, fallback); } catch (e) { fallback(); }
    function fallback() { var t = document.createElement('textarea'); t.value = code; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '-1000px'; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { ok.textContent = 'Select the code below and copy it.'; box.querySelector('details').open = true; } document.body.removeChild(t); }
  });
  /* inside the page's main content; where a page has no <main>, just above the footer, centred like the text */
  var main = document.querySelector('main'), foot = document.querySelector('footer');
  if (main) main.appendChild(box);
  else { box.style.maxWidth = '760px'; box.style.width = 'calc(100% - 32px)'; box.style.margin = '28px auto'; if (foot && foot.parentNode) foot.parentNode.insertBefore(box, foot); else document.body.appendChild(box); }
})();
