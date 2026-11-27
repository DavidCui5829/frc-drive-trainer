/* A quiet launch screen. Reuse the original navigation, setup and name handlers. */
home.classList.add('broadcast-home');
home.querySelector('.home-title')?.remove();
const broadcastHero=document.createElement('section');broadcastHero.className='broadcast-hero';
broadcastHero.setAttribute('aria-labelledby','broadcastHomeTitle');
broadcastHero.innerHTML='<h1 id="broadcastHomeTitle">Drive Trainer<span aria-hidden="true">.</span></h1><p class="home-season">REBUILT / 2026</p>';
home.querySelector('.home-main').prepend(broadcastHero);
// Original CAD assemblies, rendered once by tools/capture-home-robots.mjs. No menu WebGL scene.
const homeArtwork=document.createElement('div');homeArtwork.className='home-artwork';homeArtwork.setAttribute('aria-hidden','true');
for(const [key,side]of [['5829','left'],['9128','right']]){
  const stage=document.createElement('figure');stage.className='home-robot-stage home-robot-'+side;stage.dataset.robot=key;
  stage.innerHTML='<svg viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="155"/><circle cx="200" cy="200" r="180" stroke-dasharray="2 16"/><path d="M20 200h35m290 0h35M200 20v35m0 290v35M72 72l24 24m208 208 24 24"/></svg>';
  const picture=document.createElement('picture'),source=document.createElement('source');source.media='(min-width:1151px)';source.srcset=window.ASSETS['home_robot_'+key];
  const webp=window.ASSETS['home_robot_'+key+'_webp'];if(webp){const w=document.createElement('source');w.media=source.media;w.type='image/webp';w.srcset=webp;picture.appendChild(w);}   // WebP first, the PNG without it
  picture.appendChild(source);
  const image=document.createElement('img');image.src='data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';image.alt='';image.width=960;image.height=960;image.decoding='async';image.draggable=false;image.onerror=()=>{stage.hidden=true;};picture.appendChild(image);stage.appendChild(picture);homeArtwork.appendChild(stage);
}
home.prepend(homeArtwork);
const mobileRobotArtwork=document.createElement('img');mobileRobotArtwork.className='home-robot-mobile';mobileRobotArtwork.src=window.ASSETS.home_robot_5829;mobileRobotArtwork.alt='';mobileRobotArtwork.setAttribute('aria-hidden','true');mobileRobotArtwork.width=960;mobileRobotArtwork.height=960;mobileRobotArtwork.decoding='async';mobileRobotArtwork.draggable=false;mobileRobotArtwork.onerror=()=>{mobileRobotArtwork.hidden=true;};
{const picture=document.createElement('picture');picture.style.display='contents';   // the WebP first, the PNG without it; no box of its own
  if(window.ASSETS.home_robot_5829_webp){const w=document.createElement('source');w.type='image/webp';w.srcset=window.ASSETS.home_robot_5829_webp;picture.appendChild(w);}
  picture.appendChild(mobileRobotArtwork);broadcastHero.prepend(picture);}
homeList.querySelector('[data-nav=robot]').textContent='Robots';$('scr-robot').querySelector('.mh').textContent='Robots';
for(const button of homeList.querySelectorAll('[data-nav=solo],[data-nav=multiplayer],[data-nav=robot]')){
  const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');arrow.setAttribute('viewBox','0 0 24 24');arrow.setAttribute('aria-hidden','true');arrow.classList.add('home-launch-arrow');path.setAttribute('d','M5 19 19 5M5 5h14v14');arrow.appendChild(path);button.appendChild(arrow);
}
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
// Three equal primary actions on desktop; portrait uses a vertical primary stack and one tools row.
const launcherMove=mMove;mMove=function(dx,dy){
  if(menuOpen&&mScreen==='home'&&!settingsOpen()&&!helpOpen&&$('nameDlg').hidden){
    const rows=[...homeList.querySelectorAll('button.mitem')].filter(b=>!b.hidden),current=document.activeElement;
    const primary=[...homeList.querySelectorAll('[data-nav=solo],[data-nav=multiplayer],[data-nav=robot]')];
    const tools=rows.filter(b=>!['resume','solo','multiplayer','robot'].includes(b.dataset.nav));
    const primaryGroups=matchMedia('(max-width:700px)').matches?primary.map(button=>[button]):[primary];
    const groups=[$('hResume').hidden?[]:[$('hResume')],...primaryGroups,tools].filter(g=>g.length);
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
