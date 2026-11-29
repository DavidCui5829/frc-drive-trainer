/* =========================================================================
   REEFSCAPE auto-align (luq: "make left bumper and right bumper auto align"). While Auto-align left / right is held (LB / RB,
   Q / E on the keyboard; bits ALIGNL / ALIGNR in stick.rb, so replays and rollback see them) the robot drives itself to the
   scoring pose for the LEFT or RIGHT branch (as the driver sees it from the own alliance wall, AA10) of the nearest face of
   its own alliance's REEF. Like Team 2910's drive-to-point: the target is the branch line out from the face at the standoff
   the pose's own kinematics give; with the heading more than 5 deg off, or the mechanism still on its way to the selected
   level, it aims 6 in (0.1524 m) further out first. It drives through the normal drive physics (player.req, so collisions
   still apply), runs after reefControl at 50 Hz, and lets go the moment the button is released (the driver's sticks are
   ignored while it is held). State lives in RS.aa (numbers only; RS is in the rollback snapshot); Math.sqrt only in the
   per-step code, no Date / random. Decisions AA1+ in docs/REEFSCAPE_DECISIONS.md.
   ========================================================================= */
// pre: the further-out point (2910: 6 in); kP / kH: the P gains that take over only near the target (translation within
// about 8 cm, at most vP inside the stopping margin, heading within about 7 deg; the braking profile governs everywhere else); vMin: the slowest it creeps
// while more than 3 mm off; kV: how hard it brakes when above the profile (open-loop voltage drive: a command below the
// actual speed is what sets the braking current); stopK / stopM: margin on the calibrated stopping distance; waitMax: the
// longest it waits out at the pre point for the mechanism; clr: the bumper's clearance from the face when the pose's
// kinematics put it closer (AA3)
const REEF_AA={pre:0.1524,preDeg:5,backDeg:10,kP:15,kH:15,vMin:0.02,vP:0.1,kV:8,stopK:1.1,stopM:0.005,waitMax:2.5,face:0.3,flush:0.01,clr:0.02};
const REEF_AA_LVL={l1:1,l2:2,l3:3,l4:4},REEF_AA_ALG={lowAlgae:1,highAlgae:1},_raf={};
// AA10: the driver's viewing direction along the field (+x from the blue wall at x = 0, -x from the red wall at x = L)
const REEF_AA_FWD={blue:1,red:-1};

/* ---------------- the robot's own braking, from its drive physics (AA4) ----------------
   Once per drivetrain, mass, update rate and speed limit: a copy of the player's robot (same modules, mass, drive and
   steering), driven headless through the sim's own request, steering, physics and battery code at 4000 Hz, nothing else
   touched: full speed ahead from rest, then the request dropped to zero on a decision tick, as the aligner brakes. It
   gives the stopping distance from every speed (table, 0.05 m/s steps), the drive's response time to a new request (tau:
   the decel reaching 63 % of its peak; it includes the steering feedback delay and the motor and tread response), the top
   speed reached, and the acceleration from rest and the average braking (for the heading profile). About 7000 physics steps;
   tests/reef_autoalign.mjs times it. AA6: the copy runs on its own battery, starting full (K.Voc) and sagging with its own
   current: the steering code reads the global battery.V, so that is set to the copy's voltage each step and put back after
   (a calibration during a sag would otherwise cache different stopping tables on different peers); the result depends on
   the key only. A tank drive has no auto-align (null). */
