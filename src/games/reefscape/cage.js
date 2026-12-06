/* =========================================================================
   REEFSCAPE cages (docs/REEFSCAPE_DECISIONS.md, CG1-CG9). All six cages hang DEEP (CG1): the CAD's outer cages are the
   reference (manual 5.4.1: 2 ft tall, 7 3/8 in wide welded steel, a bottom and a top plate on four 1 in Schedule 40 pipes;
   deep cages hang on 19 links of 1/4 in chain, bottom 3 1/8 in off the carpet). field_reef.json barge.cage gives the
   reference's shape, mass, centre of mass and moment of inertia about its pivot (pipeline/reef_layout.mjs); barge.cages
   each cage's pivot (where the top carabiner hangs in the barge's eye nut).

   Physics (CG4): each cage with its chain is one rigid body swinging about its pivot (a spherical pendulum; the chain is
   taken as stiff and the cage does not turn about its own axis). State: REEFP.cages[i] = {qx,qy,qz, vx,vy,vz, hm, hs},
   the centre of mass from the pivot and its velocity (field axes, z up), the mass of a robot hanging on it and that robot's
   hook distance from the pivot; plain numbers in REEFP, so the rollback / replay snapshot covers them. Stepped at 250 Hz in
   reefStep (gravity, damping, the length constraint); robots meet it in their 1000 Hz contact pass (reefCageBots, from
   collideBot), pieces in the piece step (reefCagePiece). Per step Math.sqrt only (the damping factor is one Math.exp per
   step size, as REEF_DK). Everything here only declares at load (it runs on REBUILT pages too, where it is never called).
   ========================================================================= */
const CAGE_TAU=1.5;         // s: velocity damping time; the swing's amplitude falls by 1/e in about 2 x this, 3 s (chain links and carabiners rubbing; CG5)
const CAGE_E=0.1;           // restitution of a bumper on the steel cage (the field walls use 0.12)
const CAGE_MINCOS=0.31;     // the swing stops at about 72 deg off vertical (the centre of mass at least 0.31 D below the pivot)
const CAGE_SS_TOP=1.0;      // m: a scoring robot (2910, 9128) is solid to a cage up to here (its superstructure: 9128's stage 1 reaches 1.06 m), so a cage cannot ride over it (CG6)
const REEF_CAGE_DK={dt:0,k:1};
/* CG11: the robots and their superstructures for the cage passes, without a new array or object per call (250 / 1000 Hz):
   the same robots as reefBots() and the same answer as reefBotSS(), in reused holders */
const _cgBots=[],_cgSS={ss:null,pr:null,slot:0};
function reefCageBotList(){_cgBots.length=0;if(SPLIT){for(const c of SPLIT.c)if(!c.ghost)_cgBots.push(c.player);}else{_cgBots.push(player);if(defOn)_cgBots.push(defender);}return _cgBots;}
function reefCageSS(b){if(SPLIT){for(const c of SPLIT.c)if(c.player===b&&!c.ghost){if(!(c.RS&&c.RS.ss&&c.RP&&c.RP.ss))return null;_cgSS.ss=c.RS.ss;_cgSS.pr=c.RP.ss;_cgSS.slot=c.i|0;return _cgSS;}return null;}
  if(b!==player||!RS.ss||!RP.ss)return null;_cgSS.ss=RS.ss;_cgSS.pr=RP.ss;_cgSS.slot=0;return _cgSS;}
// the reference cage: distances along the cage's axis from the pivot (top plate top, bottom plate bottom, contact stations),
// its mass and inertia; filled by reefCageInit from field_reef.json
const RCG={ok:false,D:1,M:16,I:20,sTop:0.8,sBot:1.4,sLow:1.4,half:0.0857,pOff:0.0762,pR:0.0167,R:0.09};
function reefCageInit(){const C=REEF.D.barge&&REEF.D.barge.cage,V=REEF.vol;if(!C||!V)return;
  RCG.D=C.com;RCG.M=C.mass;RCG.I=C.inertia;RCG.sTop=C.pivotZ-C.top;RCG.sBot=C.pivotZ-C.bottom;RCG.sLow=RCG.sBot-C.plateT/2;
  RCG.half=C.plateHalf;RCG.pOff=C.pipeOff;RCG.pR=C.pipeR;RCG.R=C.pipeOff+C.pipeR;RCG.ok=true;}
