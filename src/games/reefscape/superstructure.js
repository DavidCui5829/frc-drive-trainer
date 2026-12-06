/* =========================================================================
   REEFSCAPE superstructure (M3): the setpoint state machine (50 Hz, reefControl) and the joints, intake, hold, release,
   coral-station feed and deep climb (250 Hz, reefSSPhysAll, first thing in reefStep). Per-driver state lives in RS.ss
   (numbers, strings and booleans only, pieces by their REEFP.pieces index), so a rollback snapshot of RS covers it.
   Everything no-ops when the robot has no REEFSCAPE profile (RP.ss), e.g. the MK5n drive base. Optional profile parts
   (M4, 9128): no wrist (joints.wrist absent: the gripper is rigid), no climber (climb absent: CLIMB does nothing), poses
   reached over the rear (rear: hold point mirrored), algae poses on the side that faces their target (ss.as, AS2), a
   joint-order guard (guard), a release that waits for the place pose (placeGate 'pose') and a net shot (netShot, AS4).

   Joint model: a profile's joints.*.prof is a trapezoidal motion profile (2910: its code's Motion Magic limits, reefTrap);
   otherwise (9128, MoSim) each PID gives a velocity command clamped to the joint's top speed, integrated with explicit
   Euler at 250 Hz (stable there: arm k*dt 0.115, wrist 0.34, elevator 0.04; not at 50 Hz).
   A held piece is gripped rigidly: it sits where the CAD gripper (kin) is at the current joints, so the setpoints are what
   line it up with a branch (both robots' scoring setpoints are solved through kin for the scoring hold, bumper flush).
   ========================================================================= */
const REEF_IN=0.0254,REEF_R2D=180/Math.PI;
const REEF_ALG_SP={lowAlgae:1,highAlgae:1,stack:1};
const REEF_CORAL_IN={groundCoral:1,groundCoralH:1,stationCoral:1},REEF_ALGAE_IN={groundAlgae:1,lowAlgaeF:1,lowAlgaeB:1,highAlgaeF:1,highAlgaeB:1,stackAlgae:1,stackAlgaeF:1};
function reefSSNew(prof){const z=()=>({arm:0,wrist:0,e1:0,e2:0,cl:0,fold:0}),st=prof.sp.stow,e0=st[2]*REEF_IN/2,j=z();   // the joints start at stow (2910: 0, 0, 0; 9128: arm 110)
  j.arm=st[0];j.wrist=st[1];j.e1=j.e2=e0;if(prof.fold)j.fold=prof.kin.fold;   // 9128: the intake starts folded up inside the frame (luq)
  return {key:prof.key,sp:'stow',last:null,mode:'coral',imode:'normal',station:false,face:1,barge:1,
    j,v:z(),eP:{arm:0,wrist:0,e1:0,e2:0},I:{wrist:0},armMax:prof.joints.arm.max,
    tg:{arm:st[0],wrist:st[1],ext:st[2]*REEF_IN,cl:0},pose:'stow',from:'stow',e0:{arm:0,wrist:0,ext:0},u:1,fh:{x:0,y:0,z:0.45,ax:0,ay:1,az:0},
    hc:-1,ha:-1,pc:-1,pa:-1,es:'stow',esT:0,esNeed:0,place:0,placeT:0,rollT:0,stT:0,
    climb:{ph:'none',T:0,cage:-1,extT:0,lift:0},pb:0,pw:false,ps:false,ia:false,lp:{x:0,z:0,ok:false},lv:{x:0,z:0},
    dep:false,home:false,rl:0,rn:0,hcc:-1,ho:false,hf:0,hgx:0,hgz:0,hax:1,haz:0,ci:false,ao:prof.kin&&prof.kin.algaeReach?prof.kin.algae:0,
    as:prof.rear?-1:1,aon:false,dropOk:0,dropT:0};}   // dropOk / dropT (RA40): the level's pose was reached after Place, so the drop may run; how long it has run   // as: the algae side (+1 front, -1 rear; starts on the robot's usual scoring side), aon: it is being chosen (AS2)   // dep: the intake has deployed once (stays down); home: play started (rest = the cradle); rl / rn: floating roller deg / its need this step; hcc: a coral in the cradle (super cycling); ho: it is being handed to the gripper, hf: how far (0 cradle .. 1 seat); ci: intaking into the cradle with an algae held; ao: the held algae's distance down the arm now (9128: pinched in the arc when carried, out on the wheels at the algae poses)

/* ---------------- hold poses (robot frame: x forward from the robot centre, y left, z up; axis = coral axis) ---------------- */
const REEF_HOLD_C={};
function reefHoldTable(hx){const key=hx.toFixed(4);if(REEF_HOLD_C[key])return REEF_HOLD_C[key];
  // bumper flush on a REEF face: the robot centre is (trough edge radius + hx) from the reef centre; branch tips sit a little
  // further in. Measured from the blue face AB (red mirrors): trough edge 0.8317 m, branch tips 0.778 m, tip z per level.
  let trR=0.8317;const tip={2:[0.7781,0.793,0.8192,0.5736],3:[0.7781,1.1961,0.8192,0.5736],4:[0.7796,1.8287,0,1]};
  const B=typeof REEF!=="undefined"&&REEF&&REEF.D&&REEF.D.reef&&REEF.D.reef.blue.faces?REEF.D.reef.blue:null;
  if(B){const cx=B.centre[0],cy=B.centre[1],f=B.faces[0],n=f.normal,br=B.branches[f.branches[0]];
    trR=(f.trough.centre[0]-cx)*n[0]+(f.trough.centre[1]-cy)*n[1];
    for(const l of [2,3,4]){const t=br['L'+l];tip[l]=[(t.tip[0]-cx)*n[0]+(t.tip[1]-cy)*n[1],t.tip[2],t.dir[0]*n[0]+t.dir[1]*n[1],t.dir[2]];}}
  const T={},Y={ax:0,ay:1,az:0},V={ax:0,ay:0,az:1},e=(x,z,a)=>Object.assign({x,y:0,z},a||Y);
  // Ln front: the coral lies along the branch, 0.06 m short of the tip (its scored seat is 0.10 m short of the tip)
  for(const l of [2,3,4]){const [r,z,dh,dz]=tip[l],x=hx+trR-r;T['l'+l+'F']={x:x+0.06*dh,y:0,z:z-0.06*dz,ax:-dh,ay:0,az:dz};}
  // station coral: the end effector reaches over the bumper to the chute exit, where a robot flush against the station
  // gets the fed coral (the chute exit is 0.10 m in front of the station face) [placeholder, not measured]
  Object.assign(T,{l1Trough:e(hx+0.10,0.56),l1Vert:e(hx+0.10,0.60,V),groundCoral:e(hx+0.12,0.057),stationCoral:e(hx-0.10,0.93,V),
    groundAlgae:e(hx+0.25,0.22),lowAlgaeF:e(hx+0.153,0.909),highAlgaeF:e(hx+0.153,1.313),stackAlgae:e(hx+0.20,0.47),processor:e(hx+0.25,0.43),
    barge:e(0.10,2.45),bargePlace:e(0.10,2.45),coralStow:e(-0.05,0.75),algaeStow:e(0,0.95),l1High:e(0.05,0.80),stow:e(0,0.45),climb:e(0,0.45),climbed:e(0,0.45)});
  // back variants face the other way: x and the axis's x mirror
  for(const k of ['l2','l3','l4','lowAlgae','highAlgae']){const f=T[k+'F'];T[k+'B']={x:-f.x,y:0,z:f.z,ax:-f.ax,ay:f.ay,az:f.az};}
  T.l4BPlace=T.l4B;
  return REEF_HOLD_C[key]=T;}
/* the CAD gripper (profile kin, the robot's model): where its coral seat (centre and axis) or algae centre is for joints
   arm, wrist (deg) and extension (m), robot frame. 'arm' (2910): arm pivot, the wrist pivot riding the carriage along the
   arm, the seat on the wrist; 'elevator' (9128): the arm pivot on the carriage, the coral centre down the arm (seat) and
   coralOff along its axis (the axis is perpendicular to the arm, in the swing plane). */
const REEF_ALGAE_POSE={algaeStow:1,groundAlgae:1,stackAlgae:1,processor:1,barge:1,bargePlace:1,lowAlgaeF:1,lowAlgaeB:1,highAlgaeF:1,highAlgaeB:1,
  stackAlgaeF:1,processorF:1,bargeF:1,bargePlaceF:1};
function reefKinFK(K,arm,wrist,ext,algae,out,ad,hz){const R=Math.PI/180,a=arm*R;out=out||{};
  if(K.kind==='elevator'){const d=algae?(ad||K.algae):K.seat,o=algae?0:K.coralOff||0,c=Math.cos(a),s=Math.sin(a);out.x=K.pivot[0]+d*c-o*s;out.z=K.pivot[1]+ext+d*s+o*c;out.ax=-s;out.az=c;return out;}
  const P=K.pivot,W=K.wrist,q=algae?K.algae:hz?K.coralH:K.coral,ca=Math.cos(a),sa=Math.sin(a),vx=W[0]-P[0]+ext,vz=W[1]-P[1],f=(arm-wrist)*R,cf=Math.cos(f),sf=Math.sin(f),dx=q[0]-W[0],dz=q[1]-W[1];
  out.x=P[0]+vx*ca-vz*sa+dx*cf-dz*sf;out.z=P[1]+vx*sa+vz*ca+dx*sf+dz*cf;if(hz){out.ax=out.az=0;return out;}const A=K.coralAx,n=Math.sqrt(A[0]*A[0]+A[1]*A[1]);out.ax=(A[0]*cf-A[1]*sf)/n;out.az=(A[0]*sf+A[1]*cf)/n;return out;}   // unit axis (the CAD's is 0.9997 long)
