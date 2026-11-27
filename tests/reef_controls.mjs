// REEFSCAPE M3 controls (?game=reefscape): MoSimulator's keys (P is L4, T pauses), no duplicate keys, a 10 ms tap is not
// lost, rebinding changes only the REEFSCAPE keys (S.keysReef; REBUILT's S.keys untouched), the REEFSCAPE settings rows,
// splitscreen and server rooms refuse politely, and a stubbed controller's A/B/X/Y drive L1-L4 there while on REBUILT
// Y still hides the UI and X still resets the robot.
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const PAD = () => { window.__padBtn = new Array(17).fill(false); const mk = () => ({ id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: window.__padBtn.map(p => ({ pressed: p, value: p ? 1 : 0 })) });
  navigator.getGamepads = () => [mk()]; };
const page = await openPage(browser, '?game=reefscape', { keys: { fwd: 'KeyW', shoot: 'Space' } }, errs);
const R = {};
R.keys = await page.evaluate(() => { const codes0 = Object.keys(KEYDEF_A).map(kbCode).filter(Boolean); return { rL4: kbCode('rL4'), pause: kbCode('pause'), place: kbCode('shoot'), dup: codes0.length - new Set(codes0).size, keysK: KEYS_K }; });
// The test keeps the frame loop paused and steps the sim by hand; a paused frame reads the controls too (and would take a
// latched tap), so the keys are pressed and released inside the page, with no frame in between, then the sim steps.
const tap = (code, key, hold) => page.evaluate(([code, key, hold]) => { const t0 = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true }));
  while (performance.now() - t0 < hold); dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true })); __R.run(0.04); return RS.ss.sp; }, [code, key, hold]);
