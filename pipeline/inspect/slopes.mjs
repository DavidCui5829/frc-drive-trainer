// List large sloped plates (ramps) in a robot export: connected parts whose area-weighted normal is tilted 15-75° from
// vertical. Usage: node inspect/slopes.mjs ../cad/robots/5829 [model.glb]
import { io, cfgMatrix, tris } from '../robot_common.mjs';
import { MeshoptDecoder } from 'meshoptimizer';import fs from 'fs';await MeshoptDecoder.ready;io.registerDependencies({'meshopt.decoder':MeshoptDecoder});
const dir=process.argv[2];const cfg=JSON.parse(fs.readFileSync(dir+'/config.json'));const M=cfgMatrix(cfg.rotations,cfg.position);
const d=await io.read(dir+'/'+(process.argv[3]||'model.glb'));const out=[];
for(const {V,ix,mat} of tris(d,M)){const col=mat?mat.getBaseColorFactor():[0.5,0.5,0.5,1];const nv=V.length/3,rep=new Int32Array(nv),key=new Map();
  for(let i=0;i<nv;i++){const k=Math.round(V[i*3]*1e4)+','+Math.round(V[i*3+1]*1e4)+','+Math.round(V[i*3+2]*1e4);if(!key.has(k))key.set(k,i);rep[i]=key.get(k);}
  const par=new Int32Array(nv).map((_,i)=>i);const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;};const n=ix?ix.length:nv;
  for(let t=0;t<n;t+=3){const a=rep[ix?ix[t]:t],b=rep[ix?ix[t+1]:t+1],c=rep[ix?ix[t+2]:t+2];par[f(a)]=f(b);par[f(b)]=f(c);}
  const st=new Map();for(let t=0;t<n;t+=3){const a=ix?ix[t]:t,b=ix?ix[t+1]:t+1,c=ix?ix[t+2]:t+2,r=f(rep[a]);
    const ux=V[b*3]-V[a*3],uy=V[b*3+1]-V[a*3+1],uz=V[b*3+2]-V[a*3+2],vx=V[c*3]-V[a*3],vy=V[c*3+1]-V[a*3+1],vz=V[c*3+2]-V[a*3+2];const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,A=Math.hypot(nx,ny,nz)/2;if(!A)continue;
    let q=st.get(r);if(!q){q={a:0,big:0,ny:0,lo:[9,9,9],hi:[-9,-9,-9]};st.set(r,q);}q.a+=A;const cy=Math.abs(ny)/(2*A);
    // the two big faces of a plate dominate: track the tilt of the largest-area direction
    if(cy>0.26&&cy<0.97){q.big+=A;q.ny+=A*cy;}
    for(const v of [a,b,c])for(let k=0;k<3;k++){q.lo[k]=Math.min(q.lo[k],V[v*3+k]);q.hi[k]=Math.max(q.hi[k],V[v*3+k]);}}
  for(const q of st.values())if(q.a>0.004&&q.big/q.a>0.6)out.push({col:col.slice(0,3).map(v=>+v.toFixed(2)),cm2:+(q.a*1e4).toFixed(0),tiltDeg:+(Math.acos(q.ny/q.big)*180/Math.PI).toFixed(0),lo:q.lo.map(v=>+v.toFixed(3)),hi:q.hi.map(v=>+v.toFixed(3))});}
for(const q of out.sort((a,b)=>b.cm2-a.cm2).slice(0,30))console.log(JSON.stringify(q));
