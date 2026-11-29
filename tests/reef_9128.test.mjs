// REEFSCAPE M4, node vm (no browser): the 9128 profile. Its setpoints are the block-CAD values from
// cad/robots/9128-reefscape/setpoints.json (arm = 270 - block angle, extension = carriage rise), every pose is reached,
// rear poses when the back faces the REEF and the forward poses when the front does, L3 forward raises above 0.58 m before
// the arm swings and lowers afterwards (and comes back the same way), CLIMB does nothing, no wrist moves, a place waits
// for the pose, and 2910 is unchanged by the new optional profile parts.   node tests/reef_9128.test.mjs
import fs from 'node:fs';import vm from 'node:vm';
const rd=f=>fs.readFileSync(new URL('../src/games/reefscape/'+f,import.meta.url),'utf8');
const CAD=JSON.parse(fs.readFileSync(new URL('../cad/robots/9128-reefscape/setpoints.json',import.meta.url),'utf8'));
const L=17.5482,W=8.0517,fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const mk5n={key:'mk5n',name:'MK5n drive base',team:null,model:'mk5n_base',mass:55,moi:5.5,kind:'none'};
const g=vm.createContext({Math,console,L,W,FM:'reefscape',window:{},ROBOTS:{mk5n},SPLIT:null,CUR:null,piecesOn:true,ALGAE_R:0.2032,CORAL_LEN:0.3016,CORAL_R:0.05715,
  REEF:{D:{reef:{blue:{centre:[4.2848,0]},red:{centre:[-4.2848,0]}}},fx:c=>L/2-c[0],fy:c=>W/2-c[1],
    // the algae side's targets (AS2): the reef centres and the processor openings (field.js reefVolInit, CAD values)
    vol:{reefC:{blue:[L/2-4.2848,W/2],red:[L/2+4.2848,W/2]},proc:{blue:{x:L/2-2.7867,y:W/2-4.0248},red:{x:L/2+2.7867,y:W/2+4.0248}}}},
  REEFP:{pieces:[],stations:[],pool:{blue:0,red:0},seed:1},reefRand:()=>0.5,reefPiecesDirty:()=>{},rumble:()=>{},
  S:{alliance:'blue'},battery:{brown:false},stick:{rb:0},ownAl:()=>'blue',kbCode:()=>null,kdA:()=>false});
vm.runInContext(rd('controls.js')+rd('robots.js')+rd('superstructure.js')+rd('mechcollide.js')+`
  var EN=true;function robotsEnabled(){return EN;}
  var BOTS=reefRobots(),RP=BOTS['9128r'];var RS={want:false,shoot:false};
  var player={x:3,y:W/2,th:Math.PI,vx:0,vy:0,w:0,hx:0.4255,hy:0.4255,req:{type:'field',vx:1,vy:0,w:0}};
  this.api={reset(){reefSSReset();},use(k){RP=BOTS[k];reefSSReset();},get ss(){return RS.ss;},RS,player,stick,REEF_BTN,REEFP,REEF_SS,REEF_ROSTER,REEF_RINFO,
    tick(bits,{want=false,shoot=false}={}){stick.rb=bits;RS.want=want;RS.shoot=shoot;reefControl(0.02);for(let i=0;i<5;i++)reefSSPhysAll(0.004);},
    step(){reefSSPhysAll(0.004);},joints(dt){reefJoints(RS.ss,RP.ss,dt);},give:k=>reefGive(k),view:()=>reefSSView(RS.ss),hold:()=>reefHoldLocal(player,RS.ss,{}),poseName:sp=>reefPoseName(RS.ss,sp)};`,g);
