// REEFSCAPE 2910 in the browser (?game=reefscape, robot 2910; luq 2026-11-27, RA34-RA35):
// - L1 intake mode ("hotdog"): the IMODE button toggles it (with a short toast) only while no coral is held;
// - in L1 mode the intake is the code's horizontal ground intake (GROUND_CORAL_HORIZONTAL): driven at 0.5 m/s into a floor
//   coral lying across its path and one lying along it, with Intake held, the coral is picked up sideways (axis along the
//   robot's y) within 1.5 s;
// - the sideways coral is held rigidly in the drawn gripper (its pose in the gripper's frame stays the same through intake
//   -> hold (L1_CORAL_FRONT) -> L1 (L1_CORAL_BASE)), across the mouth, never inside the robot;
// - L1 then Place drops it flat into the trough, where it scores L1: from the code's own L1 standoff (21 in from the tag,
//   bumper 0.108 m off the face), flush, and 0.15 m off, on the blue and the red REEF;
// - the bumpers are the CAD's own (no rebuilt pads), alliance-coloured on blue and red, with the number on each side, and
//   their box is the physics footprint.
//   node tests/reef_2910.mjs dist [screenshot folder]
import { launch, openPage, report } from './reef_lib.mjs';
import fs from 'node:fs'; import path from 'node:path';
const SHOTS = process.argv[3] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const R = {};
// in-page helpers for this test (installed on each page)
const SETUP = () => {
  const H = window.__R, P = REEFP.pieces, r3 = x => +x.toFixed(3);
  const snap = P.map(p => Object.assign({}, p));
  window.__T = {
    r3,
    // an empty field (no pieces in play), the profile's state fresh, the robot in open carpet facing -x
    fresh: () => { P.length = 0; for (const q of snap) P.push(Object.assign({}, q)); for (const p of P) p.st = 'scoredHidden'; reefSSForget(); reefPiecesDirty(); reefSSReset(); player.x = 6.0; player.y = 2.0; player.th = Math.PI; H.still(); H.run(0.1); },
    local: p => { const dx = p.x - player.x, dy = p.y - player.y, c = Math.cos(player.th), s = Math.sin(player.th); return { x: dx * c + dy * s, y: -dx * s + dy * c, z: p.z, ax: p.ax * c + p.ay * s, ay: -p.ax * s + p.ay * c, az: p.az }; },
    draw: () => { syncBotMesh(player, playerMesh); reefDrawRobots(); playerMesh.updateMatrixWorld(true); },
    // the held coral's pose in the drawn gripper's frame (the CAD wrist node)
    rel: p => { window.__T.draw(); const A = playerMesh.userData.reefSS, M4 = new THREE.Matrix4().copy(A.ee.matrixWorld).invert(), Q = new THREE.Quaternion();
      const P3 = new THREE.Vector3(p.x - L / 2, p.z, -(p.y - W / 2)).applyMatrix4(M4); A.ee.getWorldQuaternion(Q); const A3 = new THREE.Vector3(p.ax, p.az, -p.ay).applyQuaternion(Q.invert());
      return [P3.x, P3.y, P3.z, A3.x, A3.y, A3.z]; },
    shot: (cam, look) => { window.__T.draw(); if (typeof reefDraw === 'function') reefDraw(); const p = playerMesh.position, th = player.th, ca = Math.cos(th), sa = Math.sin(th);
      const at = (fx, ly, z) => new THREE.Vector3(p.x + fx * ca - ly * sa, z, p.z - (fx * sa + ly * ca));
      camera.position.copy(at(...cam)); camera.lookAt(at(...look)); camera.updateMatrixWorld(true); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
    fabric: () => { const c = []; playerMesh.traverse(o => { if (o.isMesh && o.visible && o.material && o.material.map === fabricTex) c.push(o.material.color.clone().convertLinearToSRGB().getHexString()); }); return [...new Set(c)]; },
  };
};
const save = (name, url) => { if (SHOTS && url) fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(url.split(',')[1], 'base64')); };
const shots = !!SHOTS;