function reefCageReset(){const V=REEF.vol;REEFP.cages=[];if(!V||!RCG.ok)return;for(let i=0;i<V.cage.length;i++)REEFP.cages.push({qx:0,qy:0,qz:-RCG.D,vx:0,vy:0,vz:0,hm:0,hs:0});}
// the point at distance s from cage i's pivot along its axis, into o (x, y, z)
const _cgp={x:0,y:0,z:0};
function reefCagePt(i,s,o){const g=REEF.vol.cage[i],c=REEFP.cages[i],k=s/RCG.D;o.x=g.px+c.qx*k;o.y=g.py+c.qy*k;o.z=g.pz+c.qz*k;return o;}
// the station (distance from the pivot) of cage i's axis at height z
function reefCageS(i,z){const g=REEF.vol.cage[i],c=REEFP.cages[i];return (g.pz-z)*RCG.D/(-c.qz);}
// the cage's axis at height z (x, y): where a hook at that height meets it
function reefCageAt(i,z,o){return reefCagePt(i,reefCageS(i,z),o||_cgp);}
// keep the centre of mass on its sphere (length D) and its velocity tangent to it
function reefCageProject(c){const D=RCG.D;let n=Math.sqrt(c.qx*c.qx+c.qy*c.qy+c.qz*c.qz);if(n<1e-9||c.qz>=0){c.qx=0;c.qy=0;c.qz=-D;n=D;}
  let k=D/n;c.qx*=k;c.qy*=k;c.qz*=k;
  if(c.qz>-CAGE_MINCOS*D){const hz=Math.sqrt(c.qx*c.qx+c.qy*c.qy),hk=D*Math.sqrt(1-CAGE_MINCOS*CAGE_MINCOS)/hz;c.qx*=hk;c.qy*=hk;c.qz=-CAGE_MINCOS*D;   // at the stop: the swing outward ends there
    const ox=c.qx/(hz*hk),oy=c.qy/(hz*hk),vo=c.vx*ox+c.vy*oy;if(vo>0){c.vx-=vo*ox;c.vy-=vo*oy;}}
  const vr=(c.vx*c.qx+c.vy*c.qy+c.vz*c.qz)/(D*D);c.vx-=vr*c.qx;c.vy-=vr*c.qy;c.vz-=vr*c.qz;}
// cage i's resistance to a level push at station s (kg): its own inertia plus a hanging robot's, over s^2
const reefCageMass=(c,s)=>(RCG.I+c.hm*c.hs*c.hs)/(s*s);
// move cage i's station s by (dx, dy) (level), velocity unchanged
function reefCageMove(i,s,dx,dy){const c=REEFP.cages[i],k=RCG.D/s;c.qx+=dx*k;c.qy+=dy*k;reefCageProject(c);}
// a level impulse (jx, jy, N s) on cage i at station s: the centre of mass's velocity changes by J s D / I (tangent part)
function reefCageKick(i,s,jx,jy,jz){const c=REEFP.cages[i],k=s*RCG.D/(RCG.I+c.hm*c.hs*c.hs);c.vx+=jx*k;c.vy+=jy*k;c.vz+=(jz||0)*k;reefCageProject(c);}

/* 250 Hz, first thing in reefStep after the superstructures: robots hanging on a cage (their mass at their hook), then each
   cage swings: gravity on the compound pendulum (the centre of mass accelerates at g D (M D + m h) / (I + m h^2) times the
   sine of the swing, m h a hanging robot's mass and hook distance), damping, the length constraint. */
