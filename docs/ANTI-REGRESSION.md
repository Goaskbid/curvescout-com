# CurveScout anti-regression suite (r125, 7 December 2026)

A release is packaged only when every gate passes on the complete built site. The deploy job runs the gates again on
the deployed tree and checks the live site (`release-gate.mjs`, result in `ops/live-check.json`). A gate may be
changed only to make it stricter, or with the owner's written approval recorded in CHANGELOG.md.

| # | Gate | Where | What fails the release |
|---|------|-------|------------------------|
| 1 | Build | site-gates 01 | a core file missing; sw.js and config.js versions differ |
| 2 | URL patterns | site-gates 02 | page file names not lower-case ascii, double extensions, `--` |
| 3 | HTTP status | release-gate live | key pages, app, service worker, robots, sitemap not 200; unknown page not 404 |
| 4 | Internal links | site-gates 04 | a link from an indexable page to a missing page; a redirect to a missing page or to another redirect |
| 5 | Canonicals | site-gates 05 | an indexable page whose canonical is not itself; a canonical pointing nowhere |
| 6 | Robots | site-gates 06 | robots.txt closing the site, missing sitemap line, /ops/ open, training crawlers open |
| 7 | Sitemap | site-gates 07 | a listed URL missing, noindex or listed twice; an indexable page or the homepage not listed |
| 8 | Metadata | site-gates 08 | missing, short or duplicated title or description |
| 9 | H1 | site-gates 09 | not exactly one H1 |
| 10 | Server-rendered content | site-gates 10 | fewer than 80 words in the page's own HTML |
| 11 | Language | site-gates 11 | wrong `lang`; hreflang without a link back |
| 12 | Structured data | site-gates 12 | JSON-LD that does not parse, unknown types, breadcrumbs to missing pages |
| 13 | Count consistency | site-gates 13 | a page stating a ride, country or pass count other than the registry's |
| 14 | Empty template variables | site-gates 14 | `{{`, `${`, undefined, NaN, null, [object Object] in visible text |
| 15 | Placeholders | site-gates 15 | lorem ipsum, TODO/TBD/FIXME, working titles, "Near Near", doubled words |
| 16 | Dev exposure | site-gates 16 | localhost, 127.0.0.1, debugger, dev panels in shipped files |
| 17 | Duplicate URLs | site-gates 17 | two indexable pages with one canonical; `x.html` and `x/index.html` both indexable |
| 18 | Images and assets | site-gates 18 | missing og:image or its file; `<img>` without alt |
| 19 | Mobile layout | site-gates 19 + browser test | no viewport tag; horizontal scroll or overlap at 360/390/768/1280 px |
| 20 | App functionality | browser tests | planner, ride, round trip, GPX import and export, pass page, navigator start |
| 21 | Thursday Ride | site-gates 21 | an edition indexable or linked before its date |
| 22 | Planner integrity | site-gates 22 | a ride in the planner that takes a car-carrying train; an indexable list that offers a held ride |
| 22b | Phone memory | browser test (iPhone profile) | a 10-day trip pushing the page above 700 MB |
| 23 | Performance and budget | site-gates 20 + Lighthouse | site over 945 MiB, a file over 10 MB, an indexable HTML over 400 KB, render-blocking script in head |
| 24 | Events calendar | site-gates 23 | a past date offered as the next edition; an event in a held country; calendar table and feed disagree; an event page without heading or canonical; a photograph without licence and credit or over the 12 MiB cap; the calendar not rebuilt for two days |
| 25 | Find bar and pass status | site-gates 25 | the pass status page or data/passes-today.json not covering every pass in data/passes.json; a pass shown as open in a month its usual season says it is closed; the find bar, its index or the home shortcuts missing |
| 26 | Maps on content pages | site-gates 25 | the ride map files missing or not covering every ride page; the find bar no longer loading the map; a hub page recommending more than 12 rides without their positions |
| 24 | Events calendar | site-gates 23 | a past date offered as the next edition; an event in a held country; calendar table and feed disagree; an event page without heading or canonical; a photograph without licence and credit or over the 12 MiB cap; the calendar not rebuilt for two days |

Browser tests and Lighthouse run before packaging (they need a browser); their results go into the release report.
Content rules that the gates check are described in docs/SEO-STANDARD.md.
