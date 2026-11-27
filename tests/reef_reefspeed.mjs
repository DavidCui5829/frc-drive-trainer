// REEFSCAPE: driving at the REEF is not slowed before the bumper touches it (luq 2026-11-27, "don't slow down the robot
// when going to the reef"). For 2910, 9128 and the MK5n base, in the mechanism states a driver approaches the REEF in
// (stowed / cradle, holding a coral, L2, L4, 9128's intake deployed, 9128 with its back to the REEF), full stick straight
// at the middle of each of the six faces from 3 m (2 m on the barge-side face: the cage is 3 m out), carpet pieces moved
// out of the lane (a coral or algae pushed into the REEF holds the robot off by design, G4): the speed 0.3 m before contact
// is >= 95 % of the speed on open carpet after the same distance from a standstill, with the same robot, state and
// heading, and the robot stops at the first part's contact: the bumper (within 2 cm of the face) or, where a mechanism
// reaches past the bumper, that part touching the REEF (mechanism collision, docs MC10: 2910's stowed gripper sits 6 cm
// past its bumper, the L4 pose about 8 cm, 9128's deployed intake 0.205 m: touching, within 0.25 m). The only intended slowdown, the net pose's drive
// multiplier, is checked in reef_ss.
//   node tests/reef_reefspeed.mjs <dist>
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const R = {};
const PLAN = { '2910r': [['stow', 0], ['coral', 0], ['L2', 0], ['L4', 0]], '9128r': [['stow', 0], ['L4', 0], ['intake', 0], ['stow', 180]], mk5n: [['stow', 0]] };
for (const key of Object.keys(PLAN)) {
  const page = await openPage(browser, '?game=reefscape', { reefRobot: key }, errs);
  R[key] = await page.evaluate(plan => {
    const H = window.__R, B = H.B, V = REEF.vol, P = REEFP.pieces, out = [];
    const setState = st => { if (!RS.ss) return null; H.stow(); for (const k of ['hc', 'ha', 'hcc']) if (RS.ss[k] >= 0) H.stash(k);
      if (st === 'coral') { reefGive('coral'); H.stow(); }
      else if (st === 'L2' || st === 'L4') { reefGive('coral'); H.press(st === 'L2' ? B.L2 : B.L4); H.waitU(4); }
      else if (st === 'intake') { H.intake(true); H.run(0.6); H.intake(false); H.run(0.6); }
      return RS.ss.sp + '/' + RS.ss.pose + (RS.ss.dep ? '/dep' : ''); };
    // carpet pieces out of the lane (x0,y0) -> (x1,y1): to the blue wall's corner
    const clearLane = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy; let n = 0;
      for (const p of P) { if (!['floor', 'stand', 'perch', 'air'].includes(p.st)) continue; const u = Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.y - y0) * dy) / l2));
        if (Math.hypot(p.x - x0 - u * dx, p.y - y0 - u * dy) < 1.3) { Object.assign(p, { st: 'floor', x: 0.4 + 0.45 * (n % 3), y: 7.6 - 0.45 * Math.floor(n / 3), z: p.t === 'algae' ? ALGAE_R : CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); delete p.by; n++; } }
      if (n) reefPiecesDirty(); };
    // full stick toward world direction (dx,dy) (the blue driver's field-relative stick: vx = -ly, vy = -lx)
    const drive = (x0, y0, th, dx, dy, T, gapF) => { player.x = x0; player.y = y0; player.th = th; H.still(); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.02);
      window.__ap = () => ({ lx: -dy, ly: -dx, rx: 0 }); const S = []; let s = 0, px = player.x, py = player.y;
      for (let k = 0; k < T / 0.005; k++) { H.run(0.005); s += Math.hypot(player.x - px, player.y - py); px = player.x; py = player.y; S.push([s, player.vx * dx + player.vy * dy, gapF ? gapF() : 0]); }
      // a mechanism part touching the REEF where it stopped (within 5 mm: looked at 5 mm further on)
      { const sx = player.x, sy = player.y; player.x += dx * 0.005; player.y += dy * 0.005; S.mech = typeof reefMCView === 'function' && reefMCView(1).some(x => /^(reef|branch)/.test(x[0])); player.x = sx; player.y = sy; }
      window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.still(); H.run(0.02); return S; };
    const at = (S, s) => { for (const p of S) if (p[0] >= s) return p[1]; return S[S.length - 1][1]; };
    for (const [st, hd] of plan) {
      const info = setState(st); clearLane(6.6, 0.6, 6.6, 4.2); const carpet = drive(6.6, 0.8, Math.PI / 2 + hd * Math.PI / 180, 0, 1, 1.0, null);
      for (const T of V.trough) { if (T.al !== 'blue') continue;
        setState(st); const th = Math.atan2(-T.ny, -T.nx) + hd * Math.PI / 180, D = T.face === 3 ? 2.0 : 3.0;
        const x0 = T.cx + T.nx * (player.hx + D), y0 = T.cy + T.ny * (player.hx + D); clearLane(x0, y0, T.cx, T.cy);
        const S = drive(x0, y0, th, -T.nx, -T.ny, D / 4 + 0.6, () => (player.x - T.cx) * T.nx + (player.y - T.cy) * T.ny - player.hx);
        let gmin = 9; for (const p of S) gmin = Math.min(gmin, p[2]);
        const p3 = S.find(p => p[2] <= gmin + 0.3), c3 = at(carpet, p3[0]);
        out.push({ st, hd, info, face: T.face, contact: +gmin.toFixed(3), mech: !!S.mech, v: +p3[1].toFixed(3), carpet: +c3.toFixed(3), ratio: +(p3[1] / c3).toFixed(3) }); }
    }
    return { key: RP.key, vMax: +vMax(player).toFixed(3), runs: out };
  }, PLAN[key]);
  await page.close();
}
for (const key in R) for (const r of R[key].runs) {
  const tag = `${key} ${r.st}${r.hd ? ' back' : ''} (${r.info}) face ${r.face}`;
  ok(r.ratio >= 0.95, `${tag}: ${r.v} m/s 0.3 m before contact vs ${r.carpet} m/s on carpet (${r.ratio})`);
  ok(r.contact < 0.02 || (r.mech && r.contact < 0.25), `${tag}: stops at the first contact, the bumper or a mechanism part past it (stopped ${r.contact} m out, mechanism touching: ${r.mech})`);
}
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
