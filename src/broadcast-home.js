/* A quiet launch screen. Reuse the original navigation, setup and name handlers. */
home.classList.add('broadcast-home');
home.querySelector('.home-title')?.remove();
const broadcastHero=document.createElement('section');broadcastHero.className='broadcast-hero';
broadcastHero.setAttribute('aria-labelledby','broadcastHomeTitle');
broadcastHero.innerHTML='<p class="broadcast-eyebrow">REBUILT / 2026</p><h1 id="broadcastHomeTitle">Drive Trainer<span aria-hidden="true">.</span></h1>';
home.querySelector('.home-main').prepend(broadcastHero);
// Selection belongs inside Robots, rather than repeating its details on the launch screen.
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
  return launcherMenuKey(event,key);
};
// Root uses a two-column play row and a four-column tool row. Follow that geometry for arrows/D-pad.
const launcherMove=mMove;mMove=function(dx,dy){
  if(menuOpen&&mScreen==='home'&&!settingsOpen()&&!helpOpen&&$('nameDlg').hidden){
    const rows=[...homeList.querySelectorAll('button.mitem')].filter(b=>!b.hidden),current=document.activeElement;
    const solo=homeList.querySelector('[data-nav=solo]'),multi=homeList.querySelector('[data-nav=multiplayer]');
    const tools=rows.filter(b=>!['resume','solo','multiplayer'].includes(b.dataset.nav));
    const groups=[$('hResume').hidden?[]:[$('hResume')],[solo,multi],tools].filter(g=>g.length);
    let row=groups.findIndex(g=>g.includes(current));
    if(row<0){focusControl(rows[0]);highlightHomeInput(rows[0]);return;}
    const col=groups[row].indexOf(current);let target;
    if(dx)target=groups[row][(col+dx+groups[row].length)%groups[row].length];
    else {const next=(row+dy+groups.length)%groups.length,ratio=(col+.5)/groups[row].length;target=groups[next][Math.min(groups[next].length-1,Math.floor(ratio*groups[next].length))];}
    homeSel(rows.indexOf(target));focusControl(target);highlightHomeInput(target);return;
  }
  return launcherMove(dx,dy);
};
// First-visit identity follows actual readiness. Later edits remain in Settings.
const welcomeOnReady=()=>{if(document.getElementById('loader'))return false;if(menuOpen&&!S.driverName&&!S.askedName&&(!navigator.webdriver||window.__nameTest))openNameDlg();return true;};
if(!welcomeOnReady()){const readyObserver=new MutationObserver(()=>{if(welcomeOnReady())readyObserver.disconnect();});readyObserver.observe(document.body,{childList:true});}
syncBroadcastHome();
