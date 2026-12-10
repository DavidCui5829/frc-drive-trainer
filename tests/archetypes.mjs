// The generic robots (robots/<key>, made by pipeline/build_archetypes.mjs): the short ones drive under the trench, the
// tall dumper is stopped by its bar, and the blocker raises its wall while Retract is held and fuel thrown at the raised
// wall bounces off it.
//   node tests/archetypes.mjs <dist> [keys]
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const keys = (process.argv[3] || 'tall,bigshort,twinturret,kitbot,blocker').split(',');
const SHORT = { tall: false, bigshort: true, twinturret: true, kitbot: true, blocker: true };
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], out = {};
try {
  for (const key of keys) {
    const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
    page.on('pageerror', e => errs.push(key + ': ' + e.message));
    await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
    await page.addInitScript(k => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: k, _v: 3, field: 'rebuilt', alliance: 'blue', autoMode: 'off' })); }, key);
    await page.goto('file://' + dir + '/index.html', { waitUntil: 'commit', timeout: 120000 });
    await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && FMAP.top, null, { timeout: 150000 });
    await page.keyboard.press('Enter'); await page.keyboard.press('p');
    out[key] = await page.evaluate(() => {
      window.__noDraw = 1; const P = player, r = { key: RP.key || null, height: +RP.height.toFixed(3) };
      const run = (sec, f) => { for (let i = 0; i < 4000 * sec; i++) { __sim.step(); if (f && i % 200 === 0) f(); } };
      let barX = null; for (let x = 3.9; x < 5.4 && barX === null; x += 0.005) if (fieldTop(x, 0.66) > 0 && fieldLow(x, 0.66) >= 0.45 && fieldLow(x, 0.66) <= 0.7) barX = x;
      r.barX = +barX.toFixed(3);
      // drive at the trench along its lane (intake stowed, not shooting); a tank drive's stick is the robot's, so it faces the trench
      spawnBalls(); rebuildBallMesh(); P.x = 3.2; P.y = 0.66; P.th = RP.drive && RP.drive.type === 'tank' ? 0 : Math.PI; P.vx = P.vy = P.w = 0; resetMech(); RS.deploy = 0;
      window.__ap = () => { RS.want = false; RS.shoot = false; RS.retract = false; return { lx: 0, ly: -0.7, rx: 0 }; };
      let xmax = 0; run(5, () => { xmax = Math.max(xmax, P.x); }); window.__ap = null; r.trenchXmax = +xmax.toFixed(3);
      if (RP.mechs && RP.mechs.some(m => m.drive === 'block')) {
        // Retract held: the wall goes up; let go: it comes down
        spawnBalls(); rebuildBallMesh(); P.x = 2.0; P.y = 4.0; P.th = 0; P.vx = P.vy = P.w = 0; resetMech();
        let hold = true; window.__ap = () => { RS.want = false; RS.shoot = false; RS.retract = hold; return { lx: 0, ly: 0, rx: 0 }; };
        run(0.3); r.blockAt03 = +RS.block.toFixed(2); run(0.5); r.blockUp = +RS.block.toFixed(2);
        // a fuel thrown at the raised wall from behind the robot (the wall is at the back): it must bounce back
        const c = Math.cos(P.th), s = Math.sin(P.th), lx = -1.2, z = 1.15;
        const o = { x: P.x + lx * c, y: P.y + lx * s, z, vx: 6 * c, vy: 6 * s, vz: 1.2, q: new THREE.Quaternion(), m: BALL_M, w: 0, st: 'air', shot: false, kd: 0.023, lift: 0, sl: 0 };
        balls.push(o); rebuildBallMesh(); let minFwd = 9, back = false;
        run(0.6, () => { const f = (o.x - P.x) * c + (o.y - P.y) * s; minFwd = Math.min(minFwd, -f); if ((o.vx * c + o.vy * s) < -0.5) back = true; });
        r.thrown = { closestBehind: +minFwd.toFixed(3), bouncedBack: back, endFwd: +(((o.x - P.x) * c + (o.y - P.y) * s)).toFixed(3) };
        hold = false; run(0.8); r.blockDown = +RS.block.toFixed(2); window.__ap = null;
      }
      return r;
    });
    await page.close();
  }
} finally { await browser.close(); }
console.log(JSON.stringify(out));
const fails = [];
for (const [k, r] of Object.entries(out)) {
  if (SHORT[k] && !(r.trenchXmax > r.barX + 0.3)) fails.push(k + ' should drive under the trench');
  if (SHORT[k] === false && !(r.trenchXmax < r.barX)) fails.push(k + ' should be stopped by the trench bar');
  if (k === 'blocker' && !(r.blockUp > 0.95 && r.blockAt03 > 0.3 && r.blockAt03 < 0.8 && r.blockDown < 0.05 && r.thrown && r.thrown.bouncedBack && r.thrown.endFwd < -0.2)) fails.push('blocker wall: ' + JSON.stringify(r));
}
console.log(fails.length ? 'FAIL ' + fails.join('; ') : 'PASS generic robots: trench clearance, blocker wall', 'ERRORS', JSON.stringify(errs));
process.exit(fails.length || errs.length ? 1 : 0);