const A=g.api,B=A.REEF_BTN,IN=0.0254,P=A.REEF_SS['9128r'],P2910=A.REEF_SS['2910r'];
const press=(bit,o)=>{A.tick(bit,o);A.tick(0,o);};
const ext=()=>A.ss.j.e1+A.ss.j.e2;
const settle=(s=3)=>{for(let k=0;k<s/0.02&&A.ss.u<0.995;k++)A.tick(0);for(let k=0;k<10;k++)A.tick(0);};
// ---- roster and profile shape ----
ok(A.REEF_ROSTER.join()==='2910r,9128r,mk5n','roster: 2910, 9128, MK5n ('+A.REEF_ROSTER+')');
ok(A.REEF_RINFO['9128r']&&A.REEF_RINFO['9128r'].num==='9128'&&/No climber/.test(A.REEF_RINFO['9128r'].tags.join()),'robot picker info for 9128 says no climber');
ok(JSON.stringify(P)===JSON.stringify(JSON.parse(JSON.stringify(P))),'9128 profile is data only (JSON-safe)');
ok(!P.joints.wrist&&!P.joints.climber&&!P.climb&&!P.sp.climb&&!P.sp.climbed,'9128 profile: no wrist joint, no climber, no climb poses');
// ---- setpoints are the CAD values (arm = 270 - block, extension = carriage rise), L4 included (RA39: every level's pose is
// the one just before placing); L4's drop poses are the RA1 solve through the CAD kinematics, so the held coral sits on
// the L4 seat with the bumper flush (arm level, carriage lowered); L2 / L3 drop the carriage 1.5 in ----
const SOLVED={};
const MAP={'Stow':'stow','Coral Ground Intake':'groundCoral','L1':'l1Vert','L2':'l2B','L3':'l3B','L4':'l4B','Algae Ground Intake':'groundAlgae','Net Scoring':'barge','L2 Forward':'l2F','L3 Forward':'l3F','L4 Forward':'l4F'};
const cadRows=[];
for(const [name,key] of Object.entries(MAP)){const c=CAD.poses[name];if(!c){fails.push('setpoints.json has no pose '+name);continue;}
  const want=[270-c.block.armRevolute_deg,c.elevator.carriageRise_m/IN],sp=P.sp[key];cadRows.push([name,key,sp,want.map(x=>+x.toFixed(3))]);
  const w=SOLVED[key]||want;
  ok(sp&&Math.abs(sp[0]-w[0])<0.01&&sp[1]===0&&Math.abs(sp[2]-w[1])<0.02,`${key} = ${SOLVED[key]?'solved (CAD '+name+' '+want.map(x=>x.toFixed(2))+')':'CAD '+name}: ${JSON.stringify(sp)} vs ${w}`);}
ok(JSON.stringify(P.sp.l4BDrop)==='[180,0,47.18]'&&JSON.stringify(P.sp.l4FDrop)==='[0,0,46.94]'&&!P.sp.l4BPlace,'L4 drop poses: the RA1 seat solve (no 2910-style l4BPlace, RA40) '+JSON.stringify([P.sp.l4BDrop,P.sp.l4FDrop]));
for(const k of ['l2B','l3B','l2F','l3F']){const a=P.sp[k],b=P.sp[k+'Drop'];ok(b&&b[0]===a[0]&&b[1]===0&&Math.abs(a[2]-b[2]-1.5)<1e-9,`${k}Drop: the carriage 1.5 in lower, the arm as at ${k} ${JSON.stringify([a,b])}`);}
// the solved L4 drop poses: held coral centre within 3 cm of the branch seat (0.10 m below the tip, 0.7796 m from the reef centre,
// robot centre 0.8317 + 0.438 m out) with the bumper flush and 1 cm off; upright like the branch
{const K=P.kin,seat={x:0.438+0.8317-0.7796,z:1.8287-0.10},f1=g.reefKinFK(K,P.sp.l4FDrop[0],0,P.sp.l4FDrop[2]*IN,false),f2=g.reefKinFK(K,P.sp.l4BDrop[0],0,P.sp.l4BDrop[2]*IN,false);
  for(const [tag,f,x] of [['front',f1,f1.x],['rear',f2,-f2.x]])for(const gap of [0,0.01]){const d=Math.hypot(seat.x+gap-x,seat.z-f.z);
    cadRows.push(['L4 '+tag+' hold to seat, gap '+gap,+d.toFixed(4)]);ok(d<0.03&&Math.abs(f.az)>0.99,`L4 ${tag} drop pose: held coral ${d.toFixed(4)} m from the seat with the bumper ${gap} m off (axis z ${f.az.toFixed(3)})`);}}
// ---- each pose is reached from stow (arm within 1 deg, carriage within 0.5 in), the wrist never moves ----
const reach={};let wristMoved=false;
for(const key of Object.keys(P.sp)){A.reset();const ss=A.ss;
  // drive the joints straight at the pose (the state machine paths are tested below; the order guard may add a detour)
  ss.tg.arm=P.sp[key][0];ss.tg.wrist=0;ss.tg.ext=P.sp[key][2]*IN;ss.pose=key;   // the pose name too: the intake fold follows it (AS1)
  let t=0;for(;t<4;t+=0.004){A.joints(0.004);if(A.ss.j.wrist!==0)wristMoved=true;if(Math.abs(A.ss.j.arm-ss.tg.arm)<1&&Math.abs(ext()-ss.tg.ext)<0.5*IN)break;}
  reach[key]=+t.toFixed(2);ok(t<4,`${key} reached from stow (arm ${A.ss.j.arm.toFixed(1)}/${ss.tg.arm}, ext ${(ext()/IN).toFixed(2)}/${P.sp[key][2]} in)`);}
