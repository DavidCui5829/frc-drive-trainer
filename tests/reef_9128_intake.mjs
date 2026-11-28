// REEFSCAPE 9128 intake in the browser (?game=reefscape, robot 9128; luq 2026-11-26, RA20-RA25):
// - the intake starts folded and the arm at Stow; the first input sends the arm to the cradle (the rest pose from then on),
//   the first intake deploys the intake and it stays down; Stow goes to the cradle; a reset goes back to the starting Stow;
// - driven at 1 m/s into a floor coral lying across its path and one lying along it, with Intake held, the coral passes under
//   the floating roller (which rides up over it) and is in the gripper within 1 s, from the starting Stow (the first intake
//   deploys the intake) and with the intake already deployed;
// - the deployed intake pushes what it does not take (an algae on the carpet stays in front of it, no bounce);
// - super cycling: holding an algae, Intake in coral mode takes a floor coral into the indexer cradle (rigid with the robot,
//   the algae still held); the algae scored in the processor, the gripper takes the coral within 1 s, and it scores on L4
//   rear; a reset empties both; with a coral in the gripper Intake still does nothing;
// - the held algae: pinched into the arc (0.621 m down the arm) when carried, out on the wheels (0.709) at the algae poses:
//   ground algae picked up on the carpet clear of the rear bumper, reef high / low algae, the processor (no jump on the way
//   or at the release), the net from several standoffs and angles;
// - with Intake off a lying coral passes under the floating roller and stops at the bumper; Place at rest with a coral drops
//   nothing (the coral stays in the gripper instead of being let go inside the body);
// - the bumpers on blue are luq's dark navy 0x021835 with the CAD's own "9128" lettering; red stays the alliance red and a
//   REBUILT robot carrying bumperHex keeps the alliance blue.
// - front mark algae (stackAlgaeF) driven into a CORAL MARK: the deployed intake meets the algae first and does not knock
//   it off; the gripper takes it, the coral stays standing (G10);
//   node tests/reef_9128_intake.mjs dist
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', { reefRobot: '9128r' }, errs);
const R = await page.evaluate(() => {
  const H = window.__R, B = H.B, P = REEFP.pieces, V = REEF.vol, pr = RP.ss, out = {};
  const snap = P.map(p => Object.assign({}, p));
  // restore(true): the field's pieces as they started (reef algae in place); restore(): an empty field
  const restore = all => { P.length = 0; for (const q of snap) P.push(Object.assign({}, q)); if (!all) for (const p of P) if (p.st !== 'held') p.st = 'scoredHidden'; reefSSForget(); reefPiecesDirty(); };
  const fresh = () => { restore(); reefSSReset(); player.x = 4.0; player.y = 2.5; player.th = 0; H.still(); };
  const local = p => { const dx = p.x - player.x, dy = p.y - player.y, c = Math.cos(player.th), s = Math.sin(player.th); return { x: dx * c + dy * s, y: -dx * s + dy * c, z: p.z }; };
  const r3 = x => +x.toFixed(3);
  // ---- bumpers: the fabric's colour on blue (meshes are linearised when added: compare in sRGB) and the CAD lettering ----
  { const c = []; playerMesh.traverse(o => { if (o.isMesh && o.material && o.material.map === fabricTex) c.push(o.material.color.clone().convertLinearToSRGB().getHexString()); });
    out.bumper = { colours: [...new Set(c)], meshes: c.length, letters: bumperLayout(playerMesh.children[0]).letters }; }
  // ---- the drawn floating roller: its own node on the intake, turned by the sim's roller angle ----
  { const ss = RS.ss, rl0 = ss.rl; ss.rl = 15; for (let i = 0; i < 3; i++) { syncBotMesh(player, playerMesh); reefDrawRobots(); } const N = playerMesh.userData.reefCad;
    let onIntake = false; if (N && N.roller) for (let o = N.roller.o.parent; o; o = o.parent) if (o === N.intake.o) onIntake = true;
    out.rollerNode = { has: !!(N && N.roller), onIntake, deg: N && N.roller ? +(N.roller.o.rotation.z * 180 / Math.PI).toFixed(3) : null }; ss.rl = rl0; }
  // ---- the starting configuration, the cradle, a reset ----
  fresh(); H.run(0.2); out.start = { pose: RS.ss.pose, arm: r3(RS.ss.j.arm), fold: r3(RS.ss.j.fold), home: RS.ss.home, dep: RS.ss.dep };
  { const o = out.cradle = {}; window.__ap = () => ({ lx: 0.5, ly: 0, rx: 0 }); H.run(0.06); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.still(); H.waitU(3); H.run(0.2);
    o.afterDrive = { pose: RS.ss.pose, arm: r3(RS.ss.j.arm), ext: r3(RS.ss.j.e1 + RS.ss.j.e2), fold: r3(RS.ss.j.fold), home: RS.ss.home };
    reefGive('coral'); player.th = Math.PI; H.press(B.L2); H.waitU(3); H.stash('hc'); H.stow(); H.waitU(3); o.afterStow = { pose: RS.ss.pose, arm: r3(RS.ss.j.arm), fold: r3(RS.ss.j.fold) };
    reefSSReset(); H.run(0.2); o.afterReset = { pose: RS.ss.pose, arm: r3(RS.ss.j.arm), fold: r3(RS.ss.j.fold), home: RS.ss.home, dep: RS.ss.dep }; window.__ap = null; }
  // ---- driving into a floor coral at 1 m/s with Intake held ----
  const drive = (along, deployed) => { fresh();
    if (deployed) { H.intake(true); H.run(0.5); H.intake(false); H.run(0.6); }
    const fold0 = RS.ss.j.fold, pose0 = RS.ss.pose;
    P.push({ t: 'coral', st: 'floor', x: player.x + player.hx + 0.40, y: player.y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: along ? 1 : 0, ay: along ? 0 : 1, az: 0, roll: 0 }); const ci = P.length - 1; reefPiecesDirty();
    H.intake(true); let t = 0, got = -1, rl = 0, cradle = -1, minX = 9;
    for (let i = 0; i < 4000 * 1.5; i++) { player.vx = 1; player.vy = 0; player.w = 0; __sim.step(); t += 1 / 4000; rl = Math.max(rl, RS.ss.rl);
      if (P[ci].st !== 'held') minX = Math.min(minX, local(P[ci]).x);
      if (cradle < 0 && RS.ss.hcc === ci) cradle = t; if (RS.ss.hc === ci) { got = t; break; } }
    H.intake(false); H.still(); H.run(0.1);
    const r = { along, deployed, pose0, fold0: r3(fold0), got: r3(got), cradle: r3(cradle), rollerMaxDeg: r3(rl), dep: RS.ss.dep, foldAfter: r3(RS.ss.j.fold), poseAfter: RS.ss.pose, freeMinX: r3(minX) };
    H.stash('hc'); return r; };
  out.capture = [drive(false, false), drive(true, false), drive(false, true), drive(true, true)];
  // ---- the deployed intake pushes an algae it does not take (Intake not held), no bounce ----
  { fresh(); H.intake(true); H.run(0.5); H.intake(false); H.run(0.6);
    P.push({ t: 'algae', st: 'floor', x: player.x + 0.95, y: player.y, z: ALGAE_R, vx: 0, vy: 0, vz: 0, roll: 0, rax: 1, ray: 0 }); const ai = P.length - 1; reefPiecesDirty();
    let minX = 9, maxAhead = 0; for (let i = 0; i < 4000 * 1.0; i++) { player.vx = 1; player.vy = 0; player.w = 0; __sim.step(); const l = local(P[ai]); minX = Math.min(minX, l.x); maxAhead = Math.max(maxAhead, P[ai].vx - player.vx); }
    H.still(); out.algaePush = { minX: r3(minX), x1: pr.roller.x1, ahead: r3(maxAhead), fold: r3(RS.ss.j.fold) }; }
  // ---- Intake off: a lying coral passes under the floating roller and stops at the bumper (not under the robot) ----
  { fresh(); H.intake(true); H.run(0.5); H.intake(false); H.run(0.6);
    P.push({ t: 'coral', st: 'floor', x: player.x + player.hx + 0.40, y: player.y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, roll: 0 }); const ci = P.length - 1; reefPiecesDirty();
    let minX = 9, rl = 0; for (let i = 0; i < 4000 * 1.0; i++) { player.vx = 1; player.vy = 0; player.w = 0; __sim.step(); minX = Math.min(minX, local(P[ci]).x); rl = Math.max(rl, RS.ss.rl); }
    const endX = local(P[ci]).x; H.still(); H.run(0.2); out.intakeOff = { minX: r3(minX), endX: r3(endX), bumper: r3(player.hx + CORAL_R), rollerMaxDeg: r3(rl), st: P[ci].st, held: RS.ss.hc === ci || RS.ss.hcc === ci }; P[ci].st = 'scoredHidden'; }
  // ---- Place at rest (the cradle) with a coral: nothing happens (it stays in the gripper) ----
  { fresh(); H.press(B.STOW); H.waitU(3); const ci = reefGive('coral'); H.waitU(2); const rest = RS.ss.pose; window.__forceShoot = true; H.run(0.04); window.__forceShoot = false;
    let pose = null, step = 0, rt = REEFP.t, prev = { x: P[ci].x, y: P[ci].y, z: P[ci].z }, inside = 0;
    for (let i = 0; i < 4000 * 1.5; i++) { __sim.step(); if (RS.ss.hc === ci) pose = RS.ss.pose; const q = P[ci], k = Math.round((REEFP.t - rt) / 0.004); rt = REEFP.t;
      if (k > 0 && q.st !== 'held') { step = Math.max(step, Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z) / k); const l = local(q); if (Math.abs(l.x) < player.hx && Math.abs(l.y) < player.hy && l.z < 0.40) inside++; }
      prev = { x: q.x, y: q.y, z: q.z }; }
    out.placeRest = { rest, pose, st: P[ci].st, held: RS.ss.hc === ci, sp: RS.ss.sp, maxStep: +step.toFixed(4), insideSteps: inside }; P[ci].st = 'scoredHidden'; RS.ss.hc = -1; }
  // ---- super cycling ----
  { const o = out.super = {}; fresh(); H.press(B.STOW); H.waitU(3); const ai = reefGive('algae'); H.stow(); H.waitU(3); if (RS.ss.mode !== 'coral') H.press(B.MODE);
    const pose0 = RS.ss.pose, tg0 = RS.ss.tg.arm; P.push({ t: 'coral', st: 'floor', x: player.x + player.hx + 0.25, y: player.y + 0.05, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, roll: 0 }); const ci = P.length - 1; reefPiecesDirty();
    H.intake(true); let t = 0; while (RS.ss.hcc !== ci && t < 1.5) { H.tick(); t += 0.02; } H.intake(false); H.run(0.1);
    o.intake = { t: r3(t), hcc: RS.ss.hcc === ci, ha: RS.ss.ha === ai, hc: RS.ss.hc, pose: RS.ss.pose, samePose: RS.ss.pose === pose0 && RS.ss.tg.arm === tg0, arm: r3(RS.ss.j.arm), fold: r3(RS.ss.j.fold) };
    // rigid with the robot: drive and turn for 0.5 s
    // measured right after each superstructure step (250 Hz: reefStep; the drive runs at 4000 Hz, so between them the robot moves on)
    const l0 = local(P[ci]); let dev = 0, n = 0, t0 = REEFP.t; for (let i = 0; i < 2000; i++) { player.vx = 1.2; player.vy = 0.4; player.w = 2; __sim.step(); if (REEFP.t === t0) continue; t0 = REEFP.t; n++; const l = local(P[ci]); dev = Math.max(dev, Math.hypot(l.x - l0.x, l.y - l0.y, l.z - l0.z)); }
    H.still(); o.rigid = { steps: n, dev: +dev.toFixed(5), at: [r3(l0.x), r3(l0.y), r3(l0.z)], held: P[ci].st === 'held' && RS.ss.hcc === ci, scored: !!P[ci].sc };
    // the algae into the processor, then the hand-off
    const Q = V.proc.blue, d = player.hx + 0.05; player.x = Q.x + Q.nx * d; player.y = Q.y + Q.ny * d; player.th = Math.atan2(Q.ny, Q.nx); H.still(); H.run(0.1);
    H.press(B.L1); H.waitU(2); H.place(); t = 0; while (P[ai].st !== 'scoredHidden' && t < 2) { H.tick(); t += 0.02; } o.proc = { st: P[ai].st, t: r3(t) };
    // the largest move in one superstructure step (250 Hz; a 4000 Hz sim step can run two of them)
    let th = -1, prev = { x: P[ci].x, y: P[ci].y, z: P[ci].z }, step = 0, rt = REEFP.t; t = 0;
    for (let i = 0; i < 4000 * 1.5; i++) { __sim.step(); t += 1 / 4000; const q = P[ci], k = Math.round((REEFP.t - rt) / 0.004); rt = REEFP.t; if (k > 0) step = Math.max(step, Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z) / k); prev = { x: q.x, y: q.y, z: q.z }; if (RS.ss.hc === ci) { th = t; break; } }
    o.handoff = { t: r3(th), pose: RS.ss.pose, hcc: RS.ss.hcc, maxStep: +step.toFixed(4) };
    // then L4 rear
    H.flush('blue', 'A', true); H.run(0.1); H.press(B.L4); const rdy = H.waitU(4); H.place(); t = 0; while (P[ci].st !== 'scored' && t < 2) { H.tick(); t += 0.02; }
    o.l4 = { rdy, pose: RS.ss.pose, st: P[ci].st, lvl: P[ci].sc && P[ci].sc.lvl, t: r3(t) };
    // a reset empties both
    fresh(); H.press(B.STOW); H.waitU(3); const a2 = reefGive('algae'); H.stow(); H.waitU(3); P.push({ t: 'coral', st: 'floor', x: player.x + player.hx + 0.25, y: player.y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, roll: 0 }); const c2 = P.length - 1; reefPiecesDirty();
    H.intake(true); t = 0; while (RS.ss.hcc !== c2 && t < 1.5) { H.tick(); t += 0.02; } H.intake(false); const before = { hcc: RS.ss.hcc === c2, ha: RS.ss.ha === a2 };
    reefSSReset(); H.run(0.3); o.reset = { before, hcc: RS.ss.hcc, ha: RS.ss.ha, hc: RS.ss.hc, coral: P[c2].st, algae: P[a2].st, view: reefSSView(RS.ss).hcc };
    // coral in the gripper: Intake does nothing (no second coral, in the gripper or the cradle)
    fresh(); H.press(B.STOW); H.waitU(3); const c3 = reefGive('coral'); H.waitU(2); P.push({ t: 'coral', st: 'floor', x: player.x + player.hx + 0.25, y: player.y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, roll: 0 }); const c4 = P.length - 1; reefPiecesDirty();
    const poseC = RS.ss.pose, tgC = RS.ss.tg.arm; H.intake(true); H.run(1); const during = { sp: RS.ss.sp, pose: RS.ss.pose }; H.intake(false); H.run(0.1);
    o.coralOnCoral = { hc: RS.ss.hc === c3, hcc: RS.ss.hcc, other: P[c4].st, during, samePose: during.pose === poseC && RS.ss.tg.arm === tgC }; H.stash('hc'); }
  // ---- RA31: Place with Intake still held after the hand-off (ground intake pose) keeps the coral ----
  { fresh(); H.intake(true); P.push({ t: 'coral', st: 'floor', x: player.x + player.hx + 0.25, y: player.y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, roll: 0 }); const ci = P.length - 1; reefPiecesDirty();
    let t = 0; while (RS.ss.hc !== ci && t < 2) { H.tick(); t += 0.02; } const got = RS.ss.hc === ci, sp0 = RS.ss.sp, pose0 = RS.ss.pose;
    window.__forceShoot = true; H.run(0.04); window.__forceShoot = false; H.run(1); const r = { got, sp0, pose0, held: RS.ss.hc === ci, st: P[ci].st, sp: RS.ss.sp }; H.intake(false); H.run(0.1); out.placeIntake = r; H.stash('hc'); }
  // ---- RA32 / RA33: a hand-off half way: frozen while disabled, back into the cradle when the arm leaves; the reverse super cycle ----
  { const o = out.handoffEdge = {}; fresh(); H.press(B.STOW); H.waitU(3); const ai = reefGive('algae'); H.stow(); H.waitU(3); if (RS.ss.mode !== 'coral') H.press(B.MODE);
    P.push({ t: 'coral', st: 'floor', x: player.x + player.hx + 0.25, y: player.y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, roll: 0 }); const ci = P.length - 1; reefPiecesDirty();
    H.intake(true); let t = 0; while (RS.ss.hcc !== ci && t < 1.5) { H.tick(); t += 0.02; } H.intake(false); H.run(0.1);
    H.stash('ha');   // the algae gone: the arm goes to the cradle and the hand-off starts once it is there
    let early = 0; for (let i = 0; i < 4000 * 2 && !(RS.ss.hf > 0.3); i++) { __sim.step(); if (RS.ss.hf > 0 && RS.ss.u < 0.98) early++; }
    o.start = { hf: +RS.ss.hf.toFixed(3), u: +RS.ss.u.toFixed(3), early, pose: RS.ss.pose };
    CDOWN.t = 5; const f0 = RS.ss.hf, z0 = local(P[ci]).z; H.run(0.2); o.disabled = { before: +f0.toFixed(3), after: +RS.ss.hf.toFixed(3), dz: +(local(P[ci]).z - z0).toFixed(4) };
    // an algae-mode intake now (re-enabled just before a 50 Hz control tick, with Intake held and Mode pressed, so the hand-off
    // is still half way): the arm leaves for the ground algae pose, the coral goes back down into the cradle, no jump
    P.push({ t: 'algae', st: 'floor', x: player.x - player.hx - 0.25, y: player.y, z: ALGAE_R, vx: 0, vy: 0, vz: 0, roll: 0, rax: 1, ray: 0 }); const a2 = P.length - 1; reefPiecesDirty();
    H.intake(true); while ((tick + 1) % 80 !== 0) __sim.step(); CDOWN.t = 0; H.tap = B.MODE; o.reEnabledAt = +RS.ss.hf.toFixed(3);
    let step = 0, rt = REEFP.t, prev = local(P[ci]); const fOut = [];
    for (let i = 0; i < 4000 * 2 && RS.ss.ha !== a2; i++) { __sim.step(); const k = Math.round((REEFP.t - rt) / 0.004); rt = REEFP.t; const l = local(P[ci]); if (k > 0) step = Math.max(step, Math.hypot(l.x - prev.x, l.y - prev.y, l.z - prev.z) / k); prev = l; if (i % 400 === 0) fOut.push(+RS.ss.hf.toFixed(2)); }
    const lc = local(P[ci]); o.back = { hf: RS.ss.hf, hcc: RS.ss.hcc === ci, ha: RS.ss.ha === a2, pose: RS.ss.pose, maxStep: +step.toFixed(4), at: [+lc.x.toFixed(3), +lc.z.toFixed(3)], fOut };
    H.intake(false); H.run(0.3); o.after = { hcc: RS.ss.hcc === ci, ha: RS.ss.ha === a2, pose: RS.ss.pose, hf: RS.ss.hf }; H.press(B.MODE); }
  // ---- the algae hold (lower, RA25): reef algae, processor, net ----
  { const o = out.algae = { hold: pr.kin.algae, reach: pr.kin.algaeReach };
    // carried: pinched in the arc
    { restore(true); reefSSReset(); player.x = 6.2; player.y = 2.0; player.th = 0; H.still(); reefGive('algae'); H.waitU(2); H.run(0.2); const E = reefHoldLocal(player, RS.ss, {}); o.carried = { pose: RS.ss.pose, ao: r3(RS.ss.ao), x: r3(E.x), z: r3(E.z) }; H.stash('ha'); }
    // ground algae behind the robot (it picks up over its rear)
    { restore(); reefSSReset(); player.x = 6.2; player.y = 2.0; player.th = 0; H.still(); H.press(B.MODE); if (RS.ss.mode !== 'algae') H.press(B.MODE);
      P.push({ t: 'algae', st: 'floor', x: player.x - player.hx - 0.25, y: player.y, z: ALGAE_R, vx: 0, vy: 0, vz: 0, roll: 0, rax: 1, ray: 0 }); const ai = P.length - 1; reefPiecesDirty();
      H.intake(true); let t = 0; while (RS.ss.ha !== ai && t < 2) { H.tick(); t += 0.02; } H.waitU(2); const E = reefHoldLocal(player, RS.ss, {}); o.ground = { got: RS.ss.ha === ai, t: r3(t), pose: RS.ss.pose, ao: r3(RS.ss.ao), x: r3(E.x), z: r3(E.z), edge: r3(E.x + ALGAE_R), bumper: -player.hx };
      H.intake(false); H.run(0.5); const E2 = reefHoldLocal(player, RS.ss, {}); o.groundCarried = { pose: RS.ss.pose, ao: r3(RS.ss.ao), x: r3(E2.x), z: r3(E2.z) }; H.press(B.MODE); H.stash('ha'); }
    for (const [lvl, bit, letter] of [['high', B.L3, 'A'], ['low', B.L2, 'C']]) { restore(true); reefSSReset(); H.flush('blue', letter, true); H.run(0.2);
      H.press(bit); H.intake(true); let t = 0; while (RS.ss.ha < 0 && t < 2) { H.tick(); t += 0.02; } H.intake(false); H.run(0.1); o[lvl] = { got: RS.ss.ha >= 0, t: r3(t) }; H.stash('ha'); }
    // processor: the largest move of the algae in one superstructure step, from the carry pose through the release
    { restore(true); reefSSReset(); const Q = V.proc.blue, d = player.hx + 0.05; player.x = Q.x + Q.nx * d; player.y = Q.y + Q.ny * d; player.th = Math.atan2(Q.ny, Q.nx); H.still(); H.run(0.2);
      const ai = reefGive('algae'); H.waitU(2); H.run(0.2); let step = 0, rt = REEFP.t, prev = { x: P[ai].x, y: P[ai].y, z: P[ai].z }, t = 0, rel = -1;
      const track = n => { for (let i = 0; i < n; i++) { __sim.step(); t += 1 / 4000; const q = P[ai], k = Math.round((REEFP.t - rt) / 0.004); rt = REEFP.t; if (k > 0 && q.st !== 'scoredHidden') step = Math.max(step, Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z) / k); if (rel < 0 && q.st !== 'held') rel = t; prev = { x: q.x, y: q.y, z: q.z }; } };
      window.__R.tap = B.L1; track(160); track(4000 * 1.5); window.__forceShoot = true; track(160); window.__forceShoot = false; track(4000 * 1.0);
      o.proc = { st: P[ai].st, release: r3(rel), maxStep: +step.toFixed(4) }; }
    // the net from several standoffs and headings (back to the net: it scores over its rear)
    o.net = []; for (const dd of [0.85, 0.95, 1.05]) for (const da of [-0.15, 0, 0.15]) { restore(true); reefSSReset(); const N = V.net.blue; player.x = L / 2 - dd; player.y = (N.y0 + N.y1) / 2; player.th = Math.PI + da; H.still(); H.run(0.2);
      const ai = reefGive('algae'); H.press(B.L4); H.waitU(2); H.run(0.2); const E = reefHoldPose(player, RS.ss, null, {}); H.place(); let t = 0; while (P[ai].st !== 'scored' && t < 2) { H.tick(); t += 0.02; }
      o.net.push({ d: dd, a: da, st: P[ai].st, t: r3(t), centre: r3(E.z), bottom: r3(E.z - ALGAE_R), netTop: r3(N.z1) }); } }
  // ---- mark algae forward (stackAlgaeF: the arm reaches over the deployed intake, fold.keepDown), front first into a CORAL
  // MARK: at 0.5 m/s right after Mark Algae + Intake (the intake meets the algae before the arm is there) and at 1 m/s with
  // the arm there; the gripper takes the algae off the coral, which stays standing, and the intake never knocks it off (G10) ----
  out.mark = []; for (const [v, wait] of [[0.5, false], [1, true]]) { restore(true); reefSSReset();
    const ai = P.findIndex(p => p.t === 'algae' && p.st === 'perch'), a = P[ai], ci = P.findIndex(q => q.t === 'coral' && q.st === 'stand' && Math.abs(q.x - a.x) < 1e-6 && Math.abs(q.y - a.y) < 1e-6); a.on = P[ci];
    for (let i = 0; i < P.length; i++) if (i !== ai && i !== ci) P[i].st = 'scoredHidden'; reefPiecesDirty();
    player.x = a.x + 1.3; player.y = a.y; player.th = Math.PI; H.still(); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 });
    H.press(B.STOW); H.waitU(3); if (RS.ss.mode !== 'algae') H.press(B.MODE); H.press(B.L1); H.intake(true); if (wait) { H.waitU(3); H.run(0.3); }
    let t = 0, got = -1, off = -1, touch = -1; const sm = [];
    for (let i = 0; i < 4000 * 2; i++) { player.vx = -v; player.vy = 0; player.w = 0; __sim.step(); t += 1 / 4000;
      if (a.st === 'perch' && touch < 0 && reefIntakeHit(player, a, pieceSamples(a, sm))) touch = t; if (off < 0 && a.st !== 'perch' && a.st !== 'held') off = t; if (RS.ss.ha === ai) { got = t; break; } }
    H.intake(false); H.still(); out.mark.push({ v, wait, pose: RS.ss.pose, touch: r3(touch), got: r3(got), off: r3(off), coral: P[ci].st }); H.stash('ha'); window.__ap = null; }
  return out; });