/* where a held piece is (robot frame). A robot with CAD kinematics grips it rigidly (luq: "it can't shift angles irl"): the
   coral centre and axis (or the algae centre) are fixed in the end effector, so the hold is the gripper at the joints as
   they are now; it moves only with the joints (no blending toward a pose, no turning onto a branch). The algae point is
   used while an algae is held or pulled in, or when the pose is an algae pose and no coral is involved. A profile without
   kin keeps the field hold table, blended from the last pose by joint progress u. */
function reefHoldLocal(b,ss,out){const pr=REEF_SS[ss.key],K=pr&&pr.kin;
  if(K){const j=ss.j,al=ss.ha>=0||ss.pa>=0||(ss.hc<0&&ss.pc<0&&!!REEF_ALGAE_POSE[ss.pose]),hz=!al&&reefHz(ss,K);reefKinFK(K,j.arm,j.wrist,j.e1+j.e2,al,out,ss.ao,hz);out.y=0;
    if(al||hz){out.ax=0;out.ay=1;out.az=0;}else out.ay=0;return out;}
  const H=reefHoldTable(b.hx),t0=H[ss.pose]||H.stow,f=ss.fh,u=ss.u,t=pr&&pr.rear&&pr.rear[ss.pose]?reefMirror(t0):t0;
  out.x=f.x+(t.x-f.x)*u;out.y=f.y+(t.y-f.y)*u;out.z=f.z+(t.z-f.z)*u;
  let ax=f.ax+(t.ax-f.ax)*u,ay=f.ay+(t.ay-f.ay)*u,az=f.az+(t.az-f.az)*u;const n=Math.sqrt(ax*ax+ay*ay+az*az);
  if(n<1e-6){ax=t.ax;ay=t.ay;az=t.az;}else{ax/=n;ay/=n;az/=n;}out.ax=ax;out.ay=ay;out.az=az;return out;}
// where the intake looks for a piece (robot frame): the gripper, except a pickup the profile takes at its field table point
// (kin.table: 9128's front four-bar intake for ground / station coral); the found piece is then pulled into the gripper
function reefCapLocal(b,ss,pr,out,pose){pose=pose||ss.pose;const K=pr.kin;if(K&&K.table[pose]){const H=reefHoldTable(b.hx),t=H[pose]||H.stow,m=pr.rear&&pr.rear[pose]?reefMirror(t):t;out.x=m.x;out.y=m.y;out.z=m.z;return out;}
  return reefHoldLocal(b,ss,out);}
// world pose of the hold point and the effector velocity (robot velocity + w x r, plus the joints' own motion lv)
function reefHoldPose(b,ss,kind,out){out=out||{};const l=reefHoldLocal(b,ss,_rhl),c=Math.cos(b.th),s=Math.sin(b.th),rx=l.x*c-l.y*s,ry=l.x*s+l.y*c;
  out.x=b.x+rx;out.y=b.y+ry;out.z=l.z+(ss.climb.lift||0);out.ax=l.ax*c-l.ay*s;out.ay=l.ax*s+l.ay*c;out.az=l.az;
  const lx=ss.lv?ss.lv.x:0,lz=ss.lv?ss.lv.z:0;out.rvx=b.vx-b.w*ry;out.rvy=b.vy+b.w*rx;out.vx=out.rvx+lx*c;out.vy=out.rvy+lx*s;out.vz=lz;return out;}   // rv: the robot's part only
const _rhl={},_rhw={},_rcl={},_rkt={},_rsn={},_rsw={};
/* L1 intake mode ("hotdog", 2910: kin.coralH): the coral lies across the gripper's mouth, its axis along the robot's y, as
   2910's code holds a horizontal coral (INTAKE_CORAL_FROM_GROUND_HORIZONTALLY, HOLD_CORAL_HORIZONTAL). The mode changes
   only while no coral is held or being pulled in, so the mode is the held coral's orientation. */
const reefHz=(ss,K)=>ss.imode==='l1'&&!!(K&&K.coralH);
// the indexer cradle's coral (profile cradle: robot frame x, z; the coral lies along the robot) in the field frame, with the
// robot's velocity there
const REEF_CRADLE_POSE={cradle:1,groundCoral:1,stationCoral:1};
function reefCradleW(b,C,c,s,out){const rx=C.x*c,ry=C.x*s;out.x=b.x+rx;out.y=b.y+ry;out.z=C.z;out.ax=c;out.ay=s;out.az=0;out.vx=b.vx-b.w*ry;out.vy=b.vy+b.w*rx;return out;}
// a piece's offset (robot frame: x, y, and z) from the nearest point of the segment capture point (CX, CY, CZ) -> T
function reefSegNear(p,CX,CY,CZ,T,c,s){const ux=T.x-CX,uy=T.y-CY,uz=T.z-CZ,wx=p.x-CX,wy=p.y-CY,wz=p.z-CZ,uu=ux*ux+uy*uy+uz*uz;let t=uu>1e-12?(wx*ux+wy*uy+wz*uz)/uu:0;t=t<0?0:t>1?1:t;
  const ex=wx-ux*t,ey=wy-uy*t,o=_rsn;o.x=ex*c+ey*s;o.y=-ex*s+ey*c;o.z=wz-uz*t;return o;}
/* 9128's floating roller (luq: the first, front-most intake roller floats; it swings up to 20.950804 deg about its own
   shaft). Its 5 in 30A star wheels' centre for each lift angle (robot frame, intake deployed), worked out once per profile
   (cos / sin there only). reefRollerNeed: the smallest lift that clears a coral sample sphere at (x, y, z) robot frame
   (the roller resting on it); -1 when even full lift does not clear it; 0 when it is not under the wheels. */
function reefRollerTab(R){if(R._t)return R._t;const N=R.n,t=new Float64Array(2*(N+1)),dx=R.c[0]-R.pivot[0],dz=R.c[1]-R.pivot[1];
  for(let k=0;k<=N;k++){const a=R.max*k/N*Math.PI/180,c=Math.cos(a),s=Math.sin(a);t[2*k]=R.pivot[0]+dx*c-dz*s;t[2*k+1]=R.pivot[1]+dx*s+dz*c;}
  return R._t=t;}
function reefRollerLift(R,x,z,r){const t=reefRollerTab(R),N=R.n,rr=(r+R.r)*(r+R.r);   // the roller rests on what is under it (its wheels' squeeze is in the box contact, sq)
  for(let k=0;k<=N;k++){const ex=x-t[2*k],ez=z-t[2*k+1];if(ez>=0||ex*ex+ez*ez>=rr)return R.max*k/N;}   // above the wheel centre: not under it
  return -1;}
function reefRollerNeed(ss,pr,b,p){const R=pr.roller;if(ss.j.fold>1)return 0;const S=pieceSamples(p,_rrs),c=Math.cos(b.th),s=Math.sin(b.th);let need=0;
  for(let k=0;k<S.length;k+=4){const ex=S[k]-b.x,ey=S[k+1]-b.y,y=-ex*s+ey*c;if(y>R.hw||y<-R.hw)continue;const a=reefRollerLift(R,ex*c+ey*s,S[k+2],S[k+3]);if(a<0)return -1;if(a>need)need=a;}
  if(need>ss.rn)ss.rn=need;return need;}
const _rrs=[];
// a hold pose reached over the rear instead of the front: x and the axis's x mirror (cached on the pose)
function reefMirror(t){return t._m||(t._m={x:-t.x,y:t.y,z:t.z,ax:-t.ax,ay:t.ay,az:t.az});}

