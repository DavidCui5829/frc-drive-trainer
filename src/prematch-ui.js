/* Direct field placement; presets and their redundant toolbar are intentionally removed. */
let placingRobot=false,placementTurnAt=0;
const splitPlacementSlot=document.createElement('div');splitPlacementSlot.id='mpStartSlot';
document.querySelector('#scr-multi .mfoot2').before(splitPlacementSlot);
const placementMap=document.getElementById('startMap');
placementMap.tabIndex=0;placementMap.dataset.placement='true';
placementMap.setAttribute('role','button');
placementMap.setAttribute('aria-label','Starting position. Drag to move. J and L turn. Press Enter to position with arrow keys or controller.');
const placementHint=document.createElement('p');placementHint.className='placement-hint';placementHint.id='placementHint';
placementHint.innerHTML='Drag to move <span><kbd data-code="KeyJ">J</kbd> <kbd data-code="KeyL">L</kbd> to turn</span>';
placementMap.after(placementHint);
placementMap.setAttribute('aria-describedby','placementHint');
// Keep detailed legality feedback available without repeating it beneath the field.
const startRule=document.getElementById('startRule');startRule.parentElement.classList.add('placement-detail');
const resetSpot=document.getElementById('spReset');resetSpot.parentElement.hidden=true;
const basePlacementDraw=drawStart;
drawStart=function(){
  basePlacementDraw();
  const paired=mScreen==='multi'&&!!S.menuPopcorn;
  if(!paired)return;
  const p=S.p2?.menuStart;if(!p)return;
  const cv=placementMap,g=cv.getContext('2d'),k=cv.clientWidth/16.54;
  const P=ROBOTS[S.p2.robot]||ROBOTS['9995'],hx=P.hx||S.bumperIn*IN/2,hy=P.hy||S.bumperIn*IN/2;
  const red=S.alliance==='red',x=red?16.54-p.x:p.x,y=red?8.07-p.y:p.y;
  g.save();g.fillStyle='rgba(182,207,255,.2)';g.strokeStyle='#b6cfff';g.lineWidth=2;
  g.fillRect((x-hx)*k,(8.07-y-hy)*k,hx*2*k,hy*2*k);g.strokeRect((x-hx)*k,(8.07-y-hy)*k,hx*2*k,hy*2*k);
  g.fillStyle='#fff';g.font='600 12px Inter,Segoe UI,sans-serif';g.textAlign='center';g.fillText('P2',x*k,(8.07-y-hy)*k-8);g.restore();
};
// Preserve saved two-robot setups and their original launch behavior.
const basePlacementSplit=startSplit;
startSplit=function(mode){
  const second=S.menuPopcorn&&S.p2?.menuStart?Object.assign({},S.p2.menuStart):null;
  basePlacementSplit(mode);
  if(!second||menuOpen||!SPLIT||SPLIT.online)return;
  const primary=SPLIT.c[0],secondary=SPLIT.c[1];useCtx(secondary);
  try{
    if(second.under&&GS&&!GS.canUnder(second.th*Math.PI/180,second.y)){toast('Player 2 no longer fits under the trench; keeping the standard start.',true);return;}
    setStart(second);spawnPlayer();ctxSave(secondary);
  }finally{useCtx(primary);}
};
function setPlacement(active){
  placingRobot=active;rotHold=0;
  placementMap.setAttribute('aria-pressed',String(active));
}
placementMap.addEventListener('focus',()=>setPlacement(true));
placementMap.addEventListener('blur',()=>setPlacement(false));
placementMap.addEventListener('click',()=>{setPlacement(true);placementMap.focus({preventScroll:true});});
// Free drive can place anywhere directly; practice retains its legal starting-line snapping.
placementMap.addEventListener('pointerdown',()=>{
  if(mScreen==='single'){
    const free=S.spMode==='free',c=startCfg();
    if(c.free!==free)setStart({free,x:free&&GS?GS.pose(false).x:null});
  }
},true);
function nudgePlacement(dx,dy,turn=0){
  // the upright phone map (drawStart turns the field a quarter turn): the arrow keys move the robot the way the screen shows
  if(document.getElementById('startMap')?.dataset.turn==='1')[dx,dy]=[-dy,dx];
  if(!GS)return;const c=startCfg(),flip=S.alliance==='red'?-1:1,pose=GS.pose(false);
  const change={y:clamp(c.y-dy*.12*flip,.3,8.07-.3),th:c.th+turn*5};
  if(c.free)change.x=clamp((c.x??pose.x)+dx*.12*flip,.3,8);
  setStart(change);
}
const basePlacementNav=nav;
nav=function(screen,push){
  setPlacement(false);basePlacementNav(screen,push);
  if(mScreen==='multi'){splitPlacementSlot.appendChild(document.getElementById('startPicker'));drawStart();}
};window.nav=nav;
const basePlacementPad=menuPad;
menuPad=function(edge){
  if(!placingRobot||!menuOpen||!['single','online','multi'].includes(mScreen)||settingsOpen()||helpOpen)return basePlacementPad(edge);
  if(edge(0)||edge(1)){setPlacement(false);return;}
  if(edge(12))nudgePlacement(0,-1);if(edge(13))nudgePlacement(0,1);
  if(edge(14))nudgePlacement(-1,0);if(edge(15))nudgePlacement(1,0);
  if(edge(4))nudgePlacement(0,0,1);if(edge(5))nudgePlacement(0,0,-1);
  const gp=pad.gp,now=performance.now(),x=gp?.axes?.[0]||0,y=gp?.axes?.[1]||0,r=gp?.axes?.[2]||0;
  if(now>=placementTurnAt){
    if(Math.max(Math.abs(x),Math.abs(y))>.55)nudgePlacement(Math.abs(x)>.55?Math.sign(x):0,Math.abs(y)>.55?Math.sign(y):0);
    if(Math.abs(r)>.55)nudgePlacement(0,0,-Math.sign(r));
    placementTurnAt=now+110;
  }
};
document.addEventListener('keydown',event=>{
  if(!menuOpen||settingsOpen()||helpOpen||!['single','online','multi'].includes(mScreen))return;
  if(event.target.closest('input,select,textarea')||event.ctrlKey||event.metaKey||event.altKey)return;
  const key=keyShort(event);
  if(key==='j'||key==='l'){event.preventDefault();event.stopImmediatePropagation();rotHold=key==='j'?1:-1;return;}
  if(!placingRobot)return;
  const moves={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  if(['Escape','Enter'].includes(event.key)){event.preventDefault();event.stopImmediatePropagation();setPlacement(false);}
  else if(moves[event.key]){event.preventDefault();event.stopImmediatePropagation();nudgePlacement(...moves[event.key]);}
},true);
