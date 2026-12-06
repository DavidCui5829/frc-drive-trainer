// REEFSCAPE mechanism collision in the browser (?game=reefscape, mechcollide.js, MC1-MC10 in docs/REEFSCAPE_DECISIONS.md):
// 2910 with the arm up at L4 driving into the BARGE stops with the arm outside the truss and net (with the check off it
// drives under them); 9128 with its intake deployed driving into a REEF face stops with the intake outside the REEF base
// (off: the bumper reaches the face, the intake 0.2 m inside); 2910 raising its arm and 9128 its elevator under the truss
// stop at contact and finish the pose once the robot drives out; a drive into the barge replays exactly from a snapshot;
// the per-step cost of the checks near the field. Optional 3rd arg: a folder for screenshots.
import fs from 'node:fs';import path from 'node:path';
import { launch, openPage, report } from './reef_lib.mjs';
const SHOTS = process.argv[3] || null;if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch(), errs = [], fails = [], R = {}; const ok = (c, m) => { if (!c) fails.push(m); };
const shot = async (page, name, at, eye) => { if (!SHOTS) return;
  await page.evaluate(([at, eye]) => { const ld = document.getElementById('loader'); if (ld) ld.style.display = 'none'; window.__camHold = true; const c = __sim.camera, t = p => [p[0] - L / 2, p[2], W / 2 - p[1]], a = t(at), e = t(eye); c.position.set(...e); c.up.set(0, 1, 0); c.lookAt(...a); c.fov = 45; c.near = 0.05; c.far = 200; c.updateProjectionMatrix(); }, [at, eye]);
  await page.waitForTimeout(1500); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
// in-page helpers shared by both robots
const H2 = () => { const H = window.__R;
  H.drive = (ly, lx, s) => { window.__ap = () => ({ lx: lx || 0, ly, rx: 0 }); H.run(s); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.1); };
  H.depth = (k, mode) => { let m = 0; for (const [n, d] of reefMCView(mode | 0)) if (!k || n.startsWith(k)) m = Math.max(m, d); return m; };   // mm (mode 1: as driving sees it, the push links included)
  // drive with the stick for s seconds; the deepest contact on the way (mm)
  H.driveMax = (ly, lx, s, k, mode) => { let m = 0; window.__ap = () => ({ lx: lx || 0, ly, rx: 0 }); for (let t = 0; t < s; t += 0.02) { H.run(0.02); m = Math.max(m, H.depth(k, mode)); } window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.1); return m; };
  // the checks' own cost where the robot stands (20000 calls each, the pose held): one drive check and one mechanism
  // evaluation; a 250 Hz step near the field runs one drive check and up to four evaluations (the joint step)
  H.cost = () => { const ss = RS.ss, pr = RP.ss, j = ss.j, M = reefMCField(), N = 20000, x = player.x, y = player.y, t0k = tick; reefMechDrive(player);
    tick = 16 * Math.ceil(tick / 16); let t = performance.now(); for (let i = 0; i < N; i++) reefMechDrive(player); const d = (performance.now() - t) / N; tick = t0k;
    t = performance.now(); for (let i = 0; i < N; i++) reefMCEval(player, ss, pr, j.arm, j.wrist, j.e1 + j.e2, j.fold, i & 1, M.D1); const e = (performance.now() - t) / N;
    return { msDrive: +d.toFixed(5), msEval: +e.toFixed(5), msPer250HzStep: +(d + 4 * e).toFixed(4), moved: +Math.abs(player.x - x + player.y - y).toFixed(4), touching: reefMCView(0).length }; };
  // a blocked joint step in place (the joints are taken back each time, so the state repeats): drive check + joint step
  H.blockedCost = () => { const ss = RS.ss, pr = RP.ss, N = 20000, t0k = tick, sv = JSON.stringify(ss.j); tick = 16 * Math.ceil(tick / 16);
    let t = performance.now(); for (let i = 0; i < N; i++) reefMechDrive(player); const d = (performance.now() - t) / N; tick = t0k;
    t = performance.now(); for (let i = 0; i < N; i++) reefMechStep(player, ss, pr, 0.004); const js = (performance.now() - t) / N;
    return { blocked: ss.mcStop, msDrive: +d.toFixed(5), msBlockedJointStep: +js.toFixed(5), msPer250HzStep: +(d + js).toFixed(4), jointsUnchanged: JSON.stringify(ss.j) === sv }; };
  // the 9128 intake deploys on its first Intake (it starts folded): hold Intake for 0.5 s and let go (home: the cradle)
  H.deploy = () => { H.intake(true); H.run(0.5); H.intake(false); H.run(0.6); };
  // drive in (not placed) to a branch: level pressed 1 m out, the stick toward the face at 0.6 for 2.5 s, then place
  H.driveScore = (letter, l, back) => { const V = REEF.vol, P = REEFP.pieces; H.stow(); H.run(0.3); const fl = H.flush('blue', letter, back), c = Math.cos(fl.th), s = Math.sin(fl.th), k = back ? -1 : 1;
    player.x -= k * c * 1.0; player.y -= k * s * 1.0; H.still(); H.run(0.2); reefGive('coral'); H.press(H.B['L' + l]); H.waitU(3);
    const T = V.trough.find(t => t.al === 'blue' && t.face === V.br.find(b => b.al === 'blue' && b.letter === letter).face), dx = -T.nx, dy = -T.ny, x0 = player.x, y0 = player.y;
    window.__ap = () => ({ lx: -dy * 0.6, ly: -dx * 0.6, rx: 0 }); H.run(2.5); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.2);
    const gap = (player.x - T.cx) * T.nx + (player.y - T.cy) * T.ny - player.hx, ready = H.waitU(3), ci = RS.ss.hc; if (ci < 0) { const o = { letter, l, back, gap: +gap.toFixed(3), ready, st: 'not held', hcc: RS.ss.hcc, pose: RS.ss.pose }; H.stow(); return o; }
    H.place(); let t = 0; while (P[ci].st !== 'scored' && t < 1.5) { H.tick(); t += 0.02; }
    const o = { letter, l, back, gap: +gap.toFixed(3), driven: +Math.hypot(player.x - x0, player.y - y0).toFixed(2), ready, st: P[ci].st, sc: P[ci].sc ? P[ci].sc.k + P[ci].sc.lvl : null };
    if (P[ci].st !== 'scored') Object.assign(P[ci], { st: 'floor', x: 1.0, y: 0.6, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); H.stow(); return o; };
  H.clearReefAlgae = () => { for (const p of REEFP.pieces) if (p.t === 'algae' && p.st === 'reef') Object.assign(p, { st: 'floor', x: 0.8, y: 0.6, z: ALGAE_R, vx: 0, vy: 0, vz: 0 }); reefPiecesDirty(); }; };