const REEF_AA_CAL={};
// every setting the hidden copy's drive reads is in the key (steering gains, tyre grip, current limits, motor speed, frame
// size), so a settings change gives a fresh table instead of a stale cached one
function reefAlignKey(){return [RP.key||'',player.m,player.I,S.pro?1:0,S.speedLimit||100,S.battR,S.tireFade??0.08,S.steerKP,S.steerKD,S.mu,S.slipCurrent,S.supplyLimit,S.speedAt12,S.brownout,S.bumperIn,S.frameIn].join('|');}
function reefAlignCal(){const key=reefAlignKey();
  if(REEF_AA_CAL[key])return REEF_AA_CAL[key];
  const b=makeBot(true);sizeBot(b);b.m=player.m;b.I=player.I;b.x=b.y=b.th=0;
  const D=dtOf(b);if(D.tank)return null;
  const vcap=D.vmax*(S.speedLimit||100)/100,rq=S.pro?16:40,fb=S.pro?4:40,lag=S.pro?0:Math.round(K.steerDelay/PH);
  let Is=0,V=K.Voc,n=0;const bV=battery.V;
  try{
  const step=()=>{battery.V=V;if(n%rq===0)applyRequest(b);if(n%fb===0)histRead(b,lag);if(n%4===0)for(const md of b.mods)steerControl(b,md,0.001);
    const I=physBot(b,PH,V,true)+K.baseLoad;histPush(b);Is+=(I-Is)*0.05;V=K.Voc-Is*S.battR/1000;n++;};
  b.req={type:'robot',vx:vcap,vy:0,w:0};let v01=0;
  while(n<4000*3){step();if(n===400)v01=b.vx;if(b.vx>=0.98*vcap&&n>=400)break;}
  while(n%80!==0)step();   // brake on a 50 Hz decision tick, as the aligner does
  const v1=b.vx,x1=b.x,vs=[],xs=[];b.req={type:'robot',vx:0,vy:0,w:0};let m=0,pv=v1,amax=0,tau=0;const acc=[];
  while(b.vx>0.003&&m<4000*3){step();m++;if(m%4===0){vs.push(b.vx);xs.push(b.x);const a=(pv-b.vx)/(4*PH);pv=b.vx;acc.push(a);if(m<=400&&a>amax)amax=a;}}
  for(let i=0;i<acc.length;i++)if(acc[i]>=0.63*amax){tau=(i+1)*4*PH;break;}
  const xe=b.x,G=0.05,N=Math.ceil(v1/G)+1,tab=new Float64Array(N+1);
  for(let k=0;k<=N;k++){const g=k*G;if(g>=v1){tab[k]=(xe-x1)+(g*g-v1*v1)/(2*Math.max(1,amax));continue;}
    let i=0;while(i<vs.length&&vs[i]>g)i++;const xi=i<xs.length?xs[i]:xe;tab[k]=xe-xi;}
  for(let k=1;k<=N;k++)if(tab[k]<tab[k-1])tab[k]=tab[k-1];   // monotone
  const r=Math.sqrt(b.mods[0].mx*b.mods[0].mx+b.mods[0].my*b.mods[0].my);
  return REEF_AA_CAL[key]={vcap,vtop:v1,tab,G,tau,acc0:v01/0.1,dec:v1*v1/(2*(xe-x1)),r,steps:n};
  }finally{battery.V=bV;}}
/* AA7: the calibration (about 7000 physics steps) runs ahead of use, outside the 50 Hz step: a reset (reefSSReset) asks for
   it and it runs when the page is next idle (requestIdleCallback, at most 1 s later; else a 0 ms timer), never inside a
   physics step. It is pure given its key (robot, mass, rate, speed limit, battery resistance, tire fade), so when it ran
   changes nothing: an align held before it ran calibrates there and then (the same numbers). A tank drive skips it. */
let REEF_AA_WARM=false;
function reefAlignWarm(){if(REEF_AA_WARM||typeof window==='undefined')return;REEF_AA_WARM=true;
  const go=()=>{REEF_AA_WARM=false;if(!REEF||!REEF.vol)return;if(dtOf(player).tank||REEF_AA_CAL[reefAlignKey()])return;reefAlignCal();};
  if(window.requestIdleCallback)window.requestIdleCallback(go,{timeout:1000});else setTimeout(go,0);}
// the fastest speed from which the robot can still stop within d (calibrated table, with the margin)
function reefAlignVmax(C,d){d=(d-REEF_AA.stopM)/REEF_AA.stopK;if(d<=0)return 0;const t=C.tab,N=t.length-1;if(d>=t[N])return N*C.G;
  let lo=0,hi=N;while(hi-lo>1){const mid=(lo+hi)>>1;if(t[mid]<=d)lo=mid;else hi=mid;}const f=t[hi]>t[lo]?(d-t[lo])/(t[hi]-t[lo]):0;return (lo+f)*C.G;}
// the horizon the aligner looks ahead: one 50 Hz decision period, the request's wait for its next application (none when
// the request rate divides 50 Hz, as both of the sim's do) and the drive's measured response
function reefAlignT(C){const rq=S.pro?16:40;return 0.02+(80%rq?rq*PH:0)+C.tau;}

/* ---------------- standoff from the pose kinematics (AA3) ----------------
   For the pose's setpoint, the CAD gripper (reefKinFK) gives the held coral's centre and axis; its lower end goes on the
   branch's own axis line (through the seat along the branch, REEF.vol.br) at that end's height. That is where a coral
   reaching the seat lines up with the branch, and where one held above the branch is caught by its tip and slides on
   (RA14). The robot centre is then that far out from the face; the bumper gap is never under clr (2 cm). Cached per
   profile and pose; worked out from the blue face of the branch (the 12 faces are the same shape). */
