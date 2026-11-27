/* =========================================================================
   REEFSCAPE controls (M3): MoSimulator's key layout for the superstructure, stored apart from REBUILT's keys
   (S.keysReef, read through KEYDEF_A / KEYS_K in sim_src.html), so rebinding on one game never moves the other's keys.
   Superstructure buttons reach the sim as level bits in stick.rb; rising edges are found inside the sim (superstructure.js),
   so a rollback replays them. A key tapped between two 50 Hz polls is latched so it is not lost.
   ========================================================================= */
const REEF_BTN={L1:1,L2:2,L3:4,L4:8,STOW:16,CLIMB:32,MODE:64,IMODE:128,SPECIAL:256,MOD:512,PLACE:1024,ALIGNL:2048,ALIGNR:4096};
const REEF_KEYDEF={fwd:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',rotL:'KeyJ',rotR:'KeyL',intake:'ShiftLeft',shoot:'KeyK',eject:null,retract:null,
  brake:'KeyX',slow:'KeyB',seed:'KeyF',reset:'KeyR',view:'Space',flip:'KeyN',pause:'KeyT',hideUI:'KeyY',
  rL1:'KeyU',rL2:'KeyI',rL3:'KeyO',rL4:'KeyP',rStow:'KeyZ',rClimb:'KeyC',rMode:'Semicolon',rIMode:'Quote',rSpecial:'KeyV',alignL:'KeyQ',alignR:'KeyE'};
const REEF_KEYLAB=[['Driving'],['fwd','Drive forward'],['back','Drive backward'],['left','Drive left'],['right','Drive right'],['rotL','Turn left'],['rotR','Turn right'],['slow','Slow (half speed, hold)'],['brake','X-brake (hold)'],['alignL','Auto-align left (hold)'],['alignR','Auto-align right (hold)'],
  ['Mechanisms'],['intake','Intake (hold)'],['shoot','Place'],['rL1','L1 · processor · algae on a mark'],['rL2','L2 · low reef algae'],['rL3','L3 · high reef algae'],['rL4','L4 · net'],
  ['rStow','Stow (hold)'],['rClimb','Climb: deploy, climb, stow'],['rMode','Coral / algae mode'],['rIMode','L1 intake mode (no coral held)'],['rSpecial','Coral station mode'],
  ['Sim'],['seed','Reset heading'],['reset','Reset (restarts a running match)'],['view','Change view'],['flip','Chase view: turn 180° (driving turns with it)'],['pause','Pause'],['hideUI','Hide the on-screen panels']];
const REEF_PADMAP=[['Left stick','Drive'],['Right stick','Rotate']];   // the sticks are fixed; every button below is rebindable
// controller buttons (standard mapping: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Back, 9 Start, 10/11 stick presses, 12-15 D-pad),
// stored in S.padReef. Two actions may share a button: Stow and Climb both sit on D-pad down, and the robot's state decides.
// LB / RB hold auto-align left / right (autoalign.js); Q / E on the keyboard.
const REEF_PADDEF={alignL:4,alignR:5,intake:6,shoot:7,rL4:3,rL3:2,rL2:1,rL1:0,rStow:13,rClimb:13,rSpecial:15,rMode:12,rIMode:14,view:11,seed:10,pause:8,reset:9,brake:null};
const REEF_PADLAB=[['Mechanisms'],['intake','Intake (hold)'],['shoot','Place'],['rL4','L4 · net'],['rL3','L3 · high reef algae'],['rL2','L2 · low reef algae'],['rL1','L1 · processor · algae on a mark'],
  ['rStow','Stow (hold)'],['rClimb','Climb: deploy, climb, stow'],['rSpecial','Coral station mode'],['rMode','Coral / algae mode'],['rIMode','L1 intake mode (no coral held)'],
  ['Driving'],['alignL','Auto-align left (hold)'],['alignR','Auto-align right (hold)'],['brake','X-brake (hold)'],['seed','Reset heading'],
  ['Sim'],['view','Change view (hold: blocks mode and climb)'],['pause','Pause menu'],['reset','Restart match / reset']];