// P with coral held: L4, not a pause
await page.evaluate(() => { window.__reefIn = null; reefGive('coral'); });
R.keyP = await page.evaluate(() => { const p0 = paused; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p', bubbles: true })); __R.run(0.04);
  dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyP', key: 'p', bubbles: true })); __R.run(0.04); return { sp: RS.ss.sp, pausedSame: paused === p0, pm: pmOpen }; });
R.keyP2 = await tap('KeyP', 'p', 0);   // L4 again: stow
// a 10 ms tap of U (L1) that falls between two 50 Hz polls
R.tapU = await tap('KeyU', 'u', 10);
// rebinding L1 to K swaps Place onto U; REBUILT's saved keys stay byte for byte
const keysBefore = await page.evaluate(() => JSON.stringify(S.keys));
await page.evaluate(() => { openSettings('keyboard'); document.querySelector('.sx-key[data-act="rL1"]').click(); });
await page.keyboard.press('KeyK');
R.rebind = await page.evaluate(k0 => { const r = { rL1: kbCode('rL1'), shoot: kbCode('shoot'), keysSame: JSON.stringify(S.keys) === k0, reef: JSON.stringify(S.keysReef || null), labels: [...document.querySelectorAll('#setBody .sx-lab')].map(e => e.textContent).join('|') }; closeSettings(); S.keysReef = null; saveS(); return r; }, keysBefore);
R.schema = await page.evaluate(() => ({ keys: SCHEMA.filter(f => f.k).map(f => f.k), pad: (() => { openSettings('controller'); const t = document.getElementById('setBody').textContent; closeSettings(); return t; })() }));
// (startSplit is wrapped by the multiplayer UI, which loads the robots' models first: its refusal comes a little later)
R.online = await page.evaluate(async () => { const pend = ONL.pend, msgs = []; const t0 = window.toast; window.toast = m => msgs.push(m);
  let threw = null; try { await startSplit('free'); netHostServer('ZZTEST', '', 'ws://127.0.0.1:9'); netJoinWs('ZZTEST', 'ws://127.0.0.1:9'); } catch (e) { threw = e.message; }
  for (let k = 0; k < 100 && msgs.length < 3; k++) await new Promise(r => setTimeout(r, 100)); window.toast = t0;
  return { msgs, pendSame: ONL.pend === pend, split: !!SPLIT, threw, role: ONL.role || null }; });
// controller: Y (button 3) is L4 with coral held, the UI stays; X (button 2) does not reset the robot
await page.evaluate(PAD);
R.pad = await page.evaluate(() => { window.__reefIn = null; const H = __R; if (RS.ss.hc < 0) reefGive('coral'); H.stow(); let resets = 0; const u0 = window.userResetAll; window.userResetAll = () => resets++;
  window.__padBtn[3] = true; H.run(0.04); window.__padBtn[3] = false; H.run(0.04); const sp = RS.ss.sp, ui = document.body.classList.contains('ui-off');
  window.__padBtn[2] = true; H.run(0.04); window.__padBtn[2] = false; H.run(0.04); window.userResetAll = u0;
  return { sp, uiOff: ui, resets, padOn: pad.on, en: robotsEnabled(), menuOpen, pmOpen, hc: RS.ss.hc, rb: stick.rb, ia: RS.ss.ia }; });
// controller rebinding: click L4 in Settings, press RB (button 5); RB is then L4 (Y still is too: buttons may be shared)
R.padRebind = await page.evaluate(() => { const H = __R; openSettings('controller'); document.querySelector('.sx-pad[data-pact="rL4"]').click(); const waiting = REEF_PCAP;
  window.__padBtn[5] = true; H.run(0.04); window.__padBtn[5] = false; H.run(0.04); const saved = S.padReef && S.padReef.rL4, label = document.querySelector('.sx-pad[data-pact="rL4"]').textContent; closeSettings();
  if (RS.ss.hc < 0) reefGive('coral'); H.stow(); window.__padBtn[5] = true; H.run(0.04); window.__padBtn[5] = false; H.run(0.04); const sp = RS.ss.sp;
  S.padReef = null; saveS(); return { waiting, saved, label, sp, pcap: REEF_PCAP, rows: document.querySelectorAll('.sx-pad').length }; });
R.turn = await page.evaluate(() => ({ rotL: kbCode('rotL'), rotR: kbCode('rotR'), q: Object.keys(REEF_KEYDEF).filter(a => ['KeyQ', 'KeyE'].includes(kbCode(a))) }));
await page.close();
// REBUILT: the same controller buttons do what they always did
const rb = await openPage(browser, '', {}, errs);
await rb.evaluate(PAD);
R.rebuilt = await rb.evaluate(() => { let resets = 0; const u0 = window.userResetAll; window.userResetAll = () => resets++; const run = s => { for (let i = 0; i < 4000 * s; i++)__sim.step(); };
  window.__padBtn[3] = true; run(0.04); window.__padBtn[3] = false; run(0.04); const ui = document.body.classList.contains('ui-off'); toggleUI(false);
  window.__padBtn[2] = true; run(0.04); window.__padBtn[2] = false; run(0.04); window.userResetAll = u0; return { fm: FM, uiOff: ui, resets, keyP: kbCode('pause'), KEYS_K, hasRb: 'rb' in stick }; });
ok(R.keys.rL4 === 'KeyP' && R.keys.pause === 'KeyT' && R.keys.place === 'KeyK' && R.keys.dup === 0 && R.keys.keysK === 'keysReef', 'MoSim keys, no duplicates ' + JSON.stringify(R.keys));
ok(R.keyP.sp === 'l4' && R.keyP.pausedSame && !R.keyP.pm, 'P with coral held is L4, not a pause ' + JSON.stringify(R.keyP));
ok(R.tapU === 'l1', 'a 10 ms tap of U (L1) is not lost: ' + R.tapU);
ok(R.rebind.rL1 === 'KeyK' && R.rebind.shoot === 'KeyU' && R.rebind.keysSame && R.rebind.reef !== 'null', 'rebinding L1 to K swaps Place to U, REBUILT keys unchanged ' + JSON.stringify(R.rebind).slice(0, 300));
ok(!R.schema.keys.some(k => ['robot', 'fuelCount', 'autoMode', 'autoAlign', 'tol'].includes(k)) && ['reefRobot', 'reefRpSet', 'reefStationStart'].every(k => R.schema.keys.includes(k)), 'REEFSCAPE settings rows ' + JSON.stringify(R.schema.keys));
ok(/L4 · net/.test(R.schema.pad) && /Auto-align left/.test(R.schema.pad) && !/Shoot/.test(R.schema.pad), 'REEFSCAPE controller bindings shown');
ok(R.padRebind.waiting === 'rL4' && R.padRebind.saved === 5 && R.padRebind.label === 'RB' && R.padRebind.sp === 'l4' && R.padRebind.pcap === null, 'controller rebinding: L4 to RB, saved and used ' + JSON.stringify(R.padRebind));
ok(R.turn.rotL === 'KeyJ' && R.turn.rotR === 'KeyL' && R.turn.q.join() === 'alignL,alignR', 'J / L turn; Q / E auto-align ' + JSON.stringify(R.turn));
ok(R.online.msgs.length === 3 && R.online.msgs.every(m => /singleplayer/.test(m)) && R.online.pendSame && !R.online.split && !R.online.threw, 'splitscreen and server rooms refuse on REEFSCAPE ' + JSON.stringify(R.online));
ok(R.pad.padOn && R.pad.sp === 'l4' && !R.pad.uiOff && R.pad.resets === 0, 'controller on REEFSCAPE: Y = L4, UI stays, X does not reset ' + JSON.stringify(R.pad));
ok(R.rebuilt.fm === 'rebuilt' && R.rebuilt.uiOff && R.rebuilt.resets === 1 && R.rebuilt.keyP === 'KeyP' && R.rebuilt.KEYS_K === 'keys' && !R.rebuilt.hasRb, 'A10: REBUILT controller: Y hides the UI, X resets; P pauses ' + JSON.stringify(R.rebuilt));
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
