// REEFSCAPE M3 drawing (?game=reefscape): the 2910 placeholder arm on the MK5n base has every role (elevator stages,
// arm pivot, wrist, end effector, climber), its drawn end effector at L4 front is within 0.15 m of the hold pose the
// scoring uses (drawing is forward kinematics, scoring is data), the climb lift raises the drawn robot, and the MK5n
// drive base draws no arm.
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', {}, errs);
const R = await page.evaluate(() => {
  const H = window.__R, B = H.B, o = {}, v = new THREE.Vector3(), field = w => [w.x + L / 2, W / 2 - w.z, w.y];
  const draw = () => { syncBotMesh(player, playerMesh); reefDrawRobots(); playerMesh.updateMatrixWorld(true); };
  draw(); const A = playerMesh.userData.reefSS; const roles = []; A.G.traverse(x => { if (x.userData.role) roles.push(x.userData.role); });
  o.roles = roles.sort();
  H.flush('blue', 'A'); reefGive('coral'); H.press(B.L4); H.waitU(2); draw();
  const E = reefHoldPose(player, RS.ss, null, {}); A.ee.getWorldPosition(v); const d = field(v);
  o.l4 = { pose: RS.ss.pose, drawn: d.map(x => +x.toFixed(3)), hold: [E.x, E.y, E.z].map(x => +x.toFixed(3)), dist: +Math.hypot(d[0] - E.x, d[1] - E.y, d[2] - E.z).toFixed(3) };
  H.stash('hc'); H.stow();
  // climb on an own cage: the drawn robot rises by the lift
  const c = REEF.vol.cage.find(x => x.al === 'blue'); player.x = c.x - (player.hx + 0.05); player.y = c.y; player.th = Math.PI; H.still(); draw(); const y0 = playerMesh.position.y;
  H.press(B.CLIMB); H.run(1.5); draw(); o.lift = { sp: RS.ss.sp, lift: +RS.ss.climb.lift.toFixed(3), dy: +(playerMesh.position.y - y0).toFixed(3) };
  H.press(B.CLIMB); H.run(0.1); draw(); o.dropped = +(playerMesh.position.y - y0).toFixed(3);
  return o; });
// the drive base: no superstructure, no arm drawn
await page.evaluate(() => new Promise(r => swapRobot('mk5n', r)));
R.mk5n = await page.evaluate(() => { reefDrawRobots(); const A = playerMesh.userData.reefSS; return { key: RP.key, ss: RS.ss, arm: !!(A && A.G.visible) }; });
ok(['arm-pivot', 'climber', 'elevator-stage', 'elevator-stage', 'end-effector', 'wrist'].every((r, i, a) => R.roles.filter(x => x === r).length >= a.filter(x => x === r).length), 'placeholder arm has every role ' + JSON.stringify(R.roles));
ok(R.l4.pose === 'l4F' && R.l4.dist <= 0.15, 'drawn end effector at L4 front within 0.15 m of the hold pose ' + JSON.stringify(R.l4));
ok(R.lift.sp === 'climbed' && R.lift.lift > 0.1 && Math.abs(R.lift.dy - R.lift.lift) < 0.02 && Math.abs(R.dropped) < 0.02, 'climb lift raises the drawn robot, and it comes down again ' + JSON.stringify([R.lift, R.dropped]));
ok(R.mk5n.key === 'mk5n' && R.mk5n.ss === null && !R.mk5n.arm, 'MK5n drive base: no superstructure, no arm ' + JSON.stringify(R.mk5n));
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
