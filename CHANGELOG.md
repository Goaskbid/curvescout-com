# CurveScout changelog (repository record)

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
