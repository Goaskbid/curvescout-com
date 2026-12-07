/* CurveScout live pass status - run by .github/workflows/cs-upload.yml every 6 hours and after each deploy, until the
 * Cloudflare scheduled job (cloudflare/passes-cron.mjs, every 3 hours) takes over (no keys, no accounts).
 * Source: Open Data Hub DATEX II feed (NOI Techpark / Autonomous Province of Bozen/Bolzano, South Tyrol), open data.
 * Reads every provider the feed lists, keeps road closures and restrictions, matches them to the passes in
 * data/passes.json by distance (4 km of the summit) or by name, and writes data/live/passes.json. The file is rewritten
 * only when the reported status changes, so an unchanged feed makes no commit and no Pages rebuild.
 * usage: node .github/scripts/pass-status.mjs [--dry] */
import fs from 'node:fs';
import { collect, records, match } from './pass-core.mjs';
import { renderAndStage } from './pass-page.mjs';   /* r88: the crawlable status page, staged with the feed */
export { records, match };
const OUT = 'data/live/passes.json', DRY = process.argv.includes('--dry');
/* r61: when the feed cannot be read, say so in the file (no live claims, coverage empty) - only when that changes */
function writeState(body) {
  let old = null; try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) {}
  const strip = o => JSON.stringify({ ...o, updated: undefined });
  if (old && strip(old) === strip(body)) { console.log('unchanged'); return; }
  if (DRY) { console.log(JSON.stringify(body).slice(0, 400)); return; }
  fs.mkdirSync('data/live', { recursive: true }); fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), ...body }, null, 1)); console.log('written');
}
const down = why => writeState({ feed: 'unavailable', reason: why, sources: [], coverage: [], passes: {} });
async function main() {
  /* r69: never write while a site upload is waiting to be deployed. The autopilot's upload run and this job start on the
     same push; if this one saved first, the deploy could not save and was lost (r65, r66, r68). The pass status is
     simply refreshed on the next run, after the deploy. */
  const waiting = fs.readdirSync('.').filter(f => /\.zip$/i.test(f)).concat(fs.existsSync('inbox') ? fs.readdirSync('inbox').filter(f => /\.zip$/i.test(f)) : []);
  /* r125: post-deploy release gate (parts left behind, sitemap, offline gates, live check, guarded rollback). It runs
     first when release parts are still waiting (it deploys them), otherwise after the status page is rendered. */
  const gate = async () => { if (!DRY) { try { await (await import('./release-gate.mjs')).run(); } catch (e) { console.log('release gate not run:', String(e && e.message || e).slice(0, 160)); } } };
  const zipsNow = () => fs.readdirSync('.').filter(f => /\.zip$/i.test(f) && !/roads/i.test(f)).length;
  if (zipsNow()) await gate();
  if (waiting.length) { console.log('site upload waiting (' + waiting.join(', ') + '): pass status left unchanged this run'); return; }
  const passes = JSON.parse(fs.readFileSync('data/passes.json', 'utf8')).passes || [];
  writeState(await collect(passes));
  if (!DRY) { try { console.log('status page', JSON.stringify(renderAndStage('.'))); } catch (e) { console.log('status page skipped:', String(e && e.message || e).slice(0, 160)); } }
  if (!DRY) { try { (await import('./thursday-publish.mjs')).publish('.', { stage: true }); } catch (e) { console.log('thursday publish skipped:', String(e && e.message || e).slice(0, 160)); } }   /* r126 */
  await gate();
  /* r129/r133: photographs for the events calendar after the release gate (the gate already rebuilt the calendar pages);
     a time limit keeps a slow Commons from delaying the job */
  if (!DRY) { try { console.log('events', JSON.stringify(await Promise.race([(await import('./events-build.mjs')).build('.', { withPhotos: true, stage: true }), new Promise(r => setTimeout(() => r('photo step stopped after 4 minutes'), 240000).unref())]))); } catch (e) { console.log('events rebuild skipped:', String(e && e.message || e).slice(0, 160)); } }
  if (!DRY) { try { (await import('./roads-watchdog.mjs')).watch(); } catch (e) { console.log('road-job watchdog not loaded:', String(e && e.message || e).slice(0, 120)); } }   /* r91 */
}
if (import.meta.url === 'file://' + process.argv[1]) main();
