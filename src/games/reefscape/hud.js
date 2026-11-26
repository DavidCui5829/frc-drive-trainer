/* =========================================================================
   REEFSCAPE HUD and results (M3). The score bar shows your points, the piece you hold and the superstructure's setpoint;
   a small panel under it shows the modes, climb state, coral per level against the CORAL RP threshold and the RP chips.
   The panel is rebuilt only when what it shows changes (updateHud already runs at most every 80 ms).
   ========================================================================= */
const REEF_SP_NAME={stow:'Stow',intake:'Intake',place:'Place',l1:'L1',l2:'L2',l3:'L3',l4:'L4',lowAlgae:'Low algae',highAlgae:'High algae',stack:'Algae on mark',processor:'Processor',barge:'Net',climb:'Climb',climbed:'Climbed'};
let REEF_HUD=null;
function reefHudEl(){if(REEF_HUD)return REEF_HUD;
  const st=document.createElement('style');st.textContent=
    '#reefHud{top:calc(80px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:4px 8px;padding:8px;max-width:min(640px,calc(100vw - 32px));font-size:12px;line-height:16px;color:var(--text)}'+
    '#reefHud:empty{display:none}#reefHud .rc{display:inline-flex;align-items:center;gap:4px;padding:0 8px;border:1px solid var(--line);border-radius:4px;background:rgba(255,255,255,.04);white-space:nowrap;font-variant-numeric:tabular-nums}'+
    '#reefHud .rc.on{border-color:rgba(225,176,65,.55);color:var(--gold-2)}#reefHud .rc.ok{border-color:rgba(52,211,153,.5);color:#6ee7b7}#reefHud .rc.dim{color:var(--dim)}'+
    'body.split #reefHud,body.menu-on #reefHud{display:none!important}@media (max-width:560px){#reefHud{font-size:11px;top:calc(64px + env(safe-area-inset-top,0px))}}';
  document.head.appendChild(st);const el=document.createElement('div');el.id='reefHud';el.className='hud panel';el.setAttribute('aria-live','off');document.body.appendChild(el);
  return REEF_HUD={el,key:''};}
function reefSpLabel(v){if(!v)return 'drive base';const base=v.sp==='place'?(RS.ss.last||'stow'):v.sp,n=REEF_SP_NAME[base]||base,side=/(F|B)(Place)?$/.exec(v.pose||''),
    fb=/^(l2|l3|l4|lowAlgae|highAlgae)$/.test(base)?((side?side[1]==='F':v.face>0)?' · front':' · back'):'';   // the pose's side (9128 has reef algae over its back only)
  if(v.sp==='place')return n+fb+(v.placing?' · placing…':' · placed');if(v.sp==='climb')return v.hookT>0?'Climb · hooked':v.clOut?'Climb · find a cage':'Climb · deploying';if(v.sp==='climbed')return v.cage>=0?'CLIMBED':'Climbed · no cage';
  return n+fb+(v.sp==='stow'?'':v.ready?' · ready':' · moving');}
