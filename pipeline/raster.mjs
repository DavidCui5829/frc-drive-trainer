import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import fs from 'fs';
import { parseArgs, game, gridFrom } from './field_games.mjs';
// usage: node raster.mjs <field.glb> <perimeter.glb | -> <outdir> [--game rebuilt|...] [--res m --x0 m --y0 m --nx n --ny n]
const {pos:ARGS,opt:OPT}=parseArgs(process.argv.slice(2));const G=game(OPT.game);const GRID=gridFrom(G,OPT);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const RES=GRID.res,X0=GRID.x0,Y0=GRID.y0,NX=GRID.nx,NY=GRID.ny;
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
// world-space bbox of a mesh node (for game rules that classify parts by where they are)
function nodeBBox(mesh,w){const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(const p of mesh.listPrimitives()){const a=p.getAttribute('POSITION');for(let i=0;i<a.getCount();i++){a.getElement(i,t);for(let k=0;k<3;k++){const v=w[k]*t[0]+w[4+k]*t[1]+w[8+k]*t[2]+w[12+k];if(v<mn[k])mn[k]=v;if(v>mx[k])mx[k]=v;}}}return {mn,mx};}
async function proc(file,filter){const doc=await io.read(file);const top=doc.getRoot().listScenes()[0].listChildren();let n=0;
  for(const g of top)for(const el of g.listChildren()){const nm=el.getName().replace(/^occurrence of /,'');const kind0=filter(nm);if(!kind0)continue;
    el.traverse(c=>{if(!c.getMesh())return;const w=c.getWorldMatrix();const kind=partKind(c.getName(),kind0,{el:nm,bbox:()=>nodeBBox(c.getMesh(),w)});if(!kind)return;for(const p of c.getMesh().listPrimitives()){const pa=p.getAttribute('POSITION');const ix=p.getIndices();const cnt=ix?ix.getCount():pa.getCount();
      const V=new Float32Array(pa.getCount()*3);for(let i=0;i<pa.getCount();i++){pa.getElement(i,t);for(let k=0;k<3;k++)V[i*3+k]=w[k]*t[0]+w[4+k]*t[1]+w[8+k]*t[2]+w[12+k];}
      for(let f=0;f<cnt;f+=3){const ia=ix?ix.getScalar(f):f,ib=ix?ix.getScalar(f+1):f+1,ic=ix?ix.getScalar(f+2):f+2;const a=[V[ia*3],V[ia*3+1],V[ia*3+2]],b=[V[ib*3],V[ib*3+1],V[ib*3+2]],c2=[V[ic*3],V[ic*3+1],V[ic*3+2]];n++;
        const zmin=Math.min(a[2],b[2],c2[2]),zmax=Math.max(a[2],b[2],c2[2]);
        if(kind==='plate'){rasterTri(a,b,c2,(k,z)=>{z=Math.min(z,0.006);if(z>bump[k])bump[k]=z;});continue;}
        if(kind==='bump'||kind==='depot'){if(zmax<0.4)rasterTri(a,b,c2,(k,z)=>{if(z>bump[k])bump[k]=z;});}
        else if(zmax>=ZLO&&zmin<=2.0){const zl=Math.max(ZLO,zmin);rasterTri(a,b,c2,(k,z)=>{const zz=Math.max(zl,Math.min(z,zmax));if(zz<minz[k])minz[k]=zz;if(zz>maxz[k])maxz[k]=zz;if(zmin<=ZHI)occ[k]=1;});}
      }}});}
  console.log(file.split('/').pop(),'tris processed',n);}
const partKind=G.raster.partKind;
await proc(ARGS[0],G.raster.field);
if(ARGS[1]&&ARGS[1]!=='-')await proc(ARGS[1],G.raster.perim);
fs.writeFileSync(ARGS[2]+'/occ.bin',occ);fs.writeFileSync(ARGS[2]+'/minz.bin',Buffer.from(minz.buffer));fs.writeFileSync(ARGS[2]+'/bump.bin',Buffer.from(bump.buffer));fs.writeFileSync(ARGS[2]+'/maxz.bin',Buffer.from(maxz.buffer));
console.log('grid',NX,NY,'occupied cells',occ.reduce((a,b)=>a+b,0));
fs.writeFileSync(ARGS[2]+'/grid.json',JSON.stringify({res:RES,x0:X0,y0:Y0,nx:NX,ny:NY}));
if(G.raster.debug)G.raster.debug({bump,RES,X0,Y0,NX});
