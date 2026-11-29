// REEFSCAPE auto-align (autoalign.js, AA1+): holding Auto-align left / right (LB / RB, Q / E) drives the robot to the left /
// right branch of the nearest face of its own REEF. Checked for 2910, 9128 and the MK5n drive base:
// - from start poses 2-3 m out from every face (various headings) it picks that face, reaches the target within 3 s and
//   holds it within 1 cm / 1 deg, with no contact (the sim's own hit record) and overshooting under 1 cm (the smallest
//   bumper-to-face-plane gap is reported too);
// - holding there (after 0.3 s) the command is under 3 cm/s and does not flip back and forth;
// - the approach from 2 m is close to the fastest the drive physics allows (its own acceleration and braking, measured
//   here with the sticks, not with autoalign.js's numbers);
// - AA10: LB / RB go to the branch on the driver's left / right as seen from the own alliance wall (red mirrored), on a near
//   face, a near and a far side face and the far face (where that is the other branch from a viewer standing at the face),
//   the robot scoring over its front and over its rear alike (2910, 9128, MK5n blue; 2910 red);
// - placing L2 / L3 / L4 from the aligned pose scores on the expected branch (2910 and 9128 rear, 9128 L4 front), and each
//   pose's kinematic standoff scores at +/- 2 cm too; no level and then L4 while holding scores;
// - releasing gives the sticks back at once; the sticks are ignored while held; disabled, a menu or Settings open: no
//   drive; a rollback (a snapshot taken mid-hold, loaded and run again) and a run repeated from a save end bit for bit the
//   same; the red alliance too; Q / E and LB / RB on 2910 and 9128, a 10 ms tap of Q is ignored, rebinding moves it;
// - Settings / pause stop it through the input only (pollInput zeroes stick.rb): a driver's stick.rb set directly (a remote
//   driver) still aligns with them open (AA8);
// - the braking calibration is pure (the same table during a battery sag, live state bit for bit untouched: AA6), runs after
//   a reset when the page is idle, not in the step, and not at all for a tank drive (AA7).
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const R = {};
// in-page: hide the loose pieces (they would be in the way of the approaches), helpers to run an align
const SETUP = () => { const H = window.__R;
  for (const p of REEFP.pieces) if (p.st !== 'held') { p.st = 'scoredHidden'; p.x = -5; p.y = -5; delete p.sc; }
  reefPiecesDirty(); REEFP.stations.forEach(s => s.tm = -1e9);
  window.__ap = () => ({ lx: 0, ly: 0, rx: 0 });
  H.al = S.alliance === 'red' ? 'red' : 'blue';
  H.T = fi => REEF.vol.trough.find(t => t.al === H.al && t.face === fi);
  // start pose: out from face fi of the own REEF, dist m from the face, lat m along it, heading thDeg (field)
  H.at = (fi, dist, lat, thDeg) => { const T = H.T(fi); placeBot(player, T.cx + T.nx * dist - T.ny * lat, T.cy + T.ny * dist + T.nx * lat, thDeg * Math.PI / 180); H.still(); };
  // the bumper's gap to face fi (the robot box's extent along the face normal) and the centre's distance out from the face
  H.gap = T => { const cn = (player.x - T.cx) * T.nx + (player.y - T.cy) * T.ny, a = player.th - Math.atan2(T.ny, T.nx); return { cn, g: cn - (player.hx * Math.abs(Math.cos(a)) + player.hy * Math.abs(Math.sin(a))) }; };
  // hold an align button (bit) up to maxT s or until it has held the target for keep s; peak speed, first time there, the
  // smallest bumper gap to the target face, the overshoot past the target (toward the face), and the command while held
  H.align = (bit, maxT = 4, keep = 0.3) => { H.hold = bit; let t = 0, tOk = null, pk = 0, held = 0, face = null, minGap = 9, over = -9, flips = 0, last = 0, cmax = 0, hit = false; const vm = dtOf(player).vmax, c0 = player.contact;
    while (t < maxT) { H.tick(); t += 0.02; const v = Math.hypot(player.vx, player.vy); if (v > pk) pk = v; const a = RS.aa; if (face === null) face = a.face;
      const T = H.T(a.face), q = H.gap(T), tn = (a.tx - T.cx) * T.nx + (a.ty - T.cy) * T.ny; if (q.g < minGap) minGap = q.g; if (!a.wait && tn - q.cn > over) over = tn - q.cn;
      if (player.contact !== c0) hit = true; if (tOk !== null && held >= 0.3) { const c = a.vx * T.nx + a.vy * T.ny; if (Math.abs(c) > cmax) cmax = Math.abs(c); if (Math.abs(c) > 1e-3) { const sg = Math.sign(c); if (last && sg !== last) flips++; last = sg; } }
      if (a.ok) { if (tOk === null) tOk = t; held += 0.02; if (held >= keep) break; } else held = 0; }
    const a = reefAlignView(); return { face, t: tOk === null ? null : +tOk.toFixed(2), d: +a.d.toFixed(4), he: +a.heDeg.toFixed(3), ok: a.ok, pk: +pk.toFixed(2), vmax: +vm.toFixed(2), hit, minGap: +minGap.toFixed(4), over: +over.toFixed(4), cmax: +cmax.toFixed(4), flips, x: player.x, y: player.y, th: player.th }; };
  H.letGo = () => { H.hold = 0; H.tick(); };
  // the branch letter a driver standing in front of face fi has on the left / right (independent of autoalign.js)
  H.lr = (fi, lvl) => { const T = H.T(fi), lx = T.ny, ly = -T.nx; const bs = REEF.vol.br.filter(b => b.al === H.al && b.face === fi && b.lvl === lvl).map(b => ({ l: b.letter, k: b.seat[0] * lx + b.seat[1] * ly })).sort((a, b) => b.k - a.k); return [bs[0].l, bs[1].l]; };
  // AA10: the branch letters on the driver's left / right as seen from the own alliance wall: the drivers' left along y is
  // toward their station 1 (FRC numbering, REEF.ds), so the branch further that way is the left one
  H.dl = (fi, lvl) => { const ds = REEF.ds[H.al], ly = Math.sign(ds[0] - ds[2]); const bs = REEF.vol.br.filter(b => b.al === H.al && b.face === fi && b.lvl === lvl).map(b => ({ l: b.letter, k: b.seat[1] * ly })).sort((a, b) => b.k - a.k); return [bs[0].l, bs[1].l]; };
  H.hide = p => { Object.assign(p, { st: 'scoredHidden', x: -5, y: -5, z: 0, vx: 0, vy: 0, vz: 0 }); delete p.sc; reefPiecesDirty(); };
};
const KEYS = () => { const H = window.__R; window.__reefIn = null; const o = {}; if (RS.ss) H.stow(); H.at(0, 2.2, 0, 0);
  codes.add('KeyQ'); H.run(0.1); o.q = RS.aa.on; codes.delete('KeyQ'); H.tick(); o.qOff = RS.aa.on; codes.add('KeyE'); H.run(0.1); o.e = RS.aa.on; codes.delete('KeyE'); H.tick();
  o.def = [kbCode('alignL'), kbCode('alignR'), reefPadName('alignL'), reefPadName('alignR')];
  // a 10 ms tap of Q between two polls: not latched (held only), so the robot does not move
  H.at(0, 2.2, 0, 0); const x0 = player.x; { const t0 = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q', bubbles: true })); while (performance.now() - t0 < 10); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ', key: 'q', bubbles: true })); }
  H.run(0.2); o.tapMoved = +Math.abs(player.x - x0).toFixed(5); o.tapOn = RS.aa.on;
  window.__padBtn = new Array(17).fill(false); const mk = () => ({ id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: window.__padBtn.map(p => ({ pressed: p, value: p ? 1 : 0 })) }); navigator.getGamepads = () => [mk()];
  window.__padBtn[4] = true; H.run(0.1); o.lb = RS.aa.on; window.__padBtn[4] = false; H.run(0.04); window.__padBtn[5] = true; H.run(0.1); o.rb = RS.aa.on; window.__padBtn[5] = false; H.run(0.04);
  navigator.getGamepads = () => []; window.__reefIn = () => { const b = H.tap | H.hold; H.tap = 0; return b; }; return o; };
