// REEFSCAPE M3 superstructure, node vm (no browser): the setpoint state machine row by row, the 2910 joints (stow -> L4 front
// in 0.8 s within the speed caps), the wrist's no-wrap path, release gated on the coral's state (not the joints), and
// nothing moving while disabled.   node tests/reef_ss.test.mjs
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const rd=f=>fs.readFileSync(new URL('../src/games/reefscape/'+f,import.meta.url),'utf8');
const L=17.5482,W=8.0517,fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const mk5n={key:'mk5n',name:'MK5n drive base',team:null,model:'mk5n_base',mass:55,moi:5.5,kind:'none'};
const g=vm.createContext({Math,console,L,W,FM:'reefscape',window:{},ROBOTS:{mk5n},SPLIT:null,CUR:null,piecesOn:true,ALGAE_R:0.2032,CORAL_LEN:0.3016,CORAL_R:0.05715,
  REEF:{D:{reef:{blue:{centre:[4.2848,0]},red:{centre:[-4.2848,0]}}},fx:c=>L/2-c[0],fy:c=>W/2-c[1],vol:null},
  REEFP:{pieces:[],stations:[],pool:{blue:0,red:0},seed:1},reefRand:()=>0.5,reefPiecesDirty:()=>{},rumble:()=>{},
  S:{alliance:'blue'},battery:{brown:false},stick:{rb:0},ownAl:()=>'blue',kbCode:()=>null,kdA:()=>false});
vm.runInContext(rd('controls.js')+rd('robots.js')+rd('superstructure.js')+`
  var EN=true;function robotsEnabled(){return EN;}
  var RP=reefRobots()['2910r'];var RS={want:false,shoot:false};
  var player={x:3,y:W/2,th:Math.PI,vx:0,vy:0,w:0,hx:0.4255,hy:0.4255,req:{type:'field',vx:1,vy:0,w:0}};
  this.api={reset(){reefSSReset();},get ss(){return RS.ss;},RS,player,setEn(v){EN=v;},stick,REEF_BTN,REEFP,
    tick(bits,{want=false,shoot=false}={}){stick.rb=bits;RS.want=want;RS.shoot=shoot;reefControl(0.02);for(let i=0;i<5;i++)reefSSPhysAll(0.004);},
    phys(s){for(let i=0;i<Math.round(s/0.004);i++)reefSSPhysAll(0.004);},give:k=>reefGive(k),wristErr:reefWristErr,view:()=>reefSSView(RS.ss),sp:RP.ss.sp};`,g);
