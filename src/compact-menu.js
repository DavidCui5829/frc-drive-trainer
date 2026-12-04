/* Compact menu (2026-11-27, decision U23): the older MoSim-like look luq asked for. The home is one small dark panel
   over the field with a plain list (Singleplayer, Multiplayer, Robot, Leaderboard, Replays, Settings); a hub choice
   swaps the list in place for its submenu (gold-light title, items, Back: menu-ui.js; team colours since U26). broadcast-home.js puts the season line
   and the game switcher at the top of the panel and walks the list with the arrow keys. Presentation only: every id,
   route, handler and screen is the one the other menu modules already wire up. Runs last (src/compact-menu.css too). */
document.body.classList.add('compact-ui');
home.querySelector('.broadcast-hero')?.classList.add('compact-head');
// Plain text rows, as in the recording: the polish layer's launch icons and descriptions are dropped (the hub
// submenus keep theirs in the DOM; compact-menu.css hides them).
const compactLabels={resume:'Resume',solo:'Singleplayer',multiplayer:'Multiplayer',robot:'Robot',leader:'Leaderboard',replays:'Replays',settings:'Settings'};
for(const [key,label] of Object.entries(compactLabels)){const row=homeList.querySelector('[data-nav="'+key+'"]');if(row){row.textContent=label;row.classList.remove('home-launch');}}
