// REEFSCAPE start poses (docs/REEFSCAPE_DECISIONS.md V7): for red and blue, stations 1-3, the robot starts centred on its
// alliance's ROBOT STARTING LINE (bumpers over the line), lined up with its own driver station, inside the field, facing its
// own REEF, at three different spots, red mirroring blue; it stays put when nothing is pressed (it does not start inside a
// field element), and an AUTO judged right away gives no LEAVE.   node tests/reef_start.mjs dist
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', {}, errs);
const R = await page.evaluate(() => {
  const H = window.__R, out = [];
  for (const al of ['blue', 'red']) for (const st of [1, 2, 3]) {
    S.alliance = al; S.station = st; spawnPlayer(); H.still();
    const p = { al, st, x: player.x, y: player.y, th: player.th, ex: extX(player.th, player), ey: extY(player.th, player), line: REEF.lineX(al), ds: REEF.ds[al][st - 1] };
    const c = REEF.D.reef[al].centre, rx = REEF.fx(c), ry = REEF.fy(c); p.facesReef = Math.cos(player.th) * (rx - player.x) + Math.sin(player.th) * (ry - player.y) > 0;
    H.run(0.5); p.moved = Math.hypot(player.x - p.x, player.y - p.y); p.turned = Math.abs(player.th - p.th);
    reefGameReset(); reefJudgeLeave(); p.leave = REEF_GAME.leave[0] | 0;
    out.push(p); }
  return { L, W, poses: out }; });
const by = (al, st) => R.poses.find(p => p.al === al && p.st === st);
for (const p of R.poses) {
  const tag = `${p.al} ${p.st}`;
  ok(Math.abs(p.x - p.line) < 1e-9 && p.ex > 0, `${tag}: centred on the starting line (x ${p.x.toFixed(3)}, line ${p.line.toFixed(3)})`);
  ok(Math.abs(p.y - p.ds) < 1e-9 || (p.y - p.ey >= 0.05 - 1e-9 && p.y + p.ey <= R.W - 0.05 + 1e-9), `${tag}: lined up with driver station ${p.st} (y ${p.y.toFixed(3)}, station ${p.ds.toFixed(3)})`);
  ok(p.x - p.ex > 0 && p.x + p.ex < R.L && p.y - p.ey > 0 && p.y + p.ey < R.W, `${tag}: inside the field`);
  ok(Math.abs(p.th - (p.al === 'red' ? 0 : Math.PI)) < 1e-9 && p.facesReef, `${tag}: faces its own REEF (th ${p.th.toFixed(3)})`);
  ok(p.moved < 0.01 && p.turned < 0.01, `${tag}: stays put with nothing pressed (moved ${p.moved.toFixed(4)} m)`);
  ok(p.leave === 0, `${tag}: no LEAVE without moving`);
}
for (const al of ['blue', 'red']) { const ys = [1, 2, 3].map(s => by(al, s).y); ok(new Set(ys.map(y => y.toFixed(3))).size === 3, `${al}: three different start spots ${JSON.stringify(ys)}`); }
for (const st of [1, 2, 3]) { const b = by('blue', st), r = by('red', st); ok(Math.abs(b.x + r.x - R.L) < 0.01, `station ${st}: red x mirrors blue (${b.x.toFixed(3)} + ${r.x.toFixed(3)} vs L ${R.L.toFixed(3)})`); }
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