ok(!wristMoved,'the rigid gripper: wrist stays at 0');
// ---- elevator speed (RA34): ReCalc-style linear model, 2 Kraken X44, 8:1, 18T #25 (1.4397 in PD), cascade, 8 lb net load,
// 0.9 a gear stage, 60 A: carriage 3.62 m/s (stage 1 half that), stop-at-height times from stow L2 0.063 / L3 0.192 /
// L4 front 0.373 / L4 rear 0.375 s. The elevator alone (arm held at stow) reaches each within 1 mm within 10% of those.
{const calc={L2:[3.25,0.063],L3:[21,0.192],L4F:[46.94,0.373],L4B:[47.18,0.375]},el={};
  for(const [k,[h,tc]] of Object.entries(calc)){A.reset();const ss=A.ss;ss.tg.ext=h*IN;let t=0,vc=0,v1=0,v2=0,done=-1;
    for(;t<2;t+=0.004){A.joints(0.004);vc=Math.max(vc,ss.v.e1+ss.v.e2);v1=Math.max(v1,ss.v.e1);v2=Math.max(v2,ss.v.e2);if(Math.abs(ext()-h*IN)<0.001){done=t+0.004;break;}}
    el[k]=[+done.toFixed(3),tc,+vc.toFixed(3)];
    ok(done>0&&Math.abs(done-tc)<=0.1*tc+0.004,`elevator stow -> ${k}: ${done.toFixed(3)} s (calculated ${tc} s)`);
    ok(vc<=3.62+1e-6&&v1<=3.62/2+1e-6&&v2<=3.62/2+1e-6,`elevator ${k}: carriage at most 3.62 m/s, each stage half (${vc.toFixed(3)}, ${v1.toFixed(3)}, ${v2.toFixed(3)})`);}
  cadRows.push(['elevator s [sim, calc, peak carriage m/s]',el]);}
// ---- rear by default, forward poses facing the reef ----
const faceCase=(th,bit,piece)=>{A.reset();A.player.th=th;if(piece)A.give(piece);press(bit);settle();return {sp:A.ss.sp,pose:A.ss.pose,u:A.ss.u};};
const back=Math.PI,front=0;   // blue robot at x 3: the blue reef is ahead in +x
for(const [bit,l] of [[B.L2,'l2'],[B.L3,'l3'],[B.L4,'l4']]){
  const r=faceCase(back,bit,'coral');ok(r.pose===l+'B'&&r.u>0.98,`back to the reef, ${l} -> ${l}B (${JSON.stringify(r)})`);
  const f=faceCase(front,bit,'coral');ok(f.pose===l+'F'&&f.u>0.98,`front to the reef, ${l} -> ${l}F (${JSON.stringify(f)})`);}
// reef algae (AS1/AS2): the side that faces the nearer reef, front or rear
for(const [bit,l] of [[B.L2,'lowAlgae'],[B.L3,'highAlgae']]){const r=faceCase(back,bit),f=faceCase(front,bit);
  ok(r.pose===l+'B'&&r.u>0.98&&f.pose===l+'F'&&f.u>0.98,`reef algae: back to the reef -> ${l}B, front -> ${l}F (${JSON.stringify([r,f])})`);}
// hold points: L1, processor and the net are reached over the rear (mirrored), ground coral at the front intake
{A.reset();A.player.th=back;A.give('coral');press(B.L1);settle();const hl=A.hold();ok(A.ss.pose==='l1Vert'&&hl.x<-0.4,'L1 coral held behind the robot ('+hl.x.toFixed(3)+')');}
// processor and net (AS1/AS2): the side that faces the processor opening / the net
const procTh=Math.atan2(W/2-4.0248-W/2,L/2-2.7867-3);   // from x 3 toward the blue processor
{A.reset();A.player.th=procTh+Math.PI;A.give('algae');press(B.L1);settle();const hr=A.hold().x;A.reset();A.player.th=procTh;A.ss.dep=true;A.ss.j.fold=0;A.give('algae');press(B.L1);settle();const hf=A.hold().x;
  ok(A.ss.pose==='processorF'&&hf>0.6&&hr<-0.6,'processor: back to it -> rear ('+hr.toFixed(3)+'), front to it -> processorF ('+hf.toFixed(3)+')');}
{A.reset();A.player.th=back;A.give('algae');press(B.L4);settle();const r=[A.ss.pose,A.ss.as,+A.hold().x.toFixed(3)];A.reset();A.player.th=front;A.give('algae');press(B.L4);settle();
  ok(r[0]==='barge'&&r[1]===-1&&r[2]<-0.3&&A.ss.pose==='bargeF'&&A.ss.as===1&&A.hold().x>0.3&&A.ss.u>0.98,'net: back to the barge -> rear '+JSON.stringify(r)+', facing it -> bargeF ('+A.hold().x.toFixed(3)+')');}