// ---------------- 2910: arm at L4 into the BARGE; raising under the truss ----------------
{ const page = await openPage(browser, '?game=reefscape', {}, errs); await page.evaluate(H2);
  const r = await page.evaluate(() => { const H = window.__R, B = H.B, out = {}, N = REEF.vol.net.blue, y = N.y0 + 1.0;
    // the arm raised to L4 (back: the robot faces away from its REEF), then full stick toward the centre line for 3 s
    const go = off => { window.__mcOff = off; H.stow(); player.x = L / 2 - 1.6; player.y = y; player.th = 0; H.still(); H.run(0.2); reefGive('coral'); H.press(B.L4); const rdy = H.waitU(3);
      const mx = H.driveMax(-1, 0, 3, 'barge'); const o = { pose: RS.ss.pose, ready: rdy, x: +player.x.toFixed(3), gap: +(L / 2 - player.x).toFixed(3), barge: H.depth('barge'), maxBarge: mx }; window.__mcOff = false; H.stash('hc'); return o; };
    out.off = go(true); out.on = go(false);
    // the robot stands still at contact: no creep over 2 more seconds of full stick
    { const x0 = player.x; H.stow(); player.x = L / 2 - 1.6; player.y = y; player.th = 0; H.still(); reefGive('coral'); H.press(B.L4); H.waitU(3); H.drive(-1, 0, 3); const xa = player.x; H.drive(-1, 0, 2); out.creep = +(player.x - xa).toFixed(4); H.stash('hc'); }
    // determinism: the same drive from a snapshot twice gives the same robot pose and joints, bit for bit
    { H.stow(); player.x = L / 2 - 1.6; player.y = y; player.th = 0; H.still(); reefGive('coral'); H.press(B.L4); H.waitU(3); const s = simSave();
      const run = () => { H.drive(-1, 0.3, 2.5); return JSON.stringify([player.x, player.y, player.th, player.vx, RS.ss.j, RS.ss.mc && RS.ss.mc.al.filter(a => a > 0)]); };
      const a = run(); simLoad(s); const b = run(); out.replay = a === b; H.stash('hc'); }
    // raising the arm under the truss: the robot under the BARGE (between the cages), L4 pressed; then it drives out. Between
    // the two blue cages nearest the centre: the cages swing and are solid now (CG6), and y (0.11 m from one) is under a cage
    { const cy = REEF.vol.cage.filter(c => c.al === 'blue').map(c => c.y).sort((a, b) => a - b), yu = (cy[0] + cy[1]) / 2;
      player.x = 3; player.y = 2; H.still(); H.stow(); H.run(1.5); player.x = L / 2 + 0.30; player.y = yu; player.th = 0; H.still(); H.run(0.2); reefGive('coral'); H.press(B.L4); H.run(2.5);
      out.under = { pose: RS.ss.pose, u: +RS.ss.u.toFixed(3), j: { arm: +RS.ss.j.arm.toFixed(2), ext: +(RS.ss.j.e1 + RS.ss.j.e2).toFixed(4) }, stop: RS.ss.mcStop, barge: H.depth('barge'), view: reefMCView(0) };
      out.costBlocked = H.blockedCost();
      H.drive(1, 0, 2.5); H.run(1.5); out.underOut = { u: +RS.ss.u.toFixed(3), x: +player.x.toFixed(3), barge: H.depth('barge') }; H.stash('hc'); }
    // at L3 front on branch C (its coral held), strafing along the face both ways: the gripper and the coral stop at the
    // neighbouring branches (luq: "2910 has a lot of collisions with the reef poles"); with the check off they pass through
    { H.clearReefAlgae(); const V = REEF.vol, T = V.trough.find(t => t.al === 'blue' && t.face === 1), tx = -T.ny, ty = T.nx;
      const strafe = off => { const o = {}; window.__mcOff = off; for (const dir of [1, -1]) { H.stow(); H.flush('blue', 'C'); H.run(0.1); reefGive('coral'); H.press(B.L3); H.waitU(3); const x0 = player.x, y0 = player.y; let mx = 0;
          window.__ap = () => ({ lx: -ty * dir * 0.5, ly: -tx * dir * 0.5, rx: 0 }); for (let t = 0; t < 2; t += 0.02) { H.run(0.02); for (const [n, d, lk] of reefMCView(0)) if (n.startsWith('branch')) mx = Math.max(mx, d); }
          window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.1); o[dir > 0 ? 'plus' : 'minus'] = { slid: +(((player.x - x0) * tx + (player.y - y0) * ty) * dir).toFixed(3), maxBranchMm: mx, pose: RS.ss.pose }; H.stash('hc'); }
        window.__mcOff = false; return o; };
      out.strafeOff = strafe(true); out.strafe = strafe(false); H.stow(); }
    // driving in and scoring (L4 back scores from 8-18 cm off by design, RA19: not driven flush here)
    { H.clearReefAlgae(); REEFP.stations.forEach(s => s.tm = -1e9); out.drive = [H.driveScore('C', 2, false), H.driveScore('D', 3, false), H.driveScore('E', 4, false), H.driveScore('F', 2, true), H.driveScore('G', 3, true)]; out.pushMax = +reefMCField().pmax.toFixed(4); }
    // cost (drive checks at 1000 Hz, joint checks at 250 Hz): open field; into the BARGE with the arm rising; at a REEF face scoring L4
    { H.stow(); player.x = 3.0; player.y = 2.0; player.th = 0; H.still(); reefGive('coral'); H.press(B.L4); H.waitU(3); out.costFar = H.cost(); H.stash('hc');
      H.stow(); player.x = L / 2 - 1.6; player.y = y; player.th = 0; H.still(); reefGive('coral'); H.press(B.L4); H.waitU(3); H.drive(-1, 0, 3); out.costBarge = H.cost(); H.stash('hc');
      H.stow(); H.clearReefAlgae(); H.flush('blue', 'B'); H.run(0.1); reefGive('coral'); H.press(B.L4); H.waitU(3); out.costReef = H.cost(); H.stash('hc'); }
    return out; });
  Object.assign(R, { r2910: r });
  ok(r.off.ready && r.off.pose.startsWith('l4') && r.off.maxBarge > 100 && r.off.gap < -1, '2910 control (check off): the L4 arm drives into the barge ' + JSON.stringify(r.off));
  ok(r.on.ready && r.on.pose === r.off.pose && r.on.maxBarge <= 20 && r.on.gap > -0.2, '2910 at L4 stops with the arm outside the barge truss and net ' + JSON.stringify(r.on));
  ok(Math.abs(r.creep) < 0.005, '2910 held at the barge: no creep under full stick ' + r.creep);
  ok(r.replay, 'a drive into the barge replays exactly from a snapshot');
  ok(r.under.u < 0.9 && r.under.stop > 0 && r.under.barge <= 22, '2910 raising the arm under the truss stops at contact ' + JSON.stringify(r.under));
  ok(r.underOut.u > 0.98 && r.underOut.barge <= 22, '2910 finishes the pose once it drives out from under the truss ' + JSON.stringify(r.underOut));
  // pass: a measured blocked step (drive check + joint step taken back) and each place's drive check + one evaluation under
  // 0.05 ms; msPer250HzStep for far / barge / reef is the worst case (four evaluations while a joint moves), reported only
  // (target 0.05 ms; the timings swing about 2x with machine load, so this guards against a gross regression only: 0.15 ms)
  ok([r.costFar, r.costBarge, r.costReef].every(c => c.msDrive + c.msEval < 0.15) && r.costBlocked.msPer250HzStep < 0.15 && r.costBlocked.blocked > 0 && r.costBlocked.jointsUnchanged, 'mechanism checks cost (blocked step measured) ' + JSON.stringify([r.costFar, r.costBarge, r.costReef, r.costBlocked]));
  ok(Math.max(r.strafeOff.plus.maxBranchMm, r.strafeOff.minus.maxBranchMm) > 50, '2910 control (check off): strafing at L3 the gripper and coral go through branches ' + JSON.stringify(r.strafeOff));
  ok([r.strafe.plus, r.strafe.minus].every(o => o.pose === 'l3F' && o.maxBranchMm <= 22), '2910 strafing at L3 along the face: the gripper and coral never pass through a branch (stopped or deflected round it) ' + JSON.stringify(r.strafe));
  ok(r.drive.every(o => o.st === 'scored' && o.sc === 'br' + o.l), '2910 drives in and scores front L2-L4, back L2-L3 ' + JSON.stringify(r.drive));
  ok(r.pushMax <= 0.0101, 'no push over 1 cm in one check ' + r.pushMax);
  if (SHOTS) { await page.evaluate(() => { const H = window.__R, B = H.B, y = REEF.vol.net.blue.y0 + 1.0; H.stow(); player.x = L / 2 - 1.6; player.y = y; player.th = 0; H.still(); reefGive('coral'); H.press(B.L4); H.waitU(3); H.drive(-1, 0, 3); });
    const y = await page.evaluate(() => [player.x, player.y]); await shot(page, '2910_l4_at_barge', [y[0] + 0.5, y[1], 1.5], [y[0] + 0.6, y[1] - 3.2, 1.6]); }
  await page.close(); }

