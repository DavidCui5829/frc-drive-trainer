/* =========================================================================
   REEFSCAPE game pieces: CORAL (a PVC tube) and ALGAE (a large ball). Field coordinates (x from the blue wall, y, z up).
   Sizes from the 2025 game manual (CORAL 30.16 cm x 11.43 cm OD; ALGAE 41 cm); masses, bounce and the CORAL STATION
   timing from MoSimulator's tuning (docs/REEFSCAPE_MOSIM_NOTES.md). Our own code, a simple fixed-step model:

   - each piece is a plain object {t:'coral'|'algae', st, x,y,z, vx,vy,vz, ax,ay,az (CORAL axis), roll}
   - st: 'stand' (CORAL upright on a CORAL MARK), 'perch' (ALGAE resting on a standing CORAL), 'reef' (ALGAE in the REEF,
         held until a robot takes or knocks it), 'air' (flying), 'floor' (on the carpet or a structure top)
   - walls and structures below 0.5 m come from the field's distance field (FMAP.sdfD); higher up the 2 cm field maps
     (fieldLow / fieldTop) say whether a cell is solid at the piece's height
   - a lying CORAL is three spheres along its axis: it rolls across its axis and slides along it
   - robots push pieces; the pieces are light (0.65 kg coral, 1.09 kg algae vs ~55 kg), so they do not push back
   ========================================================================= */
const CORAL_LEN=0.3016,CORAL_R=0.05715,ALGAE_R=0.2032,PIECE_G=9.81;
const CORAL_M=0.65,ALGAE_M=1.09;         // kg (luq, 2026-11-26: coral about 0.5-0.8 kg, algae about 1.09 kg)
const CORAL_E=0.2,ALGAE_E=0.8;           // bounce (MoSim physics materials; ALGAE combines with Maximum, so 0.8 on carpet too)
const CORAL_DRAG=1.25,ALGAE_DRAG=0.5;    // 1/s linear drag (MoSim rigidbodies)
const PIECE_BOUNCE_MIN=2.0;              // m/s: slower impacts do not bounce (Unity's default bounce threshold; MoSim's own value not extracted)
const CORAL_SLIDE=4.0,CORAL_ROLL=0.6;    // m/s^2: sliding along the tube vs rolling across it
const ALGAE_ROLL=0.5;                    // m/s^2 rolling resistance of the foam ball on carpet
const STATION_DT=3.0,STATION_MAX=3,STATION_V=3.2;   // a CORAL every 3 s while fewer than 3 wait at the chute
const STATION_BOX={out:0.80,depth:1.60,width:2.03}; // MoSim's station trigger: 2.03 x 1.60 m on the carpet, centred 0.80 m out from the chute exit (MoSim measures 1.09 m from its spawn point, 0.29 m behind the exit)
const REEFP={pieces:[],stations:[],pool:{blue:0,red:0},seed:12345,t:0};
// deterministic pseudo-random (rollback-friendly later): [0,1)
function reefRand(){REEFP.seed=(REEFP.seed*1103515245+12345)>>>0;return ((REEFP.seed>>>8)&0xffff)/65536;}

/* ---------------- layout ---------------- */
function reefSpawnPieces(){
  const D=REEF.D,P=REEFP.pieces;P.length=0;REEFP.seed=12345;REEFP.t=0;
  if(!piecesOn){REEFP.stations=[];reefScoreReset();reefPiecesDirty();return;}
  const c=([x,y,z])=>[REEF.fx([x,y]),REEF.fy([x,y]),z];
  // CORAL MARKS: an upright CORAL with an ALGAE on top (manual 6.3.4)
  for(const m of D.marks){const [x,y]=c(m.pos);const cr={t:'coral',st:'stand',x,y,z:CORAL_LEN/2,vx:0,vy:0,vz:0,ax:0,ay:0,az:1,roll:0};P.push(cr);
    P.push({t:'algae',st:'perch',on:cr,x,y,z:CORAL_LEN+ALGAE_R-0.03,vx:0,vy:0,vz:0,roll:0,rax:1,ray:0});}
  // ALGAE in the REEF (6 per REEF): from the CAD, minus the six on the marks (those sit at z < 0.6)
  for(const a of D.algae){if(a[2]<0.6)continue;const [x,y,z]=c(a);P.push({t:'algae',st:'reef',x,y,z,vx:0,vy:0,vz:0,roll:0,rax:1,ray:0});}
  // CORAL STATIONS: chute exit, direction (CAD chute vector, x and y flip to field axes), alliance supply
  REEFP.stations=D.stations.map(s=>{const [x,y,z]=c(s.opening),ch=[-s.chute[0],-s.chute[1],s.chute[2]],n=Math.hypot(s.inward[0],s.inward[1])||1;
    return {al:s.alliance,side:s.side,x,y,z,ch,ix:-s.inward[0]/n,iy:-s.inward[1]/n,w:s.width||1.93,tm:STATION_DT*0.5};});
  const sup={blue:0,red:0};for(const p of D.coral){if(Math.abs(p[0])>7.7){const al=p[0]>0?'blue':'red';sup[al]++;}}   // the human player's CORAL holders
  REEFP.pool=sup;
  reefScoreReset();reefPiecesDirty();
}

