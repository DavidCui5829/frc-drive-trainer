// Graphics memory when things are built again (2026-12-22). Every change of robot, alliance, seat or roster took the old signs, people, bumpers and fuel
// out of the scene but never told the graphics card to let go of them, so the page held one more copy each time, for as long as it ran (server-room
// pages run for weeks). Each kind of rebuild here runs 2 + 10 times; what the renderer holds must be the same after the 2 and after the 12.
//   node tests/gfxmemory.mjs <dist> [field]
import { chromium } from 'playwright';
import { serveSite } from './support/static-site.mjs';
const SITE = await serveSite(process.argv[2] || 'dist'), FIELD = process.argv[3] || 'rebuilt', VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [], ck = [];
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 640, height: 360 } });
await ctx.route('**/*', r => { const u = r.request().url(); if (/\/api\//.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"rooms":[],"robots":[]}' });
  for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f, contentType: 'application/javascript' });
  if (/fonts\.(googleapis|gstatic)/.test(u)) return r.abort(); return r.continue(); });
await ctx.addInitScript(f => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, robot: '5829', field: f, askedName: true, quality: 'low', autoMode: 'drive', arena: false })); }, FIELD);
const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message)); await page.goto(SITE.origin, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 180000 });
const r = await page.evaluate(async () => { startFromMenu('free'); closeMenu(); CDOWN.t = 0; const wait = ms => new Promise(ok => setTimeout(ok, ms)), out = {};
  const draw = () => { fuelView(camera); renderer.render(scene, camera); }, free = () => { if (typeof gfxSweep === 'function') gfxSweep(); }, mem = () => { draw(); free(); return [renderer.info.memory.geometries, renderer.info.memory.textures, scene.children.length]; };
  const set = (k, v) => setVal(SCHEMA.find(f => f.k === k), v), swap = k => new Promise(ok => swapRobot(k, ok));
  const T = { 'team number': async i => set('team', String(1000 + i)), alliance: async i => set('alliance', i % 2 ? 'red' : 'blue'), station: async i => setStation(1 + i % 3), robot: async i => swap(i % 2 ? '5829' : 'mk5n'), fuel: async () => { spawnBalls(); rebuildBallMesh(); },
    'gate drill': async i => setMode(i % 2 ? 'free' : 'gates'), 'aim drill': async i => setMode(i % 2 ? 'free' : 'aim'), splitscreen: async i => { if (i % 2) endSplit(); else { startSplit('free'); for (let k = 0; k < 200 && !SPLIT; k++) await wait(50); if (!SPLIT) throw new Error('no splitscreen'); } } };
  for (const [n, f] of Object.entries(T)) { for (let i = 0; i < 2; i++) { await f(i); draw(); } await wait(250); const a = mem(); for (let i = 0; i < 10; i++) { await f(i); draw(); } await wait(250); const z = mem(); out[n] = [z[0] - a[0], z[1] - a[1], z[2] - a[2]]; }
  out.holds = mem(); draw(); out.drawnAgain = renderer.info.render.triangles; return out; });
for (const [n, v] of Object.entries(r)) if (Array.isArray(v) && n !== 'holds') { console.log(n.padEnd(12), 'geometries', (v[0] > 0 ? '+' : '') + v[0], ' textures', (v[1] > 0 ? '+' : '') + v[1], ' in the scene', (v[2] > 0 ? '+' : '') + v[2]);
  if (v[0] > 2 || v[1] > 1 || v[2] > 0) ck.push('ten changes of the ' + n + ' leave ' + v[0] + ' geometries, ' + v[1] + ' textures and ' + v[2] + ' objects behind'); }
console.log('holds', JSON.stringify(r.holds), 'triangles', r.drawnAgain); if (!(r.drawnAgain > 50000)) ck.push('the scene is not drawn after the freeing: ' + r.drawnAgain + ' triangles');
for (const e of [...errs, ...ck]) console.log('FAIL', e); if (!errs.length && !ck.length) console.log('PASS: rebuilding keeps nothing behind'); console.log('ERRORS', JSON.stringify([...errs, ...ck])); await b.close(); SITE.close?.(); process.exit(errs.length || ck.length ? 1 : 0);
