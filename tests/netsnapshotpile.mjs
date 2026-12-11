// Draw the real host's dense pile through the snapshot client. Use the host's future robot pose
// for prediction so the measured jumps come from fuel presentation rather than steering errors.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright';

const dist = path.resolve(process.argv[2] || 'dist');
const vendor = path.resolve('tests/vendor');
const errors = [];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = route.request().url();
    for (const lib of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) {
      if (url.endsWith('/' + lib)) return route.fulfill({ path: path.join(vendor, lib), contentType: 'application/javascript' });
    }
    return /^(file|data|blob):/.test(url) ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    window.__noDraw = true;
    localStorage.setItem('drivetrainer5829', JSON.stringify({
      robot: '5829', _v: 3, field: 'rebuilt', askedName: true, quality: 'low', alliance: 'red',
    }));
  });
  await page.goto('file://' + dist + '/index.html');
  await page.waitForFunction(() => FMAP.ready && LD.done && window.__robotLoaded, null, { timeout: 90000 });

  const result = await page.evaluate(() => {
    netBegin('host');
    ONL.code = 'TEST';
    closeMenu();
    paused = true;
    const robot = SPLIT.c[0].player, dt = 1 / 60, frameMs = dt * 1000, lead = 2;
    Object.assign(robot, { x: 6.15, y: 4.07, th: 0, vx: 0, vy: 0, w: 0, tz: 0, pitch: 0, roll: 0 });
    resetMech();
    hopClear();
    rbHpReset();
    CDOWN.t = 0;
    balls = [];
    simSeed = 5829;
    for (let column = 0; column < 11; column++) for (let row = 0; row < 11; row++) {
      balls.push({ x: 7.5 + column * .151, y: 3.32 + row * .151, z: BALL_R,
        vx: 0, vy: 0, vz: 0, q: new THREE.Quaternion(), m: BALL_M, w: 0, st: 'floor', sl: 1 });
    }
    rebuildBallMesh();
    const start = simTime, snapshots = [], truth = [];
    let frame = 0;
    window.__ap = () => ({ lx: 0, ly: frame < 145 ? 1 : 0, rx: frame < 65 ? .07 : 0 });
    for (; frame < 230; frame++) {
      while (simTime < start + frame * dt - 1e-9) __sim.step();
      const { x, y, th, vx, vy, w, tz, pitch, roll } = robot;
      truth.push({ pose: { x, y, th, vx, vy, w, tz, pitch, roll }, fuel: balls.map(o => [o.x, o.y, o.z]) });
      const { B, H, V, base: s } = snapBuild();
      s.k = s.rb[0][31] = frame + 1;
      s.rb[0][32] = 0;
      snapshots.push({ s, B, H, V, at: 5000 + frame * frameMs });
    }

    SPLIT.client = true;
    Object.assign(ONL, { role: 'client', me: 0, rate: 1, rtt: 29, off: snapshots[0].at - snapshots[0].s.st * 1000 });
    window.netPredictStep = () => {}; // fixture already supplies the predicted pose at each tick
    const before = snapshots.map(({ B, H, V }) => NetState.checksum([B, H, V]));
    const runs = {};
    for (const [name, late] of [['steady', 0], ['bursty', 27]]) {
      Object.assign(ONL, { delay: 40, lateMax: late, fuelCrowded: false, inT: new Map(), rbAt: 0, rbN: 0,
        rbSnap: null, fuelCarry: 0, fuelDrop: false });
      balls = [];
      const jumps = [], hostJumps = [], distanceFromHost = [];
      let prev, earlier, maxBumper = 0, maxOverlap = 0, packedFrames = 0, pressFrames = 0;
      for (let i = 3; i < snapshots.length - lead; i++) {
        const now = snapshots[i].at, { pose, fuel } = truth[i + lead];
        Object.assign(robot, pose);
        ONL.ph = truth.slice(Math.max(0, i - 10), i + lead + 1).map(({ pose }, j) => ({
          ...pose, t: snapshots[Math.max(0, i - 10) + j].at - lead * frameMs,
        }));
        ONL.inT.set(i + 1, now - lead * frameMs);
        // Delay two consecutive deliveries, then deliver both alongside the next snapshot.
        const newest = late && i % 9 >= 3 && i % 9 <= 4 ? i - (i % 9 - 2) : i;
        ONL.snaps = snapshots.slice(Math.max(0, i - 8), newest + 1);
        netClientTick(now, dt);
        const current = balls.map(o => [o.x, o.y, o.z]);
        if (pose.x > 6.8 && pose.x < 9.45 && earlier) {
          pressFrames++;
          if (ONL.fuelCrowded) packedFrames++;
          for (let k = 0; k < current.length; k++) {
            const [x, y, z] = current[k], [px, py, pz] = prev[k], [ex, ey, ez] = earlier[k];
            if (Math.max(z, pz, ez) > BALL_R + .08 || Math.hypot(x - pose.x, y - pose.y) > 1.4) continue;
            jumps.push(Math.hypot(x + ex - 2 * px, y + ey - 2 * py));
            const [hx, hy] = fuel[k], [a, b] = truth[i + lead - 1].fuel[k], [c, d] = truth[i + lead - 2].fuel[k];
            hostJumps.push(Math.hypot(hx + c - 2 * a, hy + d - 2 * b));
            distanceFromHost.push(Math.hypot(x - hx, y - hy));
            maxBumper = Math.max(maxBumper, circleVsBot(robot, x, y, BALL_R)?.pen || 0);
            for (let j = k + 1; j < current.length; j++) {
              const [xx, yy, zz] = current[j];
              if (Math.abs(x - xx) < 2 * BALL_R && Math.abs(y - yy) < 2 * BALL_R)
                maxOverlap = Math.max(maxOverlap, 2 * BALL_R - Math.hypot(x - xx, y - yy, z - zz));
            }
          }
        }
        earlier = prev;
        prev = current;
      }
      const p = (values, percentile) => values.sort((a, b) => a - b)[Math.floor((values.length - 1) * percentile)];
      runs[name] = { samples: jumps.length, pressFrames, packedFrames, p95: p(jumps, .95), p99: p(jumps, .99),
        host99: p(hostJumps, .99), error95: p(distanceFromHost, .95), maxBumper, maxOverlap };
    }

    const unchanged = snapshots.every(({ B, H, V }, i) => NetState.checksum([B, H, V]) === before[i]);
    // After a dense run, the next isolated fuel can still use the normal immediate contact prediction.
    const last = snapshots.at(-1), row = last.s.rb[0];
    Object.assign(robot, { x: 7, y: 4, th: 0, vx: 0, vy: 0, w: 0 });
    const sparse = { ...last, s: { ...last.s, n: 1, rb: [Object.assign([...row], { 4: 7, 5: 4, 6: 0, 24: 0, 25: 0, 26: 0, 31: 0 })] },
      B: Int16Array.from([Math.round((7 + robot.hx + BALL_R + .10) * 100), 400, 8]), H: new Uint16Array(1), V: new Int16Array(2) };
    Object.assign(ONL, { snaps: [sparse], ph: [], inT: new Map(), fuelCrowded: true });
    netClientTick(sparse.at, dt);
    const sparseResumed = !ONL.fuelCrowded && !!balls[0].lc;
    const ball = balls[0];
    ball.x = sparse.B[0] / 100 + .12;
    const beforeHandBack = ball.x;
    netDraw(sparse, sparse, 1, 0, 0, sparse.at + frameMs, dt, [sparse], true);
    const handBackStep = Math.abs(ball.x - beforeHandBack);
    return { runs, unchanged, sparseResumed, handBackStep };
  });

  console.log(JSON.stringify(result));
  for (const [name, run] of Object.entries(result.runs)) {
    assert.ok(run.samples > 2500 && run.p99 < .13 && run.p95 < .07, name + ' fuel must move continuously');
    assert.ok(run.maxBumper < .012 && run.maxOverlap < .035, name + ' contact geometry must remain solid');
    assert.ok(run.packedFrames === run.pressFrames && run.error95 < .18, name + ' packed fuel must track server positions');
  }
  assert.ok(result.unchanged && result.sparseResumed);
  assert.ok(result.handBackStep < .035, 'entering a pile must fade an existing predicted offset');
  assert.deepEqual(errors, []);
  console.log('PASS dense snapshot fuel, delayed packets, solid contacts and sparse prediction ERRORS []');
} finally {
  await browser.close();
}
