// REEFSCAPE mechanism collision, node vm (no browser) on the real assets/field_reef.json: the superstructure (robots.js,
// superstructure.js) with mechcollide.js's drive check (reefMechDrive, called every 16th tick as collideBot does) and joint
// step. (1) 9128 placed at rear L4 2.9 cm off face A, then home to the cradle: the end effector leaving the branch it was
// allowed in is never pushed out more than 1 cm a check; (2) 9128's intake deploying with the front bumper 1 cm off a face:
// at most 1 cm a check, the robot ends with the intake outside the base; (3) 9128 flush at rear L2 going home to the cradle:
// the arm stops at the REEF (steady, no jitter, the gripper waits), and goes on to the cradle once the robot backs off;
// (8) the L1 exclusion only at the own REEF through the scored face (MC17); the 2910 arm pressing the BARGE truss every
// step: the cost of a blocked joint step.   node tests/reef_mechcollide.test.mjs
import fs from 'node:fs';import vm from 'node:vm';
const rd=f=>fs.readFileSync(new URL('../src/games/reefscape/'+f,import.meta.url),'utf8');
const D=JSON.parse(fs.readFileSync(new URL('../assets/field_reef.json',import.meta.url),'utf8'));
const L=D.field.L,W=D.field.W,fails=[],R={};const ok=(c,m)=>{if(!c)fails.push(m);};
const mk5n={key:'mk5n',name:'MK5n drive base',team:null,model:'mk5n_base',mass:55,moi:5.5,kind:'none'};
const g=vm.createContext({Math,console,L,W,FM:'reefscape',window:{},ROBOTS:{mk5n},SPLIT:null,CUR:null,piecesOn:true,ALGAE_R:0.2032,CORAL_LEN:0.3016,CORAL_R:0.05715,
  REEF:{D,L,W,fx:c=>L/2-c[0],fy:c=>W/2-c[1],ready:true,vol:null},performance:{now:()=>Number(process.hrtime.bigint())/1e6},
  REEFP:{pieces:[],stations:[],pool:{blue:0,red:0},seed:1},reefRand:()=>0.5,reefPiecesDirty:()=>{},rumble:()=>{},pieceSamples:()=>[],
  S:{alliance:'blue'},battery:{brown:false},stick:{rb:0},ownAl:()=>'blue',kbCode:()=>null,kdA:()=>false,Float64Array,Int8Array,Int32Array});
vm.runInContext(rd('controls.js')+rd('robots.js')+rd('superstructure.js')+rd('mechcollide.js')+`
  var EN=true,tick=0,simTime=0;function robotsEnabled(){return EN;}
  function clamp(v,a,b){return v<a?a:v>b?b:v;}
  function impulseStatic(b,px,py,nx,ny,pen,e,mu){b.x+=nx*pen;b.y+=ny*pen;const rx=px-b.x,ry=py-b.y,vx=b.vx-b.w*ry,vy=b.vy+b.w*rx,vn=vx*nx+vy*ny;if(vn>=0)return 0;
    const rn=rx*ny-ry*nx,kn=1/b.m+rn*rn/b.I,j=-(1+e)*vn/kn;let Jx=j*nx,Jy=j*ny;const tx=-ny,ty=nx,vt=vx*tx+vy*ty,rt=rx*ty-ry*tx,kt=1/b.m+rt*rt/b.I,jt=clamp(-vt/kt,-mu*j,mu*j);
    Jx+=jt*tx;Jy+=jt*ty;b.vx+=Jx/b.m;b.vy+=Jy/b.m;b.w+=(rx*Jy-ry*Jx)/b.I;return j;}
  var BOTS=reefRobots(),RP=BOTS['9128r'];var RS={want:false,shoot:false};
  var player={x:3,y:W/2,th:Math.PI,vx:0,vy:0,w:0,m:60,I:7.5,hx:0.4255,hy:0.4255,req:{type:'field',vx:0,vy:0,w:0}};
  // one 250 Hz step as the sim runs it: the drive check (collideBot, tick%16) then the superstructure (reefStep)
  function step(){tick+=16;simTime+=0.004;const x=player.x,y=player.y;reefMechDrive(player);const dx=player.x-x,dy=player.y-y;reefSSPhysAll(0.004);return Math.sqrt(dx*dx+dy*dy);}
  function driveStep(vx,vy){const dt=0.004,a=15*dt,al=30*dt,cl=(v,c,m)=>v+(c-v>m?m:c-v<-m?-m:c-v);player.vx=cl(player.vx,vx,a);player.vy=cl(player.vy,vy,a);player.w=cl(player.w,0,al);
    player.x+=player.vx*dt;player.y+=player.vy*dt;player.th+=player.w*dt;return step();}
  this.api={driveStep,use(k){RP=BOTS[k];reefSSReset();},get ss(){return RS.ss;},RS,player,stick,REEF_BTN,REEF_SS,step,
    tick(bits,{want=false,shoot=false}={}){stick.rb=bits;RS.want=want;RS.shoot=shoot;reefControl(0.02);let m=0;for(let i=0;i<5;i++)m=Math.max(m,step());return m;},
    give:k=>reefGive(k),view:()=>reefSSView(RS.ss),mcView:m=>reefMCView(m),field:()=>reefMCField(),drive:()=>reefMechDrive(player),mstep:dt=>reefMechStep(player,RS.ss,RP.ss,dt),
    setTick:t=>{tick=t;}};`,g);