// ---------------- 9128: deployed intake into a REEF face; elevator under the truss ----------------
{ const page = await openPage(browser, '?game=reefscape', { reefRobot: '9128r' }, errs); await page.evaluate(H2);
  const r = await page.evaluate(() => { const H = window.__R, B = H.B, out = {}, V = REEF.vol; H.clearReefAlgae();
    const T = V.trough.find(t => t.al === 'blue' && t.face === 0), base = reefMCField().P.find(p => p.k === 'reef base blue');
    // facing face A/B 1 m out, intake deployed (stow), full stick toward the REEF for 3 s
    out.start = { fold: +RS.ss.j.fold.toFixed(1) }; H.deploy(); out.deployed = { fold: +RS.ss.j.fold.toFixed(1), pose: RS.ss.pose };
    const go = off => { window.__mcOff = off; H.stow(); H.waitU(2); player.x = T.cx + T.nx * 1.0; player.y = T.cy + T.ny * 1.0; player.th = Math.atan2(-T.ny, -T.nx); H.still(); H.run(0.2);
      const fold = RS.ss.j.fold, mx = H.driveMax(-1, 0, 3, 'reef base', 1); const gap = (player.x - T.cx) * T.nx + (player.y - T.cy) * T.ny - player.hx;   // bumper to face
      const o = { fold: +fold.toFixed(2), gap: +gap.toFixed(3), base: H.depth('reef base', 1), maxBase: mx }; window.__mcOff = false; return o; };
    out.off = go(true); out.on = go(false);
    // driving in at an angle (30 deg) too
    { H.stow(); player.x = T.cx + T.nx * 1.0; player.y = T.cy + T.ny * 1.0 + 0.3; player.th = Math.atan2(-T.ny, -T.nx) + 0.5; H.still(); H.run(0.2); out.angled = { maxBase: H.driveMax(-1, 0.3, 3, 'reef base', 1), base: H.depth('reef base', 1) }; }
    // the elevator rising under the truss (L4 with a coral), then out from under it
    { const y = V.net.blue.y0 + 1.0; H.stow(); player.x = L / 2 - 0.05; player.y = y; player.th = 0; H.still(); H.run(0.2); reefGive('coral'); H.press(B.L4); H.run(3);
      out.under = { pose: RS.ss.pose, u: +RS.ss.u.toFixed(3), ext: +(RS.ss.j.e1 + RS.ss.j.e2).toFixed(4), stop: RS.ss.mcStop, barge: H.depth('barge') };
      H.drive(1, 0, 2.5); H.run(2); out.underOut = { u: +RS.ss.u.toFixed(3), x: +player.x.toFixed(3), barge: H.depth('barge') }; H.stash('hc'); }
    // driving in and scoring, rear L2-L4 and front L2-L4 (the forward poses fold the intake up before the robot drives in)
    { REEFP.stations.forEach(s => s.tm = -1e9); out.drive = [H.driveScore('A', 2, true), H.driveScore('C', 3, true), H.driveScore('E', 4, true), H.driveScore('G', 2, false), H.driveScore('I', 3, false), H.driveScore('K', 4, false)];   // one face each (a scored coral sticks out past its face)
      out.pushMax = +reefMCField().pmax.toFixed(4); }
    return out; });
  Object.assign(R, { r9128: r });
  ok(r.start.fold > 137 && r.deployed.fold < 1 && r.deployed.pose === 'cradle', '9128 starts folded; after a first Intake it is deployed and rests at the cradle ' + JSON.stringify([r.start, r.deployed]));
  ok(r.drive.every(o => o.st === 'scored' && o.sc === 'br' + o.l), '9128 drives in and scores rear and front L2-L4 ' + JSON.stringify(r.drive));
  ok(r.pushMax <= 0.0101, '9128: no push over 1 cm in one check ' + r.pushMax);
  ok(r.off.fold < 1 && r.off.gap < 0.03 && r.off.maxBase > 150, '9128 control (check off): bumper at the face, deployed intake inside the REEF base ' + JSON.stringify(r.off));
  ok(r.on.fold < 1 && r.on.maxBase <= 20 && r.on.gap > 0.18, '9128 with the intake deployed stops with it outside the REEF base ' + JSON.stringify(r.on));
  ok(r.angled.maxBase <= 20, '9128 driving in at an angle: the intake stays outside the REEF base ' + JSON.stringify(r.angled));
  ok(r.under.u < 0.9 && r.under.stop > 0 && r.under.barge <= 22, '9128 raising the elevator under the truss stops at contact ' + JSON.stringify(r.under));
  ok(r.underOut.u > 0.98 && r.underOut.barge <= 22, '9128 finishes the pose once it drives out ' + JSON.stringify(r.underOut));
  if (SHOTS) { const p = await page.evaluate(() => { const H = window.__R, T = REEF.vol.trough.find(t => t.al === 'blue' && t.face === 0); H.deploy(); H.stow(); H.waitU(2); player.x = T.cx + T.nx * 1.0; player.y = T.cy + T.ny * 1.0; player.th = Math.atan2(-T.ny, -T.nx); H.still(); H.drive(-1, 0, 3); return [T.cx, T.cy, T.nx, T.ny]; });
    await shot(page, '9128_intake_at_reef', [p[0] + p[2] * 0.2, p[1] + p[3] * 0.2, 0.2], [p[0] + p[2] * 0.6, p[1] + p[3] * 0.6 - 2.2, 1.0]); }
  await page.close(); }
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
