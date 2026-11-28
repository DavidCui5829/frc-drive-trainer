/* =========================================================================
   REEFSCAPE scoring detection (M3). Volumes come from field.js (reefVolInit, REEF.vol). Free ALGAE are tested right
   after they move (reefScoreFree, 250 Hz, before the ground and walls); free CORAL meet the branch pipes there too
   (reefCoralBranch: physics, scored once at rest on a branch's stop, SP2); coral at rest on the REEF base at 50 Hz (L1,
   reefScoreSlow, SP1).
   A scored piece is locked where it scored (st 'scored', a static obstacle; a PROCESSOR algae 'scoredHidden', off the
   field), and points are counted from scratch from the pieces' states each tick (reefTally), so nothing double counts.
   Held pieces never score. Scoring stays open until the match is over (it includes the 3 s after AUTO and after TELEOP).
   ========================================================================= */
const reefAutoNow=()=>!!(match.on&&(match.phase==='auto'||match.phase==='delay'));
// squared distance between segments p0 + s*u and q0 + t*v (s, t in 0..1)
function reefSegD2(px,py,pz,ux,uy,uz,qx,qy,qz,vx,vy,vz){const rx=px-qx,ry=py-qy,rz=pz-qz,a=ux*ux+uy*uy+uz*uz,e=vx*vx+vy*vy+vz*vz,f=vx*rx+vy*ry+vz*rz,c=ux*rx+uy*ry+uz*rz,b=ux*vx+uy*vy+uz*vz,den=a*e-b*b;
  let s=den>1e-12?(b*f-c*e)/den:0;s=s<0?0:s>1?1:s;let t=(b*s+f)/e;if(t<0){t=0;s=-c/a;s=s<0?0:s>1?1:s;}else if(t>1){t=1;s=(b-c)/a;s=s<0?0:s>1?1:s;}
  const dx=rx+ux*s-vx*t,dy=ry+uy*s-vy*t,dz=rz+uz*s-vz*t;return dx*dx+dy*dy+dz*dz;}
// manual 6.5.1: a CORAL touching an ALGAE does not score. True while any ALGAE (not one inside a PROCESSOR) touches the coral
// seated on this branch: its centre within ALGAE_R + CORAL_R of the seated coral's axis (the whole 30.16 cm tube)
function reefBlocked(br){const P=REEFP.pieces,s=br.seat,d=br.dir,h=CORAL_LEN/2,ax=s[0]-d[0]*h,ay=s[1]-d[1]*h,az=s[2]-d[2]*h,ux=2*d[0]*h,uy=2*d[1]*h,uz=2*d[2]*h,R=ALGAE_R+CORAL_R,R2=R*R,pf=(R+h)*(R+h);
  for(const p of P){if(p.t!=='algae'||p.st==='scoredHidden')continue;const dx=p.x-s[0],dy=p.y-s[1],dz=p.z-s[2];if(dx*dx+dy*dy+dz*dz>pf)continue;
    let t=((p.x-ax)*ux+(p.y-ay)*uy+(p.z-az)*uz)/(ux*ux+uy*uy+uz*uz);t=t<0?0:t>1?1:t;const ex=ax+ux*t-p.x,ey=ay+uy*t-p.y,ez=az+uz*t-p.z;if(ex*ex+ey*ey+ez*ez<=R2)return true;}
  return false;}
// an ALGAE lined up with a PROCESSOR opening (centre within the opening, with 10 cm of foam give): it may pass the guardrail line
function reefProcAt(p){const V=REEF.vol;if(!V)return null;
  for(const al in V.proc){const q=V.proc[al],dx=p.x-q.x,dy=p.y-q.y,u=-dx*q.ny+dy*q.nx,dep=-(dx*q.nx+dy*q.ny),dz=p.z-q.zc;
    if(dep>-0.6&&dep<0.6&&Math.abs(u)<=q.w/2-ALGAE_R+0.10&&Math.abs(dz)<=q.h/2-ALGAE_R+0.10)return {al,q,dep};}
  return null;}