const A=g.api,B=A.REEF_BTN,P=A.player,IN=0.0254;
const T=D.reef.blue.faces[0],c0=[L/2-D.reef.blue.centre[0],W/2-D.reef.blue.centre[1]],nx=-T.normal[0],ny=-T.normal[1],tc=[L/2-T.trough.centre[0],W/2-T.trough.centre[1]];
const tipA=D.reef.blue.branches.A.L2.tip,lat=((L/2-tipA[0])-tc[0])*(-ny)+((W/2-tipA[1])-tc[1])*nx;
// robot on branch A of face A/B, bumper gap off the face; back: its rear to the REEF
const place=(gap,back,lt=lat)=>{const d=P.hx+gap;P.x=tc[0]+nx*d-ny*lt;P.y=tc[1]+ny*d+nx*lt;P.th=Math.atan2(-ny,-nx)+(back?Math.PI:0);P.vx=P.vy=P.w=0;};
const latOf=k=>{const t=D.reef.blue.branches[k].L2.tip;return ((L/2-t[0])-tc[0])*(-ny)+((W/2-t[1])-tc[1])*nx;},brId=k=>Object.keys(D.reef.blue.branches).indexOf(k);
const lateral=()=>(P.x-tc[0])*(-ny)+(P.y-tc[1])*nx;
const depthOf=(name,mode=0)=>A.mcView(mode).filter(x=>x[0].startsWith(name)).reduce((a,x)=>Math.max(a,x[1]),0);
const gap=()=>(P.x-tc[0])*nx+(P.y-tc[1])*ny-P.hx;
const run=(s,bits=0,o)=>{let m=0;for(let k=0;k<s/0.02;k++)m=Math.max(m,A.tick(bits,o));return m;};
const press=bit=>{let m=A.tick(bit);return Math.max(m,A.tick(0));};
const M=A.field();
// ---- (1) rear L4 placed 2.9 cm off (Place: down to the drop pose, RA39), then home: the gripper leaves the branch, at most 1 cm a check ----
{A.use('9128r');place(0.029,true);run(0.3);A.give('coral');let m=press(B.L4);m=Math.max(m,run(3));m=Math.max(m,press(B.PLACE),run(1));const pose=A.ss.pose,g0=gap();
  const touch0=depthOf('branch A',1);m=0;A.ss.hc=-1;let seed=0;A.tick(B.STOW);for(let k=0;k<25;k++){m=Math.max(m,A.tick(0));seed=Math.max(seed,Math.max(...A.ss.mc.al));}m=Math.max(m,run(2.5));
  R.f1={pose,pose2:A.ss.pose,maxPush:+m.toFixed(4),seededMm:+(seed*1000).toFixed(1),endDepthMm:depthOf('branch'),gapBefore:+g0.toFixed(4),gapAfter:+gap().toFixed(4)};
  ok(pose==='l4BDrop'&&m<=0.0101&&seed>0.001&&R.f1.endDepthMm===0&&Math.abs(R.f1.gapAfter-g0)<0.002,'(1) rear L4 2.9 cm off, placed, then home: what the scoring pose hid is kept (seeded), never pushed, the gripper ends outside the branch '+JSON.stringify(R.f1));}
