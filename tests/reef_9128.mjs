// REEFSCAPE M4 in the browser (?game=reefscape, robot 9128): it is on the roster, in the robot picker and in Settings; it
// scores coral on L2, L3 and L4 over its rear and on L4 and L2 (and L3, after the raise-swing-lower order) from the front,
// with the bumper flush and 1 cm off, each within 1.5 s: from the CAD poses Place lowers the mechanism onto the branch and
// the coral is let go on the way (RA39; L4 down to the solved seat pose, RA1), L2 / L3 sliding down the branch from its tip
// (RA1-RA3, RA14; tests/reef_9128_place.mjs has the drop itself); the coral is gripped rigidly and leaves from the
// drawn gripper (no step over 3 cm); a coral dropped crosswise or thrown fast at a branch tip does not score; the four-bar intake is down at stow and rear L4 and up
// before the arm swings forward for L4 forward (RA12);
// CLIMB does nothing next to a cage, the HUD, key hints and results do not offer a climb; its CAD model (stage 1, carriage,
// arm, four-bar intake) puts the gripper within 3 cm of the hold pose at L4 rear and front; its bumpers are the alliance
// luq's dark navy 0x021835 on blue (RA24; was the built-in blue 0x1f3fbf), with the CAD's own "9128" lettering. The intake
// starts folded and deploys on the first intake (RA20); here it is deployed first, then stays down in the cradle (RA21).
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', { reefRobot: '9128r' }, errs);
const R = await page.evaluate(() => {
  const H = window.__R, B = H.B, P = REEFP.pieces, V = REEF.vol, out = {};
  out.robot = RP.key; out.team = RP.team; out.roster = ROSTER.slice(); out.rinfo = RINFO['9128r'] && RINFO['9128r'].num;
  out.settingsOpt = SCHEMA.find(f => f.k === 'reefRobot').o.map(o => o[0]);
  // the starting algae would block L2 / L3 on some faces (tested in reef_score): take them off the REEF for this test
  for (const p of P) if (p.t === 'algae' && p.st === 'reef') Object.assign(p, { st: 'floor', x: 0.8, y: 0.6, z: ALGAE_R, vx: 0, vy: 0, vz: 0 });
  reefPiecesDirty(); REEFP.stations.forEach(s => s.tm = -1e9);
  // the level is pressed 0.6 m out and the robot is then put at the face (mechanism collision, MC12: from the cradle the arm
  // swinging to a rear level would meet the REEF with the bumper flush, as the real robot's would)
  const score = (letter, lvl, back, gap) => { H.stow(); let fl = H.flush('blue', letter, back); { const c = Math.cos(fl.th), s = Math.sin(fl.th), k = back ? -1 : 1; player.x -= k * c * 0.6; player.y -= k * s * 0.6; }
    H.run(0.1); reefGive('coral'); H.press(B['L' + lvl]); const ready = H.waitU(4); fl = H.flush('blue', letter, back); if (gap === 0) { const c = Math.cos(fl.th), s = Math.sin(fl.th), k = back ? -1 : 1; player.x += k * c * 0.01; player.y += k * s * 0.01; } H.run(0.1); const pose = RS.ss.pose, ci = RS.ss.hc, p = P[ci];
    // place, following the coral every sim step: where it leaves the gripper, its largest move in one step (the scoring snap included)
    const sx = { seat: V.br.find(q => q.al === 'blue' && q.letter === letter && q.lvl === lvl).seat }, cp = () => ({ x: p.x, y: p.y, z: p.z }), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    let prev = cp(), held = cp(), rel = null, maxStep = 0, t = 0; window.__forceShoot = true;
    for (let i = 0; i < 4000 * 1.5 && p.st !== 'scored'; i++) { if (i === 160) window.__forceShoot = false; __sim.step(); t += 1 / 4000; const q = cp();
      if (p.st === 'held') held = q; else { if (rel === null) rel = dist(q, held); maxStep = Math.max(maxStep, dist(q, prev)); }
      prev = q; }
    window.__forceShoot = false; H.run(0.02);
    const r = { pose, ready, st: p.st, sc: p.sc, t: +t.toFixed(3), leave: rel === null ? null : +rel.toFixed(4), maxStep: +maxStep.toFixed(4), seat: +Math.hypot(held.x - sx.seat[0], held.y - sx.seat[1], held.z - sx.seat[2]).toFixed(4) };
    if (p.st !== 'scored') Object.assign(p, { st: 'floor', x: 1.0, y: 0.6, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 });   // a coral that did not score leaves the field (it would shove the next flush robot)
    H.stow(); return r; };
  out.rear = { L2: score('A', 2, true), L3: score('A', 3, true), L4: score('A', 4, true) };
  out.front = { L4: score('B', 4, false), L2: score('B', 2, false), L3: score('C', 3, false) };
  // the bumper flush (0 gap) too, on other branches
  out.rear0 = { L2: score('E', 2, true, 0), L3: score('E', 3, true, 0), L4: score('E', 4, true, 0) };
  out.front0 = { L2: score('G', 2, false, 0), L3: score('G', 3, false, 0), L4: score('G', 4, false, 0) };
  // a coral dropped crosswise onto a free branch tip, and one lined up but thrown at it fast from 1 m out: neither scores
  { const br = V.br.find(b => b.al === 'blue' && b.letter === 'K' && b.lvl === 2), t = br.tip, d = br.dir, cx = d[1], cy = -d[0], n = Math.hypot(cx, cy) || 1, sc = [];
    H.stow(); player.x = 1.0; player.y = 1.0; H.still();
    const drop = (q) => { P.push(q); const i = P.length - 1; reefPiecesDirty(); H.run(1.5); const st = P[i].st + (P[i].sc ? ':' + P[i].sc.k : ''); Object.assign(P[i], { st: 'floor', x: 1.2, y: 7, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); delete P[i].sc; return st; };
    sc.push(drop({ t: 'coral', st: 'air', x: t[0] + cx / n * 0.15, y: t[1] + cy / n * 0.15, z: t[2] + 0.01, vx: 0, vy: 0, vz: 0, ax: cx / n, ay: cy / n, az: 0, roll: 0 }));   // crosswise, one end on the tip (its centre 0.15 m to the side: outside the 0.10 m scoring radius)
    sc.push(drop({ t: 'coral', st: 'air', x: t[0] + d[0] * 1.0, y: t[1] + d[1] * 1.0, z: t[2] + d[2] * 1.0, vx: -d[0] * 6, vy: -d[1] * 6, vz: -d[2] * 6, ax: d[0], ay: d[1], az: d[2], roll: 0 }));
    // and the same coral lined up, end on the tip, dropped gently: it slides on
    sc.push(drop({ t: 'coral', st: 'air', x: t[0] + d[0] * 0.16, y: t[1] + d[1] * 0.16, z: t[2] + d[2] * 0.16 + 0.01, vx: 0, vy: 0, vz: 0, ax: d[0], ay: d[1], az: d[2], roll: 0 }));
    out.drops = sc; }
  // the four-bar intake fold joint (deployed by a first intake): the cradle, rear L4, and forward L4 (up before the arm passes guard.fwd), back to stow
  { const G = RP.ss.guard, f = {}; H.stow(); H.intake(true); H.run(0.5); H.intake(false); H.run(0.2); H.waitU(4); f.restPose = RS.ss.pose; f.stow = +RS.ss.j.fold.toFixed(2); H.flush('blue', 'A', true); reefGive('coral'); H.press(B.L4); H.waitU(4); f.l4B = +RS.ss.j.fold.toFixed(2); H.stash('hc'); H.stow(); H.waitU(4);
    H.flush('blue', 'A', false); reefGive('coral'); H.press(B.L4); f.atSwing = null; for (let i = 0; i < 4000 * 3; i++) { const a0 = RS.ss.j.arm; __sim.step(); if (f.atSwing === null && a0 >= G.fwd && RS.ss.j.arm < G.fwd) f.atSwing = +RS.ss.j.fold.toFixed(2); }
    f.l4F = +RS.ss.j.fold.toFixed(2); f.l4Fpose = RS.ss.pose; H.stash('hc'); H.stow(); H.waitU(4); H.run(1); f.back = +RS.ss.j.fold.toFixed(2); out.fold = f; }
  // the drawn CAD gripper vs the hold pose at L4 rear and front
  const v = new THREE.Vector3(), field = w => [w.x + L / 2, W / 2 - w.z, w.y], draw = () => { syncBotMesh(player, playerMesh); reefDrawRobots(); playerMesh.updateMatrixWorld(true); };
  const drawn = back => { H.stow(); H.flush('blue', 'D', back); reefGive('coral'); H.press(B.L4); H.waitU(4); for (let i = 0; i < 30; i++) draw();
    const A = playerMesh.userData.reefSS, E = reefHoldPose(player, RS.ss, null, {}); A.ee.getWorldPosition(v); const d = field(v);
    const r = { pose: RS.ss.pose, dist: +Math.hypot(d[0] - E.x, d[1] - E.y, d[2] - E.z).toFixed(3), intakeDeg: +(A.ik.rotation.z * 180 / Math.PI).toFixed(1) }; H.stash('hc'); return r; };
  out.drawL4B = drawn(true); out.drawL4F = drawn(false);
  { draw(); const N = playerMesh.userData.reefCad; out.roles = N ? Object.keys(N).filter(k => N[k] && N[k].o).sort() : []; }
  // bumpers: luq's dark navy on blue (RA24) and the label 9128
  // (the meshes' colours are converted to linear space when the mesh is added: compare in sRGB)
  { const want = RP.bumperHex, fab = () => { const c = []; playerMesh.traverse(o => { if (o.isMesh && o.material && o.material.map === fabricTex) c.push(o.material.color.clone().convertLinearToSRGB().getHex()); }); return c; };
    const before = fab(), labels = [], orig = numberTex; numberTex = t => { labels.push(t); return orig(t); }; rebuildRobots(); numberTex = orig; const after = fab();
    // the CAD lettering: light digit meshes flat on the bumper faces (bumperLayout finds them, so no sim label is drawn)
    out.bumper = { want: want.toString(16), colours: [...new Set(before.concat(after).map(h => h.toString(16)))], meshes: before.length, afterRebuild: after.length, labels: [...new Set(labels)], cadLetters: bumperLayout(playerMesh.children[0]).letters }; }
  // no climb next to an own cage; HUD / hints / free-drive text say nothing about climbing
  H.stow(); const c = V.cage.find(x => x.al === 'blue'); player.x = c.x - (player.hx + 0.05); player.y = c.y; player.th = Math.PI; H.still();
  H.press(B.CLIMB); H.run(1.5); out.climb = { sp: RS.ss.sp, ph: RS.ss.climb.ph, cl: RS.ss.j.cl, lift: RS.ss.climb.lift };
  H.hold = B.STOW | B.CLIMB; H.run(0.1); H.hold = 0; H.run(0.1); out.dpadDown = RS.ss.sp;
  updateHud(); reefHud(); out.hud = document.getElementById('reefBoard').textContent; out.chipStrip = !!document.getElementById('reefHud');   // the board is the whole HUD (U12)
  keyHints(); out.hints = $('hintKeys').textContent; out.free = reefFreeExtra();
  // a short match: the results never credit a deep cage, and say 9128 has no climber
  REEF_GAME.final = null; reefGameReset(); for (const s of ['blue']) REEF_GAME.al[0] = s; RS.ss.climb.ph = 'climbed'; RS.ss.climb.cage = REEF.vol.cage.findIndex(c => c.al === 'blue'); RS.ss.climb.lift = 1; reefJudgeDeep(); out.deep = REEF_GAME.deep[0] | 0; RS.ss.climb.ph = 'none'; RS.ss.climb.cage = -1; RS.ss.climb.lift = 0;   // even a forced hang on its own cage scores no deep cage
  out.results = reefResultsRows();
  return out; });
ok(R.robot === '9128r' && R.team === '9128', 'robot is 9128 ' + JSON.stringify([R.robot, R.team]));
ok(R.roster.includes('9128r') && R.rinfo === '9128' && R.settingsOpt.includes('9128r'), 'roster, picker and Settings list 9128 ' + JSON.stringify([R.roster, R.settingsOpt]));
for (const [side, S] of [['rear', R.rear], ['front', R.front], ['rear flush', R.rear0], ['front flush', R.front0]]) for (const [l, r] of Object.entries(S)) ok(r.ready && r.st === 'scored' && r.sc && r.sc.lvl === +l[1] && r.t <= 1.5 && r.leave !== null && r.leave <= 0.03 && r.maxStep <= 0.03, `${side} ${l}: scores within 1.5 s from the gripper, no step over 3 cm (L2/L3 slide down the branch, RA14) ${JSON.stringify(r)}`);
ok(R.drops[0] !== 'scored:br' && R.drops[1] !== 'scored:br' && R.drops[2] === 'scored:br', 'a coral dropped crosswise with an end on a branch tip, or thrown at it fast from 1 m out, does not score on the branch (landing in the trough is L1, SP1); one lined up on the tip slides on ' + JSON.stringify(R.drops));
for (const [l, r] of Object.entries(R.rear)) ok(r.ready && r.pose === l.toLowerCase() + 'B', `rear ${l} pose ${JSON.stringify(r)}`);
for (const [l, r] of Object.entries(R.front)) ok(r.ready && r.pose === l.toLowerCase() + 'F', `front ${l} pose ${JSON.stringify(r)}`);
for (const [side, S] of [['rear', R.rear], ['front', R.front]]) for (const [l, r] of Object.entries(S)) ok(r.leave !== null && r.leave <= 0.03 && (l !== 'L4' || r.seat <= 0.21), `${side} ${l}: leaves from the gripper and never jumps (> 3 cm in a step; L4 let go on its way down from the CAD pose, 0.20 m above the seat, RA39) ${JSON.stringify([r.leave, r.maxStep, r.seat])}`);
ok(R.fold.restPose === 'cradle' && R.fold.stow < 1 && R.fold.l4B < 1 && R.fold.l4F > 137 && R.fold.atSwing > 137.25 && R.fold.back < 1, 'intake (once deployed) down in the cradle and at rear L4, fully up before the arm passes forward for L4 forward, down again at stow ' + JSON.stringify(R.fold));
ok(R.drawL4B.pose === 'l4B' && R.drawL4B.dist <= 0.03 && R.drawL4F.pose === 'l4F' && R.drawL4F.dist <= 0.03, 'drawn gripper within 3 cm of the hold pose at L4 rear and front ' + JSON.stringify([R.drawL4B, R.drawL4F]));
ok(Math.abs(R.drawL4B.intakeDeg) < 5 && Math.abs(R.drawL4F.intakeDeg - 137.75) < 5, 'intake deployed at rear L4, folded for front L4 (as in the CAD) ' + JSON.stringify([R.drawL4B.intakeDeg, R.drawL4F.intakeDeg]));
ok(['arm', 'bicep', 'car', 'forearm', 'intake', 'st1'].every(r => R.roles.includes(r)) && !R.roles.includes('wrist'), 'CAD moving parts: stage 1, carriage, arm, four-bar intake; no wrist ' + JSON.stringify(R.roles));
ok(R.bumper.meshes >= 1 && R.bumper.afterRebuild >= 1 && R.bumper.colours.length === 1 && R.bumper.want === '21835' && [16, 8, 0].every(k => Math.abs((parseInt(R.bumper.colours[0], 16) >> k & 255) - (0x021835 >> k & 255)) <= 1) && R.bumper.cadLetters && !R.bumper.labels.includes('9128'), 'bumpers dark navy 021835 (within one sRGB step) with the CAD 9128 lettering ' + JSON.stringify(R.bumper));
ok(R.climb.sp === 'stow' && R.climb.ph === 'none' && R.climb.cl === 0 && R.climb.lift === 0 && R.dpadDown === 'stow', 'CLIMB does nothing at a cage ' + JSON.stringify([R.climb, R.dpadDown]));
ok(!R.chipStrip && !/climb|hook|deploy/i.test(R.hud), 'HUD (the scoreboard) offers no climb: ' + JSON.stringify(R.hud));
ok(!/climb/i.test(R.hints), 'key hints offer no climb');
ok(/no climber/.test(R.free) && !/ climb /.test(R.free.replace(/no climber/, '')), 'free-drive line says no climber: ' + JSON.stringify(R.free));
ok(R.deep === 0 && /9128 has no climber/.test(R.results), 'results: no deep cage, and say 9128 has no climber');
delete R.results;
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
