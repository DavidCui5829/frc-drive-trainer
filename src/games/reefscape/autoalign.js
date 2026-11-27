/* =========================================================================
   REEFSCAPE auto-align (luq: "make left bumper and right bumper auto align"). While Auto-align left / right is held (LB / RB,
   Q / E on the keyboard; bits ALIGNL / ALIGNR in stick.rb, so replays and rollback see them) the robot drives itself to the
   scoring pose for the LEFT or RIGHT branch (as the driver sees it, standing in front of that face) of the nearest face of
   its own alliance's REEF. Like Team 2910's drive-to-point: the target is the branch line out from the face at the standoff
   that scores for this robot and level; with the heading more than 5 deg off, or the mechanism still on its way to the
   selected level, it aims 6 in (0.1524 m) further out first. It drives through the normal drive physics (player.req, so
   collisions still apply), runs after reefControl at 50 Hz, and lets go the moment the button is released (the driver's
   sticks are ignored while it is held). State lives in RS.aa (numbers only; RS is in the rollback snapshot); Math.sqrt
   only in the per-step code, no Date / random. Decisions AA1+ in docs/REEFSCAPE_DECISIONS.md.
   ========================================================================= */
const REEF_AA={pre:0.1524,preDeg:5,backDeg:10,kP:3.6,kH:5,vEnd:0.3,lag:0.04,wCap:2*Math.PI,aw:12,dec:6.8,face:0.3,flush:0.01};
// braking (m/s^2) from top speed with the stick let go, measured in the drive physics (current-limited, not the 11.3 of the
// tread's grip): 2910 4.58 m/s to rest in 0.62 s, 9128 5.48 in 0.80 s, MK5n 5.48 in 0.72 s (AA4)
const REEF_AA_DEC={'2910r':7.39,'9128r':6.85,mk5n:7.62};
/* standoff (m, bumper to the REEF face) per robot and pose, measured with the scoring rule (tests/reef_autoalign.mjs scans
   every level and side in 1 cm steps; the window each one scores in is in AA3). def: no level selected. */
const REEF_AA_GAP={
  '2910r':{def:0.13,l2B:0.13,l3B:0.035,l4B:0.13,l2F:0.035,l3F:0.035,l4F:0.035,l1Trough:0.01,l1Vert:0.01},
  '9128r':{def:0.02,l2B:0.02,l3B:0.02,l4B:0.02,l2F:0.02,l3F:0.02,l4F:0.02,l1Trough:0.01,l1Vert:0.01}};
const REEF_AA_LVL={l1:1,l2:2,l3:3,l4:4},REEF_AA_ALG={lowAlgae:1,highAlgae:1},_raf={};
// the level or reef-algae pose the driver has selected (also while placing it), or null
function reefAlignSel(ss){if(!ss)return null;const s=ss.sp==='place'?ss.last:ss.sp;return REEF_AA_LVL[s]||REEF_AA_ALG[s]?s:null;}
// which end of the robot faces the REEF for pose name (true: the rear): where the CAD gripper holds the coral at its setpoint
function reefAlignRear(pr,name){const s=pr.sp[name],K=pr.kin;if(s&&K){reefKinFK(K,s[0],s[1],s[2]*REEF_IN,false,_raf);return _raf.x<0;}
  return /B$/.test(name)||!!(pr.rear&&pr.rear[name]);}
