/* Multiplayer navigation and layout only. Existing PeerJS and simulation paths stay intact. */
const multiplayerEntryRoutes=['online-menu','lan','rooms','room-requests'];
let multiplayerConnectionMode='online',multiplayerCardAnimation;
// REEFSCAPE rooms are not online yet: REBUILT pages never take these branches.
const multiplayerReef=typeof FM!=='undefined'&&FM==='reefscape';
const multiplayerReefTitle='REEFSCAPE online is coming',multiplayerReefNote='REBUILT only for now';
function multiplayerReefBlock(id){
  const block=document.createElement('section');block.id=id;block.className='reef-online-state';block.setAttribute('aria-labelledby',id+'Title');
  const heading=document.createElement('h3');heading.id=id+'Title';heading.textContent=multiplayerReefTitle;
  const body=document.createElement('p');body.textContent='Online rooms and split screen are REBUILT only for now. REEFSCAPE is singleplayer.';
  // The current address without the game choice; following it also saves REBUILT as the game (the saved choice would
  // otherwise open REEFSCAPE again), the same as the home screen's game switcher.
  const link=document.createElement('a');link.className='reef-online-link';link.textContent='Play REBUILT online';
  try{const url=new URL(location.href);url.searchParams.delete('game');link.href=url.href;}catch(error){link.href=location.pathname;}
  link.addEventListener('click',event=>{event.preventDefault();S._mscr='online';gameSwitch('rebuilt');});   // lands on Online after the reload
  block.append(heading,body,link);return block;
}
function multiplayerReefDisable(control,text){
  control.setAttribute('aria-disabled','true');control.title=multiplayerReefTitle;control.classList.add('reef-online-off');
  if(text)control.textContent=text;
}
function animateMultiplayerCard(fromRect,surface,direction='peer'){
  multiplayerCardAnimation?.cancel();
  if(!fromRect||!surface||reducedMotion.matches)return;
  const target=surface.getBoundingClientRect();if(!target.width||!target.height)return;
  surface.dataset.layoutId='navigation-surface';
  const timing=direction==='exit'?{duration:navigationMotionTokens.exitDuration,easing:navigationMotionTokens.exitEase}:direction==='enter'?{duration:navigationMotionTokens.entryDuration,easing:navigationMotionTokens.enterEase}:{duration:navigationMotionTokens.peerDuration,easing:navigationMotionTokens.peerEase};
  multiplayerCardAnimation=surface.animate([
    {width:fromRect.width+'px',height:fromRect.height+'px',overflow:'hidden',transform:`translate(${fromRect.left-target.left}px,${fromRect.bottom-target.bottom}px)`},
    {width:target.width+'px',height:target.height+'px',overflow:'hidden',transform:'translate(0,0)'}
  ],timing);
}
function makeMultiplayerEntry(id,title){
  const screen=document.createElement('section');screen.id='scr-'+id;screen.className='mscr multiplayer-entry';screen.hidden=true;
  const heading=document.createElement('h2');heading.textContent=title;heading.className='mh';
  const body=document.createElement('div');body.className='multiplayer-entry-body';
  const footer=document.createElement('footer');footer.className='multiplayer-entry-footer';
  const back=document.createElement('button');back.type='button';back.className='mbtn';back.textContent='Back';back.onclick=()=>nav('multiplayer',false);
  footer.appendChild(back);screen.append(heading,body,footer);menuRoot.appendChild(screen);return {screen,body};
}
const onlineEntry=makeMultiplayerEntry('online-menu','Online');
const lanEntry=makeMultiplayerEntry('lan','LAN');
const multiplayerBackdropScreens=typeof homeFieldScreens!=='undefined'?homeFieldScreens:typeof showcaseScreens!=='undefined'?showcaseScreens:null;
for(const route of multiplayerEntryRoutes)if(multiplayerBackdropScreens&&!multiplayerBackdropScreens.includes(route))multiplayerBackdropScreens.push(route);
const multiplayerOptions=document.querySelector('#scr-multiplayer .hub-options');
const onlineOption=multiplayerOptions.querySelector('[data-nav="online"]');onlineOption.dataset.nav='online-menu';
const lanOption=document.createElement('button');lanOption.dataset.nav='lan';lanOption.innerHTML='<span>LAN<small>Connect computers on the same network.</small></span>';lanOption.onclick=()=>nav('lan');multiplayerOptions.appendChild(lanOption);
if(multiplayerReef)for(const option of [onlineOption,lanOption,multiplayerOptions.querySelector('[data-nav="multi"]')]){if(!option)continue;const note=option.querySelector('small');if(note)note.textContent=multiplayerReefNote;}