// ---- front algae poses through the fold interlock (AS1): the intake is up before the arm passes forward for the reef algae
// and the net, deployed for the processor and mark poses; a forward arm stays out of the CAD keep-outs (guard.low) ----
{const G=P.guard,K=P.kin.fold,bad=[];
  const watch=(tag,n)=>{let worst=null;for(let k=0;k<n;k++){A.tick(0);const ss=A.ss,a=ss.j.arm,e=ext(),f=ss.j.fold;
      if(a<G.fwd-0.5&&f>0.5&&f<K-0.5)bad.push(tag+': arm '+a.toFixed(1)+' with the intake moving ('+f.toFixed(1)+')');
      if(a<G.low.fold[0]-0.5&&f>0.5&&e<G.low.fold[1]-0.006)bad.push(tag+': arm '+a.toFixed(1)+' low over the folded intake at '+e.toFixed(3));
      if(a<G.low.down[0]-0.5&&f<=0.5&&e<G.low.down[1]-0.006)bad.push(tag+': arm '+a.toFixed(1)+' low over the deployed intake at '+e.toFixed(3));}
    return {pose:A.ss.pose,u:+A.ss.u.toFixed(3),fold:+A.ss.j.fold.toFixed(1)};};
  const dep=()=>{A.ss.dep=true;A.ss.j.fold=0;A.ss.home=true;};
  const rows={};
  A.reset();dep();A.player.th=front;press(B.L2);rows.lowF=watch('lowAlgaeF',150);
  A.reset();dep();A.player.th=front;press(B.L3);rows.highF=watch('highAlgaeF',150);
  A.reset();dep();A.player.th=front;A.give('algae');press(B.L4);rows.bargeF=watch('bargeF',150);
  A.reset();A.player.th=procTh;A.give('algae');press(B.L1);rows.procF_fromStartStow=watch('processorF',150);   // never deployed yet: it deploys for this pose
  A.reset();dep();A.player.th=front;press(B.L2);watch('lowAlgaeF',100);A.player.th=procTh;A.give('algae');press(B.L1);rows.lowF_to_procF=watch('lowAlgaeF -> processorF',150);
  A.reset();dep();A.player.th=procTh;A.give('algae');press(B.L1);watch('processorF',100);A.player.th=front;press(B.L4);rows.procF_to_bargeF=watch('processorF -> bargeF',200);
  A.REEFP.pieces.push({t:'algae',st:'perch',x:4.2,y:W/2,z:0.47});A.reset();dep();A.ss.mode='algae';A.player.th=front;press(B.L1);rows.stackF=watch('stackAlgaeF',150);
  A.player.th=back;rows.stackB=watch('stackAlgae',150);A.REEFP.pieces.length=0;
  const want={lowF:'lowAlgaeF',highF:'highAlgaeF',bargeF:'bargeF',procF_fromStartStow:'processorF',lowF_to_procF:'processorF',procF_to_bargeF:'bargeF',stackF:'stackAlgaeF',stackB:'stackAlgae'};
  const miss=Object.keys(want).filter(k=>rows[k].pose!==want[k]||rows[k].u<0.98);
  const folds=rows.lowF.fold>K-0.5&&rows.bargeF.fold>K-0.5&&rows.procF_fromStartStow.fold<0.5&&rows.stackF.fold<0.5&&rows.lowF_to_procF.fold<0.5;
  cadRows.push(['front algae poses',rows]);
  ok(!miss.length&&folds&&!bad.length,'front algae poses reached with the fold interlock and the keep-outs '+JSON.stringify(rows)+' missed '+miss+' '+JSON.stringify(bad.slice(0,4)));}
// ---- heading switch (AS2): at the net, spinning the robot moves the arm to the side that faces the net, past 105 deg from
// the net (30 deg hysteresis), and a robot wobbling +-14 deg about side-on never flickers ----
for(const key of ['9128r','2910r']){A.use(key);A.reset();if(key==='9128r'){A.ss.dep=true;A.ss.j.fold=0;}A.player.th=0;A.give('algae');press(B.L4);settle();
  const sw=[];let pa=A.ss.as;for(let k=0;k<360;k++){A.player.th=k*Math.PI/180;A.tick(0);if(A.ss.as!==pa){sw.push(k);pa=A.ss.as;}}
  A.player.th=Math.PI;A.tick(0);settle();const atB={pose:A.ss.pose,as:A.ss.as,u:+A.ss.u.toFixed(3)};
  let flick=0;pa=A.ss.as;for(let k=0;k<400;k++){A.player.th=Math.PI/2+0.244*Math.sin(k*0.2);A.tick(0);if(A.ss.as!==pa){flick++;pa=A.ss.as;}}
  cadRows.push(['heading switch '+key,{switchDeg:sw,end:atB,flicker:flick}]);
  ok(sw.length===2&&Math.abs(sw[0]-105)<=1&&Math.abs(sw[1]-285)<=1&&!flick&&atB.as===-1&&atB.u>0.98&&atB.pose===(key==='9128r'?'barge':'barge'),
    key+': spinning at the net switches the arm side at 105 deg off the net both ways '+JSON.stringify(sw)+', back to the net -> '+JSON.stringify(atB)+', wobble about side-on: '+flick+' switches');}
