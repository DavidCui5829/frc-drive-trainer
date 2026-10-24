// dump surface sample points of a GLB (world frame) as float32 xyz + uint16 group id, for registration in Python
// usage: node inspect/dumppts.mjs in.glb out.bin [step_m]   (group = top-level child index under the root node, names printed)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import fs from 'node:fs';
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'draco3d.decoder':await draco3d.createDecoderModule()});
const [inp,out,stepS]=process.argv.slice(2);const step=+stepS||0.004;
const doc=await io.read(inp);const root=doc.getRoot();
// group by the ancestor two levels below the scene root (e.g. floor > "short rollers 36 inside")
const scene=root.listScenes()[0];const tops=scene.listChildren();const groups=[];
const pts=[],gid=[];const t=[0,0,0];
function walk(n,g){const m=n.getMesh();if(m){const w=n.getWorldMatrix();for(const pr of m.listPrimitives()){const a=pr.getAttribute('POSITION');const ix=pr.getIndices();const V=[];for(let i=0;i<a.getCount();i++){a.getElement(i,t);V.push([w[0]*t[0]+w[4]*t[1]+w[8]*t[2]+w[12],w[1]*t[0]+w[5]*t[1]+w[9]*t[2]+w[13],w[2]*t[0]+w[6]*t[1]+w[10]*t[2]+w[14]]);}
    const nf=ix?ix.getCount():a.getCount();for(let f=0;f<nf;f+=3){const A=V[ix?ix.getScalar(f):f],B=V[ix?ix.getScalar(f+1):f+1],C=V[ix?ix.getScalar(f+2):f+2];
      const e=Math.max(Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]),Math.hypot(B[0]-C[0],B[1]-C[1],B[2]-C[2]),Math.hypot(C[0]-A[0],C[1]-A[1],C[2]-A[2]));const k=Math.max(1,Math.ceil(e/step));
      for(let i=0;i<=k;i++)for(let j=0;j<=k-i;j++){const u=i/k,v=j/k,w2=1-u-v;pts.push(u*A[0]+v*B[0]+w2*C[0],u*A[1]+v*B[1]+w2*C[1],u*A[2]+v*B[2]+w2*C[2]);gid.push(g);}}}}
  for(const c of n.listChildren())walk(c,g);}
for(const top of tops){const kids=top.listChildren();if(kids.length&&!top.getMesh()){for(const k of kids){groups.push(k.getName());walk(k,groups.length-1);}}else{groups.push(top.getName());walk(top,groups.length-1);}}
const n=gid.length;const buf=Buffer.alloc(4+n*14);buf.writeUInt32LE(n,0);for(let i=0;i<n;i++){buf.writeFloatLE(pts[i*3],4+i*12);buf.writeFloatLE(pts[i*3+1],8+i*12);buf.writeFloatLE(pts[i*3+2],12+i*12);}
for(let i=0;i<n;i++)buf.writeUInt16LE(gid[i],4+n*12+i*2);fs.writeFileSync(out,buf);
console.log(JSON.stringify({n,groups}));
