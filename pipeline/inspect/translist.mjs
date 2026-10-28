import { io, cfgMatrix, tris } from '/home/user/frc-drive-trainer/pipeline/robot_common.mjs';
import { MeshoptDecoder } from 'meshoptimizer';import fs from 'fs';await MeshoptDecoder.ready;io.registerDependencies({'meshopt.decoder':MeshoptDecoder});
const dir=process.argv[2];const cfg=JSON.parse(fs.readFileSync(dir+'/config.json'));const M=cfgMatrix(cfg.rotations,cfg.position);
for(const f of (process.argv[3]||'model.glb').split(',')){const d=await io.read(dir+'/'+f);const agg=new Map();
for(const {V,ix,mat} of tris(d,M)){const c=mat?mat.getBaseColorFactor():[0.5,0.5,0.5,1];const k=c.map(v=>v.toFixed(2)).join(',')+(mat&&mat.getAlphaMode()!=='OPAQUE'?' '+mat.getAlphaMode():'');let q=agg.get(k);if(!q){q={n:0,lo:[9,9,9],hi:[-9,-9,-9]};agg.set(k,q);}
  const n=ix?ix.length:V.length/3;q.n+=n/3;for(let i=0;i<V.length;i+=3)for(let j=0;j<3;j++){q.lo[j]=Math.min(q.lo[j],V[i+j]);q.hi[j]=Math.max(q.hi[j],V[i+j]);}}
console.log(f);for(const [k,q] of [...agg].sort((a,b)=>b[1].n-a[1].n))if(/BLEND|MASK/.test(k)||+k.split(',')[3]<0.99)console.log('  ',k,q.n,q.lo.map(v=>v.toFixed(2)).join(' '),'..',q.hi.map(v=>v.toFixed(2)).join(' '));}
