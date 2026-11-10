// Robot editor: moving parts found from a second export (docs/CAD_IMPORT.md). The MK5n drive base (a raw Onshape
// export) is loaded; the page makes the "moved" export the way Onshape would (one module turned 40 deg about its own
// vertical axis, another moved 0.12 m forward: only node transforms change) and writes it with GLTFExporter. Then:
// - Pick the moved export: two mechanisms, a turret on the turned module's axis and a linear part with 0.12 m travel,
//   each with exactly the triangles that moved; the editor's own motion of the linear part at full travel puts its
//   points where the moved export has them (direction and travel right)
// - the builder's own path does the same: the stowed GLB in its slot, then the moved one in the extended slot
// Usage: node tests/robotpose.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor'), dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
const SRC = path.join(HERE, '..', 'cad', 'drivebase', 'mk5n_drivebase.glb');
await page.goto('file://' + dir + '/index.html'); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
await page.evaluate(() => { window.__noReload = 1; nav('rimport'); });
await page.setInputFiles('#builderStowedFile', [SRC]);
await page.waitForFunction(() => RI_EDITOR.M && !RI_EDITOR.busy && /Loaded/.test($('builderStowedStatus').textContent), null, { timeout: 240000 });
await page.addScriptTag({ path: path.join(VENDOR, 'GLTFExporter.js') });
// the moved export, made from the same file: module <2> turned 40 deg about its vertical (CAD Z) axis, module <3> slid 0.12 m along CAD X (robot forward) while rising 5 cm (an angled linear intake)
const b64 = fs.readFileSync(SRC).toString('base64');
const made = await page.evaluate(async b64 => {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), root = await __ri.parseGLB(new File([bytes], 'mk5n_drivebase.glb')); root.updateMatrixWorld(true);   // the editor's own reader (Draco, meshopt)
  const node = n => { let f = null; root.traverse(o => { if (!f && o.name.replace(/_/g, ' ') === n) f = o; }); return f; };   // the loader turns spaces in names into _
  const turn = node('SDS MK5n <2>'), slide = node('SDS MK5n <3>'), c = new THREE.Box3().setFromObject(turn).getCenter(new THREE.Vector3());
  const moveWorld = (o, W) => { const P = o.parent.matrixWorld, L2 = new THREE.Matrix4().copy(P).invert().multiply(W).multiply(P).multiply(o.matrix); L2.decompose(o.position, o.quaternion, o.scale); o.updateMatrixWorld(true); };
  moveWorld(turn, new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationZ(40 * Math.PI / 180)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)));
  moveWorld(slide, new THREE.Matrix4().makeTranslation(0.12, 0, 0.05));   // forward and up at an angle (CAD Z is up): 5 cm rise
  const buf = await new Promise(ok => new THREE.GLTFExporter().parse(root, ok, { binary: true }));
  window.__moved = new File([buf], 'mk5n_drivebase_moved.glb');
  let s = ''; const u8 = new Uint8Array(buf); for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  // the point it was turned about, in the robot frame (Z-up CAD: robot = (x, z, -y) + the editor's shift)
  const sh = RI_EDITOR.shift; window.__turnAt = { x: c.x + sh[0], z: -c.y + sh[2] };
  return { b64: btoa(s), turned: !!turn, slid: !!slide, bytes: u8.length };
}, b64);
const MOVED = path.join(os.tmpdir(), 'mk5n_drivebase_moved.glb'); fs.writeFileSync(MOVED, Buffer.from(made.b64, 'base64'));
const check = () => page.evaluate(() => {
  const E = RI_EDITOR, P = E.mechs.filter(m => m.pose), M = E.M, f = v => +v.toFixed(4);
  const tur = P.find(m => m.type === 'turret'), lin = P.find(m => MT_LIN(m));
  function MT_LIN(m) { return m.type === 'slide' || m.type === 'hopper' || m.type === 'linear'; }
  const near = tur && Math.hypot(__turnAt.x - tur.pivot[0], __turnAt.z - tur.pivot[2]);   // pivot on the axis it was turned about
  // the editor's motion of the linear part at full travel vs. where the moved export has those points
  let err = null; if (lin) { const T = __ri.motion(lin, 1), v = new THREE.Vector3(), e = []; const key = 'chk' + Math.random();
    const base = E.meshes.filter(x => x.kind === 'base'); err = 0; let n = 0;
    // where its points are in the moved export: from the moved file's points when the editor read them, else where the
    // test put them (0.12 m forward)
    for (const s of lin.sel) { const A = s.e.c, B = E.poseB && E.poseB[base.indexOf(s.e)];
      for (let i = 0; i < s.tris.length; i += 7) { const k = A.ix[s.tris[i] * 3] * 3, w = B ? [B.V[k], B.V[k + 1], B.V[k + 2]] : [A.V[k] + 0.12, A.V[k + 1] + 0.05, A.V[k + 2]]; v.set(A.V[k], A.V[k + 1], A.V[k + 2]).applyMatrix4(T); err = Math.max(err, Math.hypot(v.x - w[0], v.y - w[1], v.z - w[2])); n++; } }
    if (err != null) err = f(err); }
  return { by: E.poseB ? 'points' : 'placements', say: E.pose && E.pose.say, n: P.length, types: P.map(m => m.type), tur: tur && { pivot: tur.pivot.map(f), fromAxis: f(near) }, lin: lin && { travel: lin.travel, flip: lin.flip, axisErr: err, rise: lin.poseMotion && +(lin.poseMotion.dir[1] * lin.poseMotion.dist).toFixed(4) }, tris: P.map(m => m.sel.reduce((a, s) => a + s.tris.length, 0)) };
});
// 1. pick the moved export on the Mechanisms step
const t0 = Date.now(); await page.evaluate(() => __ri.addPose(window.__moved)); await page.waitForFunction(() => !RI_EDITOR.busy, null, { timeout: 120000 });
const R = { made: { turned: made.turned, slid: made.slid, mb: +(made.bytes / 1e6).toFixed(1) }, pose: await check(), ms: Date.now() - t0 };
// 2. the builder's two upload slots: stowed, then extended
await page.evaluate(() => { RI_EDITOR.mechs = []; });
await page.setInputFiles('#builderStowedFile', [SRC]);
await page.waitForFunction(() => !RI_EDITOR.busy && /Loaded/.test($('builderStowedStatus').textContent), null, { timeout: 240000 });
await page.setInputFiles('#builderExtendedFile', [MOVED]);
await page.waitForFunction(() => RI_EDITOR.pose && !RI_EDITOR.busy && !/Reading/.test($('builderExtendedStatus').textContent), null, { timeout: 240000 });
R.both = await check(); R.both.base = await page.evaluate(() => RI_EDITOR.src.name);
console.log(JSON.stringify(R));
const good = x => x.n === 2 && x.types.includes('turret') && x.tur && x.tur.fromAxis < 0.003 && x.lin && Math.abs(x.lin.travel - 0.12) < 0.002 && x.lin.axisErr != null && x.lin.axisErr < 0.002 && Math.abs(x.lin.rise - 0.05) < 0.002 && x.tris.every(n => n > 1000);
const ok = made.turned && made.slid && good(R.pose) && good(R.both) && R.both.base === 'mk5n_drivebase' && !errs.length;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); process.exit(ok ? 0 : 1);
