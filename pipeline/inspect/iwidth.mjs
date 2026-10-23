import { io, cfgMatrix, tris } from '../robot_common.mjs';
import fs from 'fs';
const dir=process.argv[2],ci=+process.argv[3];const cfg=JSON.parse(fs.readFileSync(dir+'/config.json'));const M=cfgMatrix(cfg.rotations,cfg.position);
const d=await io.read(dir+'/model_'+ci+'.glb');const bands={};
for(const {V} of tris(d,M))for(let i=0;i<V.length;i+=3){const x=V[i],y=V[i+1],z=V[i+2];const b=Math.round(x/0.04)*4;const e=bands[b]||(bands[b]=[9,-9,9,-9]);e[0]=Math.min(e[0],z);e[1]=Math.max(e[1],z);e[2]=Math.min(e[2],y);e[3]=Math.max(e[3],y);}
console.log('comp',ci,'z-range (lateral) and y-range (height) per x band (cm):');for(const k of Object.keys(bands).map(Number).sort((a,b)=>a-b))console.log(k,bands[k].map(v=>v.toFixed(3)).join(' '));
