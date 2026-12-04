/* Presentation and menu input only. No simulation, match, networking or driving input changes. */
const menuRoot = document.getElementById('menu');
const home = document.getElementById('scr-home');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const reducedTransparency = matchMedia('(prefers-reduced-transparency: reduce)');
const navigationMotionTokens=Object.freeze({entryDuration:280,exitDuration:224,peerDuration:240,enterEase:'cubic-bezier(.16,1,.3,1)',exitEase:'cubic-bezier(.7,0,.84,0)',peerEase:'cubic-bezier(.45,0,.55,1)'});
const homeList=document.getElementById('homeList'),homeSubmenu=document.createElement('nav');
homeSubmenu.id='homeSubmenu';homeSubmenu.className='mlist';homeSubmenu.hidden=true;homeSubmenu.setAttribute('aria-label','Section options');homeList.after(homeSubmenu);
const homeHubScreens=['solo','multiplayer','robot'];
// REEFSCAPE pages (?game=reefscape): brand bars name the game and REBUILT-only hub entries say so. REBUILT and practice pages skip all of this.
// FM comes from the main script; tests that load this module alone have no FM, so read it safely.
const IS_REEF=typeof FM!=='undefined'&&FM==='reefscape';
const reefNotYetNav=IS_REEF?['drills','plan','autos']:[];
// Same sub-text pattern as the Multiplayer entries (multiplayer-menu.js): a small line under the label.
function reefNotYetNote(button){if(button.querySelector('.reef-only-note'))return;const note=document.createElement('small');note.className='reef-only-note';note.textContent='Not in REEFSCAPE yet';button.classList.add('has-reef-note');button.appendChild(note);}
// One rule for every REEFSCAPE not-yet control (hub entries here, #tools and #b-plan in the sim): aria-disabled plus the title.
// Hub entries keep their click, which opens the honest not-yet screen for that feature.
let reefNoteN=0;
function reefNotYetMark(button){button.title='Not in REEFSCAPE yet';const note=button.querySelector('small');if(note){if(!note.id)note.id='reefNotYet'+(++reefNoteN);button.setAttribute('aria-describedby',note.id);}}   // they still open a screen that explains, so not aria-disabled
if(IS_REEF){
  document.querySelectorAll('#menu .mbar>span').forEach(s=>s.textContent='2025 Reefscape');
  for(const key of reefNotYetNav)for(const button of document.querySelectorAll(`#menu .hub-options [data-nav="${key}"]`)){
    const note=button.querySelector('small');if(note)note.textContent='Not in REEFSCAPE yet';else reefNotYetNote(button);
    reefNotYetMark(button);
  }
}
function activeMenuSurface(){return homeHubScreens.includes(mScreen)?homeSubmenu:document.getElementById('scr-'+mScreen);}
let homeMenuAnimations=[];
function captureHomeMenu(){
  const card=home.querySelector('.home-menu'),list=homeSubmenu.hidden?homeList:homeSubmenu;
  const snapshot={screen:mScreen,height:card.getBoundingClientRect().height,rows:{}};
  for(const row of list.children){
    const key=row.classList.contains('menu-parent')?mScreen:row.dataset.nav;
    if(key&&row.offsetParent)snapshot.rows[key]=row.getBoundingClientRect().top;
  }
  for(const animation of homeMenuAnimations)animation.cancel();
  homeMenuAnimations=[];card.style.height='';delete card.dataset.transitioning;
  return snapshot;
}
function animateHomeMenu(previous,list,sharedKey){
  if(!previous||previous.screen===mScreen||reducedMotion.matches||home.hidden)return;
  const card=home.querySelector('.home-menu'),style=getComputedStyle(card);
  const padding=parseFloat(style.paddingTop)+parseFloat(style.paddingBottom);
  const targetHeight=card.getBoundingClientRect().height-padding;
  const startHeight=previous.height-padding;
  const reversing=homeHubScreens.includes(previous.screen)&&mScreen==='home';
  const peer=homeHubScreens.includes(previous.screen)&&homeHubScreens.includes(mScreen);
  const timing={duration:reversing?navigationMotionTokens.exitDuration:peer?navigationMotionTokens.peerDuration:navigationMotionTokens.entryDuration,easing:reversing?navigationMotionTokens.exitEase:peer?navigationMotionTokens.peerEase:navigationMotionTokens.enterEase};
  if(startHeight>0&&Math.abs(startHeight-targetHeight)>.5){
    card.dataset.transitioning='true';
    const resize=card.animate([{height:startHeight+'px'},{height:targetHeight+'px'}],timing);
    resize.onfinish=()=>{if(homeMenuAnimations.includes(resize))delete card.dataset.transitioning;};
    homeMenuAnimations.push(resize);
  }
  let enteringRow=0;
  for(const row of list.children){
    if(!row.offsetParent)continue;
    const key=row.classList.contains('menu-parent')?mScreen:row.dataset.nav;
    const shared=key===sharedKey&&previous.rows[sharedKey]!=null;
    const offset=shared?previous.rows[sharedKey]-row.getBoundingClientRect().top:reversing?-16:16;
    homeMenuAnimations.push(row.animate([
      {opacity:shared?1:0,transform:`translateY(${offset}px)`},
      {opacity:1,transform:'translateY(0)'}
    ],{...timing,delay:reversing||peer||shared?0:Math.min(enteringRow++,2)*30,fill:'backwards'}));
  }
}
function syncHomeSubmenu(previous){
  if(!homeHubScreens.includes(mScreen)){
    homeList.hidden=false;homeSubmenu.hidden=true;home.querySelector('.home-menu').style.height='';
    if(mScreen==='home'){
      animateHomeMenu(previous,homeList,previous?.screen);
      if(previous&&homeHubScreens.includes(previous.screen)&&document.getElementById('nameDlg').hidden){
        focusControl(homeList.querySelector(`[data-nav="${previous.screen}"]`));
      }
    }
    return;
  }
  const originalScreen=document.getElementById('scr-'+mScreen),title=originalScreen.querySelector('.mh').textContent;
  home.hidden=false;originalScreen.hidden=true;homeList.hidden=true;homeSubmenu.hidden=false;homeSubmenu.replaceChildren();
  const parent=document.createElement('div');parent.className='mitem menu-parent';parent.textContent=title;homeSubmenu.appendChild(parent);
  for(const source of originalScreen.querySelectorAll('.hub-options button')){
    const button=document.createElement('button');button.className='mitem';button.dataset.nav=source.dataset.nav;
    button.textContent=source.querySelector('span').childNodes[0].textContent.trim();button.onclick=()=>nav(button.dataset.nav);homeSubmenu.appendChild(button);
    if(reefNotYetNav.includes(button.dataset.nav)){reefNotYetNote(button);reefNotYetMark(button);}
  }
  const back=document.createElement('button');back.className='mitem';back.dataset.nav='back';back.textContent='Back';back.onclick=()=>nav('back');homeSubmenu.appendChild(back);
  animateHomeMenu(previous,homeSubmenu,mScreen);
  if(document.getElementById('nameDlg').hidden)focusControl(homeSubmenu.querySelector('button'));
}
document.querySelectorAll('#menu .mscr:not(.elastic-screen):not(.hub-screen):not(#scr-home)').forEach(screen=>screen.classList.add('scene-panel'));
{const menuFonts=[];
for(const [family,asset,weight] of [['Poppins','menu_font','400'],['Poppins','menu_font_medium','500'],['Poppins','menu_font_semibold','600'],['Poppins','menu_font_bold','700'],['Inter','setup_font','100 900']]){
  const font=new FontFace(family,`url(${window.ASSETS[asset]})`,{weight});
  menuFonts.push(font.load().then(face=>document.fonts.add(face)).catch(()=>{}));
}
Promise.all(menuFonts).then(()=>{window.__menuFontsOk=true;});}   // the loading screen uncovers the menu once its fonts are in (loaderTick)
document.getElementById('settingsControls').onclick=()=>{closeSettings();openHelp();};