/* ---------------- physics ---------------- */
// is a CORAL waiting in front of a CORAL STATION (inside MoSim's trigger box)
function reefAtStation(s,p){const dx=p.x-s.x,dy=p.y-s.y,a=dx*s.ix+dy*s.iy-STATION_BOX.out,b=-dx*s.iy+dy*s.ix;return p.z<0.4&&Math.abs(a)<=STATION_BOX.depth/2&&Math.abs(b)<=STATION_BOX.width/2;}
function reefStationCount(s){let n=0;for(const p of REEFP.pieces)if(p.t==='coral'&&p.st!=='held'&&p.st!=='scored'&&p.st!=='scoredHidden'&&reefAtStation(s,p))n++;return n;}
function reefBots(){if(SPLIT)return SPLIT.c.filter(c=>!c.ghost).map(c=>c.player);const a=[player];if(defOn)a.push(defender);return a;}
/* the body height (the top of the frame box that pieces meet and land on) of robot b from its own profile (G11): in split
   screen or an online room each driver's context has its own RP; the defender has no profile and is the sim's drive-base
   dummy (0.5 m, as the REBUILT piece code takes it). bodyHeight() reads RP, so the bot's profile is swapped in for the call. */
function reefBotTop(b){let P=null;
  if(SPLIT){for(const c of SPLIT.c)if(c.player===b){P=c.RP;break;}}else if(b===player)P=RP;
  if(!P)return 0.5;if(P===RP)return Math.max(0.3,bodyHeight());
  const s=RP;let h;try{RP=P;h=bodyHeight();}finally{RP=s;}return Math.max(0.3,h);}
// sample spheres of a piece: ALGAE one, CORAL lying three along its axis, CORAL upright one (tall)
function pieceSamples(p,out){out.length=0;
  if(p.t==='algae'){out.push(p.x,p.y,p.z,ALGAE_R);return out;}
  const h=CORAL_LEN/2-CORAL_R;out.push(p.x,p.y,p.z,CORAL_R);out.push(p.x+p.ax*h,p.y+p.ay*h,p.z+p.az*h,CORAL_R,p.x-p.ax*h,p.y-p.ay*h,p.z-p.az*h,CORAL_R);return out;}
const _ps=[],_qs=[];
// half height of a piece (centre to its lowest point)
const pieceHalf=p=>p.t==='algae'?ALGAE_R:Math.abs(p.az)*(CORAL_LEN/2-CORAL_R)+CORAL_R;
// push a piece out of walls and structures below 0.5 m (FMAP.sdfD), bouncing its velocity off them; true if it moved
function pieceWalls(p,e,sdf){if(!sdf||p.z-pieceHalf(p)>=0.5)return false;const S2=pieceSamples(p,_ps);let mx=0,my=0;
  for(let k=0;k<S2.length;k+=4){const d=sdfAt(sdf,S2[k],S2[k+1]),rr=S2[k+3];if(d<rr){const [gx,gy]=sdfGrad(sdf,S2[k],S2[k+1]),n=Math.hypot(gx,gy)||1,pen=rr-d;
    // the nearest solid cell: a structure whose top is at or below this sample's bottom is under the piece (it rests on it, e.g. the L1 trough), not beside it.
    // A CORAL rides over one up to its own centre (SP1): lying in the trough it is 2-5 cm below the front lip's top, and inside the REEF the
    // field's distance points out over that lip, so the lip pushed every coral near it (and on the 2 cm map, some in the bottom) out onto the carpet
    const st=d+0.5*FMAP.RES,wx=S2[k]-gx/n*st,wy=S2[k+1]-gy/n*st;if(fieldTop(wx,wy)<=S2[k+2]-rr+(p.t==='coral'?rr:0.02))continue;
    if(pen*pen>mx*mx+my*my){mx=pen*gx/n;my=pen*gy/n;}}}
  if(!mx&&!my)return false;p.x+=mx;p.y+=my;const n=Math.hypot(mx,my),nx=mx/n,ny=my/n,vn=p.vx*nx+p.vy*ny;if(vn<0){p.vx-=(1+e)*vn*nx;p.vy-=(1+e)*vn*ny;}return true;}