const A=g.api,B=A.REEF_BTN,IN=0.0254;
const press=(bit,o)=>{A.tick(bit,o);A.tick(0,o);};
// ---- state machine rows (spec 2.4) ----
A.reset();ok(A.ss.sp==='stow','starts at stow');
A.give('coral');press(B.L4);ok(A.ss.sp==='l4','coral + L4 -> l4 (got '+A.ss.sp+')');press(B.L4);ok(A.ss.sp==='stow','L4 again -> stow');
A.reset();press(B.L2);ok(A.ss.sp==='lowAlgae','empty L2 -> lowAlgae');press(B.L2);ok(A.ss.sp==='stow','L2 again -> stow');
A.reset();press(B.L3);ok(A.ss.sp==='highAlgae','empty L3 -> highAlgae');
A.reset();A.give('algae');press(B.L1);ok(A.ss.sp==='processor','algae + L1 -> processor');
A.reset();A.give('algae');press(B.L4);ok(A.ss.sp==='barge','algae + L4 -> barge');
A.reset();press(B.L4);ok(A.ss.sp==='stow','empty L4 does nothing');
A.reset();press(B.MODE);ok(A.ss.mode==='algae','MODE -> algae mode');press(B.L1);ok(A.ss.sp==='stack','algae mode, L1 at stow -> stack');
A.reset();A.give('coral');press(B.IMODE);ok(A.ss.imode==='normal','IMODE ignored while holding coral');
A.reset();press(B.IMODE);ok(A.ss.imode==='l1','IMODE toggles when empty');
A.reset();press(B.CLIMB);ok(A.ss.sp==='climb','CLIMB at stow -> climb');A.tick(B.STOW);ok(A.ss.sp==='climb','Stow ignored in climb');A.tick(0);
press(B.L2);ok(A.ss.sp==='climb','levels ignored in climb');press(B.CLIMB);ok(A.ss.sp==='climbed','CLIMB again -> climbed');press(B.CLIMB);ok(A.ss.sp==='stow','and again -> stow');
A.reset();press(B.CLIMB|B.STOW);ok(A.ss.sp==='climb','CLIMB+STOW in one press at stow -> climb (D-pad down)');
A.reset();press(B.MODE|B.MOD);ok(A.ss.mode==='coral','MOD blocks MODE');press(B.CLIMB|B.MOD);ok(A.ss.sp==='stow','MOD blocks CLIMB');
A.reset();A.tick(0,{want:true});ok(A.ss.sp==='intake'&&A.ss.ia,'intake held -> intake');A.tick(0,{want:false});ok(A.ss.sp==='stow'&&!A.ss.ia,'intake released -> stow');
A.reset();press(B.L2);A.tick(0,{want:true});ok(A.ss.sp==='lowAlgae','intake at lowAlgae keeps the pose');
A.reset();A.give('coral');press(B.L3);press(0,{shoot:true});ok(A.ss.sp==='place'&&A.ss.last==='l3','Place keeps the level');
// facing: blue robot at x 3 facing the blue wall (th = pi) faces its reef (centre x = L/2 - 4.28 = 4.49)? no: reef is ahead in +x
A.reset();A.player.th=0;A.give('coral');press(B.L2);ok(A.ss.face===1&&A.ss.pose==='l2F','facing the reef -> front pose ('+A.ss.pose+')');
A.reset();A.player.th=Math.PI;A.give('coral');press(B.L2);ok(A.ss.face===-1&&A.ss.pose==='l2B','back to the reef -> back pose ('+A.ss.pose+')');
A.player.th=0;
// ---- joints: stow -> L4 front with coral, within 0.8 s, speed caps ----
A.reset();A.give('coral');A.tick(B.L4);A.tick(0);let pa=0,pe=0;const t0=0.04;
for(let k=0;k<Math.round((0.8-t0)/0.004);k++){A.phys(0.004);pa=Math.max(pa,Math.abs(A.ss.v.arm));pe=Math.max(pe,Math.abs(A.ss.v.e1+A.ss.v.e2));}
const sp=A.sp.l4F,j=A.ss.j;
ok(Math.abs(j.arm-sp[0])<1&&Math.abs(j.wrist-sp[1])<1&&Math.abs(j.e1+j.e2-sp[2]*IN)<0.5*IN,`stow -> L4F in 0.8 s: arm ${j.arm.toFixed(2)}/${sp[0]} wrist ${j.wrist.toFixed(2)}/${sp[1]} ext ${((j.e1+j.e2)/IN).toFixed(2)}/${sp[2]} in`);
ok(pa<=3.9+1e-9&&pe<=3.96+1e-9,`speed caps: arm ${pa.toFixed(3)} rad/s, carriage ${pe.toFixed(3)} m/s`);
// ---- wrist path 0 -> -165 -> 194 never passes -30 (mod 360) ----
A.reset();let crossed=false,prev=A.ss.j.wrist;const passes=(a,b)=>{const lo=Math.min(a,b),hi=Math.max(a,b),k=Math.ceil((lo+30)/360);return -30+360*k>lo&&-30+360*k<hi;};
const tp=b=>{for(const x of [b,0]){A.tick(x);if(passes(prev,A.ss.j.wrist))crossed=true;prev=A.ss.j.wrist;}};
tp(B.L2);for(let k=0;k<400;k++){A.phys(0.004);if(passes(prev,A.ss.j.wrist))crossed=true;prev=A.ss.j.wrist;}
const w1=A.ss.j.wrist;tp(B.L2);tp(B.L3);for(let k=0;k<400;k++){A.phys(0.004);if(passes(prev,A.ss.j.wrist))crossed=true;prev=A.ss.j.wrist;}
const cd=(a,b)=>Math.abs(((a-b)%360+540)%360-180);
ok(!crossed&&cd(w1,-165)<1&&cd(A.ss.j.wrist,194)<1,`wrist 0 -> -165 -> 194 avoids -30: ${w1.toFixed(1)}, ${A.ss.j.wrist.toFixed(1)}`);
ok(A.wristErr(0,-165,-30)===195&&A.wristErr(10,20,-30)===10,'no-wrap error: 0 -> -165 goes the long way (+195)');
// ---- place mid-motion: release when the coral reaches its state, before the joints arrive; exactly once ----
A.reset();const ci=A.give('coral');A.tick(B.L4);A.tick(0);A.tick(0,{shoot:true});let rel=-1,rels=0,atSp=false,t=0.06;
for(let k=0;k<200;k++){const was=A.REEFP.pieces[ci].st;A.phys(0.004);t+=0.004;if(was==='held'&&A.REEFP.pieces[ci].st==='air'){rels++;if(rel<0){rel=t;atSp=A.view().u>0.98;}}if(A.REEFP.pieces[ci].st==='air')A.REEFP.pieces[ci].st='floor';}
const need=A.ss.esNeed;ok(rels===1&&rel>0&&rel<0.4&&!atSp,`early Place: released once at ${rel.toFixed(3)} s (state needs ${need.toFixed(3)} s), arm not yet there`);
// ---- disabled: joints frozen ----
A.reset();A.give('coral');A.tick(B.L4);A.tick(0);A.phys(0.1);A.setEn(false);const j0=JSON.stringify(A.ss.j);A.phys(1);A.tick(B.L2);ok(JSON.stringify(A.ss.j)===j0&&A.ss.sp==='l4','disabled: joints and setpoint do not change over 1 s');A.setEn(true);
// ---- drive multiplier at barge ----
A.reset();A.give('algae');press(B.L4);A.player.req={type:'field',vx:2,vy:1,w:1};g.reefControl(0.02);ok(Math.abs(A.player.req.vx-1.6)<1e-9&&A.player.req.w===1,'barge: translation x0.8, rotation unchanged');
for(const f of fails)console.log('FAIL',f);
console.log(fails.length?'FAIL':'PASS','reef_ss.test: state machine, joints, wrist no-wrap, release gate ERRORS []');process.exit(fails.length?1:0);
