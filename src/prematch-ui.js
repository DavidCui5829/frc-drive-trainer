/* Pre-match placement uses the existing starting-position setter and legality checks. */
let placingRobot=false,placementTurnAt=0;
const splitPlacementSlot=document.createElement('div');splitPlacementSlot.id='mpStartSlot';
document.querySelector('#scr-multi .mfoot2').before(splitPlacementSlot);
const placementTools=document.createElement('div');placementTools.className='placement-tools';
placementTools.innerHTML='<button class="mbtn" id="spPlace" aria-pressed="false">Position robot</button><div class="placement-modes"><button class="mbtn" id="spLine">Starting line</button><button class="mbtn" id="spFreePlace">Free-drive position</button></div><p id="placementHint">Mouse: drag to move · Scroll or J / L to turn. Controller: select Position robot with A.</p>';
document.getElementById('startMap').after(placementTools);
const underTrenchButton=document.createElement('button');underTrenchButton.className='mbtn';underTrenchButton.id='spUnderTrench';underTrenchButton.textContent='Under trench';
placementTools.querySelector('.placement-modes').appendChild(underTrenchButton);
underTrenchButton.onclick=()=>{
  const c=startCfg(),y=c.y<8.07/2?.64:8.07-.64;
  if(!canUnder(c.th*Math.PI/180,y)){toast('This robot or heading does not fit under the trench.',true);return;}
  setStart({y,under:true,free:false,x:null});
};
const popcornTools=document.createElement('div');popcornTools.id='popcornTools';popcornTools.className='placement-tools';
popcornTools.innerHTML='<span class="mlab">Two-robot starting setup</span><button class="mbtn" id="popcornLeft">Popcorn · left trench</button><button class="mbtn" id="popcornRight">Popcorn · right trench</button><button class="mbtn" id="popcornSwap">Swap front / back</button><button class="mbtn" id="popcornClear">Standard starts</button><p id="popcornHint">One robot behind the line, the other under the trench. Placement only; choose existing autos separately.</p>';
placementTools.after(popcornTools);popcornTools.hidden=true;
function configurePopcorn(lane,swap=false){
  const y=lane==='left'?8.07-.64:.64,p2=S.p2||{},key=ROBOTS[p2.robot]?p2.robot:'9995',P=ROBOTS[key];
  const frontP=swap?RP:P,height=frontP._base?.height??frontP.height;
  if(height>TRENCH_CLEAR){toast('The front robot is too tall for the trench. Swap roles or choose another robot.',true);return;}
  const primaryHalf=extX(0,player),secondHalf=P.hx||S.bumperIn*IN/2;
  const pose=(under,half)=>({y,th:0,free:true,under,x:under?START_LINE[1]+.04+half:START_LINE[0]-.04-half});
  S.p2=Object.assign({},p2,{alliance:S.alliance,menuStart:pose(!swap,secondHalf)});
  S.menuPopcorn={lane,swap};setStart(pose(swap,primaryHalf));syncMenu();drawStart();
}
document.getElementById('popcornLeft').onclick=()=>configurePopcorn('left');
document.getElementById('popcornRight').onclick=()=>configurePopcorn('right');
document.getElementById('popcornSwap').onclick=()=>configurePopcorn(S.menuPopcorn?.lane||'left',!S.menuPopcorn?.swap);
document.getElementById('popcornClear').onclick=()=>{delete S.menuPopcorn;if(S.p2)delete S.p2.menuStart;setStart({y:8.07/2,th:0,x:null,free:false,under:false});drawStart();};
const basePlacementDraw=drawStart;
drawStart=function(){
  basePlacementDraw();
  const paired=mScreen==='multi'&&!!S.menuPopcorn;popcornTools.hidden=mScreen!=='multi';
  if(!paired)return;
  const p=S.p2?.menuStart;if(!p)return;
  const cv=document.getElementById('startMap'),g=cv.getContext('2d'),k=cv.clientWidth/16.54;
  const P=ROBOTS[S.p2.robot]||ROBOTS['9995'],hx=P.hx||S.bumperIn*IN/2,hy=P.hy||S.bumperIn*IN/2;
  const red=S.alliance==='red',x=red?16.54-p.x:p.x,y=red?8.07-p.y:p.y;
  g.save();g.fillStyle='rgba(182,207,255,.2)';g.strokeStyle='#b6cfff';g.lineWidth=2;
  g.fillRect((x-hx)*k,(8.07-y-hy)*k,hx*2*k,hy*2*k);g.strokeRect((x-hx)*k,(8.07-y-hy)*k,hx*2*k,hy*2*k);
  g.fillStyle='#fff';g.font='600 12px Inter,Segoe UI,sans-serif';g.textAlign='center';g.fillText('P2',(x)*k,(8.07-y-hy)*k-8);g.restore();
  document.getElementById('popcornHint').textContent='P1 '+(S.menuPopcorn.swap?'under the trench':'behind the line')+' · P2 '+(S.menuPopcorn.swap?'behind the line':'under the trench')+'. Exact spacing in Free drive; practice matches keep their existing starting-line rules. No autonomous behavior is added.';
};
const basePlacementSplit=startSplit;
startSplit=function(mode){
  const second=S.menuPopcorn&&S.p2?.menuStart?Object.assign({},S.p2.menuStart):null;
  basePlacementSplit(mode);
  if(!second||menuOpen||!SPLIT||SPLIT.online)return;
  const primary=SPLIT.c[0],secondary=SPLIT.c[1];
  useCtx(secondary);
  try{
    if(second.under&&!canUnder(second.th*Math.PI/180,second.y)){toast('Player 2 no longer fits under the trench; keeping the standard start.',true);return;}
    setStart(second);spawnPlayer();ctxSave(secondary);
  }finally{useCtx(primary);}
};
function setPlacement(active){
  placingRobot=active;document.getElementById('spPlace').setAttribute('aria-pressed',String(active));
  document.getElementById('spPlace').textContent=active?'Done positioning':'Position robot';
  document.getElementById('placementHint').textContent=active?'D-pad / left stick: move · LB / RB or right stick: turn · A / B: done. Keyboard: arrows move · J / L turn · Enter / Esc done.':'Mouse: drag to move · Scroll or J / L to turn. Controller: select Position robot with A.';
  document.getElementById('startMap').classList.toggle('placing',active);
}
document.getElementById('spPlace').onclick=()=>setPlacement(!placingRobot);
document.getElementById('spLine').onclick=()=>{setStart({free:false,x:null,under:false});};
document.getElementById('spFreePlace').onclick=()=>{const pose=startPose(false);setStart({free:true,x:pose.x,under:false});};
function nudgePlacement(dx,dy,turn=0){
  const c=startCfg(),flip=S.alliance==='red'?-1:1,pose=startPose(false);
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
  if(edge(0)||edge(1)){setPlacement(false);focusControl(document.getElementById('spPlace'));return;}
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
  if(!placingRobot||!menuOpen||settingsOpen()||helpOpen||!['single','online','multi'].includes(mScreen))return;
  const moves={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],j:[0,0,1],l:[0,0,-1]};
  if(['Escape','Enter'].includes(event.key)){event.preventDefault();event.stopImmediatePropagation();setPlacement(false);focusControl(document.getElementById('spPlace'));}
  else if(moves[event.key.toLowerCase()]||moves[event.key]){event.preventDefault();event.stopImmediatePropagation();nudgePlacement(...(moves[event.key]||moves[event.key.toLowerCase()]));}
},true);