// ---- (1b) the same from L4's own pose (the CAD pose over the branch, RA39) without placing: the gripper waits at the branch
// (never pushed over 1 cm a check) and goes home to the cradle once the robot drives 0.4 m away ----
{A.use('9128r');place(0.029,true);run(0.3);A.give('coral');let m=press(B.L4);m=Math.max(m,run(3));const pose=A.ss.pose;A.ss.hc=-1;A.tick(B.STOW);m=Math.max(m,run(1.5));const arm1=A.ss.j.arm;
  const c=Math.cos(P.th),s=Math.sin(P.th);for(let k=0;k<200;k++)m=Math.max(m,A.driveStep(c*0.5,s*0.5));for(let k=0;k<250;k++)m=Math.max(m,A.driveStep(0,0));m=Math.max(m,run(1.5));
  R.f1b={pose,arm1:+arm1.toFixed(1),pose2:A.ss.pose,u:+A.ss.u.toFixed(3),arm:+A.ss.j.arm.toFixed(1),maxPush:+m.toFixed(4),endDepthMm:depthOf('branch')};
  ok(pose==='l4B'&&m<=0.0101&&R.f1b.pose2==='cradle'&&R.f1b.u>0.98&&R.f1b.endDepthMm===0,'(1b) rear L4 2.9 cm off, home without placing: never pushed over 1 cm, home once the robot backs off '+JSON.stringify(R.f1b));}
// ---- (2) the intake deploying with the front 1 cm off the face ----
{A.use('9128r');place(0.01,false);run(0.3);const f0=A.ss.j.fold;let m=run(0.5,0,{want:true});m=Math.max(m,run(1.0));
  const base=A.mcView(1).filter(x=>x[0].startsWith('reef base')).reduce((a,x)=>Math.max(a,x[1]),0);
  R.f2={fold0:+f0.toFixed(1),fold:+A.ss.j.fold.toFixed(1),maxPush:+m.toFixed(4),gap:+gap().toFixed(3),baseMm:base};
  ok(f0>100&&A.ss.j.fold<1&&m<=0.0101&&gap()>0.18&&base<=3,'(2) deploying against the face pushes at most 1 cm a check and ends outside the base '+JSON.stringify(R.f2));}