/* pieces jammed between a robot and a wall hold the robot off (G4): spheres x,y,r and how far each may squeeze. Filled each
   piece step, collided in every robot contact pass (collideBot, every 4th 4000 Hz tick: REEF_PIN_DT). 2026-11-27 (G9): the
   push on the robot goes through its centre (no spin kick: a hard impulse at the contact point with restitution 0.1 stopped
   a 4.3 m/s robot in 2.5 ms and spun it at 7.5 rad/s) and never pushes it back out (no bounce). The rigid PVC CORAL stops it
   firmly at CORAL_SQ (1 cm); the inflated ALGAE gives: a spring and damper (ALGAE_PIN_K, ALGAE_PIN_C) over up to
   ALGAE_PIN_SQ (8 cm), and it squeezes out sideways along the wall (in the piece step), so the robot slows, not stops dead. */
const REEF_PINNED=[],CORAL_SQ=0.01,ALGAE_PIN_SQ=0.08,ALGAE_PIN_K=40000,ALGAE_PIN_C=3000,REEF_PIN_DT=0.001,ALGAE_OUT_V=3.0,ALGAE_OUT_K=40;
// one pinned sphere against robot b (r: circleVsBot's hit, n from the piece toward the robot); soft: apply the ALGAE's spring for dt
function reefPinPush(b,r,sq,soft){const nx=r.nx,ny=r.ny;let vn=b.vx*nx+b.vy*ny;
  if(soft&&vn<0){let dv=(ALGAE_PIN_K*r.pen-ALGAE_PIN_C*vn)*REEF_PIN_DT/b.m;if(dv>-vn)dv=-vn;b.vx+=dv*nx;b.vy+=dv*ny;vn+=dv;}
  if(r.pen>sq){const d=r.pen-sq;b.x+=nx*d;b.y+=ny*d;if(vn<0){b.vx-=vn*nx;b.vy-=vn*ny;}}}
function collideReefPinned(b){const Q=REEF_PINNED;for(let k=0;k<Q.length;k+=4){const r=circleVsBot(b,Q[k],Q[k+1],Q[k+2]);if(r)reefPinPush(b,r,Q[k+3],Q[k+3]>CORAL_SQ);}}
/* the robot's body is a box up to its body height (`top`): a piece coming down onto it (its lowest point was at or above the
   top at the start of this step, and a sample overlaps the chassis footprint now) lands on the top instead of falling into
   the frame and then being shoved out of a side (2026-11-27: coral from a CORAL STATION chute, or knocked into the air,
   ran down through the robot). It bounces like on the carpet and its velocity relaxes toward the robot's surface velocity
   there (friction: CORAL_SLIDE, the ALGAE rolls), so it rides along and slides or rolls off the edge. It stays 'air': with
   nothing under it, it falls again; one pushed down up to REEF_TOP_TOL into the top by a piece landing on it stays on it.
   True if it landed (no side contact with this robot this step). G12: it is held up only with its centre (the centroid of
   its samples) over the frame footprint, else it tips or slides off the edge (the side contact pushes it out); the 3 cm
   tolerance applies only to a piece that rested on a robot top the step before (p.otT: the piece clock then) and is not
   rising, so an ALGAE thrown sideways at bumper-top height bounces off the side instead of being lifted onto the top. */
const REEF_TOP_TOL=0.03;   // a piece resting on the top that another one landing on it pushed down (piece pass) is still on it
function reefOnBotTop(b,p,S2,top,dt){const half=pieceHalf(p),zb=p.z-half;if(zb>=top)return false;
  const rest=p.otT!=null&&p.otT>=REEFP.t-1.5*dt&&p.vz<=0;if(zb-p.vz*dt<(rest?top-REEF_TOP_TOL:top))return false;   // its bottom at the start of the step
  const dx=p.x-b.x,dy=p.y-b.y,c=Math.cos(b.th),s=Math.sin(b.th),lx=dx*c+dy*s,ly=-dx*s+dy*c;if(lx>b.hx||lx<-b.hx||ly>b.hy||ly<-b.hy)return false;
  p.z=top+half;p.otT=REEFP.t;if(p.vz<0)p.vz=p.vz<-PIECE_BOUNCE_MIN?-p.vz*(p.t==='algae'?ALGAE_E:CORAL_E):0;
  const bvx=b.vx-b.w*(p.y-b.y),bvy=b.vy+b.w*(p.x-b.x),rx=p.vx-bvx,ry=p.vy-bvy,rv=Math.sqrt(rx*rx+ry*ry),dv=(p.t==='algae'?ALGAE_ROLL:CORAL_SLIDE)*dt;
  if(rv<=dv){p.vx=bvx;p.vy=bvy;}else{const k=dv/rv;p.vx-=rx*k;p.vy-=ry*k;}
  return true;}
