// Splitscreen on one keyboard (2026-12-22): every key lets go whatever else is held. Player 2 turns with , and . and intakes with
// the right Shift: with Shift down the browser names a released comma "<", so the comma stayed down and the robot span on by itself.
// Keys are read by their place on the keyboard, as in single player. Player 2 also has outtake and retract.
//   node tests/splitkeys.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errs.push(e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
await page.addInitScript(() => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, robot: '5829', _v: 3, field: 'rebuilt', alliance: 'blue', autoMode: 'off', quality: 'low', askedName: true, splitInput: 'kb', p2: { robot: '9995', alliance: 'blue', station: 3 } })); });
await page.goto('file://' + path.resolve(process.argv[2] || 'dist') + '/index.html', { waitUntil: 'load', timeout: 120000 }); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 150000 });
await page.evaluate(() => { startSplit('free'); }); await page.waitForFunction(() => SPLIT && SPLIT.c.length === 2 && !menuOpen, null, { timeout: 60000 }); await page.evaluate(() => { paused = true; CDOWN.t = 0; });
const st = () => page.evaluate(() => { for (let i = 0; i < 2400; i++) __sim.step(); return SPLIT.c.map(c => ({ lx: +c.stick.lx.toFixed(2), ly: +c.stick.ly.toFixed(2), rx: +c.stick.rx.toFixed(2), a: !!c.stick.a, want: !!c.RS.want, shoot: !!c.RS.shoot, eject: !!c.RS.eject, retract: !!c.RS.retract })); });
const idle = s => !s.lx && !s.ly && !s.rx && !s.a && !s.want && !s.shoot && !s.eject && !s.retract, K = page.keyboard;
ok((await st()).every(idle), 'nothing pressed: nothing moves');
// every key alone: the right robot, the right control
for (const [p, code, f] of [[0, 'KeyW', s => s.ly < -.5], [0, 'KeyS', s => s.ly > .5], [0, 'KeyA', s => s.lx < -.5], [0, 'KeyD', s => s.lx > .5], [0, 'KeyQ', s => s.rx < -.5], [0, 'KeyE', s => s.rx > .5], [0, 'ShiftLeft', s => s.want], [0, 'Space', s => s.shoot], [0, 'KeyO', s => s.eject], [0, 'KeyG', s => s.retract], [0, 'KeyX', s => s.a],
  [1, 'ArrowUp', s => s.ly < -.5], [1, 'ArrowDown', s => s.ly > .5], [1, 'ArrowLeft', s => s.lx < -.5], [1, 'ArrowRight', s => s.lx > .5], [1, 'Comma', s => s.rx < -.5], [1, 'Period', s => s.rx > .5], [1, 'ShiftRight', s => s.want], [1, 'Enter', s => s.shoot], [1, 'Semicolon', s => s.eject], [1, 'Quote', s => s.retract], [1, 'Slash', s => s.a]]) {
  await K.down(code); let s = await st(); ok(f(s[p]) && idle(s[1 - p]), 'P' + (p + 1) + ' ' + code + ' alone: ' + JSON.stringify(s)); await K.up(code); s = await st(); ok(s.every(idle), 'P' + (p + 1) + ' ' + code + ' let go: ' + JSON.stringify(s)); }
// let go while the other key is still down, both ways round
for (const [p, key, shift] of [[1, 'Comma', 'ShiftRight'], [1, 'Period', 'ShiftRight'], [1, 'Slash', 'ShiftRight'], [0, 'KeyQ', 'ShiftLeft'], [0, 'KeyW', 'ShiftLeft'], [1, 'Comma', 'ShiftLeft'], [1, 'Semicolon', 'ShiftRight']]) {
  await K.down(key); await K.down(shift); await st(); await K.up(key); await K.up(shift); let s = await st(); ok(s.every(idle), key + ' let go while ' + shift + ' was down keeps going: ' + JSON.stringify(s[p]));
  await K.down(shift); await K.down(key); await st(); await K.up(shift); await K.up(key); s = await st(); ok(s.every(idle), key + ' pressed while ' + shift + ' was down keeps going: ' + JSON.stringify(s[p])); }
// player 1's own keys from Settings work here too, and are the ones named; one that player 2 uses stays player 2's
await page.evaluate(() => { S.keys = Object.assign({}, KEYDEF, { fwd: 'KeyI', intake: 'KeyT', shoot: 'Enter', view: 'Comma' }); keyHints(); });
for (const [code, f] of [['KeyI', s => s.ly < -.5], ['KeyT', s => s.want], ['Space', s => s.shoot]]) { await K.down(code); const s = await st(); ok(f(s[0]) && idle(s[1]), 'P1\'s own key ' + code + ': ' + JSON.stringify(s)); await K.up(code); await st(); }
{ await K.down('KeyW'); let s = await st(); ok(s.every(idle), 'the key P1 gave up still drives: ' + JSON.stringify(s)); await K.up('KeyW'); await K.down('Enter'); s = await st(); ok(idle(s[0]) && s[1].shoot, 'Enter is player 2\'s: ' + JSON.stringify(s)); await K.up('Enter');
  const cam = await page.evaluate(() => camMode); await K.press('Comma'); ok(await page.evaluate(() => camMode) === cam, 'player 2\'s comma changed player 1\'s camera');
  const t = await page.evaluate(() => ({ table: document.querySelector('[data-k1="fwd left back right"]').textContent, shoot: document.querySelector('[data-k1="shoot"]').textContent, help: $('helpP1').textContent, inputs: splitInputs()[0].t })); ok(t.table === 'IASD' && t.shoot === 'Space' && /^IASD drive/.test(t.help) && /IASD/.test(t.inputs), 'the keys named: ' + JSON.stringify(t)); }
await b.close(); console.log('ERRORS', JSON.stringify(errs)); console.log(ck.length || errs.length ? 'FAIL ' + ck.join('; ') : 'PASS splitscreen on one keyboard: 22 keys, each lets go whatever else is held'); process.exit(ck.length || errs.length ? 1 : 0);