// Reuse the original identity and code fields rather than duplicating their IDs.
const onlineIdentity=document.getElementById('netName').closest('.netrow');onlineEntry.body.appendChild(onlineIdentity);
document.getElementById('nameForm').addEventListener('submit',()=>{document.getElementById('netName').textContent=S.driverName||'No driver name';});
const onlineBrowse=document.createElement('button');onlineBrowse.type='button';onlineBrowse.id='onlineBrowse';onlineBrowse.className='multiplayer-menu-action';onlineBrowse.textContent='Browse rooms';onlineBrowse.onclick=()=>nav('rooms');onlineEntry.body.appendChild(onlineBrowse);
const onlineIdle=document.getElementById('netIdle');onlineEntry.body.appendChild(onlineIdle);
const onlineHostRow=document.createElement('div');onlineHostRow.className='multiplayer-host-actions';
const onlineHost=document.getElementById('netHost');onlineHost.textContent='Host public';
const onlineHostPrivate=document.createElement('button');onlineHostPrivate.type='button';onlineHostPrivate.id='onlineHostPrivate';onlineHostPrivate.textContent='Host private';
onlineHostRow.append(onlineHost,onlineHostPrivate);
const onlineJoinRow=document.createElement('div');onlineJoinRow.className='multiplayer-code-row';onlineJoinRow.append(document.getElementById('netCodeIn'),document.getElementById('netJoin'));
onlineIdle.replaceChildren(onlineHostRow,onlineJoinRow);
const onlineEntryStatus=document.createElement('p');onlineEntryStatus.id='onlineEntryStatus';onlineEntryStatus.className='multiplayer-entry-note';onlineEntryStatus.setAttribute('role','status');onlineEntry.body.appendChild(onlineEntryStatus);
function chooseMultiplayerVisibility(value){
  const access=window.RoomAccess;
  if(access?.setVisibility)access.setVisibility(value);else if(access?.setPrivacy)access.setPrivacy(value);
  else{const checkbox=document.getElementById('netPub');checkbox.checked=value==='public';checkbox.dispatchEvent(new Event('change',{bubbles:true}));}
}
function hostFromMultiplayerMenu(visibility,mode='online'){
  if(typeof FM!=='undefined'&&FM==='reefscape'){(mode==='lan'?lanEntryStatus:onlineEntryStatus).textContent='REEFSCAPE online is coming.';return;}
  multiplayerConnectionMode=mode;chooseMultiplayerVisibility(visibility);
  const listing=document.getElementById('netPub');listing.checked=visibility==='public'&&mode!=='lan';listing.dispatchEvent(new Event('change',{bubbles:true}));
  openMultiplayerSetup();
  // Main selects a free dedicated room for public play, with browser fallback.
  // Private and LAN rooms always stay in this browser and out of the directory.
  if(visibility==='public'&&mode!=='lan')netHostAuto();else netHost();
}
function joinFromMultiplayerMenu(code,mode='online'){
  if(typeof FM!=='undefined'&&FM==='reefscape'){(mode==='lan'?lanEntryStatus:onlineEntryStatus).textContent='REEFSCAPE online is coming.';return;}
  code=String(code||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);
  if(code.length!==4){(mode==='lan'?lanEntryStatus:onlineEntryStatus).textContent='Enter the four-letter room code.';return;}
  multiplayerConnectionMode=mode;openMultiplayerSetup();netJoin(code);
}
onlineHost.onclick=()=>hostFromMultiplayerMenu('public');onlineHostPrivate.onclick=()=>hostFromMultiplayerMenu('private');
document.getElementById('netJoin').onclick=()=>joinFromMultiplayerMenu(document.getElementById('netCodeIn').value);
document.getElementById('netCodeIn').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();event.stopImmediatePropagation();joinFromMultiplayerMenu(event.target.value);}},true);
const connectionCard=document.getElementById('netCard');connectionCard.querySelector('h3').textContent='Connection';
connectionCard.querySelector('p').textContent='Connecting this computer to the room. The host runs the match.';