const b = R.bumper; // (the page stores colours in linear space; read back in sRGB they may round one step: 01/02)
const near = (h, w) => [0, 2, 4].every(k => Math.abs(parseInt(h.slice(k, k + 2), 16) - parseInt(w.slice(k, k + 2), 16)) <= 1);
ok(b.colours.length === 1 && near(b.colours[0], '021835') && b.meshes > 0 && b.letters, 'bumpers on blue: dark navy 021835 with the CAD lettering ' + JSON.stringify(b));
ok(R.rollerNode.has && R.rollerNode.onIntake && Math.abs(R.rollerNode.deg - 15) < 1e-6, 'the floating roller is its own model node on the intake and turns with the sim ' + JSON.stringify(R.rollerNode));
const s = R.start; ok(s.pose === 'stow' && Math.abs(s.arm - 110) < 0.5 && Math.abs(s.fold - 137.75) < 0.01 && !s.home && !s.dep, 'starts at Stow, intake folded ' + JSON.stringify(s));
const c = R.cradle; ok(c.afterDrive.home && c.afterDrive.pose === 'cradle' && Math.abs(c.afterDrive.arm - 270) < 1 && Math.abs(c.afterDrive.ext - 0.199) < 0.005 && c.afterDrive.fold > 137.7, 'the first input (a stick) sends the arm to the cradle, intake still folded ' + JSON.stringify(c.afterDrive));
ok(c.afterStow.pose === 'cradle' && Math.abs(c.afterStow.arm - 270) < 1, 'Stow goes to the cradle ' + JSON.stringify(c.afterStow));
ok(c.afterReset.pose === 'stow' && Math.abs(c.afterReset.arm - 110) < 0.5 && c.afterReset.fold > 137.7 && !c.afterReset.home && !c.afterReset.dep, 'a reset goes back to the starting Stow, intake folded ' + JSON.stringify(c.afterReset));
for (const r of R.capture) ok(r.got > 0 && r.got <= 1 && r.dep && r.foldAfter < 0.01 && r.poseAfter === 'cradle' && r.rollerMaxDeg > 1 && r.rollerMaxDeg <= 20.950804 + 1e-9 && (r.deployed ? r.fold0 < 0.01 : r.fold0 > 137.7),
  `coral ${r.along ? 'along' : 'across'} its path at 1 m/s, intake ${r.deployed ? 'deployed' : 'stowed at the start'}: in the gripper within 1 s, the roller rides up, the intake stays deployed ${JSON.stringify(r)}`);
