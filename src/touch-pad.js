/* ---------------- touch controls (2026-12-22) ----------------
   Two thumb sticks and a few buttons for a phone or tablet. Without them someone on a touch screen could start a game but neither drive nor get
   back to the menu. They show in a game while the last input was a finger, or on a device that has nothing but fingers, and go as soon as a key,
   a mouse or a controller is used. The sticks go into pollInput as a controller's do; the buttons hold the driver's own keys (codes, like a bound
   mouse button), so every mode, game and room takes them with no code of its own. A game names its buttons in its `controls` (docs/GAME_MODES.md). */
const touchPad = document.createElement('div');
touchPad.id = 'touchPad'; touchPad.hidden = true;
touchPad.innerHTML = '<div class="tp-zone l" data-stick="drive"><div class="tp-ring"><i></i></div></div><div class="tp-zone r" data-stick="turn"><div class="tp-ring turn"><i></i></div></div><div class="tp-top"></div><div class="tp-btns"></div>';
document.body.appendChild(touchPad);
const TOUCH_R = 56;   /* px from the middle of a stick to full speed (the ring's radius) */
const onlyFingers = () => matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;
const TouchPad = window.TouchPad = { on: false, wanted: onlyFingers(), lx: 0, ly: 0, rx: 0 };
const touchButtons = new Map();   /* name -> its button: rebuilt when the robot, the game or the mode changes */

/* one stick: it sits where the thumb comes down, inside its half of the screen, and goes back to its corner when the thumb lifts */
function touchStick(zone, move) {
  const ring = zone.firstElementChild, knob = ring.firstElementChild; let id = null, x0 = 0, y0 = 0;
  const show = (dx, dy) => { knob.style.transform = `translate(${dx}px,${dy}px)`; };
  const end = () => { id = null; ring.removeAttribute('style'); show(0, 0); zone.classList.remove('held'); move(0, 0); };
  zone.addEventListener('pointerdown', e => { if (id !== null || e.pointerType === 'mouse') return; e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture(id); } catch (x) {}
    const box = zone.getBoundingClientRect(), keep = (v, size) => Math.max(TOUCH_R, Math.min(size - TOUCH_R, v)); x0 = keep(e.clientX - box.left, box.width); y0 = keep(e.clientY - box.top, box.height);
    ring.style.cssText = `left:${x0 - TOUCH_R}px;top:${y0 - TOUCH_R}px;right:auto;bottom:auto`; x0 += box.left; y0 += box.top; zone.classList.add('held'); drag(e); });
  const drag = e => { let dx = e.clientX - x0, dy = zone.dataset.stick === 'turn' ? 0 : e.clientY - y0; const d = Math.hypot(dx, dy), k = d > TOUCH_R ? TOUCH_R / d : 1; dx *= k; dy *= k; show(dx, dy); move(dx / TOUCH_R, dy / TOUCH_R); };
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) drag(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, e => { if (e.pointerId === id) end(); });
  return end; }
const touchStickEnds = [touchStick(touchPad.children[0], (x, y) => { TouchPad.lx = x; TouchPad.ly = y; }), touchStick(touchPad.children[1], x => { TouchPad.rx = x; })];

/* a button that holds one of the driver's keys: pressed while the finger is on it, or (Intake: both thumbs are busy driving) switched on and off */
const touchHold = (code, down) => { if (down === codes.has(code)) return; if (down) { codes.add(code); codeAction(code); } else codes.delete(code); netDigitalEdge(code); };
function touchButton(name, { key, toggle, tap }, into) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.dataset.touch = name; if (toggle) b.setAttribute('aria-pressed', 'false');
  const code = () => kbCode(key), up = () => { b.classList.remove('down'); if (key && !toggle) touchHold(code(), false); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); if (tap) return; try { b.setPointerCapture(e.pointerId); } catch (x) {} touchHold(code(), toggle ? !codes.has(code()) : true); touchLights(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, up);
  if (tap) b.addEventListener('click', () => tap()); b._toggle = toggle && code; into.appendChild(b); touchButtons.set(name, b); }
function touchLights() { for (const b of touchButtons.values()) if (b._toggle) b.setAttribute('aria-pressed', String(codes.has(b._toggle()))); }
function touchKeysUp() { for (const k of ['intake', 'shoot', 'eject', 'retract']) touchHold(kbCode(k), false); touchLights(); }
function touchLetGo() { for (const end of touchStickEnds) end(); touchKeysUp(); }

/* which buttons: a splitscreen game has two drivers and no room for four sticks, a spectator has no robot: they get the way out and the views */
let touchList = '';
function touchLayout() {
  const pair = !!(SPLIT && !SPLIT.online), watch = !!ONL.watch, C = GM && GM.controls, names = { intake: 'Intake', shoot: 'Shoot', eject: 'Outtake', retract: 'Retract', ...(C && C.touch || {}) }, mech = !pair && !watch && (hasMech() || !!C), list = [pair, watch, mech, GM && GM.id, RP.key].join();
  if (list === touchList) return; touchList = list; touchKeysUp(); touchButtons.clear();   /* a button taken away under a finger gets no pointerup */
  const [top, main] = [touchPad.children[2], touchPad.children[3]]; top.replaceChildren(); main.replaceChildren();
  touchButton('Menu', { tap: openPause }, top); if (!pair) touchButton('View', { tap: cycleCam }, top); if (watch) touchButton('Next driver', { tap: netWatchNext }, top);
  for (const zone of [touchPad.children[0], touchPad.children[1]]) zone.hidden = pair || watch;
  if (mech) { touchButton(names.shoot, { key: 'shoot' }, main); touchButton(names.intake, { key: 'intake', toggle: true }, main); touchButton(names.eject, { key: 'eject' }, main); touchButton(names.retract, { key: 'retract' }, main);
    for (const [name, tap] of C && C.touchExtra || []) touchButton(name, { tap }, main); } }
function touchSync() {
  const play = LD.done && !menuOpen && !pmOpen && !helpOpen && !planOpen && !settingsOpen() && !REP.on && $('updDlg').hidden && !document.body.classList.contains('results-on'), on = play && TouchPad.wanted && !pad.on;
  if (on) { touchLayout(); touchLights(); } if (on === TouchPad.on) return; TouchPad.on = on; touchPad.hidden = !on; document.body.classList.toggle('touch-on', on); if (!on) touchLetGo(); }
const touchInput = finger => { if (TouchPad.wanted === finger) return; TouchPad.wanted = finger; touchSync(); };
addEventListener('pointerdown', e => touchInput(e.pointerType !== 'mouse'), true);
addEventListener('keydown', e => { if (e.isTrusted && !(e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) touchInput(false); }, true);
touchPad.addEventListener('contextmenu', e => e.preventDefault());   /* a long press is a held button here */
setInterval(touchSync, 150);