// LAN uses the same real connection protocol; diagnostics and permission stay explicit.
const lanDescription=document.createElement('p');lanDescription.className='multiplayer-entry-note';lanDescription.textContent='Play with computers on the same network. WebRTC can use a direct local connection, but internet access is still required for PeerJS room signaling.';
lanEntry.body.appendChild(lanDescription);
const lanAllow=document.createElement('button');lanAllow.type='button';lanAllow.id='lanAllowLinks';lanAllow.className='multiplayer-menu-action';lanAllow.textContent='Allow LAN links';
const lanPermission=document.createElement('p');lanPermission.className='multiplayer-entry-note';lanPermission.textContent='This button asks for microphone permission so the browser can expose local network addresses. Audio opens and immediately closes; nothing is recorded.';
lanAllow.onclick=()=>netLanAllow(()=>netCheckRun());lanEntry.body.append(lanAllow,lanPermission);
const lanHost=document.createElement('button');lanHost.type='button';lanHost.id='lanHost';lanHost.className='multiplayer-menu-action';lanHost.textContent='Host LAN room';lanHost.onclick=()=>hostFromMultiplayerMenu('private','lan');lanEntry.body.appendChild(lanHost);
const lanJoinRow=document.createElement('div');lanJoinRow.className='multiplayer-code-row';
const lanCode=document.createElement('input');lanCode.id='lanCode';lanCode.maxLength=4;lanCode.placeholder='CODE';lanCode.autocomplete='off';lanCode.spellcheck=false;lanCode.setAttribute('aria-label','LAN room code');
lanCode.addEventListener('input',()=>lanCode.value=lanCode.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,4));
const lanJoin=document.createElement('button');lanJoin.type='button';lanJoin.id='lanJoin';lanJoin.textContent='Join';lanJoin.onclick=()=>joinFromMultiplayerMenu(lanCode.value,'lan');
lanCode.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Enter'){event.preventDefault();joinFromMultiplayerMenu(lanCode.value,'lan');}});
lanJoinRow.append(lanCode,lanJoin);lanEntry.body.appendChild(lanJoinRow);
if(multiplayerReef){multiplayerReefDisable(lanHost,'Host LAN (not in REEFSCAPE yet)');multiplayerReefDisable(lanJoin);multiplayerReefDisable(lanCode);lanCode.readOnly=true;}
const lanEntryStatus=document.createElement('p');lanEntryStatus.className='multiplayer-entry-note';lanEntryStatus.setAttribute('role','status');lanEntry.body.appendChild(lanEntryStatus);
lanEntry.body.appendChild(document.getElementById('netChkBox'));
document.getElementById('onNetworkPane').remove();