const a = R.algaePush; ok(a.minX >= a.x1 + 0.2032 - 0.02 && a.ahead <= 0.05 && a.fold < 0.01, 'the deployed intake pushes an algae it does not take (stays in front of the wheels) ' + JSON.stringify(a));
const S = R.super;
ok(S.intake.hcc && S.intake.ha && S.intake.hc < 0 && S.intake.t <= 1 && S.intake.samePose && S.intake.pose === 'algaeStow' && S.intake.fold < 0.01, 'holding an algae, Intake in coral mode puts a floor coral in the cradle; the arm stays with the algae ' + JSON.stringify(S.intake));
ok(S.rigid.held && S.rigid.steps > 100 && S.rigid.dev < 0.001 && !S.rigid.scored, 'the cradle coral is rigid with the robot while it drives and turns ' + JSON.stringify(S.rigid));
ok(S.proc.st === 'scoredHidden' && S.handoff.pose === 'cradle' && S.handoff.t > 0 && S.handoff.t <= 1 && S.handoff.hcc === -1 && S.handoff.maxStep < 0.01, 'algae in the processor, then the gripper takes the cradle coral within 1 s, no jump ' + JSON.stringify([S.proc, S.handoff]));
ok(S.l4.rdy && S.l4.st === 'scored' && S.l4.lvl === 4, 'that coral scores on L4 rear ' + JSON.stringify(S.l4));
ok(S.reset.before.hcc && S.reset.before.ha && S.reset.hcc === -1 && S.reset.ha === -1 && S.reset.hc === -1 && S.reset.coral !== 'held' && S.reset.algae !== 'held' && S.reset.view === -1, 'a reset empties the cradle and the gripper ' + JSON.stringify(S.reset));
ok(S.coralOnCoral.hc && S.coralOnCoral.hcc === -1 && S.coralOnCoral.other !== 'held' && S.coralOnCoral.samePose, 'with a coral in the gripper Intake does nothing ' + JSON.stringify(S.coralOnCoral));
const pi = R.placeIntake; ok(pi.got && pi.sp0 === 'intake' && pi.pose0 === 'groundCoral' && pi.held && pi.st === 'held', 'Place with Intake held after the hand-off (ground intake pose) keeps the coral (RA31) ' + JSON.stringify(pi));
const he = R.handoffEdge;
ok(he.start.hf > 0.3 && he.start.early === 0 && he.start.pose === 'cradle', 'the hand-off moves only with the arm at the cradle pose (RA33) ' + JSON.stringify(he.start));
ok(he.disabled.after === he.disabled.before && Math.abs(he.disabled.dz) < 1e-4, 'disabled: the hand-off is frozen ' + JSON.stringify(he.disabled));
ok(he.reEnabledAt > 0.2 && he.reEnabledAt < 1 && he.back.fOut.length > 0 && he.back.hf === 0 && he.back.hcc && he.back.ha && he.back.pose === 'groundAlgae' && he.back.maxStep <= 0.01 && Math.abs(he.back.at[0] - 0.003) < 0.002 && Math.abs(he.back.at[1] - 0.206) < 0.002, 'an algae-mode intake mid hand-off: the coral goes back into the cradle (no step over 1 cm) and the algae is taken into the gripper (RA32) ' + JSON.stringify([he.reEnabledAt, he.back]));
ok(he.after.hcc && he.after.ha && he.after.pose === 'algaeStow', 'then carried: algae in the gripper, coral in the cradle ' + JSON.stringify(he.after));
const A = R.algae;
ok(A.carried.pose === 'algaeStow' && Math.abs(A.carried.ao - 0.621) < 1e-6, 'a carried algae is pinched in the arc (0.621 m down the arm) ' + JSON.stringify(A.carried));
ok(A.ground.got && A.ground.t <= 1.5 && Math.abs(A.ground.ao - 0.709) < 1e-6 && A.ground.edge <= A.ground.bumper + 0.012 && Math.abs(A.ground.z - 0.2032) < 0.02, 'ground algae: picked up on the carpet over the rear, the ball out on the wheels (its edge at most 1.2 cm into the rear bumper line, as the CAD) ' + JSON.stringify(A.ground));
ok(A.groundCarried.pose === 'algaeStow' && Math.abs(A.groundCarried.ao - 0.621) < 1e-6, 'then carried pinched ' + JSON.stringify(A.groundCarried));
ok(A.high.got && A.low.got, 'reef high and low algae taken ' + JSON.stringify([A.high, A.low]));
ok(A.proc.st === 'scoredHidden' && A.proc.release > 0 && A.proc.maxStep <= 0.03, 'processor: scores, the algae never moves more than 3 cm in a step (carry -> processor pose -> release) ' + JSON.stringify(A.proc));
// (the CAD's own check: the ball bottom 2.269 m over its net top 2.239 m; the field's net box top is 2.442 m: the ball centre is over it)
for (const n of A.net) ok(n.st === 'scored' && n.bottom >= 2.239 && n.centre >= n.netTop, 'net from ' + n.d + ' m, heading off by ' + n.a + ' rad: scores, the ball where the CAD has it (bottom over the CAD net top, centre over the field net box) ' + JSON.stringify(n));
for (const m of R.mark) ok(m.pose === 'stackAlgaeF' && m.got > 0 && m.off < 0 && m.coral === 'stand' && (m.wait || (m.touch > 0 && m.touch < m.got)),
  `9128 front mark algae at ${m.v} m/s${m.wait ? ' (arm there)' : ' (the intake meets it first)'}: taken off the CORAL MARK, never knocked off, the coral still standing ${JSON.stringify(m)}`);