// the place routine (installed on each page with the helpers)
const PLACE = () => { window.place = (al, stand, shot) => {
  const H = window.__R, B = H.B, T = window.__T, P = REEFP.pieces, r3 = T.r3, o = { al, stand };
  T.fresh(); RS.ss.imode = 'l1'; const ci = reefGive('coral'), p = P[ci]; H.run(0.8);
  H.flush(al, 'A', false); const Tr = REEF.vol.trough.find(t => t.al === al && t.face === REEF.vol.br.find(b => b.al === al && b.letter === 'A').face);
  // flush is 1 cm off the face; T.n points out of the REEF
  player.x += Tr.nx * (stand - 0.01); player.y += Tr.ny * (stand - 0.01); H.still();
  H.press(B.L1); H.waitU(3); H.run(0.3); const l = T.local(p), E = reefHoldPose(player, RS.ss, null, {});
  o.pose = RS.ss.pose; o.atL1 = { x: r3(l.x), z: r3(l.z), ay: r3(Math.abs(l.ay)), dep: r3(-((E.x - Tr.cx) * Tr.nx + (E.y - Tr.cy) * Tr.ny)) };
  const url = shot ? T.shot([0.35, -1.0, 1.1], [0.62, 0, 0.55]) : null;
  H.place(); let t = 0; while (t < 3 && !(p.sc && p.sc.k)) { H.tick(); t += 0.02; }
  const dx = p.x - Tr.cx, dy = p.y - Tr.cy; o.result = { st: p.st, sc: p.sc ? p.sc.k : null, scAl: p.sc ? p.sc.al : null, t: r3(t), dep: r3(-(dx * Tr.nx + dy * Tr.ny)), u: r3(-dx * Tr.ny + dy * Tr.nx), z: r3(p.z), flat: r3(Math.hypot(p.ax, p.ay)) };
  o.shotAfter = shot ? T.shot([0.35, -1.0, 1.1], [0.62, 0, 0.55]) : null; o.shotAt = url; return o; }; };
