import { io, cfgMatrix, tris } from '../robot_common.mjs';
import fs from 'fs';
const dir=process.argv[2];const cfg=JSON.parse(fs.readFileSync(dir+'/config.json'));
const M=cfgMatrix(cfg.rotations,cfg.position);
const doc=await io.read(dir+'/model.glb');
const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];const floorPts=[];
for(const {V} of tris(doc,M)){for(let i=0;i<V.length;i+=3){for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],V[i+k]);hi[k]=Math.max(hi[k],V[i+k]);}if(V[i+1]<0.008)floorPts.push([V[i],V[i+2]]);}}
console.log(cfg.name,'bounds x',lo[0].toFixed(3),hi[0].toFixed(3),'y',lo[1].toFixed(3),hi[1].toFixed(3),'z',lo[2].toFixed(3),hi[2].toFixed(3));
// cluster floor points into quadrants
const q={};for(const [x,z] of floorPts){const k=(x>0?'F':'B')+(z<0?'L':'R');(q[k]??=[]).push([x,z]);}
const mods={};for(const [k,pts] of Object.entries(q)){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const [x,z] of pts){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}mods[k]={x:+((x0+x1)/2).toFixed(4),z:+((z0+z1)/2).toFixed(4),n:pts.length,spanX:+(x1-x0).toFixed(3),spanZ:+(z1-z0).toFixed(3)};}
console.log('floor contacts (wheel bottoms) per quadrant',JSON.stringify(mods));
// lowest non-wheel geometry: points with y<0.12 that are farther than 0.09 from any module center (belly / frame / bumpers)
let belly=1e9,bump=1e9;const mc=Object.values(mods);
for(const {V} of tris(doc,M))for(let i=0;i<V.length;i+=3){const x=V[i],y=V[i+1],z=V[i+2];if(y>0.2)continue;let near=false;for(const m of mc)if(Math.hypot(x-m.x,z-m.z)<0.09)near=true;if(near)continue;
  const outer=Math.abs(x)>Math.max(...mc.map(m=>Math.abs(m.x)))+0.07||Math.abs(z)>Math.max(...mc.map(m=>Math.abs(m.z)))+0.07;if(outer)bump=Math.min(bump,y);else belly=Math.min(belly,y);}
console.log('lowest inner (belly/frame) y',belly.toFixed(4),'lowest outer (bumper) y',bump.toFixed(4));
for(let c=0;c<cfg.components.length;c++){const cc=cfg.components[c];const piv=[cfg.position[0]-cc.zeroedPosition[0],cfg.position[1]-cc.zeroedPosition[1],cfg.position[2]-cc.zeroedPosition[2]];
  const d=await io.read(dir+'/model_'+c+'.glb');const l2=[1e9,1e9,1e9],h2=[-1e9,-1e9,-1e9];let n=0;for(const {V} of tris(d,M)){for(let i=0;i<V.length;i+=3)for(let k=0;k<3;k++){l2[k]=Math.min(l2[k],V[i+k]);h2[k]=Math.max(h2[k],V[i+k]);}n+=V.length/3;}
  console.log('component',c,'pivot (AS x fwd,y left,z up)',piv.map(v=>+v.toFixed(4)),'-> three',[piv[0],piv[2],-piv[1]].map(v=>+v.toFixed(4)),'bounds x',l2[0].toFixed(3),h2[0].toFixed(3),'y',l2[1].toFixed(3),h2[1].toFixed(3),'z',l2[2].toFixed(3),h2[2].toFixed(3),'verts',n);}
