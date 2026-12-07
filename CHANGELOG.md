# CurveScout changelog (repository record)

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
- Planner: 201 rides that start in North Korea, Yemen, Syria, Mali, Niger, Burkina Faso and the Central African Republic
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