// ---------------- blue page: the L1 intake mode, the bumpers on blue, L1 on the blue REEF ----------------
{ const page = await openPage(browser, '?game=reefscape', { reefRobot: '2910r', gfx: 'high' }, errs); await page.evaluate(SETUP);
  const out = await page.evaluate(shots => {
    const H = window.__R, B = H.B, T = window.__T, P = REEFP.pieces, r3 = T.r3, o = { shots: {} };
    // ---- the toggle: with no coral only, with a toast ----
    T.fresh(); const tg = o.toggle = { start: RS.ss.imode };
    H.press(B.IMODE); H.run(0.05); tg.on = RS.ss.imode; tg.toastOn = $('toast').textContent;
    H.press(B.IMODE); H.run(0.05); tg.off = RS.ss.imode; tg.toastOff = $('toast').textContent;
    H.press(B.IMODE); H.run(0.05); tg.on2 = RS.ss.imode;
    reefGive('coral'); H.run(0.1); H.press(B.IMODE); H.run(0.05); tg.heldL1 = RS.ss.imode; H.stash('hc'); H.stow();
    RS.ss.imode = 'normal'; reefGive('coral'); H.run(0.1); H.press(B.IMODE); H.run(0.05); tg.heldNormal = RS.ss.imode; H.stash('hc');
    // ---- sideways pickup: driven at 0.5 m/s into a floor coral, Intake held ----
    const pick = along => { T.fresh(); RS.ss.imode = 'l1'; const c = Math.cos(player.th), s = Math.sin(player.th), d = player.hx + 0.55;
      // across the path: axis along the robot's y; along the path: axis along x (the rollers index it to horizontal)
      P.push({ t: 'coral', st: 'floor', x: player.x + c * d, y: player.y + s * d, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: along ? c : -s, ay: along ? s : c, az: 0, roll: 0 }); const ci = P.length - 1; reefPiecesDirty();
      H.intake(true); let got = -1, t = 0, pose = null, minX = 9;
      for (let i = 0; i < 4000 * 1.5; i++) { player.vx = 0.5 * c; player.vy = 0.5 * s; player.w = 0; __sim.step(); t += 1 / 4000; if (P[ci].st !== 'held') minX = Math.min(minX, T.local(P[ci]).x); if (RS.ss.hc === ci) { got = t; pose = RS.ss.pose; break; } }
      H.still(); H.run(0.2); const l = T.local(P[ci]);
      return { along, got: r3(got), pose, held: RS.ss.hc === ci, ci, freeMinX: r3(minX), local: { x: r3(l.x), y: r3(l.y), z: r3(l.z), ay: r3(Math.abs(l.ay)) }, joints: { arm: r3(RS.ss.j.arm), wrist: r3(RS.ss.j.wrist) } }; };
    o.pick = [pick(false), pick(true)];
    if (shots) o.shots.intake = T.shot([1.15, 0.85, 0.45], [0.6, 0, 0.08]);
    // ---- rigid hold: intake -> hold (Intake let go) -> L1 -> back to the hold, sampled every 4 ms in the gripper's frame ----
    { const ci = o.pick[1].ci, p = P[ci], r0 = T.rel(p); let dp = 0, da = 0, n = 0, minAy = 1, minZ = 9, minX = 9; const poses = new Set([RS.ss.pose]);
      const sample = s => { for (let i = 0; i < 4000 * s; i++) { __sim.step(); if (i % 16) continue; const r = T.rel(p); n++; poses.add(RS.ss.pose); dp = Math.max(dp, Math.hypot(r[0] - r0[0], r[1] - r0[1], r[2] - r0[2]));
        da = Math.max(da, Math.acos(Math.min(1, Math.abs(r[3] * r0[3] + r[4] * r0[4] + r[5] * r0[5]))) * 180 / Math.PI); const l = T.local(p); minAy = Math.min(minAy, Math.abs(l.ay)); minZ = Math.min(minZ, l.z); minX = Math.min(minX, l.x); } };
      H.intake(false); sample(1.0); const hold = { pose: RS.ss.pose, local: (l => ({ x: r3(l.x), z: r3(l.z) }))(T.local(p)) };
      if (shots) o.shots.hold = T.shot([1.1, 0.9, 1.0], [0.6, 0, 0.62]);
      H.tap = B.L1; sample(1.2); const l1 = { pose: RS.ss.pose, local: (l => ({ x: r3(l.x), z: r3(l.z) }))(T.local(p)) };
      H.tap = B.L1; sample(1.0);
      o.rigid = { poses: [...poses], hold, l1, n, dp: +dp.toFixed(5), deg: +da.toFixed(3), minAy: r3(minAy), minZ: r3(minZ), minX: r3(minX), still: p.st === 'held' && RS.ss.hc === ci }; H.stash('hc'); }
    // ---- bumpers on blue: the CAD's own (no rebuilt pads), the alliance blue, the number on each side, box = footprint ----
    { const G = playerMesh, Rt = G.children[0]; let cad = 0, pads = 0, hidden = 0, nums = 0; const bx = new THREE.Box3(), v = new THREE.Vector3(), inv = new THREE.Matrix4(); G.updateMatrixWorld(true); inv.copy(G.matrixWorld).invert();
      G.traverse(x => { if (!x.isMesh || !x.material) return; let inR = false; for (let a = x; a; a = a.parent) if (a === Rt) inR = true;
        if (x.material.map === fabricTex) { if (inR) { cad++; const A = x.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, x.matrixWorld), dq = A.normalized ? (A.array instanceof Int16Array ? 32767 : A.array instanceof Uint16Array ? 65535 : A.array instanceof Int8Array ? 127 : 255) : 1;
          for (let i = 0; i < A.count; i++) { v.set(A.getX(i) / dq, A.getY(i) / dq, A.getZ(i) / dq).applyMatrix4(m); bx.expandByPoint(v); } } else pads++; }
        if (x.userData.bumperCovered && !x.visible) hidden++;
        if (!inR && x.material.isMeshBasicMaterial && x.material.map && /Plane/.test(x.geometry.type)) nums++; });
      o.bumper = { native: !!RP.nativeBumpers, cadMeshes: cad, pads, hidden, numbers: nums, colours: T.fabric(), want: M.blue.color.getHexString(),
        box: { x0: r3(bx.min.x), x1: r3(bx.max.x), y0: r3(-bx.max.z), y1: r3(-bx.min.z), z0: r3(bx.min.y), z1: r3(bx.max.y) }, hx: player.hx, hy: player.hy, letters: bumperLayout(Rt).letters };
      if (shots) { T.fresh(); o.shots.bumperBlue = T.shot([1.4, 1.2, 0.5], [0, 0, 0.15]); } }
    return o; }, shots);
  for (const [k, u] of Object.entries(out.shots)) save('2910_' + k, u); delete out.shots; Object.assign(R, out);
  // ---- L1 from a standoff: the trough scores (blue face A here; red face A on the red page below) ----
  await page.evaluate(PLACE); R.place = [];
  for (const stand of [0.108, 0.01, 0.15]) { const r = await page.evaluate(([stand, shot]) => window.place('blue', stand, shot), [stand, shots && stand === 0.108]);
    save('2910_L1_at_trough', r.shotAt); save('2910_L1_scored', r.shotAfter); delete r.shotAt; delete r.shotAfter; R.place.push(r); }
  await page.close(); }
