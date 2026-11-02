/* Roller geometry and contact-driven intake motion. Coordinates here are robot x-forward, z-up. */
(function(G){
'use strict';
const R=.075,SQUEEZE=.012;
function hull(points){const a=points.slice().sort((p,q)=>p[0]-q[0]||p[1]-q[1]),cross=(o,p,q)=>(p[0]-o[0])*(q[1]-o[1])-(p[1]-o[1])*(q[0]-o[0]),lo=[],hi=[];for(const p of a){while(lo.length>1&&cross(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p);}for(let i=a.length-1;i>=0;i--){const p=a[i];while(hi.length>1&&cross(hi[hi.length-2],hi[hi.length-1],p)<=0)hi.pop();hi.push(p);}lo.pop();hi.pop();return lo.concat(hi);}
function fitCircle(points){
  if(points.length<8)return null;let cx=0,cz=0;for(const p of points){cx+=p[0];cz+=p[1];}cx/=points.length;cz/=points.length;
  const A=[[0,0,0,0],[0,0,0,0],[0,0,0,0]];
  for(const p of points){const x=p[0]-cx,z=p[1]-cz,v=[x,z,1],q=-(x*x+z*z);for(let i=0;i<3;i++){for(let j=0;j<3;j++)A[i][j]+=v[i]*v[j];A[i][3]+=v[i]*q;}}
  for(let i=0;i<3;i++){let k=i;for(let j=i+1;j<3;j++)if(Math.abs(A[j][i])>Math.abs(A[k][i]))k=j;if(Math.abs(A[k][i])<1e-10)return null;[A[i],A[k]]=[A[k],A[i]];const d=A[i][i];for(let j=i;j<4;j++)A[i][j]/=d;for(let k=0;k<3;k++)if(k!==i){const f=A[k][i];for(let j=i;j<4;j++)A[k][j]-=f*A[i][j];}}
  const x=cx-A[0][3]/2,z=cz-A[1][3]/2,r2=(A[0][3]**2+A[1][3]**2)/4-A[2][3];if(r2<=0)return null;const r=Math.sqrt(r2);
  if(r<.005||r>.13)return null;let error=0;for(const p of points)error+=(Math.hypot(p[0]-x,p[1]-z)-r)**2;error=Math.sqrt(error/points.length);
  return error<=Math.max(.0008,r*.045)?{x,z,r,error}:null;
}
// Recover shaft centres even when the CAD splits a cylindrical surface into separate half-shells or colours.
function rollers(parts){const out=[];
  for(const {V,ix} of parts){const P=G.RobotCAD.pieces(V,ix),sets=new Map();
    P.box.forEach((b,k)=>{const sx=b[3]-b[0],sz=b[4]-b[1],w=b[5]-b[2];if(w>.008&&sx<.27&&sz<.27&&Math.max(sx,sz)>.025)sets.set(k,new Map());});
    for(let t=0;t<P.id.length;t++){const set=sets.get(P.id[t]);if(!set)continue;for(let j=0;j<3;j++){const n=ix[t*3+j]*3,x=V[n],z=V[n+1];set.set(Math.round(x*5000)+','+Math.round(z*5000),[x,z]);}}
    for(const [k,set] of sets){const b=P.box[k],sx=b[3]-b[0],sz=b[4]-b[1],points=hull([...set.values()]);let circle=fitCircle(points);if(!circle&&points.length<=8&&b[5]-b[2]>.3&&sx<.055&&sz<.065&&sx>.012&&sz>.012)circle={x:(b[0]+b[3])/2,z:(b[1]+b[4])/2,r:Math.hypot(sx,sz)/2,kind:'bar'};if(!circle)continue;const prior=out.find(q=>Math.hypot(q.x-circle.x,q.z-circle.z)<.002&&Math.abs(q.r-circle.r)<.003);if(prior){prior.r=Math.max(prior.r,circle.r);prior.y0=Math.min(prior.y0,-b[5]);prior.y1=Math.max(prior.y1,-b[2]);prior.segments.push([-b[5],-b[2]]);}else out.push({...circle,y0:-b[5],y1:-b[2],segments:[[-b[5],-b[2]]]});}
  }return out.filter(q=>{const a=q.segments.sort((p,r)=>p[0]-r[0]);let end=a[0][1],gap=0;for(const p of a){gap=Math.max(gap,p[0]-end);end=Math.max(end,p[1]);}return q.y1-q.y0>.20&&gap<.12;});
}
function fromPair(upper,lower){const dx=upper.x-lower.x,dz=upper.z-lower.z,d=Math.hypot(dx,dz),gap=d-upper.r-lower.r,mid=lower.r+gap/2;return {upper,lower,nx:-dz/d,nz:dx/d,x:lower.x+dx/d*mid,z:lower.z+dz/d*mid,y0:Math.max(upper.y0,lower.y0),y1:Math.min(upper.y1,lower.y1),gap};}
function throat(candidates,front){let best=null,score=-Infinity;
  for(const upper of candidates)for(const lower of candidates){if(upper===lower||upper.z<lower.z+.025||upper.r<.02||lower.z>.19||lower.z<-.02||Math.min(upper.x,lower.x)<front-.18)continue;
    const dx=upper.x-lower.x,dz=upper.z-lower.z,d=Math.hypot(dx,dz),gap=d-upper.r-lower.r,y0=Math.max(upper.y0,lower.y0),y1=Math.min(upper.y1,lower.y1);
    if(gap<2*(R-SQUEEZE)-.006||gap>.23||y1-y0<.20)continue;
    const ux=dx/d,uz=dz/d,nx=-uz,nz=ux,mid=lower.r+gap/2;
    const s=upper.x*2-lower.z*3+Math.min(upper.r,.09)*2+(y1-y0)*.1-Math.abs(gap-.15);
    if(s>score){score=s;best={upper,lower,nx,nz,x:lower.x+ux*mid,z:lower.z+uz*mid,y0,y1,gap};}
  }return best;
}
function near(o,T){return o.hy>T.y0+R*.25&&o.hy<T.y1-R*.25&&[T.upper,T.lower].some(c=>Math.hypot(o.hx-c.x,o.hz-c.z)<=c.r+R+.012);}
function contact(o,T,dt,active){let gripped=false;
  for(const [i,c] of [T.lower,T.upper].entries()){const dx=o.hx-c.x,dz=o.hz-c.z,d=Math.hypot(dx,dz),pen=c.r+R-d;if(pen<-.002||d<1e-8||o.hy<c.y0-R||o.hy>c.y1+R)continue;
    const nx=dx/d,nz=dz/d,vn=o.hvx*nx+o.hvz*nz,a=Math.max(0,Math.min(120,pen*6000-vn*65));o.hvx+=nx*a*dt;o.hvz+=nz*a*dt;
    if(pen>SQUEEZE){o.hx+=nx*(pen-SQUEEZE);o.hz+=nz*(pen-SQUEEZE);}
    if(active){const tx=i?nz:-nz,tz=i?-nx:nx,v=o.hvx*tx+o.hvz*tz,dv=Math.max(-1.2*a*dt,Math.min(1.2*a*dt,2.5-v));o.hvx+=tx*dv;o.hvz+=tz*dv;gripped=true;}
  }return gripped;
}
G.RobotIntake={fitCircle,rollers,throat,fromPair,near,contact,R,SQUEEZE};
})(globalThis);