A.use('9128r');
{A.reset();for(let k=0;k<100;k++)A.tick(0,{want:true});const cp=g.reefCapLocal(A.player,A.ss,P,{});ok(A.ss.pose==='groundCoral'&&cp.x>0.4&&Math.abs(A.hold().x)<0.05,'coral ground intake: found at the front intake ('+cp.x.toFixed(3)+'), held in the gripper over the indexer ('+A.hold().x.toFixed(3)+')');A.tick(0);}
// ---- L3 forward ordering: raise to >= 0.58 m with the arm held, swing, then lower; and back the same way ----
const G=P.guard;
function trace(){const T=[];let pa=A.ss.j.arm;for(let t=0;t<5;t+=0.004){A.step();const a=A.ss.j.arm,e=ext();T.push({t,a,e,da:Math.abs(a-pa)});pa=a;}return T;}
function checkOrder(T,tag){let swingInBand=0,fwdInHold=0,ex=[];const fin=T[T.length-1].a;for(const s of T){if(s.da>0.02&&Math.abs(s.a-fin)>G.tol&&s.e>=G.swing[0]&&s.e<G.swing[1]&&s.a<G.fwd+s.da&&ex.length<4)ex.push([s.t.toFixed(3),s.a.toFixed(2),s.e.toFixed(3),s.da.toFixed(3)]);if(s.da>0.02&&Math.abs(s.a-fin)>G.tol&&s.e>=G.swing[0]&&s.e<G.swing[1]&&(s.a<G.fwd||s.a<G.fwd+s.da))swingInBand++;if(s.a<G.fwd&&s.e>G.hold[0]&&s.e<G.hold[1])fwdInHold++;}
  ok(!swingInBand,`${tag}: the arm never swings through the front with the carriage in ${G.swing} m (${swingInBand} steps ${JSON.stringify(ex)})`);
  ok(!fwdInHold,`${tag}: a forward arm never rides the carriage through ${G.hold} m (${fwdInHold} steps)`);}
A.reset();A.player.th=front;A.give('coral');A.tick(B.L3);A.tick(0);
const up=trace();checkOrder(up,'stow -> L3F');
{const firstFwd=up.find(s=>s.a<G.fwd),peak=Math.max(...up.map(s=>s.e)),end=up[up.length-1];
  ok(firstFwd&&firstFwd.e>=0.58,'the arm first goes forward above 0.58 m ('+(firstFwd&&firstFwd.e.toFixed(3))+')');
  ok(peak>=0.58&&Math.abs(end.e-21*IN)<0.005&&Math.abs(end.a-30.75)<1&&A.ss.pose==='l3F','then lowers to L3 forward: peak '+peak.toFixed(3)+' m, end '+end.e.toFixed(3)+' m, arm '+end.a.toFixed(1));
  const tL3=up.find(s=>Math.abs(s.e-21*IN)<0.005&&Math.abs(s.a-30.75)<1);reach.l3F_ordered=tL3?+tL3.t.toFixed(2):null;}
