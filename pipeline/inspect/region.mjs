// Parts of a robot export whose bounding box overlaps a region. Usage: node inspect/region.mjs dir file x0 x1 y0 y1 z0 z1 [minCm2]
import { io, cfgMatrix, tris } from '../robot_common.mjs';
import { MeshoptDecoder } from 'meshoptimizer';import fs from 'fs';await MeshoptDecoder.ready;io.registerDependencies({'meshopt.decoder':MeshoptDecoder});
const [dir,file,...R]=process.argv.slice(2);const [x0,x1,y0,y1,z0,z1,minA]=R.map(Number);const cfg=JSON.parse(fs.readFileSync(dir+'/config.json'));const M=cfgMatrix(cfg.rotations,cfg.position);
const d=await io.read(dir+'/'+file);const out=[];
for(const {V,ix,mat} of tris(d,M)){const col=mat?mat.getBaseColorFactor():[0.5,0.5,0.5,1];const nv=V.length/3,rep=new Int32Array(nv),key=new Map();
  for(let i=0;i<nv;i++){const k=Math.round(V[i*3]*1e4)+','+Math.round(V[i*3+1]*1e4)+','+Math.round(V[i*3+2]*1e4);if(!key.has(k))key.set(k,i);rep[i]=key.get(k);}
  const par=new Int32Array(nv).map((_,i)=>i);const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;};const n=ix?ix.length:nv;
  for(let t=0;t<n;t+=3){const a=rep[ix?ix[t]:t],b=rep[ix?ix[t+1]:t+1],c=rep[ix?ix[t+2]:t+2];par[f(a)]=f(b);par[f(b)]=f(c);}
  const st=new Map();for(let t=0;t<n;t+=3){const a=ix?ix[t]:t,b=ix?ix[t+1]:t+1,c=ix?ix[t+2]:t+2,r=f(rep[a]);
    const ux=V[b*3]-V[a*3],uy=V[b*3+1]-V[a*3+1],uz=V[b*3+2]-V[a*3+2],vx=V[c*3]-V[a*3],vy=V[c*3+1]-V[a*3+1],vz=V[c*3+2]-V[a*3+2];const A=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2;
    let q=st.get(r);if(!q){q={a:0,lo:[9,9,9],hi:[-9,-9,-9]};st.set(r,q);}q.a+=A;for(const v of [a,b,c])for(let k=0;k<3;k++){q.lo[k]=Math.min(q.lo[k],V[v*3+k]);q.hi[k]=Math.max(q.hi[k],V[v*3+k]);}}
  for(const q of st.values())if(q.a*1e4>=(minA||20)&&q.hi[0]>=x0&&q.lo[0]<=x1&&q.hi[1]>=y0&&q.lo[1]<=y1&&q.hi[2]>=z0&&q.lo[2]<=z1)out.push({col:col.slice(0,3).map(v=>+v.toFixed(2)),cm2:+(q.a*1e4).toFixed(0),lo:q.lo.map(v=>+v.toFixed(3)),hi:q.hi.map(v=>+v.toFixed(3))});}
for(const q of out.sort((a,b)=>b.cm2-a.cm2).slice(0,+process.env.N||40))console.log(JSON.stringify(q));
