/* Broadcast presentation only. All scores, clocks and team data remain simulator-owned. */
function broadcastPhasePresentation(state,phase){
  if(!state.on||state.phase!=='teleop'||state.over)return {visible:false,label:''};
  const name=phase.idx===1?'Transition':phase.idx===6?'Endgame':'Shift '+phase.idx;
  return {visible:true,label:name+' · '+fmtClock(Math.ceil(Math.max(0,phase.left)))};
}
const broadcastHud=document.getElementById('bcast');broadcastHud.classList.add('broadcast-scoreboard');
const broadcastNumericNodes=['bcScB','bcScR','bcHubB','bcHubR'].map(id=>document.getElementById(id));
let broadcastTeleopVisible;
broadcastHud.querySelector('.bc-tab.l small').textContent='2026 SEASON';
broadcastHud.querySelector('.bc-tab.l b').textContent='DRIVE TRAINER';
for(const [id,label] of [['bcScB','Blue alliance score'],['bcScR','Red alliance score'],['bcHubB','Blue alliance fuel'],['bcHubR','Red alliance fuel']])document.getElementById(id).setAttribute('aria-label',label);
for(const [id,left] of [['bcArrB',true],['bcArrR',false]]){
  const arrow=document.getElementById(id),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');
  svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',left?'M27 12H14V6L3 16l11 10v-6h13Z':'M5 12h13V6l11 10-11 10v-6H5Z');path.setAttribute('fill','currentColor');svg.appendChild(path);arrow.replaceChildren(svg);
  arrow.setAttribute('role','img');arrow.setAttribute('aria-label',left?'Blue hub active':'Red hub active');
}
const originalBroadcastHudUpdate=updateBcast;
updateBcast=function(...args){
  const result=originalBroadcastHudUpdate.apply(this,args);
  if(FM!=='rebuilt'||mode!=='free')return result;
  const phase=broadcastPhasePresentation(match,hubPhase());
  const phaseElement=document.getElementById('bcPhase');
  if(phaseElement.hidden===phase.visible)phaseElement.hidden=!phase.visible;
  if(phaseElement.textContent!==phase.label)phaseElement.textContent=phase.label;
  if(broadcastTeleopVisible!==phase.visible){broadcastTeleopVisible=phase.visible;broadcastHud.classList.toggle('broadcast-teleop',phase.visible);}
  for(const node of broadcastNumericNodes){const digits=String(Math.min(5,node.textContent.length));if(node.dataset.digits!==digits)node.dataset.digits=digits;}
  const session=SPLIT?(SPLIT.online?'Online':'Splitscreen'):'Singleplayer';
  const suffix=match.over?' · Final':match.phase==='post'?' · Final scoring':match.phase==='delay'?' · Auto scoring':'';
  const title=match.on?session+suffix:'Free Drive',titleElement=document.getElementById('bcTitle');
  if(titleElement.textContent!==title)titleElement.textContent=title;
  return result;
};
updateBcast();