const REEF_PADNAME=['A','B','X','Y','LB','RB','LT','RT','Back','Start','L-stick press','R-stick press','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','Home'];
const reefPadBtn=a=>{const m=S.padReef;return m&&Object.prototype.hasOwnProperty.call(m,a)?m[a]:REEF_PADDEF[a];};
const reefPadName=a=>{const i=reefPadBtn(a);return i==null?'—':REEF_PADNAME[i]||'Button '+i;};
const REEF_PADBIT=[['rL1',1],['rL2',2],['rL3',4],['rL4',8],['rStow',16],['rClimb',32],['rMode',64],['rIMode',128],['rSpecial',256],['view',512],['alignL',2048],['alignR',4096]];
let REEF_PCAP=null,REEF_PPREV=[],REEF_PHOLD=-1;   // REEF_PHOLD: the button just bound, ignored until it is let go
   // the action waiting for a controller button in Settings, and the buttons held when it started
// Settings: wait for a controller button for action a (or stop waiting); buttons already held then do not count
function reefPadWait(a){REEF_PCAP=REEF_PCAP===a?null:a;REEF_PPREV=(prevBtn||[]).slice();buildSettings();}
// is the button for action a held? (logical index: A/B/X/Y honour the Nintendo flip; triggers count past 30 %)
function reefPadHeld(gp,a){const i=reefPadBtn(a);if(i==null||!gp||REEF_PCAP)return false;const r=S.padFlip&&i<4?[1,0,3,2][i]:i,B=gp.buttons[r];if(r===REEF_PHOLD)return false;
  return !!B&&(B.pressed||(B.value||0)>0.3);}
// Settings is waiting for a button: the first newly pressed one is bound (returns true while capturing, so it drives nothing)
function reefPadCapture(gp){if(REEF_PHOLD>=0&&gp){const B=gp.buttons[REEF_PHOLD];if(!B||!(B.pressed||(B.value||0)>0.3))REEF_PHOLD=-1;}
  if(!REEF_PCAP)return false;if(!settingsOpen()){REEF_PCAP=null;return false;}if(!gp)return true;
  const now=gp.buttons.map(B=>!!B&&(B.pressed||(B.value||0)>0.5));   // own record: prevBtn is already this frame's by now
  for(let r=0;r<now.length&&r<17;r++)if(now[r]&&!REEF_PPREV[r]){const i=S.padFlip&&r<4?[1,0,3,2][r]:r;
    S.padReef=Object.assign({},S.padReef||{},{[REEF_PCAP]:i});REEF_PCAP=null;REEF_PHOLD=r;saveS();buildSettings();break;}
  REEF_PPREV=now;return true;}
function reefPadRows(){let h='',first=true;for(const [a,l] of REEF_PADLAB){if(!l){if(!first)h+=`</div><div class="sx-gh"><span>${esc(a)}</span></div><div class="sx-card">`;first=false;continue;}
  const sh=REEF_PADLAB.filter(([x,y])=>y&&x!==a&&reefPadBtn(a)!=null&&reefPadBtn(x)===reefPadBtn(a)).map(([,y])=>y.replace(/ \(.*\)$/,'').split(' · ')[0]);   // a button shared with other actions says so
  h+=`<div class="sx-row"><div class="sx-lab">${esc(l)}${sh.length?`<small> · same button as ${esc(sh.join(', '))}</small>`:''}</div><div class="sx-ctl"><button class="sx-key sx-pad${REEF_PCAP===a?' wait':''}" data-pact="${a}">${REEF_PCAP===a?'Press a controller button…':esc(reefPadName(a))}</button></div></div>`;}
  return h;}