// ---- (3) flush at rear L2, then home to the cradle: stopped at the REEF, steady; on once the robot backs off ----
{A.use('9128r');place(0.0,true);run(0.3);A.give('coral');press(B.L2);run(3);const p2=A.ss.pose,u2=A.ss.u;
  A.ss.hc=-1;press(B.STOW);run(0.6);const a=[];let stops=0,m=0;for(let k=0;k<50;k++){m=Math.max(m,A.tick(0));a.push(A.ss.j.arm);if(A.ss.mcStop)stops++;}
  const a2=a.slice(25),jit=Math.max(...a2)-Math.min(...a2),held=A.ss.hc>=0,u=A.ss.u,pose=A.ss.pose,g1=gap(),depth=A.mcView(0).reduce((x,y)=>Math.max(x,y[1]),0);
  // the driver backs off 0.3 m at 0.5 m/s (the robot moves, not a placement)
  const c=Math.cos(P.th),s=Math.sin(P.th);for(let k=0;k<30;k++){P.x+=c*0.01;P.y+=s*0.01;m=Math.max(m,A.tick(0));}run(2);
  R.f3={l2:p2,u2:+u2.toFixed(3),pose,armStuck:+a[a.length-1].toFixed(2),jitterDeg:+jit.toFixed(4),stopSteps:stops,uStuck:+u.toFixed(3),depthMm:depth,held,gap:+g1.toFixed(3),
    after:{pose:A.ss.pose,u:+A.ss.u.toFixed(3),arm:+A.ss.j.arm.toFixed(2),ext:+(A.ss.j.e1+A.ss.j.e2).toFixed(4),gap:+gap().toFixed(3)},maxPush:+m.toFixed(4)};
  ok(p2==='l2B'&&u2>0.98,'(3) rear L2 reached flush '+JSON.stringify(R.f3));
  ok(pose==='cradle'&&u<0.9&&stops>0&&jit<0.01&&depth<=21&&m<=0.0101,'(3) going home flush: the arm stops at the REEF, steady over the last 0.5 s (no jitter, no push over 1 cm) '+JSON.stringify(R.f3));
  ok(R.f3.after.pose==='cradle'&&R.f3.after.u>0.98,'(3) once the robot backs off the arm reaches the cradle '+JSON.stringify(R.f3.after));}
// ---- (4) the target branch: raised in front of A 0.6 m out, then driven at a slant to B's face position: B is the target
// (not A, which was only in the seat's window far out), the robot gets to B flush and does not yaw ----
const slant=(key,lvl,back)=>{A.use(key);const la=latOf('A'),lb=latOf('B');place(0.6,back,la);run(0.3);A.give('coral');press(B['L'+lvl]);run(3);const pose=A.ss.pose,th0=P.th;
  const tx=-ny,ty=nx,k=back?-1:1;let mB=0,m=0;
  for(let i=0;i<500;i++){const dl=lb-lateral(),dg=-gap();const vx=(nx*dg+tx*dl)*4,vy=(ny*dg+ty*dl)*4,sp=Math.sqrt(vx*vx+vy*vy),f=sp>1.5?1.5/sp:1;m=Math.max(m,A.driveStep(vx*f,vy*f));mB=Math.max(mB,depthOf('branch B'));}
  for(let i=0;i<50;i++)A.driveStep(0,0);
  return {key,pose,target:A.ss.mc.tg,wantB:brId('B'),gap:+gap().toFixed(4),lateralErr:+(lateral()-lb).toFixed(4),yawDeg:+((P.th-th0)*180/Math.PI).toFixed(2),maxBranchBmm:mB,maxPush:+m.toFixed(4)};};
R.slant=[slant('2910r',3,false),slant('2910r',4,false),slant('9128r',4,true)];
for(const o of R.slant)ok(o.target===o.wantB&&o.gap<0.015&&Math.abs(o.lateralErr)<0.015&&Math.abs(o.yawDeg)<2&&o.maxBranchBmm<=3,'(4) raised in front of A, driven at a slant to B: B is the target, the robot reaches B flush without a yaw '+JSON.stringify(o));
// ---- (5) strafing from A toward B at L3 front, flush: B is touched and blocks (never the target) ----
{A.use('2910r');place(0.0,false,latOf('A'));run(0.3);A.give('coral');press(B.L3);run(3);const lb=latOf('B'),la=latOf('A'),s=Math.sign(lb-la);let mB=0,m=0;
  for(let i=0;i<500;i++){const vx=-ny*s*1.0+(-nx)*0.2,vy=nx*s*1.0+(-ny)*0.2;m=Math.max(m,A.driveStep(vx,vy));mB=Math.max(mB,depthOf('branch B'));}
  R.f5={target:A.ss.mc.tg,A:brId('A'),B:brId('B'),seatToB:+Math.abs(lb-lateral()).toFixed(3),maxBranchBmm:mB,maxPush:+m.toFixed(4),gap:+gap().toFixed(3)};
  ok(R.f5.target!==R.f5.B&&mB<=22&&m<=0.0101,'(5) strafing A -> B flush at L3: blocked by B (never its target, under 2 cm in it) '+JSON.stringify(R.f5));}