const reefProcMouth=p=>!!reefProcAt(p);
/* the BARGE frame for a flying ALGAE (AS4, before the scoring test): the NET's top edges (the CAD net box's x edges at its
   top) and the face under each down to the truss bottom, as a segment in x-z along the nets' length (REEF.vol.bargeF). A
   ball touching it bounces off (ALGAE_E): an under-shot ball hits the face and drops back out, one landing on the top edge
   bounces in or out, and only one that comes down inside the box scores. (The 2 cm collision maps have the net's pocket at
   1.8-2.0 m but not these edges.) True when it hit. */
function reefBargeFrame(p){const B=REEF.vol&&REEF.vol.bargeF,R=ALGAE_R;if(!B||p.y<B.y0||p.y>B.y1||p.z<B.zl-R||p.z>B.zt+R)return false;let hit=false;
  for(let k=0;k<2;k++){const dx=p.x-(k?B.x1:B.x0);if(dx>=R||dx<=-R)continue;const qz=p.z<B.zl?B.zl:p.z>B.zt?B.zt:p.z,dz=p.z-qz,d2=dx*dx+dz*dz;if(d2>=R*R||d2<1e-12)continue;
    const d=Math.sqrt(d2),nx=dx/d,nz=dz/d,pen=R-d;p.x+=nx*pen;p.z+=nz*pen;const vn=p.vx*nx+p.vz*nz;if(vn<0){p.vx-=(1+ALGAE_E)*vn*nx;p.vz-=(1+ALGAE_E)*vn*nz;}hit=true;}
  return hit;}
function reefScoreFree(p,i){if(match.on&&match.over)return false;const V=REEF.vol;if(!V)return false;
  if(p.t==='coral')return false;   // CORAL on a branch is physics (reefCoralBranch, SP2): it scores once it rests on the branch's stop
  // ALGAE: NET (inside the box, falling), PROCESSOR (5 cm past the opening, moving in)
  for(const al in V.net){const n=V.net[al];if(p.vz<=0&&p.x>=n.x0&&p.x<=n.x1&&p.y>=n.y0&&p.y<=n.y1&&p.z>=n.z0&&p.z<=n.z1){
    p.z=n.z0+ALGAE_R;p.vx=p.vy=p.vz=0;p.st='scored';p.sc={k:'net',al,auto:reefAutoNow()};reefPiecesDirty();return true;}}
  const m=reefProcAt(p);
  if(m&&m.dep>=0.05&&-(p.vx*m.q.nx+p.vy*m.q.ny)>0){p.vx=p.vy=p.vz=0;p.st='scoredHidden';p.sc={k:'proc',al:m.al,auto:reefAutoNow()};reefPiecesDirty();return true;}
  return false;}
/* 50 Hz: L1 (manual 6.5.1: a CORAL touching the TROUGH, or directly supported by a CORAL that touches it; no cap). SP1,
   luq 2026-11-27: "any coral placed anywhere on the trough, including the red or blue part, should count as an L1". The REEF
   base is the hexagon inside the six troughs' front top edges (REEF.vol.reefHex) between 0.35 and 0.86 m: the trough tray,
   the base top and the clear coral catchers over the alliance-coloured top (below is the carpet; the branches and the reef
   top are above). A CORAL at rest, not on a branch, scores L1 for that REEF when:
   (A) it touches the base: at rest on it (st 'floor', its centre inside), or held up by something else (st 'air', e.g. a
       loose ALGAE) with one of its three spheres inside and down on the base surface (within 15 mm; under a branch the
       base from reefBaseUnder, SP4), or
   (B) it rests on an L1 coral (st 'air'): a sphere of it on a sphere of that coral from above (the contact at least 30 deg
       up from level), its centre inside the hexagon or 10 cm past it, its bottom no higher than the base band (SP7: a coral
       held up by a branch or an algae that only touches an L1 coral from the side does not count). */
