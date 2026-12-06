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
const REEFP={pieces:[],stations:[],pool:{blue:0,red:0},seed:12345,t:0,cages:[]};   // cages: cage.js
// deterministic pseudo-random (rollback-friendly later): [0,1)
function reefRand(){REEFP.seed=(REEFP.seed*1103515245+12345)>>>0;return ((REEFP.seed>>>8)&0xffff)/65536;}

/* ---------------- layout ---------------- */
function reefSpawnPieces(){
  const D=REEF.D,P=REEFP.pieces;P.length=0;REEFP.seed=12345;REEFP.t=0;reefCageReset();   // the cages hang still again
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
// written by index (Performance, 2026-11-29, P12): emptying the scratch array and pushing gave it a new backing store on every call
function pieceSamples(p,out){
  if(p.t==='algae'){out[0]=p.x;out[1]=p.y;out[2]=p.z;out[3]=ALGAE_R;out.length=4;return out;}
  const h=CORAL_LEN/2-CORAL_R;out[0]=p.x;out[1]=p.y;out[2]=p.z;out[3]=CORAL_R;
  out[4]=p.x+p.ax*h;out[5]=p.y+p.ay*h;out[6]=p.z+p.az*h;out[7]=CORAL_R;out[8]=p.x-p.ax*h;out[9]=p.y-p.ay*h;out[10]=p.z-p.az*h;out[11]=CORAL_R;out.length=12;return out;}
const _ps=[],_qs=[];
// G13: against a robot's frame a CORAL is five spheres (the three, plus one between each pair): with three, a bumper corner
// or a flat face meeting the tube at a slant reached 2.4 cm into it between them (the waist of two 0.094 m apart is 0.033 m
// thick, not 0.057), so a spinning robot's corner went 2 cm into a coral at every piece step; with five the gap is 0.5 cm
function pieceSamplesBot(p,out){if(p.t==='algae')return pieceSamples(p,out);pieceSamples(p,out);const h=(CORAL_LEN/2-CORAL_R)/2;
  out[12]=p.x+p.ax*h;out[13]=p.y+p.ay*h;out[14]=p.z+p.az*h;out[15]=CORAL_R;out[16]=p.x-p.ax*h;out[17]=p.y-p.ay*h;out[18]=p.z-p.az*h;out[19]=CORAL_R;return out;}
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
/* G13 (luq 2026-11-29, "the coral still phases through", "Through the robot"): pieces against the robot's own solids above
   and beyond the frame box. The chassis box (bumpers up to the body height) was the only robot solid pieces met, so a coral
   dropped or knocked onto 9128's arm, its elevator tower or 2910's raised arm and wrist went straight through them, and one
   lying in front of a robot whose arm or end effector reaches out past the bumper (low algae, processor, ground poses) was
   passed through by it. Now each robot's mechanism is solid to pieces: the link boxes mechcollide.js poses from the joints
   for the field (REEF_MC_LINKS, measured from the CAD, MC3) and the static parts above the body top that no joint moves
   (REEF_SOL_STATIC: 9128's elevator stage 0, two posts and the top crossbar, from its CAD model's static mesh above 0.40 m).
   9128's four-bar intake counts only while it is folded up (deployed, it is reefIntakeHit's soft box with the floating
   roller). A coral is its capsule (axis segment, radius CORAL_R), an algae its sphere, against each oriented box (the box's
   signed distance minimised along the coral's axis: convex, golden section). The piece is pushed out along the contact
   normal (3D: one landing on an arm rests on it and rides along with the link's own velocity, worked out from the joints'
   velocities and the robot's motion over the step), bouncing as on the carpet (PIECE_BOUNCE_MIN). Not against: a held piece;
   the end effector while it is intaking that kind of piece (its mouth takes it), 9128's four-bar intake while Intake is held
   (it swings down onto the coral it takes); and the parts a piece the robot just let go
   of still overlaps (p.gm: bit per box, p.gs: the robot's slot, set on the first pass after the release and cleared box by
   box as it leaves them), so a coral placed on a branch or dropped out of the gripper leaves it. State: p.gm / p.gs only
   (plain data in REEFP); per step Math.sqrt plus the robot's cos / sin (as mechcollide). */
const REEF_SOL_STATIC={'9128r':[[0.127,0.159,0.203,0.266,0.40,0.891],[-0.159,-0.127,0.203,0.266,0.40,0.891],[-0.171,0.167,0.146,0.331,0.891,1.057]]};   // robot frame [x0,x1, y0,y1, z0,z1]
const REEF_SOL_FAR2=1.3*1.3;   // no robot part reaches further than this from its centre, level (2910 0.87 m, 9128 0.67 m at their furthest setpoints)
const REEF_SB_W=30,REEF_SB=new Float64Array(24*REEF_SB_W),_rsF={},_rsF0={},_rsc={pen:0,nx:0,ny:0,nz:0,qx:0,qy:0,qz:0,k:-1,mask:0},REEF_SOL_COST={n:0,t:0};
// the driver context of robot b (superstructure state and profile, slot), or null (the defender, a drive base)
function reefBotSS(b){if(SPLIT){for(const c of SPLIT.c)if(c.player===b&&!c.ghost)return c.RS&&c.RS.ss&&c.RP&&c.RP.ss?{ss:c.RS.ss,pr:c.RP.ss,slot:c.i|0}:null;return null;}
  return b===player&&RS.ss&&RP.ss?{ss:RS.ss,pr:RP.ss,slot:0}:null;}
// robot b's solids this step into REEF_SB: per box its centre, axes u (link x), w (link z), v (robot left), half sizes, a
// bounding radius, the same centre and axes one step ago (for the link's velocity), an end-effector flag and its bit.
// Returns how many; REEF_SB.reach: the furthest box reach from the robot centre (level)
function reefSolids(b,ss,pr,dt){const Lk=reefMCLinks(pr.key),ST=REEF_SOL_STATIC[pr.key],B=REEF_SB,W=REEF_SB_W;if(!Lk&&!ST)return 0;
  const c=Math.cos(b.th),s=Math.sin(b.th),t0=b.th-b.w*dt,c0=Math.cos(t0),s0=Math.sin(t0),x0=b.x-b.vx*dt,y0=b.y-b.vy*dt,lift=ss.climb&&ss.climb.lift||0;let n=0,reach=0;
  const put=(X,Z,Y,fc,fs,X0,Z0,fc0,fs0,hu,hw,hv,ee,bit)=>{const o=n*W;   // ee: 1 end effector, 2 the four-bar intake
    B[o]=b.x+X*c-Y*s;B[o+1]=b.y+X*s+Y*c;B[o+2]=Z+lift;B[o+3]=fc*c;B[o+4]=fc*s;B[o+5]=fs;B[o+6]=-fs*c;B[o+7]=-fs*s;B[o+8]=fc;B[o+9]=-s;B[o+10]=c;B[o+11]=0;
    B[o+12]=hu;B[o+13]=hw;B[o+14]=hv;B[o+15]=Math.sqrt(hu*hu+hw*hw+hv*hv);
    B[o+16]=x0+X0*c0-Y*s0;B[o+17]=y0+X0*s0+Y*c0;B[o+18]=Z0+lift;B[o+19]=fc0*c0;B[o+20]=fc0*s0;B[o+21]=fs0;B[o+22]=-fs0*c0;B[o+23]=-fs0*s0;B[o+24]=fc0;B[o+25]=-s0;B[o+26]=c0;B[o+27]=0;
    B[o+28]=ee||0;B[o+29]=bit;const h=Math.sqrt(X*X+Y*Y)+B[o+15];if(h>reach)reach=h;n++;};
  if(Lk&&pr.kin){const j=ss.j,v=ss.v,F=reefMCFrames(pr,j.arm,j.wrist,j.e1+j.e2,j.fold,_rsF),F0=reefMCFrames(pr,j.arm-v.arm*dt,j.wrist-v.wrist*dt,j.e1+j.e2-(v.e1+v.e2)*dt,j.fold-v.fold*dt,_rsF0);
    for(let i=0;i<Lk.length;i++){const l=Lk[i];if(l.push&&j.fold<=1)continue;   // 9128's deployed intake: reefIntakeHit
      const f=F[l.f],g=F0[l.f],cx=l.cx,cz=l.cz;put(f[0]+cx*f[2]-cz*f[3],f[1]+cx*f[3]+cz*f[2],l.cy,f[2],f[3],g[0]+cx*g[2]-cz*g[3],g[1]+cx*g[3]+cz*g[2],g[2],g[3],(l.b[1]-l.b[0])/2,(l.b[3]-l.b[2])/2,(l.b[5]-l.b[4])/2,l.ee?1:l.push?2:0,i);}}
  if(ST)for(let k=0;k<ST.length;k++){const q=ST[k],X=(q[0]+q[1])/2,Y=(q[2]+q[3])/2,Z=(q[4]+q[5])/2;put(X,Z,Y,1,0,X,Z,1,0,(q[1]-q[0])/2,(q[5]-q[4])/2,(q[3]-q[2])/2,false,(Lk?Lk.length:0)+k);}
  B.reach=reach;return n;}
// signed distance from box o (REEF_SB offset) to the point at local coordinates (a,b,c) -- local: along u, w, v
function reefSolSd(o,a,b2,c2){const B=REEF_SB,qa=(a<0?-a:a)-B[o+12],qb=(b2<0?-b2:b2)-B[o+13],qc=(c2<0?-c2:c2)-B[o+14],ea=qa>0?qa:0,eb=qb>0?qb:0,ec=qc>0?qc:0,out=ea*ea+eb*eb+ec*ec;
  return out>0?Math.sqrt(out):qa>qb?(qa>qc?qa:qc):(qb>qc?qb:qc);}
/* the deepest contact of piece p with the n solids (bits in skip left out): _rsc (depth, normal out of the box, contact
   point on the box) and the mask of every box it overlaps; -1 if none */
function reefSolHit(p,n,skip){const B=REEF_SB,W=REEF_SB_W,isA=p.t==='algae',H=isA?0:CORAL_LEN/2-CORAL_R,r=isA?ALGAE_R:CORAL_R,R=H+r,out=_rsc;out.k=-1;out.pen=0;out.mask=0;
  const Ax=p.x-(isA?0:p.ax*H),Ay=p.y-(isA?0:p.ay*H),Az=p.z-(isA?0:p.az*H),Dx=isA?0:2*p.ax*H,Dy=isA?0:2*p.ay*H,Dz=isA?0:2*p.az*H;
  for(let k=0;k<n;k++){const o=k*W,ex=p.x-B[o],ey=p.y-B[o+1],ez=p.z-B[o+2],rr=B[o+15]+R;if(ex*ex+ey*ey+ez*ez>rr*rr)continue;
    const ux=B[o+3],uy=B[o+4],uz=B[o+5],wx=B[o+6],wy=B[o+7],wz=B[o+8],vx=B[o+9],vy=B[o+10],vz=B[o+11],
      ax=Ax-B[o],ay=Ay-B[o+1],az=Az-B[o+2],a0=ax*ux+ay*uy+az*uz,b0=ax*wx+ay*wy+az*wz,c0=ax*vx+ay*vy+az*vz,da=Dx*ux+Dy*uy+Dz*uz,db=Dx*wx+Dy*wy+Dz*wz,dc=Dx*vx+Dy*vy+Dz*vz;
    // the closest point of the axis segment to the box: the signed distance along it is convex (golden section, 1/1000 of the
    // coral); first its middle: every point of the axis is within H of it (the distance is 1-Lipschitz), so far enough off, no contact
    let t=0,d;if(isA)d=reefSolSd(o,a0,b0,c0);else{if(reefSolSd(o,a0+da*0.5,b0+db*0.5,c0+dc*0.5)>=R)continue;let lo=0,hi=1,t1=0.381966,t2=0.618034,f1=reefSolSd(o,a0+da*t1,b0+db*t1,c0+dc*t1),f2=reefSolSd(o,a0+da*t2,b0+db*t2,c0+dc*t2);
      for(let it=0;it<14;it++){if(f1<f2){hi=t2;t2=t1;f2=f1;t1=lo+0.381966*(hi-lo);f1=reefSolSd(o,a0+da*t1,b0+db*t1,c0+dc*t1);}else{lo=t1;t1=t2;f1=f2;t2=lo+0.618034*(hi-lo);f2=reefSolSd(o,a0+da*t2,b0+db*t2,c0+dc*t2);}}
      t=f1<f2?t1:t2;d=f1<f2?f1:f2;const e0=reefSolSd(o,a0,b0,c0),e1=reefSolSd(o,a0+da,b0+db,c0+dc);if(e0<d){d=e0;t=0;}if(e1<d){d=e1;t=1;}}
    const pen=r-d;if(pen<=0)continue;out.mask|=1<<B[o+29];if((skip>>B[o+29])&1)continue;if(pen<=out.pen)continue;
    // normal (box local) at the closest point: out of the nearest face inside, else from the box surface to the point
    const la=a0+da*t,lb=b0+db*t,lc=c0+dc*t,ha=B[o+12],hb=B[o+13],hc=B[o+14],ka=la>ha?ha:la<-ha?-ha:la,kb=lb>hb?hb:lb<-hb?-hb:lb,kc=lc>hc?hc:lc<-hc?-hc:lc;
    let na=la-ka,nb=lb-kb,nc=lc-kc,nn=na*na+nb*nb+nc*nc;
    if(nn>1e-14){nn=Math.sqrt(nn);na/=nn;nb/=nn;nc/=nn;}
    else{const qa=ha-(la<0?-la:la),qb=hb-(lb<0?-lb:lb),qc=hc-(lc<0?-lc:lc);na=nb=nc=0;if(qa<=qb&&qa<=qc)na=la<0?-1:1;else if(qb<=qc)nb=lb<0?-1:1;else nc=lc<0?-1:1;}
    out.k=k;out.pen=pen;out.nx=na*ux+nb*wx+nc*vx;out.ny=na*uy+nb*wy+nc*vy;out.nz=na*uz+nb*wz+nc*vz;
    out.qx=B[o]+ka*ux+kb*wx+kc*vx;out.qy=B[o+1]+ka*uy+kb*wy+kc*vy;out.qz=B[o+2]+ka*uz+kb*wz+kc*vz;}
  return out.k;}
// the nearest distance from piece p, moved by (ox,oy), to box o (REEF_SB offset), minus its radius: > 0 clear
function reefSolGap(p,o,ox,oy){const B=REEF_SB,isA=p.t==='algae',H=isA?0:CORAL_LEN/2-CORAL_R,r=isA?ALGAE_R:CORAL_R,
    ax=p.x+ox-(isA?0:p.ax*H)-B[o],ay=p.y+oy-(isA?0:p.ay*H)-B[o+1],az=p.z-(isA?0:p.az*H)-B[o+2],Dx=isA?0:2*p.ax*H,Dy=isA?0:2*p.ay*H,Dz=isA?0:2*p.az*H,
    a0=ax*B[o+3]+ay*B[o+4]+az*B[o+5],b0=ax*B[o+6]+ay*B[o+7]+az*B[o+8],c0=ax*B[o+9]+ay*B[o+10]+az*B[o+11],da=Dx*B[o+3]+Dy*B[o+4]+Dz*B[o+5],db=Dx*B[o+6]+Dy*B[o+7]+Dz*B[o+8],dc=Dx*B[o+9]+Dy*B[o+10]+Dz*B[o+11];
  if(isA)return reefSolSd(o,a0,b0,c0)-r;let lo=0,hi=1;for(let it=0;it<14;it++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3;if(reefSolSd(o,a0+da*m1,b0+db*m1,c0+dc*m1)<reefSolSd(o,a0+da*m2,b0+db*m2,c0+dc*m2))hi=m2;else lo=m1;}
  const t=(lo+hi)/2;let d=reefSolSd(o,a0+da*t,b0+db*t,c0+dc*t);const e0=reefSolSd(o,a0,b0,c0),e1=reefSolSd(o,a0+da,b0+db,c0+dc);if(e0<d)d=e0;if(e1<d)d=e1;return d-r;}
// how deep piece p, moved by (ox,oy), is in robot b's frame box below its body height (its contact spheres)
function reefFramePen(b,p,top,ox,oy){const S=pieceSamplesBot(p,_qs);let m=0;for(let k=0;k<S.length;k+=4){if(S[k+2]-S[k+3]>=top)continue;const h=circleVsBot(b,S[k]+ox,S[k+1]+oy,S[k+3]);if(h&&h.pen>m)m=h.pen;}return m;}
/* G14: a piece on the carpet (or one the push would drive into the robot's own frame) that a part presses on can only go
   sideways: the shortest level way out of that box that does not end in the frame, tried along the box's level axes and
   (a coral) across its own axis, both ways, up to 0.6 m (a tube under a part coming down rolls out from under it). Before,
   a part coming almost straight down gave no push at all and went through the coral (2910's end effector lowered onto a
   coral to its ground poses: 6-19 cm), and one pulled in toward the robot pressed the coral into the frame. null: no way out */
const _rsd=[0,0,0,0,0,0,0,0];
// the nearest gap over the n boxes not in mask sk
function reefSolGapAll(p,n,sk,ox,oy){let g=9;for(let k=0;k<n;k++){const o=k*REEF_SB_W;if((sk>>REEF_SB[o+29])&1)continue;const ex=p.x+ox-REEF_SB[o],ey=p.y+oy-REEF_SB[o+1],ez=p.z-REEF_SB[o+2],rr=REEF_SB[o+15]+CORAL_LEN/2+ALGAE_R;if(ex*ex+ey*ey+ez*ez>rr*rr)continue;const d=reefSolGap(p,o,ox,oy);if(d<g)g=d;}return g;}
function reefSolSide(b,p,o,top,n,sk){const B=REEF_SB;let best=null,bs=9;const L=_rsd;let m=0;
  const add=(x,y)=>{const h=Math.sqrt(x*x+y*y);if(h<0.3)return;L[m++]=x/h;L[m++]=y/h;};add(B[o+3],B[o+4]);add(B[o+9],B[o+10]);if(p.t!=='algae')add(-p.ay,p.ax);
  for(let q=0;q<m;q+=2)for(const sg of [1,-1]){const dx=L[q]*sg,dy=L[q+1]*sg;if(reefSolGapAll(p,n,sk,dx*0.6,dy*0.6)<0)continue;
    let lo=0,hi=0.6;for(let it=0;it<12;it++){const mid=(lo+hi)/2;if(reefSolGap(p,o,dx*mid,dy*mid)<0)lo=mid;else hi=mid;}
    while(hi<0.6&&reefSolGapAll(p,n,sk,dx*hi,dy*hi)<0)hi+=0.02;if(hi>0.6)continue;   // clear of this box, then of the others along the way
    if(hi<bs&&reefFramePen(b,p,top,dx*hi,dy*hi)<0.005){bs=hi;best=_rso;_rso.x=dx;_rso.y=dy;_rso.s=hi;}}
  return best;}
const _rso={x:0,y:0,s:0};
// pieces against robot b's solids (after its chassis contact): up to two contacts a step per piece; then the field walls
// and the other robots (a piece a part pins against a wall holds the robot off, as the frame does: G4 / G14)
// (intaking: the end effector at an intake pose for that piece, and 9128's four-bar intake while it swings down, take it)
function reefSolPush(b,bc,p,n,dt,top,sdf,bots){const ss=bc.ss,isA=p.t==='algae',eeOff=ss.ia&&(isA?REEF_ALGAE_IN[ss.pose]:REEF_CORAL_IN[ss.pose]);
  let skip=0;if(ss.ia)for(let k=0;k<n;k++){const f=REEF_SB[k*REEF_SB_W+28];if((f===1&&eeOff)||f===2)skip|=1<<REEF_SB[k*REEF_SB_W+29];}
  const gh=p.gm!=null&&(p.gm===-1?(p.rel==null||p.rel<0||p.rel===bc.slot):p.gs===bc.slot);
  let seen=-1,moved=false,sk=0;
  for(let it=0;it<3;it++){sk=skip|(gh&&p.gm>0?p.gm:0);const k=reefSolHit(p,n,sk);
    if(it===0&&gh){if(p.gm===-1){p.gm=_rsc.mask;p.gs=bc.slot;if(_rsc.k>=0&&((p.gm>>REEF_SB[_rsc.k*REEF_SB_W+29])&1))continue;}else p.gm&=_rsc.mask;   // just let go: what it overlaps now it may leave
      if(!p.gm){delete p.gm;delete p.gs;}}
    if(k<0||_rsc.k<0)break;const c=_rsc;if(c.k===seen&&c.pen<1e-6)break;seen=c.k;
    let nx=c.nx,ny=c.ny,nz=c.nz,pen=c.pen;const o0=c.k*REEF_SB_W,cqx=c.qx,cqy=c.qy,cqz=c.qz,ck=c.k;
    // on the carpet a push down cannot go anywhere, and a push into the robot's own frame neither: out sideways (G14)
    let side=nz<-0.3&&p.st!=='air';if(!side&&reefFramePen(b,p,top,nx*pen,ny*pen)>0.005)side=true;
    if(side){const r=reefSolSide(b,p,o0,top,n,sk);if(r){nx=r.x;ny=r.y;nz=0;pen=r.s;}else if(nz<-0.3&&p.st!=='air')break;}
    p.x+=nx*pen;p.y+=ny*pen;p.z+=nz*pen;moved=true;c.k=ck;c.qx=cqx;c.qy=cqy;c.qz=cqz;
    // the box's velocity at the contact point (where that point of the link was one step ago)
    const o=c.k*REEF_SB_W,B=REEF_SB,qx=c.qx-B[o],qy=c.qy-B[o+1],qz=c.qz-B[o+2],la=qx*B[o+3]+qy*B[o+4]+qz*B[o+5],lb=qx*B[o+6]+qy*B[o+7]+qz*B[o+8],lc=qx*B[o+9]+qy*B[o+10]+qz*B[o+11];
    const px=B[o+16]+la*B[o+19]+lb*B[o+22]+lc*B[o+25],py=B[o+17]+la*B[o+20]+lb*B[o+23]+lc*B[o+26],pz=B[o+18]+la*B[o+21]+lb*B[o+24]+lc*B[o+27];
    const bvx=(c.qx-px)/dt,bvy=(c.qy-py)/dt,bvz=(c.qz-pz)/dt,rx=p.vx-bvx,ry=p.vy-bvy,rz=p.vz-bvz,vn=rx*nx+ry*ny+rz*nz;
    if(vn<0){const e=-vn>PIECE_BOUNCE_MIN?(isA?ALGAE_E:CORAL_E):0;p.vx-=(1+e)*vn*nx;p.vy-=(1+e)*vn*ny;p.vz-=(1+e)*vn*nz;}
    if(nz>0.5){const tx=p.vx-bvx,ty=p.vy-bvy,tv=Math.sqrt(tx*tx+ty*ty),dv=(isA?ALGAE_ROLL:CORAL_SLIDE)*dt;if(tv<=dv){p.vx=bvx;p.vy=bvy;}else{const q=dv/tv;p.vx-=tx*q;p.vy-=ty*q;}}   // resting on it: rides along
    if(p.st==='perch'||(p.st==='floor'&&nz>0.2))p.st='air';
    else if(p.st==='stand'){p.st='air';const hv=Math.sqrt(nx*nx+ny*ny);if(hv<1e-6)continue;const hx=nx/hv,hy=ny/hv,m=Math.sqrt(1.04);p.ax=hx/m;p.ay=hy/m;p.az=0.2/m;   // knocked over away from the part (G5): its base stays, its middle moves out
      const q=(CORAL_LEN/2-CORAL_R)/m;p.x+=hx*q;p.y+=hy*q;}}
  if(!moved)return;
  // pushed into a wall or a structure below 0.5 m: it goes back to the wall (into-wall speed stopped) and the robot is held
  // off it at CORAL_SQ / ALGAE_PIN_SQ along the part's level contact normal, as for the frame (before: pushed in and out
  // every step, the part passing through it)
  if(sdf&&p.z-pieceHalf(p)<0.5&&pieceWalls(p,0,sdf)&&reefSolHit(p,n,sk)>=0){const c=_rsc,sq=p.t==='algae'?ALGAE_PIN_SQ:CORAL_SQ,h=Math.sqrt(c.nx*c.nx+c.ny*c.ny);
    if(c.pen>sq&&h>0.2){const ux=c.nx/h,uy=c.ny/h,d=c.pen-sq;b.x-=ux*d;b.y-=uy*d;const vn=b.vx*ux+b.vy*uy;if(vn>0){b.vx-=vn*ux;b.vy-=vn*uy;}}}
  reefJam(b,p,bots);}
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

/* robot b's chassis against piece p (the bumpers and frame up to its body height `top`; G4, G8-G12): landing on its top,
   pushed out of its box (or 9128's deployed intake), knocked over, pinned against a wall (the robot held off) */
function reefBotPush(b,p,top,dt,sdf,bots){
      const S2=pieceSamplesBot(p,_ps);
      if(p.st==='air'&&reefOnBotTop(b,p,S2,top,dt))return;   // coming down onto the robot: it lands on its top, not in its frame

      let hit=null;
      // a sample whose centre is above the body top meets the bumper with its slice at that height (a perched ALGAE's lower half)
      for(let k=0;k<S2.length;k+=4){const zc=S2[k+2],r0=S2[k+3];if(zc-r0>=top)continue;const r=zc>top?Math.sqrt(r0*r0-(zc-top)*(zc-top)):r0;const h=circleVsBot(b,S2[k],S2[k+1],r);if(h&&(!hit||h.pen>hit.pen))hit=h;}
      let soft=false;if(REEF_IBOTS.length){const ih=reefIntakeHit(b,p,S2);if(ih&&(!hit||ih.pen>hit.pen)){hit=ih;soft=true;}}   // 9128's deployed intake (superstructure.js): no bounce off its soft wheels
      if(!hit)return;
      // the bumper meets the ALGAE on a CORAL MARK before the CORAL under it (3.5 times as wide): knocked off. 9128's deployed
      // intake (soft) does not knock it off: its star wheels hold it on the mark until the gripper takes it (mark algae
      // forward, the arm reaching over the intake) or the bumper comes up to it (G10)
      if(p.st==='perch'){if(soft)return;p.st='air';}
      const nx=-hit.nx,ny=-hit.ny;p.x+=nx*hit.pen;p.y+=ny*hit.pen;
      const bvx=b.vx-b.w*(hit.py-b.y),bvy=b.vy+b.w*(hit.px-b.x),rel=(p.vx-bvx)*nx+(p.vy-bvy)*ny;
      if(rel<0){const k=-(soft?1:1+0.3)*rel;p.vx+=k*nx;p.vy+=k*ny;}
      if(p.st==='stand'){p.st='air';const v=Math.hypot(p.vx,p.vy)||1;p.ax=p.vx/v;p.ay=p.vy/v;p.az=0.2;const n=Math.hypot(p.ax,p.ay,p.az);p.ax/=n;p.ay/=n;p.az/=n;
        const o=Math.abs(p.ax*nx+p.ay*ny)*(CORAL_LEN/2-CORAL_R);p.x+=nx*o;p.y+=ny*o;}
      // pushed into a wall: it goes back to the wall, and the robot is held off it instead (squeezing CORAL_SQ / ALGAE_PIN_SQ, G4 / G9)
      const wx=p.x,wy=p.y;
      if(pieceWalls(p,0,sdf)){const S3=pieceSamplesBot(p,_qs),alg=p.t==='algae',sq=alg?ALGAE_PIN_SQ:CORAL_SQ;let comp=0;
        for(let k=0;k<S3.length;k+=4){if(S3[k+2]-S3[k+3]>top)continue;REEF_PINNED.push(S3[k],S3[k+1],S3[k+3],sq);const h=circleVsBot(b,S3[k],S3[k+1],S3[k+3]);if(h){if(h.pen>comp)comp=h.pen;if(h.pen>sq)reefPinPush(b,h,sq,false);}}
        // a squeezed ALGAE pops out sideways along the wall, away from the bumper's middle (head-on: the way the robot slides, else +)
        const gx=p.x-wx,gy=p.y-wy,g=Math.sqrt(gx*gx+gy*gy);
        if(alg&&comp>0&&g>1e-9){const tx=-gy/g,ty=gx/g;let sd=(p.x-b.x)*tx+(p.y-b.y)*ty;if(sd*sd<1e-6)sd=b.vx*tx+b.vy*ty;const sg=sd<0?-1:1,vt=p.vx*tx+p.vy*ty,want=sg*Math.min(ALGAE_OUT_V,ALGAE_OUT_K*comp);
          if(want*sg>vt*sg){p.vx+=(want-vt)*tx;p.vy+=(want-vt)*ty;}}}   // it tips over away from the bumper: the base stays at the contact, the tube's middle moves out
  reefJam(b,p,bots);}
/* G13: a piece pushed out of robot b into another robot's frame is jammed between the two (a defender shoving a coral into
   a robot drove it 11-22 cm into the other one's box: each robot's push ignored the other): it stays where b put it and
   holds the other robot off, as against a wall (G4 / G9: CORAL_SQ, ALGAE_PIN_SQ); its spheres go in REEF_PINNED, so both
   robots meet it in their 1000 Hz contact pass until the next piece step */
function reefJam(b,p,bots){if(bots.length<2)return;let S3=null;
  for(const o of bots){if(o===b||!o||o.x<-20)continue;const dx=p.x-o.x,dy=p.y-o.y,R=Math.sqrt(o.hx*o.hx+o.hy*o.hy)+0.25;if(dx*dx+dy*dy>R*R)continue;
    const top=reefBotTop(o),alg=p.t==='algae',sq=alg?ALGAE_PIN_SQ:CORAL_SQ;if(!S3)S3=pieceSamplesBot(p,_qs);let any=false;
    for(let k=0;k<S3.length;k+=4){if(S3[k+2]-S3[k+3]>=top)continue;const h=circleVsBot(o,S3[k],S3[k+1],S3[k+3]);if(!h)continue;any=true;if(h.pen>sq)reefPinPush(o,h,sq,false);}
    if(any)for(let k=0;k<S3.length;k+=4)if(S3[k+2]-S3[k+3]<top)REEF_PINNED.push(S3[k],S3[k+1],S3[k+3],sq);}}
// linear drag factors for one step, worked out once per step size (not an exp per piece per step)
const REEF_DK={dt:0,c:1,a:1};
function reefStep(dt){
  reefSSPhysAll(dt);   // robots' superstructures first: they run with no pieces on the field too
  reefCageStep(dt);    // then the cages swing (cage.js; with pieces off too)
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
    if(REEFP.cages.length)reefCagePiece(p,isA?ALGAE_M:CORAL_M,e);   // the swinging cages (cage.js, CG8)
    // keep it on the field
    const lim=0.02+r;if(p.x<lim){p.x=lim;p.vx=Math.abs(p.vx)*e;}if(p.x>L-lim){p.x=L-lim;p.vx=-Math.abs(p.vx)*e;}if(p.y<lim){p.y=lim;p.vy=Math.abs(p.vy)*e;}if(p.y>W-lim){p.y=W-lim;p.vy=-Math.abs(p.vy)*e;}
  }
  // robots push pieces (bumpers and frame, up to the robot's body height)
  const t0=window.__solCost?performance.now():0;
  for(const b of bots){if(!b||b.x<-20)continue;const top=reefBotTop(b),R2=(Math.hypot(b.hx,b.hy)+0.25)**2,bc=reefBotSS(b);let ns=-1,M2=bc?REEF_SOL_FAR2:0;   // the solids are posed on the first piece near enough
    for(const p of P){if(p.st==='reef'||p.st==='held'||(p.st==='air'&&p.bt>=0)||p.st==='scored'||p.st==='scoredHidden')continue;const dx=p.x-b.x,dy=p.y-b.y,d2=dx*dx+dy*dy;if(d2>R2&&d2>M2)continue;
      if(d2<=R2)reefBotPush(b,p,top,dt,sdf,bots);
      if(bc&&d2<=M2&&p.st!=='held'){if(ns<0){ns=reefSolids(b,bc.ss,bc.pr,dt);M2=ns?Math.min(REEF_SOL_FAR2,(REEF_SB.reach+0.2)*(REEF_SB.reach+0.2)):0;if(d2>M2)continue;}reefSolPush(b,bc,p,ns,dt,top,sdf,bots);}}}   // the mechanism and the static parts above the frame (G13)
  for(const p of P)if(p.gm===-1&&!(p.st==='air'&&p.bt>=0)){delete p.gm;delete p.gs;}   // let go away from its robot's parts (never near them this step): nothing to leave; kept while it is on a pipe (the robot pass skips it: G14)
  if(t0){REEF_SOL_COST.n++;REEF_SOL_COST.t+=performance.now()-t0;}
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
  if(REEFP.cages.length)reefCageSqueeze(P,bots);   // a row of pieces jammed between a robot and a cage holds the robot off (cage.js, CG8)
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