// ---- (6) driving deeper after a placement: 9128's deployed intake placed 0.10 m into the base, then pressed in ----
{A.use('9128r');place(0.4,false);run(0.3);run(0.5,0,{want:true});run(0.6);place(0.10,false);run(0.1);const d0=depthOf('reef base',1);let mx=d0,m=0;
  for(let i=0;i<250;i++){m=Math.max(m,A.driveStep(-nx*1.0,-ny*1.0));mx=Math.max(mx,depthOf('reef base',1));}
  R.f6={fold:+A.ss.j.fold.toFixed(1),placedMm:d0,maxMm:mx,maxPush:+m.toFixed(4),gap:+gap().toFixed(3)};
  ok(A.ss.j.fold<1&&d0>80&&mx<=d0+12&&m<=0.0101,'(6) placed with the intake in the base, then driven in: never deeper than placed (+12 mm) '+JSON.stringify(R.f6));}
// ---- (7) 4.7 m/s into the face, 25 deg off and 0.25 m off-centre, intake deployed: at most 1 cm a check, nothing passes ----
{A.use('9128r');place(0.4,false);run(0.3);run(0.5,0,{want:true});run(0.6);place(1.0,false,lat+0.25);P.th+=0.44;let mx=0,m=0,mw=0;
  for(let i=0;i<200;i++){m=Math.max(m,A.driveStep(-nx*4.7,-ny*4.7));mx=Math.max(mx,depthOf('reef base',1));mw=Math.max(mw,Math.abs(P.w));}
  R.f7={maxMm:mx,maxPush:+m.toFixed(4),maxSpin:+mw.toFixed(2),gap:+gap().toFixed(3),endMm:depthOf('reef base',1)};
  ok(m<=0.0101&&mx<=25&&R.f7.endMm<=3,'(7) 4.7 m/s off-centre into the face: push capped at 1 cm, at most 25 mm in on the way, outside at the end '+JSON.stringify(R.f7));}
// ---- (9) AS8: taking an ALGAE keeps only the held algae's own depths (a placement for the ball), not the links': the 9128
// intake resting on the REEF base face, the robot moved 4 cm into it in one check (driving, under MC6's 5 cm jump), an
// algae given in that same step, then the robot left still: the base still pushes it out, 1 cm a check ----
{A.use('9128r');place(0.4,false);run(0.3);run(0.5,0,{want:true});run(0.6);for(let k=0;k<300;k++)A.driveStep(-nx*0.3,-ny*0.3);for(let k=0;k<50;k++)A.driveStep(0,0);
  const g0=gap(),t0=depthOf('reef base',1);P.x-=nx*0.04;P.y-=ny*0.04;A.give('algae');let m=0,d0=0;
  for(let k=0;k<150;k++){m=Math.max(m,A.driveStep(0,0));if(k===0)d0=depthOf('reef base',1);}
  R.f9={gapTouch:+g0.toFixed(3),touchMm:t0,inMm:d0,ha:A.ss.ha>=0,endMm:depthOf('reef base',1),maxPush:+m.toFixed(4),gap:+gap().toFixed(3)};A.ss.ha=-1;
  ok(R.f9.ha&&R.f9.endMm<=3&&m>0.005&&m<=0.0101&&gap()>g0-0.005,'(9) an algae taken with the intake moved 4 cm into the REEF base: the base still pushes the robot back out (at most 1 cm a check) '+JSON.stringify(R.f9));}