const REEF_AA_GAPC={};
function reefAlignGap(pr,name,lvl){const k=pr.key+'|'+name;if(REEF_AA_GAPC[k]!=null)return REEF_AA_GAPC[k];
  const s=pr.sp[name],V=REEF.vol;if(!s||!pr.kin||!V)return REEF_AA.clr;
  const q=reefKinFK(pr.kin,s[0],s[1],s[2]*REEF_IN,false,{}),T=V.trough.find(t=>t.al==='blue'&&t.face===0),br=V.br.find(x=>x.al==='blue'&&x.face===0&&x.lvl===lvl);
  if(!T||!br)return REEF_AA.clr;
  const h=CORAL_LEN/2,e1z=q.z+q.az*h,e2z=q.z-q.az*h,ex=e1z<e2z?q.x+q.ax*h:q.x-q.ax*h,ez=e1z<e2z?e1z:e2z;
  const sn=(br.seat[0]-T.cx)*T.nx+(br.seat[1]-T.cy)*T.ny,dn=br.dir[0]*T.nx+br.dir[1]*T.ny,dz=br.dir[2],pn=Math.abs(dz)>1e-6?sn+dn*(ez-br.seat[2])/dz:sn;
  const sg=q.x<0?1:-1,g=pn-sg*ex-player.hx;   // rear: the robot's +x points out of the REEF; front: into it
  return REEF_AA_GAPC[k]=g>REEF_AA.clr?g:REEF_AA.clr;}

// the level or reef-algae pose the driver has selected (also while placing it), or null
function reefAlignSel(ss){if(!ss)return null;const s=ss.sp==='place'?ss.last:ss.sp;return REEF_AA_LVL[s]||REEF_AA_ALG[s]?s:null;}
// which end of the robot faces the REEF for pose name (true: the rear): where the CAD gripper holds the coral at its setpoint
function reefAlignRear(pr,name){const s=pr.sp[name],K=pr.kin;if(s&&K){reefKinFK(K,s[0],s[1],s[2]*REEF_IN,false,_raf);return _raf.x<0;}
  return /B$/.test(name)||!!(pr.rear&&pr.rear[name]);}
// the pose an align with no level selected lines up for: the robot's rear L4 (both robots score L4 over the back)
function reefAlignDefPose(pr){return pr.sp.l4B?'l4B':null;}
/* the target pose for face fi (own alliance al), branch side lr (1 left, 2 right); writes A.tx, A.ty, A.th, A.nx, A.ny */
function reefAlignTarget(A,b,al,fi,lr){const V=REEF.vol,T=V.trough.find(t=>t.al===al&&t.face===fi),ss=RS.ss,pr=RP.ss,sel=reefAlignSel(ss);
  const lvl=sel&&REEF_AA_LVL[sel]>1?REEF_AA_LVL[sel]:pr&&!sel?4:2,tx=-T.ny,ty=T.nx;
  // branch lateral offset along the face (tangent t). AA10: left / right as the driver sees it from the own alliance wall
  // (luq: "the auto align side should change when scoring on opposite side of reef"): someone standing in front of the
  // face has -t on the left; the driver sees the same on a face whose normal points back toward the driver wall (n . fwd < 0:
  // face AB and the two beside it) and mirrored on the far half (n . fwd > 0), so there left is +t. That is the branch
  // further toward the driver's left, from the face and alliance only (latched with the face), whichever end scores
  let u=0;if(!REEF_AA_ALG[sel]){let lo=1e9,hi=-1e9;for(const q of V.br){if(q.al!==al||q.face!==fi||q.lvl!==lvl)continue;const k=(q.seat[0]-T.cx)*tx+(q.seat[1]-T.cy)*ty;if(k<lo)lo=k;if(k>hi)hi=k;}
    const far=T.nx*REEF_AA_FWD[al]>0;u=(lr===1)!==far?lo:hi;}   // reef algae: the face centre
  let rear,gap=REEF_AA.flush;
  if(pr&&ss){const name=sel?reefPoseName(ss,sel):reefAlignDefPose(pr),L=REEF_AA_LVL[sel]||(sel?0:4);
    const gn=REEF_DROP[name]&&pr.sp[REEF_DROP[name]]?REEF_DROP[name]:name;   // a profile that places by dropping (9128, RA39): where the coral ends up
    rear=name&&pr.sp[name]?reefAlignRear(pr,name):true;gap=name&&L>1&&pr.sp[name]?reefAlignGap(pr,gn,L):REEF_AA.flush;}   // L1 / reef algae: 1 cm
  else rear=A.end<0;   // no mechanism (MK5n): the end chosen at the press
  const d=b.hx+gap;A.tx=T.cx+tx*u+T.nx*d;A.ty=T.cy+ty*u+T.ny*d;A.th=Math.atan2(-T.ny,-T.nx)+(rear?Math.PI:0);A.nx=T.nx;A.ny=T.ny;A.gap=gap;return sel;}
