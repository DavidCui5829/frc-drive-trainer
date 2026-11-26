// Shared by the REEFSCAPE M3 browser tests: open a built page (vendored three.js, nothing from the network), close the
// menu, pause the frame loop and install in-page helpers (window.__R) that step the sim, press superstructure buttons and
// place the robot against a REEF face.
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
export const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
export const DIST = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
export async function launch() { return chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); }
export async function openPage(browser, q, settings = {}, errs = []) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  page.on('pageerror', e => errs.push('PAGE: ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(s => { localStorage.setItem('drivetrainer5829', JSON.stringify(Object.assign({ robot: 'mk5n', _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true }, s))); }, settings);
  await page.goto(pathToFileURL(path.join(DIST, 'index.html')).href + q, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && (FM === 'practice' || FMAP.ready) && (FM !== 'reefscape' || REEF.ready), null, { timeout: 200000 });   // a practice field has no CAD collision map
  await page.keyboard.press('Enter');
  await page.evaluate(() => { if (menuOpen) closeMenu(); if (!paused) togglePause(); CDOWN.t = 0; });
  await page.evaluate(HELPERS);
  return page;
}
// in-page helpers (run in the page; uses the sim's globals)
const HELPERS = () => {
  const R = window.__R = {};
  R.tap = 0; R.hold = 0; window.__reefIn = () => { const b = R.tap | R.hold; R.tap = 0; return b; };
  R.run = s => { for (let i = 0, n = Math.round(4000 * s); i < n; i++) __sim.step(); };
  R.tick = () => R.run(0.02);
  R.press = bit => { R.tap = bit; R.run(0.04); };            // one rising edge, then released
  R.intake = on => { if (on) codes.add(kbCode('intake')); else codes.delete(kbCode('intake')); };
  R.place = () => { window.__forceShoot = true; R.run(0.04); window.__forceShoot = false; R.run(0.02); };
  R.B = REEF_BTN;
  R.stow = () => { R.hold = REEF_BTN.STOW; R.run(0.04); R.hold = 0; R.run(0.3); };   // Z held: back to stow
  R.still = () => { player.vx = player.vy = player.w = 0; };
  // robot centred on a branch, bumper flush against its face (1 cm off), facing the REEF (or its back to it)
  R.flush = (al, letter, back) => { const V = REEF.vol, br = V.br.find(b => b.al === al && b.letter === letter && b.lvl === 2), T = V.trough.find(t => t.al === al && t.face === br.face);
    const tx = -T.ny, ty = T.nx, u = (br.tip[0] - T.cx) * tx + (br.tip[1] - T.cy) * ty, d = player.hx + 0.01;
    player.x = T.cx + tx * u + T.nx * d; player.y = T.cy + ty * u + T.ny * d; player.th = Math.atan2(-T.ny, -T.nx) + (back ? Math.PI : 0); R.still();
    window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); return { x: player.x, y: player.y, th: player.th }; };
  R.waitU = (s = 1.5) => { for (let k = 0; k < s / 0.02; k++) { R.tick(); if (RS.ss.u > 0.995) return true; } return false; };
  // put away a held piece (test shortcut: it leaves the field)
  R.stash = k => { const ss = RS.ss, i = ss[k]; if (i < 0) return; const p = REEFP.pieces[i]; Object.assign(p, { st: 'floor', x: 1.0, y: 0.6 + 0.5 * (i % 4), z: p.t === 'algae' ? ALGAE_R : CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); delete p.by; ss[k] = -1; };
};
export function report(R, fails, errs) {
  console.log(JSON.stringify(R));
  for (const f of fails) console.log('FAIL', f);
  console.log(fails.length ? 'FAIL' : 'PASS', 'ERRORS', JSON.stringify(errs));
}
