// REEFSCAPE algae scoring in the browser (?game=reefscape; luq 2026-11-27, docs/REEFSCAPE_DECISIONS.md AS1-AS6):
// - 9128's front algae poses: reef high / low algae taken over the front and the rear (bumper flush on a REEF face), the
//   processor scored over the front and the rear;
// - the side follows the heading: at the net, the robot spun 180 deg over 1 s moves the arm to the other side once (no
//   flicker), with the intake up whenever the arm is forward, and the shot from the new side scores;
// - the net shot (both robots, front and rear): the ball is launched by the end effector on a ballistic arc. Shots from the
//   stated standoffs score; too far, the ball hits the barge's face or top edge and drops back out on the near side (where
//   its own robot stands under it: G13, the robot is solid, so it may bounce off the raised arm anywhere after that); too
//   close (the robot under the barge), it carries past the far edge. Gap = bumper to the net's near edge (x 0.5227 m
//   from the centre line).
//   node tests/reef_algae.mjs dist
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const run = robot => async () => { const page = await openPage(browser, '?game=reefscape', { reefRobot: robot }, errs);
  const R = await page.evaluate(() => {
    const H = window.__R, B = H.B, P = REEFP.pieces, V = REEF.vol, pr = RP.ss, out = { robot: RP.key }, r3 = x => +x.toFixed(3);
    const snap = P.map(p => Object.assign({}, p));
    const restore = all => { P.length = 0; for (const q of snap) P.push(Object.assign({}, q)); if (!all) for (const p of P) if (p.st !== 'held') p.st = 'scoredHidden'; reefSSForget(); reefPiecesDirty(); };
    const deploy = () => { const ss = RS.ss; if (pr.fold) { ss.dep = true; ss.j.fold = 0; ss.home = true; } };
    const N = V.net.blue, ny = (N.y0 + N.y1) / 2;
    // ---- a net shot: robot centred on the blue net's length, its bumper gap m from the net's near edge, front (+1) or
    // rear (-1) toward it; the ball tracked until it scores or settles ----
    const shot = (gap, side) => { restore(); reefSSReset(); deploy(); player.x = N.x0 - player.hx - gap; player.y = ny; player.th = side > 0 ? 0 : Math.PI; H.still(); H.run(0.1);
      const ai = reefGive('algae'); H.press(B.L4); H.waitU(3); H.run(0.2); const ss = RS.ss, pose = ss.pose, E = reefHoldPose(player, ss, null, {});
      H.place(); let t = 0, rel = null, maxX = -1e9, hitFace = false, px = null, back = false;
      while (t < 3) { H.tick(); t += 0.02; const q = P[ai]; if (q.st === 'held') continue;
        if (!rel) rel = { x: r3(q.x - N.x0), z: r3(q.z), vx: r3(q.vx), vz: r3(q.vz) };
        if (q.x > maxX) maxX = q.x; else if (q.x < maxX - 0.05 && q.x < N.x0) back = true; if (px !== null && q.vx < 0 && px > 0 && q.z > V.bargeF.zl - ALGAE_R) hitFace = true; px = q.vx;
        if (q.st === 'scored' || (q.st === 'floor' && Math.abs(q.vx) + Math.abs(q.vy) < 0.05)) break; }
      const q = P[ai]; return { gap, side, pose, as: ss.as, held: { x: r3(E.x - N.x0), z: r3(E.z) }, rel, st: q.st, t: r3(t), maxX: r3(maxX - N.x0), endX: r3(q.x - N.x0), back, hitFace, far: r3(N.x1 - N.x0) }; };
    out.shots = [];
    const gaps = RP.key === '9128r' ? [-0.95, -0.5, -0.4, -0.3, -0.2, -0.1, 0, 0.10, 0.20, 0.30, 0.45] : [-0.9, -0.5, 0, 0.05, 0.10, 0.25, 0.40];
    for (const side of [1, -1]) for (const g of gaps) out.shots.push(shot(g, side));
    // ---- heading switch at the net (spin 180 deg over 1 s, then shoot) ----
    { restore(); reefSSReset(); deploy(); player.x = N.x0 - player.hx - 0.05; player.y = ny; player.th = 0; H.still(); H.run(0.1); const ai = reefGive('algae'); H.press(B.L4); H.waitU(3); H.run(0.2);
      const o = out.spin = { before: { pose: RS.ss.pose, as: RS.ss.as } }; let sw = 0, pa = RS.ss.as, bad = 0;
      for (let k = 1; k <= 50; k++) { player.th = Math.PI * k / 50; H.still(); H.tick(); const ss = RS.ss; if (ss.as !== pa) { sw++; pa = ss.as; }
        if (pr.fold && ss.j.arm < pr.guard.fwd - 0.5 && ss.j.fold < pr.kin.fold - 0.5) bad++; }
      // the robot spun about its centre: put it back at the same gap with its rear to the net
      player.x = N.x0 - player.hx - 0.05; H.still(); for (let k = 0; k < 100; k++) { H.tick(); const ss = RS.ss; if (ss.as !== pa) { sw++; pa = ss.as; } if (pr.fold && ss.j.arm < pr.guard.fwd - 0.5 && ss.j.fold < pr.kin.fold - 0.5) bad++; }
      o.after = { pose: RS.ss.pose, as: RS.ss.as, u: r3(RS.ss.u), arm: r3(RS.ss.j.arm) }; o.switches = sw; o.foldBad = bad;
      H.place(); let t = 0; while (P[ai].st !== 'scored' && t < 3) { H.tick(); t += 0.02; } o.shot = { st: P[ai].st, t: r3(t) }; }
    if (RP.key !== '9128r') return out;
    // ---- reef algae over the front and the rear (bumper flush on a REEF face) ----
    out.reef = [];
    for (const back of [false, true]) for (const [lvl, bit, letter] of [['high', B.L3, 'A'], ['low', B.L2, 'C']]) { restore(true); reefSSReset(); deploy(); H.flush('blue', letter, back); H.run(0.2);
      H.press(bit); H.intake(true); let t = 0; while (RS.ss.ha < 0 && t < 2.5) { H.tick(); t += 0.02; } const pose = RS.ss.pose, fold = r3(RS.ss.j.fold); H.intake(false); H.run(0.1);
      out.reef.push({ side: back ? 'rear' : 'front', lvl, pose, got: RS.ss.ha >= 0, t: r3(t), fold }); H.stash('ha'); }
    // ---- the processor over the front and the rear ----
    out.proc = [];
    for (const front of [true, false]) { restore(true); reefSSReset(); deploy(); const Q = V.proc.blue, d = player.hx + 0.05; player.x = Q.x + Q.nx * d; player.y = Q.y + Q.ny * d;
      player.th = front ? Math.atan2(-Q.ny, -Q.nx) : Math.atan2(Q.ny, Q.nx); H.still(); H.run(0.2); const ai = reefGive('algae'); H.press(B.L1); H.waitU(3); H.run(0.2);
      const pose = RS.ss.pose, fold = r3(RS.ss.j.fold), E = reefHoldLocal(player, RS.ss, {}); H.place(); let t = 0; while (P[ai].st !== 'scoredHidden' && t < 2) { H.tick(); t += 0.02; }
      out.proc.push({ side: front ? 'front' : 'rear', pose, fold, hold: [r3(E.x), r3(E.z)], st: P[ai].st, t: r3(t) }); }
    return out; });
  return R; };