function reefCageStep(dt){const P=REEFP.cages;if(!P||!P.length||!RCG.ok)return;
  if(REEF_CAGE_DK.dt!==dt){REEF_CAGE_DK.dt=dt;REEF_CAGE_DK.k=Math.exp(-dt/CAGE_TAU);}
  for(let i=0;i<P.length;i++){P[i].hm=0;P[i].hs=0;}
  for(const b of reefCageBotList()){if(!b||b.x<-20)continue;const bc=reefCageSS(b),C=bc&&bc.ss.climb,K=bc&&bc.pr.climb;
    if(!C||!K||C.ph!=='climbed'||C.cage<0||C.cage>=P.length||!(C.lift>0))continue;
    const c=P[C.cage],f=C.lift/K.lift<1?C.lift/K.lift:1;c.hm+=b.m*f;const sh=reefCageS(C.cage,K.hook[2]+C.lift);c.hs=sh<RCG.sBot?sh:RCG.sBot;}   // its weight goes onto the cage as it lifts itself
  const D=RCG.D,dk=REEF_CAGE_DK.k;
  for(let i=0;i<P.length;i++){const c=P[i],ge=PIECE_G*D*(RCG.M*D+c.hm*c.hs)/(RCG.I+c.hm*c.hs*c.hs);
    c.vz-=ge*dt;c.vx*=dk;c.vy*=dk;c.vz*=dk;c.qx+=c.vx*dt;c.qy+=c.vy*dt;c.qz+=c.vz*dt;reefCageProject(c);}
  reefCageLimits();}
/* CG10: cages are solid to each other and to the side guardrails. All six hang in one row along y (same x), so at the bottom
   plate (the widest a swing reaches) each neighbouring pair keeps 2 R apart and the outer two keep R inside the guardrail
   (field y runs 0 to W). An overlap is split by the two cages' resistance at the plate, and their closing speed along y ends with
   restitution CAGE_E between them (into the guardrail: reflected by CAGE_E). Two passes, as the length projection moves y a
   little. */
const _cgOrd=[];
function reefCageLimits(){const P=REEFP.cages,V=REEF.vol.cage,n=P.length,sB=RCG.sBot,k=sB/RCG.D,R=RCG.R,Wf=REEF.D.field.W;
  if(_cgOrd.length!==n){_cgOrd.length=0;for(let i=0;i<n;i++)_cgOrd.push(i);_cgOrd.sort((a,b)=>V[a].py-V[b].py);}
  for(let pass=0;pass<2;pass++){
    for(let j=0;j+1<n;j++){const a=_cgOrd[j],b=_cgOrd[j+1],ca=P[a],cb=P[b],gap=(V[b].py+cb.qy*k)-(V[a].py+ca.qy*k)-2*R;if(gap>=0)continue;
      const ma=reefCageMass(ca,sB),mb=reefCageMass(cb,sB),wa=mb/(ma+mb),wb=ma/(ma+mb);ca.qy+=gap*wa/k;cb.qy-=gap*wb/k;
      const vr=(cb.vy-ca.vy)*k;if(vr<0){const j2=-(1+CAGE_E)*vr/(1/ma+1/mb);ca.vy-=j2/ma/k;cb.vy+=j2/mb/k;}
      reefCageProject(ca);reefCageProject(cb);}
    for(let e=0;e<2;e++){const i=e?_cgOrd[n-1]:_cgOrd[0],c=P[i],y=V[i].py+c.qy*k;
      if(y<R){c.qy+=(R-y)/k;if(c.vy<0)c.vy=-c.vy*CAGE_E;reefCageProject(c);}
      else if(y>Wf-R){c.qy-=(y-(Wf-R))/k;if(c.vy>0)c.vy=-c.vy*CAGE_E;reefCageProject(c);}}}}