A.tick(B.L3);A.tick(0);const down=trace();checkOrder(down,'L3F -> stow');
{const end=down[down.length-1];ok(Math.max(...down.map(s=>s.e))>=0.58&&Math.abs(end.a-270)<1&&Math.abs(end.e-7.85*IN)<0.005&&A.ss.pose==='cradle','L3F -> Stow raises, swings back, lowers into the cradle (play has started: RA21; end arm '+end.a.toFixed(1)+', carriage '+end.e.toFixed(3)+')');}
// L3F -> L2F (both forward, the carriage must pass the hold band): the arm goes back to the safe angle on the way
A.tick(B.L3);A.tick(0);trace();A.ss.tg.arm;A.tick(B.L2);A.tick(0);const l3l2=trace();checkOrder(l3l2,'L3F -> L2F');
ok(A.ss.pose==='l2F'&&Math.abs(ext()-3.25*IN)<0.005&&Math.abs(A.ss.j.arm-37.5)<1,'L3F -> L2F arrives ('+A.ss.pose+' '+(ext()/IN).toFixed(2)+' in)');
// L2F -> L3F and L4F -> L2F
A.tick(B.L3);A.tick(0);checkOrder(trace(),'L2F -> L3F');ok(A.ss.pose==='l3F','L2F -> L3F arrives');
A.tick(B.L4);A.tick(0);checkOrder(trace(),'L3F -> L4F');ok(A.ss.pose==='l4F'&&Math.abs(A.ss.j.arm-P.sp.l4F[0])<1,'L3F -> L4F arrives');
A.tick(B.L2);A.tick(0);checkOrder(trace(),'L4F -> L2F');ok(A.ss.pose==='l2F'&&Math.abs(A.ss.j.arm-37.5)<1,'L4F -> L2F arrives');
// fuzz: 60 random target changes (any pose, sometimes before the last one is reached): never a guard violation, never stuck
{let seed=7;const rnd=()=>((seed=(seed*1103515245+12345)%2147483648)/2147483648);const keys=Object.keys(P.sp);let stuck=[];A.reset();
  const T=[];for(let n=0;n<60;n++){const k=keys[Math.floor(rnd()*keys.length)],ss=A.ss;ss.tg.arm=P.sp[k][0];ss.tg.ext=P.sp[k][2]*IN;
    const dur=rnd()<0.3?0.3:4;let pa=ss.j.arm,done=false;for(let t=0;t<dur;t+=0.004){A.joints(0.004);const a=ss.j.arm,e=ext();T.push({t,a,e,da:Math.abs(a-pa),fin:ss.tg.arm});pa=a;if(Math.abs(a-ss.tg.arm)<0.5&&Math.abs(e-ss.tg.ext)<0.003){done=true;break;}}
    if(dur===4&&!done)stuck.push(k+' arm '+ss.j.arm.toFixed(1)+' ext '+ext().toFixed(3));}
  let bad=0;for(const s of T){if(s.da>0.02&&Math.abs(s.a-s.fin)>G.tol&&s.e>=G.swing[0]&&s.e<G.swing[1]&&s.a<G.fwd+s.da)bad++;if(s.a<G.fwd&&s.e>G.hold[0]&&s.e<G.hold[1])bad++;}
  ok(!bad&&!stuck.length,'fuzz: '+bad+' guard violations, stuck: '+JSON.stringify(stuck));}
// every pose to every pose, settled first and also retargeted mid-move (0.06 / 0.15 / 0.3 s): no guard violation, never stuck
// (the seeded fuzz above missed L3F -> L3B, where the arm swung back through the front with the carriage in the swing band)
{const keys=Object.keys(P.sp),bad=[],stuck=[];
  const go=(k,T,log)=>{const ss=A.ss;ss.tg.arm=P.sp[k][0];ss.tg.ext=P.sp[k][2]*IN;ss.pose=k;let pa=ss.j.arm;
    for(let t=0;t<T;t+=0.004){A.joints(0.004);const a=ss.j.arm,e=ext(),da=Math.abs(a-pa);pa=a;
      if((da>0.02&&Math.abs(a-ss.tg.arm)>G.tol&&e>=G.swing[0]&&e<G.swing[1]&&a<G.fwd)||(a<G.fwd&&e>G.hold[0]&&e<G.hold[1]))log.n++;
      if(T>1&&Math.abs(a-ss.tg.arm)<0.5&&Math.abs(e-ss.tg.ext)<0.003)return true;}return T<=1;};
  for(const k1 of keys)for(const k2 of keys){if(k1===k2)continue;for(const mid of [4,0.06,0.15,0.3]){A.reset();const log={n:0};go(k1,mid,log);
    if(!go(k2,4,log))stuck.push(k1+'>'+k2+'@'+mid);if(log.n)bad.push(k1+'>'+k2+'@'+mid+':'+log.n);}}
  ok(!bad.length&&!stuck.length,'all pose pairs (settled and mid-move): violations '+JSON.stringify(bad.slice(0,6))+' stuck '+JSON.stringify(stuck.slice(0,6)));}
// rear moves are not slowed by the guard: stow -> L4 back goes straight (arm and carriage together)
A.reset();A.player.th=back;A.give('coral');A.tick(B.L4);A.tick(0);{const T=trace();const both=T.find(s=>s.da>0.02&&s.e>0.05&&s.e<1.2);ok(!!both,'rear L4: the arm and the elevator move together');
  const t=T.find(s=>Math.abs(s.e-P.sp.l4B[2]*IN)<0.5*IN&&Math.abs(s.a-P.sp.l4B[0])<1);reach.l4B_fromStow=t?+t.t.toFixed(2):null;ok(t&&t.t<0.5,'stow -> L4 back within 0.5 s (elevator alone 0.375 s calculated, RA34) ('+(t&&t.t.toFixed(2))+' s)');}
