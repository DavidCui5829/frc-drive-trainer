// Robot editor with exports shrunk by OptimizeGLB.com (docs/CAD_IMPORT.md). tests/fixtures/optimizeglb: the two-turret
// test robot (robotmulti.mjs) as exported, and run through glTF Transform (what OptimizeGLB uses) three ways:
// - twin_safe: the settings the CAD step asks for (Draco, weld, prune, deduplicate; Flatten, Join, Instance off), 15x
//   smaller: read like the original (same triangles, same size within 2 mm, the same mechanisms found by name: both turrets, both hoods)
// - twin_flatten: Flatten on, the parts no longer in sub-assemblies: read, with a warning saying why picking is harder
// - twin_instance: Instance on (EXT_mesh_gpu_instancing, not drawn by the sim's three.js): refused, with the setting to
//   turn off
// The CAD step's Export instructions link OptimizeGLB with those settings. Files go in through the Robot Builder's
// stowed-GLB upload; a refused file's reason shows in its status line.        Usage: node tests/robotoptimized.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor'), FIX = path.join(HERE, 'fixtures', 'optimizeglb');
const dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(() => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '5829', field: 'rebuilt', _v: 3, askedName: true, quality: 'low' })); });
await page.goto('file://' + dir + '/index.html'); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
await page.evaluate(() => { window.__noReload = 1; nav('robots'); $('rImport').click(); });
const R = {};
await page.click('#scr-rimport .builder-export-help-open');
R.link = await page.evaluate(() => { const d = document.querySelector('dialog.builder-export-help[open]'), a = d && d.querySelector('a[href*="optimizeglb.com"]'), t = d ? d.textContent : ''; return { open: !!d, href: a && a.href, newTab: a && a.target === '_blank', settings: ['Draco', 'Weld', 'Prune', 'Deduplicate', 'Flatten', 'Join', 'Instance'].every(w => t.includes(w)) }; });
await page.click('dialog.builder-export-help[open] header button');
// each file read on its own, as the person picks it
const read = async f => { await page.evaluate(() => { RI_EDITOR.src = null; RI_EDITOR.M = null; $('riStatus').textContent = ''; $('riStatus').classList.remove('warn'); });
  await page.setInputFiles('#builderStowedFile', [path.join(FIX, f)]);
  await page.waitForFunction(() => !RI_EDITOR.busy && !/^Reading/.test($('builderStowedStatus').textContent) && ($('riStatus').textContent || /^Stowed CAD:/.test($('builderStowedStatus').textContent)), null, { timeout: 240000 });
  return page.evaluate(() => { const E = RI_EDITOR, M = E.M, f = x => +(+x).toFixed(4), refused = /^Stowed CAD:/.test($('builderStowedStatus').textContent);
    return { read: !!E.src, status: refused ? $('builderStowedStatus').textContent : $('riStatus').textContent, warn: refused || $('riStatus').classList.contains('warn'), tris: E.src ? E.meshes.reduce((a, e) => a + e.n, 0) : 0,
      mechs: E.src ? E.mechs.map(m => m.type).sort() : [], size: M ? [f(M.modX), f(M.modY), f(M.hx), f(M.hy), f(M.heightCAD)] : null }; }); };
R.orig = await read('twin.glb');
R.safe = await read('twin_safe.glb');
R.flat = await read('twin_flatten.glb');
R.inst = await read('twin_instance.glb');
console.log(JSON.stringify(R));
const same = (a, b) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= 0.002);
const ok = R.link.open && /optimizeglb\.com/.test(R.link.href || '') && R.link.newTab && R.link.settings &&
  R.orig.read && ['turret', 'hood'].every(t => R.orig.mechs.filter(x => x === t).length === 2) &&
  R.safe.read && !R.safe.warn && R.safe.tris === R.orig.tris && same(R.safe.size, R.orig.size) && R.safe.mechs.join() === R.orig.mechs.join() &&
  R.flat.read && R.flat.warn && /not in sub-assemblies/.test(R.flat.status) && /Flatten/.test(R.flat.status) && same(R.flat.size, R.orig.size) &&
  !R.inst.read && R.inst.warn && /Instance on/.test(R.inst.status) && errs.length === 0;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); process.exit(ok ? 0 : 1);