/* the target pose for face fi (own alliance al), branch side lr (1 left, 2 right); writes A.tx, A.ty, A.th, A.nx, A.ny */
function reefAlignTarget(A,b,al,fi,lr){const V=REEF.vol,T=V.trough.find(t=>t.al===al&&t.face===fi),ss=RS.ss,pr=RP.ss,sel=reefAlignSel(ss);
  const lvl=sel&&REEF_AA_LVL[sel]>1?REEF_AA_LVL[sel]:2,tx=-T.ny,ty=T.nx;
  // branch lateral offset along the face (tangent t); the driver's left (looking at the face, along -n) is -t
  let u=0;if(!REEF_AA_ALG[sel]){let lo=1e9,hi=-1e9;for(const q of V.br){if(q.al!==al||q.face!==fi||q.lvl!==lvl)continue;const k=(q.seat[0]-T.cx)*tx+(q.seat[1]-T.cy)*ty;if(k<lo)lo=k;if(k>hi)hi=k;}u=lr===1?lo:hi;}   // reef algae: the face centre
  let rear,gap=REEF_AA.flush;
  if(pr&&ss){const G=REEF_AA_GAP[ss.key]||{},name=sel?reefPoseName(ss,sel):null;rear=name&&pr.sp[name]?reefAlignRear(pr,name):true;gap=name&&G[name]!=null?G[name]:G.def!=null?G.def:gap;}
  else rear=A.end<0;   // no mechanism (MK5n): the end chosen at the press
  const d=b.hx+gap;A.tx=T.cx+tx*u+T.nx*d;A.ty=T.cy+ty*u+T.ny*d;A.th=Math.atan2(-T.ny,-T.nx)+(rear?Math.PI:0);A.nx=T.nx;A.ny=T.ny;return sel;}
// the nearest face: bearing from the REEF centre against each face's normal, plus a little of the turn it needs
function reefAlignFace(A,b,al){const V=REEF.vol,c=V.reefC[al],be=Math.atan2(b.y-c[1],b.x-c[0]),ss=RS.ss,sel=reefAlignSel(ss),rs=!sel||!RP.ss||reefAlignRear(RP.ss,reefPoseName(ss,sel));let best=-1,bc=1e9,be2=1;
  for(const T of V.trough){if(T.al!==al)continue;const fa=Math.atan2(-T.ny,-T.nx),ef=Math.abs(wrapPi(b.th-fa)),er=Math.PI-ef;
    const end=RP.ss?-1:ef<=er?1:-1,turn=RP.ss?(rs?er:ef):Math.min(ef,er);   // a mechanism robot: the end its selected level scores from (rear by default); a drive base takes the nearer end
    const cost=Math.abs(wrapPi(be-Math.atan2(T.ny,T.nx)))+REEF_AA.face*turn;if(cost<bc){bc=cost;best=T.face;be2=end;}}
  A.face=best;A.end=be2;}