/* robot b against the cages, 1000 Hz from collideBot (CG6). A cage meets the robot's frame box (up to its body height) where
   it reaches below that height: at its bottom plate and where it crosses the body top (a swung cage leans in above). Its
   outline there: the plate (a circle of the plate's half width) and the four pipes. The two give way by their masses (the
   robot by its mass and inertia, the cage by its inertia about the pivot over the station's distance squared); restitution
   CAGE_E. Skipped: a robot's own hanging cage, and in the climb pose (climber out) a cage behind it, which its climber
   takes in (CG7). */
const _cgq={x:0,y:0,z:0};
function reefCageBots(b){const P=REEFP.cages;if(!P||!P.length||!RCG.ok)return;const V=REEF.vol.cage,reach=(b.contactReach||Math.sqrt(b.hx*b.hx+b.hy*b.hy))+RCG.pOff*1.4143+RCG.pR+0.01,lean=(RCG.sBot-RCG.sTop)/RCG.D;
  let bc=null,looked=false,top=0;
  for(let i=0;i<P.length;i++){const g=V[i],c=P[i],k=RCG.sBot/RCG.D,bx=g.px+c.qx*k-b.x,by=g.py+c.qy*k-b.y,lim=reach+lean*Math.sqrt(c.qx*c.qx+c.qy*c.qy);if(bx*bx+by*by>lim*lim)continue;   // the robot's reach, a corner pipe's outside and how far the cage's upper contact can lean out from its bottom plate
    if(!looked){looked=true;bc=reefCageSS(b);top=reefBotTop(b);if(bc&&top<CAGE_SS_TOP)top=CAGE_SS_TOP;}   // a robot with a superstructure stands taller than its frame
    if(bc){const C=bc.ss.climb,K=bc.pr.climb;if(C&&K){if(C.ph==='climbed'&&C.cage===i)continue;
      if(bc.ss.sp==='climb'){const co=Math.cos(b.th),si=Math.sin(b.th),lx=bx*co+by*si,ly=-bx*si+by*co;if(lx<0&&Math.abs(ly)<K.hookR[1]+RCG.half)continue;}}}
    const zb=g.pz+c.qz*RCG.sBot/RCG.D;if(zb>=top)continue;   // the cage swung up over the robot
    const s1=RCG.sLow,s2t=reefCageS(i,top),s2=s2t>RCG.sTop?s2t:RCG.sTop;
    if(reefCageRide(b,i,top))continue;   // over the robot: it rests on its top
    reefCageHit(b,i,s1);if(s2<s1-0.05)reefCageHit(b,i,s2);}}
/* a cage pushed up and over a robot (its bottom plate above the robot's footprint) rests on the robot's body top: lifted to that
   height along its swing (keeping the way it leans), its swing back down stopped; it slides off as the robot moves. The
   cage's weight on the robot is not simulated. */
function reefCageRide(b,i,top){const c=REEFP.cages[i],P=reefCagePt(i,RCG.sLow,_cgq),co=Math.cos(b.th),si=Math.sin(b.th),dx=P.x-b.x,dy=P.y-b.y,lx=dx*co+dy*si,ly=-dx*si+dy*co;
  if(Math.abs(lx)>=b.hx||Math.abs(ly)>=b.hy)return false;const D=RCG.D,need=(REEF.vol.cage[i].pz-top)/RCG.sBot;if(need<CAGE_MINCOS)return false;
  if(-c.qz>need*D)return false;   // not resting on it (the frame contact pushes it away)
  let hx=c.qx,hy=c.qy,h=Math.sqrt(hx*hx+hy*hy);if(h<1e-6){hx=P.x-b.x;hy=P.y-b.y;h=Math.sqrt(hx*hx+hy*hy);if(h<1e-6){hx=1;hy=0;h=1;}}
  const ux=hx/h,uy=hy/h,hr=D*Math.sqrt(1-need*need);c.qx=ux*hr;c.qy=uy*hr;c.qz=-need*D;
  const vo=c.vx*ux+c.vy*uy;if(vo<0){c.vx-=vo*ux;c.vy-=vo*uy;}reefCageProject(c);return true;}