/* ---------------- state machine (50 Hz) ---------------- */
// a level's drop pose (RA39, profile placeDrop: 9128): where Place takes the mechanism from the level's pose
const REEF_DROP={l2F:'l2FDrop',l2B:'l2BDrop',l3F:'l3FDrop',l3B:'l3BDrop',l4F:'l4FDrop',l4B:'l4BDrop'},REEF_DROPPED={l2FDrop:1,l2BDrop:1,l3FDrop:1,l3BDrop:1,l4FDrop:1,l4BDrop:1};
function reefOwnReef(al){const c=REEF.D.reef[al].centre;return [REEF.fx(c),REEF.fy(c)];}
function reefPoseName(ss,sp){sp=sp||ss.sp;
  switch(sp){
    case 'stow':{const h=ss.home&&(REEF_SS[ss.key]||{}).home;   // 9128 after play starts: the cradle, empty or holding a coral (an algae keeps its stow)
      if(h&&ss.ha<0)return h;
      return ss.hc>=0?(ss.imode==='l1'?'l1High':'coralStow'):ss.ha>=0?'algaeStow':'stow';}
    case 'intake':{const pr=REEF_SS[ss.key]||{};if(ss.mode==='algae')return 'groundAlgae';
      if(ss.imode==='l1'&&pr.sp&&pr.sp.groundCoralH)return 'groundCoralH';   // L1 intake mode: the horizontal ground intake (2910)
      return ss.station&&!pr.noStation?'stationCoral':'groundCoral';}
    case 'l1':return ss.imode==='l1'?'l1Trough':'l1Vert';
    case 'l2':case 'l3':case 'l4':case 'lowAlgae':case 'highAlgae':{const sd=REEF_AS_SP[sp]?ss.as:ss.face,n=sp+(sd>0?'F':'B'),pr=REEF_SS[ss.key];   // reef algae: the algae side (AS2)
      return pr&&!pr.sp[n]?sp+(sd>0?'B':'F'):n;}   // a robot with this pose on one side only uses that side
    // the net, processor and mark algae: the profile's own pose is its usual side (9128: rear), the F one the front (AS1)
    case 'stack':{const pr=REEF_SS[ss.key];return ss.as>0&&pr&&pr.sp.stackAlgaeF?'stackAlgaeF':'stackAlgae';}
    case 'processor':case 'barge':{const pr=REEF_SS[ss.key];return ss.as>0&&pr&&pr.sp[sp+'F']?sp+'F':sp;}
    case 'climb':case 'climbed':return sp;
    case 'place':{const l=ss.last;if(l==='barge'){const pr=REEF_SS[ss.key];return ss.as>0&&pr&&pr.sp.bargePlaceF?'bargePlaceF':'bargePlace';}
      // 9128: down onto the branch (RA39), only once the level's own pose has been reached after Place (RA40: until then
      // Place waits there, as a queued place); the l4BPlace pose below is 2910's
      if(l==='l2'||l==='l3'||l==='l4'){const pd=REEF_SS[ss.key];if(pd&&pd.placeDrop){const b=reefPoseName(ss,l),n=REEF_DROP[b];return ss.dropOk&&n&&pd.sp[n]?n:b;}}
      if(l==='l4'&&ss.face<0&&ss.place===2&&ss.rollT>=0.05)return 'l4BPlace';
      return l&&l!=='place'?reefPoseName(ss,l):'stow';}}
  return 'stow';}
// choose the pose and set joint targets; on a change the blend restarts from where the held piece is now
function reefResolve(b,ss,pr){const name=reefPoseName(ss);if(name===ss.pose||!pr.sp[name])return;
  if(b){const cur=reefHoldLocal(b,ss,_rhl);ss.fh={x:cur.x,y:cur.y,z:cur.z,ax:cur.ax,ay:cur.ay,az:cur.az};}
  ss.from=ss.pose;ss.pose=name;const s=pr.sp[name];ss.tg.arm=s[0];ss.tg.wrist=s[1];ss.tg.ext=s[2]*REEF_IN;
  ss.e0.arm=Math.abs(s[0]-ss.j.arm);ss.e0.wrist=pr.joints.wrist?Math.abs(reefWristErr(ss.j.wrist,s[1],pr.joints.wrist.noWrap)):0;ss.e0.ext=Math.abs(ss.tg.ext-ss.j.e1-ss.j.e2);
  ss.u=0;}
function reefDriveMul(ss,pr){const m=pr.driveMul[ss.sp],q=player.req;if(m&&q&&(q.type==='field'||q.type==='robot')){q.vx*=m;q.vy*=m;}
  if(ss.climb.ph==='climbed')player.req={type:'brake'};}
/* the algae side (AS2, luq): while the robot is in or heading to an algae pose (net, processor, reef algae, mark algae)
   the arm takes the side that faces the pose's target, re-evaluated every control step (ss.as: +1 front, -1 rear). On
   entering one it takes the better side; after that it switches only once the other side is better by more than 30 deg
   (REEF_AS_COS = cos 75 deg), so it does not flicker; the joint guard and the fold interlock order the swing. Targets: the
   net (straight across the centre line), the own alliance's PROCESSOR opening, the nearer REEF's centre, the nearest
   ALGAE on a CORAL MARK (none within 3 m: no change). Both robots; coral keeps its face latch (ss.face). */
const REEF_AS_SP={lowAlgae:1,highAlgae:1,stack:1,processor:1,barge:1},REEF_AS_COS=0.2588;
function reefAlgaeSide(b,ss,sp,al){const V=REEF&&REEF.vol,c=Math.cos(b.th),s=Math.sin(b.th);let dx=0,dy=0;
  if(sp==='barge')dx=L/2-b.x>=0?1:-1;                  // the net runs along y on the centre line
  else if(sp==='processor'){const q=V&&V.proc[al];if(!q)return;dx=q.x-b.x;dy=q.y-b.y;}
  else if(sp==='stack'){let bd=9;for(const p of REEFP.pieces){if(p.t!=='algae'||p.st!=='perch')continue;const ex=p.x-b.x,ey=p.y-b.y,d2=ex*ex+ey*ey;if(d2<bd){bd=d2;dx=ex;dy=ey;}}if(bd>=9)return;}
  else{if(!V)return;let bd=1e9;for(const k in V.reefC){const r=V.reefC[k],ex=r[0]-b.x,ey=r[1]-b.y,d2=ex*ex+ey*ey;if(d2<bd){bd=d2;dx=ex;dy=ey;}}}
  const n=Math.sqrt(dx*dx+dy*dy);if(n<1e-6)return;const k=(dx*c+dy*s)/n;   // cos of the angle between the front and the target
  if(!ss.aon)ss.as=k>=0?1:-1;else if(ss.as>0&&k<-REEF_AS_COS)ss.as=-1;else if(ss.as<0&&k>REEF_AS_COS)ss.as=1;}
function reefControl(dt){const ss=RS.ss,pr=RP.ss;if(!ss||!pr)return;const B=REEF_BTN;
  const rb=stick.rb|0,want=!!RS.want,shoot=!!RS.shoot,rise=rb&~ss.pb,wantFall=ss.pw&&!want,shootRise=shoot&&!ss.ps;
  ss.pb=rb;ss.pw=want;ss.ps=shoot;
  if(!robotsEnabled()||battery.brown){ss.ia=false;return;}   // disabled: inputs ignored, targets kept
  // play starts with the driver's first input while enabled (a stick past 0.1, Intake, Place or any mechanism button):
  // from then on 9128 rests in the cradle instead of its starting stow (luq)
  if(!ss.home&&(rb||want||shoot||Math.abs(stick.lx||0)>0.1||Math.abs(stick.ly||0)>0.1||Math.abs(stick.rx||0)>0.1))ss.home=true;
  const mod=rb&B.MOD,set=sp=>{if(sp!==ss.sp){ss.sp=sp;ss.dropOk=0;if(sp!=='place')ss.place=0;}};
  // climb (evaluated before stow: one D-pad down press at stow deploys the climber)
  if((rise&B.CLIMB)&&!mod&&pr.climb){const C=ss.climb;   // no climber (9128): CLIMB does nothing
    if(ss.sp==='stow'){set('climb');C.ph='climb';C.T=0;C.cage=-1;}
    else if(ss.sp==='climb'){set('climbed');C.ph='climbed';C.extT=0;}
    else if(ss.sp==='climbed'){set('stow');C.ph='none';C.lift=0;C.cage=-1;C.T=0;}}
  if(ss.sp==='climb'||ss.sp==='climbed'){ss.ia=false;reefResolve(player,ss,pr);reefDriveMul(ss,pr);return;}   // only CLIMB works now
  // intake (hold)
  // the intake runs only with an empty gripper (dual:false; 2910's code binds its intake buttons to the no-piece state):
  // holding Intake with a piece held leaves the mechanism where it is and captures nothing
  const busy=!pr.dual&&(ss.hc>=0||ss.ha>=0)&&ss.sp!=='intake'&&!REEF_ALG_SP[ss.sp];
  // super cycling (profile superCycle, 9128; luq): with an algae in the end effector and none of its coral, Intake in coral
  // mode runs the front intake into the indexer cradle; the arm stays where the algae is
  const sc=pr.superCycle&&ss.ha>=0&&ss.hc<0&&ss.hcc<0&&ss.mode==='coral'&&!REEF_ALG_SP[ss.sp];
  if(want&&sc){ss.ia=true;ss.ci=true;ss.dep=true;}
  else if(want&&!busy){ss.ci=false;if(!REEF_ALG_SP[ss.sp])set('intake');ss.ia=true;if(ss.sp==='intake')ss.dep=true;}   // the first ground intake deploys the intake; it stays down
  else{ss.ia=false;ss.ci=false;if(wantFall){if(ss.sp==='intake')set('stow');else if(REEF_ALG_SP[ss.sp]&&ss.ha>=0)set('stow');}}
  // place
  // Place with a coral in the gripper at a cradle pose (9128: the cradle, or Intake still held at the ground intake; the
  // coral inside the 0.40 m body) does nothing: let go there it would be shoved out through the frame; a level first
  // (decided by the pose the coral would leave from: the cradle and the ground / station intake poses are inside the body)
  const restC=!!pr.home&&ss.hc>=0&&!!REEF_CRADLE_POSE[reefPoseName(ss,ss.sp==='place'?ss.last:ss.sp)];
  if((shootRise||(rise&B.PLACE))&&!restC){if(ss.sp!=='place'){ss.last=ss.sp;ss.sp='place';ss.dropOk=0;ss.dropT=0;}ss.place=1;ss.placeT=0;ss.rollT=0;}
  // super cycling: once the algae is let go, the arm goes to the cradle and the gripper takes the waiting coral
  if(pr.superCycle&&ss.hcc>=0&&ss.hc<0&&ss.ha<0&&ss.sp==='place'&&ss.place===2)set('stow');
  // levels
  const hasC=ss.hc>=0,hasA=ss.ha>=0,sp=ss.sp;
  if(rise&(B.L1|B.L2|B.L3|B.L4)){const [rx,ry]=reefOwnReef(S.alliance==='red'?'red':'blue'),c=Math.cos(player.th),s=Math.sin(player.th);
    ss.face=(rx-player.x)*c+(ry-player.y)*s>=0?1:-1;}
  if(rise&B.L1){if(sp==='l1'||sp==='processor'||sp==='stack')set('stow');else if(!hasC&&!hasA)set(ss.mode==='algae'&&sp==='stow'?'stack':'stow');
    else if(hasA&&(!hasC||ss.mode==='algae'))set('processor');else set('l1');}
  if(rise&B.L2){if(sp==='l2'||sp==='lowAlgae')set('stow');else set(hasC?'l2':'lowAlgae');}
  if(rise&B.L3){if(sp==='l3'||sp==='highAlgae')set('stow');else set(hasC?'l3':'highAlgae');}
  if(rise&B.L4){if(sp==='l4'||sp==='barge')set('stow');else if(hasA)set('barge');else if(hasC)set('l4');}
  if(rb&B.STOW)set('stow');
  if(rise&B.SPECIAL)ss.station=!ss.station;
  if((rise&B.MODE)&&!mod)ss.mode=ss.mode==='coral'?'algae':'coral';
  if((rise&B.IMODE)&&ss.hc<0&&ss.pc<0&&!(ss.hcc>=0)){ss.imode=ss.imode==='normal'?'l1':'normal';   // only with no coral held or coming in
    if(typeof toast==='function'&&!SPLIT)toast(ss.imode==='l1'?'L1 intake mode: coral sideways':'Normal intake mode');}
  {const a=ss.sp==='place'?ss.last:ss.sp;if(REEF_AS_SP[a]){reefAlgaeSide(player,ss,a,S.alliance==='red'?'red':'blue');ss.aon=true;}else ss.aon=false;ss.barge=ss.as;}
  reefResolve(player,ss,pr);reefDriveMul(ss,pr);}

