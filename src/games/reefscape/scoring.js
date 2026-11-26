/* =========================================================================
   REEFSCAPE scoring detection (M3). Volumes come from field.js (reefVolInit, REEF.vol). Free pieces are tested right
   after they move (reefScoreFree, 250 Hz, before the ground and walls); trough coral at rest at 50 Hz (reefScoreSlow).
   A scored piece is locked where it scored (st 'scored', a static obstacle; a PROCESSOR algae 'scoredHidden', off the
   field), and points are counted from scratch from the pieces' states each tick (reefTally), so nothing double counts.
   Held pieces never score. Scoring stays open until the match is over (it includes the 3 s after AUTO and after TELEOP).
   ========================================================================= */
const REEF_BR_TOL=0.012;    // m: the coral's surface may come this close past the branch trigger's centre line (MoSim overlap box 0.024 wide)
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
function reefScoreFree(p,i){if(match.on&&match.over)return false;const V=REEF.vol;if(!V)return false;
  if(p.t==='coral'){if(p.z<0.6)return false;
    const h=CORAL_LEN/2-CORAL_R,ux=2*p.ax*h,uy=2*p.ay*h,uz=2*p.az*h,px=p.x-p.ax*h,py=p.y-p.ay*h,pz=p.z-p.az*h,r=CORAL_R+REEF_BR_TOL,r2=r*r;
    for(const al in V.reefC){const c=V.reefC[al],dx=p.x-c[0],dy=p.y-c[1];if(dx*dx+dy*dy>1.6*1.6)continue;
      for(let k=0;k<V.br.length;k++){const b=V.br[k];if(b.al!==al)continue;const s=b.seat,sx=p.x-s[0],sy=p.y-s[1],sz=p.z-s[2];if(sx*sx+sy*sy+sz*sz>0.01)continue;
        const d=b.dir,L=b.len;if(reefSegD2(px,py,pz,ux,uy,uz,b.tip[0]-d[0]*L,b.tip[1]-d[1]*L,b.tip[2]-d[2]*L,d[0]*L,d[1]*L,d[2]*L)>r2)continue;
        if(reefBrTaken(k)||reefBlocked(b))continue;
        p.x=s[0];p.y=s[1];p.z=s[2];p.ax=d[0];p.ay=d[1];p.az=d[2];p.vx=p.vy=p.vz=0;p.st='scored';p.sc={k:'br',al,br:b.letter,lvl:b.lvl,bi:k,auto:reefAutoNow()};reefPiecesDirty();return true;}}
    return false;}
  // ALGAE: NET (inside the box, falling), PROCESSOR (5 cm past the opening, moving in)
  for(const al in V.net){const n=V.net[al];if(p.vz<=0&&p.x>=n.x0&&p.x<=n.x1&&p.y>=n.y0&&p.y<=n.y1&&p.z>=n.z0&&p.z<=n.z1){
    p.z=n.z0+ALGAE_R;p.vx=p.vy=p.vz=0;p.st='scored';p.sc={k:'net',al,auto:reefAutoNow()};reefPiecesDirty();return true;}}
  const m=reefProcAt(p);
  if(m&&m.dep>=0.05&&-(p.vx*m.q.nx+p.vy*m.q.ny)>0){p.vx=p.vy=p.vz=0;p.st='scoredHidden';p.sc={k:'proc',al:m.al,auto:reefAutoNow()};reefPiecesDirty();return true;}
  return false;}
// 50 Hz: a CORAL at rest on a trough (or on a trough coral) scores L1; no cap per trough
function reefScoreSlow(){if(match.on&&match.over)return;const V=REEF.vol;if(!V)return;const P=REEFP.pieces;
  for(const p of P){if(p.t!=='coral'||(p.st!=='floor'&&p.st!=='air')||p.z<0.3)continue;   // 'air': at rest on another (trough) coral
    if(p.vx*p.vx+p.vy*p.vy>0.0025||Math.abs(p.vz)>(p.st==='air'?0.15:0.05))continue;   // at rest (a coral resting on another coral carries up to a step of gravity in vz)   // at rest only (this check had slipped into the comment above: a coral flying through the box scored L1)
    for(const T of V.trough){const dx=p.x-T.cx,dy=p.y-T.cy,u=-dx*T.ny+dy*T.nx,dep=-(dx*T.nx+dy*T.ny);
      if(Math.abs(u)<=T.half&&dep>=-0.05&&dep<=T.depth&&p.z>=T.z0&&p.z<=T.z1){p.st='scored';p.vx=p.vy=p.vz=0;p.sc={k:'L1',al:T.al,auto:reefAutoNow()};reefPiecesDirty();break;}}}}
// the score from the pieces as they are now: counts at the AUTO and TELEOP value, per level totals (CORAL RP), NET and PROCESSOR
function reefTally(){const z=()=>({L1:0,L2:0,L3:0,L4:0,net:0,proc:0}),T={blue:{a:z(),t:z(),n:{L1:0,L2:0,L3:0,L4:0},procN:0,netN:0},red:{a:z(),t:z(),n:{L1:0,L2:0,L3:0,L4:0},procN:0,netN:0}};
  const V=REEF&&REEF.vol;
  for(const p of REEFP.pieces){const sc=p.sc;if(!sc||(p.st!=='scored'&&p.st!=='scoredHidden'))continue;const A=T[sc.al],B=sc.auto?A.a:A.t;
    if(sc.k==='br'){if(sc.auto&&sc.ok!==undefined?!sc.ok:V&&reefBlocked(V.br[sc.bi]))continue;const k='L'+sc.lvl;B[k]++;A.n[k]++;}
    else if(sc.k==='L1'){B.L1++;A.n.L1++;}
    else if(sc.k==='net'){B.net++;A.netN++;}
    else if(sc.k==='proc'){B.proc++;A.procN++;}}
  return T;}
// one CORAL per branch (found from the pieces, so a rollback snapshot of REEFP covers it)
function reefBrTaken(k){for(const p of REEFP.pieces)if(p.sc&&p.sc.k==='br'&&p.sc.bi===k&&p.st==='scored')return true;return false;}
// end of the AUTO grace: AUTO branch coral keep the blocked/unblocked state they had then (AUTO is assessed when it ends)
function reefFreezeAuto(){const V=REEF.vol;if(!V)return;for(const p of REEFP.pieces){const sc=p.sc;if(sc&&sc.k==='br'&&sc.auto&&p.st==='scored')sc.ok=!reefBlocked(V.br[sc.bi]);}}
// a new piece layout: robots hold nothing from the old list
function reefScoreReset(){reefSSForget();}
