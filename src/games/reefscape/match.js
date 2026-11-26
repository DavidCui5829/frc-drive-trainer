/* =========================================================================
   REEFSCAPE practice match (M3): AUTO 0:15, 3 s for AUTO scoring with robots disabled, TELEOP 2:15, then 3 s of final
   scoring (pieces in flight still count) before the cages are judged. Points and ranking points from the 2025 game manual
   (Table 6-2; RP thresholds 5/14 at regionals and districts, 7/16 at the Championship, Team Updates 18 and 21).
   Only deep cages exist in this trainer (no shallow climb). Fouls are not simulated.
   ========================================================================= */
const REEF_PTS={auto:{L1:3,L2:4,L3:6,L4:7,net:4,proc:6,leave:3},tele:{L1:2,L2:3,L3:4,L4:5,net:4,proc:6},park:2,deep:12};
const REEF_RPS={regional:{coral:5,barge:14},champs:{coral:7,barge:16}};
// per driver slot: LEAVE, PARK, DEEP CAGE (1 or 0) and the slot's alliance; judged bits 1 leave, 2 park, 4 deep
const REEF_GAME={leave:{},park:{},deep:{},al:{},judged:0,final:null};
const REEF_KINDS=['L1','L2','L3','L4','net','proc'];
function reefGameReset(){for(const k of ['leave','park','deep','al'])for(const s in REEF_GAME[k])delete REEF_GAME[k][s];REEF_GAME.judged=0;REEF_GAME.final=null;}
// every driver on the field (drive bases too): fn(bot, alliance, slot, superstructure state or null)
function reefDrivers(fn){if(SPLIT){const cur=CUR;for(const c of SPLIT.c){if(c.ghost)continue;useCtx(c);fn(player,S.alliance==='red'?'red':'blue',c.i|0,RS.ss);}useCtx(cur||SPLIT.c[0]);}
  else fn(player,ownAl(),0,RS.ss);}
function reefMatchStart(){reefGameReset();match.ph=0;reefDrivers((b,al,slot)=>{REEF_GAME.al[slot]=al;});reefUpdateScore();toast('Auto · 0:15');}
// LEAVE: at the end of AUTO the bumpers no longer overlap the alliance's ROBOT STARTING LINE
function reefJudgeLeave(){const V=REEF.vol;reefDrivers((b,al,slot)=>{const Ln=V.line[al];REEF_GAME.al[slot]=al;REEF_GAME.leave[slot]=Math.abs(b.x-Ln.mid)>extX(b.th,b)+Ln.half?1:0;});REEF_GAME.judged|=1;}
const reefInZone=(b,Z)=>{const ex=extX(b.th,b),ey=extY(b.th,b);return b.x+ex>Z.x0&&b.x-ex<Z.x1&&b.y+ey>Z.y0&&b.y-ey<Z.y1;};
// PARK at 0:00: the robot overlaps its alliance's BARGE ZONE (a DEEP CAGE 3 s later replaces it; a robot that pressed climb but
// never hung still parks)
function reefJudgePark(){const V=REEF.vol;reefDrivers((b,al,slot,ss)=>{REEF_GAME.al[slot]=al;REEF_GAME.park[slot]=reefInZone(b,V.bargeZone[al])?1:0;});REEF_GAME.judged|=2;}
// DEEP CAGE 3 s later: hanging from one of the alliance's own cages, off the carpet; it replaces PARK
function reefJudgeDeep(){const V=REEF.vol;reefDrivers((b,al,slot,ss)=>{const C=ss&&ss.climb,pr=RP.ss;
  const on=!!(C&&C.ph==='climbed'&&C.cage>=0&&V.cage[C.cage].al===al&&pr&&pr.climb&&C.lift>=0.9*pr.climb.lift);REEF_GAME.deep[slot]=on?1:0;if(on)REEF_GAME.park[slot]=0;});REEF_GAME.judged|=4;}
// match.t has just gone down by dt (matchTick). Each phase starts from what is left of the last (no lost ticks), and a
// phase ends within a micro-second of 0 (sums of 0.02 do not land exactly on it)
const REEF_T_EPS=1e-6;
function reefMatchTick(dt){const m=match;
  if(m.phase==='auto'){if(m.t<=REEF_T_EPS){reefJudgeLeave();m.phase='delay';m.t+=3;matchSnd(['a_end','a_resume']);}}
  else if(m.phase==='delay'){if(m.t<=REEF_T_EPS){reefFreezeAuto();m.phase='teleop';m.t+=135;m.ph=0;}}
  else if(m.phase==='teleop'){if(!m.ph&&m.t<=20+REEF_T_EPS){m.ph=1;matchSnd(['a_warning']);}   // a cue only: the 2025 manual has no endgame window
    if(m.t<=REEF_T_EPS){reefJudgePark();m.post=3+m.t;m.t=0;m.phase='post';matchSnd(['a_end']);}}
  else if(m.phase==='post'){m.t=0;m.post-=dt;if(m.post<=REEF_T_EPS){reefJudgeDeep();m.over=true;m.phase='over';reefUpdateScore();REEF_GAME.final=reefSummary();matchSnd(['a_result']);finishMatchEffects();return;}}
  reefUpdateScore();}
