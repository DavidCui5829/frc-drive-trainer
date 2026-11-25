// A/B fuel or shared physics in the same browser and room. Only the selected functions are replaced.
// Run with a build containing the optimization and the last pre-optimization source commit.
// Fuel-only comparison: node tests/fuelstep-bench.mjs dist 4a94c98
// November 18 shared comparison: node tests/fuelstep-bench.mjs dist baf64fd shared
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright';

const dist = path.resolve(process.argv[2] || 'dist');
const baseline = process.argv[3] || '4a94c98';
const scope = process.argv[4] || 'fuel';
assert.ok(scope === 'fuel' || scope === 'shared', 'benchmark scope must be fuel or shared');
const vendor = new URL('./vendor/', import.meta.url).pathname;
const old = execFileSync('git', ['show', `${baseline}:src/sim_src.html`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
function section(open, close) {
  const start = old.indexOf(open), end = old.indexOf(close, start);
  assert.ok(start >= 0 && end > start, `missing baseline section ${open}`);
  return old.slice(start, end);
}
const reference = {
  circleVsBot: section('function circleVsBot(', 'function collideBots('),
  circleVsApp: section('function circleVsApp(', 'function launchFuel('),
  airVsBots: section('function airVsBots(', 'function extBoxVsBall('),
  fuelPair: section('function fuelPair(', 'const FUEL_PILE_UP='),
  floorWalls: section('function floorWalls(', '// fuel a robot pushed'),
  fuelPileBumpers: section('function fuelPileBumpers(', 'function stepBallsRebuilt(').split('\nconst FUEL_BUMPERS=')[0],
  stepBallsRebuilt: section('function stepBallsRebuilt(', 'function spawnBalls('),
};
if (scope === 'shared') Object.assign(reference, {
  fieldPointDepth: section('function fieldPointDepth(', 'const sdfAt='),
  netField: section('function netField(', '// lowest overhead obstacle'),
  collideBotSDF: section('function collideBotSDF(', '/* ---------- bump terrain:'),
  limitIntakeMotion: section('function limitIntakeMotion(', '/* intake / outpost / shooting control'),
  terrainSolve: section('function terrainSolve(', '/* ---------------- field geometry'),
  stepHopper: section('function stepHopper(dt)', '/* An enclosed pile'),
});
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
    if (/\/api\//.test(url)) return route.fulfill({ contentType: 'application/json', body: '{"rooms":[],"robots":[],"iceServers":[]}' });
    return /^(file|data|blob):/.test(url) ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    window.__noDraw = 1;
    localStorage.setItem('drivetrainer5829', JSON.stringify({
      _v: 3, robot: '5829', field: 'rebuilt', askedName: true, quality: 'low', autoMode: 'off', alliance: 'blue', station: 2,
    }));
  });
  await page.goto('file://' + dist + '/index.html');
  await page.waitForFunction(() => window.__robotLoaded && FMAP.ready && LD.done, null, { timeout: 120000 });
  const result = await page.evaluate(async reference => {
    netBegin('host');
    ONL.peer = { destroy() {} };
    ONL.code = 'BENCH';
    paused = true;
    closeMenu();
    const spots = [[5.2,3,0],[5.2,5,0],[11.3,3,Math.PI],[11.3,5,Math.PI],[8.2,1.6,Math.PI/2],[8.3,6.4,-Math.PI/2]];
    for (let id = 1; id < spots.length; id++) {
      let ctx;
      const until = performance.now() + 30000;
      while (!ctx && performance.now() < until) {
        ctx = netAddCtx({ name: 'D' + id, robot: id % 2 ? '9995' : '5829', alliance: id < 2 || id === 4 ? 'blue' : 'red', station: id % 3 + 1 }, id);
        if (!ctx) await new Promise(resolve => setTimeout(resolve, 50));
      }
      if (!ctx) throw Error('Missing driver ' + id);
    }
    for (const ctx of SPLIT.c) netInCtx(ctx, () => {
      const [x, y, th] = spots[ctx.netId];
      Object.assign(player, { x, y, th, vx: 0, vy: 0, w: 0 });
      resetMech();
      hopClear();
    });
    CDOWN.t = 0;
    spawnBalls();
    rebuildBallMesh();
    const fuel = balls.length, ids = SPLIT.c.map(ctx => ctx.netId);
    await netRoomPrepare(netRoomCreate('prepare'));
    netRoomStop();
    const initial = simSave();
    const active = Object.fromEntries(Object.keys(reference).map(key => [key, window[key]]));
    const older = Object.fromEntries(Object.entries(reference).map(([key, code]) => [key, (0, eval)('(' + code + '\n)')]));
    const control = (id, frame) => {
      const sign = id % 2 ? -1 : 1, phase = Math.floor(frame / 60 + id) % 4;
      return { lx: [0, .6 * sign, -.7 * sign, .2][phase] + .15 * Math.sin(frame * .37 + id),
        ly: [-1, -.5, .2, -.8][phase], rx: [0, .5 * sign, -.4, .7 * sign][phase] + .1 * Math.cos(frame * .23 + id),
        w: +(phase !== 3), s: +(phase === 3) };
    };
    function trial(label, frames, delay) {
      Object.assign(window, label === 'before' ? older : active);
      simLoad(initial);
      tick = 79;
      SIM_REM = 0;
      simSeed = 4242;
      const room = netRoomCreate('bench');
      room.initial = {};
      netRoomSession(room);
      const session = room.session;
      session.o.beforeFrame = null;
      session.reset(0, session.present, null, { discardInputs: true });
      const due = new Map();
      let seed = 13;
      const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
      for (const id of ids) for (let f = 0; f < frames; f++) {
        const at = id === 0 || !delay ? f : Math.min(frames, f + 1 + Math.floor(random() * 7));
        if (!due.has(at)) due.set(at, []);
        due.get(at).push([id, f]);
      }
      const times = [];
      for (let f = 0; f < frames + 80 && (f <= frames || session.head < frames || session.work || session.dirty != null); f++) {
        for (const [id, inputFrame] of due.get(f) || []) session.submit(id, inputFrame, control(id, inputFrame));
        const start = performance.now();
        session.advance(Math.min(frames, f + 1), { budgetMs: Infinity, maxSteps: 1000 });
        times.push(performance.now() - start);
      }
      // An older stepHopper (shared scope) also left its net points in the robot state (RS.netPts, read nowhere else; a local
      // since 2026-11-25): hash a copy without them, so both versions' states compare.
      const end = NetState.unpack(NetState.pack(session.states.get(frames)));
      for (const [key, root] of Object.entries(end.r)) if (key.startsWith('RS:')) delete root.netPts;
      const hash = NetState.checksum(end), { rewinds, expired, advanced, replayed } = session.stats;
      netRoomStop();
      const perFrame = times.reduce((sum, t) => sum + t, 0) / (advanced + replayed);
      times.sort((a, b) => a - b);
      return { label, hash, rewinds, expired, replayed, perFrame, p95: times[Math.floor(times.length * .95)] };
    }
    trial('before', 90, false);
    trial('after', 90, false);
    const rows = ['before', 'after', 'after', 'before'].map(label => trial(label, 160, true));
    Object.assign(window, active);
    return { drivers: ids.length, fuel, rows };
  }, reference);
  console.log(JSON.stringify(result), 'ERRORS', JSON.stringify(errors));
  assert.equal(result.drivers, 6);
  assert.ok(result.fuel >= 456);
  assert.equal(new Set(result.rows.map(row => row.hash)).size, 1, 'the optimization must preserve the same physical state');
  assert.ok(result.rows.every(row => row.rewinds > 50 && row.expired === 0));
  assert.deepEqual(errors, []);
  console.log('PASS alternating ' + scope + ' physics A/B, same full-room states and late inputs ERRORS []');
} finally { await browser.close(); }
