import { io, cfgMatrix, tris } from '../robot_common.mjs';
import fs from 'fs';
const dir=process.argv[2];const cfg=JSON.parse(fs.readFileSync(dir+'/config.json'));const M=cfgMatrix(cfg.rotations,cfg.position);
const cc=cfg.components[1];const pAS=[cfg.position[0]-cc.zeroedPosition[0],cfg.position[1]-cc.zeroedPosition[1],cfg.position[2]-cc.zeroedPosition[2]];const piv=[pAS[0],pAS[2],-pAS[1]];
const d=await io.read(dir+'/model_1.glb');const a=-150*Math.PI/180,co=Math.cos(a),si=Math.sin(a);const bands={};let lo=[9,9,9],hi=[-9,-9,-9];
for(const {V} of tris(d,M))for(let i=0;i<V.length;i+=3){const x=V[i]-piv[0],y=V[i+1]-piv[1];const xr=piv[0]+x*co-y*si,yr=piv[1]+x*si+y*co,z=V[i+2];
  const b=Math.floor(yr/0.05)*5;bands[b]=Math.max(bands[b]??-9,xr);lo=[Math.min(lo[0],xr),Math.min(lo[1],yr),Math.min(lo[2],z)];hi=[Math.max(hi[0],xr),Math.max(hi[1],yr),Math.max(hi[2],z)];}
console.log('deployed intake bbox',lo.map(v=>v.toFixed(3)),hi.map(v=>v.toFixed(3)));
console.log('max x by height band (cm):',Object.keys(bands).map(Number).sort((a,b)=>a-b).map(k=>k+':'+bands[k].toFixed(3)).join(' '));