function reefCageHit(b,i,s){const P=reefCagePt(i,s,_cgq),c=REEFP.cages[i];let h=circleVsBot(b,P.x,P.y,RCG.half);
  for(let k=0;k<4;k++){const r=circleVsBot(b,P.x+(k&1?RCG.pOff:-RCG.pOff),P.y+(k&2?RCG.pOff:-RCG.pOff),RCG.pR);if(r&&(!h||r.pen>h.pen))h=r;}
  if(!h)return;const nx=h.nx,ny=h.ny,mr=b.m;
  // swung to its stop and pushed further out: it does not give (CG5); else it gives way by its inertia at this station
  const stop=c.qz>=-CAGE_MINCOS*RCG.D-1e-6&&-(nx*c.qx+ny*c.qy)>0,mc=stop?1e9:reefCageMass(c,s),sh=h.pen/(mr+mc);
  b.x+=nx*sh*mc;b.y+=ny*sh*mc;reefCageMove(i,s,-nx*sh*mr,-ny*sh*mr);
  const rx=h.px-b.x,ry=h.py-b.y,ks=s/RCG.D,vn=(b.vx-b.w*ry-c.vx*ks)*nx+(b.vy+b.w*rx-c.vy*ks)*ny;if(vn>=0)return;
  const rn=rx*ny-ry*nx,j=-(1+CAGE_E)*vn/(1/mr+rn*rn/b.I+1/mc);
  b.vx+=j*nx/mr;b.vy+=j*ny/mr;b.w+=rn*j/b.I;reefCageKick(i,s,-j*nx,-j*ny,0);hit(b,j);}

/* a free piece against the cages (CG8): each sample sphere against the cage as a capsule along its axis from the top plate
   to the bottom plate, radius RCG.R (to the pipes' outside). The piece moves out and bounces (its own restitution, relative
   to the cage there); the cage takes the equal and opposite impulse. The chain above the top plate is not solid. */
function reefCagePiece(p,m,e){const P=REEFP.cages,V=REEF.vol.cage;if(Math.abs(p.x-V[0].px)>1.6)return;const S2=pieceSamples(p,_ps);
  for(let i=0;i<P.length;i++){const g=V[i],c=P[i];if(Math.abs(p.y-g.py)>1.6)continue;const ux=c.qx/RCG.D,uy=c.qy/RCG.D,uz=c.qz/RCG.D;
    for(let k=0;k<S2.length;k+=4){const dx=S2[k]-g.px,dy=S2[k+1]-g.py,dz=S2[k+2]-g.pz,rr=S2[k+3]+RCG.R;let s=dx*ux+dy*uy+dz*uz;
      if(s<RCG.sTop-S2[k+3]||s>RCG.sBot+S2[k+3])continue;if(p.st==='air'){if(s<RCG.sTop)s=RCG.sTop;else if(s>RCG.sBot)s=RCG.sBot;}   // a piece on the carpet meets the cage's side (never pressed down into the carpet by the bottom plate's edge)
      const ox=dx-ux*s,oy=dy-uy*s,oz=dz-uz*s,d2=ox*ox+oy*oy+oz*oz;if(d2>=rr*rr)continue;
      const d=Math.sqrt(d2);let nx,ny,nz;if(d<1e-6){nx=1;ny=0;nz=0;}else{nx=ox/d;ny=oy/d;nz=oz/d;}
      const pen=rr-d;p.x+=nx*pen;p.y+=ny*pen;p.z+=nz*pen;if(p.st==='floor'&&nz>0.5)p.st='air';
      const ks=s/RCG.D,vn=(p.vx-c.vx*ks)*nx+(p.vy-c.vy*ks)*ny+(p.vz-c.vz*ks)*nz;
      if(vn<0){const mc=reefCageMass(c,s),j=-(1+e)*vn/(1/m+1/mc);p.vx+=j*nx/m;p.vy+=j*ny/m;p.vz+=j*nz/m;reefCageKick(i,s,-j*nx,-j*ny,-j*nz);}
      REEF_CAGE_TOUCH=1;reefCageJam(p,i,s);break;}}}
