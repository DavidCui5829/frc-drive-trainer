// Autos on the Autos screen (2026-12-22). 1. The auto builder keeps every auto whole: saving "My auto" used to delete the paths of "My auto 2" (the
// next default name), and saying no to "Replace the auto?" lost the paths of the one being edited. 2. Robots whose code the sim does not have:
// their autos are planned with the robot's own numbers (they got 5829's), named commands go by their name (they did nothing), the screen names
// the robot, and a tank drive is refused instead of standing still. The built and the imported auto both pick up fuel and score it.
// The report counts the robot's own fuel, not the human player's with it.
//   node tests/autobuilder.mjs <dist> [robots, comma separated]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, dir = path.resolve(process.argv[2] || 'dist'), errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), list = (process.argv[3] || 'twinturret,blocker,kitbot,9995').split(',');
const open = async robot => { const page = await b.newPage({ viewport: { width: 1000, height: 700 } }); page.on('pageerror', e => errs.push(robot + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.addInitScript(robot => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, field: 'rebuilt', askedName: true, quality: 'low', alliance: 'blue', robot })); }, robot);
  await page.goto('file://' + dir + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 150000 }); return page; };

/* 1. the builder keeps every auto whole */
{ const page = await open('5829');
  const r = await page.evaluate(() => { let ask = null; window.confirm = () => { ask = true; return window.__yes; }; openMenu(); nav('autos');
    const whole = () => Object.fromEntries(Object.entries(PPA.lib.autos).map(([n, a]) => [n, ppaPathNames(a.command).every(k => !!PPA.lib.paths[k])]));
    const make = n => { pbNew(); const name = PB.name; PB.legs[0].pts.push([3, 5]); $('pbAdd').click(); for (let i = 1; i < n; i++) { PB.legs[i].pts.push([3.2, 5.5 + i * 0.2]); if (i < n - 1) $('pbAdd').click(); } $('pbSave').click(); return name; };
    const names = [make(2), make(3), make(2)], made = whole(), out = { names, made };
    PPA.sel = names[0]; pbEdit(); $('pbSave').click(); out.saved = whole();                        /* save the first one again */
    PPA.sel = names[0]; pbEdit(); $('pbName').value = names[1]; window.__yes = false; $('pbSave').click(); out.asked = ask; $('pbCancel').click(); out.no = whole();   /* onto the second one's name: no */
    PPA.sel = names[0]; pbEdit(); $('pbName').value = names[1]; window.__yes = true; $('pbSave').click(); out.yes = whole(); out.paths = Object.keys(PPA.lib.paths).length;
    ask = null; window.__yes = false; $('ppClear').click(); out.clearNo = [ask, Object.keys(PPA.lib.autos).length]; window.__yes = true; $('ppClear').click(); out.clearYes = Object.keys(PPA.lib.autos).length; return out; });
  console.log('builder', JSON.stringify(r)); const all = o => Object.values(o).every(Boolean), n = o => Object.keys(o).length;
  ok(r.names.join() === 'My auto,My auto 2,My auto 3' && all(r.made) && n(r.made) === 3, 'three new autos: ' + JSON.stringify(r.made));
  ok(all(r.saved) && n(r.saved) === 3, 'saving the first auto broke another: ' + JSON.stringify(r.saved));
  ok(r.asked && all(r.no) && n(r.no) === 3, 'saying no to replacing an auto lost paths: ' + JSON.stringify(r.no));
  ok(all(r.yes) && n(r.yes) === 2 && r.paths === 4, 'replacing an auto: ' + JSON.stringify([r.yes, r.paths]));
  ok(r.clearNo[0] && r.clearNo[1] === 2 && r.clearYes === 0, 'Clear asks first: ' + JSON.stringify([r.clearNo, r.clearYes])); await page.close(); }

