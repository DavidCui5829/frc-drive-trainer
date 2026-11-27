// REEFSCAPE robot models (?game=reefscape): 2910 and 9128 are drawn from their own CAD (assets/r2910_25.glb,
// assets/r9128_25.glb, pipeline/build_reef_robot.mjs). Each model loads; its own chassis, swerve modules and bumpers are
// there and match the profile (bumper box, wheel centres); its moving parts exist and move with the joints; the held coral
// sits in the drawn gripper (the model's coral seat within 3 cm of the hold pose the scoring uses) at L2, L3 and L4 on
// every side the robot scores from; the held coral is gripped rigidly through stow -> L4 and Intake with a coral held does
// nothing; and a model that cannot load falls back to the placeholder arm on the MK5n base.
//   node tests/reef_robots.mjs <dist>
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const R = {};
for (const [key, sides] of [['2910r', [false, true]], ['9128r', [true, false]]]) {
  const page = await openPage(browser, '?game=reefscape', { reefRobot: key }, errs);
  R[key] = await page.evaluate(sides => {
    const H = window.__R, B = H.B, P = REEFP.pieces, o = {}, v = new THREE.Vector3(), v2 = new THREE.Vector3(), field = w => [w.x + L / 2, W / 2 - w.z, w.y];
    const draw = () => { syncBotMesh(player, playerMesh); reefDrawRobots(); playerMesh.updateMatrixWorld(true); };
    for (const p of P) if (p.t === 'algae' && p.st === 'reef') Object.assign(p, { st: 'floor', x: 0.8, y: 0.6, z: ALGAE_R, vx: 0, vy: 0, vz: 0 });
    reefPiecesDirty();
    o.key = RP.key; o.model = RP.model; o.asset = window.__assets[RP.model]; o.ownMods = !!RP.ownMods;
    // the model: its scene extras (bumper box, wheel centres) against the profile and the physics footprint
    const ex = ROBOT3D && ROBOT3D.userData ? ROBOT3D.userData : {}; o.extras = { bumper: ex.bumper, modules: ex.modules, height: ex.height };
    o.profile = { hx: RP.hx, hy: RP.hy, modX: RP.modX, modY: RP.modY, mass: player.m, moi: player.I, drive: RP.drive && RP.drive.mod, bot: { hx: player.hx, hy: player.hy, mods: player.mods.map(m => [+m.mx.toFixed(4), +m.my.toFixed(4)]) } };
    // own modules drawn (not the MK5n ones): four steer groups from the model, turning with the azimuth
    draw(); const mg = playerMesh.userData.mods; o.mods = mg.length; player.mods[0].az = 0.7; draw(); o.steerTurns = +mg[0].steer.rotation.y.toFixed(3); player.mods[0].az = 0; draw();
    o.mk5nModsDrawn = (() => { let n = 0; playerMesh.traverse(x => { if (/^mod_\d$/.test(x.name) && x.userData.cadX !== undefined) n++; }); return n; })();
    // the joint nodes move with the joints
    const N = playerMesh.userData.reefCad, A = playerMesh.userData.reefSS; o.nodes = N ? Object.keys(N).filter(k => N[k] && N[k].o).sort() : [];
    const at = x => { x.getWorldPosition(v2); return [v2.x, v2.y, v2.z]; }, moved = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const ee0 = at(A.ee), st0 = at(A.st[1]); H.flush('blue', 'A', sides[0]); reefGive('coral'); H.press(B.L4); H.waitU(4); for (let i = 0; i < 30; i++) draw();
    o.moves = { gripper: +moved(ee0, at(A.ee)).toFixed(3), carriage: +moved(st0, at(A.st[1])).toFixed(3), arm: +(A.piv.rotation.z * 180 / Math.PI).toFixed(1), wrist: A.wr ? +(A.wr.rotation.z * 180 / Math.PI).toFixed(1) : null, intake: A.ik ? +(A.ik.rotation.z * 180 / Math.PI).toFixed(1) : null };
    H.stash('hc'); H.stow();
    // the held coral in the drawn gripper at L2-L4, each side
    o.hold = {};
    for (const back of sides) for (const l of [2, 3, 4]) {
      H.stow(); H.flush('blue', 'B', back); H.run(0.1); reefGive('coral'); H.press(B['L' + l]); H.waitU(4); for (let i = 0; i < 30; i++) draw();
      const E = reefHoldPose(player, RS.ss, null, {}); A.ee.getWorldPosition(v); const d = field(v);
      o.hold[RS.ss.pose] = +Math.hypot(d[0] - E.x, d[1] - E.y, d[2] - E.z).toFixed(4); H.stash('hc'); }
    // stow and the ground pickup hold come from the model's gripper too (where the profile takes them from the CAD)
    for (const sp of ['stow', 'intake']) { H.stow(); H.waitU(4); if (sp === 'intake') { H.intake(true); H.run(1.5); } for (let i = 0; i < 30; i++) draw();
      const E = reefHoldPose(player, RS.ss, null, {}); A.ee.getWorldPosition(v); const d = field(v); if (!RP.ss.kin.table[RS.ss.pose]) o.hold[RS.ss.pose] = +Math.hypot(d[0] - E.x, d[1] - E.y, d[2] - E.z).toFixed(4); H.intake(false); H.run(0.2); }   // 9128's ground pickup is its front intake (table hold), not the gripper
    // the four-bar (9128): deployed at stow (luq), folded for L4 forward; the bicep turns about A as the CAD notes say (-18.4 deg)
    if (A.ik) { const N2 = playerMesh.userData.reefCad, fb = () => ({ intake: +(N2.intake.o.rotation.z * 180 / Math.PI).toFixed(2), bicep: +(N2.bicep.o.rotation.z * 180 / Math.PI).toFixed(2), forearm: +(N2.forearm.o.rotation.z * 180 / Math.PI).toFixed(2) });
      H.stow(); H.waitU(4); draw(); o.fourBarStow = fb(); H.flush('blue', 'A', false); reefGive('coral'); H.press(B.L4); H.waitU(4); draw(); o.fourBar = fb(); H.stash('hc'); H.stow(); H.waitU(4); }
    // rigid grip (luq: "it can't shift angles irl"): the held coral's pose in the drawn gripper's frame stays the same through
    // a whole stow -> L4 move (front and back), sampled every physics step
    const M4 = new THREE.Matrix4(), P3 = new THREE.Vector3(), A3 = new THREE.Vector3(), Q = new THREE.Quaternion();
    const rel = p => { draw(); M4.copy(A.ee.matrixWorld).invert(); P3.set(p.x - L / 2, p.z, -(p.y - W / 2)).applyMatrix4(M4); A.ee.getWorldQuaternion(Q); A3.set(p.ax, p.az, -p.ay).applyQuaternion(Q.invert()); return [P3.x, P3.y, P3.z, A3.x, A3.y, A3.z]; };
    o.rigid = {};
    for (const back of sides) { H.stow(); H.waitU(4); H.flush('blue', back ? 'E' : 'C', back); if (back && RS.ss.key === '2910r') { const c = REEF.vol.reefC.blue, dx = player.x - c[0], dy = player.y - c[1], d = Math.sqrt(dx * dx + dy * dy); player.x += dx / d * 0.13; player.y += dy / d * 0.13; }   /* RA19: 2910 scores L4 back about 13 cm off the face, as its auto-align does */ H.run(0.1); const ci = reefGive('coral'), p = P[ci]; H.run(0.1); const r0 = rel(p); let dp = 0, da = 0, n = 0;
      H.press(B.L4); for (let i = 0; i < 4000 * 3; i++) { __sim.step(); if (i % 16) continue; const r = rel(p); n++; dp = Math.max(dp, Math.hypot(r[0] - r0[0], r[1] - r0[1], r[2] - r0[2]));
        const c = Math.min(1, Math.abs(r[3] * r0[3] + r[4] * r0[4] + r[5] * r0[5])); da = Math.max(da, Math.acos(c) * 180 / Math.PI); }
      o.rigid[back ? 'back' : 'front'] = { pose: RS.ss.pose, dp: +dp.toFixed(5), deg: +da.toFixed(3), n, offset: +Math.hypot(r0[0], r0[1], r0[2]).toFixed(4) };
      // holding Intake with a coral held: nothing moves, the coral stays in the gripper, still held
      const sp0 = RS.ss.sp, pose0 = RS.ss.pose, j0 = Object.assign({}, RS.ss.j), rA = rel(p); H.intake(true); H.run(1); const rB = rel(p); H.intake(false); H.run(0.1);
      o.rigid[(back ? 'back' : 'front') + 'Intake'] = { sp: [sp0, RS.ss.sp], pose: [pose0, RS.ss.pose], jointsSame: Object.keys(j0).every(k => Math.abs(RS.ss.j[k] - j0[k]) < 0.01), held: p.st === 'held' && RS.ss.hc === ci, dp: +Math.hypot(rB[0] - rA[0], rB[1] - rA[1], rB[2] - rA[2]).toFixed(5) };
      // place: it leaves from where it is gripped
      H.place(); H.run(0.5); o.rigid[(back ? 'back' : 'front') + 'Placed'] = { st: p.st, lvl: p.sc && p.sc.lvl };
      if (p.st === 'held') H.stash('hc'); H.stow(); }
    // model triangles and draw calls (the robot's meshes after the page merges them)
    let tris = 0, meshes = 0; playerMesh.traverse(x => { if (x.isMesh && x.visible && !x.userData.shadowProxy) { meshes++; const g = x.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
    o.drawn = { tris, meshes };
    return o; }, sides);
  await page.close();
}
// fallback: the model is not in the build -> the placeholder arm on the MK5n base, and the page still loads
{
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  page.on('pageerror', e => errs.push('PAGE: ' + e.message));
  const { VENDOR, DIST } = await import('./reef_lib.mjs'); const path = (await import('node:path')).default, { pathToFileURL } = await import('node:url');
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(() => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: 'mk5n', _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true, reefRobot: '2910r' }));
    let A0; Object.defineProperty(window, 'ASSETS', { configurable: true, get: () => A0, set: v => { if (v) delete v.r2910_25; A0 = v; } }); });
  await page.goto(pathToFileURL(path.join(DIST, 'index.html')).href + '?game=reefscape', { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => window.__cadLoaded === true && FMAP.ready && REEF.ready, null, { timeout: 200000 });
  R.fallback = await page.evaluate(() => { if (menuOpen) closeMenu(); if (!paused) togglePause(); reefDrawRobots(); const A = playerMesh.userData.reefSS, roles = [];
    if (A && A.G) A.G.traverse(x => { if (x.userData.role) roles.push(x.userData.role); });
    return { key: RP.key, model: RP.model, asset: window.__assets.r2910_25, usesCad: robotUsesCad(RP), roles: roles.sort(), hx: RP.hx }; });
  await page.close();
}
await browser.close();
for (const key of ['2910r', '9128r']) {
  const o = R[key], b = o.extras.bumper || {}, near = (a, c, t) => Math.abs(a - c) <= t;
  ok(o.key === key && o.asset === 'ok' && /^r(2910|9128)_25$/.test(o.model), `${key}: its CAD model loaded ${JSON.stringify([o.model, o.asset])}`);
  ok(near(b.x1, o.profile.hx, 0.003) && near(-b.x0, o.profile.hx, 0.003) && near(b.y1, o.profile.hy, 0.003) && near(-b.y0, o.profile.hy, 0.003) && near(o.profile.bot.hx, o.profile.hx, 1e-9), `${key}: bumper box of the model = profile footprint ${JSON.stringify([b, o.profile.hx, o.profile.hy])}`);
  ok((o.extras.modules || []).length === 4 && o.extras.modules.every(m => near(Math.abs(m.x), o.profile.modX, 0.002) && near(Math.abs(m.y), o.profile.modY, 0.002)), `${key}: wheel centres of the model = profile modX/modY ${JSON.stringify(o.extras.modules)}`);
  ok(o.ownMods && o.mods === 4 && o.mk5nModsDrawn === 0 && o.steerTurns === 0.7, `${key}: its own four modules steer (no MK5n modules) ${JSON.stringify([o.mods, o.mk5nModsDrawn, o.steerTurns])}`);
  ok(near(o.profile.mass, key === '2910r' ? 64.41 : 60, 1e-9), `${key}: its own mass ${o.profile.mass}`);
  for (const [k, r] of Object.entries(o.rigid)) {
    if (/Intake$/.test(k)) ok(r.sp[0] === r.sp[1] && r.pose[0] === r.pose[1] && r.jointsSame && r.held && r.dp <= 0.001, `${key} ${k}: Intake with a coral held changes nothing ${JSON.stringify(r)}`);
    else if (/Placed$/.test(k)) ok(r.st === 'scored' && r.lvl === 4, `${key} ${k}: the gripped coral scores L4 ${JSON.stringify(r)}`);
    else ok(r.pose && /^l4/.test(r.pose) && r.dp <= 0.001 && r.deg <= 0.5, `${key} ${k}: held coral fixed in the gripper through stow -> L4 (1 mm / 0.5 deg) ${JSON.stringify(r)}`); }
  const want = key === '2910r' ? ['arm', 'st1', 'st2', 'wrist'] : ['arm', 'bicep', 'car', 'forearm', 'intake', 'st1'];
  ok(want.every(k => o.nodes.includes(k)), `${key}: moving parts ${JSON.stringify(o.nodes)}`);
  ok(o.moves.gripper > 0.5 && o.moves.carriage > 0.5 && Math.abs(o.moves.arm) > 1, `${key}: arm, carriage and gripper move to L4 ${JSON.stringify(o.moves)}`);
  const poses = Object.keys(o.hold), lv = poses.filter(p => /^l[234][FB]$/.test(p));
  ok(lv.length === 6, `${key}: L2-L4 on both sides reached ${JSON.stringify(poses)}`);
  for (const p of poses) ok(o.hold[p] <= 0.03, `${key}: held piece within 3 cm of the drawn gripper at ${p}: ${o.hold[p]} m`);
}
ok(R['9128r'].fourBar && Math.abs(R['9128r'].fourBar.intake - 137.75) < 1 && Math.abs(Math.abs(R['9128r'].fourBar.bicep) - 18.4) < 3 && Math.abs(R['9128r'].fourBarStow.intake) < 1, '9128: intake deployed at stow, folded for L4 forward, the bicep follows (CAD: 18.4 deg) ' + JSON.stringify([R['9128r'].fourBarStow, R['9128r'].fourBar]));
ok(R['2910r'].moves.wrist !== null && Math.abs(R['2910r'].moves.wrist) > 10, '2910: the wrist turns at L4 ' + R['2910r'].moves.wrist);
ok(R.fallback.model === 'mk5n_base' && R.fallback.usesCad && R.fallback.asset === 'missing' && R.fallback.roles.includes('arm-pivot') && R.fallback.hx === R['2910r'].profile.hx, 'missing model: placeholder arm on the MK5n base, own footprint kept ' + JSON.stringify(R.fallback));
report(R, fails, errs);
process.exit(fails.length || errs.length ? 1 : 0);
