// Downloads that fail (2026-12-22). Every 3D model was asked for once: one dropped request at start left the field or your robot out until the
// page was reloaded, behind a loading screen that waited 60 s and said nothing. Now a dropped or refused download is tried again; if it never comes the
// loading screen says what is missing. In the robot menu the newest choice wins (a slow robot picked first used to swap itself in later, over the
// one picked after it), and a robot that cannot be loaded says so instead of "Loading…" for ever.
//   node tests/loadretry.mjs <dist>
import { chromium } from 'playwright';
import { serveSite } from './support/static-site.mjs';
const SITE = await serveSite(process.argv[2] || 'dist'), VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
/* rule(file, nth request) -> 'drop' | 'refuse' | milliseconds to wait | nothing */
async function open(rule) { const ctx = await b.newContext({ viewport: { width: 1000, height: 600 } }), seen = {};
  await ctx.route('**/*', async r => { const u = r.request().url(); if (/\/api\//.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"rooms":[],"robots":[]}' }); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); if (/fonts\.(googleapis|gstatic)/.test(u)) return r.abort();
    const f = u.split('/').pop().split('?')[0]; if (/\.glb$/.test(f)) { const n = seen[f] = (seen[f] || 0) + 1, w = rule(f, n); if (w === 'drop') return r.abort('connectionreset'); if (w === 'refuse') return r.fulfill({ status: 503, body: 'busy' }); if (w > 0) await new Promise(k => setTimeout(k, w)); } return r.continue().catch(() => {}); });
  await ctx.addInitScript(() => { window.__noDraw = true; window.__glbWait = 60; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, robot: '5829', field: 'rebuilt', askedName: true, quality: 'low', autoMode: 'drive' })); });
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message)); await page.goto(SITE.origin, { waitUntil: 'load', timeout: 120000 }); return { ctx, page, seen }; }
await Promise.all([(async () => {   // two failures each, then fine: the game comes up complete
  const { ctx, page, seen } = await open((f, n) => n <= 2 && /^(field_m|r5829|mk5n_mods)\.glb$/.test(f) ? n === 1 ? 'drop' : 'refuse' : 0);
  const up = await page.waitForFunction(() => window.__robotLoaded === true && !!FIELD3D && FMAP.ready && LD.done, null, { timeout: 90000 }).then(() => true, () => false); const st = await page.evaluate(() => ({ field: !!FIELD3D, robot: !!ROBOT3D, err: LD.err || '' }));
  console.log('two failures each', JSON.stringify({ up, seen, st })); ok(up && st.field && st.robot && !st.err, 'two failed downloads leave the game incomplete: ' + JSON.stringify(st)); ok(seen['field_m.glb'] === 3 && seen['r5829.glb'] === 3, 'asked ' + JSON.stringify(seen));
  if (up) { /* the robot menu: 9995 takes 3 s, the base is picked meanwhile; then a robot whose file never comes */
    await page.unroute?.('**/*').catch(() => {}); const race = await page.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), out = {}; const real = window.fetch; window.fetch = async (u, o) => { if (/r9995\.glb/.test(u)) await wait(2500); if (/tall/.test(u) && /\.glb/.test(u)) throw new TypeError('Failed to fetch'); return real(u, o); };
      swapRobot('9995'); await wait(300); swapRobot('mk5n'); for (let i = 0; i < 80 && RP.key !== 'mk5n'; i++) await wait(100); out.after = RP.key || S.robot; for (let i = 0; i < 80 && !PV.models[ROBOTS['9995'].model]; i++) await wait(100); await wait(900); out.later = RP.key || S.robot; out.arrived = !!PV.models[ROBOTS['9995'].model];
      const said = []; const t0 = toast; window.toast = (m, w, ms) => { said.push(m); return t0(m, w, ms); }; nav('robots'); robSel = 'tall'; $('rGo').click(); out.button = $('rGo').textContent; for (let i = 0; i < 200 && !said.length; i++) await wait(100); out.said = said[0] || ''; await wait(300); out.buttonAfter = $('rGo').textContent; out.still = S.robot; return out; });
    console.log('robot menu', JSON.stringify(race)); ok(race.after === 'mk5n' && race.arrived && race.later === 'mk5n', 'a robot picked earlier swapped itself in: ' + race.later); ok(/could not load/i.test(race.said) && race.still === 'mk5n' && !/Loading/.test(race.buttonAfter), 'a robot that cannot be loaded: "' + race.said + '", button "' + race.buttonAfter + '"'); }
  await ctx.close(); })(),
(async () => {   // the field never comes: the loading screen says so
  const { ctx, page, seen } = await open(f => f === 'field_m.glb' ? 'drop' : 0); const said = await page.waitForFunction(() => /field could not be loaded/i.test((document.getElementById('ldTxt') || {}).textContent || ''), null, { timeout: 60000 }).then(() => true, () => false);
  console.log('no field', JSON.stringify({ said, seen, text: await page.evaluate(() => (document.getElementById('ldTxt') || {}).textContent) })); ok(said, 'the loading screen does not say the field is missing'); ok(seen['field_m.glb'] === 4, 'asked for the field ' + seen['field_m.glb'] + ' times'); await ctx.close(); })()]);
for (const e of [...errs, ...ck]) console.log('FAIL', e); if (!errs.length && !ck.length) console.log('PASS: failed downloads are tried again or reported'); console.log('ERRORS', JSON.stringify([...errs, ...ck])); await b.close(); SITE.close?.(); process.exit(errs.length || ck.length ? 1 : 0);
