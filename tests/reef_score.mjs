// REEFSCAPE M3 scoring in the browser (2910, ?game=reefscape): the volumes, a coral placed at L3 on branch A once its high
// algae is taken off with the intake, L2 at C refused while the low algae touches it and scored after it is removed, three
// coral at rest in one trough (L1), an algae into the PROCESSOR (hidden; a rolling one is not), an algae from the net pose
// into the NET, scored pieces that a ramming robot cannot move, and hidden pieces ignored by the coral station count.
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', {}, errs);
const R = await page.evaluate(() => {
  const H = window.__R, B = H.B, P = REEFP.pieces, V = REEF.vol, out = {};
  out.robot = RP.key; out.vol = { br: V.br.length, trough: V.trough.length, net: Object.keys(V.net).length, proc: Object.keys(V.proc).length, cage: V.cage.length };
  out.trigZ = [2, 3, 4].map(l => { const b = V.br.find(x => x.lvl === l); return +(b.tip[2] - b.dir[2] * b.len / 2).toFixed(4); });
  REEFP.stations.forEach(s => s.tm = -1e9);
  const findSc = (k, lvl, br) => P.find(p => p.sc && p.sc.k === k && (!lvl || p.sc.lvl === lvl) && (!br || p.sc.br === br));
  // ---- A6 + A5: L3 at A after the high algae there is taken with the intake ----
  H.flush('blue', 'A'); H.run(0.2);
  out.blockedA3 = reefBlocked(V.br.find(b => b.al === 'blue' && b.letter === 'A' && b.lvl === 3));
  H.press(B.L3); H.intake(true); let t = 0; while (RS.ss.ha < 0 && t < 2) { H.tick(); t += 0.02; } H.intake(false); H.run(0.1);
  out.highAlgae = { got: RS.ss.ha >= 0, t: +t.toFixed(2), sp: RS.ss.sp }; H.stash('ha');
  out.blockedA3After = reefBlocked(V.br.find(b => b.al === 'blue' && b.letter === 'A' && b.lvl === 3));
  H.flush('blue', 'A'); reefGive('coral'); H.press(B.L3); out.l3Ready = H.waitU(); out.pose = RS.ss.pose;
  const ci = RS.ss.hc; H.place(); t = 0.06; while (P[ci].st !== 'scored' && t < 1.0) { H.tick(); t += 0.02; }
  out.A3 = { st: P[ci].st, sc: P[ci].sc, t: +t.toFixed(2) };
  // ---- A6: C L2 refused while the low algae is there ----
  H.stow(); H.flush('blue', 'C'); H.run(0.1); reefGive('coral'); H.press(B.L2); H.waitU();
  const c1 = RS.ss.hc; H.place(); H.run(1.5); out.C2blocked = { st: P[c1].st, sc: P[c1].sc };
  H.stow();
  // the refused coral fell in front of the face, where it would hold the robot off the REEF: move it away
  P[c1].x = 1.2; P[c1].y = 7.4; P[c1].z = CORAL_R; P[c1].st = 'floor'; P[c1].vx = P[c1].vy = P[c1].vz = 0; P[c1].ax = 1; P[c1].ay = P[c1].az = 0; delete P[c1].sc;
  H.flush('blue', 'C'); H.run(0.1); H.press(B.L2); H.intake(true); t = 0; while (RS.ss.ha < 0 && t < 2) { H.tick(); t += 0.02; } H.intake(false); H.run(0.1);
  out.lowAlgae = { got: RS.ss.ha >= 0, t: +t.toFixed(2) }; H.stash('ha');
  H.flush('blue', 'C'); reefGive('coral'); H.press(B.L2); H.waitU(); const c2 = RS.ss.hc; H.place(); t = 0.06; while (P[c2].st !== 'scored' && t < 1.0) { H.tick(); t += 0.02; }
  out.C2 = { st: P[c2].st, sc: P[c2].sc, t: +t.toFixed(2) };
  H.stow();
  // ---- A5: L4 on B (L4 is never blocked by the starting algae) ----
  H.flush('blue', 'B'); reefGive('coral'); H.press(B.L4); out.l4Ready = H.waitU(); const c4 = RS.ss.hc; H.place(); t = 0.06; while (P[c4].st !== 'scored' && t < 1.0) { H.tick(); t += 0.02; }
  out.B4 = { st: P[c4].st, sc: P[c4].sc, t: +t.toFixed(2) }; H.stow();
  // ---- scored pieces do not move when rammed (5 s into the face) ----
  const sc0 = P.filter(p => p.st === 'scored').map(p => [p.x, p.y, p.z]);
  H.flush('blue', 'A'); window.__ap = () => ({ lx: 0, ly: -1, rx: 0 }); H.run(5); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 });
  const sc1 = P.filter(p => p.st === 'scored').map(p => [p.x, p.y, p.z]);
  out.ram = { n: sc0.length, maxMove: Math.max(0, ...sc0.map((a, i) => Math.max(Math.abs(a[0] - sc1[i][0]), Math.abs(a[1] - sc1[i][1]), Math.abs(a[2] - sc1[i][2])))) };
  // park the robot out of the way
  player.x = 1.5; player.y = 1.2; player.th = 0; H.still();
  // ---- A7: three coral into one trough (blue face of branches E/F) ----
  const T = V.trough.find(x => x.al === 'blue' && x.face === 2), tx = -T.ny, ty = T.nx, n0 = P.length;
  for (let k = -1; k <= 1; k++) P.push({ t: 'coral', st: 'air', x: T.cx + tx * k * 0.3 - T.nx * 0.12, y: T.cy + ty * k * 0.3 - T.ny * 0.12, z: 0.75, vx: 0, vy: 0, vz: 0, ax: tx, ay: ty, az: 0, roll: 0 });
  reefPiecesDirty(); H.run(3);
  out.trough = P.slice(n0).map(p => ({ st: p.st, k: p.sc && p.sc.k, z: +p.z.toFixed(3) }));
  // ---- A7: a fourth coral dropped onto the middle trough coral (rests on it, never on the field map) also scores L1 ----
  // (dropped from 0.13 m above it: from 0.2 m its ends started inside the L2 branch pipes over the trough, which coral now collide with, SP2)
  { const m = P[n0 + 1], n1 = P.length; P.push({ t: 'coral', st: 'air', x: m.x, y: m.y, z: m.z + 0.13, vx: 0, vy: 0, vz: 0, ax: tx, ay: ty, az: 0, roll: 0 });
    reefPiecesDirty(); H.run(3); const q = P[n1]; out.stack = { st: q.st, k: q.sc && q.sc.k, z: +q.z.toFixed(3), under: +m.z.toFixed(3), v: [q.vx, q.vy, q.vz].map(x => +x.toFixed(3)), mst: m.st }; }
  // ---- A7: PROCESSOR (blue): 2 m/s inward at z 0.43 hides; a rolling one at z 0.20 does not ----
  const Q = V.proc.blue, a1 = { t: 'algae', st: 'air', x: Q.x + Q.nx * 0.25, y: Q.y + Q.ny * 0.25, z: 0.43, vx: -Q.nx * 2, vy: -Q.ny * 2, vz: 0, roll: 0, rax: 1, ray: 0 };
  P.push(a1); t = 0; while (a1.st !== 'scoredHidden' && t < 0.5) { H.run(0.004); t += 0.004; } out.proc = { st: a1.st, al: a1.sc && a1.sc.al, t: +t.toFixed(3) };
  const a2 = { t: 'algae', st: 'floor', x: Q.x + Q.nx * 0.6 + 0.9, y: Q.y + Q.ny * 0.6, z: ALGAE_R, vx: -Q.nx * 2, vy: -Q.ny * 2, vz: 0, roll: 0, rax: 1, ray: 0 };
  P.push(a2); H.run(2); out.procLow = { st: a2.st, y: +a2.y.toFixed(3) };
  // the robot rams the processor for 2 s: the hidden algae stays where it is
  const hp = [a1.x, a1.y, a1.z]; player.x = Q.x; player.y = Q.y + Q.ny * 1.2; player.th = Math.atan2(-Q.ny, -Q.nx); H.still(); window.__ap = () => ({ lx: 0, ly: -1, rx: 0 }); H.run(2); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 });
  out.procHeld = a1.x === hp[0] && a1.y === hp[1] && a1.z === hp[2];
  out.stationIgnoresHidden = (() => { const s = REEFP.stations[0], c = { t: 'coral', st: 'scoredHidden', x: s.x + s.ix * 0.8, y: s.y + s.iy * 0.8, z: 0.06, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }; const n1 = reefStationCount(s); P.push(c); const n2 = reefStationCount(s); P.pop(); return n1 === n2; })();
  // ---- A7: NET from the net pose (blue net, robot facing the centre line) ----
  const N = V.net.blue; player.x = L / 2 - 0.95; player.y = (N.y0 + N.y1) / 2; player.th = 0; H.still(); H.run(0.2);
  const ai = reefGive('algae'); H.press(B.L4); out.bargeReady = H.waitU(2); out.bargePose = RS.ss.pose; H.place(); t = 0; while (P[ai].st !== 'scored' && t < 2) { H.tick(); t += 0.02; }
  out.net = { st: P[ai].st, sc: P[ai].sc, t: +t.toFixed(2), x: +P[ai].x.toFixed(2), z: +P[ai].z.toFixed(2) };
  out.tally = reefTally().blue;
  return out;
});
ok(R.robot === '2910r', '2910 is the robot');
ok(R.vol.br === 72 && R.vol.trough === 12 && R.vol.net === 2 && R.vol.proc === 2 && R.vol.cage === 6, 'volumes ' + JSON.stringify(R.vol));
ok(Math.abs(R.trigZ[0] - 0.709) < 0.006 && Math.abs(R.trigZ[1] - 1.112) < 0.006 && Math.abs(R.trigZ[2] - 1.729) < 0.006, 'trigger centres ' + R.trigZ);
ok(R.blockedA3 && R.highAlgae.got && !R.blockedA3After, 'A6: intake at high algae takes the A/B algae and unblocks A L3 ' + JSON.stringify(R.highAlgae));
ok(R.A3.st === 'scored' && R.A3.sc && R.A3.sc.lvl === 3 && R.A3.sc.br === 'A' && R.A3.t <= 1.0, 'A5: L3 on A scores within 1 s ' + JSON.stringify(R.A3) + ' pose ' + R.pose);
ok(!(R.C2blocked.sc && R.C2blocked.sc.k === 'br'), 'A6: C L2 refused while the low algae touches it ' + JSON.stringify(R.C2blocked));
ok(R.lowAlgae.got && R.C2.st === 'scored' && R.C2.sc.lvl === 2 && R.C2.sc.br === 'C', 'A5/A6: C L2 scores after the low algae is taken ' + JSON.stringify([R.lowAlgae, R.C2]));
ok(R.B4.st === 'scored' && R.B4.sc.lvl === 4 && R.B4.sc.br === 'B' && R.B4.t <= 1.0, 'A5: L4 on B scores within 1 s ' + JSON.stringify(R.B4));
ok(R.ram.n >= 3 && R.ram.maxMove < 1e-12, 'scored pieces do not move when rammed ' + JSON.stringify(R.ram));
ok(R.trough.filter(p => p.st === 'scored' && p.k === 'L1').length === 3, 'A7: three coral at rest in one trough score L1 ' + JSON.stringify(R.trough));
ok(R.stack && R.stack.st === 'scored' && R.stack.k === 'L1' && R.stack.z > R.stack.under + 0.05, 'A7: a coral resting on a trough coral scores L1 ' + JSON.stringify(R.stack));
ok(R.proc.st === 'scoredHidden' && R.proc.al === 'blue' && R.proc.t <= 0.5, 'A7: algae into the processor ' + JSON.stringify(R.proc));
ok(R.procLow.st !== 'scoredHidden', 'a rolling algae (z 0.20) does not count in the processor ' + JSON.stringify(R.procLow));
ok(R.procHeld, 'a hidden processor algae does not move when the robot rams the processor');
ok(R.stationIgnoresHidden, 'reefStationCount ignores hidden pieces');
ok(R.net.st === 'scored' && R.net.sc.k === 'net' && R.net.t <= 2, 'A7: algae from the net pose into the net ' + JSON.stringify(R.net) + ' pose ' + R.bargePose);
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