// ---------------- red page: L1 on the red REEF, and the bumpers on red ----------------
{ const page = await openPage(browser, '?game=reefscape', { reefRobot: '2910r', alliance: 'red', gfx: 'high' }, errs); await page.evaluate(SETUP); await page.evaluate(PLACE);
  const r = await page.evaluate(() => window.place('red', 0.108, false)); delete r.shotAt; delete r.shotAfter; R.place.push(r);
  R.red = await page.evaluate(shots => { const T = window.__T; T.fresh(); const o = { native: !!RP.nativeBumpers, colours: T.fabric(), want: M.red.color.getHexString() }; if (shots) o.shot = T.shot([1.4, 1.2, 0.5], [0, 0, 0.15]); return o; }, shots);
  save('2910_bumperRed', R.red.shot); delete R.red.shot;
  await page.close(); }
await browser.close();

// ---------------- checks ----------------
const tg = R.toggle;
ok(tg.start === 'normal' && tg.on === 'l1' && tg.off === 'normal' && tg.on2 === 'l1' && /L1 intake mode/.test(tg.toastOn) && /Normal intake mode/.test(tg.toastOff), 'IMODE toggles L1 intake mode with a toast ' + JSON.stringify(tg));
ok(tg.heldL1 === 'l1' && tg.heldNormal === 'normal', 'IMODE does nothing with a coral held ' + JSON.stringify(tg));
for (const k of R.pick) ok(k.held && k.got > 0 && k.got <= 1.5 && k.pose === 'groundCoralH' && k.local.ay > 0.999 && Math.abs(k.local.y) < 0.01 && k.local.x > 0.5,
  `L1 mode picks up a floor coral lying ${k.along ? 'along' : 'across'} the path sideways (axis along y, in front of the bumper) ` + JSON.stringify(k));
const rg = R.rigid;
ok(rg.still && rg.dp < 0.001 && rg.deg < 0.1 && rg.minAy > 0.999 && rg.poses.includes('l1High') && rg.poses.includes('l1Trough') && rg.minX > 0.43 && rg.minZ > 0.05,
  'the sideways coral is held rigidly in the gripper across the mouth (intake -> hold -> L1), outside the bumper ' + JSON.stringify(rg));
for (const q of R.place) ok(!q.err && q.pose === 'l1Trough' && q.atL1.ay > 0.999 && q.result.sc === 'L1' && q.result.scAl === q.al && q.result.flat > 0.99,
  `L1 trough: Place drops the sideways coral flat into the ${q.al} trough and it scores L1 (bumper ${q.stand} m off) ` + JSON.stringify(q));
const b = R.bumper, near = (a, c, t) => Math.abs(a - c) <= t;
ok(b.native && b.cadMeshes > 0 && b.pads === 0 && b.hidden === 0 && b.numbers === 4 && !b.letters, '2910 bumpers: the CAD bumpers (no rebuilt pads, none hidden), the number on all four sides ' + JSON.stringify(b));
ok(b.colours.length === 1 && b.colours[0] === b.want, '2910 bumpers on blue: the alliance blue ' + JSON.stringify(b.colours) + ' want ' + b.want);
ok(near(b.box.x1, b.hx, 0.003) && near(-b.box.x0, b.hx, 0.003) && near(b.box.y1, b.hy, 0.003) && near(-b.box.y0, b.hy, 0.003), '2910 bumpers: their box is the collision footprint ' + JSON.stringify(b));
ok(R.red.native && R.red.colours.length === 1 && R.red.colours[0] === R.red.want, '2910 bumpers on red: the alliance red ' + JSON.stringify(R.red));
report(R, fails, errs);
process.exit(fails.length || errs.length ? 1 : 0);