// support height under (x,y) for something whose bottom is at zb: the carpet, or a structure top just below it
function pieceGround(x,y,zb){let t=fieldTop(x,y);if(t>zb+0.06){const u=reefBaseUnder(x,y);if(u>0)t=u;}return t>0.02&&t<=zb+0.06&&fieldLow(x,y)<t+0.01?t:0;}
/* SP4: the REEF base under the branches. The field map keeps one top per 2 cm cell, so where a branch overhangs the trough
   or the coral catchers the cell reads the pipe (1.4-1.8 m, lowest 0.016 m) and the base under it is lost: a coral lying
   across the trough under a branch fell through to the carpet. Inside the REEF hexagon such a cell gets the base surface
   from the field CAD by depth inside the front top edge (blue face 0, GE-2530x): the front lip (0.457 m, first 16 mm), the
   tray (0.413 m at 29 mm sloping up to 0.466 m at 227 mm), the step at the back wall (0.48 m), the base top (0.518 m) and
   the coral catchers rising from 0.518 m at 0.34 m deep (0.6 m per m, as the field map has them) to 0.80 m. Not inside a
   vertical scoring pipe (within 35 mm of an L4 tip's line). 0: not over a REEF base. */
function reefBaseUnder(x,y){const V=REEF&&REEF.vol;if(!V||!V.reefHex)return 0;
  for(const al in V.reefHex){const H=V.reefHex[al],dx=x-H.cx,dy=y-H.cy;if(dx*dx+dy*dy>1)continue;const n=H.n;let a=-9;
    for(let k=0;k<12;k+=2){const s=dx*n[k]+dy*n[k+1];if(s>a)a=s;}
    if(a>H.A)return 0;
    for(const b of V.br)if(b.al===al&&b.lvl===4){const ex=x-b.tip[0],ey=y-b.tip[1];if(ex*ex+ey*ey<0.035*0.035)return 0;}
    const dep=H.A-a;
    return dep<0.016?0.457:dep<0.029?0.413:dep<0.227?0.413+(dep-0.029)*0.268:dep<0.254?0.48:dep<0.34?0.518:Math.min(0.80,0.518+0.6*(dep-0.34));}
  return 0;}
// is the field solid at (x,y) between heights z0..z1
function fieldSolid(x,y,z0,z1){const lo=fieldLow(x,y);if(lo>=8.9||lo>z1)return false;const t=fieldTop(x,y);return t<=0||t>z0;}

