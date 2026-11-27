// REEFSCAPE auto-align (autoalign.js, AA1+): holding Auto-align left / right (LB / RB, Q / E) drives the robot to the left /
// right branch of the nearest face of its own REEF. From start poses 2-3 m out from every face (various headings) it picks
// that face, reaches the target within 3 s and holds it within 1 cm / 1 deg; the approach from 2 m runs at the robot's top
// speed; placing L2 / L3 / L4 from the aligned pose scores on the expected branch (2910 and 9128 over the rear, 9128 L4 from
// the front); the MK5n drive base lines its bumper up flush; releasing gives the sticks back at once; the sticks are ignored
// while held; a disabled robot does not move; the same run twice ends on the same pose; Q / E and LB work and rebinding moves it.
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const R = {};
// in-page: hide the loose pieces (they would be in the way of the approaches), helpers to run an align
const SETUP = () => { const H = window.__R;
  for (const p of REEFP.pieces) if (p.st !== 'held') { p.st = 'scoredHidden'; p.x = -5; p.y = -5; delete p.sc; }
  reefPiecesDirty(); REEFP.stations.forEach(s => s.tm = -1e9);
  window.__ap = () => ({ lx: 0, ly: 0, rx: 0 });
  // start pose: out from face fi of the blue REEF, dist m from the face, lat m along it, heading thDeg (field)
  H.at = (fi, dist, lat, thDeg) => { const T = REEF.vol.trough.find(t => t.al === 'blue' && t.face === fi); player.x = T.cx + T.nx * dist - T.ny * lat; player.y = T.cy + T.ny * dist + T.nx * lat; player.th = thDeg * Math.PI / 180; placeBot(player, player.x, player.y, player.th); H.still(); };
  // hold an align button (bit) up to maxT s or until it has held the target for 0.3 s; peak speed, the time it first got there
  H.align = (bit, maxT = 4, keep = 0.3) => { H.hold = bit; let t = 0, tOk = null, pk = 0, held = 0, face = null; const vm = dtOf(player).vmax;
    while (t < maxT) { H.tick(); t += 0.02; const v = Math.hypot(player.vx, player.vy); if (v > pk) pk = v; const a = RS.aa; if (face === null) face = a.face;
      if (a.ok) { if (tOk === null) tOk = t; held += 0.02; if (held >= keep) break; } else held = 0; }
    const a = reefAlignView(); return { face, t: tOk === null ? null : +tOk.toFixed(2), d: +a.d.toFixed(4), he: +a.heDeg.toFixed(3), ok: a.ok, pk: +pk.toFixed(2), vmax: +vm.toFixed(2), x: player.x, y: player.y, th: player.th }; };
  H.letGo = () => { H.hold = 0; H.tick(); };
  // the branch letter a driver standing in front of face fi has on the left / right (independent of autoalign.js)
  H.lr = (fi, lvl) => { const T = REEF.vol.trough.find(t => t.al === 'blue' && t.face === fi), lx = T.ny, ly = -T.nx; const bs = REEF.vol.br.filter(b => b.al === 'blue' && b.face === fi && b.lvl === lvl).map(b => ({ l: b.letter, k: b.seat[0] * lx + b.seat[1] * ly })).sort((a, b) => b.k - a.k); return [bs[0].l, bs[1].l]; };
};
const runRobot = async (robot) => {
  const page = await openPage(browser, '?game=reefscape', { reefRobot: robot }, errs);
  await page.evaluate(SETUP);
  const r = await page.evaluate((robot) => { const H = window.__R, B = H.B, out = {}, mech = !!RP.ss;
    // 1. start poses near every face, both buttons, various headings
    out.poses = []; const hs = [0, 90, 180, -135, 45, -60];
    for (let fi = 0; fi < 6; fi++) for (const [k, bit] of [[0, B.ALIGNL], [1, B.ALIGNR]]) { const dist = 2 + 0.5 * ((fi + k) % 3), lat = k ? 0.4 : -0.4, th = hs[(fi * 2 + k) % 6];
      if (mech) H.stow(); H.at(fi, dist, lat, th); const a = H.align(bit, 4); H.letGo(); out.poses.push({ fi, k, dist, th, ...a, x: undefined, y: undefined, th0: th }); }
    // 2. the approach from 2 m straight out (heading already right), no level: time and peak speed vs the top speed
    { if (mech) H.stow(); const T = REEF.vol.trough.find(t => t.al === 'blue' && t.face === 0); H.at(0, 2.0 + player.hx, 0, (Math.atan2(-T.ny, -T.nx) + (mech ? Math.PI : 0)) * 180 / Math.PI);
      H.hold = B.ALIGNL; H.tick(); H.hold = 0; H.tick(); H.still();   // aim the heading exactly at the target's (one tick picks it), then start from rest
      player.th = RS.aa.th; H.still(); const x0 = player.x, y0 = player.y, a = H.align(B.ALIGNL, 4, 0.02); a.dist = +Math.hypot(a.x - x0, a.y - y0).toFixed(3); H.letGo();
      // the fastest the drive physics could do it: full acceleration (7 m/s^2 measured from rest), braking at its measured rate
      const ac = 7.0, dc = REEF_AA_DEC[RP.ss ? RP.ss.key : RP.key], vm = dtOf(player).vmax, dd = a.dist, vt = Math.sqrt(2 * dd * ac * dc / (ac + dc));
      a.peakIdeal = +Math.min(vm, vt).toFixed(2); a.tIdeal = +(vt <= vm ? Math.sqrt(2 * dd * (1 / ac + 1 / dc)) : vm / (2 * ac) + vm / (2 * dc) + dd / vm).toFixed(2); out.approach = a; }
    // 3. release mid-way: the sticks drive from the next tick
    { if (mech) H.stow(); H.at(1, 2.5, 0, 0); H.hold = B.ALIGNR; H.run(0.5); const moving = Math.hypot(player.vx, player.vy); reefAlignDraw(); const mk = REEF_AA_MESH && REEF_AA_MESH.visible ? [+(REEF_AA_MESH.position.x + L / 2 - RS.aa.tx).toFixed(4), +(W / 2 - REEF_AA_MESH.position.z - RS.aa.ty).toFixed(4)] : null; H.hold = 0; window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.tick();
      const req = Object.assign({}, player.req); reefAlignDraw(); const mkOff = !REEF_AA_MESH.visible; H.run(0.6); const stopped = Math.hypot(player.vx, player.vy);
      window.__ap = () => ({ lx: 0, ly: -1, rx: 0 }); H.run(0.4); const v = [player.vx, player.vy]; window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.5);
      out.release = { moving: +moving.toFixed(2), req: req.type, rvx: +(req.vx || 0).toFixed(3), stopped: +stopped.toFixed(3), marker: mk, markerOff: mkOff, stickV: v.map(x => +x.toFixed(2)), on: RS.aa.on }; }
    // 4. the sticks are ignored while held (full stick sideways + turning the whole way): still gets there
    { if (mech) H.stow(); H.at(2, 2.2, 0.3, 30); window.__ap = () => ({ lx: 1, ly: 0.5, rx: 1 }); const a = H.align(B.ALIGNL, 4); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.letGo(); out.stick = a; }
    // 5. disabled (countdown): holding it does not move the robot
    { if (mech) H.stow(); H.at(3, 2.2, 0, 0); CDOWN.t = 1; const x0 = player.x, y0 = player.y; H.hold = B.ALIGNL; H.run(0.6); H.hold = 0; CDOWN.t = 0; out.disabled = +Math.hypot(player.x - x0, player.y - y0).toFixed(4); H.tick(); }
    // 6. deterministic: from one saved sim state, the same align run twice (save / load) ends on the same pose, bit for bit
    { if (mech) H.stow(); H.at(4, 2.7, -0.2, 120); H.tick(); const s0 = simSave(); const run = () => { simLoad(s0); const a = H.align(B.ALIGNR, 3, 3); H.letGo(); return [player.x, player.y, player.th, a.t]; };
      const a = run(), b = run(); out.det = a.every((v, i) => v === b[i]); out.detPose = a; }
    // 7. scoring from the aligned pose: select the level with a coral held, hold align, place (2910 / 9128 rear L2-L4; 9128 L4 front)
    if (mech) { out.score = {}; const cases = [[2, 0, false], [3, 1, false], [4, 2, false], [2, 3, false], [3, 4, false], [4, 5, false]]; if (robot === '9128r') cases.push([4, 1, true], [4, 3, true]);
      let n = 0;
      for (const [lvl, fi, front] of cases) { const k = n++ % 2, bit = k ? B.ALIGNR : B.ALIGNL, T = REEF.vol.trough.find(t => t.al === 'blue' && t.face === fi), fa = Math.atan2(-T.ny, -T.nx) * 180 / Math.PI;
        H.stow(); H.at(fi, 2.2, k ? 0.5 : -0.5, fa + (front ? 15 : 180 - 20)); reefGive('coral'); H.press(B['L' + lvl]);
        const pose = RS.ss.pose, a = H.align(bit, 5, 0.1), ci = RS.ss.hc, p = REEFP.pieces[ci];
        H.place(); let t = 0; while (p.st !== 'scored' && t < 1.5) { H.tick(); t += 0.02; } H.letGo();
        const want = H.lr(fi, lvl)[k];
        out.score[(front ? 'F' : 'B') + lvl + '@' + fi] = { pose, t: a.t, d: a.d, he: a.he, st: p.st, br: p.sc && p.sc.br, lvl: p.sc && p.sc.lvl, want, tPlace: +t.toFixed(2) };
        Object.assign(p, { st: 'scoredHidden', x: -5, y: -5, z: 0, vx: 0, vy: 0, vz: 0 }); delete p.sc; reefPiecesDirty(); }
      // 7b. no level selected (2910: the rear default standoff), then L4 while still holding: it scores without letting go
      { H.stow(); H.at(0, 2.4, 0.2, 10); reefGive('coral'); const a0 = H.align(B.ALIGNL, 4); H.hold = B.ALIGNL; H.press(B.L4 | B.ALIGNL); const a1 = H.align(B.ALIGNL, 5, 0.1); const ci = RS.ss.hc, p = REEFP.pieces[ci];
        H.hold = B.ALIGNL; H.place(); let t = 0; while (p.st !== 'scored' && t < 1.5) { H.tick(); t += 0.02; } H.letGo();
        out.defThenL4 = { a0: { t: a0.t, d: a0.d }, a1: { t: a1.t, d: a1.d, he: a1.he }, pose: RS.ss.pose, st: p.st, br: p.sc && p.sc.br, lvl: p.sc && p.sc.lvl, want: H.lr(0, 4)[0] };
        Object.assign(p, { st: 'scoredHidden', x: -5, y: -5, z: 0, vx: 0, vy: 0, vz: 0 }); delete p.sc; reefPiecesDirty(); } }
    else { // MK5n: the bumper flush (1 cm) with its centre on the branch
      H.at(0, 2.3, 0, 200); const a = H.align(B.ALIGNR, 4); const T = REEF.vol.trough.find(t => t.al === 'blue' && t.face === 0), off = (player.x - T.cx) * T.nx + (player.y - T.cy) * T.ny - player.hx;
      const brs = REEF.vol.br.filter(b => b.al === 'blue' && b.face === 0 && b.lvl === 2), want = brs.find(b => b.letter === H.lr(0, 2)[1]), lat = Math.abs((player.x - want.seat[0]) * -T.ny + (player.y - want.seat[1]) * T.nx);
      out.flush = { t: a.t, gap: +off.toFixed(4), lat: +lat.toFixed(4) }; H.letGo(); }
    return out; }, robot);
  // 8. the keys: Q / E, LB, rebinding (2910 page only)
  if (robot === '2910r') {
    r.keys = await page.evaluate(() => { const H = window.__R; window.__reefIn = null; const o = {}; H.stow(); H.at(0, 2.2, 0, 0);
      codes.add('KeyQ'); H.run(0.1); o.q = RS.aa.on; codes.delete('KeyQ'); H.tick(); o.qOff = RS.aa.on; codes.add('KeyE'); H.run(0.1); o.e = RS.aa.on; codes.delete('KeyE'); H.tick();
      o.def = [kbCode('alignL'), kbCode('alignR'), reefPadName('alignL'), reefPadName('alignR')];
      window.__padBtn = new Array(17).fill(false); const mk = () => ({ id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: window.__padBtn.map(p => ({ pressed: p, value: p ? 1 : 0 })) }); navigator.getGamepads = () => [mk()];
      window.__padBtn[4] = true; H.run(0.1); o.lb = RS.aa.on; window.__padBtn[4] = false; H.run(0.04); window.__padBtn[5] = true; H.run(0.1); o.rb = RS.aa.on; window.__padBtn[5] = false; H.run(0.04);
      return o; });
    await page.evaluate(() => { openSettings('keyboard'); document.querySelector('.sx-key[data-act="alignL"]').click(); });
    await page.keyboard.press('KeyG');
    r.rebind = await page.evaluate(() => { const H = window.__R, o = { code: kbCode('alignL'), labels: [...document.querySelectorAll('#setBody .sx-lab')].map(e => e.textContent).filter(t => /Auto-align/.test(t)) }; closeSettings();
      codes.add('KeyG'); H.run(0.1); o.g = RS.aa.on; codes.delete('KeyG'); H.tick(); codes.add('KeyQ'); H.run(0.1); o.q = RS.aa.on; codes.delete('KeyQ'); H.tick();
      openSettings('controller'); o.pad = [...document.querySelectorAll('#setBody .sx-lab')].map(e => e.textContent).filter(t => /Auto-align/.test(t)); closeSettings();
      S.keysReef = null; saveS(); return o; });
  }
  await page.close(); return r;
};
for (const robot of ['2910r', '9128r', 'mk5n']) R[robot] = await runRobot(robot);
for (const [robot, r] of Object.entries(R)) {
  for (const p of r.poses) ok(p.face === p.fi && p.t !== null && p.t <= 3 && p.d < 0.01 && p.he < 1, `${robot} face ${p.fi} ${p.k ? 'right' : 'left'} from ${p.dist} m, heading ${p.th0}: picks the face, there within 3 s, < 1 cm / 1 deg ${JSON.stringify(p)}`);
  const a = r.approach; ok(a.t !== null && a.pk >= 0.85 * a.peakIdeal && a.t <= 1.25 * a.tIdeal && a.d < 0.01, `${robot} approach from 2 m at full acceleration and late braking (peak >= 85 % of the ideal, time <= 1.25 x the ideal) and stops on the target ${JSON.stringify(a)}`);
  ok(r.release.moving > 0.5 && r.release.req === 'field' && r.release.stopped < 0.05 && Math.hypot(...r.release.stickV) > 1 && r.release.on === 0 && r.release.marker && Math.hypot(...r.release.marker) < 1e-3 && r.release.markerOff, `${robot} release gives the sticks back at once (the floor marker on the target while held, gone after) ${JSON.stringify(r.release)}`);
  ok(r.stick.t !== null && r.stick.d < 0.01 && r.stick.he < 1, `${robot} sticks ignored while aligning ${JSON.stringify(r.stick)}`);
  ok(r.disabled < 1e-3, `${robot} disabled: does not move ${r.disabled}`);
  ok(r.det, `${robot} deterministic`);
  if (r.score) for (const [k, s] of Object.entries(r.score)) ok(s.t !== null && s.st === 'scored' && s.br === s.want && s.lvl === +k[1], `${robot} ${k}: aligned and scored on ${s.want} ${JSON.stringify(s)}`);
  if (r.defThenL4) ok(r.defThenL4.a0.t !== null && r.defThenL4.st === 'scored' && r.defThenL4.lvl === 4 && r.defThenL4.br === r.defThenL4.want, `${robot} no level, then L4 while holding: scores ${JSON.stringify(r.defThenL4)}`);
  if (r.flush) ok(r.flush.t !== null && Math.abs(r.flush.gap - 0.01) < 0.01 && r.flush.lat < 0.01, `MK5n flush on the branch ${JSON.stringify(r.flush)}`);
}
const k = R['2910r'].keys, rb = R['2910r'].rebind;
ok(k.q === 1 && k.qOff === 0 && k.e === 2 && k.def.join() === 'KeyQ,KeyE,LB,RB' && k.lb === 1 && k.rb === 2, 'Q / E and LB / RB align left / right ' + JSON.stringify(k));
ok(rb.code === 'KeyG' && rb.g === 1 && rb.q === 0 && rb.labels.length === 2 && rb.pad.length === 2 && !/coming later/.test(rb.pad.join()), 'rebinding Auto-align left to G ' + JSON.stringify(rb));
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
