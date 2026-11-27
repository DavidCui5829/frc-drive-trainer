/* =========================================================================
   REEFSCAPE HUD and results. The top scoreboard follows the 2025 broadcast layout luq picked (no logos): a thin dark
   strip with the match name and phase, then blue alliance (name, team numbers) | blue score | clock in a light box |
   red score | red alliance. It sits in REBUILT's top-centre slot with the same size budget (1000 x 80 px on a desktop).
   Outside each alliance box, as on the broadcast, two small boxes with a glyph and a number (U12): the outer one counts
   the coral levels complete (a level with the CORAL RP threshold of coral, 0-4; the Coral RP needs 4, or 3 with
   coopertition), the inner one the bonus ranking points earned so far in a match (Auto + Coral + Barge, 0-3; "-" in
   free drive). They sit just outside the 1000 px board and are hidden on phones (<= 600 px), like the strip's tabs.
   The board is the whole REEFSCAPE HUD (luq: "the board only"): no chip strip under it.
   The design is fixed by the owner; only fit, legibility and accessibility fixes belong here.
   The board is rebuilt only when what it shows changes (updateHud already runs at most every 80 ms).
   ========================================================================= */
let REEF_HUD=null;
// the end boxes' glyphs: a coral tube and a star (simple shapes, no game or FIRST logos)
const REEF_GLYPH={lv:'<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><rect x="5.5" y="1.5" width="5" height="13" rx="1.6" transform="rotate(35 8 8)" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  rp:'<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 1.2l2 4.3 4.7.5-3.5 3.2 1 4.6L8 11.4l-4.2 2.4 1-4.6L1.3 6l4.7-.5z" fill="currentColor"/></svg>'};
function reefHudEl(){if(REEF_HUD)return REEF_HUD;
  const st=document.createElement('style');st.textContent=
    // scoreboard: strip 24 px + row 56 px = 80 px; column widths measured from the 2025 broadcast frame (32.5 / 11.6 / 12 / 11.6 / 32.5 %)
    // --rbe: room kept on each side for the end boxes (2 boxes + 8 px gap + 16 px to the board); 1000 px still fits at 1440
    '#reefBoard{--rbe:200px;top:calc(8px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);width:min(1000px,calc(100vw - 24px - 2 * var(--rbe)));box-sizing:border-box;display:flex;flex-direction:column;'+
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
    // end boxes: outside the alliance boxes, level with the alliance names; mirrored on the red side (number, then glyph)
    '#reefBoard .rb-ends{position:absolute;top:32px;height:32px;display:flex;gap:8px}#reefBoard .rb-ends.b{right:calc(100% + 16px)}#reefBoard .rb-ends.r{left:calc(100% + 16px)}'+
    '#reefBoard .rb-end{display:flex;width:88px;height:100%}#reefBoard .rb-ends.r .rb-end{flex-direction:row-reverse}'+
    '#reefBoard .rb-ic{flex:0 0 32px;display:flex;align-items:center;justify-content:center;background:#dfe6ef;color:#1d5db3;font-size:18px}#reefBoard .rb-ic svg{width:1em;height:1em}'+
    '#reefBoard .rb-n{flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;background:#1d5db3;font:800 20px/1 Inter,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;overflow:hidden}'+
    '#reefBoard .rb-ends.r .rb-ic{background:#f1dddd;color:#d1282b}#reefBoard .rb-ends.r .rb-n{background:#d1282b}'+
    '@media (max-width:1439px){#reefBoard{--rbe:148px}#reefBoard .rb-end{width:62px}#reefBoard .rb-ic{flex-basis:24px;font-size:14px}#reefBoard .rb-n{font-size:16px}}'+
    // a narrow board between phone and desktop widths: the phone's tighter alliance text
    '@container (max-width:560px){#reefBoard .rb-name .w{display:none}#reefBoard .rb-teams{gap:6px}}'+
    'body:not(.rb-on) #reefBoard,body.split #reefBoard,body.menu-on #reefBoard{display:none!important}body.rb-on #score{display:none!important}'+
    'body.rb-on #tools,body.rb-on #drill{top:calc(var(--bch,80px) + 18px + env(safe-area-inset-top,0px))}'+
    '@media (max-width:600px){#reefBoard{--rbe:0px;width:calc(100vw - 16px);top:calc(4px + env(safe-area-inset-top,0px))}#reefBoard .rb-ends{display:none}#reefBoard .rb-top{grid-template-columns:minmax(0,1fr);font-size:12px}#reefBoard .rb-tab{display:none}'+
      '#reefBoard .rb-main{grid-template-columns:minmax(0,1fr) 14% 17% 14% minmax(0,1fr)}#reefBoard .rb-al{padding:0 2px}#reefBoard .rb-name .w{display:none}#reefBoard .rb-name{font-size:16px}'+
      '#reefBoard .rb-teams{gap:6px;font-size:11px}#reefBoard .rb-sc{font-size:24px}#reefBoard .rb-sc[data-digits="3"]{font-size:19px}#reefBoard .rb-sc[data-digits="4"]{font-size:15px}#reefBoard .rb-clock{font-size:20px}}'+
    '@media (max-width:360px){#reefBoard .rb-teams{gap:4px}}'+
    '@media (forced-colors:active){#reefBoard .rb-al,#reefBoard .rb-sc,#reefBoard .rb-clock,#reefBoard .rb-top,#reefBoard .rb-end{border:1px solid CanvasText}}';
  document.head.appendChild(st);
  const b=document.createElement('div');b.id='reefBoard';b.className='hud';b.setAttribute('role','group');b.setAttribute('aria-label','Scoreboard');
  const end=(id,g)=>`<div class="rb-end" role="img" id="${id}"><span class="rb-ic">${REEF_GLYPH[g]}</span><span class="rb-n">0</span></div>`;
  b.innerHTML='<div class="rb-top"><span class="rb-tab">Drive Trainer</span><span class="rb-phase" id="rfbPhase">Free drive</span><span class="rb-tab" id="rfbSession">Singleplayer</span></div>'+
    '<div class="rb-main"><div class="rb-al b" role="group" aria-label="Blue alliance"><span class="rb-name">Blue<span class="w"> alliance</span></span><span class="rb-teams" id="rfbTeamsB"></span></div>'+
    '<div class="rb-sc b" id="rfbScB" aria-label="Blue alliance score">0</div><div class="rb-clock" id="rfbClock" aria-label="Match clock">0:00</div>'+
    '<div class="rb-sc r" id="rfbScR" aria-label="Red alliance score">0</div><div class="rb-al r" role="group" aria-label="Red alliance"><span class="rb-name">Red<span class="w"> alliance</span></span><span class="rb-teams" id="rfbTeamsR"></span></div></div>'+
    // outer box first on the blue side and last on the red side, as on the broadcast
    '<div class="rb-ends b" role="group" aria-label="Blue ranking-point progress">'+end('rfbLvB','lv')+end('rfbRpB','rp')+'</div>'+
    '<div class="rb-ends r" role="group" aria-label="Red ranking-point progress">'+end('rfbRpR','rp')+end('rfbLvR','lv')+'</div>';
  document.body.appendChild(b);document.body.classList.add('rb-on');
  return REEF_HUD={board:b,bkey:'',h:0};}
// the strip's match name and phase (the broadcast's "Final 2" line): practice matches are the only kind in the trainer
function reefBoardPhase(){if(!match.on)return 'Free drive · practice points';const n='Practice match · ';if(match.over)return n+'Final';const p=match.phase;
  return n+(p==='auto'?'Auto':p==='delay'?'Auto scoring':p==='teleop'?(match.t<=20?'Endgame':'Teleop'):'Final scoring');}
function reefBoard(H,T){const b=H.board,sc={blue:match.on?GAME.score.blue:reefPracticePts('blue',T),red:match.on?GAME.score.red:reefPracticePts('red',T)},
    clock=match.on?fmtClock(reefClock()):'0:00',phase=reefBoardPhase(),endgame=match.on&&!match.over&&match.phase==='teleop'&&match.t<=20,
    teams={blue:allianceTeams('blue').map(String),red:allianceTeams('red').map(String)},me=String((RP&&RP.team)||S.team||''),
    session=typeof SPLIT!=='undefined'&&SPLIT?(SPLIT.online?'Online':'Split screen'):'Singleplayer';
  // end boxes: coral levels complete (0-4) and, in a match, the bonus RPs earned so far (Auto + Coral + Barge)
  const rp={blue:reefRP('blue',T),red:reefRP('red',T)},need=rp.blue.coop?3:4,ends={};
  for(const al of ['blue','red']){const r=rp[al];ends[al]={lv:r.levels,rp:match.on?(r.auto?1:0)+(r.coral?1:0)+(r.barge?1:0):null};}
  const key=[sc.blue,sc.red,clock,phase,endgame,teams.blue,teams.red,me,session,need,ends.blue.lv,ends.blue.rp,ends.red.lv,ends.red.rp].join('|');if(key===H.bkey)return;H.bkey=key;
  const set=(id,v)=>{const e=$(id);if(e.textContent!==v)e.textContent=v;};
  for(const [al,id] of [['blue','rfbScB'],['red','rfbScR']]){const v=String(sc[al]);set(id,v);$(id).dataset.digits=String(Math.min(4,v.length));}
  set('rfbClock',clock);set('rfbPhase',phase);$('rfbPhase').classList.toggle('e',endgame);set('rfbSession',session);
  for(const [al,id] of [['blue','rfbTeamsB'],['red','rfbTeamsR']]){const row=$(id),L=teams[al].filter(Boolean);row.replaceChildren();
    if(!L.length){const s=document.createElement('span');s.className='none';s.textContent='No robots';row.appendChild(s);continue;}
    for(const n of L){const s=document.createElement('span');s.textContent=n;if(n===me)s.className='me';row.appendChild(s);}}
  for(const [al,c] of [['blue','B'],['red','R']]){const E=ends[al],Al=al==='blue'?'Blue':'Red',lv=$('rfbLv'+c),rq=$('rfbRp'+c),
      lvT=`${Al} coral levels complete: ${E.lv} of 4 (Coral RP at ${need})`,rpT=E.rp===null?`${Al} bonus ranking points: in a match only`:`${Al} bonus ranking points earned: ${E.rp} of 3 (Auto, Coral, Barge)`;
    lv.querySelector('.rb-n').textContent=String(E.lv);lv.setAttribute('aria-label',lvT);lv.title=lvT;
    rq.querySelector('.rb-n').textContent=E.rp===null?'–':String(E.rp);rq.setAttribute('aria-label',rpT);rq.title=rpT;}
  const h=Math.round(b.getBoundingClientRect().height);if(h&&h!==H.h){H.h=h;document.body.style.setProperty('--bch',h+'px');}}
function reefHud(){reefBoard(reefHudEl(),reefTally());}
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