const A9 = await run('9128r')(), A29 = await run('2910r')();
await browser.close();
const res = { '9128r': A9, '2910r': A29 }, ALG = 0.2032;
// the net windows (gap m; the robot's centre stays on its side of the centre line): 9128 pops the ball 1.44 m/s along its
// arm (CAD gearing); 2910 2.67 m/s at 70 deg mid-stroke, its ball held 6 cm forward of its centre (so less reach backward: there it scores even with the robot's centre at the centre line)
// (with mechanism collision, MC14: closer in the arm meets the barge truss / net under it and stops, nothing is launched;
// before it the windows reached -0.5 m (9128) and -0.5 / -0.9 m (2910): measured now 9128 front -0.3, rear -0.2; 2910
// blocked at -0.5 and scoring from 0)
const WIN = { '9128r': { 1: [-0.3, 0.20], '-1': [-0.2, 0.20] }, '2910r': { 1: [0, 0.10], '-1': [0, 0.05] } };
for (const k of ['9128r', '2910r']) { const R = res[k];
  for (const s of R.shots) { const [lo, hi] = WIN[k][s.side]; const tag = `${k} net shot, ${s.side > 0 ? 'front' : 'rear'} toward the net, gap ${s.gap} m`;
    // under the barge (closer than the window) the arm may meet the truss and stop (mechanism collision, MC): then nothing
    // is launched and nothing scores
    if (s.gap < lo && !s.rel) { R.blocked = (R.blocked || []).concat(k + ' ' + (s.side > 0 ? 'front' : 'rear') + ' ' + s.gap); ok(s.st !== 'scored', tag + ': under the barge the arm is blocked by the truss, nothing launched ' + JSON.stringify(s)); continue; }
    ok(s.rel && s.rel.vz > 0.3, tag + ': launched upward out of the end effector ' + JSON.stringify(s.rel));
    if (s.gap >= lo - 1e-9 && s.gap <= hi + 1e-9) ok(s.st === 'scored', tag + ': scores ' + JSON.stringify(s));
    else if (s.gap > hi) ok(s.st !== 'scored' && (s.endX < 0 || s.back) && s.maxX > -ALG - 0.02, tag + ': too far, hits the barge and drops back out on the near side ' + JSON.stringify(s));
    else ok(s.st !== 'scored' && s.endX > s.far, tag + ': too close, carries past the far edge ' + JSON.stringify(s)); }
  const p = R.shots.find(s => s.side > 0 && s.gap === 0), q = R.shots.find(s => s.side < 0 && s.gap === 0);
  ok(k === '9128r' ? p.pose === 'bargeF' && q.pose === 'barge' : p.pose === 'barge' && q.pose === 'barge', k + ': net pose front ' + p.pose + ', rear ' + q.pose);
  const S = R.spin; ok(S.before.as === 1 && S.after.as === -1 && S.switches === 1 && S.after.u > 0.98 && S.foldBad === 0 && S.shot.st === 'scored' && S.after.pose === 'barge',
    k + ': spun 180 deg at the net, the arm goes to the other side once (no flicker, intake up while forward) and scores ' + JSON.stringify(S)); }
for (const r of A9.reef) ok(r.got && r.t < 2 && r.pose === (r.lvl === 'high' ? 'highAlgae' : 'lowAlgae') + (r.side === 'front' ? 'F' : 'B') && (r.side === 'rear' || r.fold > 137), '9128 reef ' + r.lvl + ' algae over the ' + r.side + ' ' + JSON.stringify(r));
for (const r of A9.proc) ok(r.st === 'scoredHidden' && r.t < 1.5 && r.pose === (r.side === 'front' ? 'processorF' : 'processor') && (r.side === 'rear' || r.fold < 1), '9128 processor over the ' + r.side + ' ' + JSON.stringify(r));
report(res, fails, errs);
process.exit(fails.length || errs.length ? 1 : 0);
