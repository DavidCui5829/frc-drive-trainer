// REEFSCAPE M4 in the browser (?game=reefscape, robot 9128): it is on the roster, in the robot picker and in Settings; it
// scores coral on L2, L3 and L4 over its rear and on L4 and L2 (and L3, after the raise-swing-lower order) from the front;
// CLIMB does nothing next to a cage, the HUD, key hints and results do not offer a climb; its CAD model (stage 1, carriage,
// arm, four-bar intake) puts the gripper within 3 cm of the hold pose at L4 rear and front; its bumpers are the alliance
// blue every built-in and recoloured imported bumper gets (0x1f3fbf), with the CAD's own "9128" lettering.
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
  const score = (letter, lvl, back) => { H.stow(); H.flush('blue', letter, back); H.run(0.1); reefGive('coral'); H.press(B['L' + lvl]); const ready = H.waitU(4); const pose = RS.ss.pose, ci = RS.ss.hc;
    H.place(); let t = 0.06; while (P[ci].st !== 'scored' && t < 1.5) { H.tick(); t += 0.02; } const r = { pose, ready, st: P[ci].st, sc: P[ci].sc, t: +t.toFixed(2) }; H.stow(); return r; };
  out.rear = { L2: score('A', 2, true), L3: score('A', 3, true), L4: score('A', 4, true) };
  out.front = { L4: score('B', 4, false), L2: score('B', 2, false), L3: score('C', 3, false) };
  // the drawn CAD gripper vs the hold pose at L4 rear and front
  const v = new THREE.Vector3(), field = w => [w.x + L / 2, W / 2 - w.z, w.y], draw = () => { syncBotMesh(player, playerMesh); reefDrawRobots(); playerMesh.updateMatrixWorld(true); };
  const drawn = back => { H.stow(); H.flush('blue', 'D', back); reefGive('coral'); H.press(B.L4); H.waitU(4); for (let i = 0; i < 30; i++) draw();
    const A = playerMesh.userData.reefSS, E = reefHoldPose(player, RS.ss, null, {}); A.ee.getWorldPosition(v); const d = field(v);
    const r = { pose: RS.ss.pose, dist: +Math.hypot(d[0] - E.x, d[1] - E.y, d[2] - E.z).toFixed(3), intakeDeg: +(A.ik.rotation.z * 180 / Math.PI).toFixed(1) }; H.stash('hc'); return r; };
  out.drawL4B = drawn(true); out.drawL4F = drawn(false);
  { draw(); const N = playerMesh.userData.reefCad; out.roles = N ? Object.keys(N).filter(k => N[k] && N[k].o).sort() : []; }
  // bumpers: the colour of the built-in bumpers on blue (M.blue) and the label 9128
  // (the meshes' colours are converted to linear space when the mesh is added: compare in sRGB)
  { const want = M.blue.color.getHex(), fab = () => { const c = []; playerMesh.traverse(o => { if (o.isMesh && o.material && o.material.map === fabricTex) c.push(o.material.color.clone().convertLinearToSRGB().getHex()); }); return c; };
    const before = fab(), labels = [], orig = numberTex; numberTex = t => { labels.push(t); return orig(t); }; rebuildRobots(); numberTex = orig; const after = fab();
    // the CAD lettering: light digit meshes flat on the bumper faces (bumperLayout finds them, so no sim label is drawn)
    out.bumper = { want: want.toString(16), colours: [...new Set(before.concat(after).map(h => h.toString(16)))], meshes: before.length, afterRebuild: after.length, labels: [...new Set(labels)], cadLetters: bumperLayout(playerMesh.children[0]).letters }; }
  // no climb next to an own cage; HUD / hints / free-drive text say nothing about climbing
  H.stow(); const c = V.cage.find(x => x.al === 'blue'); player.x = c.x - (player.hx + 0.05); player.y = c.y; player.th = Math.PI; H.still();
  H.press(B.CLIMB); H.run(1.5); out.climb = { sp: RS.ss.sp, ph: RS.ss.climb.ph, cl: RS.ss.j.cl, lift: RS.ss.climb.lift };
  H.hold = B.STOW | B.CLIMB; H.run(0.1); H.hold = 0; H.run(0.1); out.dpadDown = RS.ss.sp;
  updateHud(); reefHud(); out.hud = REEF_HUD ? REEF_HUD.el.textContent : ''; out.hudLabel = document.getElementById('reefBoard').textContent;
  keyHints(); out.hints = $('hintKeys').textContent; out.free = reefFreeExtra();
  // a short match: the results never credit a deep cage, and say 9128 has no climber
  REEF_GAME.final = null; reefGameReset(); for (const s of ['blue']) REEF_GAME.al[0] = s; RS.ss.climb.ph = 'climbed'; RS.ss.climb.cage = REEF.vol.cage.findIndex(c => c.al === 'blue'); RS.ss.climb.lift = 1; reefJudgeDeep(); out.deep = REEF_GAME.deep[0] | 0; RS.ss.climb.ph = 'none'; RS.ss.climb.cage = -1; RS.ss.climb.lift = 0;   // even a forced hang on its own cage scores no deep cage
  out.results = reefResultsRows();
  return out; });
