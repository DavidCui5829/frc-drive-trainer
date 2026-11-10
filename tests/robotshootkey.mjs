// Robot editor, a turret picked by hand (docs/CAD_IMPORT.md): a robot whose parts have plain CAD names ("Part 11",
// "Assembly 3", so nothing is found by name) gets a turret from its parts in the Mechanisms step. In a test drive the
// hopper starts loaded, holding the real shoot key (Space) fires every fuel from the turret, and the test bar says
// what the shooter is doing (fuel on board, why it is not firing, hopper empty).
// Usage: node tests/robotshootkey.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor');
const dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' });
  if (/\/api\//.test(u)) return r.fulfill({ status: 404, body: '' });
  return u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.abort(); });
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', e => errs.push('PAGE: ' + e.message));
await page.addInitScript(() => { if (!sessionStorage.getItem('rm')) { sessionStorage.setItem('rm', '1'); localStorage.clear(); localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '9995', field: 'rebuilt', _v: 3, askedName: true, quality: 'low' })); } });
await page.goto('file://' + dir + '/index.html');
await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
await page.addScriptTag({ path: path.join(VENDOR, 'GLTFExporter.js') });
const out = {};
await page.evaluate(async () => {
  window.__noReload = 1; nav('rimport');
  const M = c => new THREE.MeshStandardMaterial({ color: c }), root = new THREE.Group(); root.name = 'Robot 2026';
  const part = (name, geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.position.set(x, y, z); (parent || root).add(m); return m; };
  part('Part 1', new THREE.BoxGeometry(0.66, 0.08, 0.66, 12, 2, 12), M(0x999999), 0, 0.09, 0);
  for (const [n, x, z] of [['Part 2', 0.27, -0.27], ['Part 3', 0.27, 0.27], ['Part 4', -0.27, -0.27], ['Part 5', -0.27, 0.27]]) part(n, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 32), M(0x222222), x, 0.05, z).rotation.x = Math.PI / 2;
  const red = M(0xcc1111);
  part('Part 6', new THREE.BoxGeometry(0.08, 0.1, 0.84, 2, 2, 12), red, 0.38, 0.08, 0); part('Part 7', new THREE.BoxGeometry(0.08, 0.1, 0.84, 2, 2, 12), red, -0.38, 0.08, 0);
  part('Part 8', new THREE.BoxGeometry(0.68, 0.1, 0.08, 12, 2, 2), red, 0, 0.08, -0.38); part('Part 9', new THREE.BoxGeometry(0.68, 0.1, 0.08, 12, 2, 2), red, 0, 0.08, 0.38);
  part('Part 10', new THREE.BoxGeometry(0.5, 0.2, 0.6, 8, 4, 8), M(0x3355aa), 0.05, 0.24, 0);
  const t = new THREE.Group(); t.name = 'Assembly 3'; t.position.set(-0.18, 0.34, 0); root.add(t);
  part('Part 11', new THREE.CylinderGeometry(0.09, 0.09, 0.05, 64, 4), M(0xee8800), 0, 0, 0, t);
  part('Part 12', new THREE.BoxGeometry(0.12, 0.08, 0.1, 4, 4, 4), M(0x444444), 0.03, 0.06, 0, t);
  const glb = await new Promise(ok => new THREE.GLTFExporter().parse(root, ok, { binary: true }));
  await __ri.readFiles([new File([glb], 'robot.glb')]); });
await page.waitForFunction(() => RI_EDITOR.M && !RI_EDITOR.busy, null, { timeout: 120000 });
// this checks the editor's own tools on one file; the first-step gate (stowed + extended GLBs) exempts drafts
await page.evaluate(() => { RI_EDITOR.draft = RI_EDITOR.draft || { info: {} }; __ri.go(1); });
out.found = await page.evaluate(() => RI_EDITOR.mechs.map(m => m.type));
// a turret by hand: the parts of "Assembly 3" (what one click on its ring takes), hinge on its axis
out.pick = await page.evaluate(() => { const E = RI_EDITOR; __ri.go(2); const m = __ri.addMech('turret');
  const node = E.meshes.find(e => /^Part.11$/.test(e.mesh.name)).mesh.parent; m.sel = [{ k: 'node', node }]; m.ver++; m.pivot = [-0.18, 0.34, 0]; m.pivotSet = true; return { kind: __ri.kind() }; });
await page.evaluate(() => { __ri.go(3); Object.assign(RI_EDITOR.vals, { team: '4243', name: 'Key Bot' }); $('riNext').click(); });
await page.waitForFunction(() => RI_EDITOR.step === 4 && RI_EDITOR.draft || /Could not/.test($('riStatus').textContent), null, { timeout: 300000 });
out.saved = await page.evaluate(() => { const d = RI_EDITOR.draft; if (!d) return { error: $('riStatus').textContent }; const P = ROBOTS[d.key]; return { key: d.key, kind: P.kind, node: P.turret.node, x: P.turret.x }; });
// test drive: loaded at the start; the bar shows the fuel
await page.evaluate(() => $('riTest').click());
await page.waitForFunction(() => RP && RI_EDITOR.draft && RP.key === RI_EDITOR.draft.key && RI_EDITOR.testing && !menuOpen, null, { timeout: 120000 });
await page.waitForTimeout(500);
const bar = () => page.evaluate(() => $('riBarShot').textContent);
out.start = await page.evaluate(() => ({ held: RS.held }));
out.barIdle = await bar();
// hold Space (the default shoot key) while the sim runs
out.shots = await page.evaluate(() => { window.__shots = 0; const o = launchFuel; launchFuel = function () { window.__shots++; return o.apply(this, arguments); }; return 0; });
await page.mouse.click(640, 200); await page.keyboard.down('Space');
const run = s => page.evaluate(s => { for (let i = 0; i < 4000 * s; i++) __sim.step(); }, s);
await run(0.3); await page.waitForTimeout(300); out.barFiring = await bar(); out.shoot = await page.evaluate(() => RS.shoot);
await run(6); await page.waitForTimeout(300);
out.after = await page.evaluate(() => ({ held: RS.held, shots: window.__shots, why: RS.shot.why }));
out.barEmpty = await bar();
await page.keyboard.up('Space');
console.log(JSON.stringify(out));
const ok = out.pick.kind === 'turret' && out.saved.kind === 'turret' && out.saved.node === 'comp_0' && out.start.held >= 8 && /^Fuel \d+\/\d+$/.test(out.barIdle) &&
  out.shoot === true && /^(Shooting|Not shooting: )/.test(out.barFiring) && out.after.shots >= out.start.held && out.after.held === 0 && /Hopper empty/.test(out.barEmpty) && errs.length === 0;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); process.exit(ok ? 0 : 1);
