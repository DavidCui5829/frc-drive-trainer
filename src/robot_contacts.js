/* Rigid robot contact shapes and SAT manifolds. Geometry is shared by host physics and client prediction. */
(function(G){
const EPS=1e-9,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rect=(kind,x0,x1,y0,y1,z0,z1)=>({kind,x0,x1,y0,y1,z0,z1});
const weakPart=p=>p.kind==='intake'||p.weak===true;
function update(b,P,R){P=P||{};R=R||{};const H=P.hop,A=b.app,slide=clamp(R.slide||0,0,1),bottom=b.bumperBottom??P.bumperBottom??.03,top=Math.max(bottom+.127,P.height||.17),fx=b.frameHX||P.frameHX||b.hx,fy=b.frameHY||P.frameHY||b.hy;
  const front=H?H.x1+(H.ext?H.ext.len*slide:0):0,wallTop=H?Math.min(H.top,P.hopper?.z1??top):0,wallBottom=H?(H.ext?.floor??H.floor):0;
  const key=[b.hx,b.hy,fx,fy,bottom,top,A?.x0,A?.x1,A?.hw,A?.hwW,A?.z0,A?.z1,H?.x1,H?.y0,H?.y1,front,wallBottom,wallTop].join('|');
  if(b._contactKey===key)return b.parts;b._contactKey=key;
  const L=[rect('bumper',-b.hx,b.hx,-b.hy,b.hy,bottom,bottom+.127)];
  if(top>bottom+.127)L.push(rect('frame',-fx,fx,-fy,fy,bottom+.127,top));
  if(A&&A.x1>A.x0){const w=A.hwW||A.hw;L.push(rect('intake',A.x0,A.x1,-w,w,A.z0??.02,A.z1??.30));}
  if(H&&front>Math.min(fx,H.x1)+.003&&wallTop>wallBottom){
    const t=.003,from=Math.min(H.x1,fx),y0=H.y0,y1=H.y1,start=L.length;
    // The hopper stays extended when a slapdown folds back in. Its thin front and side walls remain separate solids.
    L.push(rect('hopperFront',front-t,front+t,y0,y1,wallBottom,wallTop));
    if(front>from){L.push(rect('hopperLeft',from,front,y0-t,y0+t,wallBottom,wallTop));L.push(rect('hopperRight',from,front,y1-t,y1+t,wallBottom,wallTop));}
    // Exposed moving storage panels yield with the intake instead of becoming a second bumper.
    if(H.ext&&front>b.hx+.003)for(let i=start;i<L.length;i++)L[i].weak=true;
  }
  b.parts=L;b.contactReach=0;for(const p of L)b.contactReach=Math.max(b.contactReach,Math.hypot(Math.max(Math.abs(p.x0),Math.abs(p.x1)),Math.max(Math.abs(p.y0),Math.abs(p.y1))));return L;
}
// Thin wall centre lines plus their half-thickness are enough for a field SDF. No samples fill the open hopper.
function wallPoints(b){if(b._wallParts===b.parts)return b._wallPoints||[];const out=[],st=.025;b._wallParts=b.parts;
  for(const p of b.parts||[]){if(!p.kind.startsWith('hopper'))continue;const width=p.x1-p.x0,height=p.y1-p.y0,vertical=height>width,length=vertical?height:width,n=Math.max(1,Math.ceil(length/st)),r=Math.min(width,height)/2;
    for(let i=0;i<=n;i++)out.push([vertical?(p.x0+p.x1)/2:p.x0+width*i/n,vertical?p.y0+height*i/n:(p.y0+p.y1)/2,p.z0,p.z1,r]);}
  b._wallPoints=out;return out;}
// A linear boundary plane reaches its minimum at a shape corner, so these need no dense sampling.
function outlinePoints(b){if(b._outlinePoints&&b._outlineParts===b.parts)return b._outlinePoints;const out=[[b.hx,b.hy],[-b.hx,b.hy],[-b.hx,-b.hy],[b.hx,-b.hy]],keys=new Set(out.map(p=>p.join(',')));b._outlineParts=b.parts;
  for(const p of b.parts||[])for(const x of [p.x0,p.x1])for(const y of [p.y0,p.y1]){if(Math.abs(x)<=b.hx&&Math.abs(y)<=b.hy)continue;const key=x+','+y;if(!keys.has(key)){keys.add(key);out.push([x,y]);}}b._outlinePoints=out;return out;}
const SHAPE_A={},SHAPE_B={},MANIFOLD={};
function shapePose(b,p,c,s,out){const x=(p.x0+p.x1)/2,y=(p.y0+p.y1)/2,hx=(p.x1-p.x0)/2,hy=(p.y1-p.y0)/2,sp=Math.sin(b.pitch||0),sr=Math.sin(b.roll||0),dz=Math.abs(sp)*hx+Math.abs(sr)*hy;
  out.x=b.x+x*c-y*s;out.y=b.y+x*s+y*c;out.hx=hx;out.hy=hy;out.c=c;out.s=s;out.ex=Math.abs(c)*hx+Math.abs(s)*hy;out.ey=Math.abs(s)*hx+Math.abs(c)*hy;out.z0=(b.tz||0)+p.z0+x*sp+y*sr-dz;out.z1=(b.tz||0)+p.z1+x*sp+y*sr+dz;return out;}
// Clip the incident face to the reference face's side planes and then to its contact plane.
function point(A,B,nx,ny,axis,out){const ref=axis<2?A:B,inc=axis<2?B:A,ox=axis<2?-nx:nx,oy=axis<2?-ny:ny,tx=axis%2===0?-ref.s:ref.c,ty=axis%2===0?ref.c:ref.s,hn=axis%2===0?ref.hx:ref.hy,ht=axis%2===0?ref.hy:ref.hx,fcx=ref.x+ox*hn,fcy=ref.y+oy*hn;
  const dotX=ox*inc.c+oy*inc.s,dotY=-ox*inc.s+oy*inc.c,useX=Math.abs(dotX)>=Math.abs(dotY),sign=(useX?dotX:dotY)>=0?-1:1,ix=(useX?inc.c:-inc.s)*sign,iy=(useX?inc.s:inc.c)*sign,inh=useX?inc.hx:inc.hy,ith=useX?inc.hy:inc.hx,itx=useX?-inc.s:inc.c,ity=useX?inc.c:inc.s;
  const cx=inc.x+ix*inh,cy=inc.y+iy*inh,x0=cx-itx*ith,y0=cy-ity*ith,dx=2*itx*ith,dy=2*ity*ith;
  let lo=0,hi=1;const v0=(x0-fcx)*tx+(y0-fcy)*ty,dv=dx*tx+dy*ty;
  if(Math.abs(dv)<EPS){if(Math.abs(v0)>ht+EPS){out.px=(A.x+B.x)/2;out.py=(A.y+B.y)/2;return out;}}
  else{const a=(-ht-v0)/dv,b=(ht-v0)/dv;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
  const sep=(x0-fcx)*ox+(y0-fcy)*oy,ds=dx*ox+dy*oy;
  if(Math.abs(ds)>EPS){const t=-sep/ds;if(ds>0)hi=Math.min(hi,t);else lo=Math.max(lo,t);}
  if(lo>hi+EPS){out.px=fcx;out.py=fcy;return out;}const u=(clamp(lo,0,1)+clamp(hi,0,1))/2,x=x0+dx*u,y=y0+dy*u,d=(x-fcx)*ox+(y-fcy)*oy;
  out.px=x-ox*d*.5;out.py=y-oy*d*.5;return out;
}
function contact(a,pa,b,pb,angles){const ca=angles?angles[0]:Math.cos(a.th||0),sa=angles?angles[1]:Math.sin(a.th||0),cb=angles?angles[2]:Math.cos(b.th||0),sb=angles?angles[3]:Math.sin(b.th||0),A=shapePose(a,pa,ca,sa,SHAPE_A),B=shapePose(b,pb,cb,sb,SHAPE_B);
  return contactShapes(a,pa,b,pb,A,B);
}
// Prepared poses are shared across the component pairs; the broadphase is exact and cannot remove a SAT contact.
function contactShapes(a,pa,b,pb,A,B,result){const ca=A.c,sa=A.s,cb=B.c,sb=B.s;
  if(A.x+A.ex<=B.x-B.ex-EPS||B.x+B.ex<=A.x-A.ex-EPS||A.y+A.ey<=B.y-B.ey-EPS||B.y+B.ey<=A.y-A.ey-EPS)return null;
  if(A.z1<=B.z0+EPS||B.z1<=A.z0+EPS)return null;
  const dx=A.x-B.x,dy=A.y-B.y;let pen=Infinity,nx=0,ny=0,axis=0;
  for(let k=0;k<4;k++){const x=k===0?ca:k===1?-sa:k===2?cb:-sb,y=k===0?sa:k===1?ca:k===2?sb:cb,d=dx*x+dy*y,ra=A.hx*Math.abs(ca*x+sa*y)+A.hy*Math.abs(-sa*x+ca*y),rb=B.hx*Math.abs(cb*x+sb*y)+B.hy*Math.abs(-sb*x+cb*y),overlap=ra+rb-Math.abs(d);
    if(overlap<=EPS)return null;if(overlap<pen-EPS){const rv=(a.vx||0)-(b.vx||0),rvy=(a.vy||0)-(b.vy||0),sg=Math.abs(d)>EPS?(d>0?1:-1):(rv*x+rvy*y>EPS?-1:1);pen=overlap;nx=x*sg;ny=y*sg;axis=k;}}
  const out=result||{};out.pen=pen;out.nx=nx;out.ny=ny;out.aPart=pa.kind;out.bPart=pb.kind;out.aWeak=weakPart(pa);out.bWeak=weakPart(pb);return point(A,B,nx,ny,axis,out);
}
// n points from b to a. An exposed intake pushes its own chassis back, not the other robot.
function solve(a,b,c,options){options=options||{};
  const kin=!!options.kinematicB,weak=c.aWeak||c.bWeak;
  let lockA=!!c.bWeak&&!c.aWeak,lockB=kin||!!c.aWeak&&!c.bWeak;
  const aw=a.w||0,bw=kin?(b.netW??b.w??0):(b.w||0),bvX=kin?(b.netVx??b.vx??0):(b.vx||0),bvY=kin?(b.netVy??b.vy??0):(b.vy||0);
  if(c.aWeak&&c.bWeak){
    // When two intakes meet, a stationary or retreating robot does not get shoved by the advancing one.
    const va=((a.vx||0)-aw*(c.py-a.y))*c.nx+((a.vy||0)+aw*(c.px-a.x))*c.ny;
    const vb=(bvX-bw*(c.py-b.y))*c.nx+(bvY+bw*(c.px-b.x))*c.ny;
    if(va>=0&&vb>0)lockA=true;
    if(vb<=0&&va<0)lockB=true;
  }
  if(lockA&&lockB)return 0;
  const ia=lockA?0:1/a.m,ib=lockB?0:1/b.m,Ia=lockA||!a.I?0:1/a.I,Ib=lockB||!b.I?0:1/b.I,sum=ia+ib;
  const pen=Math.max(0,c.pen-1e-6),wa=ia/sum,wb=ib/sum;
  if(!lockA){a.x+=c.nx*pen*wa;a.y+=c.ny*pen*wa;}
  if(!lockB){b.x-=c.nx*pen*wb;b.y-=c.ny*pen*wb;}
  if(options.positionOnly)return 0;
  const ax=c.px-a.x,ay=c.py-a.y,bx=c.px-b.x,by=c.py-b.y,vx=(a.vx||0)-aw*ay-bvX+bw*by,vy=(a.vy||0)+aw*ax-bvY-bw*bx,vn=vx*c.nx+vy*c.ny;
  if(vn>=0)return 0;
  const an=ax*c.ny-ay*c.nx,bn=bx*c.ny-by*c.nx,j=-(1+(weak?0:options.restitution??.15))*vn/(sum+an*an*Ia+bn*bn*Ib);
  const tx=-c.ny,ty=c.nx,at=ax*ty-ay*tx,bt=bx*ty-by*tx,mu=weak?0:options.friction??.5;
  const jt=clamp(-(vx*tx+vy*ty)/(sum+at*at*Ia+bt*bt*Ib),-mu*j,mu*j),jx=j*c.nx+jt*tx,jy=j*c.ny+jt*ty;
  if(!lockA){a.vx=(a.vx||0)+jx*ia;a.vy=(a.vy||0)+jy*ia;if(Ia)a.w=(a.w||0)+(ax*jy-ay*jx)*Ia;}
  if(!lockB){b.vx=(b.vx||0)-jx*ib;b.vy=(b.vy||0)-jy*ib;if(Ib)b.w=(b.w||0)-(bx*jy-by*jx)*Ib;}
  return j;
}
// Position corrections translate cached shapes; rotations/terrain/geometry rebuild only their local offsets.
function prepared(b){let C=b._contactWorld;if(!C)C=b._contactWorld={shapes:[]};
  let parts=b.parts;if(!parts){const P=C.fallback||(C.fallback=rect('bumper',0,0,0,0,0,.55));P.x0=-b.hx;P.x1=b.hx;P.y0=-b.hy;P.y1=b.hy;parts=C.fallbackList||(C.fallbackList=[P]);}
  const th=b.th||0,pitch=b.pitch||0,roll=b.roll||0,tz=b.tz||0,changed=C.parts!==parts||C.th!==th||C.pitch!==pitch||C.roll!==roll||C.tz!==tz;
  if(changed){C.parts=parts;C.th=th;C.pitch=pitch;C.roll=roll;C.tz=tz;C.c=Math.cos(th);C.s=Math.sin(th);}
  for(let i=0;i<parts.length;i++){const p=parts[i],q=C.shapes[i]||(C.shapes[i]={});
    if(changed||q.x0!==p.x0||q.x1!==p.x1||q.y0!==p.y0||q.y1!==p.y1||q.lo!==p.z0||q.hi!==p.z1){shapePose(b,p,C.c,C.s,q);q.ox=q.x-b.x;q.oy=q.y-b.y;q.x0=p.x0;q.x1=p.x1;q.y0=p.y0;q.y1=p.y1;q.lo=p.z0;q.hi=p.z1;}
    q.x=b.x+q.ox;q.y=b.y+q.oy;}
  C.shapes.length=parts.length;return C;
}
function collide(a,b,options){const ar=a.contactReach||Math.hypot(a.hx,a.hy),br=b.contactReach||Math.hypot(b.hx,b.hy),dx=a.x-b.x,dy=a.y-b.y;if(dx*dx+dy*dy>(ar+br)**2)return 0;
  const Ac=prepared(a),Bc=prepared(b),A=Ac.parts,B=Bc.parts;let impulse=0;
  for(let it=0;it<(options?.iterations??2);it++)for(let i=0;i<A.length;i++)for(let j=0;j<B.length;j++){const pa=A[i],pb=B[j],ap=Ac.shapes[i],bp=Bc.shapes[j];ap.x=a.x+ap.ox;ap.y=a.y+ap.oy;bp.x=b.x+bp.ox;bp.y=b.y+bp.oy;
    const c=contactShapes(a,pa,b,pb,ap,bp,MANIFOLD);if(c)impulse=Math.max(impulse,solve(a,b,c,options));}return impulse;
}
G.RobotContacts={update,contact,solve,collide,rect,wallPoints,outlinePoints};
})(globalThis);