/* a piece pushed out of a cage into a robot's frame is jammed between the two: it stays against the robot, the cage gives
   way instead (moved by the overlap, and brought up to the robot's speed toward it, the robot taking the equal and opposite
   push), as a rigid spacer between them */
function reefCageJam(p,i,s){const S3=pieceSamplesBot(p,_qs);
  for(const b of reefCageBotList()){if(!b||b.x<-20)continue;const dx=p.x-b.x,dy=p.y-b.y,R=Math.sqrt(b.hx*b.hx+b.hy*b.hy)+0.25;if(dx*dx+dy*dy>R*R)continue;
    const top=reefBotTop(b);let h=null;for(let k=0;k<S3.length;k+=4){if(S3[k+2]-S3[k+3]>=top)continue;const r=circleVsBot(b,S3[k],S3[k+1],S3[k+3]);if(r&&(!h||r.pen>h.pen))h=r;}
    if(!h)continue;const ux=-h.nx,uy=-h.ny;p.x+=ux*h.pen;p.y+=uy*h.pen;reefCageMove(i,s,ux*h.pen,uy*h.pen);
    // and the robot is held off it in its contact passes until the next piece step, as for a piece against a wall (REEF_PINNED)
    const sq=p.t==='algae'?ALGAE_PIN_SQ:CORAL_SQ;for(let k=0;k<S3.length;k+=4)if(S3[k+2]-S3[k+3]<top)REEF_PINNED.push(S3[k],S3[k+1],S3[k+3],sq);
    const c=REEFP.cages[i],ks=s/RCG.D,vr=b.vx*ux+b.vy*uy,vc=(c.vx*ux+c.vy*uy)*ks;
    if(vr>vc){const mc=reefCageMass(c,s),J=(vr-vc)/(1/mc+1/b.m);reefCageKick(i,s,J*ux,J*uy,0);b.vx-=J*ux/b.m;b.vy-=J*uy/b.m;const pv=p.vx*ux+p.vy*uy;if(pv<vr){p.vx+=(vr-pv)*ux;p.vy+=(vr-pv)*uy;}}
    return;}}

/* a row of pieces between a robot and a cage (CG8): the cage stops the far piece, the pieces' contact pass then pushes the near
   one back into the robot, and nothing held the robot off it (a 4 m/s robot drove 16 cm into a CORAL pushed in a row of two
   into a cage). After the pieces' contact pass, in a step where a piece met a cage, a piece near the cages still in a robot's
   frame goes back to the robot's surface and holds the robot off, as against a wall (REEF_PINNED, CORAL_SQ / ALGAE_PIN_SQ) */
