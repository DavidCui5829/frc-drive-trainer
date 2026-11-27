// REEFSCAPE mechanism collision, node vm (no browser) on the real assets/field_reef.json: the superstructure (robots.js,
// superstructure.js) with mechcollide.js's drive check (reefMechDrive, called every 16th tick as collideBot does) and joint
// step. (1) 9128 placed at rear L4 2.9 cm off face A, then home to the cradle: the end effector leaving the branch it was
// allowed in is never pushed out more than 1 cm a check; (2) 9128's intake deploying with the front bumper 1 cm off a face:
// at most 1 cm a check, the robot ends with the intake outside the base; (3) 9128 flush at rear L2 going home to the cradle:
// the arm stops at the REEF (steady, no jitter, the gripper waits), and goes on to the cradle once the robot backs off;
// the 2910 arm pressing the BARGE truss every step: the cost of a blocked joint step.   node tests/reef_mechcollide.test.mjs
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
  this.api={use(k){RP=BOTS[k];reefSSReset();},get ss(){return RS.ss;},RS,player,stick,REEF_BTN,REEF_SS,step,
    tick(bits,{want=false,shoot=false}={}){stick.rb=bits;RS.want=want;RS.shoot=shoot;reefControl(0.02);let m=0;for(let i=0;i<5;i++)m=Math.max(m,step());return m;},
    give:k=>reefGive(k),view:()=>reefSSView(RS.ss),mcView:m=>reefMCView(m),field:()=>reefMCField(),drive:()=>reefMechDrive(player),mstep:dt=>reefMechStep(player,RS.ss,RP.ss,dt),
    setTick:t=>{tick=t;}};`,g);
const A=g.api,B=A.REEF_BTN,P=A.player,IN=0.0254;
const T=D.reef.blue.faces[0],c0=[L/2-D.reef.blue.centre[0],W/2-D.reef.blue.centre[1]],nx=-T.normal[0],ny=-T.normal[1],tc=[L/2-T.trough.centre[0],W/2-T.trough.centre[1]];
const tipA=D.reef.blue.branches.A.L2.tip,lat=((L/2-tipA[0])-tc[0])*(-ny)+((W/2-tipA[1])-tc[1])*nx;
// robot on branch A of face A/B, bumper gap off the face; back: its rear to the REEF
const place=(gap,back)=>{const d=P.hx+gap;P.x=tc[0]+nx*d-ny*lat;P.y=tc[1]+ny*d+nx*lat;P.th=Math.atan2(-ny,-nx)+(back?Math.PI:0);P.vx=P.vy=P.w=0;};
const gap=()=>(P.x-tc[0])*nx+(P.y-tc[1])*ny-P.hx;
const run=(s,bits=0,o)=>{let m=0;for(let k=0;k<s/0.02;k++)m=Math.max(m,A.tick(bits,o));return m;};
const press=bit=>{let m=A.tick(bit);return Math.max(m,A.tick(0));};
const M=A.field();
// ---- (1) rear L4 placed 2.9 cm off, then home: the gripper leaves the branch, at most 1 cm a check ----
{A.use('9128r');place(0.029,true);run(0.3);A.give('coral');let m=press(B.L4);m=Math.max(m,run(3));const pose=A.ss.pose,g0=gap();
  m=0;A.ss.hc=-1;m=press(B.STOW);m=Math.max(m,run(3));
  R.f1={pose,pose2:A.ss.pose,maxPush:+m.toFixed(4),gapBefore:+g0.toFixed(4),gapAfter:+gap().toFixed(4)};
  ok(pose==='l4B'&&m<=0.0101,'(1) rear L4 2.9 cm off then home: at most 1 cm a check '+JSON.stringify(R.f1));}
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