/* ---------------- joints and pieces (250 Hz) ---------------- */
// wrist error the MoSim way: shortest path, unless that arc crosses the no-wrap angle (then the long way round)
function reefWristErr(cur,tgt,nw){let d=((tgt-cur)%360+540)%360-180;const lo=d<0?cur+d:cur,hi=d<0?cur:cur+d,a=nw+360*Math.ceil((lo-nw)/360);
  if(a>lo&&a<hi)d-=(d>0?1:-1)*360;return d;}
function reefEachBot(fn){if(SPLIT){const cur=CUR;for(const c of SPLIT.c){if(c.ghost)continue;useCtx(c);if(RS.ss&&RP.ss)fn(player,RS.ss,S.alliance==='red'?'red':'blue',c.i|0,RP.ss);}useCtx(cur||SPLIT.c[0]);}
  else if(RS.ss&&RP.ss)fn(player,RS.ss,ownAl(),0,RP.ss);}
function reefSSPhysAll(dt){REEF_IBOTS.length=0;reefEachBot((b,ss,al,slot,pr)=>{reefSSPhys(b,ss,pr,dt,al,slot);if(pr.roller)REEF_IBOTS.push(b,ss,pr);});}
/* the deployed front intake as a solid (9128; it reaches 0.205 m past the bumper): pieces it does not take are pushed out
   of its box (robot frame x hx..x1, |y| <= hw, z z0..z1) with no bounce (the 30A star wheels give a few mm and do not
   spring back), except a coral lying on the carpet that fits under the floating roller: the roller rides up over it
   (reefRollerNeed) and it passes into the intake. Filled each step (REEF_IBOTS: bot, its state, its profile; transient).
   Returns a hit like circleVsBot's ({pen, nx, ny, px, py}: n from the piece into the robot) or null. */
const REEF_IBOTS=[],_rih={pen:0,nx:0,ny:0,px:0,py:0};
function reefIntakeHit(b,p,S2){const Q=REEF_IBOTS;let ss=null,pr=null;for(let i=0;i<Q.length;i+=3)if(Q[i]===b){ss=Q[i+1];pr=Q[i+2];break;}
  if(!ss||ss.j.fold>1)return null;const R=pr.roller,X0=b.hx,X1=R.x1,c=Math.cos(b.th),s=Math.sin(b.th);
  // a coral lying on the carpet that fits under the floating roller goes in through the front (the side plates still push)
  const under=p.t==='coral'&&(p.st==='floor'||p.st==='air')&&p.az<0.3&&p.az>-0.3&&p.z<R.floorZ&&reefRollerNeed(ss,pr,b,p)>=0;
  let best=null;
  for(let k=0;k<S2.length;k+=4){const r=S2[k+3],z=S2[k+2];if(z+r<R.z0||z-r>R.z1)continue;const ex=S2[k]-b.x,ey=S2[k+1]-b.y,lx=ex*c+ey*s,ly=-ex*s+ey*c;
    if(lx<X0||lx>X1+r||ly>R.hw+r||ly<-R.hw-r)continue;
    // out through the front or a side, whichever is nearer (never back into the bumper)
    const pf=X1+r-lx,pl=R.hw+r-ly,pg=ly+R.hw+r;let pen,nx,ny;
    if(under&&ly<=R.hw&&ly>=-R.hw)continue;   // between the plates: under the roller
    if(pf<=pl&&pf<=pg&&!under){pen=pf;nx=-c;ny=-s;}else if(pl<=pg){pen=pl;nx=s;ny=-c;}else{pen=pg;nx=-s;ny=c;}
    pen-=R.sq;if(pen<=0)continue;
    if(!best||pen>best.pen){best=_rih;best.pen=pen;best.nx=nx;best.ny=ny;best.px=S2[k];best.py=S2[k+1];}}
  return best;}
const reefClampV=(v,m)=>v>m?m:v<-m?-m:v;
// joint-order guard (profile 'guard', 9128's L3 forward): the arm and carriage targets for this step, so that the arm never
// swings through the front with the carriage in the swing band, and a forward arm never rides the carriage through the
// hold band. Worked out from the joints each step (no extra state): raise with the arm held, swing up there, then lower;
// coming back, raise, swing to the safe angle, lower, and only then swing forward low (L2 forward).
const _rgt={arm:0,ext:0};
function reefGuardTg(ss,G){const a=ss.j.arm,e=ss.j.e1+ss.j.e2,A=ss.tg.arm,E=ss.tg.ext,o=_rgt;o.arm=A;o.ext=E;if(!G)return o;
  const fw=x=>x<G.fwd,inS=x=>x>=G.swing[0]&&x<G.swing[1],crossH=(x,y)=>Math.min(x,y)<G.hold[1]&&Math.max(x,y)>G.hold[0];
  if(fw(a)&&crossH(e,E)&&!(fw(A)&&e>=G.hold[1]&&E>=G.hold[1])){   // forward arm, carriage would pass the hold band: arm back first
    if(inS(e)){o.arm=a;o.ext=Math.max(G.over,E);}else{o.arm=G.safe;o.ext=e<G.swing[0]?e:Math.max(e,G.over);}return o;}
  if(Math.abs(A-a)>G.tol&&(fw(a)||fw(A))){                          // a swing through the front
    if(fw(A)&&!fw(a)&&crossH(e,E)){o.arm=a<G.safe?G.safe:a;o.ext=E>e?Math.max(G.over,E):E;return o;}   // past the hold band (up: above the swing band) first, arm at the safe angle
    if(inS(e)){o.arm=fw(a)||a>=G.safe?a:G.safe;o.ext=!fw(a)&&E<G.swing[0]?E:Math.max(G.over,E);return o;}   // out of the swing band first (down if the arm is back and the pose is below)
    if(fw(A)&&E<G.swing[1]&&e>=G.swing[1])o.ext=Math.max(e,G.over);  // swing up here, lower afterwards
    if(fw(a)&&!fw(A)&&E<G.swing[1]&&e>=G.swing[1])o.ext=Math.max(e,G.over);  // and the mirror: swing back up here before lowering
  }
  return o;}
/* a trapezoidal motion profile (the robot code's Motion Magic: cruise V, acceleration A, no jerk limit): the velocity steps by
   at most A*dt toward the fastest speed that can still stop at the target, never past it. Returns the new position, the
   new velocity in _rtp.v (Math.sqrt only; stable at any step) */