function reefAlignNew(){return {on:0,face:-1,end:-1,ph:0,vx:0,vy:0,w:0,tx:0,ty:0,th:0,nx:0,ny:0,d:0,he:0,ok:false,t:0};}
// 50 Hz, after reefControl: overrides player.req while an align button is held
function reefAlign(dt){if(!REEF||!REEF.vol)return;const A=RS.aa||(RS.aa=reefAlignNew()),rb=stick.rb|0,B=REEF_BTN;
  const lr=rb&B.ALIGNL?(rb&B.ALIGNR&&A.on===2?2:1):rb&B.ALIGNR?2:0,b=player,ss=RS.ss,D=dtOf(b);
  if(!lr||!robotsEnabled()||battery.brown||D.tank||stick.a||(ss&&(ss.sp==='climb'||ss.sp==='climbed'))){A.on=0;A.ok=false;return;}   // released (or disabled): the sticks drive from this tick
  const al=S.alliance==='red'?'red':'blue';
  if(!A.on){reefAlignFace(A,b,al);A.ph=0;A.t=0;}   // a new press: pick the face (kept while held)
  A.on=lr;A.t+=dt;
  const sel=reefAlignTarget(A,b,al,A.face,lr);
  // heading first (2910: more than 5 deg off, aim 6 in further out); back out only past 10 deg. The mechanism on its way to
  // the selected level also waits out there (2910 does this for L4 over the back)
  const he=wrapPi(A.th-b.th),ahe=he<0?-he:he,R2D=180/Math.PI;
  if(A.ph===0&&ahe*R2D<=REEF_AA.preDeg)A.ph=1;else if(A.ph===1&&ahe*R2D>REEF_AA.backDeg)A.ph=0;
  const wait=sel&&ss&&ss.u<0.98,pre=A.ph===0||wait;
  let gx=A.tx,gy=A.ty;if(pre){gx+=A.nx*REEF_AA.pre;gy+=A.ny*REEF_AA.pre;}
  // translation (luq: "don't slow down the robot when going to the reef"): full speed (the drivetrain's top speed) and full
  // acceleration (the drive physics' own current-limited one: the command is not ramped), braking only as late as the robot
  // can stop: v = sqrt(2 a d) at 90 % of its measured braking (REEF_AA_DEC), d shortened by the drive's response lag; the
  // last centimetres on a P term (it never stalls short of the target)
  const vcap=D.vmax*(S.speedLimit||100)/100,acc=0.9*(REEF_AA_DEC[(RP.ss&&RP.ss.key)||RP.key]||REEF_AA.dec),ex=gx-b.x,ey=gy-b.y,d=Math.sqrt(ex*ex+ey*ey);
  const vr=d>1e-9?(b.vx*ex+b.vy*ey)/d:0,de=d-(vr>0?vr*REEF_AA.lag:0);
  const v=Math.min(vcap,Math.max(de>0?Math.sqrt(2*acc*de):0,Math.min(REEF_AA.kP*d,REEF_AA.vEnd)));
  A.vx=d>1e-9?ex/d*v:0;A.vy=d>1e-9?ey/d*v:0;
  // heading: the same shape, capped at 2 pi rad/s (or 80 % of the robot's own top rate)
  const wcap=Math.min(REEF_AA.wCap,0.8*maxAngRate(b)),he2=ahe-Math.abs(b.w||0)*REEF_AA.lag*(he*(b.w||0)>0?1:0);
  A.w=(he<0?-1:1)*Math.min(wcap,Math.max(he2>0?Math.sqrt(2*REEF_AA.aw*he2):0,REEF_AA.kH*ahe*0.5),REEF_AA.kH*ahe);
  // field frame through the drive's own 'auto' request (re-evaluated at the module rate as the robot turns); the
  // reset-heading offset is taken out, so the robot drives on its true (vision) pose
  const o=b.offset||0,co=Math.cos(o),so=Math.sin(o);
  b.req={type:'auto',fx:A.vx*co+A.vy*so,fy:-A.vx*so+A.vy*co,w:A.w};
  const fx=A.tx-b.x,fy=A.ty-b.y;A.d=Math.sqrt(fx*fx+fy*fy);A.he=ahe;A.ok=!pre&&A.d<=0.01&&ahe<=Math.PI/180;}
function reefAlignView(){const A=RS.aa;if(!A)return {on:0};return {on:A.on,face:A.face,end:A.end,ph:A.ph,t:A.t,tx:A.tx,ty:A.ty,th:A.th,d:A.d,heDeg:A.he*180/Math.PI,ok:A.ok};}
/* the target on the carpet while aligning: the robot's footprint outline with a bar across its front (one line draw; rebuilt
   when the robot's size changes) */
let REEF_AA_MESH=null;
function reefAlignDraw(){const A=RS.aa,on=!!(A&&A.on);if(!on){if(REEF_AA_MESH)REEF_AA_MESH.visible=false;return;}
  if(REEF_AA_MESH&&(REEF_AA_MESH.userData.hx!==player.hx||REEF_AA_MESH.userData.hy!==player.hy)){scene.remove(REEF_AA_MESH);REEF_AA_MESH.geometry.dispose();REEF_AA_MESH.material.dispose();REEF_AA_MESH=null;}
  if(!REEF_AA_MESH){const hx=player.hx,hy=player.hy,p=[-hx,-hy,hx,-hy,hx,-hy,hx,hy,hx,hy,-hx,hy,-hx,hy,-hx,-hy,hx-0.06,-hy*0.6,hx-0.06,hy*0.6],v=[];
    for(let i=0;i<p.length;i+=2)v.push(p[i],0,-p[i+1]);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    REEF_AA_MESH=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xffd34a,transparent:true,opacity:0.75,depthWrite:false}));REEF_AA_MESH.userData.hx=hx;REEF_AA_MESH.userData.hy=hy;REEF_AA_MESH.frustumCulled=false;REEF_AA_MESH.renderOrder=2;scene.add(REEF_AA_MESH);}
  // the bar marks the robot's front; a rear-scoring pose faces the REEF with its back
  REEF_AA_MESH.visible=true;REEF_AA_MESH.position.set(A.tx-L/2,0.012,-(A.ty-W/2));REEF_AA_MESH.rotation.set(0,A.th,0);}
