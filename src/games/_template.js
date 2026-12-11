/* =========================================================================
   TEMPLATE for a new game mode (docs/GAME_MODES.md). Copy to src/games/<id>.js (e.g. rr25.js for 2025 REEFSCAPE),
   rename every xx prefix to your own and fill in what the game needs. build.py leaves out files starting with _, so
   this one never ships; tests/gamemodes.test.mjs still checks that it registers cleanly.
   Units and axes as everywhere in the sim: metres, seconds, radians; x from the blue alliance wall, y to the blue
   drivers' left. A red point is (L - x, y) on a mirrored field (2023) or (L - x, W - y) on a rotated one (2026).
   ========================================================================= */
/* robots: a generic profile per robot, shaped like the ROBOTS entries (this base is the MK5n swerve model; for tank drive
   and a drawn mechanism see CU_ROBOTS in cu23.js) */
const XX_BASE={team:null,noNet:true,model:'mk5n_base',cgH:0.25,belly:0.038,bumperBottom:0.03,kind:'none',height:0.9,mass:55,moi:6.2};
const XX_ROBOTS={xxBase:Object.assign({},XX_BASE,{key:'xxBase',name:'Drive base'})};
const XX_INFO={xxBase:{generic:true,num:'Base',name:'Drive base',loc:'Generic robot',tags:['Generic'],about:'A swerve base with no mechanism.'}};
/* live state, reset by xxReset (pieces, the match's scoring) */
const XX={pieces:[],score:0};
function xxReset(){XX.pieces=[];XX.score=0;}
/* the match: 15 s auto, then 2:15 teleop (match.t counts down; matchTick is called at 50 Hz while a match runs) */
function xxMatchStart(){match.t=15;match.phase='auto';xxReset();}
function xxMatchTick(dt){match.t-=dt;if(match.t>0)return;
  if(match.phase==='auto'){match.phase='teleop';match.t=135;return;}
  match.over=true;match.on=false;GAME.score[ownAl()]=XX.score;}
function xxPhaseLabel(){return match.phase==='auto'?'Auto':'Teleop';}
function xxInfoHTML(){return '<h2>Template game</h2><p>Drive the field. Score: '+XX.score+'</p>';}
registerGame({id:'xx',title:'TEMPLATE GAME',short:'Template game',robots:XX_ROBOTS,info:XX_INFO,defaultRobot:'xxBase',
  blockedScreens:['online','multi','multiplayer','drills','autos','replays','rimport'],
  matchLabel:'Practice match · 2:30',startNote:'You start at the station you pick.',
  reset:xxReset,matchStart:xxMatchStart,matchTick:xxMatchTick,phaseLabel:xxPhaseLabel,infoHTML:xxInfoHTML});
