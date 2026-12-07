# CurveScout changelog (repository record)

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