ok(R.robot === '9128r' && R.team === '9128', 'robot is 9128 ' + JSON.stringify([R.robot, R.team]));
ok(R.roster.includes('9128r') && R.rinfo === '9128' && R.settingsOpt.includes('9128r'), 'roster, picker and Settings list 9128 ' + JSON.stringify([R.roster, R.settingsOpt]));
for (const [l, r] of Object.entries(R.rear)) ok(r.ready && r.pose === l.toLowerCase() + 'B' && r.st === 'scored' && r.sc && r.sc.lvl === +l[1], `rear ${l} scores ${JSON.stringify(r)}`);
for (const [l, r] of Object.entries(R.front)) ok(r.ready && r.pose === l.toLowerCase() + 'F' && r.st === 'scored' && r.sc && r.sc.lvl === +l[1], `front ${l} scores ${JSON.stringify(r)}`);
ok(R.drawL4B.pose === 'l4B' && R.drawL4B.dist <= 0.03 && R.drawL4F.pose === 'l4F' && R.drawL4F.dist <= 0.03, 'drawn gripper within 3 cm of the hold pose at L4 rear and front ' + JSON.stringify([R.drawL4B, R.drawL4F]));
ok(Math.abs(R.drawL4B.intakeDeg) < 5 && Math.abs(R.drawL4F.intakeDeg - 137.75) < 5, 'intake deployed at rear L4, folded for front L4 (as in the CAD) ' + JSON.stringify([R.drawL4B.intakeDeg, R.drawL4F.intakeDeg]));
ok(['arm', 'bicep', 'car', 'forearm', 'intake', 'st1'].every(r => R.roles.includes(r)) && !R.roles.includes('wrist'), 'CAD moving parts: stage 1, carriage, arm, four-bar intake; no wrist ' + JSON.stringify(R.roles));
ok(R.bumper.meshes >= 1 && R.bumper.afterRebuild >= 1 && R.bumper.colours.length === 1 && R.bumper.colours[0] === R.bumper.want && R.bumper.cadLetters && !R.bumper.labels.includes('9128'), 'bumpers in the built-in blue with the CAD 9128 lettering ' + JSON.stringify(R.bumper));
ok(R.climb.sp === 'stow' && R.climb.ph === 'none' && R.climb.cl === 0 && R.climb.lift === 0 && R.dpadDown === 'stow', 'CLIMB does nothing at a cage ' + JSON.stringify([R.climb, R.dpadDown]));
ok(!/climb|hook|deploy/i.test(R.hud + ' ' + R.hudLabel), 'HUD offers no climb: ' + JSON.stringify(R.hud));
ok(!/climb/i.test(R.hints), 'key hints offer no climb');
ok(/no climber/.test(R.free) && !/ climb /.test(R.free.replace(/no climber/, '')), 'free-drive line says no climber: ' + JSON.stringify(R.free));
ok(R.deep === 0 && /9128 has no climber/.test(R.results), 'results: no deep cage, and say 9128 has no climber');
delete R.results;
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