// the nearest face: bearing from the REEF centre against each face's normal, plus a little of the turn it needs
function reefAlignFace(A,b,al){const V=REEF.vol,c=V.reefC[al],be=Math.atan2(b.y-c[1],b.x-c[0]),ss=RS.ss,sel=reefAlignSel(ss),rs=!sel||!RP.ss||reefAlignRear(RP.ss,reefPoseName(ss,sel));let best=-1,bc=1e9,be2=1;
  for(const T of V.trough){if(T.al!==al)continue;const fa=Math.atan2(-T.ny,-T.nx),ef=Math.abs(wrapPi(b.th-fa)),er=Math.PI-ef;
    const end=RP.ss?-1:ef<=er?1:-1,turn=RP.ss?(rs?er:ef):Math.min(ef,er);   // a mechanism robot: the end its selected level scores from (rear by default); a drive base takes the nearer end
    const cost=Math.abs(wrapPi(be-Math.atan2(T.ny,T.nx)))+REEF_AA.face*turn;if(cost<bc){bc=cost;best=T.face;be2=end;}}
  A.face=best;A.end=be2;}
function reefAlignNew(){return {on:0,face:-1,end:-1,ph:0,vx:0,vy:0,w:0,tx:0,ty:0,th:0,nx:0,ny:0,d:0,he:0,ok:false,t:0,wt:0,wait:false,gap:0};}
// 50 Hz, after reefControl: overrides player.req while an align button is held
function reefAlign(dt){if(!REEF||!REEF.vol)return;const A=RS.aa||(RS.aa=reefAlignNew()),rb=stick.rb|0,B=REEF_BTN;
  const lr=rb&B.ALIGNL?(rb&B.ALIGNR&&A.on===2?2:1):rb&B.ALIGNR?2:0,b=player,ss=RS.ss,D=dtOf(b);
  // released, disabled, browned out, braking or climbing: the sticks (or nothing) drive from this tick. Only this driver's
  // inputs and robot state count (AA8): it runs for every driver (split screen, a host's remote drivers), so a menu or
  // Settings open on this screen acts through the input layer (pollInput zeroes the local stick.rb), never here
  if(!lr||!robotsEnabled()||battery.brown||D.tank||stick.a||(ss&&(ss.sp==='climb'||ss.sp==='climbed'))){A.on=0;A.ok=false;A.wait=false;return;}
  const al=S.alliance==='red'?'red':'blue',C=reefAlignCal();if(!C){A.on=0;return;}const Th=reefAlignT(C);
  if(!A.on){reefAlignFace(A,b,al);A.ph=0;A.t=0;A.wt=0;}   // a new press: pick the face (kept while held)
  A.on=lr;A.t+=dt;
  const sel=reefAlignTarget(A,b,al,A.face,lr);
  // heading first (2910: more than 5 deg off, aim 6 in further out); back out only past 10 deg. The mechanism on its way to
  // the selected level also waits out there (2910 does this for L4 over the back), but not while placing (the place pose
  // changes the pose for a moment) and for at most waitMax s
  const he=wrapPi(A.th-b.th),ahe=he<0?-he:he,R2D=180/Math.PI;
  if(A.ph===0&&ahe*R2D<=REEF_AA.preDeg)A.ph=1;else if(A.ph===1&&ahe*R2D>REEF_AA.backDeg)A.ph=0;
  const wait=!!(sel&&ss&&ss.sp!=='place'&&ss.u<0.98&&A.wt<REEF_AA.waitMax);if(wait)A.wt+=dt;else if(ss&&ss.u>=0.98)A.wt=0;A.wait=wait;
  const pre=A.ph===0||wait;
  // while still turning, the robot box reaches further toward the face than its half length: the goal moves out by that
  // much (back to the target as the heading arrives), so a corner never clips the REEF on the way in
  const an=b.th-Math.atan2(A.ny,A.nx),ca=Math.cos(an),sa=Math.sin(an),ext=b.hx*(ca<0?-ca:ca)+b.hy*(sa<0?-sa:sa)-b.hx;
  const out=(pre?REEF_AA.pre:0)+(ext>0?ext:0);let gx=A.tx+A.nx*out,gy=A.ty+A.ny*out;
  // translation (luq: "don't slow down the robot when going to the reef"): top speed and the drive's own full acceleration
  // (the command is not ramped); braking only once the distance left, looked ahead by Th, is what the robot needs to stop
  // from its speed (its calibrated stopping distance, 10 % + 5 mm margin); within about 8 cm a P term (never below 2 cm/s
  // while more than 3 mm off) finishes it, so the command goes to zero at the target instead of chattering
  const ex=gx-b.x,ey=gy-b.y,d=Math.sqrt(ex*ex+ey*ey),vr=d>1e-9?(b.vx*ex+b.vy*ey)/d:0,dp=d-(vr>0?vr*Th:0);
  // (inside the stopping margin the profile allows 0: the bounded P term, at most vP, finishes the last centimetre)
  const vd=Math.min(C.vcap,Math.max(reefAlignVmax(C,dp),Math.min(REEF_AA.kP*d,REEF_AA.vP)),d>0.003?Math.max(REEF_AA.kP*d,REEF_AA.vMin):REEF_AA.kP*d);
  let vc=vd-REEF_AA.kV*(vr>vd?vr-vd:0);if(vc<0)vc=0;
  A.vx=d>1e-9?ex/d*vc:0;A.vy=d>1e-9?ey/d*vc:0;
  // heading: the same, braking at half of what the drive's braking gives at the module radius (the wheels' grip is shared with braking the translation; 80 % overshot 15 deg on 9128), capped at 80 % of the robot's top
  // turn rate; P (15 rad/s per rad) only within about 7 deg
  const aw=0.5*C.dec/C.r,wcap=0.8*maxAngRate(b),wb=b.w||0,hp=ahe-(he*wb>0?Math.abs(wb)*Th:0);
  A.w=(he<0?-1:1)*Math.min(wcap,hp>0?Math.sqrt(2*aw*hp):0,REEF_AA.kH*ahe);
  // field frame through the drive's own 'auto' request (re-evaluated at the module rate as the robot turns); the
  // reset-heading offset is taken out, so the robot drives on its true (vision) pose
  const o=b.offset||0,co=Math.cos(o),so=Math.sin(o);
  b.req={type:'auto',fx:A.vx*co+A.vy*so,fy:-A.vx*so+A.vy*co,w:A.w};
  const fx=A.tx-b.x,fy=A.ty-b.y;A.d=Math.sqrt(fx*fx+fy*fy);A.he=ahe;A.ok=!pre&&A.d<=0.01&&ahe<=Math.PI/180;}
