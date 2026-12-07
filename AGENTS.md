# AGENTS.md - rules for anyone (person or AI) who changes curvescout.com

Owner: Torsten Sauter. These rules are binding for every release. They may only be weakened with the owner's written
approval; record the approval in CHANGELOG.md.

## Before you change anything
1. Read docs/SEO-STANDARD.md (what a page must be) and docs/ANTI-REGRESSION.md (what must never break).
2. One source of truth for every count: `data/index/site-counts.json`. Never type a count into a page by hand; read it
   from the registry. A page that states another number fails the release.
3. Work on the full site, not a sample. Never report a local build as a production success.

## Every release
1. Build the release from the build scripts, never by hand-editing deployed files.
2. Run `node .github/scripts/site-gates.mjs <built-site>` on the complete built site (live files + release). All gates
   must pass. A failing gate is fixed at the cause, not silenced.
3. Run the browser tests (layout at 360/390/768/1280 px, planner, round trip, GPX import/export, ride page, pass page).
4. Keep the site under 945 MiB after the release (GitHub Pages budget; the upload job stops at 950 MiB). No file over
   10 MB. Each upload file under 25 MB. Never put workflow files in a release zip.
5. Bump the version in `sw.js` and `config.js` together (visitors must get the new version).
6. Add a dated entry to CHANGELOG.md: what changed, why, and the gate result.
7. Deliver: release zips (upload all parts in one go), report (.docx + .pdf) with the defect table and statuses,
   planner HTML, source zip, open items.

## After every deploy
The upload job runs `.github/scripts/pass-status.mjs`, which runs `.github/scripts/release-gate.mjs`: offline gates on
the deployed tree, missing release parts restarted, live check of curvescout.com, result in `ops/live-check.json`,
automatic revert only when the site itself is broken. Read `ops/live-check.json` before calling a release live.
Status words in reports: FIXED AND LIVE-VERIFIED, FIXED BUT NOT LIVE-VERIFIED, NOT FIXED, NOT APPLICABLE, BLOCKED.

## Never
- Delete rides or pages to make a number look better. Hold a page out of the index (noindex,follow) by a written rule.
- Claim a feature, a count, parity or superiority without evidence. Untested means "Not verified".
- Link goaskbid.com, parleymap.com, ticketfomo.com, starppl.com, captainleague.ch or solce.ch.
- Overlapping elements, horizontal scrolling, pages that do not start at the top, a page without back-to-top.
- Remove or narrow a working feature without the owner's agreement first.