// ---- (8) MC17: the L1 exclusion (MC15) is the own alliance's REEF base through the face being scored only. The joints set
// to the L1 pose with the bumper 1 cm off a face (the gripper's lower edge 2 cm into the trough lip there): nothing at the
// own REEF; the same at the other alliance's REEF counts; and at the own REEF square to a corner (the robot's centre on the
// line through a vertex, pushed in until the gripper is in the base) the part nearest the other face counts ----
{const at=(al,fi,gap,lt=0,corner=false)=>{const Rf=D.reef[al],F=Rf.faces[fi],n=[-F.normal[0],-F.normal[1]],t=[L/2-F.trough.centre[0],W/2-F.trough.centre[1]];
    let ux=n[0],uy=n[1];if(corner){const G=Rf.faces[(fi+1)%6],m=[-G.normal[0],-G.normal[1]];ux=n[0]+m[0];uy=n[1]+m[1];const k=Math.sqrt(ux*ux+uy*uy);ux/=k;uy/=k;}
    const c=[L/2-Rf.centre[0],W/2-Rf.centre[1]],tn=(t[0]-c[0])*n[0]+(t[1]-c[1])*n[1],d=(corner?tn/(n[0]*ux+n[1]*uy):tn)+P.hx+gap;
    P.x=c[0]+ux*d-uy*lt;P.y=c[1]+uy*d+ux*lt;P.th=Math.atan2(-uy,-ux);P.vx=P.vy=P.w=0;};
  const pose=key=>{const pr=A.REEF_SS[key],nm=pr.sp.l1Trough?'l1Trough':'l1Vert',s=pr.sp[nm];A.ss.pose=nm;A.ss.sp='l1';A.ss.j.arm=s[0];A.ss.j.wrist=s[1];A.ss.j.e1=s[2]*IN;A.ss.j.e2=0;return nm;};
  R.f8={};for(const key of ['2910r']){   // (9128's gripper stays above the base at its L1 pose: nothing to exclude)
    A.use(key);const o=R.f8[key]={};
    for(const [k,al,own,corner,gap] of [['own','blue','blue',false,0.01],['other','red','blue',false,0.01],['ownAsRed','red','red',false,0.01],['corner','blue','blue',true,0.02]]){
      g.S.alliance=own;at(al,0,gap,0,corner);o.pose=pose(key);o[k]=depthOf('reef base '+al);}
    g.S.alliance='blue';
    ok(o.own===0&&o.ownAsRed===0&&o.other>0&&o.corner>0,'(8) '+key+' L1 exclusion: the own REEF base through the scored face only (other alliance and other faces count) '+JSON.stringify(o));}}
// ---- cost of a blocked joint step: 2910 under the truss pressing up with L4 held, every step taken back ----
{A.use('2910r');P.x=L/2+0.30;P.y=W/2-3.8227+1.0+W/2-W/2;P.th=0;P.vx=P.vy=P.w=0;run(0.2);A.give('coral');press(B.L4);run(3);
  const st=A.ss.mcStop,u=A.ss.u,N=20000,ss=A.ss,j=ss.j,sv=JSON.stringify(j);let t=performance.now();
  for(let k=0;k<N;k++){A.setTick(16*k);A.drive();}const td=(performance.now()-t)/N;
  t=performance.now();for(let k=0;k<N;k++){A.mstep(0.004);}const tj=(performance.now()-t)/N;
  R.cost={blocked:st,u:+u.toFixed(3),jointsUnchanged:JSON.stringify(ss.j)===sv,msDrive:+td.toFixed(5),msBlockedJointStep:+tj.toFixed(5),msPer250HzStep:+(td+tj).toFixed(5),pushMaxAllChecks:+M.pmax.toFixed(4)};
  ok(st>0&&u<0.9,'2910 pressing the truss is blocked '+JSON.stringify(R.cost));
  }   // timings here run in a vm context (slow global lookups): the browser test measures the per-step cost
console.log(JSON.stringify(R));for(const f of fails)console.log('FAIL',f);
console.log(fails.length?'FAIL':'PASS','reef_mechcollide.test ERRORS []');process.exit(fails.length?1:0);
