// REEFSCAPE (FRC 2025) field, milestone 1: ?game=reefscape loads FIRST's official field (model, collision maps, AprilTags),
// the robot starts on its ROBOT STARTING LINE, and full-speed drives into the REEF and an alliance wall stop at the
// structure. The same page without ?game stays REBUILT with its original collision grid. Also times the physics step on
// both fields (ms of computer time per simulated second; not a frame rate).
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const robot = process.argv[3] || 'mk5n';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const errs = [], fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  page.on('pageerror', e => errs.push('PAGE: ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(r => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: r, _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true })); }, robot);
  await page.goto('file://' + dir + '/index.html' + q, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready, null, { timeout: 200000 });
  await page.keyboard.press('Enter'); await page.evaluate(() => togglePause());   // P is L4 on REEFSCAPE
  return page;
}
// physics cost: 2 simulated seconds of driving in a circle, best of 3
const stepCost = page => page.evaluate(() => { window.__ap = () => ({ lx: 0.4, ly: -0.6, rx: 0.3 }); const best = [];
  for (let k = 0; k < 3; k++) { const t0 = performance.now(); for (let i = 0; i < 8000; i++) __sim.step(); best.push((performance.now() - t0) / 2); }
  window.__ap = null; return +Math.min(...best).toFixed(2); });

// 1. REBUILT unchanged
const rb = await open('');
const R0 = await rb.evaluate(() => ({ fm: FM, nx: FMAP.NX, ny: FMAP.NY, gx: FGX, gy: FGY, L: FIELD.L, W: FIELD.W }));
ok(R0.fm === 'rebuilt' && R0.nx === 840 && R0.ny === 420 && R0.gx === 16.67 && R0.gy === 8.235 && R0.L === 16.54 && R0.W === 8.07, 'REBUILT grid/field unchanged ' + JSON.stringify(R0));
R0.stepMs = await stepCost(rb);
await rb.close();

// 2. REEFSCAPE
const pg = await open('?game=reefscape');
await pg.waitForFunction(() => !!FIELD3D, null, { timeout: 120000 }).catch(() => {});
const R = await pg.evaluate(() => {
  const P = player, D = REEF.D, out = {};
  out.fm = FM; out.L = FIELD.L; out.W = FIELD.W; out.nx = FMAP.NX; out.ny = FMAP.NY; out.grid = REEF.grid; out.model = !!FIELD3D;
  out.tags = [...new Set(REEF.tags.map(t => t.id))].length; out.balls = balls.length;
  out.start = { x: +P.x.toFixed(3), y: +P.y.toFixed(3), th: +P.th.toFixed(3), line: +REEF.lineX('blue').toFixed(3), sdf: +sdfAt(FMAP.sdfP, P.x, P.y).toFixed(3), ext: +extX(P.th, P).toFixed(3) };
  const run = s => { for (let i = 0; i < 4000 * s; i++) __sim.step(); };
  const drive = (x, y, th, lx, ly, s) => { window.__ap = () => ({ lx, ly, rx: 0 }); P.x = x; P.y = y; P.th = th; P.vx = P.vy = P.w = 0; run(s); window.__ap = null;
    return { end: [+P.x.toFixed(3), +P.y.toFixed(3)], sdf: +sdfAt(FMAP.sdfP, P.x, P.y).toFixed(3) }; };
  // blue REEF centre in field coordinates
  const rc = D.reef && D.reef.blue && D.reef.blue.centre ? [REEF.fx(D.reef.blue.centre), REEF.fy(D.reef.blue.centre)] : null; out.reefC = rc && rc.map(v => +v.toFixed(3));
  if (rc) { out.reefHit = drive(rc[0] + 3.0, rc[1], Math.PI, 0, 0.9, 4); out.reefHit.dist = +Math.hypot(P.x - rc[0], P.y - rc[1]).toFixed(3); }
  // blue alliance wall, between the REEF and a CORAL STATION
  out.wallHit = drive(3.0, FIELD.W / 2 + 2.0, Math.PI, 0, 0.9, 4);
  // across the centre line at mid-field (the BARGE): reported, not judged
  out.barge = drive(FIELD.L / 2 - 2.5, FIELD.W / 2, 0, 0, -0.9, 4);
  return out;
});
R.stepMs = await stepCost(pg);
await pg.close();

console.log(JSON.stringify({ rebuilt: R0, reefscape: R }));
ok(R.fm === 'reefscape', 'page is REEFSCAPE');
ok(R.L > 17.3 && R.L < 17.7 && R.W > 7.9 && R.W < 8.2, 'field size ~17.5 x 8.05 m');
ok(R.nx === R.grid.nx && R.ny === R.grid.ny, 'collision grid sized from field_reef.json');
ok(R.model, 'field model loaded');
ok(R.tags === 22, '22 AprilTags (got ' + R.tags + ')');
ok(R.balls === 0, 'no REBUILT fuel on the REEFSCAPE field');
ok(Math.abs(R.start.x - R.start.line) <= R.start.ext + 0.0254 && R.start.th > 3 && R.start.sdf > 0.3, 'starts with its bumpers on the blue starting line (LEAVE needs a move), facing the reef, clear of obstacles ' + JSON.stringify(R.start));
ok(R.reefC && R.reefHit && R.reefHit.dist > 0.9 && R.reefHit.dist < 1.6 && R.reefHit.sdf > 0.3, 'REEF stops the robot after it drives up to it (started 3 m away) ' + JSON.stringify(R.reefHit));
ok(R.wallHit.end[0] > 0.3 && R.wallHit.end[0] < 1.0 && R.wallHit.sdf > 0.3, 'alliance wall stops the robot after it drives up to it (started at x = 3 m) ' + JSON.stringify(R.wallHit));
ok(R.stepMs <= R0.stepMs * 1.10 + 0.5, `REEFSCAPE physics step within 10% of REBUILT (${R.stepMs} vs ${R0.stepMs} ms per simulated s)`);
for (const f of fails) console.log('FAIL', f);
console.log(fails.length ? 'FAIL' : 'PASS', 'ERRORS', JSON.stringify(errs));
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