const _rtp={v:0};
function reefTrap(x,v,tgt,V,A,dt){const e=tgt-x,ae=e<0?-e:e,dv=A*dt;
  if(ae<=dv*dt&&(v<0?-v:v)<=dv){_rtp.v=0;return tgt;}
  const h=dv*dt;let vd=dv*(Math.sqrt(2*ae/h+0.25)-0.5);if(vd>V)vd=V;if(e<0)vd=-vd;   // the fastest speed that still stops in whole steps at A
  let n=v+reefClampV(vd-v,dv);if((tgt-(x+n*dt))*e<0)n=v+reefClampV(e/dt-v,dv);   // land on it (within the acceleration)
  _rtp.v=n;return x+n*dt;}
// the robot code's arm interlocks (profile lock, 2910: ArmSubsystem), worked out from the joints each step like the guard:
// coming down from L4 the shoulder swings into the robot first with the extension held; otherwise the extension stays in
// until the shoulder is within extTol of its target; a short extension caps the wrist target (in the profile's no-wrap turn)
function reefLockTg(ss,K,o){const a=ss.j.arm,e=ss.j.e1+ss.j.e2;
  if(e-o.ext>K.drop*REEF_IN&&e>=K.l4*REEF_IN){
    if(a>=K.back[0]){o.arm=K.back[1];o.ext=e;}else if(a<=K.front[0]){o.arm=K.front[1];o.ext=e;}
    else o.arm=a>(K.back[1]+K.front[1])/2?K.back[1]:K.front[1];}   // inside the robot: the extension comes in, the shoulder waits there
  else if(Math.abs(o.arm-a)>K.extTol)o.ext=0;
  if(e<=K.wristBelow*REEF_IN){const nw=REEF_SS[ss.key].joints.wrist.noWrap,w=((o.wrist-nw)%360+360)%360+nw;if(w<K.wristMin)o.wrist=K.wristMin;}
  return o;}
function reefJoints(ss,pr,dt){const J=pr.joints,j=ss.j,v=ss.v,eP=ss.eP,T=reefGuardTg(ss,pr.guard);T.wrist=ss.tg.wrist;if(pr.lock)reefLockTg(ss,pr.lock,T);
  // 9128's four-bar intake (fold, deg up): up for the forward scoring poses and while the arm is forward, except the low
  // forward algae poses (fold.keepDown, AS1: the arm reaches low over the deployed intake). The arm does not swing forward
  // past guard.fwd until the intake is where the pose needs it (it would hit it); an arm already forward swings back first
  // while the intake holds still and the carriage does not come down. guard.low (AS1, CAD): how low a forward arm may be
  // for the carriage height, [deg, m] with the intake folded / deployed.
  const F=pr.fold,G=pr.guard;let fHold=false;
  if(F&&G){const KD=!!(F.keepDown&&F.keepDown[ss.pose]),e=j.e1+j.e2,up=!KD&&(!ss.dep||!!pr.draw.intakeUp[ss.pose]||j.arm<G.fwd||ss.tg.arm<G.fwd);
    if(up?j.fold<pr.kin.fold-0.5:j.fold>0.5){if(T.arm<G.fwd&&!(j.arm<G.fwd&&e>=G.swing[0]&&e<G.swing[1]))T.arm=j.arm<G.fwd?G.fwd+G.tol:G.fwd;   // (in the swing band the guard raises it out first)
     if(j.arm<G.fwd){fHold=true;if(T.ext<e)T.ext=e;}}
    const Lw=G.low&&(j.fold>0.5?G.low.fold:G.low.down);
    if(Lw){if(T.arm<Lw[0]&&e<Lw[1]-0.005)T.arm=Lw[0];if(j.arm<Lw[0]+0.5&&T.ext<Lw[1])T.ext=Lw[1];}}
  let e,w;
  if(J.arm.prof){const q=J.arm.prof;j.arm=reefTrap(j.arm,v.arm*REEF_R2D,T.arm,q[0],q[1],dt);v.arm=_rtp.v/REEF_R2D;}
  else{e=T.arm-j.arm;ss.armMax=Math.abs(e)<J.arm.slowBand?Math.max(J.arm.slowMax,ss.armMax-J.arm.slowStep*dt):J.arm.max;
    w=reefClampV(J.arm.kP*e+J.arm.kD*(e-eP.arm)/dt,ss.armMax);if(J.arm.acc)w=v.arm+reefClampV(w-v.arm,J.arm.acc*dt);   // the motor's torque-limited acceleration (9128)
    eP.arm=e;v.arm=w;j.arm+=w*dt*REEF_R2D;}
  if(J.wrist){e=reefWristErr(j.wrist,T.wrist,J.wrist.noWrap);
    if(J.wrist.prof){const q=J.wrist.prof;j.wrist=reefTrap(j.wrist,v.wrist*REEF_R2D,j.wrist+e,q[0],q[1],dt);v.wrist=_rtp.v/REEF_R2D;}
    else{if(Math.abs(e-eP.wrist)>90)eP.wrist=e;
      ss.I.wrist=reefClampV(ss.I.wrist+e*dt,J.wrist.iSat);w=reefClampV(J.wrist.kP*e+J.wrist.kD*(e-eP.wrist)/dt+J.wrist.kI*ss.I.wrist,J.wrist.max);eP.wrist=e;v.wrist=w;j.wrist+=w*dt*REEF_R2D;}}
  // cascade (2910's telescoping arm, 9128's elevator): each stage tracks half the target; the carriage moves the sum.
  // Climbed: the extension waits at the climb pose's until the shoulder is below lockBelow (2910's code), or for extFollow s
  const C=ss.climb,K=pr.climb,wait=ss.pose==='climbed'&&K&&(K.lockBelow!=null?j.arm>=K.lockBelow:C.extT<K.extFollow),ext=wait?pr.sp.climb[2]*REEF_IN:T.ext,half=ext/J.ext.stages;
  for(const k of ['e1','e2']){if(J.ext.prof){const q=J.ext.prof,n=J.ext.stages;j[k]=reefTrap(j[k],v[k],half,q[0]/n,q[1]/n,dt);v[k]=_rtp.v;continue;}
    const ek=half-j[k],s=reefClampV(J.ext.kP*ek+J.ext.kD*(ek-eP[k])/dt,J.ext.max);eP[k]=ek;v[k]=s;j[k]+=s*dt;}
  if(J.climber){const ct=(ss.sp==='climb'?pr.climberSp.climb:0)*REEF_IN;
    if(J.climber.prof){const q=J.climber.prof;j.cl=reefTrap(j.cl,v.cl,ct,q[0],q[1],dt);v.cl=_rtp.v;}else{const cv=reefClampV(J.climber.kP*(ct-j.cl),J.climber.max);v.cl=cv;j.cl+=cv*dt;}}
  // the fold goes up for a forward target and stays up until the arm is back; it starts up and stays up until the first intake (dep)
  if(F){const KD=!!(F.keepDown&&F.keepDown[ss.pose]),up=!KD&&(!ss.dep||pr.draw.intakeUp[ss.pose]||(G&&(j.arm<G.fwd||ss.tg.arm<G.fwd))),q=up?F.up:F.down;
    if(fHold)v.fold=0;else{j.fold=reefTrap(j.fold,v.fold,up?pr.kin.fold:0,q[0],q[1],dt);v.fold=_rtp.v;}}
  // progress toward the pose (1 = there), for the hold blend
  let u=1;const ea=Math.abs(ss.tg.arm-j.arm),ew=J.wrist?Math.abs(reefWristErr(j.wrist,ss.tg.wrist,J.wrist.noWrap)):0,ee=Math.abs(ss.tg.ext-j.e1-j.e2);
  if(ss.e0.arm>1e-3)u=Math.min(u,1-ea/ss.e0.arm);if(ss.e0.wrist>1e-3)u=Math.min(u,1-ew/ss.e0.wrist);if(ss.e0.ext>1e-4)u=Math.min(u,1-ee/ss.e0.ext);
  ss.u=u<0?0:u>1?1:u;}