function reefInHex(H,x,y,m){const dx=x-H.cx,dy=y-H.cy,n=H.n;for(let k=0;k<12;k+=2)if(dx*n[k]+dy*n[k+1]>H.A+m)return false;return true;}
// the REEF base surface height at (x,y) (the field map, or the CAD base under an overhanging branch)
function reefBaseAt(x,y){const t=fieldTop(x,y);return t>0.86?reefBaseUnder(x,y):t;}
function reefScoreSlow(){if(match.on&&match.over)return;const V=REEF.vol;if(!V)return;const P=REEFP.pieces;
  for(const p of P){if(p.t!=='coral'||(p.st!=='floor'&&p.st!=='air')||p.z<0.3||(p.st==='air'&&p.bt>=0))continue;   // on a branch now (bt is rebuilt every step a coral is in the air)
    if(p.vx*p.vx+p.vy*p.vy>0.0025||Math.abs(p.vz)>(p.st==='air'?0.15:0.05))continue;   // at rest (a coral resting on another coral carries up to a step of gravity in vz)
    let al=null;const zb=p.z-pieceHalf(p);
    if(p.st==='floor'){for(const a in V.reefHex){const H=V.reefHex[a];if(zb>=H.z0&&zb<=H.z1&&reefInHex(H,p.x,p.y,0.01)){al=a;break;}}}
    else{const S=pieceSamples(p,_ps);
      for(const a in V.reefHex){const H=V.reefHex[a];if(!reefInHex(H,p.x,p.y,0.20))continue;
        for(let k=0;k<S.length;k+=4){if(!reefInHex(H,S[k],S[k+1],0.01))continue;const s=reefBaseAt(S[k],S[k+1]),b=S[k+2]-S[k+3];   // (A) a sphere down on the base
          if(s>=H.z0&&s<=H.z1&&b>=s-0.015&&b<=s+0.015){al=a;break;}}
        if(al)break;
        if(zb>H.z1||!reefInHex(H,p.x,p.y,0.10))continue;const r2=(2*CORAL_R+0.012)*(2*CORAL_R+0.012),up=0.5*CORAL_R;   // (B) resting on an L1 coral
        for(const q of P){if(q===p||q.st!=='scored'||!q.sc||q.sc.k!=='L1'||q.sc.al!==a||q.z>=p.z)continue;const dx=q.x-p.x,dy=q.y-p.y;if(dx*dx+dy*dy>0.5*0.5)continue;const Q=pieceSamples(q,_qs);
          for(let k=0;k<S.length&&!al;k+=4)for(let m=0;m<Q.length;m+=4){const ex=S[k]-Q[m],ey=S[k+1]-Q[m+1],ez=S[k+2]-Q[m+2];if(ez>=up&&ex*ex+ey*ey+ez*ez<=r2){al=a;break;}}
          if(al)break;}
        if(al)break;}}
    if(al){p.st='scored';p.vx=p.vy=p.vz=0;p.sc={k:'L1',al,auto:reefAutoNow()};reefPiecesDirty();}}}
// the score from the pieces as they are now: counts at the AUTO and TELEOP value, per level totals (CORAL RP), NET and PROCESSOR
function reefTally(){const z=()=>({L1:0,L2:0,L3:0,L4:0,net:0,proc:0}),T={blue:{a:z(),t:z(),n:{L1:0,L2:0,L3:0,L4:0},procN:0,netN:0},red:{a:z(),t:z(),n:{L1:0,L2:0,L3:0,L4:0},procN:0,netN:0}};
  const V=REEF&&REEF.vol;
  for(const p of REEFP.pieces){const sc=p.sc;if(!sc||(p.st!=='scored'&&p.st!=='scoredHidden'))continue;const A=T[sc.al],B=sc.auto?A.a:A.t;
    if(sc.k==='br'){if(sc.auto&&sc.ok!==undefined?!sc.ok:V&&reefBlocked(V.br[sc.bi]))continue;const k='L'+sc.lvl;B[k]++;A.n[k]++;}
    else if(sc.k==='L1'){B.L1++;A.n.L1++;}
    else if(sc.k==='net'){B.net++;A.netN++;}
    else if(sc.k==='proc'){B.proc++;A.procN++;}}
  return T;}
