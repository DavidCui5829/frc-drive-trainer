/* Universal intake channel in robot x-forward / z-up coordinates. No CAD-specific wheel matching is required. */
(function(G){
'use strict';
const R=.075,SQUEEZE=.012,PULL_ACCEL=80; // finite traction: at most 17.2 N per 215 g fuel, including under pile load
function channel(p){const dx=p.bx-p.ax,dz=p.bz-p.az,length=Math.hypot(dx,dz);if(![...Object.values(p),length].every(Number.isFinite)||length<.05||dx>=0||p.y1<=p.y0)return null;return {...p,length,ux:dx/length,uz:dz/length,nx:dz/length,nz:-dx/length};}
const progress=(o,T)=>(o.hx-T.ax)*T.ux+(o.hz-T.az)*T.uz;
const height=(o,T)=>(o.hx-T.ax)*T.nx+(o.hz-T.az)*T.nz;
function atInlet(o,T){const p=progress(o,T),h=height(o,T);return p>-.08&&p<.10&&h>-.025&&h<.03&&o.hy>=T.y0&&o.hy<=T.y1;}
function near(o,T){const p=progress(o,T),h=height(o,T);return p>-.10&&p<T.length+.025&&h>-.032&&h<R+.05&&o.hy>T.y0-R&&o.hy<T.y1+R;}
function contact(o,T,dt,active,surfaceSpeed){const p=progress(o,T),h=height(o,T);
  if(o.hy<T.y0){o.hy=T.y0;if(o.hvy<0)o.hvy*=-.15;}if(o.hy>T.y1){o.hy=T.y1;if(o.hvy>0)o.hvy*=-.15;}
  if(p<-.035||p>T.length+.025)return false;
  if(h<=.003){const vn=o.hvx*T.nx+o.hvz*T.nz,a=Math.max(0,Math.min(120,-h*6000-vn*65));o.hvx+=T.nx*a*dt;o.hvz+=T.nz*a*dt;
    if(h<-SQUEEZE){o.hx+=T.nx*(-h-SQUEEZE);o.hz+=T.nz*(-h-SQUEEZE);}}
  // The shared model represents both lower and upper intake rollers: fuel raised off the lower surface by another
  // ball stays gripped within the one-fuel-wide opening. Modelling only the lower belt stranded it below the hopper.
  // Pull is directed through the opening, with no prescribed position changes.
  const gripped=active&&h<R;if(gripped){const v=o.hvx*T.ux+o.hvz*T.uz,dv=Math.max(-PULL_ACCEL*dt,Math.min(PULL_ACCEL*dt,surfaceSpeed-v));o.hvx+=T.ux*dv;o.hvz+=T.uz*dv;}
  return h<=.003||gripped;
}
// Loose fuel still pushes fuel waiting at the entrance. The carpet removes the grounded ball's vertical degree of
// freedom from contact mass and correction, so it transmits pressure without being pushed below the floor.
function fuelContact(a,b,grounded=false){const dx=a.hx-b.hx,dy=a.hy-b.hy,dz=a.hz-b.hz,d=Math.hypot(dx,dy,dz),D=2*R;if(d>=D||d<1e-8)return false;
  const nx=dx/d,ny=dy/d,nz=dz/d,m=(grounded?nx*nx+ny*ny:1)+1,p=(D-d)/m;
  a.hx+=nx*p;a.hy+=ny*p;if(!grounded)a.hz+=nz*p;b.hx-=nx*p;b.hy-=ny*p;b.hz-=nz*p;
  const vn=(a.hvx-(b.hvx||0))*nx+(a.hvy-(b.hvy||0))*ny+(a.hvz-(b.hvz||0))*nz;
  if(vn<0){const j=-1.12*vn/m;a.hvx+=j*nx;a.hvy+=j*ny;if(!grounded)a.hvz+=j*nz;b.hvx=(b.hvx||0)-j*nx;b.hvy=(b.hvy||0)-j*ny;b.hvz=(b.hvz||0)-j*nz;}
  return true;
}
G.RobotIntake={channel,progress,height,atInlet,near,contact,fuelContact,R,SQUEEZE};
})(globalThis);