function reefHud(){const ss=RS.ss,v=reefSSView(ss),T=reefTally(),al=ownAl(),R=reefRpSet();
  $('scoreL').textContent=String(match.on?GAME.score[al]:reefPracticePts(al,T));
  $('scoreR').textContent=v?(v.hc>=0&&v.ha>=0?'CORAL+ALGAE':v.hc>=0?'CORAL':v.ha>=0?'ALGAE':'—'):'—';
  $('scoreRLbl').textContent=reefSpLabel(v);
  const ml=$('modeLbl');ml.textContent=match.on?reefPhaseLabel():'Free drive · practice points';ml.style.color=match.on&&!match.over&&match.phase==='teleop'&&match.t<=20?'var(--gold-2)':'';
  if(match.on)$('clock').textContent=fmtClock(reefClock());
  // the panel
  const H=reefHudEl(),A=T[al],chips=[];
  if(v){chips.push(['rc on',v.mode==='algae'?'ALGAE mode':'CORAL mode']);if(v.imode==='l1')chips.push(['rc on','L1 intake']);if(v.station)chips.push(['rc on','STATION']);
    if(v.climb!=='none')chips.push([v.climb==='climbed'&&v.cage>=0?'rc ok':'rc on',v.climb==='climbed'?(v.cage>=0?'CLIMBED':'Climbed · no cage'):v.hookT>0?'Hooked':'Deploy']);}
  for(const k of ['L1','L2','L3','L4'])chips.push([A.n[k]>=R.coral?'rc ok':'rc',k+' '+A.n[k]+'/'+R.coral]);
  chips.push(['rc','Processor '+A.procN],['rc','Net '+A.netN]);
  if(match.on&&match.phase==='auto'){const Ln=REEF.vol.line[al],off=Math.abs(player.x-Ln.mid)>extX(player.th,player)+Ln.half;chips.push([off?'rc ok':'rc dim',off?'LEAVE ✓':'LEAVE: off the line']);}
  if(match.on){const rp=reefRP(al,T);chips.push([rp.auto?'rc ok':'rc dim','Auto RP'],[rp.coral?'rc ok':'rc dim','Coral RP'],[rp.barge?'rc ok':'rc dim','Barge RP']);}
  const key=chips.map(c=>c.join(':')).join('|');if(key===H.key)return;H.key=key;
  H.el.innerHTML=chips.map(([c,t])=>`<span class="${c}">${esc(t)}</span>`).join('');}
// results screen rows (the table between the two alliances), from reefSummary
function reefResultsRows(){const M=REEF_GAME.final||reefSummary(),R=reefRpSet();let h='';
  for(const [l,f] of M.rows)h+=f?`<tr><td>${f('blue')}</td><td>${esc(l)}</td><td>${f('red')}</td></tr>`:`<tr><th colspan="3">${esc(l)}</th></tr>`;
  const yn=(al,k)=>M.rp[al][k]?'✓':'–',rp=(l,k)=>`<tr><td>${yn('blue',k)}</td><td>${esc(l)}</td><td>${yn('red',k)}</td></tr>`;
  h+='<tr><th colspan="3">Ranking points</th></tr>'+rp('Auto','auto')+rp('Coral ('+R.coral+' per level'+((M.rp.blue.coop)?', 3 levels with coopertition':'')+')','coral')+rp('Barge ('+R.barge+' points)','barge')+rp('Coopertition (2 processor each)','coop')+
    `<tr><td>${M.rp.blue.win}</td><td>Win / tie</td><td>${M.rp.red.win}</td></tr><tr><td>${M.rp.blue.total}</td><td>Ranking points</td><td>${M.rp.red.total}</td></tr>`;
  const solo=Object.keys(REEF_GAME.al).length<2;
  const noClimb=RP.ss&&!RP.ss.climb?esc(RP.team||'This robot')+' has no climber, so it can only PARK for barge points · ':'';
  h+=`<tr class="na"><td colspan="3">${solo?'Barge and coopertition RPs are not reachable with one robot · ':''}${noClimb}Deep cage only (shallow cage, 6 pts, is not in this trainer) · No fouls simulated · Processor human-player shot not simulated</td></tr>`;
  return h;}
// free drive panel: the superstructure's controls in a line
function reefFreeExtra(){if(!RP.ss)return '';const n=a=>esc(keyName(kbCode(a)));
  return `<p class="dim" style="margin-top:8px">${n('intake')} intake · ${n('shoot')} place · ${n('rL1')} ${n('rL2')} ${n('rL3')} ${n('rL4')} levels (empty: algae) · ${n('rStow')} stow${RP.ss.climb?` · ${n('rClimb')} climb`:''} · ${n('rMode')} coral / algae · ${n('rSpecial')} station mode${RP.ss.climb?'':' · no climber'}</p>`;}
