/* Universal intake channel in robot x-forward / z-up coordinates. No CAD-specific wheel matching is required. */
(function(G){
'use strict';
const R=.075,SQUEEZE=.012,PULL_ACCEL=150; // finite traction: at most 32 N per 215 g fuel (compressed compliant wheels), including under pile load (80: the fuel at the rollers cleared the inlet too slowly and the next one was shoved along)
function channel(p){const dx=p.bx-p.ax,dz=p.bz-p.az,length=Math.hypot(dx,dz);if(![...Object.values(p),length].every(Number.isFinite)||length<.05||dx>=0||p.y1<=p.y0)return null;return {...p,length,ux:dx/length,uz:dz/length,nx:dz/length,nz:-dx/length};}
const progress=(o,T)=>(o.hx-T.ax)*T.ux+(o.hz-T.az)*T.uz;
const height=(o,T)=>(o.hx-T.ax)*T.nx+(o.hz-T.az)*T.nz;
// fuel the rollers can grab: at the inlet, or resting against the front roller in front of it (on the floor just ahead
// of the inlet a fuel sits 4-6 cm above the channel line: it was refused there and the robot shoved it along, 5-12 of
// 40 fuel in a patch)
function atInlet(o,T){const p=progress(o,T),h=height(o,T);return p>-.10&&p<.10&&h>-.025&&h<(p<0?.07:.03)&&o.hy>=T.y0&&o.hy<=T.y1;}
function near(o,T){const p=progress(o,T),h=height(o,T);return p>-.10&&p<T.length+.025&&h>-.032&&h<R+.05&&o.hy>T.y0-R&&o.hy<T.y1+R;}
function contact(o,T,dt,active,surfaceSpeed){const p=progress(o,T),h=height(o,T);
  if(o.hy<T.y0){o.hy=T.y0;if(o.hvy<0)o.hvy*=-.15;}if(o.hy>T.y1){o.hy=T.y1;if(o.hvy>0)o.hvy*=-.15;}
  if(p<-.035||p>T.length+.025)return false;
  if(h<=.003){const vn=o.hvx*T.nx+o.hvz*T.nz,a=Math.max(0,Math.min(120,-h*6000-vn*65));o.hvx+=T.nx*a*dt;o.hvz+=T.nz*a*dt;
    // An unpowered roller can hold a wedged ball by static grip, but cannot freeze its inertial motion in midair.
    if(!active){const vt=o.hvx*T.ux+o.hvz*T.uz,dv=Math.max(-.8*a*dt,Math.min(.8*a*dt,vt));o.hvx-=T.ux*dv;o.hvz-=T.uz*dv;}
    if(h<-SQUEEZE){o.hx+=T.nx*(-h-SQUEEZE);o.hz+=T.nz*(-h-SQUEEZE);}}
  // The shared model represents both lower and upper intake rollers: fuel raised off the lower surface by another
  // ball stays gripped within the one-fuel-wide opening. Modelling only the lower belt stranded it below the hopper.
  // Pull is directed through the opening, with no prescribed position changes.
  const gripped=active&&h<R;if(gripped){const v=o.hvx*T.ux+o.hvz*T.uz,dv=Math.max(-PULL_ACCEL*dt,Math.min(PULL_ACCEL*dt,surfaceSpeed-v));o.hvx+=T.ux*dv;o.hvz+=T.uz*dv;}
  return h<=.003||gripped;
}
// Neighbour fuel can press a captured ball through the channel between integrator steps. Reapply its
// real lower/upper guide immediately after those contacts; otherwise near() mistakes penetration for
// an exit and releases a ball halfway up the intake. Only the blocked normal changes, never progress.
function confine(o,T){const p=progress(o,T);if(p<-.035||p>T.length+.025||o.hy<T.y0-R||o.hy>T.y1+R)return false;
  const h=height(o,T),roof=R+.02,low=h<=-SQUEEZE,high=h>=roof;if(!low&&!high)return false;
  const d=(low?-SQUEEZE:roof)-h;o.hx+=T.nx*d;o.hz+=T.nz*d;
  const vn=(o.hvx||0)*T.nx+(o.hvz||0)*T.nz;if(low&&vn<0||high&&vn>0){o.hvx-=T.nx*vn;o.hvz-=T.nz*vn;}return true;
}
// Loose fuel still pushes fuel waiting at the entrance. The carpet removes the grounded ball's vertical degree of
// freedom from contact mass and correction, so it transmits pressure without being pushed below the floor.
function fuelContact(a,b,grounded=false,pile=false){const dx=a.hx-b.hx,dy=a.hy-b.hy,dz=a.hz-b.hz,d=Math.hypot(dx,dy,dz),D=2*R;if(d>=D||d<1e-8)return false;
  // pile: b sits in the hopper; the contact does not bounce (fuel fed into the pile used to ricochet off it)
  const nx=dx/d,ny=dy/d,nz=dz/d,m=(grounded?nx*nx+ny*ny:1)+1,p=(D-d)/m,wa=pile===2?2:1,wb=pile===2?0:1;   // 2: a fuel stuck against a full pile is held back by it but no longer shoves it
  a.hx+=nx*p*wa;a.hy+=ny*p*wa;if(!grounded)a.hz+=nz*p*wa;b.hx-=nx*p*wb;b.hy-=ny*p*wb;b.hz-=nz*p*wb;
  const vn=(a.hvx-(b.hvx||0))*nx+(a.hvy-(b.hvy||0))*ny+(a.hvz-(b.hvz||0))*nz;
  if(vn<0){const j=-(pile?1:1.12)*vn/m;a.hvx+=j*nx*wa;a.hvy+=j*ny*wa;if(!grounded)a.hvz+=j*nz*wa;b.hvx=(b.hvx||0)-j*nx*wb;b.hvy=(b.hvy||0)-j*ny*wb;b.hvz=(b.hvz||0)-j*nz*wb;}
  return true;
}
// Advance an actuator along its swept path. Resolve the first obstruction rather than checking only its endpoint;
// existing overlap may be left, but may not be made deeper. depthAt never moves the robot or adds an impulse.
// depthAt(u,limit) is exact only for limit=Infinity; for a finite limit its value is only good for `<=limit` (the fast
// intake sweep may skip or reuse below the limit). Never use that value itself (a force, the deepest contact): rollback needs it.
function limitMotion(travel,depthAt){const base=depthAt(0,Infinity),limit=Math.max(base,.001),steps=Math.max(1,Math.ceil(Math.abs(travel)/.01));let safe=0;
  for(let i=1;i<=steps;i++){const u=i/steps;if(depthAt(u,limit)<=limit){safe=u;continue;}let lo=safe,hi=u;for(let k=0;k<8;k++){const mid=(lo+hi)/2;if(depthAt(mid,limit)<=limit)lo=mid;else hi=mid;}return lo;}return 1;
}
G.RobotIntake={channel,progress,height,atInlet,near,contact,confine,fuelContact,limitMotion,R,SQUEEZE};
})(globalThis);
