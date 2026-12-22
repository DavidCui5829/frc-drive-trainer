
/* ---------------- the screen stays on while someone plays (2026-12-22) ----------------
   A computer or phone dims and locks its screen after some minutes without a key, a mouse or a finger. Driving with a controller, watching a match or
   hosting others needs none of them, and a host whose screen locks stops the match for everybody. While a game is on this screen the page asks the
   browser to keep it on (Screen Wake Lock); in the menus, in a pause and five minutes after the last control it lets go, so a page left open does not
   keep the screen on for ever. The browser drops the lock when the tab is hidden; browsers without it, and a low battery, change nothing. */
const AWAKE_IDLE = 5 * 60e3;
let awakeLock = null, awakeAsking = false, awakeRetry = 0, awakeUsed = 0;
function awakeWanted(now) {
  if (stick.lx || stick.ly || stick.rx || RS.want || RS.shoot || RS.eject || RS.retract) awakeUsed = now;
  if (document.hidden || ONL.server) return false;   /* a server room's own page has no screen */
  if (ONL.role === 'host' && ONL.conns.size) return true;
  if (menuOpen || !LD.done || paused || pmOpen && !netLive()) return false;
  return match.on && !match.over || awakeUsed > 0 && now - awakeUsed < AWAKE_IDLE; }
async function awakeSync() {
  const now = performance.now(), want = awakeWanted(now); if (awakeAsking || want === !!awakeLock) return;
  if (!want) { const lock = awakeLock; awakeLock = null; lock.release().catch(() => {}); return; }
  if (!navigator.wakeLock || now < awakeRetry) return;
  awakeAsking = true;
  try { const lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { if (awakeLock === lock) awakeLock = null; }); awakeLock = lock; }
  catch (e) { awakeRetry = now + 60e3; }   /* refused: low battery, or not allowed here */
  awakeAsking = false; }
setInterval(awakeSync, 1000);
document.addEventListener('visibilitychange', awakeSync);
