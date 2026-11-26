/* =========================================================================
   REEFSCAPE HUD and results. The top scoreboard follows the 2025 broadcast layout luq picked (no logos): a thin dark
   strip with the match name and phase, then blue alliance (name, team numbers) | blue score | clock in a light box |
   red score | red alliance. It sits in REBUILT's top-centre slot with the same size budget (1000 x 80 px on a desktop).
   The design is fixed by the owner; only fit, legibility and accessibility fixes belong here.
   Under it, a chip strip holds what the old score row showed (the held piece, the superstructure's setpoint) and the
   modes, climb state, coral per level against the CORAL RP threshold and the RP chips.
   Both are rebuilt only when what they show changes (updateHud already runs at most every 80 ms).
   ========================================================================= */
const REEF_SP_NAME={stow:'Stow',intake:'Intake',place:'Place',l1:'L1',l2:'L2',l3:'L3',l4:'L4',lowAlgae:'Low algae',highAlgae:'High algae',stack:'Algae on mark',processor:'Processor',barge:'Net',climb:'Climb',climbed:'Climbed'};
let REEF_HUD=null;
function reefHudEl(){if(REEF_HUD)return REEF_HUD;
  const st=document.createElement('style');st.textContent=
    // scoreboard: strip 24 px + row 56 px = 80 px; column widths measured from the 2025 broadcast frame (32.5 / 11.6 / 12 / 11.6 / 32.5 %)
    '#reefBoard{top:calc(8px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);width:min(1000px,calc(100vw - 24px));box-sizing:border-box;display:flex;flex-direction:column;'+
      'font-family:Inter,"Segoe UI",sans-serif;color:#fff;filter:drop-shadow(0 4px 10px #0005);container-type:inline-size}'+
    '#reefBoard .rb-top{display:grid;grid-template-columns:18% minmax(0,1fr) 18%;height:24px;background:#161718;color:#c9cdd2;font:600 13px/24px Inter,"Segoe UI",sans-serif;text-align:center;white-space:nowrap}'+
    '#reefBoard .rb-top>span{overflow:hidden;text-overflow:ellipsis;min-width:0;padding:0 8px}'+
    '#reefBoard .rb-tab{background:#2c2f33;color:#b9bec5;font-size:11px;letter-spacing:.06em;text-transform:uppercase}'+
    '#reefBoard .rb-phase.e{color:#f5c542}'+
    '#reefBoard .rb-main{display:grid;grid-template-columns:minmax(0,1fr) 11.6% 12% 11.6% minmax(0,1fr);height:56px}'+
    '#reefBoard .rb-al{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px;min-width:0;padding:0 8px;background:#123a6e;color:#dfe5ee}'+
    '#reefBoard .rb-al.r{background:#8a1518;color:#f1dfdf}'+
    '#reefBoard .rb-name{font:800 22px/1.2 Inter,"Segoe UI",sans-serif;font-size:clamp(14px,2.4cqw,24px);letter-spacing:.02em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}'+
    '#reefBoard .rb-teams{display:flex;justify-content:center;gap:16px;min-width:0;max-width:100%;font:600 13px/16px Inter,"Segoe UI",sans-serif;font-size:clamp(11px,1.4cqw,14px);font-variant-numeric:tabular-nums;opacity:.9;white-space:nowrap;overflow:hidden}'+
    '#reefBoard .rb-teams .me{color:#fff;font-weight:800;opacity:1}#reefBoard .rb-teams .none{font-weight:500;opacity:.75}'+
    '#reefBoard .rb-sc{display:flex;align-items:center;justify-content:center;min-width:0;background:#1d5db3;font:800 40px/1 Inter,"Segoe UI",sans-serif;font-size:clamp(22px,4cqw,42px);letter-spacing:-.02em;font-variant-numeric:tabular-nums}'+
    '#reefBoard .rb-sc.r{background:#d1282b}#reefBoard .rb-sc[data-digits="3"]{font-size:clamp(18px,3.4cqw,36px)}#reefBoard .rb-sc[data-digits="4"]{font-size:clamp(14px,2.6cqw,28px)}'+
    '#reefBoard .rb-clock{display:flex;align-items:center;justify-content:center;min-width:0;background:#dcdcdc;color:#1b1c1e;font:800 38px/1 Inter,"Segoe UI",sans-serif;font-size:clamp(18px,3.8cqw,40px);letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap}'+
    'body:not(.rb-on) #reefBoard,body.split #reefBoard,body.menu-on #reefBoard{display:none!important}body.rb-on #score{display:none!important}'+
    'body.rb-on #tools,body.rb-on #drill{top:calc(var(--bch,80px) + 18px + env(safe-area-inset-top,0px))}'+
    '@media (max-width:600px){#reefBoard{width:calc(100vw - 16px);top:calc(4px + env(safe-area-inset-top,0px))}#reefBoard .rb-top{grid-template-columns:minmax(0,1fr);font-size:12px}#reefBoard .rb-tab{display:none}'+
      '#reefBoard .rb-main{grid-template-columns:minmax(0,1fr) 14% 17% 14% minmax(0,1fr)}#reefBoard .rb-al{padding:0 2px}#reefBoard .rb-name .w{display:none}#reefBoard .rb-name{font-size:16px}'+
      '#reefBoard .rb-teams{gap:6px;font-size:11px}#reefBoard .rb-sc{font-size:24px}#reefBoard .rb-sc[data-digits="3"]{font-size:19px}#reefBoard .rb-sc[data-digits="4"]{font-size:15px}#reefBoard .rb-clock{font-size:20px}}'+
    '@media (max-width:360px){#reefBoard .rb-teams{gap:4px}}'+
    '@media (forced-colors:active){#reefBoard .rb-al,#reefBoard .rb-sc,#reefBoard .rb-clock,#reefBoard .rb-top{border:1px solid CanvasText}}'+
    // chip strip under the scoreboard
    '#reefHud{top:calc(var(--bch,80px) + 16px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:4px 8px;padding:8px;max-width:min(720px,calc(100vw - 32px));font-size:12px;line-height:16px;color:var(--text)}'+
    '#reefHud:empty{display:none}#reefHud .rc{display:inline-flex;align-items:center;gap:4px;padding:0 8px;border:1px solid var(--line);border-radius:4px;background:rgba(255,255,255,.04);white-space:nowrap;font-variant-numeric:tabular-nums}'+
    '#reefHud .rc.on{border-color:rgba(225,176,65,.55);color:var(--gold-2)}#reefHud .rc.ok{border-color:rgba(52,211,153,.5);color:#6ee7b7}#reefHud .rc.dim{color:var(--dim)}'+
    '#reefHud .rc.held{border-color:rgba(255,255,255,.28);color:#fff;font-weight:700}'+
    'body.split #reefHud,body.menu-on #reefHud{display:none!important}@media (max-width:600px){#reefHud{font-size:11px;padding:4px;gap:4px;top:calc(var(--bch,80px) + 8px + env(safe-area-inset-top,0px))}}';
  document.head.appendChild(st);
  const b=document.createElement('div');b.id='reefBoard';b.className='hud';b.setAttribute('role','group');b.setAttribute('aria-label','Scoreboard');
  b.innerHTML='<div class="rb-top"><span class="rb-tab">Drive Trainer</span><span class="rb-phase" id="rfbPhase">Free drive</span><span class="rb-tab" id="rfbSession">Singleplayer</span></div>'+
    '<div class="rb-main"><div class="rb-al b" role="group" aria-label="Blue alliance"><span class="rb-name">Blue<span class="w"> alliance</span></span><span class="rb-teams" id="rfbTeamsB"></span></div>'+
    '<div class="rb-sc b" id="rfbScB" aria-label="Blue alliance score">0</div><div class="rb-clock" id="rfbClock" aria-label="Match clock">0:00</div>'+
    '<div class="rb-sc r" id="rfbScR" aria-label="Red alliance score">0</div><div class="rb-al r" role="group" aria-label="Red alliance"><span class="rb-name">Red<span class="w"> alliance</span></span><span class="rb-teams" id="rfbTeamsR"></span></div></div>';
  document.body.appendChild(b);document.body.classList.add('rb-on');
  const el=document.createElement('div');el.id='reefHud';el.className='hud panel';el.setAttribute('aria-live','off');document.body.appendChild(el);
  return REEF_HUD={el,board:b,key:'',bkey:'',h:0};}