const io = R.intakeOff; ok(io.minX >= io.bumper - 0.012 && io.endX <= io.bumper + 0.03 && io.rollerMaxDeg > 0 && !io.held && io.st !== 'held', 'Intake off: a lying coral passes under the floating roller and stops at the bumper ' + JSON.stringify(io));
const pz = R.placeRest; ok(pz.rest === 'cradle' && pz.pose === 'cradle' && pz.held && pz.sp === 'stow' && pz.insideSteps === 0, 'Place at rest with a coral does nothing: it stays in the gripper (not let go inside the body) ' + JSON.stringify(pz));
// red alliance and a REBUILT robot (a second and third page)
{ const pg = await openPage(browser, '?game=reefscape', { reefRobot: '9128r', alliance: 'red' }, errs);
  R.red = await pg.evaluate(() => { const c = []; playerMesh.traverse(o => { if (o.isMesh && o.material && o.material.map === fabricTex) c.push(o.material.color.clone().convertLinearToSRGB().getHexString()); }); return { colours: [...new Set(c)], want: M.red.color.getHexString() }; }); await pg.close();
  ok(R.red.colours.length === 1 && R.red.colours[0] === R.red.want, 'red alliance: 9128 bumpers stay the alliance red ' + JSON.stringify(R.red));
  const pb = await openPage(browser, '', { robot: '5829', alliance: 'blue' }, errs);
  R.rebuilt = await pb.evaluate(() => { const fab = () => { const c = []; playerMesh.traverse(o => { if (o.isMesh && o.material && o.material.map === fabricTex) c.push(o.material.color.clone().convertLinearToSRGB().getHexString()); }); return [...new Set(c)]; };
    const before = fab(), had = Object.values(ROBOTS).some(P => P && P.bumperHex != null), nb = RP.nativeBumpers;
    RP.bumperHex = 0x021835; RP.nativeBumpers = true; rebuildRobots(); const after = fab(); delete RP.bumperHex; if (nb) RP.nativeBumpers = nb; else delete RP.nativeBumpers; rebuildRobots(); return { fm: FM, robot: RP.key, before, after, had }; });   // as an imported robot with its own bumpers
  await pb.close();
  ok(R.rebuilt.fm !== 'reefscape' && !R.rebuilt.had && R.rebuilt.after.length > 0 && !R.rebuilt.after.includes('021835') && !R.rebuilt.after.includes('011835'), 'REBUILT: no robot carries bumperHex, and one that did keeps its alliance colour (the hook is REEFSCAPE only) ' + JSON.stringify(R.rebuilt)); }
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