for(const screen of document.querySelectorAll('.elastic-screen')){
  const bar=document.createElement('div');bar.className='elastic-status';
  const launchHint=screen.id==='scr-online'?'':' · Start Launch';
  bar.innerHTML='<span><b>Drive Trainer</b> · '+(IS_REEF?'2025 REEFSCAPE':'2026 REBUILT')+'</span><span class="input-hint">D-pad Navigate · A Select · B Back · LB/RB Tabs'+launchHint+'</span><span>Pre-match configuration</span>';
  screen.appendChild(bar);
}
const baseSyncMenu=syncMenu;
syncMenu=function(){baseSyncMenu();document.getElementById('homeNote').hidden=true;};
const baseNav=nav;
nav=function(screen,push){
  if(screen==='plan'&&menuOpen){openPlan();return;}
  const previous=captureHomeMenu();
  baseNav(screen,push);
  syncHomeSubmenu(previous);
  if(['solo','single','multiplayer','multi','online'].includes(mScreen)&&!S.driverName&&!S.askedName){
    openNameDlg();
  }
};
window.nav=nav;
document.addEventListener('keydown',event=>{
  if(!menuOpen||!planOpen)return;
  const key=event.key,items=[...document.querySelectorAll('#plan button')].filter(el=>!el.disabled&&el.offsetParent!==null),index=items.indexOf(document.activeElement);
  if(!['Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(key))return;
  event.preventDefault();event.stopImmediatePropagation();
  if(key==='Escape')closePlan();else if(key==='Enter')document.activeElement?.click();
  else focusControl(items[(index+(['ArrowUp','ArrowLeft'].includes(key)?-1:1)+items.length)%items.length]);
},true);

// Controller sections follow the same visible groups as pointer navigation.
const visibleControls=root=>[...root.querySelectorAll('button,input,select,canvas[data-placement],a.reef-online-link')].filter(el=>!el.disabled&&el.offsetParent!==null&&!el.hidden);
document.addEventListener('keydown',event=>{
  if(event.key!=='Tab'||(!menuOpen&&!settingsOpen()&&!helpOpen&&!planOpen))return;
  const root=helpOpen?document.getElementById('help'):settingsOpen()?document.getElementById('drawer'):planOpen?document.getElementById('plan'):!document.getElementById('nameDlg').hidden?document.getElementById('nameDlg'):activeMenuSurface();
  const items=[...root.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter(el=>!el.disabled&&!el.hidden&&el.offsetParent!==null&&el.getAttribute('tabindex')!=='-1');if(!items.length)return;
  const index=items.indexOf(document.activeElement),next=index<0?(event.shiftKey?items.length-1:0):(index+(event.shiftKey?-1:1)+items.length)%items.length;
  event.preventDefault();event.stopImmediatePropagation();focusControl(items[next]);
},true);
function focusControl(el){
  if(!el)return;document.querySelectorAll('#menu .gpf,#drawer .gpf,#plan .gpf').forEach(e=>e.classList.remove('gpf'));
  el.classList.add('gpf');el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest'});
}
function editControl(control,direction){
  if(!control||control.disabled)return false;
  const id=control.id;
  if(control.matches('input[type=range],input[type=number]')){
    try{direction>0?control.stepUp():control.stepDown();}catch{return false;}
    control.dispatchEvent(new Event('input',{bubbles:true}));
    if(control.type==='number')control.dispatchEvent(new Event('change',{bubbles:true}));
  }else if(control.matches('select')){
    const options=[...control.options].filter(option=>!option.disabled);if(!options.length)return true;
    const index=options.findIndex(option=>option.selected);control.value=options[(index+(direction>0?1:-1)+options.length)%options.length].value;
    control.dispatchEvent(new Event('change',{bubbles:true}));
  }else return false;
  if(id)focusControl(document.getElementById(id));return true;
}
// Include form controls while preserving the existing spatial navigation algorithm.
mFocusables=function(){return visibleControls(activeMenuSurface());};
const baseMenuMove=mMove,baseMenuActivate=mActivate;
mMove=function(dx,dy){if(dx&&editControl(document.activeElement,dx))return;baseMenuMove(dx,dy);};
mActivate=function(){
  const control=document.activeElement;
  if(mFocusables().includes(control)&&control.matches('input,select')){
    if(control.matches('select'))editControl(control,1);
    else if(control.matches('input[type=checkbox],input[type=radio]')){const id=control.id;control.click();if(id)focusControl(document.getElementById(id));}
    else control.focus();return;
  }
  baseMenuActivate();
};
function moveSettings(dx,dy){
  const items=visibleControls(document.getElementById('drawer')),current=document.activeElement;
  if(dx&&editControl(current,dx))return;
  let i=items.indexOf(current);focusControl(items[(i+(dy||dx)+items.length)%items.length]);
}
function cycleSection(direction){
  if(settingsOpen()){
    const tabs=[...document.querySelectorAll('#setTabs button')];
    const i=tabs.findIndex(b=>b.getAttribute('aria-selected')==='true');
    const next=tabs[(i+direction+tabs.length)%tabs.length];next.click();focusControl(next);return;
  }
  const sections=mScreen==='single'||mScreen==='drills'?['single','drills','plan']:
    ['multi','online'].includes(mScreen)?['multi','online']:['home','solo','multiplayer','robot'];
  const i=sections.indexOf(mScreen),next=sections[(i+direction+sections.length)%sections.length];
  nav(next);focusControl(visibleControls(activeMenuSurface())[0]);
}
const baseMenuPad=menuPad;
let stickDirection=0,stickNext=0;
menuPad=function(edge){
  const gamepad=pad.gp,ax=gamepad?.axes?.[0]||0,ay=gamepad?.axes?.[1]||0;
  const direction=Math.max(Math.abs(ax),Math.abs(ay))<.55?0:Math.abs(ax)>Math.abs(ay)?(ax<0?14:15):(ay<0?12:13);
  const now=performance.now();
  if(direction&&(direction!==stickDirection||now>=stickNext)){
    const originalEdge=edge;edge=index=>index===direction||originalEdge(index);
    stickNext=now+(direction!==stickDirection?350:140);
  }
  stickDirection=direction;
  if(!document.getElementById('nameDlg').hidden){
    const items=visibleControls(document.getElementById('nameDlg')),i=items.indexOf(document.activeElement);
    if(edge(1)){closeNameDlg();return;}
    if(edge(12)||edge(14))focusControl(items[(i-1+items.length)%items.length]);
    else if(edge(13)||edge(15))focusControl(items[(i+1+items.length)%items.length]);
    else if(edge(0)){const active=document.activeElement;if(active?.tagName==='BUTTON')active.click();else active?.focus();}
    return;
  }
  if(planOpen){
    if(edge(1)){closePlan();return;}
    const items=visibleControls(document.getElementById('plan')),i=items.indexOf(document.activeElement);
    if(edge(12)||edge(14))focusControl(items[(i-1+items.length)%items.length]);
    else if(edge(13)||edge(15))focusControl(items[(i+1+items.length)%items.length]);
    else if(edge(0)&&items.includes(document.activeElement))document.activeElement.click();return;
  }
  if(helpOpen){if(edge(1)||edge(3))closeHelp();return;}
  if(edge(4)){cycleSection(-1);return;}if(edge(5)){cycleSection(1);return;}
  if(edge(2)){settingsOpen()?closeSettings():openSettings();return;}
  if(edge(3)){if(settingsOpen())closeSettings();openHelp();return;}
  if(settingsOpen()){
    if(edge(1)){closeSettings();return;}
    if(edge(12))moveSettings(0,-1);else if(edge(13))moveSettings(0,1);else if(edge(14))moveSettings(-1,0);else if(edge(15))moveSettings(1,0);
    else if(edge(0)){const active=document.activeElement;if(document.getElementById('drawer').contains(active))active.click();else focusControl(visibleControls(document.getElementById('drawer'))[0]);}return;
  }
  if(edge(9)&&mScreen==='multi'){document.getElementById('mpGo').click();return;}
  // Utility links remain reachable by D-pad as well as Tab: primary menu wraps into them.
  if(mScreen==='home'&&(edge(12)||edge(13)||edge(14)||edge(15))){
    const items=visibleControls(home),current=items.indexOf(document.activeElement),direction=edge(12)||edge(14)?-1:1;
    focusControl(items[(current+direction+items.length)%items.length]);return;
  }
  baseMenuPad(edge);
};
const basePausePad=pausePad;
pausePad=function(edge){if(settingsOpen()){menuPad(edge);return;}basePausePad(edge);};
// Spatial navigation starts with an explicit focused control after A on a new section.
document.querySelectorAll('#menu [data-nav]').forEach(button=>button.addEventListener('click',()=>{
  if(button.matches(':focus-visible'))requestAnimationFrame(()=>{
    if(!menuRoot.hidden&&!settingsOpen())focusControl(visibleControls(activeMenuSurface())[0]);
  });
}));


syncMenu();