// ---- RA20 / RA21 (luq): the intake starts folded and deploys on the first intake, then stays down except for the forward
// scoring poses; the stow pose is only the starting configuration, after the first input the rest pose is the cradle ----
{A.reset();const ss=A.ss,st=[];st.push(['start',ss.pose,+ss.j.fold.toFixed(2),ss.dep,ss.home]);
  ok(ss.pose==='stow'&&ss.j.fold===P.kin.fold&&!ss.dep&&!ss.home&&ss.j.arm===110,'starts at Stow with the intake folded up '+JSON.stringify(st[0]));
  for(let k=0;k<5;k++)A.tick(0);ok(A.ss.pose==='stow'&&A.ss.j.fold===P.kin.fold,'no input: stays at Stow, folded');
  press(B.STOW);settle();st.push(['first input (Stow)',ss.pose,+ss.j.arm.toFixed(1),+(ext()/IN).toFixed(2),+ss.j.fold.toFixed(2)]);
  ok(ss.home&&ss.pose==='cradle'&&Math.abs(ss.j.arm-270)<1&&Math.abs(ext()-7.85*IN)<0.005&&ss.j.fold>P.kin.fold-0.01,'the first input sends the arm and carriage to the cradle; the intake stays folded (no intake yet) '+JSON.stringify(st[1]));
  for(let k=0;k<50;k++)A.tick(0,{want:true});st.push(['intake held 1 s',ss.pose,+ss.j.fold.toFixed(2),ss.dep]);
  ok(ss.pose==='groundCoral'&&ss.dep&&ss.j.fold<0.01,'holding Intake deploys the intake '+JSON.stringify(st[2]));
  for(let k=0;k<50;k++)A.tick(0);st.push(['intake let go',ss.pose,+ss.j.fold.toFixed(2)]);
  ok(ss.pose==='cradle'&&ss.j.fold<0.01,'letting go of Intake: back to the cradle, the intake stays deployed '+JSON.stringify(st[3]));
  A.player.th=Math.PI;A.give('coral');press(B.L4);settle();const fB=ss.j.fold;press(B.L4);settle();
  ok(ss.pose==='cradle'&&fB<0.01&&ss.j.fold<0.01,'rear L4 and back: the intake stays deployed ('+fB.toFixed(2)+', '+ss.j.fold.toFixed(2)+')');
  A.player.th=0;press(B.L4);settle();const fF=ss.j.fold,pF=ss.pose;press(B.STOW);settle();st.push(['L4 forward, then Stow',pF,+fF.toFixed(2),ss.pose,+ss.j.fold.toFixed(2)]);
  ok(pF==='l4F'&&fF>P.kin.fold-0.01&&ss.pose==='cradle'&&ss.j.fold<0.01,'forward L4 folds the intake up, back in the cradle it deploys again '+JSON.stringify(st[4]));
  A.reset();st.push(['reset',A.ss.pose,+A.ss.j.arm.toFixed(1),+A.ss.j.fold.toFixed(2),A.ss.dep,A.ss.home]);
  ok(A.ss.pose==='stow'&&A.ss.j.arm===110&&A.ss.j.fold===P.kin.fold&&!A.ss.dep&&!A.ss.home,'a reset (or robot swap) goes back to the starting Stow, intake folded '+JSON.stringify(st[5]));
  A.use('2910r');press(B.STOW);settle();ok(A.ss.pose==='stow'&&!A.REEF_SS['2910r'].home,'2910: Stow stays its stow pose ('+A.ss.pose+')');A.use('9128r');
  cadRows.push(['RA20/RA21',st]);}
