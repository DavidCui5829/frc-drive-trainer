// WebGL context loss (a GPU reset, a driver update, the browser reclaiming memory) on the REBUILT and REEFSCAPE pages.
// isContextLost() turns true at once, but three r128 only stops drawing when the webglcontextlost event arrives a moment
// later; a frame drawn in between made three read a null shader log and throw ("Cannot read properties of null (reading
// 'trim')"), and that throw ended the animation loop for good. This test loses the context and, before the event
// arrives, draws a frame that needs a brand-new shader program. Then: no exception, the animation loop keeps going while
// the context is lost, the field's reflection map is not built on a lost context, and after the context is restored the
// frames draw again and the field materials get a freshly rendered reflection map. No page errors at any point. A control
// case first: with the context fine, a real error in a draw still throws (the guard does not hide real bugs).
//   node tests/glcontextloss.mjs [dist]
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const fails = [], errs = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const q of ['', '?game=reefscape']) {
  const tag = q ? 'REEFSCAPE' : 'REBUILT';
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  page.on('pageerror', e => errs.push(tag + ' PAGE: ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(() => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '5829', _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true })); });
  await page.goto('file://' + dir + '/index.html' + q, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready && LD.done && !!FIELD3D, null, { timeout: 240000 });
  await page.keyboard.press('Enter');
  await page.evaluate(() => { closeMenu(); });   // menu closed: every frame draws the field (with the menu open some frames skip it)
  await wait(1500);   // a few normal frames first (programs compiled, reflection map built)
  const before = await page.evaluate(() => ({ frames: frameN, env: !!FIELD_ENV, renders: renderer.info.render.frame, menu: menuOpen }));
  // 0. control: with the context NOT lost, a real error in a draw still throws out of frame() (the guard only swallows
  // throws while the context is being lost). The throwing probe is added and removed in one synchronous step, so the
  // page's own animation loop never draws it.
  const control = await page.evaluate(() => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial()); mesh.frustumCulled = false; let reached = false;
    mesh.onBeforeRender = () => { reached = true; throw new Error('control: a real draw error'); }; scene.add(mesh);
    let threw = null; try { frame(performance.now()); } catch (e) { threw = String(e && e.message || e); } scene.remove(mesh);
    return { lost: renderer.getContext().isContextLost(), reached, threw }; });
  console.log(tag, 'control', JSON.stringify(control));
  ok(!control.lost && control.reached && control.threw === 'control: a real draw error', tag + ': a real (non-context-loss) error still throws out of frame() ' + JSON.stringify(control));
  // 1. lose the context and draw a frame before three hears about it
  const race = await page.evaluate(() => {
    // keep the extension object: getExtension() returns null while the context is lost (WebGL spec), so restore needs this one
    const ext = window.__loseExt = renderer.getContext().getExtension('WEBGL_lose_context'); if (!ext) return { noExt: true };
    ext.loseContext();
    const lostNow = renderer.getContext().isContextLost();
    // a material no frame has drawn yet: drawing it needs a new shader program, the step that threw
    const mat = new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=vec4(0.0,0.0,0.0,1.0);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(k);}', uniforms: { k: { value: 0.5 } } });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), mat); mesh.frustumCulled = false; mesh.name = '__ctxLossProbe'; scene.add(mesh);
    let threw = null; try { frame(performance.now()); } catch (e) { threw = String(e && e.message || e); }
    // the reflection map is rendered, not uploaded: it must not be built on a lost context either
    const keep = FIELD_ENV; FIELD_ENV = null; let envThrew = null, envWhileLost; try { envWhileLost = fieldEnv(); } catch (e) { envThrew = String(e && e.message || e); } FIELD_ENV = keep;
    return { lostNow, threw, envThrew, envWhileLost: envWhileLost === null ? null : 'built' };
  });
  console.log(tag, 'race', JSON.stringify(race));
  ok(!race.noExt, tag + ': WEBGL_lose_context is available');
  ok(race.lostNow === true, tag + ': isContextLost() is true right after loseContext()');
  ok(race.threw === null, tag + ': a frame drawn before the context-lost event does not throw (' + race.threw + ')');
  ok(race.envThrew === null && race.envWhileLost === null, tag + ': no reflection map is built on a lost context ' + JSON.stringify(race));
  // 2. while lost: the animation loop keeps going
  await wait(800);
  const lost = await page.evaluate(() => ({ frames: frameN, lost: renderer.getContext().isContextLost() }));
  ok(lost.lost && lost.frames > before.frames + 5, tag + ': the animation loop keeps running while the context is lost ' + JSON.stringify({ before: before.frames, now: lost.frames }));
  // 3. restore: frames draw again and the field gets a freshly rendered reflection map
  await page.evaluate(() => { window.__envOld = FIELD_ENV; window.__infoOld = renderer.info; window.__loseExt.restoreContext(); });
  await page.waitForFunction(() => !renderer.getContext().isContextLost(), null, { timeout: 30000 });
  await wait(1500);
  // three r128 replaces renderer.info when the context is restored (its counters start again from 0): count renders on the new one
  const mid = await page.evaluate(() => ({ renders: renderer.info.render.frame, replaced: renderer.info !== window.__infoOld }));
  await wait(1000);
  const after = await page.evaluate(() => {
    const probe = scene.getObjectByName('__ctxLossProbe'); if (probe) scene.remove(probe);
    const envMats = PBR_MATS.filter(m => m.userData.envField);
    return { frames: frameN, renders: renderer.info.render.frame, calls: renderer.info.render.calls, env: !!FIELD_ENV, envNew: FIELD_ENV !== window.__envOld,
      envMats: envMats.length, envOk: envMats.filter(m => m.userData.env === FIELD_ENV && m.envMap === (pbrOn() ? FIELD_ENV : null)).length };
  });
  ok(after.frames > lost.frames + 5, tag + ': frames keep coming after the context is restored');
  ok(after.renders > mid.renders && after.calls > 0, tag + ': the scene is drawn again after the context is restored ' + JSON.stringify({ mid, after: { renders: after.renders, calls: after.calls } }));
  ok(after.env && after.envNew && after.envMats > 0 && after.envOk === after.envMats, tag + ': the field materials use a freshly rendered reflection map ' + JSON.stringify(after));
  console.log(tag, JSON.stringify({ before, race, lost, mid, after }));
  await page.close();
}
for (const f of fails) console.log('FAIL', f);
console.log(fails.length || errs.length ? 'FAIL' : 'PASS', 'ERRORS', JSON.stringify(errs));
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