function reefAlignView(){const A=RS.aa;if(!A)return {on:0};return {on:A.on,face:A.face,end:A.end,ph:A.ph,t:A.t,tx:A.tx,ty:A.ty,th:A.th,d:A.d,heDeg:A.he*180/Math.PI,ok:A.ok,wait:A.wait,gap:A.gap,vx:A.vx,vy:A.vy,w:A.w};}
/* the target on the carpet while aligning: the robot's footprint outline with a bar across its front (one line draw; rebuilt
   when the robot's size changes); yellow, light blue while it waits out for the mechanism */
let REEF_AA_MESH=null;
function reefAlignDraw(){const A=RS.aa,on=!!(A&&A.on);if(!on){if(REEF_AA_MESH)REEF_AA_MESH.visible=false;return;}
  if(REEF_AA_MESH&&(REEF_AA_MESH.userData.hx!==player.hx||REEF_AA_MESH.userData.hy!==player.hy)){scene.remove(REEF_AA_MESH);REEF_AA_MESH.geometry.dispose();REEF_AA_MESH.material.dispose();REEF_AA_MESH=null;}
  if(!REEF_AA_MESH){const hx=player.hx,hy=player.hy,p=[-hx,-hy,hx,-hy,hx,-hy,hx,hy,hx,hy,-hx,hy,-hx,hy,-hx,-hy,hx-0.06,-hy*0.6,hx-0.06,hy*0.6],v=[];
    for(let i=0;i<p.length;i+=2)v.push(p[i],0,-p[i+1]);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    REEF_AA_MESH=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xffd34a,transparent:true,opacity:0.75,depthWrite:false}));REEF_AA_MESH.userData.hx=hx;REEF_AA_MESH.userData.hy=hy;REEF_AA_MESH.frustumCulled=false;REEF_AA_MESH.renderOrder=2;scene.add(REEF_AA_MESH);}
  // the bar marks the robot's front; a rear-scoring pose faces the REEF with its back
  REEF_AA_MESH.material.color.setHex(A.wait?0x7cc8ff:0xffd34a);
  REEF_AA_MESH.visible=true;REEF_AA_MESH.position.set(A.tx-L/2,0.012,-(A.ty-W/2));REEF_AA_MESH.rotation.set(0,A.th,0);}
