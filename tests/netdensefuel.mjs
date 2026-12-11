// Drive through a dense pile in an actual rollback world, with and without late inputs.
// Usage: node tests/netdensefuel.mjs dist
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright';

const dist = path.resolve(process.argv[2] || 'dist');
const vendor = new URL('./vendor/', import.meta.url).pathname;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = route.request().url();
    for (const lib of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) {
      if (url.endsWith('/' + lib)) return route.fulfill({ path: path.join(vendor, lib), contentType: 'application/javascript' });
    }
    return /^(file|data|blob):/.test(url) ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    window.__noDraw = 1;
    localStorage.setItem('drivetrainer5829', JSON.stringify({
      _v: 3, robot: '5829', field: 'rebuilt', askedName: true, quality: 'low', autoMode: 'off', alliance: 'blue', station: 2,
    }));
  });
  await page.goto('file://' + dist + '/index.html');
  await page.waitForFunction(() => window.__robotLoaded && FMAP.ready && LD.done, null, { timeout: 90000 });
  const result = await page.evaluate(async () => {
    netBegin('host');
    ONL.peer = { destroy() {} };
    ONL.code = 'TEST';
    paused = true;
    closeMenu();
    let joiner;
    const until = performance.now() + 30000;
    while (!joiner && performance.now() < until) {
      joiner = netAddCtx({ name: 'J1', robot: '9995', alliance: 'blue', station: 1 }, 1);
      if (!joiner) await new Promise(resolve => setTimeout(resolve, 50));
    }
    if (!joiner) throw Error('Second robot did not load');
    const host = SPLIT.c[0];
    for (const [context, x, y, th] of [[host, 6.15, 4.07, 0], [joiner, 10.4, 6, Math.PI / 2]]) {
      netInCtx(context, () => {
        Object.assign(player, { x, y, th, vx: 0, vy: 0, w: 0 });
        resetMech();
        hopClear();
      });
    }
    rbHpReset();
    CDOWN.t = 0;
    balls = [];
    for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) {
      balls.push({ x: 7.5 + i * .151, y: 3.32 + j * .151, z: BALL_R, vx: 0, vy: 0, vz: 0,
        q: new THREE.Quaternion(), m: BALL_M, w: 0, st: 'floor', sl: 1 });
    }
    rebuildBallMesh();
    const initialRoom = netRoomCreate('pile');
    await netRoomPrepare(initialRoom);
    netRoomStop();
    const initial = simSave(), count = balls.length, frames = 125;
    const guestControl = frame => ({ ly: frame >= 27 && frame < 87 && (frame + 3) % 11 < 5 ? -.4 : 0 });
    const hostControl = frame => ({ ly: frame < 93 ? -1 : 0, rx: frame < 50 ? .07 : 0 });
    const bumperPenetration = (bot, draw) => {
      let max = 0;
      for (const ball of balls) {
        if (ball.st !== 'floor') continue;
        const [x, y, z] = draw ? ball._drawWorld || [NaN, NaN, Infinity] : [ball.x, ball.y, ball.z];
        if (z > BALL_R + .03) continue;
        max = Math.max(max, circleVsBot(bot, x, y, BALL_R)?.pen || 0);
      }
      return max;
    };
    function play(delay, measure) {
      simLoad(initial);
      tick = 79; // sample just before the next 4 ms fuel step, where bumper overlap is largest
      SIM_REM = 0;
      simSeed = 5829;
      const room = netRoomCreate('pile');
      room.initial = {};
      netRoomSession(room);
      const session = room.session;
      session.o.beforeFrame = null;
      session.reset(0, session.present, null, { discardInputs: true });
      room.phase = 'running';
      let physics = 0, drawn = 0, pair = 0, compared = 0;
      const costs = [];
      for (let frame = 0; frame < frames + delay; frame++) {
        if (frame < frames) session.submit(0, frame, hostControl(frame));
        if (frame >= delay) session.submit(1, frame - delay, guestControl(frame - delay));
        const t = performance.now();
        session.advance(Math.min(frames, frame + 1), { budgetMs: Infinity, maxSteps: 1000 });
        costs.push(performance.now() - t);
        if (!measure) continue;
        const bot = host.player;
        // The pile is in the open. Exclude fuel pinned against the far hub after the drive-through.
        if (bot.x >= 7 && bot.x < 9.5) {
          compared++;
          physics = Math.max(physics, bumperPenetration(bot, false));
          for (let i = 0; i < balls.length; i++) {
            const a = balls[i];
            if (Math.abs(a.x - bot.x) > .8 || Math.abs(a.y - bot.y) > .8) continue;
            for (let j = i + 1; j < balls.length; j++) {
              const b = balls[j];
              pair = Math.max(pair, 2 * BALL_R - Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
            }
          }
        }
        if (netRoomBeginDraw(t, .02)) {
          try {
            const pose = room.draw.ctx.get(0).player;
            if (pose.x >= 7 && pose.x < 9.5) drawn = Math.max(drawn, bumperPenetration(pose, true));
          } finally { netRoomEndDraw(); }
        }
      }
      session.advance(frames, { budgetMs: Infinity, maxSteps: 1000 });
      const final = session.states.get(frames);
      const report = {
        hash: NetState.checksum(final), count: final.balls.length,
        x: host.player.x, rewinds: session.stats.rewinds, expired: session.stats.expired,
        physics, drawn, pair, compared, callMedianMs: costs.sort((a, b) => a - b)[(costs.length / 2) | 0],
      };
      netRoomStop();
      return report;
    }
    return { count, reference: play(0, false), late: play(3, true) };
  });
  console.log(JSON.stringify(result), 'ERRORS', JSON.stringify(errors));
  const { count, reference, late } = result;
  assert.equal(count, 121);
  assert.equal(late.count, count, 'fuel count stays constant');
  assert.equal(late.hash, reference.hash, 'late controls replay to the same physical state');
  assert.ok(late.rewinds >= 10 && late.expired === 0, 'fixture exercises real rewinds');
  assert.ok(late.x > 9.5 && late.compared >= 20, 'robot traverses the pile');
  assert.ok(late.physics < .022, 'floor pairs must not drive fuel deep into the moving bumper');
  assert.ok(late.drawn < .023, 'presented floor fuel must stay clear of deep bumper penetration');
  assert.ok(late.pair < .025, 'keep ball-to-ball compression bounded during the drive-through');
  assert.deepEqual(errors, []);
  console.log('PASS dense fuel drive-through with bounded compression and deterministic late-input replay ERRORS []');
} finally { await browser.close(); }