/* 2. every robot: the same drive over the depot and back into range, once made in the builder and once as a project's own files */
for (const robot of list) { const page = await open(robot);
  const r = await page.evaluate(async robot => { openMenu(); nav('autos'); ppaUi(); const own = !!PP_SETTINGS[RP.team], said = $('ppRobot').textContent, set = ppaSettings();
    pbNew(); PB.legs = [{ pts: [[3.3, 5.96], [2, 5.96], [1, 5.96]], h0: 180, h1: 180, intake: true, after: 'none', t: 0 }, { pts: [[1, 5.96], [2.4, 5.2]], h0: 180, h1: 180, intake: false, after: 'shoot', t: 6 }]; $('pbSave').click();
    const cmd = (type, commands) => ({ type, data: { commands } }), named = name => ({ type: 'named', data: { name } }), go = k => ({ type: 'path', data: { pathName: PPA.sel + ' ' + k } });
    await ppaImport([new File([JSON.stringify({ version: '2025.0', resetOdom: true, command: cmd('sequential', [cmd('deadline', [go(1), named('runIntake')]), named('Start Intake'), go(2), named('IntakeStop'), named('shootFuel'), named('Climb')]) })], 'Project.auto')], false);
    const run = name => { PPA.sel = name; ppaUi(); const check = PPA.check.problems.map(p => (p.fatal ? 'FATAL ' : p.info ? 'info ' : '') + p.msg); $('ppRun').click(); paused = true; const held0 = RS.held; let most = 0; for (let i = 0; i < 4000 * 24; i++) { __sim.step(); if (i % 400 === 0) most = Math.max(most, RS.held); }
      const L = PPA.last; return { check, robot: L.robot, fatal: L.fatal, finished: L.finished, held0, most, fuel: L.fuel, hits: L.hits, end: L.paths.map(p => +(p.endErr * 100).toFixed(1)), did: L.log.filter(e => /^(start|finished|interrupted)$/.test(e.what) && !/^path /.test(e.name)).map(e => e.what + ' ' + e.name + ' ' + e.t) }; };
    const refused = () => ({ off: $('ppRun').disabled, says: PPA.check.problems.filter(p => p.fatal).map(p => p.msg) });
    if (dtOf(player).tank) { PPA.sel = 'My auto'; ppaUi(); return { said, num: botNum(RP), onlyTank: true, tank: refused() }; }
    const built = run('My auto'), project = own ? null : run('Project'); let tank = null;
    if (!own) { const d = RP.drive; RP.drive = { type: 'tank', mod: 'kitbot' }; PPA.sel = 'My auto'; ppaUi(); tank = refused(); RP.drive = d; }
    return { own, said, num: botNum(RP), set: [set.robotMass, +set.flModuleX.toFixed(3)], mine: [S.mass, +(RP.modX || K.modX).toFixed(3)], built, project, tank }; }, robot);
  console.log(robot, JSON.stringify(r)); const good = (x, w) => { ok(x && !x.fatal && x.robot === r.num, robot + ' ' + w + ': ' + (x && (x.fatal || x.robot))); if (!x) return; ok(x.most > x.held0 + 2, robot + ' ' + w + ': no fuel picked up (' + x.held0 + ' to ' + x.most + ')'); ok(x.fuel.shot > 5 && x.fuel.scoredAuto >= x.fuel.shot * 0.6 && x.fuel.scoredAuto <= x.fuel.shot && x.fuel.human > 0, robot + ' ' + w + ': ' + JSON.stringify(x.fuel)); ok(Math.max(...x.end) < 12, robot + ' ' + w + ': ends ' + x.end + ' cm off'); };
  ok(r.said.includes(r.num) && !/MK5n/.test(r.said.replace(r.num, '')), robot + ': the screen names another robot: ' + r.said);
  const no = () => ok(r.tank.off && /tank drive/.test(r.tank.says.join()), robot + ': a tank drive is not refused: ' + JSON.stringify(r.tank)); if (r.onlyTank) { no(); await page.close(); continue; } good(r.built, 'built auto');
  if (r.own) continue; good(r.project, 'project auto'); ok(r.set.join() === r.mine.join(), robot + ': planned with ' + r.set + ', the robot has ' + r.mine);
  ok(r.project.check.some(c => /^info "shootFuel" shoots/.test(c)) && r.project.check.some(c => /"Climb" does nothing/.test(c)) && r.project.finished > 0, robot + ': commands by name: ' + JSON.stringify([r.project.check, r.project.did]));
  no(); await page.close(); }
await b.close(); for (const e of [...errs, ...ck]) console.log('FAIL', e);
if (errs.length || ck.length) process.exit(1); console.log('PASS: autos of every robot, and the builder keeps them whole\nERRORS []');
