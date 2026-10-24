// Imported robots in the page: a dist built with ROBOTS_DIR (see run_all.sh) lists them on the robot screen and the
// player / online robot buttons, loads the chosen one with its profile, and finds its moving components.
// Usage: node tests/imported.mjs <dist> [key ...]   (default keys: i9995 i5829)
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname; // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const keys = process.argv.length > 3 ? process.argv.slice(3) : ['i9995', 'i5829'];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
for (const key of keys) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  page.on('pageerror', e => errs.push(key + ' PAGE: ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED/.test(m.text())) errs.push(key + ' console: ' + m.text()); });
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(k => { try { const s = JSON.parse(localStorage.getItem('drivetrainer5829') || '{}'); s.robot = k; s._v = 3; s.field = 'rebuilt'; localStorage.setItem('drivetrainer5829', JSON.stringify(s)); } catch (e) { } }, key);
  await page.goto('file://' + dir + '/index.html');
  await page.waitForFunction(() => window.__robotLoaded === true || window.__cadLoaded === true, { timeout: 60000 }).catch(() => errs.push(key + ' no robot load'));
  const r = await page.evaluate(k => {
    const X = window.ROBOTS_EXTRA || {}, P = X[k], C = playerMesh && playerMesh.userData.comps || {};
    return { extra: Object.keys(X), active: RP.key, sameProfile: !!P && RP === ROBOTS[k] && RP.mass === P.mass && RP.modX === P.modX, kind: RP.kind,
      inRoster: ROSTER.includes(k), info: RINFO[k] && RINFO[k].name, buttons: ['p1Rob', 'p2Rob', 'onRob', 'lbyRobs'].filter(id => document.querySelector('#' + id + ' [data-k="' + k + '"]')),
      comps: Object.keys(C).sort(), mass: player.m, hx: player.hx, modX: player.mods[0].px, builtIns: ['5829', '9995', 'mk5n'].every(b => ROSTER.includes(b)) };
  }, key);
  console.log(key, JSON.stringify(r));
  if (!r.extra.includes(key)) errs.push(key + ' not in ROBOTS_EXTRA');
  if (r.active !== key || !r.sameProfile) errs.push(key + ' profile not active');
  if (!r.inRoster || !r.info) errs.push(key + ' missing from the robot screen');
  if (r.buttons.length !== 4) errs.push(key + ' robot buttons: ' + r.buttons.join(','));
  if (!r.builtIns) errs.push('built-in robots missing from ROSTER');
  const want = r.kind === 'turret' ? ['comp_0', 'comp_1'] : r.kind === 'dumper' ? ['comp_0', 'comp_1', 'comp_2'] : [];
  for (const c of want) if (!r.comps.includes(c)) errs.push(key + ' component ' + c + ' missing');
  // the robot menu screen draws a tile for it
  const tile = await page.evaluate(k => { nav('robots'); syncMenu(); return !!document.querySelector('#rGrid .rtile[data-k="' + k + '"]'); }, key).catch(e => (errs.push(key + ' robot screen: ' + e.message), false));
  if (!tile) errs.push(key + ' no tile on the robot screen');
  await page.close();
}
await browser.close();
console.log('ERRORS', JSON.stringify(errs));