// linear drag factors for one step, worked out once per step size (not an exp per piece per step)
const REEF_DK={dt:0,c:1,a:1};
function reefStep(dt){
  reefSSPhysAll(dt);   // robots' superstructures first: they run with no pieces on the field too
  const P=REEFP.pieces;if(!P.length&&!REEFP.stations.length)return;
  if(!FMAP.ready)return;   // pieces and station timers wait for the collision map (it loads after the pieces spawn)
  REEFP.t+=dt;
  const bots=reefBots(),sdf=FMAP.ready?FMAP.sdfD:null;REEF_PINNED.length=0;
  if(REEF_DK.dt!==dt){REEF_DK.dt=dt;REEF_DK.c=Math.exp(-CORAL_DRAG*dt);REEF_DK.a=Math.exp(-ALGAE_DRAG*dt);}
  for(let i=0;i<P.length;i++){const p=P[i];
    if(p.st==='reef'||p.st==='held'||p.st==='scored'||p.st==='scoredHidden')continue;
    if(p.st==='perch'){if(p.on.st!=='stand'){p.st='air';p.vx=p.on.vx+(reefRand()-0.5)*0.4;p.vy=p.on.vy+(reefRand()-0.5)*0.4;}else continue;}
    const isA=p.t==='algae',r=isA?ALGAE_R:CORAL_R,e=isA?ALGAE_E:CORAL_E;
    if(p.st==='stand')continue;    // upright CORAL stays until something hits it (robot contact below)
    // integrate
    if(p.st==='air'){p.vz-=PIECE_G*dt;}
    const dk=isA?REEF_DK.a:REEF_DK.c;p.vx*=dk;p.vy*=dk;p.vz*=dk;
    const ox=p.x,oy=p.y;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    // scored in flight (branch, NET, PROCESSOR): before the ground and walls, which would bounce it back out; a flying
    // ALGAE first meets the BARGE's frame (scoring.js)
    if(p.st==='air'&&isA)reefBargeFrame(p);
    if(p.st==='air'&&reefScoreFree(p,i))continue;
    if(p.st==='air'&&!isA&&reefCoralBranch(p,i,dt))continue;   // on a branch pipe (scoring.js, SP2): the pipe holds it, not the field map
    const mouth=isA&&reefProcMouth(p);   // an ALGAE going into a PROCESSOR passes the guardrail line
    // ground / structure tops
    const half=pieceHalf(p);let g=pieceGround(p.x,p.y,p.z-half);
    // a lying CORAL bridges a gap under its middle when both ends are supported (SP1: the trough tray's 4 mm centre seam reads 0.29 m in
    // some 2 cm cells; a coral centred on it fell through the REEF base and was pushed out onto the carpet)
    if(!isA&&p.az<0.5&&p.az>-0.5){const e=CORAL_LEN/2-CORAL_R,ga=pieceGround(p.x+p.ax*e,p.y+p.ay*e,p.z-half),gb=pieceGround(p.x-p.ax*e,p.y-p.ay*e,p.z-half),gm=ga<gb?ga:gb;if(gm>g)g=gm;}
    if(p.z-half<=g){p.z=g+half;
      if(p.vz<-PIECE_BOUNCE_MIN){p.vz=-p.vz*e;p.st='air';}
      else{p.vz=0;if(p.st==='air'){p.st='floor';if(!isA&&Math.abs(p.az)>0.05){let hx=p.ax,hy=p.ay,n=Math.hypot(hx,hy);if(n<1e-3){hx=-p.vy;hy=p.vx;n=Math.hypot(hx,hy);}if(n<1e-3){hx=1;hy=0;n=1;}p.ax=hx/n;p.ay=hy/n;p.az=0;p.z=g+CORAL_R;}}}}
    else if(p.st==='floor'&&p.z-half>g+0.02)p.st='air';
    // carpet: ALGAE rolls, CORAL rolls across its axis and slides along it
    if(p.st==='floor'){
      if(isA){const v=Math.hypot(p.vx,p.vy);if(v>1e-4){const k=Math.max(0,v-ALGAE_ROLL*dt)/v;p.vx*=k;p.vy*=k;p.roll+=v*dt/ALGAE_R;p.rax=-p.vy/v;p.ray=p.vx/v;}else{p.vx=p.vy=0;}}
      else{const va=p.vx*p.ax+p.vy*p.ay,pxv=p.vx-va*p.ax,pyv=p.vy-va*p.ay,vp=Math.hypot(pxv,pyv);
        const na=Math.sign(va)*Math.max(0,Math.abs(va)-CORAL_SLIDE*dt),kp=vp>1e-4?Math.max(0,vp-CORAL_ROLL*dt)/vp:0;
        p.vx=na*p.ax+pxv*kp;p.vy=na*p.ay+pyv*kp;p.roll+=(pxv*p.ay-pyv*p.ax)*kp*dt/CORAL_R;}}
    // walls and structures
    if(mouth)continue;
    if(sdf&&p.z-half<0.5)pieceWalls(p,e,sdf);
    else if(p.st==='air'&&fieldSolid(p.x,p.y,p.z-half,p.z+half)){p.x=ox;p.y=oy;p.vx*=-e;p.vy*=-e;}
    // keep it on the field
    const lim=0.02+r;if(p.x<lim){p.x=lim;p.vx=Math.abs(p.vx)*e;}if(p.x>L-lim){p.x=L-lim;p.vx=-Math.abs(p.vx)*e;}if(p.y<lim){p.y=lim;p.vy=Math.abs(p.vy)*e;}if(p.y>W-lim){p.y=W-lim;p.vy=-Math.abs(p.vy)*e;}
  }
  // robots push pieces (bumpers and frame, up to the robot's body height)
  for(const b of bots){if(!b||b.x<-20)continue;const top=reefBotTop(b),R2=(Math.hypot(b.hx,b.hy)+0.25)**2;
    for(const p of P){if(p.st==='reef'||p.st==='held'||(p.st==='air'&&p.bt>=0)||p.st==='scored'||p.st==='scoredHidden')continue;const dx=p.x-b.x,dy=p.y-b.y;if(dx*dx+dy*dy>R2)continue;
      const S2=pieceSamples(p,_ps);
      if(p.st==='air'&&reefOnBotTop(b,p,S2,top,dt))continue;   // coming down onto the robot: it lands on its top, not in its frame
      let hit=null;
      // a sample whose centre is above the body top meets the bumper with its slice at that height (a perched ALGAE's lower half)
      for(let k=0;k<S2.length;k+=4){const zc=S2[k+2],r0=S2[k+3];if(zc-r0>=top)continue;const r=zc>top?Math.sqrt(r0*r0-(zc-top)*(zc-top)):r0;const h=circleVsBot(b,S2[k],S2[k+1],r);if(h&&(!hit||h.pen>hit.pen))hit=h;}
      let soft=false;if(REEF_IBOTS.length){const ih=reefIntakeHit(b,p,S2);if(ih&&(!hit||ih.pen>hit.pen)){hit=ih;soft=true;}}   // 9128's deployed intake (superstructure.js): no bounce off its soft wheels
      if(!hit)continue;
      // the bumper meets the ALGAE on a CORAL MARK before the CORAL under it (3.5 times as wide): knocked off. 9128's deployed
      // intake (soft) does not knock it off: its star wheels hold it on the mark until the gripper takes it (mark algae
      // forward, the arm reaching over the intake) or the bumper comes up to it (G10)
      if(p.st==='perch'){if(soft)continue;p.st='air';}
      const nx=-hit.nx,ny=-hit.ny;p.x+=nx*hit.pen;p.y+=ny*hit.pen;
      const bvx=b.vx-b.w*(hit.py-b.y),bvy=b.vy+b.w*(hit.px-b.x),rel=(p.vx-bvx)*nx+(p.vy-bvy)*ny;
      if(rel<0){const k=-(soft?1:1+0.3)*rel;p.vx+=k*nx;p.vy+=k*ny;}
      if(p.st==='stand'){p.st='air';const v=Math.hypot(p.vx,p.vy)||1;p.ax=p.vx/v;p.ay=p.vy/v;p.az=0.2;const n=Math.hypot(p.ax,p.ay,p.az);p.ax/=n;p.ay/=n;p.az/=n;
        const o=Math.abs(p.ax*nx+p.ay*ny)*(CORAL_LEN/2-CORAL_R);p.x+=nx*o;p.y+=ny*o;}
      // pushed into a wall: it goes back to the wall, and the robot is held off it instead (squeezing CORAL_SQ / ALGAE_PIN_SQ, G4 / G9)
      const wx=p.x,wy=p.y;
      if(pieceWalls(p,0,sdf)){const S3=pieceSamples(p,_qs),alg=p.t==='algae',sq=alg?ALGAE_PIN_SQ:CORAL_SQ;let comp=0;
        for(let k=0;k<S3.length;k+=4){if(S3[k+2]-S3[k+3]>top)continue;REEF_PINNED.push(S3[k],S3[k+1],S3[k+3],sq);const h=circleVsBot(b,S3[k],S3[k+1],S3[k+3]);if(h){if(h.pen>comp)comp=h.pen;if(h.pen>sq)reefPinPush(b,h,sq,false);}}
        // a squeezed ALGAE pops out sideways along the wall, away from the bumper's middle (head-on: the way the robot slides, else +)
        const gx=p.x-wx,gy=p.y-wy,g=Math.sqrt(gx*gx+gy*gy);
        if(alg&&comp>0&&g>1e-9){const tx=-gy/g,ty=gx/g;let sd=(p.x-b.x)*tx+(p.y-b.y)*ty;if(sd*sd<1e-6)sd=b.vx*tx+b.vy*ty;const sg=sd<0?-1:1,vt=p.vx*tx+p.vy*ty,want=sg*Math.min(ALGAE_OUT_V,ALGAE_OUT_K*comp);
          if(want*sg>vt*sg){p.vx+=(want-vt)*tx;p.vy+=(want-vt)*ty;}}}}}   // it tips over away from the bumper: the base stays at the contact, the tube's middle moves out
  // pieces against each other (spheres, weighted by mass: a coral moves an algae less than another coral). Scored pieces are static: they collide but never move.
  for(let i=0;i<P.length;i++){const a=P[i];if(a.st==='reef'||a.st==='held'||a.st==='scoredHidden'||a.st==='perch')continue;const A=pieceSamples(a,_ps),sa=a.st==='scored';
    for(let j=i+1;j<P.length;j++){const b=P[j];if(b.st==='reef'||b.st==='held'||b.st==='scoredHidden'||b.st==='perch')continue;const sb=b.st==='scored';if(sa&&sb)continue;
      const dx0=b.x-a.x,dy0=b.y-a.y;if(dx0*dx0+dy0*dy0>0.7*0.7)continue;const B=pieceSamples(b,_qs);
      for(let k=0;k<A.length;k+=4)for(let m=0;m<B.length;m+=4){const dx=B[m]-A[k],dy=B[m+1]-A[k+1],dz=B[m+2]-A[k+2],rr=A[k+3]+B[m+3],d2=dx*dx+dy*dy+dz*dz;if(d2>=rr*rr||d2<1e-10)continue;
        const d=Math.sqrt(d2),nx=dx/d,ny=dy/d,nz=dz/d;
        if(sa||sb){const pen=rr-d,o=sa?b:a,sg=sa?1:-1;o.x+=sg*nx*pen;o.y+=sg*ny*pen;if(o.st==='air')o.z+=sg*nz*pen;   // the free one moves out, bouncing off
          const vn=(o.vx*nx+o.vy*ny+o.vz*nz)*sg;if(vn<0){const e=o.t==='algae'?ALGAE_E:CORAL_E,k=-(1+e)*vn*sg;o.vx+=k*nx;o.vy+=k*ny;if(o.st==='air')o.vz+=k*nz;}continue;}
        const ma=a.t==='algae'?ALGAE_M:CORAL_M,mb=b.t==='algae'?ALGAE_M:CORAL_M,wa=mb/(ma+mb),wb=ma/(ma+mb),pen=rr-d;   // the lighter piece gives way more
        if(a.st!=='stand'){a.x-=nx*pen*wa;a.y-=ny*pen*wa;if(a.st==='air')a.z-=nz*pen*wa;}if(b.st!=='stand'){b.x+=nx*pen*wb;b.y+=ny*pen*wb;if(b.st==='air')b.z+=nz*pen*wb;}
        const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny+(b.vz-a.vz)*nz;if(rel<0){const e=0.5*(a.t==='algae'&&b.t==='algae'?ALGAE_E:CORAL_E),k=-(1+e)*rel,ka=k*wa,kb=k*wb;a.vx-=ka*nx;a.vy-=ka*ny;b.vx+=kb*nx;b.vy+=kb*ny;if(a.st==='air')a.vz-=ka*nz;if(b.st==='air')b.vz+=kb*nz;}
        if(a.st==='stand'&&Math.hypot(b.vx,b.vy)>0.8){a.st='air';a.ax=nx;a.ay=ny;a.az=0.3;}if(b.st==='stand'&&Math.hypot(a.vx,a.vy)>0.8){b.st='air';b.ax=-nx;b.ay=-ny;b.az=0.3;}}}}
  // CORAL STATIONS: the human player drops a CORAL down the chute every 3 s while fewer than 3 wait near its exit
  if(piecesOn)for(const s of REEFP.stations){s.tm+=dt;if(s.tm<STATION_DT||REEFP.pool[s.al]<=0)continue;
    if(reefStationCount(s)>=STATION_MAX)continue;s.tm=0;REEFP.pool[s.al]--;
    const v=STATION_V*(0.85+0.3*reefRand()),hx=s.ch[0],hy=s.ch[1],hn=Math.hypot(hx,hy)||1;
    P.push({t:'coral',st:'air',x:s.x+s.ch[0]*0.12,y:s.y+s.ch[1]*0.12,z:s.z,vx:s.ch[0]*v,vy:s.ch[1]*v,vz:s.ch[2]*v,ax:-hy/hn,ay:hx/hn,az:0,roll:0});
    reefPiecesDirty();}
  // trough coral at rest (50 Hz)
  if(tick%80===0)reefScoreSlow();
}