/* SP2 (luq 2026-11-27: "coral shouldn't automatically go from the end effector to the pole"): a released CORAL is a free body
   and the REEF branches are pipes it collides with; nothing is snapped or guided. CORAL is a tube (OD 2 CORAL_R 0.1143 m,
   bore radius CORAL_RI 0.0511 m), a branch a 1.66 in OD pipe (REEF_PIPE_R 0.0211 m), so the pipe fits in the bore with
   REEF_BR_C = 0.030 m of play. Each 250 Hz step, right after a free coral near a REEF moves (reefCoralBranch):
   - threaded: the stretch of the pipe's centre line inside the coral (between its end planes, from the tip down) lies
     within the bore (CORAL_RI: the round pipe cap and the tube's end lead a pipe that lands inside the opening in) and the
     coral is within 35 deg of the pipe. Then the bore wall rides on the pipe: the centre line must stay within REEF_BR_C of
     the coral's axis at both ends of that stretch (the offset is convex along it, so the whole stretch is then inside). The
     coral is moved to meet that, at most REEF_BR_STEP and REEF_BR_ROT of turn per step (the cap and the tube end ease it on:
     no jumps), its velocity into the wall is taken out, and it slides along the pipe under gravity with Coulomb friction
     (REEF_BR_MU 0.21, PVC on powder coat: 0.7 g along a 35 deg branch, as the RA14 slide) until its lower end reaches the
     stop REEF_BR_STOP down the pipe (the old seat, its centre 0.10 m below the tip; L2/L3 just above the bend), where its
     speed down the pipe ends. Gravity hangs it on the pipe; the more of the pipe is inside, the closer it lines up (the
     whole length: within ~11 deg). It scores where it rests: at the stop, under 5 cm/s, on a free branch no ALGAE touches.
     The ground and wall map is skipped while it is threaded (the pipe holds it). p.bt: the branch it is on (-1: none).
   - otherwise the straight pipe is a solid obstacle for the tube (radius CORAL_R): a coral across a branch or beside its
     tip is pushed off it (a pipe at an open end, inside the opening, is not a contact: it is going into the bore).
   One coral per branch: a taken branch is only an obstacle (its coral sits around it). Math.sqrt only, no state beyond
   the piece. */
// literal values so this file loads on its own (tests/reef_hooks.test.mjs); they are CORAL_RI - REEF_PIPE_R and 0.10 + CORAL_LEN/2
// from pieces.js (0.051130, 0.3016), checked equal in tests/reef_score.test.mjs
const REEF_PIPE_R=0.0211,REEF_BR_C=0.030030,REEF_BR_COS=0.819,REEF_BR_MU=0.21,REEF_BR_STEP=0.006,REEF_BR_ROT=0.026,REEF_BR_STOP=0.2508;
const _bo=new Float64Array(10),_cp=new Float64Array(3);
// the pipe point tip - d*s, relative to the coral's lower end (tx,ty,tz = tip - lower end): its offset w off the coral axis and axial place a
function reefPipeOff(o,j,tx,ty,tz,d,s,ux,uy,uz){const px=tx-d[0]*s,py=ty-d[1]*s,pz=tz-d[2]*s,a=px*ux+py*uy+pz*uz,wx=px-a*ux,wy=py-a*uy,wz=pz-a*uz;
  o[j]=wx;o[j+1]=wy;o[j+2]=wz;o[j+3]=Math.sqrt(wx*wx+wy*wy+wz*wz);o[j+4]=a;}
// closest points of segments p0 + s*u and q0 + t*v (s, t in 0..1): o = [s, t, squared distance]
function reefSegCP(o,px,py,pz,ux,uy,uz,qx,qy,qz,vx,vy,vz){const rx=px-qx,ry=py-qy,rz=pz-qz,a=ux*ux+uy*uy+uz*uz,e=vx*vx+vy*vy+vz*vz,f=vx*rx+vy*ry+vz*rz,c=ux*rx+uy*ry+uz*rz,b=ux*vx+uy*vy+uz*vz,den=a*e-b*b;
  let s=den>1e-12?(b*f-c*e)/den:0;s=s<0?0:s>1?1:s;let t=(b*s+f)/e;if(t<0){t=0;s=-c/a;s=s<0?0:s>1?1:s;}else if(t>1){t=1;s=(b-c)/a;s=s<0?0:s>1?1:s;}
  const dx=rx+ux*s-vx*t,dy=ry+uy*s-vy*t,dz=rz+uz*s-vz*t;o[0]=s;o[1]=t;o[2]=dx*dx+dy*dy+dz*dz;}