let REEF_CAGE_TOUCH=0;
function reefCageSqueeze(P,bots){if(!REEF_CAGE_TOUCH)return;REEF_CAGE_TOUCH=0;const X=REEF.vol.cage[0].px;
  for(const p of P){if(p.st==='reef'||p.st==='held'||p.st==='scored'||p.st==='scoredHidden'||p.st==='perch'||p.st==='stand'||(p.st==='air'&&p.bt>=0))continue;if(Math.abs(p.x-X)>2.2)continue;
    for(const b of bots){if(!b||b.x<-20)continue;const dx=p.x-b.x,dy=p.y-b.y,R=Math.sqrt(b.hx*b.hx+b.hy*b.hy)+0.25;if(dx*dx+dy*dy>R*R)continue;
      const top=reefBotTop(b),S3=pieceSamplesBot(p,_qs);let h=null;for(let k=0;k<S3.length;k+=4){if(S3[k+2]-S3[k+3]>=top)continue;const r=circleVsBot(b,S3[k],S3[k+1],S3[k+3]);if(r&&(!h||r.pen>h.pen))h=r;}
      if(!h)continue;p.x-=h.nx*h.pen;p.y-=h.ny*h.pen;const vn=-(p.vx-b.vx)*h.nx-(p.vy-b.vy)*h.ny;if(vn<0){p.vx+=vn*h.nx;p.vy+=vn*h.ny;}
      const sq=p.t==='algae'?ALGAE_PIN_SQ:CORAL_SQ;pieceSamplesBot(p,_qs);for(let k=0;k<S3.length;k+=4)if(S3[k+2]-S3[k+3]<top)REEF_PINNED.push(S3[k],S3[k+1],S3[k+3],sq);break;}}}

/* drawing (CG2/CG3): assets/cage_reef.glb (pipeline/build_field.mjs --cage) is the reference cage about its pivot, a 'frame'
   mesh (drawn in the alliance colour) and a 'hw' mesh (chain, carabiners, eyebolt); six instances of each, posed from
   REEFP.cages every frame something moved: 2 draw calls for all six cages. */
let REEF_CAGE_MESH=null;
function reefCageDraw(){const P=REEFP.cages;if(!P||!P.length||!RCG.ok)return;
  if(!REEF_CAGE_MESH){REEF_CAGE_MESH={ready:false};loadGLB('cage_reef',g=>{const R=REEF_CAGE_MESH,col=(g.scene.userData&&g.scene.userData.cage&&g.scene.userData.cage.colors)||{};let fr=null,hw=null;
      g.scene.traverse(o=>{if(!o.isMesh)return;if(/frame/.test(o.name)||/frame/.test(o.material.name))fr=o;else hw=o;});if(!fr||!hw)return;
      const n=P.length,fm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.5,metalness:0}),hm=new THREE.MeshStandardMaterial({color:0xb3b3b3,roughness:0.45,metalness:0.35});
      hm.color.convertSRGBToLinear();
      const F=new THREE.InstancedMesh(fr.geometry,fm,n),H=new THREE.InstancedMesh(hw.geometry,hm,n),cc=new THREE.Color();
      for(let i=0;i<n;i++){const al=REEF.vol.cage[i].al;if(al==='red')cc.set(ALLI.red);else{const b=col.blue||[0.0006,0.0467,0.6445];cc.setRGB(b[0],b[1],b[2]).convertSRGBToLinear();}F.setColorAt(i,cc);}   // red as the field's red parts, blue the CAD's navy (as drawn in the field before)
      for(const m of [F,H]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);}
      fieldPBR(F);fieldPBR(H);cutMaterial(fm);cutMaterial(hm);
      Object.assign(R,{ready:true,F,H,M:new THREE.Matrix4(),Q:new THREE.Quaternion(),V:new THREE.Vector3(),A:new THREE.Vector3(),Dn:new THREE.Vector3(0,-1,0),one:new THREE.Vector3(1,1,1),h:NaN});});}
  const R=REEF_CAGE_MESH;if(!R.ready)return;let h=0;for(const c of P)h+=c.qx*31.7+c.qy*17.3+c.qz*13.1;if(h===R.h)return;R.h=h;
  const V=REEF.vol.cage;for(let i=0;i<P.length;i++){const g=V[i],c=P[i];R.V.set(g.px-L/2,g.pz,-(g.py-W/2));R.A.set(c.qx,c.qz,-c.qy).normalize();R.Q.setFromUnitVectors(R.Dn,R.A);R.M.compose(R.V,R.Q,R.one);R.F.setMatrixAt(i,R.M);R.H.setMatrixAt(i,R.M);}
  R.F.instanceMatrix.needsUpdate=true;R.H.instanceMatrix.needsUpdate=true;}