function reefSpLabel(v){if(!v)return 'drive base';const base=v.sp==='place'?(RS.ss.last||'stow'):v.sp,n=REEF_SP_NAME[base]||base,side=/(F|B)(Place)?$/.exec(v.pose||''),
    fb=/^(l2|l3|l4|lowAlgae|highAlgae)$/.test(base)?((side?side[1]==='F':v.face>0)?' · front':' · back'):'';   // the pose's side (9128 has reef algae over its back only)
  if(v.sp==='place')return n+fb+(v.placing?' · placing…':' · placed');if(v.sp==='climb')return v.hookT>0?'Climb · hooked':v.clOut?'Climb · find a cage':'Climb · deploying';if(v.sp==='climbed')return v.cage>=0?'CLIMBED':'Climbed · no cage';
  return n+fb+(v.sp==='stow'?'':v.ready?' · ready':' · moving');}
// the strip's match name and phase (the broadcast's "Final 2" line): practice matches are the only kind in the trainer
function reefBoardPhase(){if(!match.on)return 'Free drive · practice points';const n='Practice match · ';if(match.over)return n+'Final';const p=match.phase;
  return n+(p==='auto'?'Auto':p==='delay'?'Auto scoring':p==='teleop'?(match.t<=20?'Endgame':'Teleop'):'Final scoring');}
