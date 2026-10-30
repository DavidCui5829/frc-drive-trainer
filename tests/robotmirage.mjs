// Robot editor with a real two-file export (Mirage public release, assets/: Onshape, 69 547 parts, the moved file at a
// finer detail level). Both files picked at once: the one named "moved" is the moved pose; each part's motion comes from
// its placement; the front is turned to the side the intake reaches out of; six mechanisms come out: two turrets, a
// hood riding on each, the intake (slapdown) and the hopper slide. Chains, belts and spinning wheels are not mechanisms.
// Skipped when the files are not in assets/.                                  node tests/robotmirage.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor'), dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const FA = path.join(HERE, '..', 'assets', 'Mirage Public Release stowed real (1).glb'), FB = path.join(HERE, '..', 'assets', 'Mirage Public Release really moved (1).glb');
if (!fs.existsSync(FA) || !fs.existsSync(FB)) { console.log('skipped: Mirage files not in assets/'); console.log('ERRORS []'); process.exit(0); }
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=6144'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + dir + '/index.html'); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
await page.evaluate(() => { window.__noReload = 1; window.__noDraw = 1; nav('robots'); $('rImport').click(); });
const t0 = Date.now();
await page.setInputFiles('#riFileIn', [FA, FB]);
await page.waitForFunction(() => RI_EDITOR.pose && !RI_EDITOR.busy && RI_EDITOR.mechs.some(m => m.pose), null, { timeout: 900000 });
await page.waitForTimeout(2000); await page.waitForFunction(() => !RI_EDITOR.busy, null, { timeout: 600000 });
const R = await page.evaluate(() => { const E = RI_EDITOR, P = E.mechs.filter(m => m.pose), f = v => +(+v).toFixed(3);
  return { base: E.src.name, yaw: E.orient.yaw, say: E.pose.say, status: document.getElementById('riStatus').textContent, n: P.length, mechs: P.map(m => ({ type: m.type, travel: m.travel, flip: m.flip, parent: m.parent ? E.mechs.find(x => x.id === m.parent).type : null, pivot: m.pivot.map(f) })) }; });
R.s = Math.round((Date.now() - t0) / 1000);
console.log(JSON.stringify(R));
const T = t => R.mechs.filter(m => m.type === t);
const ok = /stowed/.test(R.base) && R.yaw === 2 && R.n === 6 && T('turret').length === 2 && T('hood').length === 2 && T('hood').every(m => m.parent === 'turret') &&
  T('slap').length === 1 && Math.abs(T('slap')[0].travel - 109.9) < 1 && T('hopper').length === 1 && Math.abs(T('hopper')[0].travel - 0.305) < 0.003 && /placement/.test(R.status) && !errs.length;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); process.exit(ok ? 0 : 1);