const REEF_KEYBIT=[['rL1',1],['rL2',2],['rL3',4],['rL4',8],['rStow',16],['rClimb',32],['rMode',64],['rIMode',128],['rSpecial',256],['shoot',1024]];
const REEF_KEYHOLD=[['alignL',2048],['alignR',4096]];   // auto-align: held keys only (a tap is not latched, so no one-tick lurch)
let REEF_TAP=0;
// a key went down: remember it until the next poll (a 10 ms tap between two 20 ms polls still counts)
function reefKeyLatch(code){for(const [a,bit] of REEF_KEYBIT)if(code&&code===kbCode(a))REEF_TAP|=bit;}
// level bits for this 50 Hz tick: keys held, latched taps, controller buttons (A/B/X/Y honour the Nintendo flip)
function reefPoll(gp){if(window.__reefIn){REEF_TAP=0;return window.__reefIn()|0;}
  let b=REEF_TAP;REEF_TAP=0;for(const [a,bit] of REEF_KEYBIT)if(kdA(a))b|=bit;for(const [a,bit] of REEF_KEYHOLD)if(kdA(a))b|=bit;
  if(gp)for(const [a,bit] of REEF_PADBIT)if(reefPadHeld(gp,a))b|=bit;
  return b;}
// one-press controller actions on REEFSCAPE (A/B/X/Y and the D-pad belong to the superstructure)
function reefPadEdges(edge){if(REEF_PCAP)return;const e=a=>{const i=reefPadBtn(a);return i!=null&&(S.padFlip&&i<4?[1,0,3,2][i]:i)!==REEF_PHOLD&&edge(i);};if(e('reset'))fullReset();if(e('pause'))openPause();if(e('view'))cycleCam();if(e('seed'))seed();}
function reefKeyHints(){const n=a=>esc(keyName(kbCode(a))),mv=['fwd','left','back','right'].map(a=>keyName(kbCode(a))),mvs=mv.every(x=>x.length===1)?mv.join(''):mv.join(' ');
  const base=`<b>${esc(mvs)}</b> drive · <b>${n('rotL')}/${n('rotR')}</b> turn · <b>${n('intake')}</b> intake · <b>${n('shoot')}</b> place`;
  const climb=RP&&RP.ss&&!RP.ss.climb?'':` · <b>${n('rClimb')}</b> climb`;   // no climber (9128): no climb key to show
  $('hintKeys').innerHTML=`Keys: ${base} · <b>${n('rL1')} ${n('rL2')} ${n('rL3')} ${n('rL4')}</b> L1–L4 · <b>${n('rStow')}</b> stow${climb} · <b>${n('rMode')}</b> coral/algae · <b>${n('rSpecial')}</b> station mode · <b>${n('brake')}</b> brake · <b>${n('slow')}</b> slow · <b>${n('alignL')}/${n('alignR')}</b> auto-align (hold) · <b>${n('seed')}</b> heading · <b>${n('reset')}</b> reset · <b>${n('view')}</b> view · <b>${n('pause')}</b> pause · <b>Esc</b> pause menu`;
  $('hintMin').innerHTML=`${base} · <b>${n('rL1')}–${n('rL4')}</b> levels · <b>Esc</b> pause · <b>H</b> all controls`;}
// Settings on a REEFSCAPE page (SCHEMA is edited in place once; FM never changes on a page). The field row stays: it reads
// out the game. Not in DEFAULTS, so REBUILT's saved settings keep their shape.
function reefSchema(SC){const drop=new Set(['robot','autoMode','fuelCount','autoAlign','tol']);
  const ri=SC.findIndex(f=>f.k==='robot');
  const robot={k:'reefRobot',l:'Robot',t:'select',o:[['2910r','2910 · telescoping arm with a wrist (placeholder arm)'],['9128r','9128 · elevator and arm, scores over the back, no climber (placeholder arm)'],['mk5n','MK5n drive base only']],rebuild:9,
    hint:'2910 drives, moves and climbs with the numbers from its own 2025 robot code and its CAD; 9128 uses the poses from its team CAD.'};
  for(let i=SC.length-1;i>=0;i--)if(drop.has(SC[i].k))SC.splice(i,1);
  SC.splice(ri<0?1:ri,0,robot);
  const mi=SC.findIndex(f=>f.g==='Match');
  SC.splice(mi+1,0,{k:'reefRpSet',l:'Ranking point thresholds',t:'select',o:[['regional','Regional / district · coral 5 per level, barge 14'],['champs','Championship · coral 7 per level, barge 16']],hint:'Shown on the results screen (2025 manual, Team Updates 18 and 21).'},
    {k:'reefStationStart',l:'Start in coral station mode',t:'check',hint:'Station mode: hold intake at your own coral station and the human player feeds you directly.'});
  return SC;}
