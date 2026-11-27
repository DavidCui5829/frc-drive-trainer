// REEFSCAPE top scoreboard (luq's 2025 broadcast reference, no logos): a thin strip with the match name / phase, then
// blue alliance (name + team numbers) | blue score | clock in a light box | red score | red alliance. It takes REBUILT's
// top-centre slot and size budget (at most 1000 x 80 px on a desktop), hides the old compact #score, and must fit a
// 375 px phone without anything spilling out of its boxes. Checked in free drive (practice points, "Free drive" strip)
// and in a match (AUTO clock 2:30, then TELEOP with a scored alliance total, then the 0:20 endgame cue).
// U12: the board is the whole REEFSCAPE HUD (no #reefHud chip strip); its end boxes (coral levels complete, bonus RPs)
// show just outside the board at 1440 px and are hidden at 375 px; the page never scrolls sideways at either width.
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
  // the end boxes outside the alliance boxes (U12): shown, inside the screen and clear of the board on a desktop
  const ends = [...b.querySelectorAll('.rb-end')].map(e => { const q = e.getBoundingClientRect(); return { id: e.id, n: e.querySelector('.rb-n').textContent, vis: vis(e), l: Math.round(q.left), r: Math.round(q.right), t: Math.round(q.top), btm: Math.round(q.bottom), label: e.getAttribute('aria-label') || '' }; });
  const endSpill = [...b.querySelectorAll('.rb-n')].filter(e => vis(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => e.textContent);
  // nothing else floats under the board: no chip strip, and no other visible .hud element right below it in the top centre
  const under = [...document.querySelectorAll('.hud')].filter(e => e !== b && e.id !== 'toast' && !b.contains(e) && vis(e))   // the transient #toast message is not a HUD panel
.map(e => ({ id: e.id, q: e.getBoundingClientRect() })).filter(o => o.q.top >= r.bottom - 1 && o.q.top < r.bottom + 60 && o.q.left < r.right && o.q.right > r.left).map(o => o.id);
  return { ends, endSpill, under, chipStrip: !!document.getElementById('reefHud'), pageW: document.documentElement.scrollWidth, w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), vw: innerWidth,
    phase: t('rfbPhase'), clock: t('rfbClock'), b: t('rfbScB'), r: t('rfbScR'), teamsB: t('rfbTeamsB'), teamsR: t('rfbTeamsR'), names: [...b.querySelectorAll('.rb-name')].map(e => e.innerText.trim()),
    clockBg: getComputedStyle(b.querySelector('.rb-clock')).backgroundColor, blueBg: getComputedStyle(b.querySelector('.rb-sc.b')).backgroundColor, redBg: getComputedStyle(b.querySelector('.rb-sc.r')).backgroundColor,
    ordered: order.every((x, i) => i === 0 || x > order[i - 1]), spill, boardShown: vis(b), oldScore: vis(document.getElementById('score')),
    dupIds: [...b.querySelectorAll('[id]')].filter(e => document.querySelectorAll('#' + e.id).length !== 1).map(e => e.id), endgame: document.getElementById('rfbPhase').classList.contains('e'), label: b.getAttribute('aria-label') };
});
// end boxes: at 1440 px all four show, blue's left of the board and red's right of it, level with the main row and inside
// the screen (outer box = coral levels complete, inner = bonus RPs; "–" in free drive); at 375 px all four are hidden
const endsOk = (f, vn, when) => {
  const E = f.ends, ids = E.map(e => e.id).join(',');
  if (vn === '375') { ok(E.length === 4 && E.every(e => !e.vis), vn + ' ' + when + ': end boxes hidden on a phone ' + JSON.stringify(E)); return; }
  const by = id => E.find(e => e.id === id) || {}, xs = ['rfbLvB', 'rfbRpB', 'rfbRpR', 'rfbLvR'].map(by);
  ok(ids === 'rfbLvB,rfbRpB,rfbRpR,rfbLvR' && E.every(e => e.vis), vn + ' ' + when + ': four end boxes shown ' + ids);
  ok(xs[0].r <= xs[1].l && xs[1].r <= f.left && xs[2].l >= f.right && xs[2].r <= xs[3].l && xs[0].l >= 0 && xs[3].r <= f.vw, vn + ' ' + when + ': end boxes just outside the board, outer = levels, inside the screen ' + JSON.stringify(xs.map(e => [e.l, e.r]).concat([[f.left, f.right, f.vw]])));
  ok(E.every(e => e.t >= f.top + 24 && e.btm <= f.top + f.h), vn + ' ' + when + ': end boxes level with the main row ' + JSON.stringify(E.map(e => [e.t, e.btm])));
  ok(!f.endSpill.length, vn + ' ' + when + ': end box numbers fit ' + JSON.stringify(f.endSpill));
  const lv = [xs[0], xs[3]], rp = [xs[1], xs[2]];
  ok(lv.every(e => /^[0-4]$/.test(e.n) && /coral levels complete: \d of 4/.test(e.label)), vn + ' ' + when + ': outer boxes count coral levels complete ' + JSON.stringify(lv));
  ok(rp.every(e => when === 'free' ? e.n === '–' && /in a match only/.test(e.label) : /^[0-3]$/.test(e.n) && /bonus ranking points earned: \d of 3/.test(e.label)), vn + ' ' + when + ': inner boxes show the bonus RPs (match only) ' + JSON.stringify(rp));
};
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
  ok(!f.chipStrip && !f.under.length, vn + ': the board only, no #reefHud chip strip or other HUD under it (U12) ' + JSON.stringify([f.chipStrip, f.under]));
  ok(f.pageW <= f.vw, vn + ': the page does not scroll sideways ' + JSON.stringify([f.pageW, f.vw]));
  endsOk(f, vn, 'free');
  ok(f.clockBg === 'rgb(220, 220, 220)' && f.blueBg === 'rgb(29, 93, 179)' && f.redBg === 'rgb(209, 40, 43)', vn + ': light clock box, blue and red score boxes ' + JSON.stringify([f.clockBg, f.blueBg, f.redBg]));
  if (vn === '1440') ok(f.w === 1000 && f.h === 80, '1440: the full 1000 x 80 desktop size ' + JSON.stringify([f.w, f.h]));
}
// a match: AUTO at 2:30, TELEOP with the alliance totals, the endgame cue, final
await page.setViewportSize({ width: 1440, height: 900 });
R.auto = await (async () => { await page.evaluate(() => { if (match.on) $('b-match').click(); $('b-match').click(); CDOWN.t = 0; }); return read(); })();
ok(R.auto.clock === '2:30' && /Practice match · Auto$/.test(R.auto.phase), 'AUTO: clock 2:30, strip "Practice match · Auto" ' + JSON.stringify([R.auto.clock, R.auto.phase]));
endsOk(R.auto, '1440', 'match');
ok(!R.auto.chipStrip && !R.auto.under.length, 'match: still the board only ' + JSON.stringify(R.auto.under));
// a complete coral level shows in the outer box and the Coral RP threshold in its label (the tally is the scoring code's own)
R.level = await page.evaluate(() => { const orig = reefTally; reefTally = () => { const T = orig(); T.blue.n.L1 = 99; return T; };
  try { updateHud((window.__big += 1000)); const e = document.getElementById('rfbLvB'); return { n: e.querySelector('.rb-n').textContent, label: e.getAttribute('aria-label') }; } finally { reefTally = orig; } });
ok(R.level.n === '1' && /1 of 4/.test(R.level.label), 'a full level counts in the blue outer box ' + JSON.stringify(R.level));
for (const [vn, vp] of [['1440', { width: 1440, height: 900 }], ['375', { width: 375, height: 812 }]]) {
  await page.setViewportSize(vp);
  const m = await (async () => { await page.evaluate(() => { match.phase = 'teleop'; match.t = 95; GAME.score.blue = 128; GAME.score.red = 7; }); return read(); })();
  await shot('reef_board_match_' + vn); R['tele' + vn] = m;
  ok(m.clock === '1:35' && m.b === '128' && m.r === '7' && /Teleop$/.test(m.phase), vn + ': TELEOP clock and both alliance scores ' + JSON.stringify([m.clock, m.b, m.r, m.phase]));
  ok(!m.spill.length && m.right <= m.vw, vn + ': three-digit score fits ' + JSON.stringify(m.spill));
  ok(m.pageW <= m.vw && !m.chipStrip, vn + ': match: no sideways scroll, no chip strip ' + JSON.stringify([m.pageW, m.vw]));
  endsOk(m, vn, 'match');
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
