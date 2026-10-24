import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const RES=0.02,X0=-8.40,Y0=-4.20,NX=Math.round(16.8/RES),NY=Math.round(8.4/RES);
const occ=new Uint8Array(NX*NY), bump=new Float32Array(NX*NY), minz=new Float32Array(NX*NY).fill(9), maxz=new Float32Array(NX*NY).fill(-1);
const ZLO=0.006,ZHI=0.25;
const t=[0,0,0];
function rasterTri(a,b,c,fn){const minx=Math.max(0,Math.floor((Math.min(a[0],b[0],c[0])-X0)/RES)),maxx=Math.min(NX-1,Math.floor((Math.max(a[0],b[0],c[0])-X0)/RES)),miny=Math.max(0,Math.floor((Math.min(a[1],b[1],c[1])-Y0)/RES)),maxy=Math.min(NY-1,Math.floor((Math.max(a[1],b[1],c[1])-Y0)/RES));
  const d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if(Math.abs(d)<1e-12){ // degenerate in XY (vertical face): mark the cells along its footprint
    for(const [p,q] of [[a,b],[b,c],[c,a]]){const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/(RES*0.5))+1;for(let k=0;k<=n;k++){const s=k/n,x=p[0]+(q[0]-p[0])*s,y=p[1]+(q[1]-p[1])*s;const i=Math.floor((x-X0)/RES),j=Math.floor((y-Y0)/RES);if(i>=0&&i<NX&&j>=0&&j<NY)fn(j*NX+i,Math.max(p[2],q[2]));}}return;}
  for(let j=miny;j<=maxy;j++)for(let i=minx;i<=maxx;i++){const x=X0+(i+0.5)*RES,y=Y0+(j+0.5)*RES;const l1=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d,l2=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d,l3=1-l1-l2;
    const e=-0.02; if(l1>=e&&l2>=e&&l3>=e)fn(j*NX+i,l1*a[2]+l2*b[2]+l3*c[2]);}
  // thin triangles may miss cell centers: also stamp vertices
  for(const p of [a,b,c]){const i=Math.floor((p[0]-X0)/RES),j=Math.floor((p[1]-Y0)/RES);if(i>=0&&i<NX&&j>=0&&j<NY)fn(j*NX+i,p[2]);}}
async function proc(file,filter){const doc=await io.read(file);const top=doc.getRoot().listScenes()[0].listChildren();let n=0;
  for(const g of top)for(const el of g.listChildren()){const nm=el.getName().replace(/^occurrence of /,'');const kind0=filter(nm);if(!kind0)continue;
    el.traverse(c=>{if(!c.getMesh())return;const w=c.getWorldMatrix();const kind=partKind(c.getName(),kind0);if(!kind)return;for(const p of c.getMesh().listPrimitives()){const pa=p.getAttribute('POSITION');const ix=p.getIndices();const cnt=ix?ix.getCount():pa.getCount();
      const V=new Float32Array(pa.getCount()*3);for(let i=0;i<pa.getCount();i++){pa.getElement(i,t);for(let k=0;k<3;k++)V[i*3+k]=w[k]*t[0]+w[4+k]*t[1]+w[8+k]*t[2]+w[12+k];}
      for(let f=0;f<cnt;f+=3){const ia=ix?ix.getScalar(f):f,ib=ix?ix.getScalar(f+1):f+1,ic=ix?ix.getScalar(f+2):f+2;const a=[V[ia*3],V[ia*3+1],V[ia*3+2]],b=[V[ib*3],V[ib*3+1],V[ib*3+2]],c2=[V[ic*3],V[ic*3+1],V[ic*3+2]];n++;
        const zmin=Math.min(a[2],b[2],c2[2]),zmax=Math.max(a[2],b[2],c2[2]);
        if(kind==='plate'){rasterTri(a,b,c2,(k,z)=>{z=Math.min(z,0.006);if(z>bump[k])bump[k]=z;});continue;}
        if(kind==='bump'||kind==='depot'){if(zmax<0.4)rasterTri(a,b,c2,(k,z)=>{if(z>bump[k])bump[k]=z;});}
        else if(zmax>=ZLO&&zmin<=2.0){const zl=Math.max(ZLO,zmin);rasterTri(a,b,c2,(k,z)=>{const zz=Math.max(zl,Math.min(z,zmax));if(zz<minz[k])minz[k]=zz;if(zz>maxz[k])maxz[k]=zz;if(zmin<=ZHI)occ[k]=1;});}
      }}});}
  console.log(file.split('/').pop(),'tris processed',n);}
// per-part overrides: the TOWER BASE is a floor plate with 0.5-0.8 cm edges (manual 5.8), robots drive over it
// TOWER BASE: a thin floor plate (manual 5.8: 0.5-0.8 cm edges) that robots drive over; its brackets would read as 4-5 cm bumps,
// so it is rasterized as a plate capped at 6 mm. Hook tape on the carpet is ignored.
const partKind=(n,k)=>/Hook Tape/.test(n)?null:/Tower Base/.test(n)?'plate':k;
const field=n=>/Fuel|Carpet|Gaffer|Seaming|SCORING TABLE|Welded Perimeter/.test(n)?null:/Bump/.test(n)?'bump':/Depot/.test(n)?'depot':'solid';
await proc(process.argv[2],field);
await proc(process.argv[3],n=>'solid');
fs.writeFileSync(process.argv[4]+'/occ.bin',occ);fs.writeFileSync(process.argv[4]+'/minz.bin',Buffer.from(minz.buffer));fs.writeFileSync(process.argv[4]+'/bump.bin',Buffer.from(bump.buffer));fs.writeFileSync(process.argv[4]+'/maxz.bin',Buffer.from(maxz.buffer));
console.log('grid',NX,NY,'occupied cells',occ.reduce((a,b)=>a+b,0));
// bump profile across x at y=1.6 (center of +y bump at +x)
for(const yy of [1.6,0.7,2.6]){const j=Math.floor((yy-Y0)/RES);let s='';for(let x=2.9;x<=4.4;x+=0.05){const i=Math.floor((x-X0)/RES);s+=bump[j*NX+i].toFixed(3)+' ';}console.log('bump z along x @y='+yy+':',s);}
{const i=Math.floor((3.645-X0)/RES);let s='';for(let y=0.3;y<=3.0;y+=0.1){const j=Math.floor((y-Y0)/RES);s+=bump[j*NX+i].toFixed(3)+' ';}console.log('bump z along y @x=3.645:',s);}
