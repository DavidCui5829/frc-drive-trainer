// REEFSCAPE (FRC 2025) game pieces, milestone 2: starting layout (CORAL+ALGAE on the 6 CORAL MARKS, 6 ALGAE in each
// REEF), drops come to rest on the carpet (ALGAE bounces, CORAL lies down), a robot knocks a mark over and pushes
// pieces without them passing through it or the walls, fast pieces do not tunnel into the REEF, and the CORAL STATIONS
// feed at most 3 waiting CORAL each. Also times one piece step (computer ms).
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
page.on('pageerror', e => errs.push('PAGE: ' + e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(() => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: 'mk5n', _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true })); });
await page.goto('file://' + dir + '/index.html?game=reefscape', { waitUntil: 'commit', timeout: 120000 });
await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready && REEF.ready, null, { timeout: 200000 });
await page.keyboard.press('Enter'); await page.evaluate(() => togglePause());   // P is L4 on REEFSCAPE

const R = await page.evaluate(() => {
  const P = REEFP.pieces, out = {}, run = s => { for (let i = 0; i < 4000 * s; i++) __sim.step(); };
  const count = (t, st) => P.filter(p => p.t === t && (!st || p.st === st)).length;
  out.start = { coralStand: count('coral', 'stand'), algaePerch: count('algae', 'perch'), algaeReef: count('algae', 'reef'), pool: { ...REEFP.pool } };
  const park = () => { player.x = 1.0; player.y = 0.9; player.vx = player.vy = player.w = 0; };   // out of the way (blue corner)
  const sdfD = (x, y) => sdfAt(FMAP.sdfD, x, y);
  // 1. drops in open carpet (mid-field, clear of the BARGE)
  park(); REEFP.stations.forEach(s => s.tm = -999);    // stations quiet for the drop tests
  const a = { t: 'algae', st: 'air', x: 6.0, y: 2.0, z: 2.0, vx: 0, vy: 0, vz: 0, roll: 0, rax: 1, ray: 0 };
  const c = { t: 'coral', st: 'air', x: 6.0, y: 6.0, z: 1.0, vx: 0.5, vy: 0, vz: 0, ax: 0.6, ay: 0, az: 0.8, roll: 0 };
  P.push(a, c); let minZa = 9, bounced = false, prev = 0;
  for (let k = 0; k < 600; k++) { run(0.01); minZa = Math.min(minZa, a.z); if (a.vz > 0.5 && prev <= 0) bounced = true; prev = a.vz; }
  out.algaeDrop = { z: +a.z.toFixed(3), st: a.st, minZ: +minZa.toFixed(3), bounced, v: +Math.hypot(a.vx, a.vy, a.vz).toFixed(3) };
  out.coralDrop = { z: +c.z.toFixed(3), st: c.st, az: +c.az.toFixed(3), v: +Math.hypot(c.vx, c.vy).toFixed(3) };
  // 2. a robot drives through the middle blue CORAL MARK at full speed
  const mk = P.find(p => p.t === 'coral' && p.st === 'stand' && Math.abs(p.y - W / 2) < 0.2 && p.x < L / 2);
  const al = P.find(p => p.st === 'perch' && p.on === mk);
  player.x = mk.x + 2.0; player.y = mk.y; player.th = Math.PI; player.vx = player.vy = player.w = 0;   // from mid-field toward the blue wall
  // penetration as the physics sees it, right after each piece step: pieces still perched or above the robot's body are not touching it
  // (a knocked-off ALGAE whose centre is above the body top: the body box reaches only its slice at that height, G8)
  window.__ap = () => ({ lx: 0, ly: 1, rx: 0 }); let minGap = 9, minGapA = 9, minGapC = 9; const top = Math.max(0.3, bodyHeight()), S2 = [];
  for (let k = 0; k < 6000; k++) { const t0 = REEFP.t; __sim.step(); if (REEFP.t === t0) continue;
    for (const p of [mk, al]) { if (p.st === 'perch') continue; pieceSamples(p, S2);
      for (let q = 0; q < S2.length; q += 4) { const zc = S2[q + 2], r0 = S2[q + 3]; if (zc - r0 > top) continue; const h = circleVsBot(player, S2[q], S2[q + 1], zc > top ? Math.sqrt(r0 * r0 - (zc - top) * (zc - top)) : r0); if (h) { minGap = Math.min(minGap, -h.pen); if (p.t === 'algae') minGapA = Math.min(minGapA, -h.pen); else minGapC = Math.min(minGapC, -h.pen); } } } }   // a sphere centred above the body top reaches it with its slice there
  window.__ap = null; player.vx = player.vy = 0; run(2);
  out.mark = { coral: mk.st, algae: al.st, coralZ: +mk.z.toFixed(3), algaeZ: +al.z.toFixed(3), deepestPen: +(-minGap).toFixed(3), coralPen: +(-minGapC).toFixed(3), algaePen: +(-minGapA).toFixed(3), algaeGive: ALGAE_PIN_SQ };
  // 3. fast ALGAE thrown at the blue REEF base and at the blue alliance wall: never ends inside a structure
  park(); const rc = [REEF.fx(REEF.D.reef.blue.centre), REEF.fy(REEF.D.reef.blue.centre)];
  const f1 = { t: 'algae', st: 'floor', x: rc[0] + 2.5, y: rc[1] + 0.3, z: 0.2032, vx: -8, vy: 0, vz: 0, roll: 0, rax: 1, ray: 0 };
  const f2 = { t: 'coral', st: 'floor', x: 1.6, y: W / 2 + 2.0, z: 0.05715, vx: -9, vy: 0, vz: 0, ax: 0, ay: 1, az: 0, roll: 0 };
  P.push(f1, f2); let worst1 = 9, worst2 = 9;
  for (let k = 0; k < 200; k++) { run(0.005); worst1 = Math.min(worst1, sdfD(f1.x, f1.y)); worst2 = Math.min(worst2, sdfD(f2.x, f2.y)); }
  out.fast = { algaeMinSdf: +worst1.toFixed(3), coralMinSdf: +worst2.toFixed(3), algaeEnd: [+f1.x.toFixed(2), +f1.y.toFixed(2)], coralEnd: [+f2.x.toFixed(2), +f2.y.toFixed(2)] };
  // 4. CORAL STATIONS feed for 20 s
  REEFP.stations.forEach(s => s.tm = 3); const pool0 = { ...REEFP.pool }; run(20);
  out.stations = REEFP.stations.map(s => { const near = P.filter(p => p.t === 'coral' && reefAtStation(s, p));
    return { al: s.al, side: s.side, near: near.length, minSdf: +Math.min(9, ...near.map(p => sdfD(p.x, p.y))).toFixed(3), resting: near.filter(p => p.st === 'floor').length }; });
  out.poolUsed = { blue: pool0.blue - REEFP.pool.blue, red: pool0.red - REEFP.pool.red };
  out.onField = { coral: count('coral'), algae: count('algae'), outside: P.filter(p => p.x < 0 || p.x > L || p.y < 0 || p.y > W || p.z < -0.01).length };
  // 5. cost of one piece step with everything on the field
  const t0 = performance.now(); for (let i = 0; i < 2000; i++) reefStep(0.004); out.stepUs = +((performance.now() - t0) / 2000 * 1000).toFixed(1);
  out.pieces = P.length;
  return out;
});
console.log(JSON.stringify(R));
ok(R.start.coralStand === 6 && R.start.algaePerch === 6 && R.start.algaeReef === 12, 'starting layout 6 marks + 12 reef algae ' + JSON.stringify(R.start));
ok(R.start.pool.blue > 0 && R.start.pool.red > 0, 'human player CORAL supply for both alliances');
ok(R.algaeDrop.st === 'floor' && Math.abs(R.algaeDrop.z - 0.2032) < 0.01 && R.algaeDrop.minZ > 0.18 && R.algaeDrop.bounced, 'ALGAE bounces, then rests on the carpet ' + JSON.stringify(R.algaeDrop));
ok(R.coralDrop.st === 'floor' && Math.abs(R.coralDrop.z - 0.05715) < 0.01 && Math.abs(R.coralDrop.az) < 0.01 && R.coralDrop.v < 0.05, 'CORAL lands lying down and stops ' + JSON.stringify(R.coralDrop));
// 3.5 cm: 2910 now drives its own MK4i L3 (5.2 m/s, 2.1 cm per 4 ms piece step) with a 0.48 m body that also meets the
// ALGAE on the mark (the MK5n base it borrowed before was 0.17 m tall and slower)
ok(R.mark.coral !== 'stand' && R.mark.algae !== 'perch' && R.mark.coralPen < 0.035 && R.mark.algaePen <= R.mark.algaeGive + 0.005,   // the ALGAE pinned against the wall gives up to ALGAE_PIN_SQ (G9)
   'robot knocks the mark over without pieces passing into it ' + JSON.stringify(R.mark));
ok(R.fast.algaeMinSdf > 0.2032 - 0.05 && R.fast.coralMinSdf > 0.05715 - 0.04, 'fast pieces do not tunnel into the REEF or the wall ' + JSON.stringify(R.fast));
ok(R.stations.every(s => s.near <= 3 && s.near >= 1 && s.minSdf > -0.01), 'each CORAL STATION feeds, at most 3 waiting, none inside a wall ' + JSON.stringify(R.stations));
ok(R.poolUsed.blue > 0 && R.poolUsed.red > 0, 'stations draw from the alliance supply');
ok(R.onField.outside === 0, 'no piece left the field or sank through the carpet');
for (const f of fails) console.log('FAIL', f);
console.log(fails.length ? 'FAIL' : 'PASS', 'ERRORS', JSON.stringify(errs));
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
