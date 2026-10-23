// orthographic point projections of GLBs (for eyeballing how parts line up). usage: proj.mjs out.png view file[:map] ...
// view = xy | xz | zy ; map = 'zup' converts an Onshape Z-up export to the Y-up frame with (x, z-0.101, -y)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const [out,view,...files]=process.argv.slice(2);const N=600,img=new Uint8Array(N*N*3).fill(255);const cols=[[30,30,30],[220,40,40],[40,90,220],[30,160,60]];
const ax={xy:[0,1],xz:[0,2],zy:[2,1]}[view];let lo=(process.env.LO||"-0.5,-0.15,-0.5").split(",").map(Number),sc=N/(+(process.env.SPAN||1.0));
for(let fi=0;fi<files.length;fi++){const [f,map]=files[fi].split(':');const doc=await io.read(f);const t=[0,0,0];
  for(const n of doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const w=n.getWorldMatrix();for(const p of m.listPrimitives()){const a=p.getAttribute('POSITION');for(let i=0;i<a.getCount();i+=2){a.getElement(i,t);let v=[w[0]*t[0]+w[4]*t[1]+w[8]*t[2]+w[12],w[1]*t[0]+w[5]*t[1]+w[9]*t[2]+w[13],w[2]*t[0]+w[6]*t[1]+w[10]*t[2]+w[14]];
    if(map==='zup')v=[v[0],v[2]-0.101,-v[1]];const u=Math.floor((v[ax[0]]-lo[ax[0]])*sc),vv=N-1-Math.floor((v[ax[1]]-lo[ax[1]])*sc);if(u>=0&&u<N&&vv>=0&&vv<N){const k=(vv*N+u)*3;img[k]=cols[fi][0];img[k+1]=cols[fi][1];img[k+2]=cols[fi][2];}}}}}
fs.writeFileSync(out+'.ppm',Buffer.concat([Buffer.from(`P6 ${N} ${N} 255\n`),Buffer.from(img)]));