function reefBoard(H,T){const b=H.board,sc={blue:match.on?GAME.score.blue:reefPracticePts('blue',T),red:match.on?GAME.score.red:reefPracticePts('red',T)},
    clock=match.on?fmtClock(reefClock()):'0:00',phase=reefBoardPhase(),endgame=match.on&&!match.over&&match.phase==='teleop'&&match.t<=20,
    teams={blue:allianceTeams('blue').map(String),red:allianceTeams('red').map(String)},me=String((RP&&RP.team)||S.team||''),
    session=typeof SPLIT!=='undefined'&&SPLIT?(SPLIT.online?'Online':'Split screen'):'Singleplayer';
  const key=[sc.blue,sc.red,clock,phase,endgame,teams.blue,teams.red,me,session].join('|');if(key===H.bkey)return;H.bkey=key;
  const set=(id,v)=>{const e=$(id);if(e.textContent!==v)e.textContent=v;};
  for(const [al,id] of [['blue','rfbScB'],['red','rfbScR']]){const v=String(sc[al]);set(id,v);$(id).dataset.digits=String(Math.min(4,v.length));}
  set('rfbClock',clock);set('rfbPhase',phase);$('rfbPhase').classList.toggle('e',endgame);set('rfbSession',session);
  for(const [al,id] of [['blue','rfbTeamsB'],['red','rfbTeamsR']]){const row=$(id),L=teams[al].filter(Boolean);row.replaceChildren();
    if(!L.length){const s=document.createElement('span');s.className='none';s.textContent='No robots';row.appendChild(s);continue;}
    for(const n of L){const s=document.createElement('span');s.textContent=n;if(n===me)s.className='me';row.appendChild(s);}}
  const h=Math.round(b.getBoundingClientRect().height);if(h&&h!==H.h){H.h=h;document.body.style.setProperty('--bch',h+'px');}}
function reefHud(){const ss=RS.ss,v=reefSSView(ss),T=reefTally(),al=ownAl(),R=reefRpSet();
  const H=reefHudEl(),A=T[al],chips=[];reefBoard(H,T);
  // the chip strip: held piece and setpoint first (they were the old score row's right side), then modes, levels, RPs
  chips.push(['rc held',v?(v.hc>=0&&v.ha>=0?'Holding coral + algae':v.hc>=0?'Holding coral':v.ha>=0?'Holding algae':'Empty'):'Drive base only']);
  if(v)chips.push(['rc',reefSpLabel(v)]);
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
