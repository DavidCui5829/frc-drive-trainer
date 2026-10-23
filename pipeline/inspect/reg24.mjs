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
const step=Math.max(1,Math.floor(P0.length/3000));const S=[];for(let i=0;i<P0.length;i+=step)S.push(P0[i]);
// 24 proper rotations as signed permutations with det +1
const perms=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];const rots=[];
for(const pm of perms)for(let sg=0;sg<8;sg++){const s=[sg&1?-1:1,sg&2?-1:1,sg&4?-1:1];const M=[[0,0,0],[0,0,0],[0,0,0]];for(let r=0;r<3;r++)M[r][pm[r]]=s[r];
  const det=M[0][0]*(M[1][1]*M[2][2]-M[1][2]*M[2][1])-M[0][1]*(M[1][0]*M[2][2]-M[1][2]*M[2][0])+M[0][2]*(M[1][0]*M[2][1]-M[1][1]*M[2][0]);if(det===1)rots.push(M);}
const cb=pts=>{const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of pts)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}return {lo,hi};};
const Cb=cb(C);const res=[];
for(const M of rots){const R=S.map(p=>[0,1,2].map(r=>M[r][0]*p[0]+M[r][1]*p[1]+M[r][2]*p[2]));const Rb=cb(R);
  // ICP translation-only, starting from several anchorings (bbox min/max per axis)
  let best={sc:0};
  for(const anc of [[0,0,0],[1,1,1],[0,1,0],[1,0,1],[0,0,1],[1,1,0],[0,1,1],[1,0,0]]){let t=[0,1,2].map(k=>anc[k]?Cb.hi[k]-Rb.hi[k]:Cb.lo[k]-Rb.lo[k]);
    for(const r of [0.03,0.015,0.008,0.004,0.002]){for(let it=0;it<3;it++){let d=[0,0,0],n=0;for(const p of R){const q=[p[0]+t[0],p[1]+t[1],p[2]+t[2]];const m=nn(q,r);if(m){for(let k=0;k<3;k++)d[k]+=m[k]-q[k];n++;}}if(n<10)break;for(let k=0;k<3;k++)t[k]+=d[k]/n;}}
    let sc=0;for(const p of R)if(nn([p[0]+t[0],p[1]+t[1],p[2]+t[2]],0.002))sc++;sc/=R.length;if(sc>best.sc)best={sc,t};}
  res.push({M,sc:best.sc,t:best.t});}
res.sort((a,b)=>b.sc-a.sc);for(const r of res.slice(0,4))console.log(r.sc.toFixed(3),JSON.stringify(r.M),r.t&&r.t.map(v=>v.toFixed(4)).join(','));
