// Keyboards with other letters (2026-12-22). The driving keys went by their place on the keyboard and the shortcuts by the letter typed: with a Hebrew, Greek or
// Cyrillic layout H, P, J, L and the menus' W A S D did nothing, on a French keyboard 1 2 3 needed Shift, and the help named keys that are printed otherwise there.
//   node tests/keyboards.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 1000, height: 640 } }); page.on('pageerror', e => errs.push(e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
await page.addInitScript(() => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, robot: '5829', _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, autoMode: 'off', quality: 'low', askedName: true }));
  /* a French keyboard, as Chrome reports it */
  const FR = { KeyQ: 'a', KeyW: 'z', KeyA: 'q', KeyZ: 'w', KeyM: ',', Semicolon: 'm', Comma: ';', Period: ':', Slash: '!', Quote: 'ù', Backslash: '*', Digit1: '&', Digit2: 'é', Digit3: '"' }, map = new Map('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c => ['Key' + c, c.toLowerCase()])); for (const k in FR) map.set(k, FR[k]);
  window.__caps = map; Object.defineProperty(navigator, 'keyboard', { value: { getLayoutMap: async () => window.__caps } }); });
await page.goto('file://' + path.resolve(process.argv[2] || 'dist') + '/index.html', { waitUntil: 'load', timeout: 120000 }); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 150000 });
const key = (code, k, up = true) => page.evaluate(([code, k, up]) => { const ev = t => document.body.dispatchEvent(new KeyboardEvent(t, { code, key: k, bubbles: true, cancelable: true })); ev('keydown'); if (up) ev('keyup'); }, [code, k, up]), get = f => page.evaluate(f);
// the names, on the French keyboard
{ const t = await get(() => ({ hint: $('hintMin').textContent, list: $('helpKeys').textContent, p1: document.querySelector('[data-k1="fwd left back right"]').textContent, p2: document.querySelector('[data-k2="rotL rotR"]').textContent, help2: $('helpP2').textContent, odd: ['Digit1', 'Numpad4', 'ShiftLeft', 'KeyZ', 'Mouse0', 'F5'].map(keyName).join() }));
  ok(/^ZQSD drive · A\/E turn/.test(t.hint) && /^Z Q S D/.test(t.list) && /1 2 3/.test(t.list), 'the French names: ' + t.hint + ' | ' + t.list.slice(0, 40)); ok(t.p1 === 'ZQSD' && t.p2 === ';:' && /m outtake|M outtake/.test(t.help2), 'splitscreen: ' + JSON.stringify([t.p1, t.p2, t.help2])); ok(t.odd === '1,Num 4,L-Shift,W,Left click,F5', 'other names: ' + t.odd); console.log('names', t.hint); }
// the menus: W A S D and J L by place, whatever they type
await get(() => { nav('single'); window.__moves = []; const m = mMove; mMove = (x, y) => { window.__moves.push(x + ',' + y); return m(x, y); }; });
for (const [c, k] of [['KeyW', "'"], ['KeyA', 'ש'], ['KeyS', 'ד'], ['KeyD', 'ג']]) await key(c, k); ok(await get(() => __moves.join(' ')) === '0,-1 -1,0 0,1 1,0', 'W A S D in the menus on a Hebrew layout: ' + await get(() => __moves.join(' ')));
await get(() => { __moves.length = 0; }); await key('KeyW', 'z'); ok(await get(() => __moves.join(' ')) === '0,-1', 'the key marked Z on a French keyboard: ' + await get(() => __moves.join(' ')));
await key('KeyJ', 'ח', false); const hold = await get(() => rotHold); await get(() => document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ', key: 'ח', bubbles: true }))); ok(hold === 1 && await get(() => rotHold) === 0, 'J turns the robot on the start map with a Hebrew layout: ' + hold);
await key('KeyH', 'י'); ok(await get(() => helpOpen), 'H opens the help card in the menus with a Hebrew layout'); await key('KeyH', 'י'); ok(!await get(() => helpOpen), 'H closes it');
// on the field
await get(() => { startFromMenu('free'); CDOWN.t = 0; paused = false; }); await key('KeyH', 'р'); ok(await get(() => helpOpen), 'H with a Cyrillic layout'); await key('KeyH', 'р'); ok(!await get(() => helpOpen), 'H closes it on the field');
await key('Digit3', '"'); ok(await get(() => S.station) === 3, '3 on a French keyboard without Shift'); await key('Digit1', '!'); ok(await get(() => S.station) === 1, '1 while the intake (Shift) is held');
await get(() => openPause()); await key('KeyP', 'פ'); ok(!await get(() => pmOpen), 'P closes the pause menu with a Hebrew layout');
await key('KeyW', 'z', false); ok(await get(() => { for (let i = 0; i < 800; i++) __sim.step(); return codes.has('KeyW') && stick.ly < -.5; }), 'the key marked Z drives forward');
// another layout picked while the page was in the background; and a browser that does not tell has the US names
await get(() => { __caps = new Map(); dispatchEvent(new Event('blur')); dispatchEvent(new Event('focus')); }); await page.waitForTimeout(100); ok(/^WASD drive/.test(await get(() => $('hintMin').textContent)), 'the names after the layout changed: ' + await get(() => $('hintMin').textContent.slice(0, 20)));
await b.close(); for (const e of [...errs, ...ck]) console.log('FAIL', e); console.log('ERRORS', JSON.stringify(errs)); if (errs.length || ck.length) process.exit(1); console.log('PASS keyboards with other letters: names as printed, shortcuts by their place');
