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
  await page.evaluate(([at, eye]) => { window.__camHold = true; const c = __sim.camera, t = p => [p[0] - L / 2, p[2], W / 2 - p[1]], a = t(at), e = t(eye); c.position.set(...e); c.up.set(0, 1, 0); c.lookAt(...a); c.fov = 45; c.near = 0.05; c.far = 200; c.updateProjectionMatrix(); }, [at, eye]);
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
    // raising the arm under the truss: the robot under the BARGE (between the cages), L4 pressed; then it drives out
    { player.x = 3; player.y = 2; H.still(); H.stow(); H.run(1.5); player.x = L / 2 + 0.30; player.y = y; player.th = 0; H.still(); H.run(0.2); reefGive('coral'); H.press(B.L4); H.run(2.5);
      out.under = { pose: RS.ss.pose, u: +RS.ss.u.toFixed(3), j: { arm: +RS.ss.j.arm.toFixed(2), ext: +(RS.ss.j.e1 + RS.ss.j.e2).toFixed(4) }, stop: RS.ss.mcStop, barge: H.depth('barge'), view: reefMCView(0) };
      H.drive(1, 0, 2.5); H.run(1.5); out.underOut = { u: +RS.ss.u.toFixed(3), x: +player.x.toFixed(3), barge: H.depth('barge') }; H.stash('hc'); }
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
  ok([r.costFar, r.costBarge, r.costReef].every(c => c.msPer250HzStep < 0.05), 'mechanism checks cost under 0.05 ms a 250 Hz step ' + JSON.stringify([r.costFar, r.costBarge, r.costReef]));
  if (SHOTS) { await page.evaluate(() => { const H = window.__R, B = H.B, y = REEF.vol.net.blue.y0 + 1.0; H.stow(); player.x = L / 2 - 1.6; player.y = y; player.th = 0; H.still(); reefGive('coral'); H.press(B.L4); H.waitU(3); H.drive(-1, 0, 3); });
    const y = await page.evaluate(() => [player.x, player.y]); await shot(page, '2910_l4_at_barge', [y[0] + 0.5, y[1], 1.5], [y[0] + 0.6, y[1] - 3.2, 1.6]); }
  await page.close(); }

// ---------------- 9128: deployed intake into a REEF face; elevator under the truss ----------------
{ const page = await openPage(browser, '?game=reefscape', { reefRobot: '9128r' }, errs); await page.evaluate(H2);
  const r = await page.evaluate(() => { const H = window.__R, B = H.B, out = {}, V = REEF.vol; H.clearReefAlgae();
    const T = V.trough.find(t => t.al === 'blue' && t.face === 0), base = reefMCField().P.find(p => p.k === 'reef base blue');
    // facing face A/B 1 m out, intake deployed (stow), full stick toward the REEF for 3 s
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
    return out; });
  Object.assign(R, { r9128: r });
  ok(r.off.fold < 1 && r.off.gap < 0.03 && r.off.maxBase > 150, '9128 control (check off): bumper at the face, deployed intake inside the REEF base ' + JSON.stringify(r.off));
  ok(r.on.fold < 1 && r.on.maxBase <= 20 && r.on.gap > 0.18, '9128 with the intake deployed stops with it outside the REEF base ' + JSON.stringify(r.on));
  ok(r.angled.maxBase <= 20, '9128 driving in at an angle: the intake stays outside the REEF base ' + JSON.stringify(r.angled));
  ok(r.under.u < 0.9 && r.under.stop > 0 && r.under.barge <= 22, '9128 raising the elevator under the truss stops at contact ' + JSON.stringify(r.under));
  ok(r.underOut.u > 0.98 && r.underOut.barge <= 22, '9128 finishes the pose once it drives out ' + JSON.stringify(r.underOut));
  if (SHOTS) { const p = await page.evaluate(() => { const H = window.__R, T = REEF.vol.trough.find(t => t.al === 'blue' && t.face === 0); H.stow(); H.waitU(2); player.x = T.cx + T.nx * 1.0; player.y = T.cy + T.ny * 1.0; player.th = Math.atan2(-T.ny, -T.nx); H.still(); H.drive(-1, 0, 3); return [T.cx, T.cy, T.nx, T.ny]; });
    await shot(page, '9128_intake_at_reef', [p[0] + p[2] * 0.2, p[1] + p[3] * 0.2, 0.2], [p[0] + p[2] * 0.6, p[1] + p[3] * 0.6 - 2.2, 1.0]); }
  await page.close(); }
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
