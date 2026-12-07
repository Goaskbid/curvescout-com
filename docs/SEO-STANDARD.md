# CurveScout SEO and content standard (r125, 7 December 2026)

Enforced by `.github/scripts/site-gates.mjs` (gate numbers in brackets). Applies to every page a search engine may index.

## Indexable pages
- One canonical URL per page, pointing at itself; folder pages use the folder URL (`/read/at/`, not `/read/at/index.html`) [05, 17].
- Listed in the sitemap; nothing else is listed (no noindex, redirect, duplicate or 404 page) [07]. `build-sitemap.mjs`
  rebuilds the sitemap after every deploy from the pages' own robots and canonical tags.
- A title and a meta description of its own, unique across the site [08]; exactly one H1 [09]; at least 80 words of
  real text in the HTML itself, not added by JavaScript [10].
- `lang="en"`, German pages `lang="de"`; translated pairs carry hreflang both ways plus x-default [11]. German pages say
  plainly when a link leads to an English page; numbers use German separators there.
- Structured data parses, uses schema.org and only types that describe the page truthfully (WebSite, WebApplication,
  Organization, Person, BreadcrumbList, Dataset, Article, Place, ItemList, Event ...). Breadcrumbs point at real pages [12].
- Its own Open Graph image with size and alt text (`assets/og/`): country card for hubs, ride card for ride pages, pass
  card for pass pages, page card for the rest [18]. Every `<img>` has alt text [18]. Viewport tag [19].
- No template leftovers (`{{`, `${`, undefined, NaN, null), placeholders, working titles or doubled words [14, 15].

## Which ride pages are indexed (index rules r125)
Nothing is deleted. A ride that fails a rule stays in the planner and keeps its page with `noindex,follow`; the
decision and its reason are in `data/index/ride-quality.json`.
- Q1 a ride sold as a day out that needs more than 12 h of riding;
- Q2 a copy of another ride (start and end within 3 km, length within 5 %, 60 % of stops within 2 km) - canonical to the kept ride;
- Q3 the address names roads or places of which fewer than half appear on the page;
- Q4 none of the last three distinctive words of the address appears in the ride's name or its stop names;
- Q5 the page itself says the place in the ride's name is far off the route.
Place write-ups: P1 route point, P2 stop label only, P3 duplicate -> noindex (`data/index/place-quality.json`).
Ride pages carry a one-sentence context per stop and link the full place write-up; they never copy the full write-up.

## Counts
Every count comes from `data/index/site-counts.json` (definitions inside). Total ride inventory ("rides in the
planner") and the subset with a measured height profile are different numbers and are always named as such [13].

## Comparisons and claims
A comparison names its sources, the date they were read, and "Not verified" for anything not tested. No parity or
superiority claim without evidence. No fabricated weaknesses of other products.

## Robots and AI
Search engines and AI answer services may crawl; AI training crawlers are closed in robots.txt because legal.html
reserves training (TDM reservation). `/ops/`, `/docs/` and repository files are closed. Never promise crawler access
that robots.txt does not grant [06].

## Legacy URLs
Old URLs stay as one-hop redirect stubs (noindex, canonical to the target, meta refresh). A stub never points at another
stub [04].
