
/* ---------------- the browser's Back (2026-12-22) ----------------
   Back (a phone's button or its swipe from the edge, where the thumb of the drive stick starts, a mouse's back button, Alt+Left) left the page in the
   middle of a match, and a host's took the room with it. Now it does what Esc does: in a game the pause menu, in the menus one screen back, else it
   closes what is open. For that one history entry of our own lies on top while there is something to go back to; Back takes that one away, and the next
   touch, click or key lays it down again. So two Backs in a row leave from anywhere, and from the home screen Back leaves as ever. */
const BACK_MARK = 'driveTrainerBack';
let backEntry = !!(history.state && history.state[BACK_MARK]);   /* still there after a reload */
const backDialog = () => [...document.querySelectorAll('dialog')].find(d => d.open) || !$('nameDlg').hidden;
const backDeep = () => !menuOpen || mScreen !== 'home' || helpOpen || planOpen || settingsOpen() || !!backDialog() || netLive() || match.on && !match.over;
function backArm() { if (backEntry || !LD.done || !backDeep()) return; try { history.pushState({ [BACK_MARK]: 1 }, ''); backEntry = true; } catch (e) {} }
let backTimer = 0;   /* after the click has done its work; a Back pressed before that takes the touch's entry with it (on a busy page it was laid down after the Back, and the second Back stayed) */
for (const t of ['click', 'keyup', 'pointerup']) addEventListener(t, () => { clearTimeout(backTimer); backTimer = setTimeout(backArm, 0); }, true);
addEventListener('popstate', () => { clearTimeout(backTimer); if (!backEntry) return; backEntry = false;
  if (!backDeep()) { toast('Back again leaves the trainer', false, 2500); return; }
  const dialog = backDialog(); if (dialog && dialog.close) { if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close(); return; }   /* as the browser does for Esc */
  (dialog ? $('nameDlg') : document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })); });
