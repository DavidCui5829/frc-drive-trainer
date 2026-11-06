/* Reference broadcast presentation only. Simulator-owned scores, teams, phases and clocks stay unchanged. */
function broadcastPhasePresentation(state,phase){
  if(!state.on||state.phase!=='teleop'||state.over)return {visible:false,label:''};
  const name=phase.idx===1?'Transition':phase.idx===6?'Endgame':'Shift '+phase.idx;
  return {visible:true,label:name+' · '+fmtClock(Math.ceil(Math.max(0,phase.left)))};
}
function referenceScoreboardState(){
  const ph=hubPhase(),phase=broadcastPhasePresentation(match,ph),session=SPLIT?(SPLIT.online?'Online':'Splitscreen'):'Singleplayer';
  const final=match.over||match.phase==='post',seconds=match.on&&!final?Math.max(0,match.t):0;
  const suffix=match.over?' · Final':match.phase==='post'?' · Final scoring':match.phase==='delay'?' · Auto scoring':'';
  const status=!match.on?'Free Drive':match.over?'Final':match.phase==='post'?'Final scoring':match.phase==='delay'?'Auto scoring':'';
  return {clock:fmtClock(Math.ceil(seconds)),session:match.on?session+suffix:'Free Drive',phase,status,
    icon:!match.on?'free':final?'final':match.phase==='auto'||match.phase==='delay'?'auto':'teleop',
    red:{score:GAME.score.red,fuel:GAME.fuel.red,teams:allianceTeams('red').map(String),active:!!(match.on&&!match.over&&ph.active.red),warn:hubLightMode('red')==='pulse'},
    blue:{score:GAME.score.blue,fuel:GAME.fuel.blue,teams:allianceTeams('blue').map(String),active:!!(match.on&&!match.over&&ph.active.blue),warn:hubLightMode('blue')==='pulse'}};
}
// Canvas and DOM use the same genuine data. No fuel target exists in game state, so no target is invented.
function referenceFuelIcon(g,x,y,r,color){
  g.fillStyle=color;for(const [dx,dy]of [[0,-1.1],[-.55,0],[.55,0],[-1.1,1.1],[0,1.1],[1.1,1.1]]){g.beginPath();g.arc(x+dx*r,y+dy*r,r*.43,0,Math.PI*2);g.fill();}
}
function referencePhaseIcon(g,x,y,size,kind){
  g.save();g.translate(x,y);g.scale(size/32,size/32);g.fillStyle='#111';g.strokeStyle='#111';g.lineWidth=2;
  if(kind==='auto'){g.fillRect(-11,-9,22,19);g.fillRect(-15,-5,3,11);g.fillRect(12,-5,3,11);g.fillRect(-1,-15,2,6);g.fillStyle='#fff';g.fillRect(-6,-4,3,3);g.fillRect(3,-4,3,3);g.fillRect(-5,4,10,2);}
  else if(kind==='final'){g.fillRect(-10,-14,2,28);for(let a=0;a<4;a++)for(let b=0;b<3;b++)if((a+b)%2===0)g.fillRect(-8+a*5,-13+b*5,5,5);}
  else {g.beginPath();g.moveTo(-9,-7);g.lineTo(9,-7);g.lineTo(14,8);g.lineTo(8,10);g.lineTo(4,5);g.lineTo(-4,5);g.lineTo(-8,10);g.lineTo(-14,8);g.closePath();g.fill();g.fillStyle='#fff';g.fillRect(-9,-1,7,2);g.fillRect(-6,-4,2,8);g.beginPath();g.arc(6,-1,1.5,0,Math.PI*2);g.fill();}
  g.restore();
}
function drawReferenceScoreboard(g,width,state,logoForTeam){
  const scale=width/1280,height=120*scale,side=width*.315,score=width*.125,clock=width*.12,center=width/2;
  const font=(weight,size)=>`${weight} ${size*scale}px Inter,"Segoe UI",Arial,sans-serif`;
  g.textBaseline='middle';g.textAlign='center';
  g.fillStyle='#940b12';g.fillRect(0,0,side,height);g.fillStyle='#e51623';g.fillRect(side,0,score,height);
  g.fillStyle='#0074b9';g.fillRect(side+score+clock,0,score,height);g.fillStyle='#004b75';g.fillRect(width-side,0,side,height);
  g.fillStyle='#e51623';g.fillRect(0,0,side,3*scale);g.fillStyle='#0074b9';g.fillRect(width-side,0,side,3*scale);
  g.fillStyle='#fff';g.fillRect(side+score,0,clock,height);
  for(const [alliance,start,toward]of [['red',0,-1],['blue',width-side,1]]){
    const data=state[alliance],teamWidth=(side-32*scale)/3;
    data.teams.slice(0,3).forEach((number,i)=>{if(!number)return;const x=start+16*scale+teamWidth*i,logo=logoForTeam?.(number);g.fillStyle=alliance==='red'?'#7b0b10':'#034264';g.fillRect(x,13*scale,teamWidth-5*scale,27*scale);g.fillStyle='#fff';g.font=font(500,19);const hasLogo=logo&&logo.complete&&logo.naturalWidth>0;if(hasLogo)g.drawImage(logo,x+5*scale,17*scale,20*scale,20*scale);g.fillText(number,x+teamWidth*(hasLogo?.59:.5),27*scale,teamWidth-(hasLogo?32:10)*scale);});
    const fuelX=start+(alliance==='red'?36:137)*scale,fuelWidth=232*scale,y=59*scale,h=49*scale,iconX=alliance==='red'?fuelX:fuelX+fuelWidth-h;
    g.fillStyle=alliance==='red'?'#e51623':'#0074b9';g.fillRect(fuelX,y,fuelWidth,h);g.fillStyle='#fff';g.fillRect(iconX,y,h,h);referenceFuelIcon(g,iconX+h/2,y+h/2,10*scale,alliance==='red'?'#d61929':'#0069a4');
    const numX=alliance==='red'?fuelX+h+(fuelWidth-h)/2:fuelX+(fuelWidth-h)/2;
    g.fillStyle='#fff';g.font=font(800,29);g.fillText(String(data.fuel),numX,y+h/2,130*scale);
    if(data.active){const ax=start+(alliance==='red'?319:36)*scale;g.fillStyle='#ffeb16';g.fillRect(ax,y,h,h);g.strokeStyle='#161616';g.lineWidth=4*scale;g.beginPath();g.moveTo(ax+12*scale,y+h/2);g.lineTo(ax+37*scale,y+h/2);g.moveTo(ax+(toward<0?24:25)*scale,y+12*scale);g.lineTo(ax+(toward<0?11:38)*scale,y+h/2);g.lineTo(ax+(toward<0?24:25)*scale,y+h-12*scale);g.stroke();}
    const sx=alliance==='red'?side+score/2:width-side-score/2;g.fillStyle='#fff';g.font=font(800,20);g.fillText(alliance.toUpperCase(),sx,35*scale);g.font=font(800,String(data.score).length>3?37:49);g.fillText(String(data.score),sx,87*scale,score-10*scale);
  }
  referencePhaseIcon(g,center,27*scale,25*scale,state.icon);g.fillStyle='#111';g.font=font(800,51);g.fillText(state.clock,center,87*scale,clock-7*scale);
  return height;
}
/* DOM assembly: retain every simulator-owned score/fuel/team/clock ID and original updater. */
const broadcastHud=document.getElementById('bcast');broadcastHud.classList.add('broadcast-scoreboard');
const referenceMain=broadcastHud.querySelector('.bc-main'),referenceCore=broadcastHud.querySelector('.bc-core'),referenceClock=broadcastHud.querySelector('.bc-clock');
const referenceRedSide=document.getElementById('bcArrR').parentElement,referenceBlueSide=document.getElementById('bcArrB').parentElement;
const referencePhaseBadge=document.createElement('span');referencePhaseBadge.className='bc-phase-symbol';referencePhaseBadge.setAttribute('role','img');referenceClock.prepend(referencePhaseBadge);
const referenceSession=document.getElementById('bcTitle');referenceSession.classList.add('bc-session-description');referenceClock.appendChild(referenceSession);
const referenceTeams={red:document.getElementById('bcTeamsR'),blue:document.getElementById('bcTeamsB')};
const referenceLogoSources=typeof window!=='undefined'&&window.ASSETS?{'5829':window.ASSETS.logo,'9128':window.ASSETS.itkan_logo}:{};
let referenceLogoRevision=0;const referenceLogos={};for(const [team,source]of Object.entries(referenceLogoSources)){if(!source)continue;const img=document.createElement('img');img.onload=()=>{referenceLogoRevision++;};img.src=source;img.alt='';referenceLogos[team]=img;}
for(const [alliance,side,suffix,direction]of [['red',referenceRedSide,'R',-1],['blue',referenceBlueSide,'B',1]]){
  side.classList.add('bc-reference-side',alliance==='red'?'r':'b');referenceTeams[alliance].setAttribute('role','group');referenceTeams[alliance].setAttribute('aria-label',(alliance==='red'?'Red':'Blue')+' alliance teams');
  const score=document.getElementById('bcSc'+suffix);
  const arrow=document.getElementById('bcArr'+suffix),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');path.setAttribute('d',direction<0?'M27 14H11l8-8-3-3L3 16l13 13 3-3-8-8h16Z':'M5 14h16l-8-8 3-3 13 13-13 13-3-3 8-8H5Z');path.setAttribute('fill','currentColor');svg.appendChild(path);arrow.replaceChildren(svg);arrow.setAttribute('role','img');arrow.setAttribute('aria-label',alliance+' hub active');
  const hub=side.querySelector('.bc-hub'),value=document.getElementById('bcHub'+suffix),icon=hub.querySelector('.ic'),fuelLabel=document.createElement('small'),fuelValue=document.createElement('span');fuelLabel.textContent='FUEL';fuelLabel.hidden=true;fuelValue.className='bc-fuel-value';fuelValue.append(value,fuelLabel);hub.replaceChildren(...(alliance==='red'?[icon,fuelValue]:[fuelValue,icon]));
  icon.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="currentColor"><circle cx="16" cy="7" r="4"/><circle cx="11" cy="16" r="4"/><circle cx="21" cy="16" r="4"/><circle cx="6" cy="25" r="4"/><circle cx="16" cy="25" r="4"/><circle cx="26" cy="25" r="4"/></g></svg>';
  const bottom=document.createElement('div');bottom.className='bc-reference-bottom';bottom.append(...(alliance==='red'?[hub,arrow]:[arrow,hub]));side.replaceChildren(referenceTeams[alliance],bottom);
  hub.setAttribute('role','group');hub.setAttribute('aria-label',(alliance==='red'?'Red':'Blue')+' alliance fuel scored');value.setAttribute('aria-label',alliance+' alliance fuel scored');score.setAttribute('aria-label',alliance+' alliance score');
}
// Scores remain text-only nodes: original updateBcast assigns textContent, so labels are sibling elements.
const referenceRedName=document.createElement('span');referenceRedName.className='bc-score-name';referenceRedName.textContent='RED';
const referenceBlueName=document.createElement('span');referenceBlueName.className='bc-score-name';referenceBlueName.textContent='BLUE';
const referenceRedScoreBox=document.createElement('div');referenceRedScoreBox.className='bc-score-panel r';referenceRedScoreBox.setAttribute('role','group');referenceRedScoreBox.setAttribute('aria-label','Red alliance score');referenceRedScoreBox.append(referenceRedName,document.getElementById('bcScR'));
const referenceBlueScoreBox=document.createElement('div');referenceBlueScoreBox.className='bc-score-panel b';referenceBlueScoreBox.setAttribute('role','group');referenceBlueScoreBox.setAttribute('aria-label','Blue alliance score');referenceBlueScoreBox.append(referenceBlueName,document.getElementById('bcScB'));
referenceMain.replaceChildren(referenceRedSide,referenceRedScoreBox,referenceClock,referenceBlueScoreBox,referenceBlueSide);referenceCore.remove();
let referenceTeamKeys={},referenceIcon='';
const referenceIconSvg={auto:'<path d="M7 9h18v17H7zM3 13h3v10H3zm23 0h3v10h-3zM15 3h2v6h-2z"/><path fill="white" d="M11 14h3v3h-3zm7 0h3v3h-3zm-7 7h10v2H11z"/>',teleop:'<path d="M8 9h16l5 17-5 2-5-6h-6l-5 6-5-2z"/><path fill="white" d="M8 15h8v2H8zm3-3h2v8h-2z"/><circle fill="white" cx="23" cy="16" r="2"/>',free:'<path d="M8 9h16l5 17-5 2-5-6h-6l-5 6-5-2z"/>',final:'<path d="M5 3h2v27H5zm3 1h20v15H8z"/><path fill="white" d="M8 4h5v5H8zm10 0h5v5h-5zm-5 5h5v5h-5zm10 0h5v5h-5zM8 14h5v5H8zm10 0h5v5h-5z"/>'};
function syncReferenceTeams(alliance,teams){
  const row=referenceTeams[alliance],key=teams.join('|');
  if(referenceTeamKeys[alliance]===key&&row.firstElementChild?.classList.contains('bc-team-entry'))return;
  referenceTeamKeys[alliance]=key;const entries=teams.map(number=>{const entry=document.createElement('span');entry.className='bc-team-entry';if(number&&referenceLogoSources[number]){const logo=document.createElement('img');logo.src=referenceLogoSources[number];logo.alt='';logo.width=22;logo.height=22;entry.appendChild(logo);}const text=document.createElement('span');text.textContent=number;entry.appendChild(text);return entry;});row.replaceChildren(...entries);
}
const originalBroadcastHudUpdate=updateBcast;
updateBcast=function(...args){
  const result=originalBroadcastHudUpdate.apply(this,args);if(FM!=='rebuilt'||mode!=='free')return result;
  const state=referenceScoreboardState(),phaseElement=document.getElementById('bcPhase'),caption=state.phase.visible?state.phase.label:state.status,captionVisible=!!caption;
  if(phaseElement.hidden===captionVisible)phaseElement.hidden=!captionVisible;
  if(phaseElement.textContent!==caption)phaseElement.textContent=caption;
  broadcastHud.classList.toggle('broadcast-teleop',state.phase.visible);broadcastHud.classList.toggle('broadcast-caption',captionVisible);
  if(referenceSession.textContent!==state.session)referenceSession.textContent=state.session;
  if(referenceIcon!==state.icon){referenceIcon=state.icon;referencePhaseBadge.setAttribute('aria-label',state.icon==='auto'?'Autonomous':state.icon==='final'?'Final':state.icon==='teleop'?'Teleoperated':'Free drive');referencePhaseBadge.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true">'+referenceIconSvg[state.icon]+'</svg>';}
  for(const alliance of ['red','blue']){syncReferenceTeams(alliance,state[alliance].teams);for(const id of [alliance==='red'?'bcScR':'bcScB',alliance==='red'?'bcHubR':'bcHubB']){const node=document.getElementById(id),digits=String(Math.min(5,node.textContent.length));if(node.dataset.digits!==digits)node.dataset.digits=digits;}}
  return result;
};
// Replace only the arena's 2D overlay. Existing camera, video renderer, texture and draw cadence remain owned by the sim.
if(typeof ovC!=='undefined'&&typeof ovTex!=='undefined'){
  const originalReferenceOverlay=drawOverlay;let referenceOverlayKey='';
  drawOverlay=function(){
    if(FM!=='rebuilt'||mode!=='free')return originalReferenceOverlay.apply(this,arguments);
    const state=referenceScoreboardState(),key=referenceLogoRevision+'|'+JSON.stringify(state);if(key===referenceOverlayKey)return;referenceOverlayKey=key;
    const g=ovC.getContext('2d');g.clearRect(0,0,ovC.width,ovC.height);const barHeight=drawReferenceScoreboard(g,ovC.width,state,team=>referenceLogos[team]);
    if(state.phase.visible||state.status){g.fillStyle='#20252b';g.fillRect(ovC.width/2-95,barHeight,190,24);g.fillStyle='#fff';g.font='600 14px Inter,"Segoe UI",Arial,sans-serif';g.textAlign='center';g.fillText(state.phase.visible?state.phase.label:state.status,ovC.width/2,barHeight+12);}
    // Keep the existing lower-third information without the obsolete practice-match label.
    g.fillStyle='rgba(14,16,22,.9)';g.fillRect(ovC.width/2-330,640,660,52);g.fillStyle='#c6a648';g.fillRect(ovC.width/2-330,640,8,52);g.fillStyle='#fff';g.font='700 30px Inter,"Segoe UI",Arial,sans-serif';g.textAlign='center';g.fillText(state.session+' · Team '+((RP&&RP.team)||S.team||'5829'),ovC.width/2,667);ovTex.needsUpdate=true;
  };
}
updateBcast();
