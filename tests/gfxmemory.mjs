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
  if (/three@0\.128\.0\/examples\/js\/(postprocessing|shaders)\//.test(u)) return r.fulfill({ path: VENDOR + 'pp/' + u.split('/').pop(), contentType: 'application/javascript' });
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
  /* Ultra's effects draw into some 18 screen-sized pictures. From Ultra to High on a screen of 1 pixel per point nothing changed size, and they stayed for as long as the page ran */
  { const q = async v => { set('gfx', v); gfxApply(v); await wait(200); }; await q('ultra'); for (let i = 0; i < 100 && !PP; i++) await wait(50); if (PP) { PP.c.render(); const T = [PP.c.renderTarget1, PP.c.renderTarget2, PP.sao.saoRenderTarget, PP.sao.blurIntermediateRenderTarget, PP.sao.beautyRenderTarget, PP.sao.normalRenderTarget, PP.bloom.renderTargetBright, ...PP.bloom.renderTargetsHorizontal, ...PP.bloom.renderTargetsVertical], held = () => T.filter(t => renderer.properties.get(t.texture).__webglTexture).length;
      const on = held(); await q('high'); draw(); out.ultra = [on, held()]; await q('ultra'); for (let i = 0; i < 100 && !PP; i++) await wait(50); PP.c.render(); out.ultra.push(PP.sao.supportsDepthTextureExtension, renderer.info.render.calls > 0); await q('low'); } }
  out.holds = mem(); draw(); out.drawnAgain = renderer.info.render.triangles; return out; });
console.log('Ultra effect pictures: on', r.ultra && r.ultra[0], ' after going down to High', r.ultra && r.ultra[1]); if (!r.ultra || r.ultra[0] < 12) ck.push('Ultra did not draw its effects: ' + JSON.stringify(r.ultra)); else if (r.ultra[1]) ck.push('High keeps ' + r.ultra[1] + ' of the effect pictures of Ultra');
for (const [n, v] of Object.entries(r)) if (Array.isArray(v) && n !== 'holds' && n !== 'ultra') { console.log(n.padEnd(12), 'geometries', (v[0] > 0 ? '+' : '') + v[0], ' textures', (v[1] > 0 ? '+' : '') + v[1], ' in the scene', (v[2] > 0 ? '+' : '') + v[2]);
  if (v[0] > 2 || v[1] > 1 || v[2] > 0) ck.push('ten changes of the ' + n + ' leave ' + v[0] + ' geometries, ' + v[1] + ' textures and ' + v[2] + ' objects behind'); }
console.log('holds', JSON.stringify(r.holds), 'triangles', r.drawnAgain); if (!(r.drawnAgain > 50000)) ck.push('the scene is not drawn after the freeing: ' + r.drawnAgain + ' triangles');
for (const e of [...errs, ...ck]) console.log('FAIL', e); if (!errs.length && !ck.length) console.log('PASS: rebuilding keeps nothing behind'); console.log('ERRORS', JSON.stringify([...errs, ...ck])); await b.close(); SITE.close?.(); process.exit(errs.length || ck.length ? 1 : 0);