// a held piece leaves the robot as a free piece (p.gm -1: it may leave the robot's parts it still overlaps, G13 in pieces.js)
function reefLetGo(p,vx,vy,vz,slot){p.st='air';p.vx=vx;p.vy=vy;p.vz=vz;p.rel=slot;p.gm=-1;delete p.gs;delete p.by;if(p.t==='algae'){p.rax=p.rax||1;p.ray=p.ray||0;}reefPiecesDirty();}
function reefSSPhys(b,ss,pr,dt,al,slot){const P=REEFP.pieces,en=robotsEnabled()&&!battery.brown,C=ss.climb;
  // pieces this robot holds must still be there (a reset or the pieces switch rebuilds the list)
  for(const k of ['hc','ha','pc','pa','hcc']){const i=ss[k];if(i>=0&&(!P[i]||P[i].st!=='held'))ss[k]=-1;}
  if(ss.hcc<0){ss.ho=false;ss.hf=0;}
  // RA40: a drop starts only once the level's pose has been reached after Place (latched; cleared by a new Place or setpoint),
  // and, while auto-align is driving this robot in, once it is on target (1 cm, 1 deg: RS.aa.ok)
  // RA41: "reached" is u >= 0.98 or the joints within 2 deg and 0.5 in of the pose (held a little short by a contact); and a
  // queued Place never waits for ever: once placeWait s have passed since the press with the joints and the robot at a stop
  // (the pose blocked, e.g. the arm against the REEF from the cradle with the bumper flush) the drop starts from there
  if(pr.placeDrop&&en&&ss.sp==='place'&&!ss.dropOk&&(ss.last==='l2'||ss.last==='l3'||ss.last==='l4')&&ss.pose===reefPoseName(ss,ss.last)){const D=pr.placeDrop,ea=ss.tg.arm-ss.j.arm,ee=ss.tg.ext-ss.j.e1-ss.j.e2,
      near=ss.u>=0.98||((ea<0?-ea:ea)<=D.nearDeg&&(ee<0?-ee:ee)<=D.nearIn*REEF_IN),
      still=(ss.v.arm<0?-ss.v.arm:ss.v.arm)<0.02&&(ss.v.e1<0?-ss.v.e1:ss.v.e1)<0.005&&(ss.v.e2<0?-ss.v.e2:ss.v.e2)<0.005&&b.vx*b.vx+b.vy*b.vy<0.0025&&(b.w<0?-b.w:b.w)<0.05;
    // RA42: while auto-align is held and not on target, neither starts the drop (the fallback would drop off-target); it
    // goes ahead once auto-align is let go or reaches its target
    if(!(RS.aa&&RS.aa.on&&!RS.aa.ok)&&(near||(ss.place===1&&ss.placeT>=D.wait&&still))){ss.dropOk=1;ss.dropT=0;}}
  reefResolve(b,ss,pr);
  if(en)reefMechStep(b,ss,pr,dt);   // reefJoints, with joint steps into the field taken back (mechcollide.js)
  // 9128's held algae: pinched into the arc (kin.algae) when carried, out on the gripper wheels (kin.algaeReach, the CAD's
  // 0.709) at the poses that reach for or score it (kin.algaeOut: the ground, mark, reef algae, processor and net poses,
  // whose CAD setpoints were laid out for it); it slides between them at the algae intake speed (no jump)
  {const K=pr.kin;if(K&&K.algaeReach&&en){const tg=K.algaeOut[ss.pose]?K.algaeReach:K.algae,st=pr.intake.algae.speed*REEF_IN*dt,e=tg-ss.ao;ss.ao=e>st?ss.ao+st:e<-st?ss.ao-st:tg;}}
  if(pr.roller){const fall=ss.rl-pr.roller.fall*dt;ss.rl=ss.rn>fall?ss.rn:fall>0?fall:0;ss.rn=0;}   // floating roller: pushed up by what is under it (last step), drops back under its weight
  {const l=reefHoldLocal(b,ss,_rhl),q=ss.lp;if(q.pose!==ss.pose){q.ok=false;q.pose=ss.pose;}if(q.ok&&dt>0){ss.lv.x=(l.x-q.x)/dt;ss.lv.z=(l.z-q.z)/dt;}else{ss.lv.x=ss.lv.z=0;}q.x=l.x;q.z=l.z;q.ok=true;}
  // a front-intake pickup (kin.table, profile cradle: 9128) is drawn through the intake into the indexer cradle (where a
  // coral lies for the gripper, robot frame cradle.x / cradle.z, along the robot), whether or not the arm is there; the
  // gripper takes it from there once it is at a cradle pose with nothing in it (below). With an algae held (ci) the
  // capture point is the ground intake's.
  const ci=!!(pr.superCycle&&ss.ci),tp=ci?'groundCoral':ss.pose;
  const E=reefHoldPose(b,ss,null,_rhw),Cp=reefCapLocal(b,ss,pr,_rcl,tp),c0=Math.cos(b.th),s0=Math.sin(b.th),CX=b.x+Cp.x*c0-Cp.y*s0,CY=b.y+Cp.x*s0+Cp.y*c0,CZ=Cp.z;
  const KT=pr.cradle&&pr.kin.table[tp]?reefCradleW(b,pr.cradle,c0,s0,_rkt):null;
  // coral state inside the end effector (MoSim: a coral is released only once it reaches its state)
  {const s=ss.sp==='place'?ss.last:ss.sp,tgt=(s==='l2'||s==='l3'||s==='l4')?(ss.face>0?'front':'back'):ss.imode==='l1'?'L1':'stow';
    if(tgt!==ss.es){const E2=pr.eState,d=E2[ss.es+'_'+tgt]??E2[tgt+'_'+ss.es]??((E2['stow_'+ss.es]||0)+(E2['stow_'+tgt]||0)),
        sp=(tgt==='L1'||ss.es==='L1'?pr.stateSpeed.coralL1:pr.stateSpeed.coral)*REEF_IN;ss.esNeed=d/sp;ss.esT=0;ss.es=tgt;}
    if(en)ss.esT+=dt;}
  const c=Math.cos(b.th),s=Math.sin(b.th),IC=pr.intake.coral,IA=pr.intake.algae;
  // pull a found piece toward the hold point; captured, or lost if it falls behind
  for(const k of ['pc','pa']){const i=ss[k];if(i<0)continue;const p=P[i],isC=k==='pc';
    if(!en||!ss.ia){reefLetGo(p,0,0,0,slot);ss[k]=-1;continue;}
    const T=isC&&KT?KT:E;
    let dx=T.x-p.x,dy=T.y-p.y,dz=T.z-p.z;const d=Math.sqrt(dx*dx+dy*dy+dz*dz),st=(isC?IC.speed:IA.speed)*REEF_IN*dt;
    if(d>1e-9){const m=Math.min(d,st)/d;p.x+=dx*m;p.y+=dy*m;p.z+=dz*m;}
    if(isC){let tx=T.ax,ty=T.ay,tz=T.az;if(tx*p.ax+ty*p.ay+tz*p.az<0){tx=-tx;ty=-ty;tz=-tz;}   // whichever end is closer
      const qx=tx-p.ax,qy=ty-p.ay,qz=tz-p.az,ch=Math.sqrt(qx*qx+qy*qy+qz*qz),f=ch>1e-9?Math.min(1,32*dt/ch):1;
      let ax=p.ax+qx*f,ay=p.ay+qy*f,az=p.az+qz*f;const n=Math.sqrt(ax*ax+ay*ay+az*az)||1;p.ax=ax/n;p.ay=ay/n;p.az=az/n;}
    dx=p.x-T.x;dy=p.y-T.y;dz=p.z-T.z;const lx=dx*c+dy*s,ly=-dx*s+dy*c,ex=p.x-CX,ey=p.y-CY,ez=p.z-CZ,mx=ex*c+ey*s,my=-ex*s+ey*c;
    let done,lost;const out=(x,y,z,Z,mxy,mz)=>Math.abs(x)>Z[0]/2+mxy||Math.abs(y)>Z[1]/2+mxy||Math.abs(z)>Z[2]/2+mz;
    if(isC){done=Math.sqrt(dx*dx+dy*dy+dz*dz)<=IC.acc*REEF_IN;const z=IC.zone,m=IC.lost*REEF_IN;
      if(KT){const q=reefSegNear(p,CX,CY,CZ,T,c,s);lost=out(q.x,q.y,q.z,z,m,m);if(pr.roller&&reefRollerNeed(ss,pr,b,p)<0)ss.rn=pr.roller.max;}   // lost only off the path from the intake to the cradle; it lifts the floating roller as it passes under
      else lost=out(lx,ly,dz,z,m,m)&&out(mx,my,ez,z,m,m);}
    else{const bx=IA.box[0]*REEF_IN/2,by=IA.box[1]*REEF_IN/2,bz=IA.box[2]*REEF_IN/2,z=IA.zone;done=Math.abs(lx)<=bx&&Math.abs(ly)<=by&&Math.abs(dz)<=bz;
      lost=out(lx,ly,dz,z,bx*IA.lostMul,bz*IA.lostMul)&&out(mx,my,ez,z,bx*IA.lostMul,bz*IA.lostMul);}
    if(done){ss[k==='pc'?(KT?'hcc':'hc'):'ha']=i;ss[k]=-1;if(isC){ss.es='stow';ss.esT=0;ss.esNeed=0;}if(typeof rumble==='function'&&!REEF_NO_RUMBLE)rumble(70,0.3,0.6);}
    else if(lost){reefLetGo(p,E.vx,E.vy,0,slot);ss[k]=-1;}}
  // look for a piece in the intake zone (only while intaking, holding nothing: 2910 carries one piece at a time)
  // (rigid grip: only once the mechanism is at the intake pose, so the found piece is pulled into a gripper that is there)
  // (a front-intake pickup, 9128: once the intake is deployed; the arm comes down to the cradle meanwhile)
  const fr=!!KT&&(!pr.fold||ss.j.fold<=1);
  // (a coral only into an empty cradle; an algae goes to the gripper whatever the cradle holds: the reverse super cycle; the
  // algae poses swing the arm from the cradle toward the rear, away from the cradle coral)
  if(en&&ss.ia&&(fr||(!KT&&ss.u>=0.98))&&ss.pc<0&&ss.pa<0&&ss.hc<0&&(ci||ss.ha<0)&&P.length){const wc=(ci||REEF_CORAL_IN[ss.pose])&&!(ss.hcc>=0),wa=!ci&&REEF_ALGAE_IN[ss.pose];
    if(wc||wa){const Z=wc?IC.zone:IA.zone,hx=Z[0]/2,hy=Z[1]/2,hz=Z[2]/2;let best=-1,bd=1e9;
      for(let i=0;i<P.length;i++){const p=P[i];
        if(wc?(p.t!=='coral'||!(p.st==='floor'||p.st==='air'||p.st==='stand')):(p.t!=='algae'||!(p.st==='floor'||p.st==='air'||p.st==='perch'||p.st==='reef')))continue;
        const rx=p.x-b.x,ry=p.y-b.y;if(rx*rx+ry*ry>2.25)continue;
        const dx=p.x-CX,dy=p.y-CY,dz=p.z-CZ,lx=dx*c+dy*s,ly=-dx*s+dy*c;if(Math.abs(lx)>hx||Math.abs(ly)>hy||Math.abs(dz)>hz)continue;
        const d2=dx*dx+dy*dy+dz*dz;if(d2<bd){bd=d2;best=i;}}
      if(best>=0){const p=P[best];p.st='held';p.by=slot;p.vx=p.vy=p.vz=0;ss[wc?'pc':'pa']=best;reefPiecesDirty();}}}
  // a coral in the cradle rides there (rigid with the robot, never scores: it is held); once the gripper is empty and at a
  // cradle pose (cradle, ground / station intake) it is handed over: it moves from the cradle to the seat (5 cm, at the
  // intake's pull speed, about 0.03 s), rigid with the robot along the way, then is held there
  if(ss.hcc>=0){const i=ss.hcc,p=P[i],T=reefCradleW(b,pr.cradle,c,s,_rkt);
    // it moves up only while enabled with the arm at a cradle pose and the gripper free; otherwise it goes back down
    ss.ho=en&&ss.hc<0&&ss.ha<0&&ss.pc<0&&!!REEF_CRADLE_POSE[ss.pose]&&ss.u>=0.98;   // the arm there: advances; else (enabled) it goes back; disabled: frozen
    // the gripper's coral seat now (not E: with the gripper empty at an algae pose E is the algae point)
    // the seat it goes to: the gripper's coral seat while it advances; going back, the seat where it last was (robot frame,
    // ss.hgx / hgz, axis hax / haz), so it returns straight down into the cradle instead of trailing the departing arm
    const q=reefKinFK(pr.kin,ss.j.arm,ss.j.wrist,ss.j.e1+ss.j.e2,false,_rsw);if(ss.ho){ss.hgx=q.x;ss.hgz=q.z;ss.hax=q.ax;ss.haz=q.az;}
    const Gx=b.x+ss.hgx*c,Gy=b.y+ss.hgx*s,Gz=ss.hgz+(C.lift||0);
    const gx=Gx-T.x,gy=Gy-T.y,gz=Gz-T.z,L=Math.sqrt(gx*gx+gy*gy+gz*gz),k=L>1e-6?IC.speed*REEF_IN*dt/L:1;
    if(en)ss.hf=ss.ho?Math.min(1,ss.hf+k):Math.max(0,ss.hf-k);
    const f=ss.hf;p.x=T.x+gx*f;p.y=T.y+gy*f;p.z=T.z+gz*f;p.vx=T.vx;p.vy=T.vy;p.vz=0;
    let tx=ss.hax*c,ty=ss.hax*s,tz=ss.haz;if(tx*T.ax+ty*T.ay+tz*T.az<0){tx=-tx;ty=-ty;tz=-tz;}
    let ax=T.ax+(tx-T.ax)*f,ay=T.ay+(ty-T.ay)*f,az=T.az+(tz-T.az)*f;const n=Math.sqrt(ax*ax+ay*ay+az*az)||1;p.ax=ax/n;p.ay=ay/n;p.az=az/n;
    if(ss.ho&&f>=1){ss.hc=i;ss.hcc=-1;ss.ho=false;ss.hf=0;ss.es='stow';ss.esT=0;ss.esNeed=0;}}
  // held pieces ride at the hold pose
  for(const k of ['hc','ha']){const i=ss[k];if(i<0)continue;const p=P[i];p.x=E.x;p.y=E.y;p.z=E.z;p.vx=E.vx;p.vy=E.vy;p.vz=E.vz;if(p.t==='coral'){p.ax=E.ax;p.ay=E.ay;p.az=E.az;}}
  // place: release once the piece has reached its state (not when the joints arrive)
  if(ss.place===1&&en){ss.placeT+=dt;const R=pr.release,last=ss.last,at=pr.placeGate!=='pose'||ss.u>=0.98,
      rs=pr.rear&&pr.rear[reefPoseName(ss,last)]?-1:1;   // a pose over the rear releases backwards
    // the net (netShot, AS4): the ball is launched, with the effector's own velocity (robot and joints) plus the end
    // effector's exit speed out of it (reefNetDir), once the joints are far enough into the place pose (u)
    const ns=last==='barge'&&pr.netShot;
    if(ss.ha>=0){if((ns?ss.u>=ns.u:at)&&(last!=='barge'||ss.placeT>=pr.placeTiming.bargeWait)){const p=P[ss.ha];
        if(ns){const o=reefNetDir(pr,ss,_rnd);reefLetGo(p,E.vx+c*o.x*ns.v,E.vy+s*o.x*ns.v,E.vz+o.z*ns.v,slot);}
        else{const sg=last==='barge'?ss.as:last==='processor'?rs:ss.face,k=R.algae*sg;reefLetGo(p,E.vx+c*k,E.vy+s*k,E.vz,slot);}
        ss.ha=-1;ss.place=2;ss.rollT=0;}}
    else if(ss.hc>=0){const pd=!!(pr.placeDrop&&(last==='l2'||last==='l3'||last==='l4')),dp=pd&&!!REEF_DROPPED[ss.pose];   // RA39: carried down onto the branch; let go on contact, at the stop, once down or after tmax
      if(dp)ss.dropT+=dt;   // RA40: nothing is let go before the drop has begun (Place waits for the level's pose); tmax counts from its start
      if(pd?dp&&ss.esT>=ss.esNeed&&(reefDropDone(ss,pr)||ss.dropT>=pr.placeDrop.tmax||(typeof reefDropContact==='function'&&(reefDropContact(E)||reefDropContact(reefDropAhead(E,dt,R.coralReef))))):at&&ss.esT>=ss.esNeed){const p=P[ss.hc];let dx,dy,dz,k;
        // it leaves from where it is held (the drawn gripper; 2910's reef holds are the scoring hold)
        // (rigid grip: no snap to a scoring hold and no turn; the release speed is along the coral's own axis)
        if(last==='l2'||last==='l3'||last==='l4'){const g=E.az>0?-1:1;dx=g*E.ax;dy=g*E.ay;dz=g*E.az;k=R.coralReef;}   // into the branch: along the coral axis, down
        else if(ss.imode==='l1'&&reefHz(ss,pr.kin)){const q=reefKinFK(pr.kin,ss.j.arm,ss.j.wrist,ss.j.e1+ss.j.e2,false,_rsw);   // hotdog: out of the mouth (the
          dx=-q.ax*c;dy=-q.ax*s;dz=-q.az;k=R.coralTrough;}   // straight channel's front end, -coral axis), lying flat across it
        else if(ss.imode==='l1'){dx=-s;dy=c;dz=0;k=R.coralTrough;}                                  // trough mode: sideways
        else{dx=c*rs;dy=s*rs;dz=0;k=R.coralL1Vert;}
        reefLetGo(p,E.vx+dx*k,E.vy+dy*k,E.vz+dz*k,slot);ss.hc=-1;ss.place=2;ss.rollT=0;
        // let go on the way down (RA39): the gripper carried it through this step, so the piece step that follows does not
        // move it a second time by the gripper's velocity (the rollers' push, k along its axis, it does get: RA40)
        if(dp){p.x-=E.vx*dt;p.y-=E.vy*dt;p.z-=E.vz*dt;}}}
    else{ss.place=2;ss.rollT=0;}}
  else if(ss.place===2&&en)ss.rollT+=dt;
  // knock-off: the end effector (a 0.08 m sphere at the hold point) driven into an ALGAE in the REEF faster than 0.5 m/s frees it
  if(!ss.ia&&P.length&&E.rvx*E.rvx+E.rvy*E.rvy>0.25){const rr=(ALGAE_R+0.08)*(ALGAE_R+0.08);   // driven into it (the robot's motion, as before the rigid grip)
    for(const p of P){if(p.t!=='algae'||p.st!=='reef')continue;const dx=p.x-E.x,dy=p.y-E.y,dz=p.z-E.z;if(dx*dx+dy*dy+dz*dz<=rr)reefLetGo(p,E.rvx,E.rvy,0,-1);}}
  // coral station feed (station mode, intake held at the station pose, own alliance's station, holding nothing)
  if(en&&ss.station&&RS.want&&ss.sp==='intake'&&piecesOn&&REEFP.stations.length){const F=pr.station;let st=null,lat=0;
    for(const q of REEFP.stations){if(q.al!==al||REEFP.pool[al]<=0)continue;const dx=b.x-q.x,dy=b.y-q.y,a=dx*q.ix+dy*q.iy,l=-dx*q.iy+dy*q.ix;
      if(a>=0&&a<=F.dropDist&&Math.abs(l)<=(q.w||1.93)/2+F.maxXOff){st=q;lat=l;break;}}
    if(st){ss.stT+=dt;
      if(ss.stT>=F.interval&&ss.hc<0&&ss.ha<0&&ss.pc<0&&ss.pa<0&&!(ss.hcc>=0)&&!ss.ho){ss.stT=0;REEFP.pool[al]--;st.tm=0;
        const o=lat>F.maxXOff?F.maxXOff:lat<-F.maxXOff?-F.maxXOff:lat,v=F.strength+F.var*(2*reefRand()-1),px=-st.iy,py=st.ix;
        P.push({t:'coral',st:'air',x:st.x+st.ch[0]*0.12+px*o,y:st.y+st.ch[1]*0.12+py*o,z:st.z,vx:st.ch[0]*v,vy:st.ch[1]*v,vz:st.ch[2]*v,ax:0,ay:0,az:1,roll:0});
        reefPiecesDirty();}}}
  // deep climb: the climber out, the hook on one of the alliance's own cages for 0.1 s latches; then the robot hangs. The cages
  // swing (cage.js): the hook meets a cage where its axis is at the hook's height (CG9)
  const K=pr.climb,cg=!!(REEFP.cages&&REEFP.cages.length);
  if(K&&ss.sp==='climb'&&en&&ss.j.cl>=(pr.climberSp.climb-1)*REEF_IN){const hx=-b.hx+K.hook[0],hy=K.hook[1],wx=b.x+hx*c-hy*s,wy=b.y+hx*s+hy*c;let hit=-1;
    const V=REEF.vol&&REEF.vol.cage;if(V)for(let i=0;i<V.length;i++){const g=V[i];if(g.al!==al)continue;if(cg&&reefCageS(i,K.hook[2])>RCG.sBot)continue;const q=cg?reefCageAt(i,K.hook[2]):g;if(Math.abs(wx-q.x)<K.hookR[0]&&Math.abs(wy-q.y)<K.hookR[1]){hit=i;break;}}
    if(hit>=0){C.T+=dt;if(C.T>=K.latch){ss.sp='climbed';C.ph='climbed';C.cage=hit;C.extT=0;C.T=0;reefResolve(b,ss,pr);}}else C.T=0;}
  if(K&&C.ph==='climbed'&&en){C.extT+=dt;
    if(C.cage>=0&&REEF.vol){const zh=K.hook[2]+C.lift,szh=cg?reefCageS(C.cage,zh):0,g=cg?reefCagePt(C.cage,szh<RCG.sBot?szh:RCG.sBot,_cgp):REEF.vol.cage[C.cage],hx=-b.hx+K.hook[0],hy=K.hook[1],tx=g.x-(hx*c-hy*s),ty=g.y-(hx*s+hy*c);
      const rem=K.liftT*(1-C.lift/K.lift),q=rem>dt?dt/rem:1,ex=(tx-b.x)*q,ey=(ty-b.y)*q;
      // while it lifts itself (wheels still on the carpet) the hook and the cage close the gap by their masses (the cage pulled
      // to the hook); once it hangs, the robot goes where the cage swings (its weight is on the cage: cage.js, reefCageStep)
      // CG12: knocked away while it lifts itself (the hook further from the cage than its catch window plus 5 cm): it lets go
      if(cg&&C.lift<K.lift){const ox=tx-b.x,oy=ty-b.y,lim=Math.abs(K.hookR[0])+Math.abs(K.hookR[1])+0.05;if(ox*ox+oy*oy>lim*lim){ss.sp='climb';C.ph='climb';C.cage=-1;C.lift=0;C.T=0;C.extT=0;reefResolve(b,ss,pr);b.vx=b.vy=b.w=0;return;}}
      let w=1;if(cg&&C.lift<K.lift){const sh=reefCageS(C.cage,zh),mc=reefCageMass(REEFP.cages[C.cage],sh);w=mc/(mc+b.m);reefCageMove(C.cage,sh,-ex*(1-w),-ey*(1-w));}
      b.x+=ex*w;b.y+=ey*w;C.lift=Math.min(K.lift,C.lift+K.lift*dt/K.liftT);}
    b.vx=b.vy=b.w=0;}}