/* ---------------- drawing ---------------- */
let REEF_MESH=null;
function reefPiecesDirty(){if(REEF_MESH)REEF_MESH.dirty=true;}
// CORAL is drawn as the real part, an open PVC pipe (FIRST 2025 REEFSCAPE terminology sheet: 11 7/8 in of 4 in Schedule 40
// cellular (foam) core PVC, 4 1/2 in OD, 4 in ID): outer wall, bore and the two flat rings at the ends, so it is see-through
// end-on. Bore 4.026 in: the Schedule 40 wall of 4 in pipe is 0.237 in (ASTM D1785 / F891; FIRST rounds the ID to 4 in).
// Drawing only: collisions keep the CORAL_R capsule.
const CORAL_RI=0.051130;
// n sides; axis along +Y, centred (as CylinderGeometry). The bore's normals face the axis and its vertex colour darkens
// towards the middle (light reaches the inside only from the open ends); outer wall and ends are full white. 10n triangles.
function reefCoralGeo(n){const ro=CORAL_R,ri=CORAL_RI,h=CORAL_LEN/2,pos=[],nor=[],col=[],idx=[];
  const ring=(r,y,nr,ny,c)=>{const s=pos.length/3;for(let i=0;i<=n;i++){const a=i/n*2*Math.PI,sa=Math.sin(a),ca=Math.cos(a);pos.push(r*sa,y,r*ca);nor.push(nr*sa,ny,nr*ca);col.push(c,c,c);}return s;};
  // a band between rings a and b (n+1 vertices each): faces outward from the axis / up when a is above (or outside) b, flip reverses
  const band=(a,b,flip)=>{for(let i=0;i<n;i++){const a0=a+i,a1=a0+1,b0=b+i,b1=b0+1;if(flip)idx.push(a0,a1,b0,b0,a1,b1);else idx.push(a0,b0,a1,b0,b1,a1);}};
  band(ring(ro,h,1,0,1),ring(ro,-h,1,0,1),false);                                       // outer wall
  const rim=0.62,mid=0.36,it=ring(ri,h,-1,0,rim),im=ring(ri,0,-1,0,mid),ib=ring(ri,-h,-1,0,rim);band(it,im,true);band(im,ib,true);   // bore
  band(ring(ro,h,0,1,1),ring(ri,h,0,1,1),true);band(ring(ro,-h,0,-1,1),ring(ri,-h,0,-1,1),false);   // end rings (+Y, -Y)
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeBoundingBox();g.computeBoundingSphere();g.userData.coral={ro,ri,len:CORAL_LEN,sides:n};return g;}
function reefBuildMeshes(){if(REEF_MESH)return;
  const cm=new THREE.MeshStandardMaterial({color:0xf2f2ee,roughness:0.42,metalness:0,vertexColors:true}),am=new THREE.MeshStandardMaterial({color:0x3fae8c,roughness:0.85,metalness:0});
  const coral=new THREE.InstancedMesh(reefCoralGeo(20),cm,160),algae=new THREE.InstancedMesh(new THREE.SphereGeometry(ALGAE_R,24,16),am,40);
  for(const m of [coral,algae]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);}
  REEF_MESH={coral,algae,dirty:true,M:new THREE.Matrix4(),Q:new THREE.Quaternion(),Q2:new THREE.Quaternion(),V:new THREE.Vector3(),A:new THREE.Vector3(),Y:new THREE.Vector3(0,1,0),one:new THREE.Vector3(1,1,1)};}
