/* The launch screen. Reuse the original navigation, setup and name handlers. Since U23 (compact menu, src/compact-menu.*)
   it is one small panel over the field: the season line and the game switcher sit at the top of the panel, then the list. */
home.classList.add('broadcast-home');
home.querySelector('.home-title')?.remove();
const broadcastHero=document.createElement('section');broadcastHero.className='broadcast-hero';
broadcastHero.setAttribute('aria-labelledby','broadcastHomeTitle');
broadcastHero.innerHTML='<h1 id="broadcastHomeTitle">Drive Trainer<span aria-hidden="true">.</span></h1><p class="home-season">'+(FM==='reefscape'?'REEFSCAPE / 2025':'REBUILT / 2026')+'</p>';
// The game switcher (like a "Change game" button): it offers the other game and reloads into it (gameSwitch saves the
// choice, so reopening the site keeps it). Not shown on a build without the REEFSCAPE data.
const homeGameOther=FM==='reefscape'?'rebuilt':'reefscape';
const homeGameSwitch=REEF_OK?document.createElement('button'):null;
if(homeGameSwitch){homeGameSwitch.type='button';homeGameSwitch.id='hGame';homeGameSwitch.className='home-game-switch';homeGameSwitch.dataset.game=homeGameOther;
  homeGameSwitch.removeAttribute('aria-label');homeGameSwitch.title='The page reloads';
  homeGameSwitch.innerHTML='<span class="hg-k">Switch to</span> <span class="hg-v">'+GAME_NAMES[homeGameOther]+'</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13l-4-4M20 16H7l4 4"/></svg>';
  homeGameSwitch.onclick=()=>{homeGameSwitch.disabled=true;homeGameSwitch.querySelector('.hg-k').textContent='Loading';gameSwitch(homeGameOther);};
  broadcastHero.appendChild(homeGameSwitch);}
home.querySelector('.home-menu').prepend(broadcastHero);
// Selection belongs inside Robot, rather than repeating its details on the launch screen.
const homeRobotChoice=document.createElement('button');homeRobotChoice.type='button';homeRobotChoice.dataset.nav='robots';
homeRobotChoice.innerHTML='<span>Choose robot<small>Team and community robots.</small></span>';
homeRobotChoice.onclick=()=>nav('robots');$('scr-robot').querySelector('.hub-options').prepend(homeRobotChoice);
try{const probe='drivetrainer5829-ui-storage-probe',before=localStorage.getItem(probe);localStorage.setItem(probe,'1');if(before===null)localStorage.removeItem(probe);else localStorage.setItem(probe,before);}
catch{
  const notice=document.createElement('p');notice.className='broadcast-storage-notice';notice.setAttribute('role','status');notice.textContent='Browser storage is unavailable. Your name and settings may not survive a reload.';$('nameForm').querySelector('p').after(notice);
}
function syncBroadcastHome(){
  const onHome=menuOpen&&['home','solo','multiplayer','robot'].includes(mScreen);
  document.body.classList.toggle('broadcast-home-active',onHome);
  home.dataset.homeScreen=mScreen;
  if(mScreen==='robots')$('rGo').textContent=broadcastRobotReturn?'Use robot':'Use in setup';
}
const broadcastSyncMenu=syncMenu;syncMenu=function(...args){const result=broadcastSyncMenu.apply(this,args);syncBroadcastHome();return result;};
let broadcastRobotReturn=false;
const broadcastNav=nav;nav=function(...args){
  if(args[0]==='robots')broadcastRobotReturn=['home','robot'].includes(mScreen);
  if(args[0]==='single'&&mScreen==='robots'&&broadcastRobotReturn){args[0]='home';broadcastRobotReturn=false;}
  else if(mScreen==='robots'&&args[0]!=='robots')broadcastRobotReturn=false;
  const result=broadcastNav.apply(this,args);syncBroadcastHome();return result;
};window.nav=nav;
const launcherMenuKey=menuKey;menuKey=function(event,key){
  if(key==='enter'&&menuOpen&&mScreen==='home'&&!settingsOpen()&&!helpOpen&&$('nameDlg').hidden&&document.activeElement===$('hNews')){event.preventDefault();$('hNews').click();return;}
  if(key==='enter'&&menuOpen&&mScreen==='home'&&!settingsOpen()&&!helpOpen&&$('nameDlg').hidden&&homeGameSwitch&&document.activeElement===homeGameSwitch){event.preventDefault();homeGameSwitch.click();return;}
  return launcherMenuKey(event,key);
};
// One column (U23): arrow keys / D-pad walk the switcher (top row) and the list top to bottom, wrapping; left and right
// do nothing on home.
const launcherMove=mMove;mMove=function(dx,dy){
  if(menuOpen&&mScreen==='home'&&!settingsOpen()&&!helpOpen&&$('nameDlg').hidden){
    if(!dy)return;
    const rows=[...homeList.querySelectorAll('button.mitem')].filter(b=>!b.hidden);
    const order=[homeGameSwitch&&homeGameSwitch.offsetParent?homeGameSwitch:null,...rows].filter(Boolean);
    const at=order.indexOf(document.activeElement);
    const target=at<0?rows[0]:order[(at+dy+order.length)%order.length];
    if(rows.includes(target))homeSel(rows.indexOf(target));
    focusControl(target);highlightHomeInput(rows.includes(target)?target:null);return;
  }
  return launcherMove(dx,dy);
};
// First-visit identity follows actual readiness. Later edits remain in Settings.
const welcomeOnReady=()=>{if(document.getElementById('loader'))return false;if(menuOpen&&!S.driverName&&!S.askedName&&(!navigator.webdriver||window.__nameTest))openNameDlg();return true;};
if(!welcomeOnReady()){const readyObserver=new MutationObserver(()=>{if(welcomeOnReady())readyObserver.disconnect();});readyObserver.observe(document.body,{childList:true});}
syncBroadcastHome();