let REEF_NO_RUMBLE=false;
// RA39: the drop is done once the carriage is within 2 mm and the arm within 1 deg of the drop pose (not ss.u: a joint that
// barely moves, the arm at L2 / L3, makes u wait out its last hundredths of a degree); where the held coral would be one
// step on if let go now (its velocity: the robot's and the joints', plus the rollers' k m/s down its axis), so it is let go
// before its bore bears on the pipe
function reefDropDone(ss,pr){const e=ss.tg.ext-ss.j.e1-ss.j.e2,a=ss.tg.arm-ss.j.arm;return (e<0?-e:e)<=0.002&&(a<0?-a:a)<=1;}
const _rda={x:0,y:0,z:0,ax:0,ay:0,az:0};
function reefDropAhead(E,dt,k){const o=_rda,g=E.az>0?-k:k;o.x=E.x+(E.vx+g*E.ax)*dt;o.y=E.y+(E.vy+g*E.ay)*dt;o.z=E.z+(E.vz+g*E.az)*dt;o.ax=E.ax;o.ay=E.ay;o.az=E.az;return o;}
// the net shot's direction (robot frame x, z; unit): out of the end effector, from the arm pivot (9128: along the arm, the
// gripper wheels drive the ball off its end) or the wrist pivot (2910) to the held ball, with x toward the side that faces
// the net (ss.as; 9128's pose is already on that side, 2910's arm stands upright at the net)
const _rnd={x:0,z:0},_rnq={};
function reefNetDir(pr,ss,o){const K=pr.kin,j=ss.j,a=j.arm*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a);let x=ca,z=sa;
  if(K.kind!=='elevator'){const ext=j.e1+j.e2,q=reefKinFK(K,j.arm,j.wrist,ext,true,_rnq),vx=K.wrist[0]-K.pivot[0]+ext,vz=K.wrist[1]-K.pivot[1];
    x=q.x-(K.pivot[0]+vx*ca-vz*sa);z=q.z-(K.pivot[1]+vx*sa+vz*ca);const n=Math.sqrt(x*x+z*z)||1;x/=n;z/=n;}
  o.x=(x<0?-x:x)*ss.as;o.z=z;return o;}