// match points for an alliance from a tally (reefTally) plus the robots' LEAVE / PARK / DEEP CAGE
function reefRobotPts(al){const G=REEF_GAME,o={leave:0,park:0,deep:0};for(const s in G.al){if(G.al[s]!==al)continue;o.leave+=(G.leave[s]|0)*REEF_PTS.auto.leave;o.park+=(G.park[s]|0)*REEF_PTS.park;o.deep+=(G.deep[s]|0)*REEF_PTS.deep;}return o;}
function reefPiecePts(A){let s=0;for(const k of REEF_KINDS)s+=A.a[k]*REEF_PTS.auto[k]+A.t[k]*REEF_PTS.tele[k];return s;}
function reefPoints(al,T){const r=reefRobotPts(al);return reefPiecePts(T[al])+r.leave+r.park+r.deep;}
// free drive: what the scored pieces would be worth in TELEOP (practice)
function reefPracticePts(al,T){const A=T[al];let s=0;for(const k of REEF_KINDS)s+=(A.a[k]+A.t[k])*REEF_PTS.tele[k];return s;}
function reefUpdateScore(){const T=reefTally();GAME.score.blue=reefPoints('blue',T);GAME.score.red=reefPoints('red',T);return T;}
const reefRpSet=()=>REEF_RPS[S.reefRpSet==='champs'?'champs':'regional'];
// ranking points (shown on the results; not ranked anywhere)
function reefRP(al,T){T=T||reefTally();const R=reefRpSet(),A=T[al],o=al==='blue'?'red':'blue',G=REEF_GAME;
  const coop=T.blue.procN>=2&&T.red.procN>=2;let lv=0;for(const k of ['L1','L2','L3','L4'])if(A.n[k]>=R.coral)lv++;
  let robots=0,left=0;for(const s in G.al)if(G.al[s]===al){robots++;left+=G.leave[s]|0;}
  const autoCoral=A.a.L1+A.a.L2+A.a.L3+A.a.L4,rp=reefRobotPts(al),me=reefPoints(al,T),them=reefPoints(o,T);
  const r={auto:robots>0&&left===robots&&autoCoral>=1,coral:lv>=(coop?3:4),barge:rp.park+rp.deep>=R.barge,coop,win:me>them?3:me===them?1:0,levels:lv};
  r.total=(r.auto?1:0)+(r.coral?1:0)+(r.barge?1:0)+r.win;return r;}
function reefSummary(){const T=reefTally(),out={pts:{},rp:{},counts:T,robot:{},rows:[]};
  for(const al of ['blue','red']){out.pts[al]=reefPoints(al,T);out.rp[al]=reefRP(al,T);out.robot[al]=reefRobotPts(al);}
  const A=k=>al=>T[al].a[k],Tt=k=>al=>T[al].t[k];
  out.rows=[['Auto'],['Leave',al=>out.robot[al].leave/REEF_PTS.auto.leave],['Coral L1',A('L1')],['Coral L2',A('L2')],['Coral L3',A('L3')],['Coral L4',A('L4')],['Processor',A('proc')],['Net',A('net')],
    ['Teleop'],['Coral L1',Tt('L1')],['Coral L2',Tt('L2')],['Coral L3',Tt('L3')],['Coral L4',Tt('L4')],['Processor',Tt('proc')],['Net',Tt('net')],
    ['End of match'],['Park',al=>out.robot[al].park/REEF_PTS.park],['Deep cage',al=>out.robot[al].deep/REEF_PTS.deep]];
  return out;}
function reefClock(){if(!match.on)return 0;const p=match.phase;return p==='auto'?135+Math.max(0,match.t):p==='delay'?135:p==='teleop'?Math.max(0,match.t):0;}
function reefPhaseLabel(){if(!match.on)return 'Free drive';if(match.over)return 'Match over';const p=match.phase;
  return p==='auto'?'Auto '+fmtClock(Math.max(0,match.t)):p==='delay'?'Auto scoring':p==='teleop'?(match.t<=20?'Endgame '+fmtClock(Math.max(0,match.t)):'Teleop'):'Final scoring';}
