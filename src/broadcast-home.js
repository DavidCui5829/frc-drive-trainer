/* Home presentation only. Keep the original navigation nodes, handlers and mode gates. */
home.classList.add('broadcast-home');
home.querySelector('.home-title')?.remove();
const broadcastHero=document.createElement('section');broadcastHero.className='broadcast-hero';
broadcastHero.setAttribute('aria-labelledby','broadcastHomeTitle');
broadcastHero.innerHTML='<p class="broadcast-eyebrow"><span>2026 Season</span><i aria-hidden="true"></i> Drive Trainer</p><h1 id="broadcastHomeTitle">REBUILT<span>Take the field.</span></h1><p class="broadcast-home-intro">Choose a robot. Practise or play.</p>';
home.querySelector('.home-main').prepend(broadcastHero);
const broadcastFrame=document.createElement('div');broadcastFrame.className='broadcast-field-frame';broadcastFrame.setAttribute('aria-hidden','true');
broadcastFrame.innerHTML='<span class="broadcast-field-caption">FIELD / 2026 REBUILT</span><span class="broadcast-field-format">16.54 × 8.07 M</span>';
home.appendChild(broadcastFrame);
document.getElementById('homeShowcase').addEventListener('error',()=>{broadcastFrame.hidden=true;});
const broadcastRobot=document.createElement('button');broadcastRobot.type='button';broadcastRobot.className='broadcast-robot';broadcastRobot.id='broadcastRobot';
broadcastRobot.innerHTML='<span class="broadcast-robot-eyebrow">Your robot</span><strong></strong><span class="broadcast-robot-name"></span><span class="broadcast-robot-action">Change robot <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5"/></svg></span>';
broadcastRobot.onclick=()=>nav('robots');home.appendChild(broadcastRobot);
const broadcastName=document.createElement('button');broadcastName.type='button';broadcastName.className='broadcast-name';broadcastName.id='broadcastDriverName';
broadcastName.onclick=()=>openNameDlg();home.querySelector('.home-header').insertBefore(broadcastName,home.querySelector('#hNews'));
const broadcastRankNote=document.createElement('p');broadcastRankNote.className='broadcast-rank-note';broadcastRankNote.textContent='Ranked: Driver Station view only · stock settings';home.appendChild(broadcastRankNote);
try{const probe='drivetrainer5829-ui-storage-probe',before=localStorage.getItem(probe);localStorage.setItem(probe,'1');if(before===null)localStorage.removeItem(probe);else localStorage.setItem(probe,before);}
catch{
  const notice=document.createElement('p');notice.className='broadcast-storage-notice';notice.setAttribute('role','status');notice.textContent='Browser storage is unavailable. Your name and settings may not survive a reload.';$('nameForm').querySelector('p').after(notice);
  broadcastRankNote.textContent='Browser storage unavailable · name and settings may not persist';broadcastRankNote.classList.add('broadcast-storage-notice');
}
let broadcastInfoKey='',broadcastNameValue=null;
function syncBroadcastHome(){
  const root=mScreen==='home',onHome=menuOpen&&['home','solo','multiplayer','robot'].includes(mScreen);
  document.body.classList.toggle('broadcast-home-active',onHome);
  for(const node of [broadcastRobot,broadcastName,broadcastRankNote])if(node.hidden===root)node.hidden=!root;
  const key=rkey(),info=RINFO[key]||{},profile=ROBOTS[key]||{};
  const number=String(info.num||profile.team||'Robot'),name=String(info.name||profile.name||key);
  const infoKey=JSON.stringify([key,number,name,!!profile._draft]);
  if(infoKey!==broadcastInfoKey){broadcastInfoKey=infoKey;
    broadcastRobot.querySelector('.broadcast-robot-eyebrow').textContent=profile._draft?'Your robot · Local draft, unranked':'Your robot';
    broadcastRobot.querySelector('strong').textContent=number;
    broadcastRobot.querySelector('.broadcast-robot-name').textContent=name;
    broadcastRobot.setAttribute('aria-label','Change robot. Current robot: '+number+' '+name+(profile._draft?'. Local draft, not ranked.':''));
  }
  if(broadcastNameValue!==S.driverName){broadcastNameValue=S.driverName;broadcastName.textContent=S.driverName||'Set driver name';broadcastName.setAttribute('aria-label',S.driverName?'Change driver name: '+S.driverName:'Set driver name');}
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
const broadcastCloseName=closeNameDlg;closeNameDlg=function(...args){const result=broadcastCloseName.apply(this,args);syncBroadcastHome();return result;};
$('drawer').addEventListener('change',event=>{if(event.target.id==='f-driverName')syncBroadcastHome();});
const broadcastMenuKey=menuKey;menuKey=function(event,key){
  const focused=document.activeElement;
  if(key==='enter'&&menuOpen&&mScreen==='home'&&!settingsOpen()&&!helpOpen&&$('nameDlg').hidden&&[broadcastRobot,broadcastName,$('hNews')].includes(focused)){
    event.preventDefault();focused.click();return;
  }
  return broadcastMenuKey(event,key);
};
// Horizontal navigation reaches the new side card; the existing vertical action order stays intact.
const broadcastMove=mMove;mMove=function(dx,dy){
  if(menuOpen&&mScreen==='home'&&!settingsOpen()&&$('nameDlg').hidden){const current=document.activeElement;
    if(dx>0&&homeList.contains(current)){highlightHomeInput(null);focusControl(broadcastRobot);return;}
    if((current===broadcastRobot||current===broadcastName)&&dx<0){focusControl(homeList.querySelector('.sel:not([hidden])')||homeList.querySelector('button:not([hidden])'));return;}
    if(current===broadcastRobot&&dy<0){focusControl(broadcastName);return;}
    if(current===broadcastName&&dy>0){focusControl(broadcastRobot);return;}
  }
  return broadcastMove(dx,dy);
};
const broadcastPad=menuPad;menuPad=function(edge){
  if(menuOpen&&mScreen==='home'&&!settingsOpen()&&!helpOpen&&$('nameDlg').hidden){const current=document.activeElement;
    if(edge(15)&&homeList.contains(current)){useHomeNavigation();mMove(1,0);return;}
    if(edge(14)&&[broadcastRobot,broadcastName].includes(current)){useHomeNavigation();mMove(-1,0);return;}
    if(edge(12)&&current===broadcastRobot){useHomeNavigation();mMove(0,-1);return;}
    if(edge(13)&&current===broadcastName){useHomeNavigation();mMove(0,1);return;}
  }
  return broadcastPad(edge);
};
// First-visit identity follows real readiness, not an arbitrary delay or a polling loop.
const welcomeOnReady=()=>{if(document.getElementById('loader'))return false;if(menuOpen&&!S.driverName&&!S.askedName&&(!navigator.webdriver||window.__nameTest))openNameDlg();return true;};
if(!welcomeOnReady()){const readyObserver=new MutationObserver(()=>{if(welcomeOnReady())readyObserver.disconnect();});readyObserver.observe(document.body,{childList:true});}
syncBroadcastHome();