/* ---------------- reset, view, helpers ---------------- */
// held pieces fall where they are; the profile's state starts fresh (from spawnPlayer, so also swapRobot and resets)
// (swapRobot replaces RS before this runs, so the pieces are found by their owner's slot, not through the old state)
function reefSSReset(){const P=REEFP.pieces,slot=SPLIT&&CUR?CUR.i|0:0;
  for(const p of P)if(p.st==='held'&&(p.by|0)===slot)reefLetGo(p,0,0,0,-1);
  RS.ss=RP.ss?reefSSNew(RP.ss):null;RS.aa=null;if(REEF&&REEF.vol&&typeof reefAlignWarm==='function')reefAlignWarm();   // auto-align starts over; its braking calibrated for this robot when the page is next idle (autoalign.js, AA7)
  if(RS.ss&&S.reefStationStart)RS.ss.station=true;}
// the piece list was rebuilt: forget held indices (nothing to drop, the old pieces are gone)
function reefSSForget(){const f=ss=>{ss.hc=ss.ha=ss.pc=ss.pa=ss.hcc=-1;ss.ho=false;ss.hf=0;};if(SPLIT){for(const c of SPLIT.c)if(c.RS&&c.RS.ss)f(c.RS.ss);}if(RS&&RS.ss)f(RS.ss);}
function reefSSView(ss){if(!ss)return null;const j=ss.j,pr=RP&&RP.ss;
  return {sp:ss.sp,pose:ss.pose,mode:ss.mode,imode:ss.imode,station:ss.station,face:ss.face,as:ss.as,hc:ss.hc,ha:ss.ha,hcc:ss.hcc,handoff:!!ss.ho,pulling:ss.pc>=0||ss.pa>=0,
    ready:ss.u>0.98&&(ss.hc<0||ss.esT>=ss.esNeed),u:ss.u,placing:ss.place===1,climb:ss.climb.ph,cage:ss.climb.cage,lift:ss.climb.lift,
    hookT:ss.climb.T,j:{arm:j.arm,wrist:j.wrist,ext:j.e1+j.e2,cl:j.cl,fold:j.fold,roller:ss.rl},clOut:pr&&pr.climberSp?j.cl>=(pr.climberSp.climb-0.5)*REEF_IN:false,climber:!!(pr&&pr.climb)};}
// test helper: put a new piece straight into the hold
function reefGive(kind){const ss=RS.ss;if(!ss)return -1;const P=REEFP.pieces,E=reefHoldPose(player,ss,null,{});
  const p=kind==='algae'?{t:'algae',st:'held',x:E.x,y:E.y,z:E.z,vx:0,vy:0,vz:0,roll:0,rax:1,ray:0,by:0}:{t:'coral',st:'held',x:E.x,y:E.y,z:E.z,vx:0,vy:0,vz:0,ax:E.ax,ay:E.ay,az:E.az,roll:0,by:0};
  P.push(p);const i=P.length-1;if(kind==='algae')ss.ha=i;else{ss.hc=i;ss.es='stow';ss.esT=0;ss.esNeed=0;}reefResolve(player,ss,RP.ss);reefPiecesDirty();return i;}
