// REEFSCAPE M3 superstructure in the browser (2910, ?game=reefscape): the profile keeps the MK5n base (no REBUILT
// mechanism), a floor coral in front of the bumper is picked up, driving away during the pull loses it, the drive
// multiplier at the net and climb poses, the joints move with game pieces off, and station mode feeds 3 coral in 6.5 s.
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', {}, errs);
const R = await page.evaluate(() => {
  const H = window.__R, B = H.B, P = REEFP.pieces, out = {};
  out.profile = { key: RP.key, kind: RP.kind, hasMech: hasMech(), cad: robotUsesCad(RP), model: RP.model, ownMods: !!RP.ownMods, sp: RS.ss && RS.ss.sp, hx: +player.hx.toFixed(4) };
  REEFP.stations.forEach(s => s.tm = -1e9);
  // ---- A1: floor coral 0.1 m ahead of the bumper ----
  player.x = 6.0; player.y = 1.6; player.th = 0; H.still(); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.2);
  const c = { t: 'coral', st: 'floor', x: player.x + player.hx + 0.1, y: player.y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, roll: 0 }; P.push(c); const ci = P.length - 1;
  H.intake(true); let t = 0; while (RS.ss.hc !== ci && t < 1) { H.tick(); t += 0.02; } H.intake(false); H.run(0.1);
  out.pickup = { t: +t.toFixed(2), held: RS.ss.hc === ci, st: c.st, sp: RS.ss.sp, pose: RS.ss.pose }; H.stash('hc'); H.stow();
  // ---- driving away at full speed during the pull loses the piece ----
  player.x = 6.0; player.y = 1.6; player.th = 0; H.still(); H.intake(true); H.run(0.6);      // intake pose reached, nothing in reach
  const E = reefHoldPose(player, RS.ss, null, {}), d = { t: 'coral', st: 'floor', x: E.x + 0.14, y: E.y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, roll: 0 }; P.push(d); const di = P.length - 1;
  const vm = vMax(player); let pulled = false, lost = false; t = 0;
  for (let k = 0; k < 25 && !pulled; k++) { H.run(0.004); pulled = RS.ss.pc === di; }      // found: the pull starts
  window.__ap = () => ({ lx: 0, ly: 1, rx: 0 }); player.vx = -vm;                             // full speed away from it
  for (let k = 0; k < 75 && pulled; k++) { H.run(0.004); t += 0.004; if (RS.ss.pc !== di) { lost = d.st === 'air' || d.st === 'floor'; break; } }
  window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.intake(false); H.run(0.3);
  out.pullLost = { pulled, lost, held: RS.ss.hc === di, t: +t.toFixed(3) }; if (RS.ss.hc === di) H.stash('hc');
  // ---- drive multiplier: steady full-stick speed at the net pose (0.8) and the climb pose (0.5) ----
  // mean speed over the last 0.4 s of 1.5 s at full stick
  const speed = () => { player.x = 1.2; player.y = 1.3; player.th = 0; H.still(); window.__ap = () => ({ lx: 0, ly: -1, rx: 0 }); let m = 0, n = 0; for (let k = 0; k < 75; k++) { H.tick(); if (k >= 55) { m += Math.hypot(player.vx, player.vy); n++; } } window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.5); return m / n; };
  out.vMax = +vm.toFixed(3); out.vFree = +speed().toFixed(3);
  const ai = reefGive('algae'); H.press(B.L4); out.bargeSp = RS.ss.sp; out.vBarge = +speed().toFixed(3); H.stash('ha'); H.stow();
  H.press(B.CLIMB); out.climbSp = RS.ss.sp; out.vClimb = +speed().toFixed(3); H.press(B.CLIMB); H.press(B.CLIMB); out.afterClimb = RS.ss.sp;
  // ---- game pieces off: the joints still move (the superstructure runs before the piece step's early return) ----
  S.pieces = false; syncToggles(); out.piecesOff = REEFP.pieces.length;
  H.press(B.L3); H.run(1.0); const sp = RP.ss.sp[RS.ss.pose], j = RS.ss.j;
  out.noPieces = { pose: RS.ss.pose, arm: +j.arm.toFixed(2), ext: +((j.e1 + j.e2) / 0.0254).toFixed(2), want: sp };
  H.stow(); S.pieces = true; syncToggles();
  // ---- A2: station mode: 3 coral in 6.5 s from the human player, pool down by 3 ----
  REEFP.stations.forEach(s => s.tm = -1e9);
  const st = REEFP.stations.find(s => s.al === 'blue'), pool0 = REEFP.pool.blue;
  player.x = st.x + st.ix * (player.hx + 0.02); player.y = st.y + st.iy * (player.hx + 0.02); player.th = Math.atan2(-st.iy, -st.ix); H.still(); H.run(0.2);
  H.press(B.SPECIAL); out.station = RS.ss.station; H.intake(true); let got = 0; const times = []; t = 0;
  for (let k = 0; k < 6.5 / 0.02; k++) { H.tick(); t += 0.02; if (RS.ss.hc >= 0) { got++; times.push(+t.toFixed(2)); H.stash('hc'); } }
  H.intake(false); out.feed = { got, times, poolUsed: pool0 - REEFP.pool.blue, sp: RS.ss.sp, pose: RS.ss.pose, d: +Math.hypot(player.x - st.x, player.y - st.y).toFixed(3) };
  return out;
});
ok(R.profile.key === '2910r' && R.profile.kind === 'none' && !R.profile.hasMech && !R.profile.cad && R.profile.model === 'r2910_25' && R.profile.ownMods && R.profile.sp === 'stow', 'profile: 2910r on its own CAD chassis, no REBUILT mechanism, starts stowed ' + JSON.stringify(R.profile));
ok(R.pickup.held && R.pickup.t <= 0.5, 'A1: floor coral 0.1 m ahead of the bumper is held within 0.5 s ' + JSON.stringify(R.pickup));
ok(R.pullLost.pulled && R.pullLost.lost && !R.pullLost.held, 'driving away at full speed during the pull loses the coral ' + JSON.stringify(R.pullLost));
const vTop = Math.max(R.vMax, R.vFree);   // steady full-stick speed (it can sit a little above the drivetrain's nominal vMax)
// 4 % over: 2910 drives an MK5n R1 at 64.41 kg (RA34), where the 40 A supply limit trims the full-stick speed a little more than
// a scaled-down request (the multiplier itself is exact: driveMul scales the requested velocity)
ok(R.bargeSp === 'barge' && R.vBarge <= 0.4 * vTop * 1.04 && R.vBarge > 0.3 * vTop, `net pose drives at 0.4 (2910 code): ${R.vBarge} vs ${vTop} m/s`);
ok(R.climbSp === 'climb' && R.vClimb > 0.95 * vTop, `climb pose drives at full speed (2910 code): ${R.vClimb} vs ${vTop} m/s`);
ok(R.vFree > 0.9 * R.vMax, `stowed drives at full speed: ${R.vFree}`);
ok(R.afterClimb === 'stow', 'climb -> climbed -> stow');
ok(R.piecesOff === 0 && /^highAlgae[FB]$/.test(R.noPieces.pose) && Math.abs(R.noPieces.arm - R.noPieces.want[0]) < 1 && Math.abs(R.noPieces.ext - R.noPieces.want[2]) < 0.5, 'joints move with game pieces off ' + JSON.stringify(R.noPieces));
ok(R.station && R.feed.got === 3 && R.feed.poolUsed === 3, 'A2: station mode feeds 3 coral in 6.5 s, pool down by 3 ' + JSON.stringify(R.feed));
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