const runRobot = async (robot, alliance = 'blue') => {
  const page = await openPage(browser, '?game=reefscape', { reefRobot: robot, alliance }, errs);
  await page.evaluate(SETUP);
  const r = await page.evaluate(({ robot, alliance }) => { const H = window.__R, B = H.B, out = {}, mech = !!RP.ss;
    // the calibration (once per robot, at load): its numbers and its cost, measured again here with the cache cleared
    // (stop1: the stopping distance from 1 m/s, or from the top speed on a robot slower than that)
    const clr = () => { for (const x of Object.keys(REEF_AA_CAL)) delete REEF_AA_CAL[x]; };
    { clr(); const t0 = performance.now(), C = reefAlignCal(); out.cal = { ms: +(performance.now() - t0).toFixed(1), steps: C.steps, vtop: +C.vtop.toFixed(3), tau: +C.tau.toFixed(4), acc0: +C.acc0.toFixed(2), dec: +C.dec.toFixed(2), stop1: +C.tab[Math.min(20, C.tab.length - 1)].toFixed(3), T: +reefAlignT(C).toFixed(4) }; }
    // the calibration is pure (AA6): run during a battery sag it gives the same table as on a full battery, and it leaves the
    // live state bit for bit as it was (robot, battery, pieces and their RNG seed, robot state, settings, the tick)
    { const snap = () => JSON.stringify({ p: player, b: battery, r: REEFP, rs: RS, s: S, t: tick, st: stick });
      const b0 = Object.assign({}, battery); battery.V = 9.3; battery.Isum = 120; clr(); const s0 = snap(), C1 = reefAlignCal(), s1 = snap();
      Object.assign(battery, b0); clr(); const C2 = reefAlignCal(), same = (a, b) => a.tab.length === b.tab.length && a.tab.every((v, i) => v === b.tab[i]) && ['vcap', 'vtop', 'tau', 'acc0', 'dec', 'r', 'steps'].every(k => a[k] === b[k]);
      out.calPure = { state: s0 === s1, sag: same(C1, C2), V: battery.V === b0.V }; }
    // 1. start poses near every face, both buttons, various headings (red: fewer)
    out.poses = []; const hs = [0, 90, 180, -135, 45, -60];
    for (let fi = 0; fi < 6; fi += alliance === 'red' ? 2 : 1) for (const [k, bit] of [[0, B.ALIGNL], [1, B.ALIGNR]]) { const dist = 2 + 0.5 * ((fi + k) % 3), lat = k ? 0.4 : -0.4, th = hs[(fi * 2 + k) % 6];
      if (mech) H.stow(); H.at(fi, dist, lat, th); const a = H.align(bit, 4, 0.5); H.letGo(); out.poses.push({ fi, k, dist, th0: th, ...a, x: undefined, y: undefined, th: undefined }); }
    // 1b. AA10: which branch LB / RB pick, on a near face (0), a near side face (1), a far side face (2) and the far face (3):
    // the target's place along the face against the branches there, from a robot facing the face with its front and with its
    // rear (a mechanism robot: a level it scores both ways selected, so the pose is F and B; the drive base: its nearer end)
    { const lv = mech ? [4, 3, 2].find(l => RP.ss.sp['l' + l + 'B'] && RP.ss.sp['l' + l + 'F']) || null : null; out.side = [];
      for (const fi of [0, 1, 2, 3]) for (const end of ['F', 'B']) for (const [k, bit] of [[0, B.ALIGNL], [1, B.ALIGNR]]) {
        const T = H.T(fi), fa = Math.atan2(-T.ny, -T.nx), lvl = lv || (mech ? 4 : 2); if (mech) H.stow(); H.at(fi, 2.2, 0, (fa * 180 / Math.PI) + (end === 'F' ? 15 : 160));
        let ci = -1; if (lv) { ci = reefGive('coral'); H.press(B['L' + lv]); }
        H.hold = bit; H.run(0.1); const a = RS.aa, tl = (a.tx - T.cx) * -T.ny + (a.ty - T.cy) * T.nx;
        const brs = REEF.vol.br.filter(q => q.al === H.al && q.face === fi && q.lvl === lvl).map(q => ({ l: q.letter, e: Math.abs((q.seat[0] - T.cx) * -T.ny + (q.seat[1] - T.cy) * T.nx - tl) })).sort((p, q) => p.e - q.e);
        out.side.push({ fi, end, k, pose: mech ? RS.ss.pose : null, rear: Math.abs(wrapPi(a.th - fa)) > Math.PI / 2, got: brs[0].l, e: +brs[0].e.toFixed(4), want: H.dl(fi, lvl)[k], viewer: H.lr(fi, lvl)[k], on: a.on, face: a.face });
        H.letGo(); if (ci >= 0) { H.hide(REEFP.pieces[ci]); if (RS.ss.hc === ci) RS.ss.hc = -1; } }
      out.sideLv = lv; }
    if (alliance === 'red') return out;
    // 2. the approach from 2 m straight out (heading already right), no level: time and peak speed, against the fastest the
    // drive physics allows, from its own acceleration and braking measured here with the sticks (full stick from rest for
    // 1.5 s, then let go)
    { if (mech) H.stow(); placeBot(player, 1.5, 1.2, 0); H.still(); const vm = dtOf(player).vmax; let t = 0, v01 = 0; window.__ap = () => ({ lx: 0, ly: -1, rx: 0 });
      while (t < 1.5) { H.tick(); t += 0.02; if (Math.abs(t - 0.1) < 1e-9) v01 = Math.hypot(player.vx, player.vy); }
      window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); const v0 = Math.hypot(player.vx, player.vy), p0 = [player.x, player.y]; while (Math.hypot(player.vx, player.vy) > 0.01) H.tick();
      const sd = Math.hypot(player.x - p0[0], player.y - p0[1]), ac = v01 / 0.1, dc = v0 * v0 / (2 * sd);
      const T = H.T(0); H.at(0, 2.0 + player.hx, 0, 0); H.hold = B.ALIGNL; H.tick(); H.hold = 0; H.tick(); placeBot(player, player.x, player.y, RS.aa.th); H.still();
      const x0 = player.x, y0 = player.y, a = H.align(B.ALIGNL, 4, 0.02); a.dist = +Math.hypot(a.x - x0, a.y - y0).toFixed(3); H.letGo();
      const dd = a.dist, vt = Math.sqrt(2 * dd * ac * dc / (ac + dc));
      Object.assign(a, { accMeas: +ac.toFixed(2), decMeas: +dc.toFixed(2), peakIdeal: +Math.min(vm, vt).toFixed(2), tIdeal: +(vt <= vm ? Math.sqrt(2 * dd * (1 / ac + 1 / dc)) : vm / (2 * ac) + vm / (2 * dc) + dd / vm).toFixed(2) }); out.approach = a; }
    // 3. release mid-way: the sticks drive from the next tick; the floor marker sits on the target while held, gone after
    { if (mech) H.stow(); H.at(1, 2.5, 0, 0); H.hold = B.ALIGNR; H.run(0.5); const moving = Math.hypot(player.vx, player.vy); reefAlignDraw(); const mk = REEF_AA_MESH && REEF_AA_MESH.visible ? [+(REEF_AA_MESH.position.x + L / 2 - RS.aa.tx).toFixed(4), +(W / 2 - REEF_AA_MESH.position.z - RS.aa.ty).toFixed(4)] : null; H.hold = 0; window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.tick();
      const req = Object.assign({}, player.req); reefAlignDraw(); const mkOff = !REEF_AA_MESH.visible; H.run(0.6); const stopped = Math.hypot(player.vx, player.vy);
      window.__ap = () => ({ lx: 0, ly: -1, rx: 0 }); H.run(0.4); const v = [player.vx, player.vy]; window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.5);
      out.release = { moving: +moving.toFixed(2), req: req.type, stopped: +stopped.toFixed(3), marker: mk, markerOff: mkOff, stickV: v.map(x => +x.toFixed(2)), on: RS.aa.on }; }
    // 4. the sticks are ignored while held (full stick sideways + turning the whole way): still gets there
    { if (mech) H.stow(); H.at(2, 2.2, 0.3, 30); window.__ap = () => ({ lx: 1, ly: 0.5, rx: 1 }); const a = H.align(B.ALIGNL, 4); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.letGo(); out.stick = a; }
    // 5. disabled (countdown), Settings open, the pause menu open: holding it does not drive the robot
    { if (mech) H.stow(); H.at(3, 2.2, 0, 0); CDOWN.t = 1; const x0 = player.x, y0 = player.y; H.hold = B.ALIGNL; H.run(0.6); H.hold = 0; CDOWN.t = 0; out.disabled = +Math.hypot(player.x - x0, player.y - y0).toFixed(4); H.tick(); }
    { H.at(3, 2.2, 0, 0); H.hold = B.ALIGNL; openSettings('keyboard'); const x0 = player.x; H.run(0.6); out.settings = { moved: +Math.abs(player.x - x0).toFixed(4), on: RS.aa.on }; closeSettings(); H.run(0.3); out.settings.after = RS.aa.on; H.hold = 0; H.tick(); }
    // Settings drops only the align bits: a held level key stays held (no fresh press, so no toggle back to stow, when it closes)
    { H.hold = B.L4 | B.ALIGNL; openSettings('keyboard'); H.tick(); out.setMask = { l4: !!(stick.rb & B.L4), align: !!(stick.rb & B.ALIGNL) }; closeSettings(); H.hold = 0; H.tick(); }
    // the calibration key covers the drive settings it reads (a steering-gain change gives a fresh table, not a stale one)
    { const k0 = reefAlignKey(), kp = S.steerKP; S.steerKP = (kp ?? 1) + 1; const k1 = reefAlignKey(); S.steerKP = kp; out.keySteer = k0 !== k1 && reefAlignKey() === k0; }
    { H.at(3, 2.2, 0, 0); H.hold = B.ALIGNL; openPause(); const x0 = player.x; H.run(0.6); out.pause = { moved: +Math.abs(player.x - x0).toFixed(4), on: RS.aa.on }; closePause(); if (!paused) togglePause(); H.hold = 0; H.tick(); }
    // 5b. that comes from this screen's input only (AA8): the aligner runs for every driver (split screen, a host's remote
    // drivers, whose stick.rb comes from the network), so with Settings or the pause menu open here a driver's held align
    // button still drives that driver's robot
    { H.at(3, 2.2, 0, 0); const r1 = s => { s(); stick.rb = B.ALIGNL; reefAlign(0.02); const o = { on: RS.aa.on, req: player.req.type }; stick.rb = 0; reefAlign(0.02); return o; };
      out.remote = { settings: r1(() => openSettings('keyboard')) }; closeSettings(); out.remote.pause = r1(() => openPause()); closePause(); if (!paused) togglePause(); H.tick(); }
    // 6. deterministic: a save, the same align run twice from it; and a rollback: a snapshot taken mid-hold, loaded, run on
    { if (mech) H.stow(); H.at(4, 2.7, -0.2, 120); H.tick(); const s0 = simSave(); const run = () => { simLoad(s0); const a = H.align(B.ALIGNR, 3, 3); H.letGo(); return [player.x, player.y, player.th, a.t]; };
      const a = run(), b = run(); out.det = a.every((v, i) => v === b[i]);
      simLoad(s0); H.hold = B.ALIGNR; H.run(0.4); const mid = simSave(); H.run(1.5); const p1 = [player.x, player.y, player.th, RS.aa.vx, RS.aa.w]; simLoad(mid); H.run(1.5); const p2 = [player.x, player.y, player.th, RS.aa.vx, RS.aa.w]; H.letGo();
      out.rollback = p1.every((v, i) => v === p2[i]); }
    // 7. scoring from the aligned pose: select the level with a coral held, hold align, place (2910 / 9128 rear L2-L4; 9128 L4 front)
    if (mech) { out.score = {}; const cases = [[2, 0, false], [3, 1, false], [4, 2, false], [2, 3, false], [3, 4, false], [4, 5, false]]; if (robot === '9128r') cases.push([4, 1, true], [4, 3, true]);
      let n = 0;
      for (const [lvl, fi, front] of cases) { const k = n++ % 2, bit = k ? B.ALIGNR : B.ALIGNL, T = H.T(fi), fa = Math.atan2(-T.ny, -T.nx) * 180 / Math.PI;
        H.stow(); H.at(fi, 2.2, k ? 0.5 : -0.5, fa + (front ? 15 : 180 - 20)); reefGive('coral'); H.press(B['L' + lvl]);
        const pose = RS.ss.pose, a = H.align(bit, 5, 0.1), ci = RS.ss.hc, p = REEFP.pieces[ci];
        H.hold = bit; H.place(); let t = 0; while (p.st !== 'scored' && t < 1.5) { H.tick(); t += 0.02; } H.letGo();
        const want = H.dl(fi, lvl)[k];
        out.score[(front ? 'F' : 'B') + lvl + '@' + fi] = { pose, gap: +RS.aa.gap.toFixed(4), t: a.t, d: a.d, he: a.he, hit: a.hit, minGap: a.minGap, over: a.over, st: p.st, br: p.sc && p.sc.br, lvl: p.sc && p.sc.lvl, want, tPlace: +t.toFixed(2) };
        H.hide(p); }
      // 7b. no level selected (both robots: the rear L4 standoff), then L4 while still holding: it scores without letting go
      { H.stow(); H.at(0, 2.4, 0.2, 10); reefGive('coral'); const a0 = H.align(B.ALIGNL, 4); H.hold = B.ALIGNL; H.press(B.L4 | B.ALIGNL); const a1 = H.align(B.ALIGNL, 5, 0.1); const ci = RS.ss.hc, p = REEFP.pieces[ci];
        H.hold = B.ALIGNL; H.place(); let t = 0; while (p.st !== 'scored' && t < 1.5) { H.tick(); t += 0.02; } H.letGo();
        out.defThenL4 = { a0: { t: a0.t, d: a0.d }, a1: { t: a1.t, d: a1.d, he: a1.he }, pose: RS.ss.pose, st: p.st, br: p.sc && p.sc.br, lvl: p.sc && p.sc.lvl, want: H.dl(0, 4)[0] }; H.hide(p); }
      // 7c. the kinematic standoff of every L2-L4 pose (both sides) scores at -2, 0 and +2 cm (robot placed, centred on the branch)
      out.window = {}; const letters = 'ABCDEFGHIJKL'; let li = 0;
      for (const nm of ['l2B', 'l3B', 'l4B', 'l2F', 'l3F', 'l4F']) { if (!RP.ss.sp[nm]) continue; const lvl = +nm[1], g = reefAlignGap(RP.ss, nm, lvl), res = [];
        // (the level is raised away from the REEF first, as the aligner waits out for it: the arm swinging next to the REEF
        // would hit it), then the robot is put at the standoff, centred on the branch
        // 9128 scores by physics (SP2) from 0.3 to 3 cm off the face (rear L3 to 4 cm): further out the pipe tip lands on its tube's rim
        // (5.3-5.5 cm off the coral axis, bore radius 5.11 cm), so its standoff (2 cm) is tested from -1.7 to +1 cm
        for (const dg of RP.key === '9128r' ? [-0.017, 0, 0.01] : [-0.02, 0, 0.02]) { const gg = Math.max(0.003, g + dg), letter = letters[li++ % 12], back = nm[2] === 'B';
          H.stow(); const fl = H.flush(H.al, letter, back), c = Math.cos(fl.th), s = Math.sin(fl.th), kk = back ? 1 : -1, m = gg - 0.01;
          placeBot(player, fl.x + kk * c * 0.6, fl.y + kk * s * 0.6, fl.th); H.still(); reefGive('coral'); H.press(B['L' + lvl]); H.waitU(4);
          placeBot(player, fl.x + kk * c * m, fl.y + kk * s * m, fl.th); H.still(); H.run(0.1); const p = REEFP.pieces[RS.ss.hc]; H.place(); let t = 0; while (p.st !== 'scored' && t < 1.5) { H.tick(); t += 0.02; }
          res.push(p.st === 'scored' && p.sc.lvl === lvl ? +gg.toFixed(3) : 'miss@' + gg.toFixed(3) + ':' + p.st + ':' + RS.ss.pose + ':' + RS.ss.u.toFixed(2) + ':' + (p.sc ? p.sc.k + p.sc.lvl : '')); H.hide(p); }
        out.window[nm] = { gap: +g.toFixed(4), res }; } }
    else { // MK5n: the bumper flush (1 cm) with its centre on the branch
      H.at(0, 2.3, 0, 200); const a = H.align(B.ALIGNR, 4); const T = H.T(0), off = (player.x - T.cx) * T.nx + (player.y - T.cy) * T.ny - player.hx;
      const brs = REEF.vol.br.filter(b => b.al === H.al && b.face === 0 && b.lvl === 2), want = brs.find(b => b.letter === H.dl(0, 2)[1]), lat = Math.abs((player.x - want.seat[0]) * -T.ny + (player.y - want.seat[1]) * T.nx);
      out.flush = { t: a.t, gap: +off.toFixed(4), lat: +lat.toFixed(4), hit: a.hit, minGap: a.minGap, over: a.over }; H.letGo(); }
    return out; }, { robot, alliance });
  // the calibration runs outside the 50 Hz step (AA7): a reset only asks for it, it is there once the page is idle; a tank
  // drive (no auto-align) never runs it
  r.lazy = await page.evaluate(async () => { const wait = ms => new Promise(f => setTimeout(f, ms)), clr = () => { for (const x of Object.keys(REEF_AA_CAL)) delete REEF_AA_CAL[x]; };
    await wait(1200); clr(); reefSSReset(); const o = { atReset: Object.keys(REEF_AA_CAL).length }; await wait(1500); o.later = !!REEF_AA_CAL[reefAlignKey()];
    const d0 = window.dtOf; window.dtOf = b => Object.assign(Object.create(d0(b)), { tank: true });
    try { clr(); o.tankCal = reefAlignCal(); reefSSReset(); await wait(1500); o.tankCached = Object.keys(REEF_AA_CAL).length; stick.rb = window.__R.B.ALIGNL; reefAlign(0.02); o.tankOn = RS.aa.on; stick.rb = 0; }
    finally { window.dtOf = d0; } return o; });
  // 8. the keys: Q / E, LB / RB, a tap ignored (2910 and 9128); rebinding (2910)
  if (alliance === 'blue' && robot !== 'mk5n') {
    r.keys = await page.evaluate(KEYS);
    if (robot === '2910r') {
      await page.evaluate(() => { openSettings('keyboard'); document.querySelector('.sx-key[data-act="alignL"]').click(); });
      await page.keyboard.press('KeyG');
      r.rebind = await page.evaluate(() => { const H = window.__R; window.__reefIn = null; const o = { code: kbCode('alignL'), labels: [...document.querySelectorAll('#setBody .sx-lab')].map(e => e.textContent).filter(t => /Auto-align/.test(t)) }; closeSettings();
        H.at(0, 2.2, 0, 0); codes.add('KeyG'); H.run(0.1); o.g = RS.aa.on; codes.delete('KeyG'); H.tick(); codes.add('KeyQ'); H.run(0.1); o.q = RS.aa.on; codes.delete('KeyQ'); H.tick();
        openSettings('controller'); o.pad = [...document.querySelectorAll('#setBody .sx-lab')].map(e => e.textContent).filter(t => /Auto-align|Stow/.test(t)); closeSettings();
        S.keysReef = null; saveS(); return o; });
    }
  }
  await page.close(); return r;
};
for (const robot of ['2910r', '9128r', 'mk5n']) R[robot] = await runRobot(robot);
R['2910r red'] = await runRobot('2910r', 'red');
for (const [robot, r] of Object.entries(R)) {
  ok(r.cal && r.cal.vtop > 3 && r.cal.tau > 0 && r.cal.tau < 0.1 && r.cal.dec > 2, `${robot} calibration ${JSON.stringify(r.cal)}`);
  for (const p of r.poses) ok(p.face === p.fi && p.t !== null && p.t <= 3 && p.d < 0.01 && p.he < 1 && !p.hit && p.over < 0.01 && p.cmax < 0.03 && p.flips <= 1, `${robot} face ${p.fi} ${p.k ? 'right' : 'left'} from ${p.dist} m, heading ${p.th0}: picks the face, there within 3 s, < 1 cm / 1 deg, no contact, overshoot < 1 cm, holds with a ~0 command that does not flip ${JSON.stringify(p)}`);
  if (r.side) { const sd = r.side, mech = !robot.startsWith('mk5n');
    for (const q of sd) ok(q.face === q.fi && q.on === q.k + 1 && q.got === q.want && q.e < 0.01, `${robot} AA10 face ${q.fi} ${q.k ? 'RB' : 'LB'} (${q.end === 'F' ? 'front' : 'rear'} toward the REEF${q.pose ? ', ' + q.pose : ''}): the branch on the driver's ${q.k ? 'right' : 'left'} from the ${robot.endsWith('red') ? 'red' : 'blue'} wall ${JSON.stringify(q)}`);
    for (const fi of [0, 1, 2, 3]) for (const k of [0, 1]) { const f = sd.find(q => q.fi === fi && q.k === k && q.end === 'F'), b = sd.find(q => q.fi === fi && q.k === k && q.end === 'B');
      ok(f.got === b.got && (mech && !r.sideLv ? true : !f.rear && b.rear), `${robot} AA10 face ${fi} ${k ? 'RB' : 'LB'}: front- and rear-scoring pick the same branch ${JSON.stringify([f, b])}`); }
    // the test means something: on the far half the driver's left is the other branch from a viewer's standing at the face
    ok(sd.every(q => (q.fi >= 2) === (q.want !== q.viewer)), `${robot} AA10: far faces mirrored, near faces not ${JSON.stringify(sd.map(q => [q.fi, q.want, q.viewer]))}`); }
  if (robot.endsWith('red')) continue;
  const a = r.approach; ok(a.t !== null && a.pk >= 0.85 * a.peakIdeal && a.t <= 1.25 * a.tIdeal && a.d < 0.01 && !a.hit && a.over < 0.01, `${robot} approach from 2 m close to the fastest the drive allows (peak >= 85 % of the ideal, time <= 1.25 x), no contact, stops on the target ${JSON.stringify(a)}`);
  ok(r.release.moving > 0.5 && r.release.req === 'field' && r.release.stopped < 0.05 && Math.hypot(...r.release.stickV) > 1 && r.release.on === 0 && r.release.marker && Math.hypot(...r.release.marker) < 1e-3 && r.release.markerOff, `${robot} release gives the sticks back at once (the floor marker on the target while held, gone after) ${JSON.stringify(r.release)}`);
  ok(r.stick.t !== null && r.stick.d < 0.01 && r.stick.he < 1, `${robot} sticks ignored while aligning ${JSON.stringify(r.stick)}`);
  ok(r.disabled < 1e-3, `${robot} disabled: does not move ${r.disabled}`);
  ok(r.setMask.l4 && !r.setMask.align, `${robot} Settings open keeps a held level key and drops only auto-align ${JSON.stringify(r.setMask)}`);
  ok(r.keySteer, `${robot} calibration key changes with the steering gains`);
  ok(r.settings.moved < 1e-3 && r.settings.on === 0 && r.settings.after > 0 && r.pause.moved < 1e-3 && r.pause.on === 0, `${robot} Settings / pause menu open: no drive, resumes after ${JSON.stringify([r.settings, r.pause])}`);
  ok(r.calPure.state && r.calPure.sag && r.calPure.V, `${robot} calibration: the same table during a battery sag, live state untouched ${JSON.stringify(r.calPure)}`);
  ok(r.lazy.atReset === 0 && r.lazy.later && r.lazy.tankCal === null && r.lazy.tankCached === 0 && r.lazy.tankOn === 0, `${robot} calibration after a reset, outside the step; none for a tank drive ${JSON.stringify(r.lazy)}`);
  if (r.remote) ok(r.remote.settings.on === 1 && r.remote.settings.req === 'auto' && r.remote.pause.on === 1 && r.remote.pause.req === 'auto', `${robot} a driver's held align (stick.rb) still aligns with Settings / pause open on this screen ${JSON.stringify(r.remote)}`);
  ok(r.det && r.rollback, `${robot} deterministic (save / load) and rollback mid-hold ${JSON.stringify([r.det, r.rollback])}`);
  if (r.score) for (const [k, s] of Object.entries(r.score)) ok(s.t !== null && s.st === 'scored' && s.br === s.want && s.lvl === +k[1] && !s.hit, `${robot} ${k}: aligned (no contact) and scored on ${s.want} ${JSON.stringify(s)}`);
  if (r.defThenL4) ok(r.defThenL4.a0.t !== null && r.defThenL4.st === 'scored' && r.defThenL4.lvl === 4 && r.defThenL4.br === r.defThenL4.want, `${robot} no level, then L4 while holding: scores ${JSON.stringify(r.defThenL4)}`);
  if (r.window) for (const [nm, w] of Object.entries(r.window)) ok(w.res.every(x => typeof x === 'number'), `${robot} ${nm}: the kinematic standoff ${w.gap} scores at ${robot === '9128r' ? '-1.7 / 0 / +1' : '-2 / 0 / +2'} cm ${JSON.stringify(w.res)}`);
  if (r.flush) ok(r.flush.t !== null && Math.abs(r.flush.gap - 0.01) < 0.01 && r.flush.lat < 0.01 && !r.flush.hit, `MK5n flush on the branch ${JSON.stringify(r.flush)}`);
  if (r.keys) ok(r.keys.q === 1 && r.keys.qOff === 0 && r.keys.e === 2 && r.keys.def.join() === 'KeyQ,KeyE,LB,RB' && r.keys.lb === 1 && r.keys.rb === 2 && r.keys.tapMoved < 1e-4 && r.keys.tapOn === 0, `${robot} Q / E and LB / RB align left / right; a 10 ms tap does not ${JSON.stringify(r.keys)}`);
}
const rb = R['2910r'].rebind;
ok(rb.code === 'KeyG' && rb.g === 1 && rb.q === 0 && rb.labels.length === 2 && rb.pad.filter(t => /Auto-align/.test(t)).length === 2 && !/coming later/.test(rb.pad.join()) && rb.pad.some(t => /Stow.*same button as Climb/.test(t)), 'rebinding Auto-align left to G; controller rows, shared buttons flagged ' + JSON.stringify(rb));
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
