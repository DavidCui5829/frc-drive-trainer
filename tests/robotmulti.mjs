// Robot editor, two turrets (docs/CAD_IMPORT.md): a small robot is built in the page (frame, wheels, bumpers, and two
// turrets "Turret Left" / "Turret Right" each with its own hood) and imported the way the Robot Builder asks: team number
// and name, the GLB fully stowed, then the same assembly fully extended (both turrets turned, both hoods raised). The
// comparison finds both turrets and both hoods, each hood on its own turret; the model has comp_0 + hood and tur_1 +
// tur_1_hood; in a test drive both turrets turn to the hub on their own and both fire from their own muzzles, and the
// fuel scores.
// Usage: node tests/robotmulti.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor');
const dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' });
  if (/\/api\//.test(u)) return r.fulfill({ status: 404, body: '' });
  return u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.abort(); });
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', e => errs.push('PAGE: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
await page.addInitScript(() => { if (!sessionStorage.getItem('rm')) { sessionStorage.setItem('rm', '1'); localStorage.clear(); localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '9995', field: 'rebuilt', _v: 3, askedName: true, quality: 'low' })); } });
await page.goto('file://' + dir + '/index.html');
await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
await page.addScriptTag({ path: path.join(VENDOR, 'GLTFExporter.js') });
const out = {};
// 1. the robot, as a CAD export would name it, exported to GLB stowed and extended and handed to the builder's uploads
await page.evaluate(() => { window.__noReload = 1; nav('rimport'); });
await page.locator('#builderTeamNumber').fill('4242'); await page.locator('#builderRobotName').fill('Twin Bot');
await page.evaluate(async () => {
  const M = c => new THREE.MeshStandardMaterial({ color: c }), root = new THREE.Group(); root.name = 'Twin Robot';
  const part = (name, geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.position.set(x, y, z); (parent || root).add(m); return m; };
  part('Frame', new THREE.BoxGeometry(0.66, 0.08, 0.66, 12, 2, 12), M(0x999999), 0, 0.09, 0);
  for (const [n, x, z] of [['Wheel FL', 0.27, -0.27], ['Wheel FR', 0.27, 0.27], ['Wheel BL', -0.27, -0.27], ['Wheel BR', -0.27, 0.27]]) part(n, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 32), M(0x222222), x, 0.05, z).rotation.x = Math.PI / 2;
  const red = M(0xcc1111);
  part('Bumper Front', new THREE.BoxGeometry(0.08, 0.1, 0.84, 2, 2, 12), red, 0.38, 0.08, 0); part('Bumper Back', new THREE.BoxGeometry(0.08, 0.1, 0.84, 2, 2, 12), red, -0.38, 0.08, 0);
  part('Bumper Left', new THREE.BoxGeometry(0.68, 0.1, 0.08, 12, 2, 2), red, 0, 0.08, -0.38); part('Bumper Right', new THREE.BoxGeometry(0.68, 0.1, 0.08, 12, 2, 2), red, 0, 0.08, 0.38);
  // Fuel now collides with actual CAD surfaces: model the storage as an open container.
  const hopper=new THREE.Group();hopper.name='Hopper';root.add(hopper);const blue=M(0x3355aa);
  part('Hopper Floor',new THREE.BoxGeometry(.5,.01,.6),blue,.05,.145,0,hopper);
  for(const x of [-.195,.295])part('Hopper End',new THREE.BoxGeometry(.01,.2,.6),blue,x,.24,0,hopper);
  for(const z of [-.295,.295])part('Hopper Side',new THREE.BoxGeometry(.48,.2,.01),blue,.05,.24,z,hopper);
  for (const [side, z] of [['Left', -0.2], ['Right', 0.2]]) {
    const t = new THREE.Group(); t.name = 'Turret ' + side; t.position.set(-0.18, 0.44, z); root.add(t);   // high enough over the hopper for two layers of fuel
    part('Turret Ring ' + side, new THREE.CylinderGeometry(0.09, 0.09, 0.05, 64, 4), M(0xee8800), 0, 0, 0, t);
    // its base plate turns with it (a round ring alone looks the same at any angle, so a moved export could not show the
    // turn); the hood sits over the plate, as on a real turret
    part('Turret Plate ' + side, new THREE.BoxGeometry(0.22, 0.012, 0.16, 8, 1, 6), M(0xee8800), 0.03, 0.03, 0, t);
    const hd = new THREE.Group(); hd.name = 'Hood ' + side; hd.position.set(0.04, 0.06, 0); t.add(hd);
    // a hood plate hinged at its back edge (a round part would read as spinning in place when the hood tilts)
    part('Hood Plate ' + side, new THREE.BoxGeometry(0.1, 0.012, 0.1, 4, 1, 4), M(0x444444), 0.05, 0.02, 0, hd); }
  const exp = () => new Promise(ok => new THREE.GLTFExporter().parse(root, ok, { binary: true }));
  const put = async (id, file) => { const input = document.getElementById(id), t = new DataTransfer(); t.items.add(file); input.files = t.files; await input.onchange(); };
  await put('builderStowedFile', new File([await exp()], 'twin.glb'));
  for (const side of ['Left', 'Right']) { const t = root.getObjectByName('Turret ' + side); t.rotation.y = side === 'Left' ? 0.7 : -0.7; t.getObjectByName('Hood ' + side).rotation.z = 0.35; }
  root.updateMatrixWorld(true);
  await put('builderExtendedFile', new File([await exp()], 'twin_extended.glb')); });
