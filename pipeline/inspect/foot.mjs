import { io, cfgMatrix, tris } from '../robot_common.mjs';
import fs from 'fs';
const dir=process.argv[2];const cfg=JSON.parse(fs.readFileSync(dir+'/config.json'));const M=cfgMatrix(cfg.rotations,cfg.position);
const src=await io.read(dir+'/model.glb');const R=0.02,N=50,occ=new Uint8Array(N*N);let lo=[9,9],hi=[-9,-9];
for(const {V,ix} of tris(src,M)){const n=ix?ix.length:V.length/3;for(let f=0;f<n;f+=3){const id=[ix?ix[f]:f,ix?ix[f+1]:f+1,ix?ix[f+2]:f+2];const P=id.map(q=>[V[q*3],V[q*3+1],V[q*3+2]]);
  const k=12;for(let a=0;a<=k;a++)for(let b=0;b<=k-a;b++){const u=a/k,v=b/k,w=1-u-v;const x=P[0][0]*w+P[1][0]*u+P[2][0]*v,y=P[0][1]*w+P[1][1]*u+P[2][1]*v,z=P[0][2]*w+P[1][2]*u+P[2][2]*v;
    if(y<(+process.env.Y0||0.035)||y>(+process.env.Y1||0.17))continue;const i=Math.floor((x+0.5)/R),j=Math.floor((z+0.5)/R);if(i>=0&&j>=0&&i<N&&j<N){occ[j*N+i]=1;lo=[Math.min(lo[0],x),Math.min(lo[1],z)];hi=[Math.max(hi[0],x),Math.max(hi[1],z)];}}}}
console.log('bumper-height extents x',lo[0].toFixed(3),hi[0].toFixed(3),'right/left (three z)',lo[1].toFixed(3),hi[1].toFixed(3));
let s='';for(let j=0;j<N;j++){let r='';for(let i=0;i<N;i++)r+=occ[j*N+i]?'#':'.';s+=r+'\n';}console.log(s);