// ---- hardware limits (RA15): the intake fold from one X44 through 40:1 to the bicep, the arm from one X44 through 33.6:1 ----
{A.reset();const ss=A.ss;ss.j.fold=0;ss.dep=true;let t=0,up=-1,down=-1;ss.tg.arm=0;ss.tg.ext=1.2;   // deployed (after a first intake)   // a forward target: the fold goes up first (the arm waits)
  let armFwdEarly=0;for(;t<3;t+=0.004){A.joints(0.004);if(ss.j.arm<P.guard.fwd&&ss.j.fold<P.kin.fold-0.5)armFwdEarly++;if(up<0&&ss.j.fold>=P.kin.fold-0.01)up=t+0.004;}
  ss.tg.arm=110;ss.tg.ext=0;let t2=0,back=-1;for(;t2<4;t2+=0.004){A.joints(0.004);if(back<0&&ss.j.arm>=P.guard.fwd)back=t2;if(back>=0&&down<0&&ss.j.fold<=0.01)down=t2+0.004-back;}   // from the arm passing back
  const fold={stowUp_s:+up.toFixed(3),deployDown_s:+down.toFixed(3)};cadRows.push(['fold times',fold]);
  ok(up>=0.22&&up<=0.26&&!armFwdEarly,'intake folds up in the motor-limited time (0.24 s at full voltage) before the arm passes forward '+JSON.stringify(fold)+' early '+armFwdEarly);
  ok(down>=0.19&&down<=0.23&&down<up,'intake deploys faster than it stows (0.21 s, gravity helps the slapdown) once the arm is back '+JSON.stringify(fold));
  A.reset();let va=0,aa=0,pv=0;ss.tg;A.ss.tg.arm=180;A.ss.tg.ext=1.2;for(let k=0;k<500;k++){A.joints(0.004);const v=A.ss.v.arm;va=Math.max(va,Math.abs(v));aa=Math.max(aa,Math.abs(v-pv)/0.004);pv=v;}
  cadRows.push(['arm peaks',{rad_s:+va.toFixed(3),rad_s2:+aa.toFixed(1)}]);
  ok(va<=5.25+1e-9&&aa<=109*1.001,'arm within MoSim speed 5.25 rad/s (motor free 24.2 at the arm) and the motor acceleration 109 rad/s^2: '+va.toFixed(3)+' rad/s, '+aa.toFixed(1)+' rad/s^2');}
// ---- no climb ----
A.reset();press(B.CLIMB);for(let k=0;k<50;k++)A.tick(0);ok(A.ss.sp==='stow'&&A.ss.climb.ph==='none'&&A.ss.j.cl===0,'CLIMB does nothing on 9128 ('+A.ss.sp+', '+A.ss.climb.ph+')');
press(B.CLIMB|B.STOW);ok(A.ss.sp==='stow','D-pad down (stow+climb) stays at stow');
ok(A.view().climber===false&&A.view().clOut===false,'view: no climber');
// ---- place waits for the pose; then releases into the branch ----
A.reset();A.player.th=back;{const ci=A.give('coral');A.tick(B.L4);A.tick(0);A.tick(0,{shoot:true});let rel=-1,uAt=0,reached=false,at=null;
  for(let t=0;t<2;t+=0.004){const was=A.REEFP.pieces[ci].st;A.step();if(A.ss.pose==='l4B'&&(A.ss.u>=0.98||(Math.abs(A.ss.tg.arm-A.ss.j.arm)<=2&&Math.abs(A.ss.tg.ext-A.ss.j.e1-A.ss.j.e2)<=0.5*IN)))reached=true;
    if(was==='held'&&A.REEFP.pieces[ci].st==='air'&&rel<0){rel=t;uAt=A.ss.u;at={pose:A.ss.pose,dArm:+(A.ss.tg.arm-A.ss.j.arm).toFixed(2),dExt:+(A.ss.tg.ext-A.ss.j.e1-A.ss.j.e2).toFixed(4)};}}
  // RA40: Place right after L4 waits for L4's pose, then the drop runs; with no branch here it lets go once at the drop
  // pose (arm within 1 deg, carriage within 2 mm)
  ok(rel>0&&reached&&at&&at.pose==='l4BDrop'&&Math.abs(at.dArm)<=1&&Math.abs(at.dExt)<=0.002,`place at L4 back waits for the pose, then releases at its drop pose (t ${rel.toFixed(3)} s, u ${uAt.toFixed(3)}, ${JSON.stringify(at)})`);}
// ---- 2910 keeps its behaviour: wrist moves, CLIMB works, the front is the front ----
A.use('2910r');press(B.CLIMB);ok(A.ss.sp==='climb','2910: CLIMB still deploys');A.reset();A.player.th=front;A.give('coral');press(B.L2);settle();ok(A.ss.pose==='l2F'&&Math.abs(A.ss.j.wrist-5.55)<1,'2910: L2 front with its wrist ('+A.ss.j.wrist.toFixed(1)+')');
ok(!P2910.guard&&!P2910.rear&&P2910.placeGate==='pose'&&P2910.lock,'2910 profile: no guard or rear; place at the setpoint and the arm interlocks (its code)');
console.log(JSON.stringify({cad:cadRows,reachS:reach}));
for(const f of fails)console.log('FAIL',f);
console.log(fails.length?'FAIL':'PASS','reef_9128.test: CAD setpoints, faces, L3-forward order, no climb, place gate');
process.exit(fails.length?1:0);
