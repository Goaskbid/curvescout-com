# CurveScout changelog (repository record)

## r146 - 2026-12-12 - voices like Stoffknacker's; rules for Poland, Portugal, Norway

- Navigator and read-aloud use the best voice the device has (Premium, Enhanced, Siri or neural first - also when the phone calls them "Erweitert" or "amélioré"), with a calm, natural delivery and no pitch shift; read-aloud guides speak with a voice of their own gender. The studio voice stays one tap away and starts by itself only on reported Wi-Fi.
- Rules register: 17 countries, 35 rules (Poland, Portugal, Norway added). App version r146.

## r145 - 2026-12-12 - one header, navigator zoom and voices, pass map, fewer and stronger ride pages (CS-06)

- One header on every page: the app's mark and wordmark, the same links (Roadbooks, Best roads, Countries, Biker events, Pass status, All passes, Calendars, Rules), search behind one button, the red "Plan a ride" pill; on phones a menu. It replaces eight different page headers and the second row of tiles.
- Navigator map: pinch and zoom work again (a site-wide rule had switched off every touch on the navigator's map), and a zoom made with the fingers is kept while the map follows; the centre button returns to the automatic zoom.
- Pass status map: the map always moves to what the filters show; bigger dots with a finger-sized hit area; a dot opens a card and marks its row; a row shows its pass on the map; cards keep clear of the zoom buttons; chip colours match the dots.
- Studio voice (natural neural English voice on the phone) now also starts by itself where the browser does not report its connection (iPhones, desktop), never on reported mobile data or "save data".

- Voices: novelty and joke voices (Bad News, Organ, Cellos, Whisper, Albert ...) are now recognised by their system address and by their English, German and French names, in the navigator, its mixed-language picker and the read-aloud. On a phone set to German with no English voice downloaded, one of them could win and read the greeting in a slow, dark voice. When no proper voice is left, the phone's default voice for the language speaks.

- The top 3,000 rides (already offered to search engines, then the best of the release plan) carry their facts in the page itself: "How we know", "Rules on this ride" and the TouristTrip data - readable without scripts by search engines and AI crawlers.
- The weekly release offers only these 3,000; near-duplicates among them were dropped from the plan. All other rides stay reachable and in the app, held from search engines until enriched.
- ride-extra.js uses the written-in facts where present and adds the live rider services as before. App version r145.

## r144 - 2026-12-12 - rules register: Spain, Czechia, Slovakia, Hungary, Croatia

- /rules/ now covers 14 countries and 32 rules: Spain (AP tolls, hard shoulder in jams since 1 October 2026 on signed stretches at 30 km/h and not in Catalonia, gloves/shoes/hi-vis vest, radar warners banned), Czechia and Slovakia (no vignette for motorcycles), Hungary (D1M e-vignette 2026 prices), Croatia (distance toll, e-toll changeover).
- The ride-page box "Rules on this ride" picks the new countries up automatically. App version r144.

## r143 - 2026-12-12 - motorcycle rules by country (audit task CS-03)

- New page /rules/: vignettes and tolls, filtering in traffic, noise rules, speed-camera warners and other rider rules for Switzerland, Germany, Austria, France, Italy, Belgium, the Netherlands, the UK and Slovenia. Every rule names its source and the day it was checked; countries not yet checked say so instead of guessing.
- One data file (data/rules/riders.json) feeds the page and a new "Rules on this ride" box on every ride page, built from the countries the ride crosses.
- Linked from the guides hub, llms.txt and the core sitemap. App version r143.

## r142 - 12 December 2026
- Atlas on phones: the one-line key widened the whole page to almost 950 px, so the page slid sideways and the bottom
  bar ran off the screen. The key now scrolls inside its own line and the page stays put.
- Atlas: biker-event date pins no longer write over each other - a pin that would cover a sooner event waits until you
  zoom in. Cluster circles no longer grow past their own area, so neighbouring clusters do not pile up.
- Maps on ride, ranking, country, event and pass pages: numbered marks no longer sit on top of each other; a mark that
  would cover a lower number appears when you zoom in.
- Speed: compressed data files are no longer shadowed by a request for a plain twin that never exists - one failed
  request less for every road square, ride and height file a page loads.
- Road-status calendar: "Status not verified" and "No current official observation covers this instant" were robot
  language. Now: "No live report" and "No official live report right now - the season bar below shows when the road is
  usually open."
- Every ride page now tells search engines and AI assistants what it is: a schema.org TouristTrip with its stops in
  order (names and coordinates), distance, riding time and Curve Score - all taken from the ride record.

## r141 - 12 December 2026
- CurveScout Ride knows the road better. Besides hazard signs, level crossings, fords, speed bumps, gravel, road works,
  winter closures and speed limits, it now reads from OpenStreetMap and warns about: rough road (potholes and patches),
  cobbles and setts (slippery when wet), tram rails along or across the road, cattle grids, narrow roads, steep
  sections, and the usual traffic - rush hours on town arteries on weekday mornings and evenings, and busy pass roads on
  summer weekends. Usual traffic is said as "usual", never as live traffic.
- A road report for each stretch ahead, shown and spoken once in the rider's language ("Auf den nächsten 28 Kilometern:
  1,2 km Schotter, 3 Bodenschwellen, 1 Bahnübergang, Hauptverkehrszeit.").
- One language on screen too: the safety line under the map was English in German and French, and destinations showed
  the country in English ("Rapperswil, Switzerland"). Both now follow the rider's language.
- The start button that stays at the bottom of the planning screen now sits on its own solid band, so the status lines
  no longer show through around it while the page scrolls.
- Start intro: the drawn road and the photograph are never on screen together any more. The road draws on black and is
  gone before the photograph fades in; skipping removes the road at once. Before, the road could sit on the welcome
  photo for a moment and look like a road running off a cliff or across a field.
- Partner cards: under the photograph, a small map of the ride's stops (start and finish marked, numbered, with a scale)
  and the height profile with the highest point - drawn in the card, no map tiles loaded.
- robots.txt names the AI search and answer services explicitly (OpenAI search, ChatGPT on a user's request, Claude
  search and user requests, Perplexity) as allowed to read and link; model-training crawlers stay blocked as before.
- Every ride page says how we know: how the distance was measured, when the route was last checked, when the roadbook
  was reviewed, whether heights are measured or estimated, and the Curve Score with a link to how it is worked out.
- "Rider services along the way" on every ride page: the nearest fuel, motorcycle shop or workshop, tyre shop,
  motorcycle parking and charging point at each stop, with phone, website and map, from OpenStreetMap.

## r140 - 12 December 2026
- Public contact address is now info@curvescout.com everywhere: Impressum, privacy and rights pages, the app's legal
  page, the organisation data search engines read, humans.txt and security.txt. Nothing else changed there; the
  advertising set-up (ads.txt, publisher id) is untouched.
- Partner cards arrive filled: a photograph of the ride or pass (Wikimedia Commons, credited, chosen by the same filter
  as the app), the Curve Score, today's riding weather at the start or the top (MET Norway), and the pass state. A ride
  of the day when no ride is chosen; a new "around you" card with rides, passes and events in tabs; three sizes, light,
  dark or automatic, your own accent colour; an iframe version for builders that block scripts. Four new pages for
  hotels, tourism regions, event organisers and dealers, each with a live example and install steps for WordPress, Wix,
  Squarespace, Jimdo, Webflow and Shopify.
- See it before you copy it: the partner pages, the card maker and every "Put this on your website" box now show the live
  card inside a sample partner web page (browser frame, a hotel's page, light or dark), so a hotel or club sees exactly
  what their guests will get.
- CurveScout Ride: a turn instruction that interrupted a story could be swallowed by Safari and some Android phones (they
  drop speech that starts right after a cancel). It now waits a quarter second, and if the phone still does not start
  speaking, says it again. Downloaded Premium and Enhanced voices are now recognised and preferred; novelty voices never speak.
- CurveScout Ride speaks one language: English role words in ride and stop names ("warm-up", "Short Alpine") are not
  read out in German or French, and destination countries are said in the rider's language ("Rapperswil, Schweiz").
- "Follow the road": at the start and after every turn, when the next turn is more than 2.5 km away, the navigator says
  how far to follow the road ("Der Strasse 5 Kilometer folgen.") instead of staying silent for kilometres.
- Lane advice where the router knows the lanes: "In 700 Metern links abbiegen, linke Spur benutzen."
- Every mountain pass page now shows what is at the top: restaurants, cafes and huts within 2 km with their opening hours
  in plain words (open now, closes at, season), website, menu, phone and map; beds within 8 km; and biker hotels (places
  that say on the map or in their name that they welcome riders) within 30 km. From OpenStreetMap, nothing invented.
- Multi-day trips: hotels that welcome riders are marked and listed first for every night, with biker hotels within 25 km
  added when the town itself has none.
- Long rides: the hotel list at the evening checkpoints of a ride ("Somewhere to sleep") was never shown because two
  functions had the same name - fixed.
- Contacts as destinations on iPhone: paste an address copied in Contacts, or pick a contact card as before. Android
  keeps the direct contact picker.
- Read-aloud on ride pages uses the best voice on the device instead of the default one.
- Saved data sticks: a copy in IndexedDB (no 5 MB limit, survives a full localStorage), and the browser is asked to keep
  it permanently when you first save something of your own. Erase everything still erases everything.

## r139 - 8 December 2026
- Phones: the ride page blinked. Two parts of the page both wanted the place right under the ride's title - the map and
  the tab bar - and moved past each other twice a second; every move re-attached the map. The map now takes its place
  under the tab bar and stays there. A second loop (the nearby-places block rewriting the same text eight times a second)
  is gone too, and the Ride it now button's radar no longer pings and sweeps.

## r138 - 8 December 2026
- Ride page on phones: the tabs Overview, Roadbook, Briefing and Tools switched the part of the page below the map, the
  profile and the figures - a full screen down - so a tap changed nothing visible. A tap now goes straight to the start of
  the chosen part, right under the tab bar (Overview: the top of the ride with its map).
- Ride maps: the stop photographs no longer blink in. Each picture is loaded before it replaces the numbered dot, and the
  rotating pictures load the next one before they change, so there is never an empty frame; the same for pass summits.

## r137 - 8 December 2026
- Cover page: the shortcut tiles (Biker events, Pass status, Best roads, Countries) and the Open the Atlas / Quick tour
  links use the CurveScout display font like the main tiles; the Ride button's radar no longer pings and sweeps forever.
- Maps without blinking everywhere: in the planner too, the route and its marks appear together with the streets the
  first time a map opens. The find bar uses the site fonts.
- The display font everywhere: four old font rules sent bold display text (tiles, buttons, links) to the system font
  on the home page and to Barlow elsewhere; removed, so it is Bricolage Condensed throughout.
- New page scripts reach every visitor at once (the service worker asks the server first for them).
- No third-party raster tiles anywhere (legal rule r75): a browser without WebGL sees the marks on neutral ground.

## r136 - 8 December 2026
- Maps: nothing appears until the base map has drawn - then the map, the route and the numbered marks appear together
  (no marks blinking on an empty grey box); the same on the events calendar and the pass-status map. Ride pages read the
  planner's own ride files, so stop names on the map are the planner's; the r135 copy data/map (5.7 MB) is removed.
- Road network: the job works the regions it left out at the size limit - Finland (77 squares), the rest of Nord-Norge
  (54 squares) and Svalbard. The two Russian regions stay out: Russia is held for travel advice, like its rides.

## r135 - 8 December 2026
- A map on every content page: the page's own ride (route and numbered stops), pass or event in red, everything the page
  recommends - rides, passes, biker events - numbered in orange in page order, and on ride, pass and event pages the
  other passes and events nearby in grey. Rankings, country pages, roadbooks, ride pages, pass pages, event pages,
  calendars, guides and place write-ups. Data: data/map/r (rides, 256 small files), data/passes-today.json, data/events.json.
- Tidier buttons: the find bar is one aligned row of equal tiles (three columns on phones) lined up with the page text;
  the home screen shortcuts are four equal tiles in one row.
- Events calendar: the empty space under the map is gone (the hidden globe still took room); the buttons sit in a tidy
  grid on phones; event cards without underlined text.

## r134 - 8 December 2026
- Easier to find: biker events, pass status today, best roads and rides by country one tap from the home screen and in
  the top bar; a find bar under the header of every content page with the main destinations and one search box over
  passes (with today's state), biker events (live feed), countries, rankings, guides and roadbooks.
- Pass status today now covers all 388 passes worldwide, not only the 9 with a live feed: a live report where an open
  feed covers the pass, otherwise its usual season for the month in its own hemisphere (closed for winter, opening or
  closing now, in season, open with winter conditions, permits or controls), clearly labelled as the usual season.
  Filters by state and country, search, near me and a map. Every pass page shows the same line; data/passes-today.json
  carries it for the app and the search.

## r133 - 7 December 2026
- One click to put CurveScout on another website: every ride, pass, event and country-events page has a prominent
  "Put this on your website" box (button copies the card code, three-step explainer); the calendar and partner pages
  lead with the same. Cards and feeds carry the copyright line; the Cloudflare headers add the TDM reservation.

## r132 - 7 December 2026
- Partner cards: no coordinates to type any more - find your place by address, hotel or town (Photon, OpenStreetMap
  data) or tap it on the map and drag the pin.

## r132 - 7 December 2026
- Partner cards: no coordinates to type any more - find your place by address, hotel or town (Photon, OpenStreetMap
  data) or tap it on the map and drag the pin.

## r131 - 7 December 2026 (audit of r129/r130)
- Event photographs: the r130 matcher accepted a single word inside another ("Africa Eco Race" got photographs of
  African elephants, "24 Heures Motos" a 1957 car race, "8 Hours of Spa" a film logo). Now every significant word of
  the event name must be a whole word of the file title, car and animal pictures are refused, and every stored picture
  is re-checked on every run (failing ones deleted); gate 23 checks the same rule.
- 39 events linked to an aggregator home page instead of the event: link removed, the page says no official site is on
  file yet. Canadian show dates 2027 (Moto Canada tour), Erzbergrodeo, Romaniacs, European H.O.G. Rally (Biograd na
  Moru), Goodwood Festival of Speed and Revival added with sources; Hamburg Harley Days replaced by Hamburg Bike Days;
  Edmonton show not on the 2027 tour; duplicate H.O.G. rally removed.

## r130 - 7 December 2026 (includes r129)
- Championship rounds 2027 with sources: MotoGP 22, WorldSBK 12, MXGP 20, AMA Supercross 17, AMA Pro Motocross 11,
  British Superbike 11, MotoAmerica 10, Endurance World Championship 4; rounds dropped from 2027 marked.
- Every event is tagged with its make (Harley-Davidson, Ducati, BMW ...), kind of racing (MotoGP, Superbike, Speedway,
  Motocross, road racing on public roads ...) and scene (classic, custom, scooters, adventure); filters for all three.
- Up to three rotating photographs and a freely licensed logo per event (Wikimedia Commons, credited); the map poster
  fills in where Commons has fewer.
- Map and globe on the calendar and country pages; "Near me" (planner start or browser location, kept on the device)
  highlights events within 300 km, with distances; a pulsing ring marks events on now or within six weeks, also on the
  atlas and the app globe; the app home shows "Near you and soon".
- Biker events calendar rebuilt from one source, data/events/master.json (471 event series, 51 countries). Every event
  has its own page (events/e/<id>.html) with the dates, the place, the type, the organiser and contact, a photograph
  where a freely licensed one exists (credit and licence under it), the best rides and the passes nearby, an
  add-to-calendar button and a card organisers can embed. The calendar (events/) lists the next twelve months in a
  filterable table, with the next six weeks on top; country pages and the German DACH page follow the same data.
- 2027 dates researched and entered with their source: all 22 MotoGP rounds, all 12 WorldSBK rounds (Valencia, Misano
  and Shanghai added), Dakar (now Portugal to Morocco), Pre-TT Classic, December toy runs and more. BMW Motorrad Days
  2027 (cancelled) and the rounds not on the 2027 calendars are marked so. Duplicates merged, wrong types and two wrong
  locations corrected; 33 series whose source gave two different months now say both.
- Always current: .github/scripts/events-build.mjs runs every three hours in the pass-feed job with today's date, so a
  past edition never shows as the next one; it fetches event photographs from Wikimedia Commons (licence-checked, 20 MiB
  cap) and stages the changes. The app reads the fresh feed at start, so map and globe follow the calendar too.
- Map and globe: biker events of the next months on the atlas (switch in the corner) and on the globe (layer "Biker
  events"); pins open the event page.
- Partners: /partners/ with free embeddable cards (best rides near a place, events near a place, passes nearby, one
  event; embed/cs.js, no cookies), an open calendar feed (events/curvescout-events.ics) and JSON feeds.
- Gate 23 (events): no past date offered, no held country, table and feed agree, event pages complete, photographs
  credited and within budget, and the rebuild not older than two days.

## r130 - 7 December 2026 (includes r129)
- Championship rounds 2027 with sources: MotoGP 22, WorldSBK 12, MXGP 20, AMA Supercross 17, AMA Pro Motocross 11,
  British Superbike 11, MotoAmerica 10, Endurance World Championship 4; rounds dropped from 2027 marked.
- Every event is tagged with its make (Harley-Davidson, Ducati, BMW ...), kind of racing (MotoGP, Superbike, Speedway,
  Motocross, road racing on public roads ...) and scene (classic, custom, scooters, adventure); filters for all three.
- Up to three rotating photographs and a freely licensed logo per event (Wikimedia Commons, credited); the map poster
  fills in where Commons has fewer.
- Map and globe on the calendar and country pages; "Near me" (planner start or browser location, kept on the device)
  highlights events within 300 km, with distances; a pulsing ring marks events on now or within six weeks, also on the
  atlas and the app globe; the app home shows "Near you and soon".
- Biker events calendar rebuilt from one source, data/events/master.json (471 event series, 51 countries). Every event
  has its own page (events/e/<id>.html) with the dates, the place, the type, the organiser and contact, a photograph
  where a freely licensed one exists (credit and licence under it), the best rides and the passes nearby, an
  add-to-calendar button and a card organisers can embed. The calendar (events/) lists the next twelve months in a
  filterable table, with the next six weeks on top; country pages and the German DACH page follow the same data.
- 2027 dates researched and entered with their source: all 22 MotoGP rounds, all 12 WorldSBK rounds (Valencia, Misano
  and Shanghai added), Dakar (now Portugal to Morocco), Pre-TT Classic, December toy runs and more. BMW Motorrad Days
  2027 (cancelled) and the rounds not on the 2027 calendars are marked so. Duplicates merged, wrong types and two wrong
  locations corrected; 33 series whose source gave two different months now say both.
- Always current: .github/scripts/events-build.mjs runs every three hours in the pass-feed job with today's date, so a
  past edition never shows as the next one; it fetches event photographs from Wikimedia Commons (licence-checked, 20 MiB
  cap) and stages the changes. The app reads the fresh feed at start, so map and globe follow the calendar too.
- Map and globe: biker events of the next months on the atlas (switch in the corner) and on the globe (layer "Biker
  events"); pins open the event page.
- Partners: /partners/ with free embeddable cards (best rides near a place, events near a place, passes nearby, one
  event; embed/cs.js, no cookies), an open calendar feed (events/curvescout-events.ics) and JSON feeds.
- Gate 23 (events): no past date offered, no held country, table and feed agree, event pages complete, photographs
  credited and within budget, and the rebuild not older than two days.

## r128 - 7 December 2026
- 20 rides whose stored road took a car-carrying train instead of a road (BLS Autoverlad Brig-Iselle, Autoverlad
  Furka, Le Shuttle) are held out of the planner and out of search until they are re-routed over the road: among them
  "Simplon Pass Road" and "Valais Glacier Weekend". Lists that offered held rides (pass pages, ride lists, German pages,
  rankings, best-rides download) no longer do. Gate 22 checks both rules on every release.
- Rides with a real ferry crossing (Orkney) stay; their pages name the ferry.
- Quality rules Q1-Q5 run again on every release: 21 rides the weekly release offered today failed them (misleading
  addresses, one duplicate) and are held back again.
- Weekly release (Mondays): it could have re-offered rides that are held on purpose (632 held rides and 30 quality
  holds were still in its plan); it now skips every ride in the route flags or the quality decisions.
- App footer: the group heading said "Thursday Ride" although it is paused; it now says "Your week" (the personal pick of the week stays).

## r127 - 7 December 2026
Supersedes r126 (never uploaded); contains all of it.
- Thursday Ride paused (owner: dormant until it is excellent and has social media accounts): every edition noindex and
  unlinked, /thursday.html noindex with a short note, no footer link in the app, no Thursday line on ride pages. The
  publisher keeps it paused while data/thursday.json says "dormant": true; gate 21 checks it.
- Planner: rides that start in Russia, Belarus, Ukraine, Lebanon, the Palestinian territories, Iraq, Iran and Afghanistan
  (Israel stays: owner 7 Dec 2026, most of it can be visited) are held as well (whole-country advice against travel by the Swiss FDFA or the German Federal Foreign
  Office, checked 7 Dec 2026); their pages and the Russia hub are noindex, rankings and the best-rides file rebuilt.

- Deploy: when GitHub saves a multi-file upload as several commits, an extra upload run could start from an older
  commit, deploy the same parts again and fail on the status file (run #103 - the live site was not affected). The
  status files now merge (.gitattributes) and the clean-up step repairs such a run before it commits.

## r126 - 7 December 2026
- Phone stability: on-phone routing kept every road-network square it ever loaded (two workers on phones, no limit
  inside a trip), so a multi-day trip pushed the page to about 950 MB and Safari on iPhone killed it ("A problem
  repeatedly occurred"). Now: one routing worker on phones, jobs one after another, a worker that has loaded more than
  2.5 MB of road squares is retired after its job, and a single stretch longer than 450 km is not routed on the phone.
  Measured with an iPhone profile on a 10-day trip: peak 951 MB -> 585 MB, same roads drawn; router test 23/23.
- Deploy: the post-deploy gate deploys release parts that GitHub saved as separate commits at once, rebuilds and
  publishes the sitemap itself, and runs after the pass status page is drawn (the page keeps its share image).
- Thursday Ride: editions are published by date (an edition before its Thursday is noindex and not linked); eight new
  editions to 1 April 2027; full page titles; notes signed "CurveScout ride notes" (no invented scout names); "3 h  in
  the saddle" double spaces removed. Gate 21 checks it.
- Planner (r126 part): 201 rides that start in North Korea, Yemen, Syria, Mali, Niger, Burkina Faso and the Central African Republic
  are held (owner go-ahead): 22,580 rides in 127 countries, stated on every page.
- Ride pages: the one-sentence stop context (B4) on every ride page, not only the indexed ones.

## r125 - 7 December 2026
Owner mandate of 7 December 2026 (site integrity, SEO repair, permanent release gates).
- One count registry (`data/index/site-counts.json`, schema 2) with definitions; country hubs, sources page, validation
  page and press kit state its numbers; the subset with a measured height profile is named separately.
- Ride index rules Q1-Q5: 113 ride pages held out of the index with a written reason (`data/index/ride-quality.json`);
  nothing deleted, every ride stays in the planner. Sentences that claimed a road the ride does not ride removed.
- Place write-up rules P1-P3: 216 write-ups held out of the index (`data/index/place-quality.json`).
- Ride pages listed for search engines: one sentence of context per stop and a link to the full write-up (B4).
- Thursday Ride #5 and #11 rewritten to match their routes (they described Clarence Drive and Bainskloof, which the
  re-routed rides do not reach).
- Open Graph cards for every country hub, indexable ride, pass page and main page.
- New pages: /compare/ (CurveScout next to Kurviger, calimoto, REVER and Scenic, sources read 7 Dec 2026, "Not
  verified" where untested) and /facts.html (key facts, sources, methodology, citation, release checks).
- German pages: German number format, a note that ride pages are in English, links to English pages marked; pass
  names with their proper letters (Bielerhöhe, Brünig, Flüela, Splügen ...) on every page.
- Legacy: redirect chains removed, /calendar/ is its own hub, folder canonicals unified, /ops/ closed in robots.txt.
- Gates: `.github/scripts/site-gates.mjs` (21 gates) and `.github/scripts/release-gate.mjs` (post-deploy, live check,
  guarded rollback) added; AGENTS.md, docs/SEO-STANDARD.md, docs/ANTI-REGRESSION.md added.
