// Robot editor with a single GLB (cad/drivebase/mk5n_drivebase.glb, a raw Onshape export: Z up, CAD origin, named
// sub-assemblies): the page finds the up axis, stands it on the floor, centres it on its wheels (modules at
// +-10.875 in), lists its named parts without wrappers or 'occurrence of' copies, and turning the front swaps X and Y.
// Usage: node tests/robotglb.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor'), dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + dir + '/index.html'); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
await page.evaluate(() => { window.__noReload = 1; nav('robots'); $('rImport').click(); });
await page.setInputFiles('#riFileIn', [path.join(HERE, '..', 'cad', 'drivebase', 'mk5n_drivebase.glb')]);
await page.waitForFunction(() => RI_EDITOR.step === 1 && RI_EDITOR.M && !RI_EDITOR.busy, null, { timeout: 240000 });
const r = await page.evaluate(() => { const E = RI_EDITOR, M = E.M, f = x => x == null ? null : +x.toFixed(4); return { up: E.orient.up, shift: E.shift.map(f), modX: f(M.modX), modY: f(M.modY), hx: f(M.hx), hy: f(M.hy), height: f(M.heightCAD), notes: M.notes, mods: Object.keys(M.modules), parts: E.parts.length, first: E.parts.slice(0, 6).map(p => p.label + ' ' + p.tris), all: E.parts.map(p => p.label).join('|') }; });
// rotate the front 90 degrees: X and Y swap
await page.evaluate(() => document.querySelector('[data-yaw="1"]').click());
r.turned = await page.evaluate(() => ({ modX: +RI_EDITOR.M.modX.toFixed(4), modY: +RI_EDITOR.M.modY.toFixed(4), hx: +RI_EDITOR.M.hx.toFixed(4) }));
console.log(JSON.stringify(r));
const near = (a, b) => Math.abs(a - b) <= 0.003, labels = r.all;
const ok = r.up === 'z' && near(r.modX, 10.875 * 0.0254) && near(r.modY, 10.875 * 0.0254) && !r.notes.length && r.mods.length === 4 && r.parts > 10 && r.parts < 400 &&
  !/(^|\|)(occurrence of|mesh\d)/i.test(labels) && /SDS MK5n/.test(labels) && near(r.turned.modX, r.modY) && near(r.turned.hx, r.hy) && !errs.length;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); process.exit(ok ? 0 : 1);