function reefCoralBranch(p,i,dt){if(p.bt>=0)p.bt=-1;const V=REEF.vol;if(!V||p.z<0.45)return false;const h=CORAL_LEN/2;
  for(const al in V.reefC){const c=V.reefC[al],dx=p.x-c[0],dy=p.y-c[1];if(dx*dx+dy*dy>1.3*1.3)continue;
    for(let k=0;k<V.br.length;k++){const b=V.br[k];if(b.al!==al)continue;const t=b.tip,d=b.dir,L=b.len;
      const qx=t[0]-d[0]*L*0.5-p.x,qy=t[1]-d[1]*L*0.5-p.y,qz=t[2]-d[2]*L*0.5-p.z,rr=h+L*0.5+0.09;if(qx*qx+qy*qy+qz*qz>rr*rr)continue;
      if(reefBranchStep(p,k,b,h,dt))return true;}}
  return false;}
function reefBranchStep(p,k,b,h,dt){const t=b.tip,d=b.dir,C=REEF_BR_C,o=_bo,sx=p.x-p.vx*dt,sy=p.y-p.vy*dt,sz=p.z-p.vz*dt,sax=p.ax,say=p.ay,saz=p.az;   // s*: where it was before this step's move
  let ux=p.ax,uy=p.ay,uz=p.az,cu=ux*d[0]+uy*d[1]+uz*d[2];if(cu<0){ux=-ux;uy=-uy;uz=-uz;cu=-cu;}   // u: the coral axis pointing out along the pipe
  const lx=p.x-ux*h,ly=p.y-uy*h,lz=p.z-uz*h,tx=t[0]-lx,ty=t[1]-ly,tz=t[2]-lz,lt=tx*ux+ty*uy+tz*uz;   // lower end; the tip's axial place above it
  if(cu>=REEF_BR_COS&&lt>=0){const Lr=b.lvl===4?0.40:b.len;   // L4: the vertical pipe goes on below its top section
    let s0=(lt-2*h)/cu,s1=lt/cu;if(s0<0)s0=0;if(s1>Lr)s1=Lr;
    if(s1>=s0){reefPipeOff(o,0,tx,ty,tz,d,s0,ux,uy,uz);reefPipeOff(o,5,tx,ty,tz,d,s1,ux,uy,uz);
      if(o[3]<=CORAL_RI&&o[8]<=CORAL_RI&&!reefBrTaken(k)){
        // the bore wall on the pipe: move the axis at both ends of the stretch toward the pipe (capped), then turn and place
        let m0x=0,m0y=0,m0z=0,m1x=0,m1y=0,m1z=0,act=false;
        if(o[3]>C){const f=Math.min(o[3]-C,REEF_BR_STEP)/o[3];m0x=o[0]*f;m0y=o[1]*f;m0z=o[2]*f;act=true;}
        if(o[8]>C){const f=Math.min(o[8]-C,REEF_BR_STEP)/o[8];m1x=o[5]*f;m1y=o[6]*f;m1z=o[7]*f;act=true;}
        const a0=o[4],a1=o[9];let nx=ux,ny=uy,nz=uz,cx,cy,cz;
        if(a0-a1>0.03){let ex=ux*(a0-a1)+m0x-m1x,ey=uy*(a0-a1)+m0y-m1y,ez=uz*(a0-a1)+m0z-m1z,n=Math.sqrt(ex*ex+ey*ey+ez*ez);ex/=n;ey/=n;ez/=n;
          const gx=ex-ux,gy=ey-uy,gz=ez-uz,g=Math.sqrt(gx*gx+gy*gy+gz*gz);
          if(g>REEF_BR_ROT){const f=REEF_BR_ROT/g;ex=ux+gx*f;ey=uy+gy*f;ez=uz+gz*f;n=Math.sqrt(ex*ex+ey*ey+ez*ez);ex/=n;ey/=n;ez/=n;}
          nx=ex;ny=ey;nz=ez;cx=lx+ux*a1+m1x+nx*(h-a1);cy=ly+uy*a1+m1y+ny*(h-a1);cz=lz+uz*a1+m1z+nz*(h-a1);}
        else{const big=m0x*m0x+m0y*m0y+m0z*m0z>m1x*m1x+m1y*m1y+m1z*m1z;cx=p.x+(big?m0x:m1x);cy=p.y+(big?m0y:m1y);cz=p.z+(big?m0z:m1z);}
        // the stop: the lower end no further than REEF_BR_STOP down the pipe
        const sL=(t[0]-cx+nx*h)*d[0]+(t[1]-cy+ny*h)*d[1]+(t[2]-cz+nz*h)*d[2],stop=sL>=REEF_BR_STOP-0.005;
        if(sL>REEF_BR_STOP){const e=sL-REEF_BR_STOP;cx+=d[0]*e;cy+=d[1]*e;cz+=d[2]*e;}
        p.x=cx;p.y=cy;p.z=cz;p.ax=nx;p.ay=ny;p.az=nz;
        // velocity: none into the bore wall, none down the pipe at the stop, Coulomb friction along it while the wall bears on the pipe
        let mx=m0x+m1x,my=m0y+m1y,mz=m0z+m1z;const mn=Math.sqrt(mx*mx+my*my+mz*mz);
        if(mn>1e-9){mx/=mn;my/=mn;mz/=mn;const vn=p.vx*mx+p.vy*my+p.vz*mz;if(vn<0){p.vx-=vn*mx;p.vy-=vn*my;p.vz-=vn*mz;}}
        let va=p.vx*d[0]+p.vy*d[1]+p.vz*d[2];
        if(stop&&va<0){p.vx-=va*d[0];p.vy-=va*d[1];p.vz-=va*d[2];va=0;}
        else if(act&&va!==0){const dz=d[2],gn=PIECE_G*Math.sqrt(1-dz*dz>0?1-dz*dz:0),dv=REEF_BR_MU*gn*dt,nv=va>0?(va>dv?va-dv:0):(va<-dv?va+dv:0),q=nv-va;p.vx+=q*d[0];p.vy+=q*d[1];p.vz+=q*d[2];}
        p.bt=k;
        // redraw only when it moved this step (one resting on a blocked branch is still)
        {const ex=cx-sx,ey=cy-sy,ez=cz-sz,fx=nx-sax,fy=ny-say,fz=nz-saz;if(ex*ex+ey*ey+ez*ez>1e-10||fx*fx+fy*fy+fz*fz>1e-10)reefPiecesDirty();}
        // it scores only where it really sits on the pipe: the bore corrected to within the play at both ends of the stretch
        // (SP5: the capped correction can leave the pipe in the tube wall for a few steps after a release off the axis)
        let seated=false;
        if(stop){const qx=t[0]-cx+nx*h,qy=t[1]-cy+ny*h,qz=t[2]-cz+nz*h,ql=qx*nx+qy*ny+qz*nz,qc=nx*d[0]+ny*d[1]+nz*d[2];
          if(qc>=REEF_BR_COS&&ql>=0){let r0=(ql-2*h)/qc,r1=ql/qc;if(r0<0)r0=0;if(r1>Lr)r1=Lr;
            if(r1>=r0){reefPipeOff(o,0,qx,qy,qz,d,r0,nx,ny,nz);reefPipeOff(o,5,qx,qy,qz,d,r1,nx,ny,nz);seated=o[3]<=C+0.001&&o[8]<=C+0.001;}}}
        if(seated&&p.vx*p.vx+p.vy*p.vy+p.vz*p.vz<0.0025&&!(match.on&&match.over)&&!reefBlocked(b)){p.vx=p.vy=p.vz=0;p.st='scored';p.sc={k:'br',al:b.al,br:b.letter,lvl:b.lvl,bi:k,auto:reefAutoNow()};reefPiecesDirty();}
        return true;}}}
  // not on it: the straight pipe is an obstacle for the tube
  const L=b.len,rr=CORAL_R+REEF_PIPE_R;reefSegCP(_cp,lx,ly,lz,2*h*ux,2*h*uy,2*h*uz,t[0],t[1],t[2],-d[0]*L,-d[1]*L,-d[2]*L);
  if(_cp[2]>=rr*rr||_cp[2]<1e-12)return false;
  const s=_cp[0],q=_cp[1],px=t[0]-d[0]*L*q,py=t[1]-d[1]*L*q,pz=t[2]-d[2]*L*q;
  if(s<=0||s>=1){const ex=px-lx,ey=py-ly,ez=pz-lz,a=ex*ux+ey*uy+ez*uz,wx=ex-a*ux,wy=ey-a*uy,wz=ez-a*uz;if(wx*wx+wy*wy+wz*wz<=CORAL_RI*CORAL_RI)return false;}   // at an open end, inside the opening
  const ds=Math.sqrt(_cp[2]);let nx=(lx+2*h*ux*s-px)/ds,ny=(ly+2*h*uy*s-py)/ds,nz=(lz+2*h*uz*s-pz)/ds,pen=rr-ds;if(pen>2*REEF_BR_STEP)pen=2*REEF_BR_STEP;
  // a contact more than 5 cm from the coral's middle cannot hold it up (it would tip about the pipe and fall off; there is no spin
  // here): its upward part is dropped, what is left of it still pushes
  if(nz>0&&(s-0.5)*(s-0.5)*4*h*h>0.0025)nz=0;
  // the pipe's round cap (SP6): a tube lying across the tip rolls off it, wherever along the tube it touches (it never balances
  // there). No upward part; if what is left is small (lying square over the tip), it rolls off across its own axis, outward
  // along the branch (or to its side when the branch points along the tube)
  if(q*L<0.03&&nz>0){nz=0;const hn=Math.sqrt(nx*nx+ny*ny);
    if(hn<0.3){let rx=d[0],ry=d[1];const a=rx*ux+ry*uy;rx-=a*ux;ry-=a*uy;let rn=Math.sqrt(rx*rx+ry*ry);if(rn<1e-3){rx=-uy;ry=ux;rn=Math.sqrt(rx*rx+ry*ry);}
      if(rn<1e-6)return false;nx=rx/rn*0.3;ny=ry/rn*0.3;}}
  p.x+=nx*pen;p.y+=ny*pen;p.z+=nz*pen;const vn=p.vx*nx+p.vy*ny+p.vz*nz;if(vn<0){const f=(1+CORAL_E)*vn;p.vx-=f*nx;p.vy-=f*ny;p.vz-=f*nz;}
  return false;}