await page.click('#riNext');
await page.waitForFunction(() => RI_EDITOR.step === 1 && RI_EDITOR.M && !RI_EDITOR.busy, null, { timeout: 120000 });
out.found = await page.evaluate(() => { const E = RI_EDITOR; return { mechs: E.mechs.map(m => m.type + (m.parent ? '>' + E.mechs.find(x => x.id === m.parent).type : '')), kind: __ri.kind(), modX: +E.M.modX.toFixed(3), pivots: E.mechs.filter(m => m.type === 'turret').map(m => m.pivot.map(v => +v.toFixed(2))) }; });
// 2. save (team, name), and look at the model and the profile
await page.evaluate(() => { __ri.go(3); Object.assign(RI_EDITOR.vals, { team: '4242', name: 'Twin Bot' }); $('riNext').click(); });
await page.waitForFunction(() => RI_EDITOR.step === 4 && RI_EDITOR.draft || /Could not/.test($('riStatus').textContent), null, { timeout: 300000 });
out.saved = await page.evaluate(() => { const d = RI_EDITOR.draft; if (!d) return { error: $('riStatus').textContent }; const P = ROBOTS[d.key], m = PV.models[P.model], has = n => !!(m && m.getObjectByName(n));
  return { key: d.key, kind: P.kind, turrets: (P.turrets || []).map(t => [t.node, t.hood, +t.x.toFixed(2), +t.y.toFixed(2)]), nodes: ['comp_0', 'hood', 'tur_1', 'tur_1_hood'].filter(has), tags: d.info.tags }; });
// 3. test drive: side-on to the hub (both turrets must turn), fuel loaded, shoot; record where each shot leaves from
await page.evaluate(() => $('riTest').click());
await page.waitForFunction(k => RP && RP.key === k && RI_EDITOR.testing && !menuOpen, out.saved.key, { timeout: 120000 });
out.drive = await page.evaluate(() => { const P = player, run = s => { for (let i = 0; i < 4000 * s; i++) __sim.step(); }, shots = [];
  const orig = launchFuel; launchFuel = function (o, lane, sol, turret, px, py) { shots.push([+px.toFixed(2), +py.toFixed(2)]); return orig.apply(this, arguments); };
  P.x = 2.6; P.y = 4.0; P.th = Math.PI / 2; P.vx = P.vy = P.w = 0; resetMech(); hopClear(); simSeed = 5829; /* the same pile every time: 7 of the 9 fuel can happen to lie by one turret */ preloadFuel(16); const loaded=RS.held; const s0 = GAME.score[ownAl()], f0 = GAME.fuel[ownAl()];
  window.__ap = () => { RS.want = false; RS.shoot = true; return { lx: 0, ly: 0, rx: 0 }; }; run(1.5);
  const aim = { t0: +RS.turret.toFixed(2), t1: RS.tur ? +RS.tur[0].turret.toFixed(2) : null, err0: +(RS.dumpAng || 0).toFixed(1), err1: RS.tur ? +(RS.tur[0].dumpAng || 0).toFixed(1) : null };
  run(6); window.__ap = null; RS.shoot = false; launchFuel = orig;
  const by = {}; for (const s of shots) { const k = s.join(','); by[k] = (by[k] || 0) + 1; }
  // the muzzles: one launch point per turret (the robot stood still, so each turret fires from one spot)
  const pts = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, n]);
  return { loaded, aim, shots: shots.length, points: pts.slice(0, 4), scored: GAME.score[ownAl()] - s0, inHub: GAME.fuel[ownAl()] - f0, left: RS.held }; });
console.log(JSON.stringify(out));
const tur = out.found.mechs.filter(t => t === 'turret').length, hoods = out.found.mechs.filter(t => t === 'hood>turret').length;
const two = out.drive.points.length >= 2 && out.drive.points[1][1] >= 3;
const ok = tur === 2 && hoods === 2 && out.found.kind === 'turret' && out.saved.kind === 'turret' && out.saved.turrets.length === 2 && out.saved.turrets[1][0] === 'tur_1' && out.saved.turrets[1][1] === 'tur_1_hood' &&
  ['comp_0', 'hood', 'tur_1', 'tur_1_hood'].every(n => out.saved.nodes.includes(n)) && out.saved.tags.includes('2 turrets') &&
  Math.abs(out.drive.aim.t0) > 0.5 && Math.abs(out.drive.aim.t1) > 0.5 && out.drive.aim.err0 < 5 && out.drive.aim.err1 < 5 && out.drive.loaded >= 8 && out.drive.shots === out.drive.loaded && out.drive.left === 0 && two && out.drive.inHub > 0 && errs.length === 0;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); process.exit(ok ? 0 : 1);