// Tabs are removed, not merely made invisible. Compact layouts use one scrollable body.
for(const key of ['multi','online']){
  const screen=document.getElementById('scr-'+key);screen.classList.add('multiplayer-tabless');delete screen.dataset.fit;
  screen.querySelectorAll(':scope > .elastic-tabs,:scope > .fit-tabs').forEach(tab=>tab.remove());
}
// The setup screen is reached only through a room; on REEFSCAPE it explains why none opens.
if(multiplayerReef){document.getElementById('onSetup').prepend(multiplayerReefBlock('reefOnlineSetupState'));document.getElementById('netRoomsBox').hidden=true;}
const splitBody=document.createElement('div');splitBody.id='multiplayerSetupBody';splitBody.className='multiplayer-setup-body';
const splitScreen=document.getElementById('scr-multi');splitScreen.querySelector('.mpgrid').before(splitBody);
splitBody.append(splitScreen.querySelector('.mpgrid'),document.getElementById('mpStartSlot'));
splitScreen.querySelector('.mpctl h3').textContent='Inputs';
for(const [id,label] of [['p1Rob','Player 1 robot'],['p2Rob','Player 2 robot'],['p1All','Player 1 alliance'],['p2All','Player 2 alliance'],['p1St','Player 1 station'],['p2St','Player 2 station'],['spInput','Player input assignment']])document.getElementById(id).setAttribute('aria-label',label);
const originalMultiplayerFit=setFitSection;
setFitSection=function(key,index){if(key==='multi'||key==='online'){delete document.getElementById('scr-'+key).dataset.fit;return;}originalMultiplayerFit(key,index);};
const originalMultiplayerReveal=revealFitControl;
revealFitControl=function(control){if(control?.closest('#scr-multi,#scr-online'))return;originalMultiplayerReveal(control);};
const originalMultiplayerCycle=cycleSection;
cycleSection=function(direction){if(!settingsOpen()&&['multi','online',...multiplayerEntryRoutes].includes(mScreen))return;originalMultiplayerCycle(direction);};
function openMultiplayerSetup(){multiplayerSetupNavigation=true;try{nav('online-setup');}finally{multiplayerSetupNavigation=false;}}
let multiplayerSetupNavigation=false;
const existingMultiplayerHost=netHost,existingMultiplayerJoin=netJoin;
netHost=function(...args){if(menuOpen&&mScreen!=='online')openMultiplayerSetup();return existingMultiplayerHost.apply(this,args);};
netJoin=function(...args){if(menuOpen&&mScreen!=='online')openMultiplayerSetup();return existingMultiplayerJoin.apply(this,args);};
const originalMultiplayerNav=nav;
nav=function(screen,push){
  const from=mScreen;
  const previous=multiplayerEntryRoutes.includes(from)?document.getElementById('scr-'+from):!home.hidden?(homeSubmenu.hidden?homeList:homeSubmenu):null;
  const previousRect=previous?.getBoundingClientRect();
  if(screen==='online-setup'){screen='online';multiplayerSetupNavigation=true;}
  else if(screen==='online'&&!multiplayerSetupNavigation&&!netLive()&&!ONL.pend)screen='online-menu';
  if(screen==='back'){
    if(from==='rooms'){screen='online-menu';push=false;}
    else if(from==='room-requests'){screen='online';push=false;multiplayerSetupNavigation=true;}
    else if(multiplayerEntryRoutes.includes(from)){screen='multiplayer';push=false;}
    else if(from==='multi'){screen='multiplayer';push=false;}
    else if(from==='online'&&!netLive()&&!ONL.pend){screen=multiplayerConnectionMode==='lan'?'lan':'online-menu';push=false;}
  }
  home.querySelector('.home-menu').hidden=false;
  originalMultiplayerNav(screen,push);
  multiplayerSetupNavigation=false;
  const extension=multiplayerEntryRoutes.includes(mScreen);
  if(extension){
    home.hidden=false;home.querySelector('.home-menu').hidden=true;
    if(mScreen==='online-menu'){multiplayerConnectionMode='online';document.getElementById('netName').textContent=S.driverName||'No driver name';}
    if(mScreen==='lan')multiplayerConnectionMode='lan';
    const surface=document.getElementById('scr-'+mScreen);
    if(surface&&from!==mScreen)animateMultiplayerCard(previousRect,surface,multiplayerEntryRoutes.includes(from)?'peer':'enter');
    if(surface&&document.getElementById('nameDlg').hidden&&homeInputCard.dataset.homeInput==='navigation')focusControl(visibleControls(surface)[0]);
  }
  else if(multiplayerEntryRoutes.includes(from)&&!home.hidden)animateMultiplayerCard(previousRect,homeSubmenu.hidden?homeList:homeSubmenu,'exit');
  document.body.classList.toggle('multiplayer-home-extension',extension);
  if(multiplayerReef&&mScreen==='multiplayer')for(const button of homeSubmenu.querySelectorAll('[data-nav="online-menu"],[data-nav="lan"],[data-nav="multi"]')){
    if(button.querySelector('.reef-only-note'))continue;
    const note=document.createElement('small');note.className='reef-only-note';note.textContent=multiplayerReefNote;button.classList.add('has-reef-note');button.appendChild(note);
  }
  if(typeof syncHomeField==='function')syncHomeField();else if(typeof syncShowcase==='function')syncShowcase();
};window.nav=nav;
// Restore synthetic activation focus after the legacy document-wide button blur.
menuRoot.addEventListener('click',event=>{
  if(!multiplayerEntryRoutes.includes(mScreen)||event.detail!==0)return;
  const button=event.target.closest('button');if(button?.offsetParent&&button.closest('#scr-'+mScreen))focusControl(button);
});
window.MultiplayerUI={reefBlock:multiplayerReefBlock,reefDisable:multiplayerReefDisable,openOnline(mode='online'){nav(mode==='lan'?'lan':'online-menu');},openSetup:openMultiplayerSetup,animateCard:animateMultiplayerCard,get mode(){return multiplayerConnectionMode;}};