function reefDraw(){if(!REEF_MESH)reefBuildMeshes();const R=REEF_MESH,P=REEFP.pieces;let nc=0,na=0;
  // draw only when something moved since the last frame (resting pieces cost nothing)
  let h=P.length;for(const p of P)h+=p.x*31.7+p.y*17.3+p.z*13.1+(p.roll||0)+(p.az||0)*7.9+(p.ax||0)*3.7+(p.st==='scoredHidden'?5:0);if(h===R.h&&!R.dirty)return;R.h=h;
  for(const p of P){if(p.st==='scoredHidden')continue;   // inside a PROCESSOR: off the field (held and scored pieces are drawn where they are)
    if(p.t==='coral'){if(nc>=R.coral.instanceMatrix.count)continue;R.V.set(p.x-L/2,p.z,-(p.y-W/2));R.A.set(p.ax,p.az,-p.ay).normalize();R.Q.setFromUnitVectors(R.Y,R.A);R.Q2.setFromAxisAngle(R.Y,p.roll||0);R.Q.multiply(R.Q2);R.M.compose(R.V,R.Q,R.one);R.coral.setMatrixAt(nc++,R.M);}
    else{if(na>=R.algae.instanceMatrix.count)continue;R.V.set(p.x-L/2,p.z,-(p.y-W/2));R.A.set(p.rax||1,0,-(p.ray||0)).normalize();R.Q.setFromAxisAngle(R.A,p.roll||0);R.M.compose(R.V,R.Q,R.one);R.algae.setMatrixAt(na++,R.M);}}
  R.coral.count=nc;R.algae.count=na;R.coral.instanceMatrix.needsUpdate=true;R.algae.instanceMatrix.needsUpdate=true;R.dirty=false;}
