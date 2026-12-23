// 2023 CHARGED UP (src/games/cu23.js), singleplayer: every 2023 robot scores a piece on its row from the grid, takes a piece off
// the floor and off the double substation shelf; the cube shooter lands a cube on a shelf from its distance; three in a
// row make a link; a robot drives onto the charge station, docks and balances it; a practice match runs auto (mobility),
// the pause and teleop, and scores the charge station at the end. The field is FIRST's official CAD (pipeline/fields/cu23.mjs):
// its model with the charge stations' moving parts, its tags, its staged pieces and its collision map (a robot driven into
// the grid stops at the grid's face, the barrier blocks, the charge stations are left to the game's terrain).
//   node tests/cu23.mjs <dist> [keys]
import { chromium } from 'playwright';
import assert from 'node:assert';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const keys = (process.argv[3] || 'cuElev,cuTele,cuDJ,cuShoot,cuKit').split(',');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], out = {};
let field = null;   /* the CAD field checks, with the first robot */
async function open(key) {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  page.on('pageerror', e => errs.push(key + ': ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(k => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: k, _v: 3, field: 'cu23', alliance: 'blue', station: 2 })); }, key);
  await page.goto('file://' + dir + '/index.html', { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && window.CU23 && CU23.on, null, { timeout: 150000 });
  await page.keyboard.press('Enter'); await page.keyboard.press('p');
  return page;
}
try {
  for (const key of keys) {
    const page = await open(key);
    if (key === keys[0]) {
      await page.waitForFunction(() => FMAP.ready && FIELD3D && CU23.state.csMesh, null, { timeout: 150000 });
      field = await page.evaluate(() => {
        window.__noDraw = 1; const P = player, C = CU23.state, at = (x, y) => FMAP.minz[Math.floor((8.235 - y) / 0.02) * 840 + Math.floor((16.67 - x) / 0.02)];
        const f = { cad: CADF, tags: ((window.FIELDDATA_CU23 || {}).tags || []).length, staged: CU23.staged().length, parts: C.csMesh.map(m => !!m.plat && m.ramps.every(Boolean)),
          barrier: at(2.3, 5.5), csOpen: at(CU23.CS.cx, CU23.CS.cy), guardrail: at(8, 8.025), open: at(8, 8.0) };
        C.cs[0].th = 0.2; CU23.syncCS(); const m = C.csMesh[0]; f.tilt = [+m.plat.rotation.z.toFixed(3), +m.ramps[0].rotation.z.toFixed(3), +m.ramps[1].rotation.z.toFixed(3)]; C.cs[0].th = 0; CU23.syncCS();
        let i = 0; P.x = 3.2; P.y = CU23.G.col(4); P.th = 0; P.vx = P.vy = P.w = 0;   /* facing away: stick back drives it into the grid, swerve (field-relative) or tank (reversing) */
        window.__ap = () => ({ lx: 0, ly: 0.8, rx: 0 }); for (; i < 4000 * 2.5; i++) __sim.step(); window.__ap = null;
        f.stopAt = +(P.x - (P.hx || 0.44)).toFixed(3);
        /* along the barrier into the loading zone, leaning on it: it stops the bumpers at its bolts and nothing on it turns the robot */
        placeBot(P, 2.6, 6.0, Math.PI); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); let low = 9, turn = 0; for (i = 0; i < 4000 * 1.2; i++) { P.vx += (-2 - P.vx) * 0.01; P.vy += (-0.4 - P.vy) * 0.01; __sim.step(); if (P.x > 1.9) low = Math.min(low, P.y - P.hy); turn = Math.max(turn, Math.abs(P.th - Math.PI)); } window.__ap = null; f.alongBarrier = [+low.toFixed(3), +turn.toFixed(2), +P.x.toFixed(2)]; return f; });
    }
    out[key] = await page.evaluate(() => {
      window.__noDraw = 1; const P = player, C = CU23.state, G = CU23.G, r = { fm: FM, robot: RP.key, pieces: C.pieces.length, held0: C.R.held && C.R.held.t };
      const run = (sec, f) => { for (let i = 0; i < 4000 * sec; i++) { __sim.step(); if (f && i % 200 === 0) f(); } };
      let ctl = {}; window.__ap = () => { RS.want = !!ctl.want; RS.shoot = !!ctl.shoot; RS.eject = !!ctl.eject; RS.retract = !!ctl.retract; return { lx: ctl.lx || 0, ly: ctl.ly || 0, rx: ctl.rx || 0, a: !!ctl.a }; };
      const cu = RP.cu, al = 'blue';
      const placeAt = (x, y, th) => { P.x = x; P.y = y; P.th = th; P.vx = P.vy = P.w = 0; P.offset = 0; };
      // 1: score the held piece on this robot's row, bumpers 2 cm off the grid
      CU23.reset(); const lv = cu.low ? 0 : cu.type === 'shoot' ? 1 : 2; C.R.level = lv;
      const t = C.R.held.t, col = t === 'cone' ? 0 : 1;
      if (cu.type === 'shoot') { placeAt(G.cube[1].x + 2.0, G.col(col), Math.PI); ctl = { shoot: true }; run(1.2); ctl = {}; run(2.5); }
      else { placeAt(G.face + P.hx + 0.02, G.col(col), Math.PI); ctl = { shoot: true }; run(2.6); r.effAt = CU23.eff().map(v => +v.toFixed(3)); r.target = CU23.target('score').map(v => +v.toFixed(3)); ctl = {}; run(1.0); }
      r.scored = !!C.nodes[al][lv][col]; r.score = GAME.score.blue;
      // 2: floor pickup: a piece in front of the bumper
      CU23.reset(); C.R.held.st = 'free'; C.R.held.x = 9; C.R.held.y = 7.5; C.R.held = null; placeAt(6.0, 6.0, 0);
      const fp_ = C.pieces.find(p => p.st === 'free' && p.t === (cu.cone ? 'cone' : 'cube') && p.x < 8.3); Object.assign(fp_, { x: P.x + P.hx + 0.14, y: P.y, z: fp_.t === 'cone' ? 0.165 : 0.12, vx: 0, vy: 0, vz: 0 });
      ctl = { want: true }; run(2.0); r.floorPick = !!C.R.held; ctl = {}; run(0.5);
      // 3: the double substation shelf (blue's at the red wall), asking for the kind it can carry
      if (!cu.low && cu.type !== 'shoot') { CU23.reset(); C.R.held.st = 'free'; C.R.held.x = 9; C.R.held.y = 7.5; C.R.held = null; CU23.req(cu.cone ? 'cone' : 'cube');
        placeAt(L - 0.356 - P.hx - 0.03, 6.15, 0); run(0.5); ctl = { want: true }; run(2.5); r.shelfPick = !!C.R.held; ctl = {}; run(0.3); }
      // 4: a link: the bottom row's first three nodes
      CU23.reset(); for (let c = 0; c < 3; c++) { const p = C.pieces.find(q => q.st === 'free' && q.x > 6); p.x = G.hyb0 + 0.2; p.y = G.col(c); p.z = 0.3; p.vz = 0; }
      run(1.0); r.links = CU23.state.B ? CU23.state.B.links : null; r.linkScore = GAME.score.blue;
      // 5: the charge station: drive on from the community side, stop on it, hold still (brake) and let it settle
      CU23.reset(); const CS = CU23.CS; placeAt(CS.cx - CS.hd - P.hx - 0.25, CS.cy, 0);
      let maxTz = 0; ctl = { ly: -0.55 }; run(6, () => { maxTz = Math.max(maxTz, P.tz || 0); if (P.x > CS.cx - 0.25) ctl = { a: true }; });
      r.csX = +(P.x - CS.cx).toFixed(3); r.csTz = +(P.tz || 0).toFixed(3); r.maxTz = +maxTz.toFixed(3);
      run(2); r.cs = CU23.dock(); r.csDeg = +(C.cs[0].th * 180 / Math.PI).toFixed(2); r.csX2 = +(P.x - CS.cx).toFixed(3);
      // balance it, as a driver does: creep up the high side, brake when it levels; engaged once it stays level for 2 s
      let lvl = 0; r.eng = 0; for (let k = 0; k < 400 && !r.eng; k++) { const th = C.cs[0].th, d = th * 180 / Math.PI; ctl = Math.abs(d) < 2 ? { a: true } : { ly: (d > 0 ? -1 : 1) * Math.min(0.35, 0.06 + Math.abs(d) * 0.02) }; run(0.05); lvl = CU23.dock() === 2 ? lvl + 0.05 : 0; if (lvl >= 2) r.eng = 2; }
      r.engX = +(P.x - CS.cx).toFixed(3); r.engDeg = +(C.cs[0].th * 180 / Math.PI).toFixed(2);
      // 6: a practice match: auto (drive out of the community: mobility), the pause, teleop, the end
      ctl = {}; window.__ap = () => { RS.want = !!ctl.want; RS.shoot = !!ctl.shoot; RS.eject = false; RS.retract = false; return { lx: ctl.lx || 0, ly: ctl.ly || 0, rx: 0 }; };
      if (match.on) $('b-match').click(); $('b-match').click(); CDOWN.t = 0; run(0.02);
      placeAt(G.face + P.hx + 0.3, 7.0, RP.drive && RP.drive.type === 'tank' ? 0 : Math.PI);   // after the start pose is set; a tank drive's stick is the robot's, so it faces the field
      r.phase0 = match.phase; ctl = { ly: -0.8 }; run(4); ctl = {}; run(11.2); r.mob = C.mob; r.phase1 = match.phase;
      run(3.2); r.phase2 = match.phase; run(136); r.phase3 = match.phase; r.end = cuPhaseLabel(); run(4); r.phase4 = match.phase; r.matchScore = GAME.score.blue; r.res = !!document.getElementById('cuRes');
      window.__ap = null; return r;
    });
    await page.close();
  }
} finally { await browser.close(); }
console.log(JSON.stringify(out));
const fails = [];
{ const f = field || {}, need = (c, m) => { if (!c) fails.push(m + ' ' + JSON.stringify(f)); };
  need(f.cad && f.tags === 16 && f.staged === 8 && f.parts && f.parts.every(Boolean), 'the official CAD field: model with the charge stations\' parts, 8 tags with a sticker on both faces, 8 staged pieces');
  need(f.barrier < 100 && f.guardrail < 100 && f.open === 65535 && f.csOpen === 65535, 'its collision map: barrier and guardrail solid, the charge stations left to the terrain');
  /* tipped 0.2 rad (its +x side up): each ramp turns about its foot so its top stays on the platform's edge, 0.232 m -/+ 0.124 m:
     atan2(e, foot - pd) - atan2(0.232, foot - pd), negative for both (the -x ramp's top end goes down, the +x ramp's goes up) */
  need(f.tilt && f.tilt[0] === 0.2 && Math.abs(f.tilt[1] + 0.295) < 0.01 && Math.abs(f.tilt[2] + 0.210) < 0.01, 'the charge station\'s platform and ramps tilt with it');
  need(f.stopAt > 1.33 && f.stopAt < 1.40, 'a robot stops at the grid\'s face (1.378 m)');
  need(f.alongBarrier && f.alongBarrier[0] > 5.50 && f.alongBarrier[0] < 5.54 && f.alongBarrier[1] < 0.1 && f.alongBarrier[2] < 1.2, 'a robot slides along the barrier without catching on it (5.53 m)'); }
for (const [k, r] of Object.entries(out)) {
  const need = (ok, what) => { if (!ok) fails.push(k + ': ' + what); };
  need(r.fm === 'cu23' && r.robot === k, 'loads in 2023');
  need(r.scored && r.score >= 2, 'scores its held piece');
  need(r.floorPick, 'picks a piece off the floor');
  if (r.shelfPick !== undefined) need(r.shelfPick, 'picks a piece off the substation shelf');
  need(r.links === 5, 'three in a row make a link');
  need(r.cs >= 1 || r.eng === 2, 'docks on the charge station');
  need(r.eng === 2, 'balances (engages) the charge station');
  need(r.phase0 === 'auto' && r.phase1 === 'delay' && r.phase2 === 'teleop' && (r.phase3 === 'post' || r.phase3 === 'over') && r.phase4 === 'over' && r.res, 'match phases and results');
  need(r.mob, 'mobility in auto');
}
console.log(fails.length ? 'FAIL ' + fails.join('; ') : 'PASS 2023 CHARGED UP on its official CAD field: scoring, intake, substation, links, charge station, match', 'ERRORS', JSON.stringify(errs));
process.exit(fails.length || errs.length ? 1 : 0);
