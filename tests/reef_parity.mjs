// REBUILT parity for the REEFSCAPE branch: the scripted REBUILT drive of tests/determinism.mjs (robot 5829 through the
// fuel, intaking, shooting) must give the same robot trace and fuel, number for number, as the build of main it was
// recorded from (tests/fixtures/rebuilt_parity.json). It proves the REEFSCAPE hooks leave REBUILT's free-drive simulation
// unchanged; it drives through window.__ap, so key/pad mapping, the Match button and results are covered by other tests
// (reef_controls, reef_match, mousebinds, settings, results). The fixture is tied to the Chrome version it was recorded on.
//   node tests/reef_parity.mjs <dist>             compare with the fixture
//   RECORD=1 node tests/reef_parity.mjs <dist>    write the fixture (from a build of main only)
// Recording: on a quiet machine, `git worktree add <dir outside the repo> origin/main`, `python build.py` there, then
// RECORD=1 node tests/reef_parity.mjs <that worktree>/dist from this repo; remove the worktree afterwards. The same
// Chrome must run the recording and the check (V8's cosine can differ between Chrome versions, docs/NETCODE_REWRITE.md).
import { chromium } from 'playwright'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url)), FIX = fileURLToPath(new URL('./fixtures/rebuilt_parity.json', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } }); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: 'application/javascript' }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
await page.addInitScript(() => { window.__noDraw = 1; localStorage.setItem('drivetrainer5829', JSON.stringify({ _v: 3, robot: '5829', field: 'rebuilt', askedName: true, quality: 'low', autoMode: 'off' })); });
await page.goto(pathToFileURL(path.join(dir, 'index.html')).href); await page.waitForFunction(() => window.__robotLoaded && FMAP.ready && LD.done, null, { timeout: 180000 });
const R = await page.evaluate(() => { startFromMenu('free'); closeMenu(); paused = true; CDOWN.t = 0; const P = player;
  const script = t => t < 1 ? { lx: 0, ly: -1, rx: 0, w: 1 } : t < 2 ? { lx: 0.6, ly: -0.8, rx: 0.4, w: 1 } : t < 3 ? { lx: -0.7, ly: 0.2, rx: -0.6, w: 1 } : t < 4 ? { lx: 0, ly: -1, rx: 0, w: 0, s: 1 } : { lx: 0.3, ly: 0.5, rx: 1, w: 1 };
  const run = secs => { let sd = 12345; const R0 = Math.random; Math.random = () => ((sd = Math.imul(sd, 1664525) + 1013904223 | 0) >>> 0) / 4294967296; let t = 0; window.__ap = () => { const k = script(t); RS.want = !!k.w; RS.shoot = !!k.s; return k; }; const trace = [];
    try { for (let i = 0; i < 4000 * secs; i++) { __sim.step(); t += 1 / 4000; if (i % 400 === 399) trace.push([P.x, P.y, P.th, P.vx, P.vy, P.w, RS.held, RS.deploy, battery.V, ...P.mods.flatMap(m => [m.az, m.spin])]); } } finally { Math.random = R0; window.__ap = null; }
    const f = []; for (const o of balls) f.push(o.st, o.x, o.y, o.z, o.vx, o.vy); return { trace, f }; };
  // the same start on both builds: tick phase, the per-page random seeds, the fuel layout, a fresh battery
  while (tick % 80 !== 0) __sim.step(); simSeed = 12345; seedR = 7; resetAll(); spawnBalls(); rebuildBallMesh(); hopClear(); freshBatteries(); kb.lx = kb.ly = kb.rx = 0; simSeed = 12345; Object.assign(P, { x: 5.6, y: 4.0, th: 0, vx: 0, vy: 0, w: 0 }); resetMech();
  const a = run(5), s = JSON.stringify(a); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return { hash: h, len: s.length, end: a.trace.at(-1).slice(0, 6), held: a.trace.at(-1)[6], fuel: a.f.length / 6, chrome: navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] || '' }; });
await browser.close();
if (process.env.RECORD) { fs.mkdirSync(path.dirname(FIX), { recursive: true }); fs.writeFileSync(FIX, JSON.stringify(Object.assign({ recorded: new Date().toISOString().slice(0, 10), from: process.env.RECORD_FROM || 'main build' }, R), null, 1) + '\n'); console.log('RECORDED', JSON.stringify(R), 'ERRORS', JSON.stringify(errs)); process.exit(errs.length ? 1 : 0); }
const F = JSON.parse(fs.readFileSync(FIX, 'utf8')), same = F.hash === R.hash && F.len === R.len;
console.log(JSON.stringify({ now: R, fixture: F }));
if (!same) console.log('FAIL REBUILT drive differs from the main build' + (F.chrome !== R.chrome ? ` (recorded on ${F.chrome}, now ${R.chrome}: re-record with this Chrome)` : ''));
console.log(same ? 'PASS REBUILT 5 s scripted drive identical to main' : 'FAIL', 'ERRORS', JSON.stringify(errs)); process.exit(same && !errs.length ? 0 : 1);
