// REEFSCAPE top scoreboard (luq's 2025 broadcast reference, no logos): a thin strip with the match name / phase, then
// blue alliance (name + team numbers) | blue score | clock in a light box | red score | red alliance. It takes REBUILT's
// top-centre slot and size budget (at most 1000 x 80 px on a desktop), hides the old compact #score, and must fit a
// 375 px phone without anything spilling out of its boxes. Checked in free drive (practice points, "Free drive" strip)
// and in a match (AUTO clock 2:30, then TELEOP with a scored alliance total, then the 0:20 endgame cue).
// REBUILT pages keep their own scoreboard and never show this one. Optional 3rd arg: a folder for screenshots.
import { launch, openPage, report, DIST } from './reef_lib.mjs';
import fs from 'node:fs'; import path from 'node:path';
const SHOTS = process.argv[3] || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch(), errs = [], fails = [], R = {};
const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', { reefRobot: '2910r' }, errs);
// what the board shows, its size and whether any text spills out of its box
const read = () => page.evaluate(() => {
  let big = (window.__big || 1e9) + 1000; window.__big = big; updateHud(big);
  const b = document.getElementById('reefBoard'), r = b.getBoundingClientRect(), t = id => document.getElementById(id).textContent;
  const spill = [...b.querySelectorAll('.rb-top>span,.rb-name,.rb-teams,.rb-sc,.rb-clock')].filter(e => getComputedStyle(e).display !== 'none' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => e.className + ':' + e.textContent);
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
  const boxes = [...b.querySelectorAll('.rb-main>*')].map(e => e.getBoundingClientRect()), order = boxes.map(x => Math.round(x.left));
  const chips = document.getElementById('reefHud'), cr = chips.getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), vw: innerWidth,
    phase: t('rfbPhase'), clock: t('rfbClock'), b: t('rfbScB'), r: t('rfbScR'), teamsB: t('rfbTeamsB'), teamsR: t('rfbTeamsR'), names: [...b.querySelectorAll('.rb-name')].map(e => e.innerText.trim()),
    clockBg: getComputedStyle(b.querySelector('.rb-clock')).backgroundColor, blueBg: getComputedStyle(b.querySelector('.rb-sc.b')).backgroundColor, redBg: getComputedStyle(b.querySelector('.rb-sc.r')).backgroundColor,
    ordered: order.every((x, i) => i === 0 || x > order[i - 1]), spill, boardShown: vis(b), oldScore: vis(document.getElementById('score')),
    dupIds: [...b.querySelectorAll('[id]')].filter(e => document.querySelectorAll('#' + e.id).length !== 1).map(e => e.id), chips: chips.textContent, chipsBelow: cr.top >= r.bottom - 1, endgame: document.getElementById('rfbPhase').classList.contains('e'), label: b.getAttribute('aria-label') };
});
const shot = async n => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, n + '.png'), clip: { x: 0, y: 0, width: page.viewportSize().width, height: 200 } }); };
for (const [vn, vp] of [['1440', { width: 1440, height: 900 }], ['375', { width: 375, height: 812 }]]) {
  await page.setViewportSize(vp); await page.waitForTimeout(200);
  // free drive: practice points on both sides, "Free drive" in the strip
  const f = await read(); await shot('reef_board_free_' + vn); R['free' + vn] = f;
  ok(f.boardShown && !f.oldScore, vn + ': the REEFSCAPE board replaces the compact score ' + JSON.stringify([f.boardShown, f.oldScore]));
  ok(/^Free drive/.test(f.phase) && f.clock === '0:00' && f.b === '0' && f.r === '0', vn + ': free drive strip, clock and practice points ' + JSON.stringify(f));
  ok(f.ordered && f.names.length === 2 && /^BLUE/.test(f.names[0]) && /^RED/.test(f.names[1]), vn + ': blue | score | clock | score | red, left to right ' + JSON.stringify(f.names));
  ok(/2910/.test(f.teamsB) && /No robots/.test(f.teamsR), vn + ': team numbers under the alliance names ' + JSON.stringify([f.teamsB, f.teamsR]));
  ok(f.w <= 1000 && f.h <= 80 && f.left >= 0 && f.right <= f.vw, vn + ': within the 1000 x 80 budget and the screen ' + JSON.stringify([f.w, f.h, f.left, f.right, f.vw]));
  ok(!f.spill.length, vn + ': no text spills out of its box ' + JSON.stringify(f.spill));
  ok(!f.dupIds.length, vn + ': board ids are unique on the page (the replay bar has its own rbClock) ' + JSON.stringify(f.dupIds));
  ok(f.chipsBelow && /Holding|Empty/.test(f.chips) && /Stow/.test(f.chips), vn + ': held piece and setpoint moved to the chip strip under the board ' + JSON.stringify(f.chips));
  ok(f.clockBg === 'rgb(220, 220, 220)' && f.blueBg === 'rgb(29, 93, 179)' && f.redBg === 'rgb(209, 40, 43)', vn + ': light clock box, blue and red score boxes ' + JSON.stringify([f.clockBg, f.blueBg, f.redBg]));
  if (vn === '1440') ok(f.w === 1000 && f.h === 80, '1440: the full 1000 x 80 desktop size ' + JSON.stringify([f.w, f.h]));
}
// a match: AUTO at 2:30, TELEOP with the alliance totals, the endgame cue, final
await page.setViewportSize({ width: 1440, height: 900 });
R.auto = await (async () => { await page.evaluate(() => { if (match.on) $('b-match').click(); $('b-match').click(); CDOWN.t = 0; }); return read(); })();
ok(R.auto.clock === '2:30' && /Practice match · Auto$/.test(R.auto.phase), 'AUTO: clock 2:30, strip "Practice match · Auto" ' + JSON.stringify([R.auto.clock, R.auto.phase]));
ok(/Auto RP/.test(R.auto.chips), 'match: RP chips in the strip ' + R.auto.chips);
for (const [vn, vp] of [['1440', { width: 1440, height: 900 }], ['375', { width: 375, height: 812 }]]) {
  await page.setViewportSize(vp);
  const m = await (async () => { await page.evaluate(() => { match.phase = 'teleop'; match.t = 95; GAME.score.blue = 128; GAME.score.red = 7; }); return read(); })();
  await shot('reef_board_match_' + vn); R['tele' + vn] = m;
  ok(m.clock === '1:35' && m.b === '128' && m.r === '7' && /Teleop$/.test(m.phase), vn + ': TELEOP clock and both alliance scores ' + JSON.stringify([m.clock, m.b, m.r, m.phase]));
  ok(!m.spill.length && m.right <= m.vw, vn + ': three-digit score fits ' + JSON.stringify(m.spill));
}
await page.setViewportSize({ width: 1440, height: 900 });
R.end = await (async () => { await page.evaluate(() => { match.t = 12; }); return read(); })();
ok(R.end.endgame && /Endgame$/.test(R.end.phase) && R.end.clock === '0:12', 'endgame cue in the strip ' + JSON.stringify([R.end.phase, R.end.endgame]));
R.big = await (async () => { await page.evaluate(() => { GAME.score.blue = 1234; GAME.score.red = 999; }); await page.setViewportSize({ width: 375, height: 812 }); return read(); })();
ok(!R.big.spill.length, '375: four-digit score still fits ' + JSON.stringify(R.big.spill));
await page.evaluate(() => { $('b-match').click(); });
await page.close();
// REBUILT keeps its own broadcast scoreboard
const rb = await openPage(browser, '', {}, errs);
R.rebuilt = await rb.evaluate(() => { updateHud(1e12); return { board: !!document.getElementById('reefBoard'), bcast: document.body.classList.contains('bc-on') }; });
ok(!R.rebuilt.board && R.rebuilt.bcast, 'REBUILT: no REEFSCAPE board, its own scoreboard stays ' + JSON.stringify(R.rebuilt));
await rb.close(); await browser.close();
ok(!errs.length, 'page errors ' + JSON.stringify(errs));
report({ free1440: R.free1440 && [R.free1440.w, R.free1440.h], free375: R.free375 && [R.free375.w, R.free375.h], phase: R.auto && R.auto.phase, dist: DIST }, fails, errs);
process.exit(fails.length ? 1 : 0);
