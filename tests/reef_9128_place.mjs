// REEFSCAPE 9128 places by dropping onto the branch (RA39, luq: "make 9128 go down when placing, not just outtake ... the
// cad positions were it when it is right about to place"). From each level's pose, lined up at a branch (rear and front,
// the bumper 1 cm off and flush), Place moves the mechanism to the level's drop pose at the joints' own speed (L2 / L3:
// the carriage 1.5 in lower; L4: the carriage 3.07 / 3.31 in lower and the arm 15 deg down to level). At L4 the coral is
// carried at least 2 in down the pipe; at L2 / L3 (the coral's end already at the tip, the coral off the branch's angle) it
// is let go as the drop starts. It ends scored on that branch, and at no step (held or free) does the pipe go into the
// coral's wall by more than 1 cm (it never passes through the pole). Place away from the REEF still drops and lets
// go (the coral falls to the carpet); L1 is unchanged (no drop). Reports the Place-to-score times.
//   node tests/reef_9128_place.mjs dist [screenshot folder]
import { launch, openPage, report } from './reef_lib.mjs';
import fs from 'node:fs'; import path from 'node:path';
const SHOTS = process.argv[3] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', { reefRobot: '9128r' }, errs);
const R = await page.evaluate(shots => {
  const H = window.__R, B = H.B, P = REEFP.pieces, V = REEF.vol, out = { shots: {} }, IN = 0.0254, r3 = x => +x.toFixed(3);
  for (const p of P) if (p.t === 'algae' && p.st === 'reef') Object.assign(p, { st: 'floor', x: 0.8, y: 0.6, z: ALGAE_R, vx: 0, vy: 0, vz: 0 });
  reefPiecesDirty(); REEFP.stations.forEach(s => s.tm = -1e9);
  const ext = () => RS.ss.j.e1 + RS.ss.j.e2;
  // how far the pipe of branch b is into the coral's wall (m; 0 = clear): threaded (the pipe's centre line inside the bore
  // along the stretch within the coral), the centre line's offset past the 0.030 m play; otherwise the tube against the
  // straight pipe, except an open end with the pipe inside the opening (scoring.js's own geometry)
  const pen = (p, b) => { const h = CORAL_LEN / 2, d = b.dir, t = b.tip, L = b.len; let ux = p.ax, uy = p.ay, uz = p.az, cu = ux * d[0] + uy * d[1] + uz * d[2]; if (cu < 0) { ux = -ux; uy = -uy; uz = -uz; cu = -cu; }
    const lx = p.x - ux * h, ly = p.y - uy * h, lz = p.z - uz * h, tx = t[0] - lx, ty = t[1] - ly, tz = t[2] - lz, lt = tx * ux + ty * uy + tz * uz;
    const off = s => { const px = tx - d[0] * s, py = ty - d[1] * s, pz = tz - d[2] * s, a = px * ux + py * uy + pz * uz; return Math.hypot(px - a * ux, py - a * uy, pz - a * uz); };
    if (cu >= REEF_BR_COS && lt >= 0) { let s0 = (lt - 2 * h) / cu, s1 = lt / cu; if (s0 < 0) s0 = 0; const Lr = b.lvl === 4 ? 0.40 : L; if (s1 > Lr) s1 = Lr;
      if (s1 >= s0) { const o0 = off(s0), o1 = off(s1); if (o0 <= CORAL_RI && o1 <= CORAL_RI) return Math.max(0, Math.max(o0, o1) - REEF_BR_C); } }
    const c = new Float64Array(3); reefSegCP(c, lx, ly, lz, 2 * h * ux, 2 * h * uy, 2 * h * uz, t[0], t[1], t[2], -d[0] * L, -d[1] * L, -d[2] * L);
    const rr = CORAL_R + REEF_PIPE_R, ds = Math.sqrt(c[2]); if (ds >= rr) return 0;
    if (c[0] <= 0 || c[0] >= 1) { const ex = t[0] - d[0] * L * c[1] - lx, ey = t[1] - d[1] * L * c[1] - ly, ez = t[2] - d[2] * L * c[1] - lz, a = ex * ux + ey * uy + ez * uz; if (Math.hypot(ex - a * ux, ey - a * uy, ez - a * uz) <= CORAL_RI) return 0; }
    return rr - ds; };
  const shot = (cam, look) => { syncBotMesh(player, playerMesh); reefDrawRobots(); if (typeof reefDraw === 'function') reefDraw(); playerMesh.updateMatrixWorld(true);
    const p = playerMesh.position, th = player.th, ca = Math.cos(th), sa = Math.sin(th), at = (fx, ly, z) => new THREE.Vector3(p.x + fx * ca - ly * sa, z, p.z - (fx * sa + ly * ca));
    camera.position.copy(at(...cam)); camera.lookAt(at(...look)); camera.updateMatrixWorld(true); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); };
  // the level pressed 0.6 m out, then the robot put at the face (as reef_9128), Place, followed every sim step
  const score = (letter, lvl, back, gap, shotKey) => { H.stow(); let fl = H.flush('blue', letter, back); { const c = Math.cos(fl.th), s = Math.sin(fl.th), k = back ? -1 : 1; player.x -= k * c * 0.6; player.y -= k * s * 0.6; }
    H.run(0.1); reefGive('coral'); H.press(B['L' + lvl]); const ready = H.waitU(4); fl = H.flush('blue', letter, back); if (gap === 0) { const c = Math.cos(fl.th), s = Math.sin(fl.th), k = back ? -1 : 1; player.x += k * c * 0.01; player.y += k * s * 0.01; } H.run(0.1);
    const ss = RS.ss, p = P[ss.hc], b = V.br.find(q => q.al === 'blue' && q.letter === letter && q.lvl === lvl), pose0 = ss.pose, ext0 = ext(), arm0 = ss.j.arm;
    if (shotKey) out.shots[shotKey + '_before'] = shot([-0.25, -1.35, 1.45], [-0.6, 0, 1.15]);
    let t = 0, tRel = null, dRel = null, penH = 0, penF = 0, tScore = null; window.__forceShoot = true;
    for (let i = 0; i < 4000 * 1.5 && p.st !== 'scored'; i++) { if (i === 160) window.__forceShoot = false; __sim.step(); t += 1 / 4000;
      const q = pen(p, b); if (p.st === 'held') penH = Math.max(penH, q); else { if (tRel === null) { tRel = t; dRel = (ext0 - ext()) / IN; } penF = Math.max(penF, q); } }
    if (p.st === 'scored') tScore = t; window.__forceShoot = false; H.run(0.3);
    const r = { pose0, pose1: ss.pose, ready, st: p.st, br: p.sc && p.sc.k === 'br' ? p.sc.br + p.sc.lvl : null, ext0: +(ext0 / IN).toFixed(2), drop: +((ext0 - ext()) / IN).toFixed(3), darm: +(ss.j.arm - arm0).toFixed(2),
      tRel: tRel === null ? null : r3(tRel), dropAtRel: dRel === null ? null : +dRel.toFixed(3), t: tScore === null ? null : r3(tScore), penHeld: +penH.toFixed(4), penFree: +penF.toFixed(4) };
    if (shotKey) out.shots[shotKey + '_after'] = shot([-0.25, -1.35, 1.45], [-0.6, 0, 1.15]);
    if (p.st !== 'scored') Object.assign(p, { st: 'floor', x: 1.0, y: 0.6, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 });
    H.stow(); return r; };
  out.rear = { L2: score('A', 2, true), L3: score('A', 3, true, undefined, shots ? 'L3rear' : null), L4: score('A', 4, true) };
  out.front = { L2: score('B', 2, false), L3: score('C', 3, false), L4: score('B', 4, false) };
  out.rear0 = { L2: score('E', 2, true, 0), L3: score('E', 3, true, 0), L4: score('E', 4, true, 0) };
  out.front0 = { L2: score('G', 2, false, 0), L3: score('G', 3, false, 0), L4: score('G', 4, false, 0) };
  out.want = { L2: (RP.ss.sp.l2B[2] - RP.ss.sp.l2BDrop[2]), L3: (RP.ss.sp.l3B[2] - RP.ss.sp.l3BDrop[2]), L4B: RP.ss.sp.l4B[2] - RP.ss.sp.l4BDrop[2], L4F: RP.ss.sp.l4F[2] - RP.ss.sp.l4FDrop[2] };
  // Place pressed right after the level (RA40): the coral stays held until the level's pose is reached, then the drop runs
  // and it scores on the intended branch. From the cradle 0.6 m out (as above), the level and Place in the same breath,
  // the robot put at the face once the mechanism is 90% of the way (from the cradle the arm would meet the REEF, MC12)
  const early = (letter, lvl, back, align) => { H.stow(); let fl = H.flush('blue', letter, back); const c = Math.cos(fl.th), s = Math.sin(fl.th), k = back ? -1 : 1;
    player.x -= k * c * 0.6; player.y -= k * s * 0.6; H.still(); H.run(0.1); reefGive('coral'); const ss = RS.ss, p = P[ss.hc], pre = 'l' + lvl + (back ? 'B' : 'F');
    H.press(B['L' + lvl]);
    if (align) { player.x -= k * c * 0.3; player.y -= k * s * 0.3; H.hold = B.ALIGNL; }   // auto-align from 0.9 m out, Place while it drives in
    else { window.__forceShoot = true; }
    H.tap = (align ? B.ALIGNL : 0) | B.PLACE;
    let t = 0, reached = false, rel = null, br = null, moved = false;
    for (let i = 0; i < 4000 * 3 && p.st !== 'scored'; i++) { if (i === 160) window.__forceShoot = false; if (!align && !moved && i > 160 && ss.u >= 0.9) { fl = H.flush('blue', letter, back); moved = true; }
      __sim.step(); t += 1 / 4000;
      if (ss.pose === pre && (ss.u >= 0.98 || (Math.abs(ss.tg.arm - ss.j.arm) <= 2 && Math.abs(ss.tg.ext - ss.j.e1 - ss.j.e2) <= 0.5 * IN))) reached = true;   // RA41: within 2 deg / 0.5 in counts as there
      if (rel === null && p.st !== 'held') rel = { t: r3(t), pose: ss.pose, reached, arm: r3(ss.j.arm), ext: +(ext() / IN).toFixed(2), off: r3(Math.hypot(player.x - (align ? RS.aa.tx : fl.x), player.y - (align ? RS.aa.ty : fl.y))), dth: r3(player.th - (align ? RS.aa.th : fl.th)) }; }
    window.__forceShoot = false; H.hold = 0; H.run(0.05);
    br = p.sc && p.sc.k === 'br' ? p.sc.br + p.sc.lvl : null; const r = { pre, rel, st: p.st, br, t: r3(t) };
    if (p.st !== 'scored') Object.assign(p, { st: 'floor', x: 1.0, y: 0.6, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 });
    window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.stow(); return r; };
  out.early = { L4: early('I', 4, true), L2: early('J', 2, true), L4align: early('K', 4, true, true) };   // branches nothing has scored on yet
  // RA41: the robot driven in while the mechanism rises (1) by position over 1.2 s from 0.9 m out, as a recorded video did,
  // (2) by its drive at 1.5 m/s from 0.9 m out until the bumper is at the face; 0.5 s later Place. All score
  const driveIn = (letter, lvl, back, stick) => { H.stow(); const fl = H.flush('blue', letter, back), c = Math.cos(fl.th), s = Math.sin(fl.th), k = back ? 1 : -1;
    player.x = fl.x + k * c * 0.9; player.y = fl.y + k * s * 0.9; H.still(); H.run(0.1); const p = P[reefGive('coral')]; H.press(B['L' + lvl]);
    if (!stick) for (let i = 1; i <= 36; i++) { const d = 0.9 * (1 - i / 36); player.x = fl.x + k * c * d; player.y = fl.y + k * s * d; H.still(); H.run(1 / 30); }
    else for (let i = 0; i < 4000 * 1.5; i++) { if ((player.x - fl.x) * k * c + (player.y - fl.y) * k * s <= 0) break; player.vx = -k * c * 1.5; player.vy = -k * s * 1.5; player.w = 0; player.th = fl.th; __sim.step(); }
    H.still(); H.run(0.5); const u = r3(RS.ss.u); H.place(); let t = 0.06; for (; t < 2 && p.st !== 'scored'; t += 0.02) H.tick();
    const r = { u, st: p.st, br: p.sc && p.sc.k === 'br' ? p.sc.br + p.sc.lvl : null, t: r3(t) };
    if (p.st !== 'scored') Object.assign(p, { st: 'floor', x: 1.0, y: 0.6, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); if (RS.ss.hc >= 0) H.stash('hc'); H.stow(); return r; };
  out.driveIn = { pos: { L2: driveIn('D', 2, true), L3: driveIn('D', 3, true), L4: driveIn('D', 4, true) }, stick: { L2: driveIn('F', 2, true, true), L3: driveIn('F', 3, true, true), L4: driveIn('F', 4, true, true) },
    front: { L2: driveIn('L', 2, false), L3: driveIn('L', 3, false), L4: driveIn('L', 4, false) } };
  // RA41: a pose that cannot be reached (rear L2 from the cradle with the bumper flush: the arm stops at the REEF, MC12) with
  // Place pressed: nothing for the first second, then the drop starts from there and the coral leaves the robot
  { H.stow(); H.flush('blue', 'H', true); H.run(0.2); const p = P[reefGive('coral')]; H.press(B.L2); H.place(); let t = 0.06, rel = null, u = null;
    for (; t < 3; t += 0.02) { H.tick(); if (rel === null && p.st !== 'held') { rel = r3(t); u = r3(RS.ss.u); } }
    out.blocked = { rel, u, pose: RS.ss.pose, st: p.st, sc: p.sc ? p.sc.k : null };
    if (p.st !== 'scored') Object.assign(p, { st: 'floor', x: 1.0, y: 0.6, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); delete p.sc; if (RS.ss.hc >= 0) H.stash('hc'); H.stow(); }
  // RA42: the same blocked pose with auto-align held and the robot stalled 2 cm short of its target (pinned there every sim
  // step, as against another robot): no drop and no release while align is held (3 s); let go, the fallback runs (2 s)
  { H.stow(); const fl = H.flush('blue', 'H', true), c = Math.cos(fl.th), s = Math.sin(fl.th); const px = fl.x - c * 0.01, py = fl.y - s * 0.01;   // bumper on the face (align's target is 2 cm off)
    const pin = () => { player.x = px; player.y = py; player.th = fl.th; player.vx = player.vy = player.w = 0; };
    pin(); H.run(0.2); const p = P[reefGive('coral')]; H.press(B.L2); H.hold = B.ALIGNL; H.tap = B.ALIGNL | B.PLACE;
    let held = 0, relA = null, aaOn = false, aaOk = false; for (let i = 0; i < 4000 * 3; i++) { __sim.step(); pin(); if (i % 400 === 0) { aaOn = aaOn || !!(RS.aa && RS.aa.on); aaOk = aaOk || !!(RS.aa && RS.aa.ok); } if (relA === null && p.st !== 'held') relA = r3(i / 4000); }
    const dropA = RS.ss.dropOk; H.hold = 0; let relB = null; for (let i = 0; i < 4000 * 2; i++) { __sim.step(); pin(); if (relB === null && p.st !== 'held') relB = r3(i / 4000); }
    out.blockedAlign = { aaOn, aaOk, relWhileAlign: relA, dropOkWhileAlign: dropA, relAfterLetGo: relB, st: p.st, u: r3(RS.ss.u) };
    if (p.st !== 'scored') Object.assign(p, { st: 'floor', x: 1.0, y: 0.6, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); delete p.sc; if (RS.ss.hc >= 0) H.stash('hc'); H.stow(); }
  // Place away from the REEF (open carpet): the drop still runs and the coral is let go, falling to the carpet
  { H.stow(); player.x = 6.0; player.y = 2.0; player.th = Math.PI; H.still(); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.1); const i = reefGive('coral'); H.press(B.L3); H.waitU(4);
    const ss = RS.ss, p = P[i], e0 = ext(); let t = 0, tRel = null; window.__forceShoot = true;
    for (let k = 0; k < 4000 * 1.0; k++) { if (k === 160) window.__forceShoot = false; __sim.step(); t += 1 / 4000; if (tRel === null && p.st !== 'held') tRel = t; }
    window.__forceShoot = false; H.run(1.0);
    out.open = { pose: ss.pose, drop: +((e0 - ext()) / IN).toFixed(3), tRel: tRel === null ? null : r3(tRel), st: p.st, sc: p.sc ? p.sc.k : null, z: r3(p.z) };
    Object.assign(p, { st: 'floor', x: 1.0, y: 0.6, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); }
  // L1 (the trough) is not a drop: the pose stays, the carriage does not move
  { H.stow(); player.x = 6.0; player.y = 2.0; player.th = Math.PI; H.still(); H.run(0.1); const i = reefGive('coral'); H.press(B.L1); H.waitU(4);
    const ss = RS.ss, pose0 = ss.pose, e0 = ext(), a0 = ss.j.arm; H.place(); H.run(0.5);
    out.l1 = { pose0, pose1: ss.pose, dExt: +((e0 - ext()) / IN).toFixed(3), dArm: +(ss.j.arm - a0).toFixed(2), st: P[i].st };
    Object.assign(P[i], { st: 'floor', x: 1.0, y: 0.6, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); }
  return out; }, !!SHOTS);
for (const [k, u] of Object.entries(R.shots)) if (SHOTS && u) fs.writeFileSync(path.join(SHOTS, '9128_' + k + '.png'), Buffer.from(u.split(',')[1], 'base64'));
delete R.shots;
for (const [side, S] of [['rear', R.rear], ['front', R.front], ['rear flush', R.rear0], ['front flush', R.front0]]) for (const [l, r] of Object.entries(S)) {
  const want = l === 'L4' ? (side.startsWith('rear') ? R.want.L4B : R.want.L4F) : R.want[l], letter = { rear: 'A', front: l === 'L3' ? 'C' : 'B', 'rear flush': 'E', 'front flush': 'G' }[side];
  ok(r.ready && r.pose1 === r.pose0 + 'Drop' && Math.abs(r.drop - want) <= 0.05, `${side} ${l}: Place takes the mechanism from ${r.pose0} down to its drop pose, the carriage ${want.toFixed(2)} in lower ${JSON.stringify(r)}`);
  ok(l !== 'L4' || Math.abs(Math.abs(r.darm) - 15) <= 0.5, `${side} ${l}: the arm pivots 15 deg down to level ${JSON.stringify(r)}`);
  // L4: carried at least 2 in down the pipe; L2 / L3: let go as the drop starts (the coral's end is at the tip already)
  ok(r.tRel !== null && (l === 'L4' ? r.dropAtRel >= 2.0 : r.tRel <= 0.05 && r.dropAtRel < 0.5), `${side} ${l}: ${l === 'L4' ? 'carried at least 2 in down onto the pipe' : 'let go as the drop starts'} ${JSON.stringify(r)}`);
  ok(r.st === 'scored' && r.br === letter + l[1] && r.t !== null && r.t <= 1.0, `${side} ${l}: the coral ends scored on branch ${letter}${l[1]} within 1 s of Place ${JSON.stringify(r)}`);
  ok(r.penHeld <= 0.01 && r.penFree <= 0.01, `${side} ${l}: the pipe never goes more than 1 cm into the coral's wall (held or free) ${JSON.stringify(r)}`); }
for (const [k, r] of Object.entries(R.early)) ok(r.rel && r.rel.reached && r.rel.pose === r.pre + 'Drop' && r.st === 'scored' && r.br && r.br[1] === k[1] && (k === 'L4align' || r.br[0] === (k === 'L4' ? 'I' : 'J')),
  `${k}: Place pressed with the level, before the pose: the coral stays held until ${k.slice(0, 2)}'s pose is reached, then drops and scores on the intended branch ${JSON.stringify(r)}`);
for (const [m, S] of Object.entries(R.driveIn)) for (const [l, r] of Object.entries(S)) ok(r.st === 'scored' && r.br && r.br[1] === l[1] && r.t <= 1.5, `driven in (${m}) while ${l} rises, then Place: scores on ${l} within 1.5 s ${JSON.stringify(r)}`);
ok(R.blockedAlign.aaOn && !R.blockedAlign.aaOk && R.blockedAlign.relWhileAlign === null && !R.blockedAlign.dropOkWhileAlign && R.blockedAlign.relAfterLetGo !== null && R.blockedAlign.relAfterLetGo <= 2.0,
  'Place with the pose blocked while auto-align is held and the robot stalled short of its target: no drop or release while held; let go of align, the fallback lets the coral go ' + JSON.stringify(R.blockedAlign));
ok(R.blocked.rel !== null && R.blocked.rel >= 1.0 && R.blocked.rel <= 2.0 && R.blocked.u < 0.9, 'Place with the level pose blocked (rear L2 flush from the cradle): held for the first second (no release mid-swing), let go from where it is within 2 s ' + JSON.stringify(R.blocked));
ok(/^l3[FB]Drop$/.test(R.open.pose) && Math.abs(R.open.drop - R.want.L3) <= 0.05 && R.open.tRel !== null && R.open.tRel <= 0.6 && R.open.st === 'floor' && !R.open.sc, 'Place away from the REEF drops and lets go; the coral falls to the carpet ' + JSON.stringify(R.open));
ok(R.l1.pose0 === R.l1.pose1 && Math.abs(R.l1.dExt) < 0.01 && Math.abs(R.l1.dArm) < 0.5 && R.l1.st !== 'held', 'L1 places without a drop ' + JSON.stringify(R.l1));
report(R, fails, errs);
await browser.close();
process.exit(fails.length || errs.length ? 1 : 0);
