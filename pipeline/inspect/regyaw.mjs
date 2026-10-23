import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const [partPath, compPath] = process.argv.slice(2);
async function verts(p){const doc=await io.read(p);const out=[];const t=[0,0,0];for(const n of doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const w=n.getWorldMatrix();for(const pr of m.listPrimitives()){const a=pr.getAttribute('POSITION');for(let i=0;i<a.getCount();i++){a.getElement(i,t);out.push([w[0]*t[0]+w[4]*t[1]+w[8]*t[2]+w[12],w[1]*t[0]+w[5]*t[1]+w[9]*t[2]+w[13],w[2]*t[0]+w[6]*t[1]+w[10]*t[2]+w[14]]);}}}return out;}
const P0=await verts(partPath), C=await verts(compPath);
const H=0.004,grid=new Map();const kf=(ix,iy,iz)=>((ix*73856093)^(iy*19349663)^(iz*83492791));
for(const p of C){const k=kf(Math.floor(p[0]/H),Math.floor(p[1]/H),Math.floor(p[2]/H));let a=grid.get(k);if(!a){a=[];grid.set(k,a);}a.push(p);}
function nn(p,r){let best=null,bd=r*r;const n=Math.ceil(r/H);const ix=Math.floor(p[0]/H),iy=Math.floor(p[1]/H),iz=Math.floor(p[2]/H);for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)for(let c=-n;c<=n;c++){const arr=grid.get(kf(ix+a,iy+b,iz+c));if(!arr)continue;for(const q of arr){const d=(q[0]-p[0])**2+(q[1]-p[1])**2+(q[2]-p[2])**2;if(d<bd){bd=d;best=q;}}}return best;}
const step=Math.max(1,Math.floor(P0.length/1500));const S=[];for(let i=0;i<P0.length;i+=step)S.push(P0[i]);
// Z-up part onto a Y-up component: (x, z, -y) then a yaw about the vertical axis, searched every 3 deg
const rots=[];for(let deg=0;deg<360;deg+=3){const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);rots.push({deg,M:[[c,s,0],[0,0,1],[-s,c,0]]});}
// rows: model_x = c*x + s*y, model_y = z, model_z = -s*x + c*y  (equals (x,z,-y) rotated by yaw)
const cb=pts=>{const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of pts)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}return {lo,hi};};
const Cb=cb(C);const res=[];
for(const {deg,M} of rots){const R=S.map(p=>[0,1,2].map(r=>M[r][0]*p[0]+M[r][1]*p[1]+M[r][2]*p[2]));const Rb=cb(R);let best={sc:0};
  for(const anc of [[0.5,0,0.5],[0.5,1,0.5],[0,1,0],[1,1,1],[0,1,1],[1,1,0]]){let t=[0,1,2].map(k=>{const cc=Cb.lo[k]+(Cb.hi[k]-Cb.lo[k])*anc[k],rr=Rb.lo[k]+(Rb.hi[k]-Rb.lo[k])*anc[k];return cc-rr;});
    for(const r of [0.03,0.015,0.008,0.004]){for(let it=0;it<2;it++){let d=[0,0,0],n=0;for(const p of R){const q=[p[0]+t[0],p[1]+t[1],p[2]+t[2]];const m=nn(q,r);if(m){for(let k=0;k<3;k++)d[k]+=m[k]-q[k];n++;}}if(n<10)break;for(let k=0;k<3;k++)t[k]+=d[k]/n;}}
    let sc=0;for(const p of R)if(nn([p[0]+t[0],p[1]+t[1],p[2]+t[2]],0.003))sc++;sc/=R.length;if(sc>best.sc)best={sc,t};}
  res.push({M:deg,sc:best.sc,t:best.t});}
res.sort((a,b)=>b.sc-a.sc);for(const r of res.slice(0,4))console.log(r.sc.toFixed(3),JSON.stringify(r.M),r.t&&r.t.map(v=>v.toFixed(4)).join(','));