/* RA39: a coral the mechanism carries down onto a branch (9128's drop on Place, superstructure.js) is let go when it meets
   it. True when, held at E (field frame: centre x, y, z and axis ax, ay, az): it is threaded (as reefBranchStep) and the
   pipe bears on its bore wall (the centre line more than the REEF_BR_C play off its axis at either end of the stretch
   inside it), or its lower end is within 1 cm of the stop (seated), or the branch already has a coral; or, not threaded,
   its lower end is at the tip (the tip within 2 cm of that end's plane or past it, beside the opening: going on straight
   down would take a coral held off the branch's angle across the pipe, so the rollers push it on from there), the tube
   touches a straight pipe (an open end with the pipe inside the opening is no contact) or a coral scored on a branch.
   Geometry only: no state, Math.sqrt only. */
function reefDropContact(E){const V=REEF.vol;if(!V)return false;const h=CORAL_LEN/2,o=_bo,R=CORAL_R+REEF_PIPE_R;
  for(const al in V.reefC){const c=V.reefC[al],ex0=E.x-c[0],ey0=E.y-c[1];if(ex0*ex0+ey0*ey0>1.3*1.3)continue;
    for(let k=0;k<V.br.length;k++){const b=V.br[k];if(b.al!==al)continue;const t=b.tip,d=b.dir,L=b.len;
      const qx=t[0]-d[0]*L*0.5-E.x,qy=t[1]-d[1]*L*0.5-E.y,qz=t[2]-d[2]*L*0.5-E.z,rr=h+L*0.5+0.09+2*CORAL_R;if(qx*qx+qy*qy+qz*qz>rr*rr)continue;
      let ux=E.ax,uy=E.ay,uz=E.az,cu=ux*d[0]+uy*d[1]+uz*d[2];if(cu<0){ux=-ux;uy=-uy;uz=-uz;cu=-cu;}
      const lx=E.x-ux*h,ly=E.y-uy*h,lz=E.z-uz*h,tx=t[0]-lx,ty=t[1]-ly,tz=t[2]-lz,lt=tx*ux+ty*uy+tz*uz;
      // a coral already on this branch: the carried one meets it (tube on tube)
      for(const p of REEFP.pieces){if(!p.sc||p.sc.k!=='br'||p.sc.bi!==k||p.st!=='scored')continue;
        if(reefSegD2(lx,ly,lz,2*h*ux,2*h*uy,2*h*uz,p.x-p.ax*h,p.y-p.ay*h,p.z-p.az*h,2*h*p.ax,2*h*p.ay,2*h*p.az)<4*CORAL_R*CORAL_R)return true;}
      if(cu>=REEF_BR_COS&&lt>=0){const Lr=b.lvl===4?0.40:L;let s0=(lt-2*h)/cu,s1=lt/cu;if(s0<0)s0=0;if(s1>Lr)s1=Lr;
        if(s1>=s0){reefPipeOff(o,0,tx,ty,tz,d,s0,ux,uy,uz);reefPipeOff(o,5,tx,ty,tz,d,s1,ux,uy,uz);
          if(o[3]<=CORAL_RI&&o[8]<=CORAL_RI){if(o[3]>REEF_BR_C||o[8]>REEF_BR_C||reefBrTaken(k)||tx*d[0]+ty*d[1]+tz*d[2]>=REEF_BR_STOP-0.01)return true;continue;}}}
      // not threaded: its lower end at the tip, or the tube against the straight pipe
      {const wx=tx-lt*ux,wy=ty-lt*uy,wz=tz-lt*uz;if(lt>=-0.02&&lt<=2*h&&wx*wx+wy*wy+wz*wz<=R*R)return true;}
      reefSegCP(_cp,lx,ly,lz,2*h*ux,2*h*uy,2*h*uz,t[0],t[1],t[2],-d[0]*L,-d[1]*L,-d[2]*L);if(_cp[2]>=R*R)continue;
      if(_cp[0]<=0||_cp[0]>=1){const q=_cp[1],ex=t[0]-d[0]*L*q-lx,ey=t[1]-d[1]*L*q-ly,ez=t[2]-d[2]*L*q-lz,a=ex*ux+ey*uy+ez*uz,wx=ex-a*ux,wy=ey-a*uy,wz=ez-a*uz;if(wx*wx+wy*wy+wz*wz<=CORAL_RI*CORAL_RI)continue;}
      return true;}}
  return false;}
// one CORAL per branch (found from the pieces, so a rollback snapshot of REEFP covers it)
function reefBrTaken(k){for(const p of REEFP.pieces)if(p.sc&&p.sc.k==='br'&&p.sc.bi===k&&p.st==='scored')return true;return false;}
// end of the AUTO grace: AUTO branch coral keep the blocked/unblocked state they had then (AUTO is assessed when it ends)
function reefFreezeAuto(){const V=REEF.vol;if(!V)return;for(const p of REEFP.pieces){const sc=p.sc;if(sc&&sc.k==='br'&&sc.auto&&p.st==='scored')sc.ok=!reefBlocked(V.br[sc.bi]);}}
// a new piece layout: robots hold nothing from the old list
function reefScoreReset(){reefSSForget();}
