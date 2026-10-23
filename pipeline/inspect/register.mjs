// register a separately exported part (Onshape frame, Z up) onto an AdvantageScope component export (Y up):
// start from (x, z - floor, -y) and refine yaw about the vertical axis + translation with nearest-neighbour ICP
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const [partPath, compPath, floorS] = process.argv.slice(2); const floor=+(floorS||0.101);
async function verts(p){const doc=await io.read(p);const out=[];const t=[0,0,0];for(const n of doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const w=n.getWorldMatrix();for(const pr of m.listPrimitives()){const a=pr.getAttribute('POSITION');for(let i=0;i<a.getCount();i++){a.getElement(i,t);out.push([w[0]*t[0]+w[4]*t[1]+w[8]*t[2]+w[12],w[1]*t[0]+w[5]*t[1]+w[9]*t[2]+w[13],w[2]*t[0]+w[6]*t[1]+w[10]*t[2]+w[14]]);}}}return out;}
const P0=await verts(partPath), C=await verts(compPath);
const H=0.004,grid=new Map();const key=(x,y,z)=>((Math.floor(x/H)*73856093)^(Math.floor(y/H)*19349663)^(Math.floor(z/H)*83492791));
for(const p of C){const k=key(...p);let a=grid.get(k);if(!a){a=[];grid.set(k,a);}a.push(p);}
function nn(p,r){let best=null,bd=r*r;const n=Math.ceil(r/H);const ix=Math.floor(p[0]/H),iy=Math.floor(p[1]/H),iz=Math.floor(p[2]/H);
  for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)for(let c=-n;c<=n;c++){const arr=grid.get(((ix+a)*73856093)^((iy+b)*19349663)^((iz+c)*83492791));if(!arr)continue;for(const q of arr){const d=(q[0]-p[0])**2+(q[1]-p[1])**2+(q[2]-p[2])**2;if(d<bd){bd=d;best=q;}}}return best;}
const step=Math.max(1,Math.floor(P0.length/6000));const S=[];for(let i=0;i<P0.length;i+=step)S.push(P0[i]);
let yaw=0,tx=0,ty=-floor,tz=0;const apply=(p)=>{const x=p[0],y=p[2],z=-p[1];const c=Math.cos(yaw),s=Math.sin(yaw);return [x*c+z*s+tx,y+ty,-x*s+z*c+tz];};
const score=(r)=>{let n=0;for(const p of S){if(nn(apply(p),r))n++;}return n/S.length;};
console.log('initial match within 2mm',score(0.002).toFixed(3),'within 1cm',score(0.01).toFixed(3));
for(const r of [0.04,0.03,0.02,0.012,0.008,0.005,0.003,0.002,0.002]){for(let it=0;it<4;it++){
  const A=[],B=[];for(const p of S){const q=apply(p);const m=nn(q,r);if(m){A.push(q);B.push(m);}}if(A.length<20)break;
  // yaw about vertical (y) + translation: 2D Procrustes in x-z, mean offset in y
  let ax=0,az=0,bx=0,bz=0,dy=0;for(let i=0;i<A.length;i++){ax+=A[i][0];az+=A[i][2];bx+=B[i][0];bz+=B[i][2];dy+=B[i][1]-A[i][1];}const n=A.length;ax/=n;az/=n;bx/=n;bz/=n;dy/=n;
  let sxx=0,sxz=0;for(let i=0;i<n;i++){const a1=A[i][0]-ax,a2=A[i][2]-az,b1=B[i][0]-bx,b2=B[i][2]-bz;sxx+=a1*b1+a2*b2;sxz+=a1*b2-a2*b1;}const d=-Math.atan2(sxz,sxx);
  // compose: rotate current by d about (ax,az), then shift to (bx,bz)
  const c=Math.cos(d),s=Math.sin(d);yaw+=d;const ntx=(tx-ax)*c+(tz-az)*s+bx,ntz=-(tx-ax)*s+(tz-az)*c+bz;tx=ntx;tz=ntz;ty+=dy;}}
console.log('yaw deg',(yaw*180/Math.PI).toFixed(3),'t',[tx,ty,tz].map(v=>v.toFixed(4)).join(','),'match within 2mm',score(0.002).toFixed(3),'within 5mm',score(0.005).toFixed(3));
