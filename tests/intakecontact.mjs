// Hold full throttle into real field faces with the intake already deployed, then back away.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright';

const dist = path.resolve(process.argv[2] || 'dist');
const robot = process.argv[3] || '5829';
const vendor = new URL('./vendor/', import.meta.url).pathname;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = route.request().url();
    for (const lib of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) {
      if (url.endsWith('/' + lib)) return route.fulfill({ path: path.join(vendor, lib), contentType: 'application/javascript' });
    }
    return /^(file|data|blob):/.test(url) ? route.continue() : route.abort();
  });
  await page.addInitScript(key => {
    window.__noDraw = true;
    localStorage.setItem('drivetrainer5829', JSON.stringify({
      _v: 3, robot: key, field: 'rebuilt', askedName: true, quality: 'low', autoMode: 'off',
    }));
  }, robot);
  await page.goto('file://' + dist + '/index.html');
  await page.waitForFunction(() => window.__robotLoaded && FMAP.ready && FMAP.top && LD.done, null, { timeout: 90000 });
  const result = await page.evaluate(() => {
    closeMenu();
    paused = true;
    CDOWN.t = 0;
    S.fieldCentric = false;
    S.brownout = false;
    const bot = player;
    const step = (seconds, sample) => {
      for (let i = 0; i < seconds * 4000; i++) {
        __sim.step();
        if (sample) sample();
      }
    };
    const cases = [
      ['alliance wall', 2.1, 2.3, Math.PI, 'x', 0, 1],
      ['side wall', 2.2, 1.7, -Math.PI / 2, 'y', 0, 1],
      ['angled side wall', 2.2, 1.7, -Math.PI / 2 + .035, 'y', 0, 1],
      ['hub face', 2.7, 4.04, 0, 'x', 4.02, -1],
    ];
    return cases.map(([name, x, y, th, axis, face, side]) => {
      resetMech();
      hopClear();
      rbHpReset();
      // Keep the hopper physics active so sliding panels participate in the real wall contact too.
      balls = [{ x: 9, y: 3, z: BALL_R, st: 'floor', sl: 1, vx: 0, vy: 0, vz: 0, m: BALL_M, q: new THREE.Quaternion() }];
      Object.assign(bot, { x, y, th, vx: 0, vy: 0, w: 0, tz: 0, pitch: 0, roll: 0 });
      let drive = 0;
      window.__ap = () => {
        RS.want = true;
        RS.shoot = false;
        return { lx: 0, ly: drive, rx: 0 };
      };
      step(.85);
      drive = -1;
      step(1.65);
      let min = Infinity, max = -Infinity, minYaw = Infinity, maxYaw = -Infinity, spin = 0, speed = 0;
      step(1.5, () => {
        min = Math.min(min, bot[axis]);
        max = Math.max(max, bot[axis]);
        minYaw = Math.min(minYaw, bot.th);
        maxYaw = Math.max(maxYaw, bot.th);
        spin = Math.max(spin, Math.abs(bot.w));
        speed = Math.max(speed, Math.hypot(bot.vx, bot.vy));
      });
      const deployed = RS.deploy, slide = RS.slide, reach = bot.app?.x1 ?? 0, contact = bot[axis];
      drive = 1;
      step(.45);
      return { name, deployed, slide, reach, gap: side * (contact - face), drift: max - min,
        yaw: maxYaw - minYaw, spin, speed, backedAway: side * (bot[axis] - contact) };
    });
  });
  console.log(JSON.stringify({ robot, result }), 'ERRORS', JSON.stringify(errors));
  for (const row of result) {
    assert.ok(row.deployed > .95 && row.slide > .95 && row.reach > .55, `${row.name}: intake and sliding hopper are extended`);
    assert.ok(row.gap > .56 && row.gap < .70, `${row.name}: intake stops at the real face`);
    assert.ok(row.drift < .001 && row.yaw < .003 && row.spin < .06 && row.speed < .04, `${row.name}: steady throttle must not rock the chassis`);
    assert.ok(row.backedAway > .15, `${row.name}: contact releases on reverse`);
  }
  await page.evaluate(() => {
    S.p2 = { robot: RP.key === '5829' ? '9995' : '5829', alliance: 'red' };
    startSplit('free');
  });
  await page.waitForFunction(() => SPLIT?.c.length === 2 && SPLIT.c[1].mesh, null, { timeout: 90000 });
  const robotContact = await page.evaluate(() => {
    paused = true;
    closeMenu();
    CDOWN.t = 0;
    const [driver, other] = SPLIT.c;
    driver.S.fieldCentric = false;
    driver.S.splitInput = 'kb';
    for (const [context, x] of [[driver, 7.25], [other, 8.85]]) {
      netInCtx(context, () => {
        Object.assign(player, { x, y: 4.05, th: 0, vx: 0, vy: 0, w: 0, tz: 0, pitch: 0, roll: 0 });
        resetMech();
        hopClear();
      });
    }
    rbHpReset();
    balls = [{ x: 9, y: 3, z: BALL_R, st: 'floor', sl: 1, vx: 0, vy: 0, vz: 0, m: BALL_M, q: new THREE.Quaternion() }];
    const step = seconds => { for (let i = 0; i < seconds * 4000; i++) __sim.step(); };
    keys.clear();
    codes.clear();
    codes.add('ShiftLeft');
    step(.85);
    codes.add('KeyW');
    step(2);
    keys.clear();
    codes.clear();
    const a = driver.player, b = other.player;
    return { travel: a.x - 7.25, gap: b.x - a.x, bumperGap: b.x - a.x - b.hx - a.hx,
      otherMoved: Math.hypot(b.x - 8.85, b.y - 4.05), otherYaw: b.th, speed: Math.hypot(a.vx, a.vy) };
  });
  console.log('ROBOT CONTACT', JSON.stringify(robotContact));
  assert.ok(robotContact.travel > .35 && robotContact.bumperGap > .1, 'the intake reaches the other robot before the chassis does');
  assert.ok(robotContact.otherMoved < .001 && Math.abs(robotContact.otherYaw) < .001, 'intake cannot displace a parked robot');
  assert.ok(robotContact.speed < .07, 'the driving robot stays at the contact');
  assert.deepEqual(errors, []);
  console.log('PASS steady wall/hub contact, free reverse and no intake-driven robot shove ERRORS []');
} finally { await browser.close(); }
