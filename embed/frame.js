/*! (c) 2026 CurveScout. https://curvescout.com/legal.html#use
 * r140 (owner 12 Dec 2026: "show how the widget looks on the partner website - elegant, adds value, induces clicks"):
 * a partner's web page drawn around the live CurveScout card - browser frame, a neutral "your hotel" page, the real card
 * in it. Used by the partner pages, the card maker and the "Put this on your website" box. No cookies, nothing stored. */
(function () {
  'use strict';
  if (window.CSFrame) return;
  var CSS = '.csFr{max-width:820px;margin:14px 0 10px;border-radius:14px;overflow:hidden;background:#fff;color:#22262b;box-shadow:0 1px 2px rgba(0,0,0,.12),0 18px 44px -18px rgba(0,0,0,.55);font:15px/1.5 Georgia,"Times New Roman",serif;text-align:left}' +
    '.csFrBar{display:flex;align-items:center;gap:6px;padding:9px 12px;background:#e9ebee;border-bottom:1px solid #d6d9dd}.csFrBar i{width:11px;height:11px;border-radius:50%;background:#ff5f57;flex:0 0 11px}.csFrBar i+i{background:#febc2e}.csFrBar i+i+i{background:#28c840}' +
    '.csFrBar span{flex:1;min-width:0;margin-left:8px;padding:4px 12px;border-radius:999px;background:#fff;color:#5b6470;font:12px/1.3 system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.csFrNav{display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px;padding:14px 20px;border-bottom:1px solid #eee4d6;background:#fbf7f0}.csFrNav b{font-size:19px;letter-spacing:.02em;margin-right:auto;color:#3b2f22}.csFrNav span{font:13px/1 system-ui,sans-serif;color:#6b5d4c}.csFrNav span.on{color:#3b2f22;font-weight:700;border-bottom:2px solid #c08a3e;padding-bottom:3px}' +
    '.csFrBody{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:22px;padding:22px 20px 24px;background:#fbf7f0}.csFrTxt h4{margin:0 0 8px;font-size:22px;line-height:1.2;color:#2a2118;font-weight:700}.csFrTxt p{margin:0 0 10px;color:#4a4036;font-size:15px}' +
    '.csFrTxt ul{margin:0;padding:0;list-style:none;font:13px/1.4 system-ui,sans-serif;color:#5f5244}.csFrTxt li{padding:5px 0;border-top:1px dashed #e3d6c4}.csFrTxt li:before{content:"\\2713";color:#c08a3e;font-weight:700;margin-right:8px}' +
    '.csFrCard{min-width:0}.csFrCap{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:0 0 4px;font:13px/1.4 system-ui,sans-serif;opacity:.85}.csFrCap b{padding:3px 9px;border-radius:999px;background:#e11b2b;color:#fff;font-size:11px;letter-spacing:.06em;text-transform:uppercase}' +
    '.csFr.d{background:#121417;color:#e8e6e3}.csFr.d .csFrBar{background:#24272c;border-color:#2f3339}.csFr.d .csFrBar span{background:#16181b;color:#9aa1aa}.csFr.d .csFrNav,.csFr.d .csFrBody{background:#17191d;border-color:#2a2d33}.csFr.d .csFrNav b,.csFr.d .csFrTxt h4,.csFr.d .csFrNav span.on{color:#f1ede6}.csFr.d .csFrNav span,.csFr.d .csFrTxt p,.csFr.d .csFrTxt ul{color:#b9b2a7}.csFr.d .csFrTxt li{border-color:#33363c}' +
    '.csFrWrap{container-type:inline-size}@container (max-width:620px){.csFrBody{grid-template-columns:1fr;gap:16px;padding:18px 14px 20px}.csFrNav span:not(.on){display:none}.csFrTxt h4{font-size:19px}}';
  var TXT = {
    ride: ['Ride from our door', 'Lockable garage for twenty bikes, a drying room for wet kit and breakfast from half past six. This is the ride our guests talk about at dinner - with today\'s weather at the start:'],
    pass: ['The pass up the road', 'Ten minutes from the hotel the road starts to climb. Before you set off, check whether it is open today and what the weather is doing at the top:'],
    event: ['Coming up near us', 'Book early for the big weekends - riders come from all over Europe. The next dates, always current:'],
    'events-country': ['Biker events this season', 'Our guests plan their trips around these weekends. The list updates itself:'],
    'events-near': ['Biker events nearby', 'Our guests plan their trips around these weekends. The list updates itself:'],
    around: ['Motorcycling from here', 'Garage, drying room, early breakfast - and the roads. Best rides, passes open today and the next events around us:'],
    'rides-near': ['Rides from our door', 'Our favourite loops start right here. Scored for curves, with distance and the weather now:'],
    'passes-near': ['Mountain passes today', 'Open or closed - check before you leave the garage:']
  };
  function css() { if (document.getElementById('csFrCss')) return; var s = document.createElement('style'); s.id = 'csFrCss'; s.textContent = CSS; document.head.appendChild(s); }
  /* card: the <div class="curvescout-embed" ...> markup; type: its data-type */
  function html(card, type, dark) { var t = TXT[type] || TXT.around;
    return '<div class="csFrWrap"><figure class="csFr' + (dark ? ' d' : '') + '" aria-label="Preview: the card on a partner’s website"><div class="csFrBar" aria-hidden="true"><i></i><i></i><i></i><span>your-hotel.example/motorcycling</span></div>' +
      '<div class="csFrNav" aria-hidden="true"><b>Your Hotel</b><span>Rooms</span><span class="on">Riders welcome</span><span>Getting here</span><span>Book</span></div>' +
      '<div class="csFrBody"><div class="csFrTxt"><h4>' + t[0] + '</h4><p>' + t[1] + '</p><ul><li>Updates itself every day</li><li>Free - no account, no cookies</li><li>Fits your colours and fonts</li></ul></div><div class="csFrCard">' + card + '</div></div></figure></div>'; }
  function mount(el, card, type, dark) { css(); el.innerHTML = html(card, type, dark);
    if (window.CurveScoutCards) window.CurveScoutCards.refresh();
    else if (!document.querySelector('script[src$="/embed/cs.js"]')) { var s = document.createElement('script'); s.src = '/embed/cs.js'; s.async = true; document.head.appendChild(s); } }
  window.CSFrame = { css: css, html: html, mount: mount };
  /* pages can ask for frames declaratively: <div class="csFrameMount" data-type="around" data-card="(card markup)"> */
  function auto() { [].forEach.call(document.querySelectorAll('.csFrameMount:not([data-done])'), function (e) { e.setAttribute('data-done', '1'); mount(e, e.getAttribute('data-card'), e.getAttribute('data-type'), e.hasAttribute('data-dark')); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
