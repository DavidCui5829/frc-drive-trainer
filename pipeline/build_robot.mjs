import { Document } from '@gltf-transform/core';
import { io, cfgMatrix, tris } from './robot_common.mjs';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { MeshoptSimplifier as MS2 } from 'meshoptimizer-v1';
import { weldPrimitive, simplifyPrimitive, join, prune, quantize, meshopt } from '@gltf-transform/functions';
import fs from 'fs';
await MeshoptEncoder.ready;await MeshoptSimplifier.ready;await MS2.ready;
const [dir,outPath,metaJson]=process.argv.slice(2);const meta=JSON.parse(metaJson);
const ABS=+(process.env.ABS||0.0025);
const cfg=JSON.parse(fs.readFileSync(dir+'/config.json'));const M=cfgMatrix(cfg.rotations,cfg.position);
io.registerDependencies({'meshopt.encoder':MeshoptEncoder});
const src=await io.read(dir+'/model.glb');
// optional painted model (all components merged, same CAD frame): copy its colours onto our split geometry by nearest surface
import { MeshoptDecoder } from 'meshoptimizer';await MeshoptDecoder.ready;io.registerDependencies({'meshopt.decoder':MeshoptDecoder});
let paintLookup=null;
if(process.env.PAINT){const pd=await io.read(process.env.PAINT);const C=[],CI=[],colList=[],colIdx=new Map();
  for(const {V,ix,mat} of tris(pd,M)){const c=mat?mat.getBaseColorFactor():[0.5,0.5,0.5,1];const k=c.map(v=>v.toFixed(3)).join(',');let ci=colIdx.get(k);if(ci===undefined){ci=colList.length;colList.push(c);colIdx.set(k,ci);}
    const n=ix?ix.length:V.length/3;for(let f=0;f<n;f+=3){const a=(ix?ix[f]:f)*3,b=(ix?ix[f+1]:f+1)*3,c2=(ix?ix[f+2]:f+2)*3;C.push((V[a]+V[b]+V[c2])/3,(V[a+1]+V[b+1]+V[c2+1])/3,(V[a+2]+V[b+2]+V[c2+2])/3);CI.push(ci);}}
  const n=CI.length,R=0.006,cell=(x,y,z)=>((Math.floor(x/R)+600)*1200+(Math.floor(y/R)+600))*1200+(Math.floor(z/R)+600);
  const keys=new Float64Array(n);for(let i=0;i<n;i++)keys[i]=cell(C[3*i],C[3*i+1],C[3*i+2]);
  const order=new Uint32Array(n);for(let i=0;i<n;i++)order[i]=i;order.sort((a,b)=>keys[a]-keys[b]);const sk=new Float64Array(n);for(let i=0;i<n;i++)sk[i]=keys[order[i]];
  const lb=k=>{let lo=0,hi=n;while(lo<hi){const m=(lo+hi)>>1;if(sk[m]<k)lo=m+1;else hi=m;}return lo;};
  paintLookup=(x,y,z)=>{let best=-1,bd=0.012*0.012;const ix0=Math.floor(x/R),iy0=Math.floor(y/R),iz0=Math.floor(z/R);
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){const k=((ix0+dx+600)*1200+(iy0+dy+600))*1200+(iz0+dz+600);for(let p=lb(k);p<n&&sk[p]===k;p++){const i=order[p];const ex=C[3*i]-x,ey=C[3*i+1]-y,ez=C[3*i+2]-z,d=ex*ex+ey*ey+ez*ez;if(d<bd){bd=d;best=i;}}}
    return best<0?null:colList[CI[best]];};
  console.log('paint: triangles',n,'colours',colList.length);}
let painted=0,unpainted=0,fixed=0;
// split one primitive's triangles by painted colour (falls back to the original colour)
function regroup(V,ix,col){if(!paintLookup)return [[col,ix]];const g=new Map();const n=ix?ix.length:V.length/3;
  for(let f=0;f<n;f+=3){const a=ix?ix[f]:f,b=ix?ix[f+1]:f+1,c=ix?ix[f+2]:f+2;const pc=paintLookup((V[a*3]+V[b*3]+V[c*3])/3,(V[a*3+1]+V[b*3+1]+V[c*3+1])/3,(V[a*3+2]+V[b*3+2]+V[c*3+2])/3);
    let cc=pc||col;if(pc)painted++;else unpainted++;
    // symmetry fixes: recolour regions that are painted on one side only
    if(meta.paintFix){const x=(V[a*3]+V[b*3]+V[c*3])/3,y=(V[a*3+1]+V[b*3+1]+V[c*3+1])/3,z=(V[a*3+2]+V[b*3+2]+V[c*3+2])/3;for(const F of meta.paintFix){const [x0,x1,y0,y1,z0,z1]=F.box;if(x>=x0&&x<=x1&&y>=y0&&y<=y1&&z>=z0&&z<=z1&&Math.abs(cc[0]-F.from[0])<0.05&&Math.abs(cc[1]-F.from[1])<0.05&&Math.abs(cc[2]-F.from[2])<0.05){cc=[...F.to,cc[3]];fixed++;break;}}}const k=cc.map(v=>v.toFixed(3)).join(',');let e=g.get(k);if(!e){e=[cc,[]];g.set(k,e);}e[1].push(a,b,c);}
  return [...g.values()].map(([cc,arr])=>[cc,new Uint32Array(arr)]);}
// optional: thin flat plates of the given colours are polycarbonate in the real robot (the export lost their transparency).
// Split those colours into connected pieces; pieces at most `thick` thick and at least `area` m² become clear.
let clearN=0;
function clearSplit(V,ix,col,off){const CP=meta.clearPlates;if(!CP||col[3]<0.99)return [[col,ix]];const same=c=>c.every((v,k)=>Math.abs(v-col[k])<0.03);
  const byCol=CP.colors.some(same),pts=(CP.pieces||[]).filter(q=>same(q.color)).map(q=>q.at.map((v,k)=>v-(off?off[k]:0)));if(!byCol&&!pts.length)return [[col,ix]];
  const n=ix?ix.length:V.length/3,nv=V.length/3,rep=new Int32Array(nv),key=new Map();
  for(let i=0;i<nv;i++){const k=Math.round(V[i*3]*1e4)+','+Math.round(V[i*3+1]*1e4)+','+Math.round(V[i*3+2]*1e4);if(!key.has(k))key.set(k,i);rep[i]=key.get(k);}
  const par=new Int32Array(nv).map((_,i)=>i);const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;};
  const at=j=>rep[ix?ix[j]:j];for(let t=0;t<n;t+=3){par[f(at(t))]=f(at(t+1));par[f(at(t+1))]=f(at(t+2));}
  const box=new Map();for(let t=0;t<n;t+=3){const r=f(at(t));let b=box.get(r);if(!b){b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];box.set(r,b);}for(let j=0;j<3;j++){const v=(ix?ix[t+j]:t+j)*3;for(let k=0;k<3;k++){b[k]=Math.min(b[k],V[v+k]);b[k+3]=Math.max(b[k+3],V[v+k]);}}}
  const clear=new Set();for(const [r,b] of box){const e=[b[3]-b[0],b[4]-b[1],b[5]-b[2]].sort((p,q)=>p-q);if(byCol&&e[0]<=(CP.thick||0.008)&&e[1]*e[2]>=(CP.area||0.01))clear.add(r);
    if(pts.some(q=>q.every((v,k)=>v>=b[k]-0.003&&v<=b[k+3]+0.003)))clear.add(r);}
  if(!clear.size)return [[col,ix]];const A=[],B=[];for(let t=0;t<n;t+=3){const id=[ix?ix[t]:t,ix?ix[t+1]:t+1,ix?ix[t+2]:t+2];(clear.has(f(at(t)))?A:B).push(...id);}
  clearN+=A.length/3;return [[[...(CP.to||[0.82,0.82,0.82]),0.5],new Uint32Array(A)],[col,new Uint32Array(B)]].filter(e=>e[1].length);}
// module centers from wheel floor contacts
const q={};const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
for(const {V} of tris(src,M))for(let i=0;i<V.length;i+=3){for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],V[i+k]);hi[k]=Math.max(hi[k],V[i+k]);}if(V[i+1]<0.008){const k=(V[i]>0?'F':'B')+(V[i+2]<0?'L':'R');(q[k]??=[]).push([V[i],V[i+2]]);}}
const mods={};for(const [k,pts] of Object.entries(q)){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const [x,z] of pts){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}mods[k]={x:(x0+x1)/2,z:(z0+z1)/2};}
const mc=Object.values(mods);const fx=Math.max(...mc.map(m=>Math.abs(m.x)))+0.0667,fz=Math.max(...mc.map(m=>Math.abs(m.z)))+0.0667;
const out=new Document();const buf=out.createBuffer();const scene=out.createScene('robot');const buckets=new Map();
function bucket(group,key,col){const kk=group+'|'+key;if(!buckets.has(kk)){const tr=col[3]<0.99;const m=out.createMaterial(key).setBaseColorFactor([col[0],col[1],col[2],tr?0.32:1]).setMetallicFactor(0).setRoughnessFactor(tr?0.15:0.6);if(tr)m.setAlphaMode('BLEND').setDoubleSided(true);const mesh=out.createMesh(kk);buckets.set(kk,{mesh,mat:m,group});}return buckets.get(kk);}
function addTris(group,V,ix,col,filter,keyOverride){const key=keyOverride||((col[3]<0.99?'t_':'c_')+col.slice(0,3).map(v=>Math.round(v*100)).join('_'));const keep=[];
  const n=ix?ix.length:V.length/3;for(let f=0;f<n;f+=3){const a=ix?ix[f]:f,b=ix?ix[f+1]:f+1,c=ix?ix[f+2]:f+2;if(filter&&!filter(a,b,c,V))continue;keep.push(a,b,c);}
  if(!keep.length)return 0;const B=bucket(group,key,col);const p=out.createPrimitive().setMaterial(B.mat);
  p.setAttribute('POSITION',out.createAccessor().setType('VEC3').setArray(new Float32Array(V)).setBuffer(buf));p.setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(keep)).setBuffer(buf));B.mesh.addPrimitive(p);return keep.length/3;}
let cut=0,bump=0,kept=0;const partial=[],zoneParts=[],oddDrops=[];
const triArea=(V,a,b,c)=>{const ux=V[b*3]-V[a*3],uy=V[b*3+1]-V[a*3+1],uz=V[b*3+2]-V[a*3+2],vx=V[c*3]-V[a*3],vy=V[c*3+1]-V[a*3+1],vz=V[c*3+2]-V[a*3+2];return Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2;};
// connected parts of one primitive (vertices welded by position): returns vertex -> part id
function pieces(V,ix){const nv=V.length/3,rep=new Int32Array(nv),key=new Map();
  for(let i=0;i<nv;i++){const k=Math.round(V[i*3]*1e4)+','+Math.round(V[i*3+1]*1e4)+','+Math.round(V[i*3+2]*1e4);if(!key.has(k))key.set(k,i);rep[i]=key.get(k);}
  const par=new Int32Array(nv).map((_,i)=>i);const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;};
  const n=ix?ix.length:nv;for(let t=0;t<n;t+=3){const a=rep[ix?ix[t]:t],b=rep[ix?ix[t+1]:t+1],c=rep[ix?ix[t+2]:t+2];par[f(a)]=f(b);par[f(b)]=f(c);}
  return v=>f(rep[v]);}
const bumpCol=new Map();
{const RM0=meta.modR||0.078,HM0=meta.modH||0.23;for(const {V,ix,mat} of tris(src,M)){const col=mat?mat.getBaseColorFactor():[0.5,0.5,0.5,1];const key=col.slice(0,3).map(v=>v.toFixed(3)).join(',');const n=ix?ix.length:V.length/3;
  for(let f=0;f<n;f+=3){const a=ix?ix[f]:f,b=ix?ix[f+1]:f+1,c=ix?ix[f+2]:f+2;const x=(V[a*3]+V[b*3]+V[c*3])/3,y=(V[a*3+1]+V[b*3+1]+V[c*3+1])/3,z=(V[a*3+2]+V[b*3+2]+V[c*3+2])/3;
    if(y<(meta.bumperTop||0.19)&&(Math.abs(x)>fx+0.004||Math.abs(z)>fz+0.004)){const ux=V[b*3]-V[a*3],uy=V[b*3+1]-V[a*3+1],uz=V[b*3+2]-V[a*3+2],vx=V[c*3]-V[a*3],vy=V[c*3+1]-V[a*3+1],vz=V[c*3+2]-V[a*3+2];const ar=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2;bumpCol.set(key,(bumpCol.get(key)||0)+ar);}}}}
const bumpKeys=[...bumpCol].sort((a,b)=>b[1]-a[1]);const totA=bumpKeys.reduce((a,b)=>a+b[1],0);const keepBump=new Set(bumpKeys.filter(([k,a])=>a>0.12*totA).map(([k])=>k));
console.log('bumper colours by area',bumpKeys.slice(0,5).map(([k,a])=>k+':'+a.toFixed(3)).join(' | '),'keep',[...keepBump].join(' '));
const RM=meta.modR||0.078,HM=meta.modH||0.23;
for(const {V,ix,mat} of tris(src,M)){const col=mat?mat.getBaseColorFactor():[0.5,0.5,0.5,1];
  const cen=(a,b,c)=>[(V[a*3]+V[b*3]+V[c*3])/3,(V[a*3+1]+V[b*3+1]+V[c*3+1])/3,(V[a*3+2]+V[b*3+2]+V[c*3+2])/3];
  const SQ=meta.modSq||0,SQ0=meta.modSqLo||0.115,SQ1=meta.modSqHi||0.285;
  const inMod=(x,y,z)=>(y<HM&&mc.some(m=>Math.hypot(x-m.x,z-m.z)<RM))||(SQ>0&&y>=SQ0&&y<SQ1&&mc.some(m=>Math.abs(x-m.x)<SQ&&Math.abs(z-m.z)<SQ));
  const isBump=(x,y,z)=>y<(meta.bumperTop||0.19)&&(Math.abs(x)>fx+0.004||Math.abs(z)>fz+0.004);
  const bcol=[...[...keepBump][0].split(',').map(Number),1];
  // report: every part that is not bumper-coloured but reaches into the bumper band (lettering, plywood, ramps, brackets)
  {const ck=col.slice(0,3).map(v=>v.toFixed(3)).join(',');if(!keepBump.has(ck)){const P0=pieces(V,ix),st=new Map(),n=ix?ix.length:V.length/3;
    for(let f=0;f<n;f+=3){const a=ix?ix[f]:f,b=ix?ix[f+1]:f+1,c=ix?ix[f+2]:f+2,r=P0(a),ar=triArea(V,a,b,c),[x,y,z]=cen(a,b,c);let q=st.get(r);if(!q){q={a:0,zone:0,lo:[9,9,9],hi:[-9,-9,-9]};st.set(r,q);}q.a+=ar;if(isBump(x,y,z))q.zone+=ar;
      for(const v of [a,b,c])for(let k=0;k<3;k++){q.lo[k]=Math.min(q.lo[k],V[v*3+k]);q.hi[k]=Math.max(q.hi[k],V[v*3+k]);}}
    for(const q of st.values())if(q.zone>0.0002)zoneParts.push({col:ck,cm2:+(q.a*1e4).toFixed(1),zone:+(q.zone/q.a).toFixed(2),lo:q.lo.map(v=>+v.toFixed(3)),hi:q.hi.map(v=>+v.toFixed(3))});}}
  // CAD bumper lettering: flatten it into the bumper face so it disappears under the fabric (the sim draws the number)
  {const ck=col.slice(0,3).map(v=>v.toFixed(3)).join(',');if(!keepBump.has(ck)){const n=ix?ix.length:V.length/3;const hx=Math.max(Math.abs(lo[0]),hi[0])-0.0005,hz=Math.max(Math.abs(lo[2]),hi[2])-0.0005;let fl=0;
    for(let f=0;f<n;f+=3){const id=[ix?ix[f]:f,ix?ix[f+1]:f+1,ix?ix[f+2]:f+2];const [x,y,z]=cen(...id);if(!isBump(x,y,z)||inMod(x,y,z))continue;fl++;
      const front=Math.abs(x)-fx>Math.abs(z)-fz;for(const q of id){if(front)V[q*3]=Math.sign(x)*hx;else V[q*3+2]=Math.sign(z)*hz;}}
    if(fl)console.log('flattened lettering tris',fl,'colour',ck);}}
  // also flatten the recess walls of engraved lettering: every bumper vertex within 7 mm of an outer face goes onto that face
  {const n=ix?ix.length:V.length/3;const hx=Math.max(Math.abs(lo[0]),hi[0])-0.0005,hz=Math.max(Math.abs(lo[2]),hi[2])-0.0005;
    for(let f=0;f<n;f+=3){const id=[ix?ix[f]:f,ix?ix[f+1]:f+1,ix?ix[f+2]:f+2];const [x,y,z]=cen(...id);if(!isBump(x,y,z)||inMod(x,y,z))continue;
      for(const q of id){if(Math.abs(V[q*3])>hx-0.007)V[q*3]=Math.sign(V[q*3])*hx;if(Math.abs(V[q*3+2])>hz-0.007)V[q*3+2]=Math.sign(V[q*3+2])*hz;}}}
  // old swerve modules go part by part: a connected part with most of its surface inside a module zone is dropped whole,
  // every other part is kept whole, so plates, gussets and rails that pass over a module keep their real outline instead
  // of being sliced along the zone boundary
  const PV=pieces(V,ix),pin=new Map(),ptot=new Map();{const n=ix?ix.length:V.length/3;for(let f=0;f<n;f+=3){const a=ix?ix[f]:f,b=ix?ix[f+1]:f+1,c=ix?ix[f+2]:f+2,r=PV(a),ar=triArea(V,a,b,c);
    ptot.set(r,(ptot.get(r)||0)+ar);if(inMod(...cen(a,b,c)))pin.set(r,(pin.get(r)||0)+ar);}}
  const pbox=new Map();{const n=ix?ix.length:V.length/3;for(let f=0;f<n;f++){const v=ix?ix[f]:f,r=PV(v);if(!pin.has(r))continue;let q=pbox.get(r);if(!q){q={lo:[9,9,9],hi:[-9,-9,-9]};pbox.set(r,q);}for(let k=0;k<3;k++){q.lo[k]=Math.min(q.lo[k],V[v*3+k]);q.hi[k]=Math.max(q.hi[k],V[v*3+k]);}}}
  const reachOf=q=>{const cx=(q.lo[0]+q.hi[0])/2,cz=(q.lo[2]+q.hi[2])/2,m=mc.reduce((a,b)=>Math.hypot(cx-b.x,cz-b.z)<Math.hypot(cx-a.x,cz-a.z)?b:a);return Math.max(Math.abs(q.lo[0]-m.x),Math.abs(q.hi[0]-m.x),Math.abs(q.lo[2]-m.z),Math.abs(q.hi[2]-m.z));};
  const modPart=new Set();for(const [r,ai] of pin){const fr=ai/ptot.get(r),q=pbox.get(r),reach=reachOf(q);
    if(fr>=(meta.modPartFrac||0.5)&&reach<=(meta.modReach||0.145))modPart.add(r);
    else if(fr>=(meta.modPartFrac||0.5))oddDrops.push({kept:true,col:col.slice(0,3).map(v=>+v.toFixed(2)),cm2:+(ptot.get(r)*1e4).toFixed(1),inside:+fr.toFixed(2),reach:+reach.toFixed(3),lo:q.lo.map(v=>+v.toFixed(3)),hi:q.hi.map(v=>+v.toFixed(3))});
    else if(fr>0.002)partial.push([+fr.toFixed(3),+(ptot.get(r)*1e4).toFixed(1)]);}
  const gone=(a)=>modPart.has(PV(a));
  for(const [pc0,sub0] of regroup(V,ix,col))for(const [pc,sub] of clearSplit(V,sub0,pc0)){
    bump+=addTris('chassis',V,sub,bcol,(a,b,c)=>{const [x,y,z]=cen(a,b,c);return !gone(a)&&isBump(x,y,z);},'bumper');
    kept+=addTris('chassis',V,sub,pc,(a,b,c)=>{const [x,y,z]=cen(a,b,c);if(gone(a)){cut++;return false;}return !isBump(x,y,z);});}}
console.log('non-bumper parts in the bumper band (colour, area cm², share in band, box):');for(const q of zoneParts.sort((p,q)=>q.cm2-p.cm2).slice(0,60))console.log('  ',JSON.stringify(q));
console.log('mostly inside a module zone but larger than a module part, so kept (check these):');for(const q of oddDrops.sort((p,q)=>q.cm2-p.cm2).slice(0,40))console.log('  ',JSON.stringify(q));
console.log('parts that cross a module zone but stay whole (inside fraction, area cm²):',JSON.stringify(partial.sort((p,q)=>q[1]-p[1]).slice(0,40)));
if(meta.clearPlates)console.log('clear polycarbonate tris',clearN);
console.log('painted tris',painted,'unpainted',unpainted,'symmetry-fixed',fixed);
console.log('chassis tris',kept,'bumper tris',bump,'cut (old modules)',cut);
if(process.env.REPORT_ONLY)process.exit(0);
// optional separately-exported moving part (e.g. the 9995 hood): an Onshape export (Z up, origin on the floor) mapped into the
// component export frame (x, z-floor, -y), turned about the turret axis and offset by the registration (inspect/refine.mjs).
// The copy that is baked into the component export is cut out by proximity, and the part becomes its own node that pivots.
let hood=null;const HC=0.008,hoodCut=new Set();const hk=(x,y,z)=>Math.floor(x/HC)+','+Math.floor(y/HC)+','+Math.floor(z/HC);
if(meta.hood){const Hm=meta.hood,a=Hm.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a),[cx,cz]=Hm.axis,[tx,ty,tz]=Hm.t||[0,0,0];
  const xf=(x,y,z)=>{const X=x,Y=z-Hm.floor,Z=-y,dx=X-cx,dz=Z-cz,m=[cx+dx*c+dz*s+tx,Y+ty,cz-dx*s+dz*c+tz];return [M[0]*m[0]+M[4]*m[1]+M[8]*m[2]+M[12],M[1]*m[0]+M[5]*m[1]+M[9]*m[2]+M[13],M[2]*m[0]+M[6]*m[1]+M[10]*m[2]+M[14]];};
  const hd=await io.read(Hm.path);const I4=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);const list=[];
  for(const {V,ix,mat} of tris(hd,I4)){const V2=new Float32Array(V.length);for(let i=0;i<V.length;i+=3){const r=xf(V[i],V[i+1],V[i+2]);V2[i]=r[0];V2[i+1]=r[1];V2[i+2]=r[2];}
    list.push({V:V2,ix,col:mat?mat.getBaseColorFactor():[0.6,0.6,0.6,1]});
    const n=ix?ix.length:V2.length/3;for(let f=0;f<n;f+=3){const id=[ix?ix[f]:f,ix?ix[f+1]:f+1,ix?ix[f+2]:f+2];const P=id.map(q=>[V2[q*3],V2[q*3+1],V2[q*3+2]]);
      const e=Math.max(Math.hypot(P[0][0]-P[1][0],P[0][1]-P[1][1],P[0][2]-P[1][2]),Math.hypot(P[1][0]-P[2][0],P[1][1]-P[2][1],P[1][2]-P[2][2]),Math.hypot(P[2][0]-P[0][0],P[2][1]-P[0][1],P[2][2]-P[0][2])),m=Math.max(1,Math.ceil(e/0.004));
      for(let a=0;a<=m;a++)for(let b=0;b<=m-a;b++){const u=a/m,v=b/m,w=1-u-v;hoodCut.add(hk(u*P[0][0]+v*P[1][0]+w*P[2][0],u*P[0][1]+v*P[1][1]+w*P[2][1],u*P[0][2]+v*P[1][2]+w*P[2][2]));}}}
  const piv=xf(...Hm.pivot);let far=null,fd=-1;for(const L of list)for(let i=0;i<L.V.length;i+=3){const d=Math.hypot(L.V[i]-piv[0],L.V[i+1]-piv[1]);if(d>fd){fd=d;far=[L.V[i]-piv[0],L.V[i+1]-piv[1]];}}
  // bounding box of every connected part of the separate hood (for finding its baked-in copy)
  const boxes=[];for(const L of list){const V=L.V,ix=L.ix,nv=V.length/3,par=new Int32Array(nv).map((_,i)=>i),key=new Map(),rp=new Int32Array(nv);for(let i=0;i<nv;i++){const k=Math.round(V[i*3]*1e4)+','+Math.round(V[i*3+1]*1e4)+','+Math.round(V[i*3+2]*1e4);if(!key.has(k))key.set(k,i);rp[i]=key.get(k);}
    const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;};const m=ix?ix.length:nv;for(let t=0;t+2<m;t+=3){const a=rp[ix?ix[t]:t],b=rp[ix?ix[t+1]:t+1],c=rp[ix?ix[t+2]:t+2];par[f(a)]=f(b);par[f(b)]=f(c);}
    const bx=new Map();for(let i=0;i<nv;i++){const r=f(rp[i]);let b=bx.get(r);if(!b){b={lo:[9,9,9],hi:[-9,-9,-9]};bx.set(r,b);}for(let k=0;k<3;k++){const v=V[i*3+k];if(v<b.lo[k])b.lo[k]=v;if(v>b.hi[k])b.hi[k]=v;}}for(const b of bx.values())boxes.push(b);}
  hood={list,boxes,pivot:piv,comp:Hm.comp||0,sign:far&&far[0]>=0?1:-1,minY:Math.min(...list.map(L=>{let m=9;for(let i=1;i<L.V.length;i+=3)m=Math.min(m,L.V[i]);return m;}))};
  console.log('hood: parts',list.length,'pivot',piv.map(v=>+v.toFixed(4)),'far end',far&&far.map(v=>+v.toFixed(3)),'cut cells',hoodCut.size);}
// components: pivot-centred
const comps=[];
// meta.order: AdvantageScope component index for each output comp_N (the importer puts them in the order the page animates)
const ORDER=meta.order||cfg.components.map((_,i)=>i);
for(let c=0;c<ORDER.length;c++){const sc=ORDER[c],cc=cfg.components[sc];const pAS=[cfg.position[0]-cc.zeroedPosition[0],cfg.position[1]-cc.zeroedPosition[1],cfg.position[2]-cc.zeroedPosition[2]];const piv=[pAS[0],pAS[2],-pAS[1]];
  const d=await io.read(dir+'/model_'+sc+'.glb');let n=0;
  let hcut=0;const nearHood=(x,y,z)=>{const i=Math.floor(x/HC),j=Math.floor(y/HC),k=Math.floor(z/HC);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let d=-1;d<=1;d++)if(hoodCut.has((i+a)+','+(j+b)+','+(k+d)))return true;return false;};
  // the component export still contains the hood: drop every connected part of it that lies mostly on the separate hood
  const pieceKeep=(VV,ixx)=>{const n=ixx?ixx.length:VV.length/3,nv=VV.length/3,rep=new Int32Array(nv),key=new Map();for(let i=0;i<nv;i++){const k=Math.round(VV[i*3]*1e4)+','+Math.round(VV[i*3+1]*1e4)+','+Math.round(VV[i*3+2]*1e4);if(!key.has(k))key.set(k,i);rep[i]=key.get(k);}
    const par=new Int32Array(nv).map((_,i)=>i);const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;};const at=j=>rep[ixx?ixx[j]:j];for(let t=0;t<n;t+=3){par[f(at(t))]=f(at(t+1));par[f(at(t+1))]=f(at(t+2));}
    // a part is the baked-in copy of a hood part only if its bounding box matches one of the hood's parts (same centre
    // within 6 mm, same size within 4 mm or 10 %); parts that merely sit next to the hood (the helical track, side
    // plates, bearings) stay
    const box=new Map(),seen=new Uint8Array(nv);for(let t=0;t<n;t++){const q=ixx?ixx[t]:t;if(seen[q])continue;seen[q]=1;const r=f(rep[q]);let b=box.get(r);if(!b){b={lo:[9,9,9],hi:[-9,-9,-9]};box.set(r,b);}for(let k=0;k<3;k++){const v=VV[q*3+k];if(v<b.lo[k])b.lo[k]=v;if(v>b.hi[k])b.hi[k]=v;}}
    const same=(a,h)=>{for(let k=0;k<3;k++){const ca=(a.lo[k]+a.hi[k])/2,ch=(h.lo[k]+h.hi[k])/2,da=a.hi[k]-a.lo[k],dh=h.hi[k]-h.lo[k];if(Math.abs(ca-ch)>0.006||Math.abs(da-dh)>Math.max(0.004,0.1*dh))return false;}return true;};
    // hood.drop: boxes [x0,x1,y0,y1,z0,z1] (robot frame) around baked-in hood parts the matching misses (the separate
    // export stores the 9995 hood roller as loose slivers 3.5 cm from its baked copy); a part entirely inside one goes
    const inDrop=b=>(meta.hood.drop||[]).some(D=>b.lo[0]>=D[0]&&b.hi[0]<=D[1]&&b.lo[1]>=D[2]&&b.hi[1]<=D[3]&&b.lo[2]>=D[4]&&b.hi[2]<=D[5]);
    const drop=new Set();for(const [r,b] of box)if(hood.boxes.some(h=>same(b,h))||inDrop(b))drop.add(r);if(drop.size)console.log('  hood duplicates dropped (parts):',drop.size,'of',box.size);return t=>!drop.has(f(at(t)));};
  const cutF=null;
  for(const {V,ix,mat} of tris(d,M)){const col=mat?mat.getBaseColorFactor():[0.5,0.5,0.5,1];const V2=new Float32Array(V.length);for(let i=0;i<V.length;i+=3){V2[i]=V[i]-piv[0];V2[i+1]=V[i+1]-piv[1];V2[i+2]=V[i+2]-piv[2];}
    let ix2=ix;if(hood&&hood.comp===c){const keep=pieceKeep(V,ix),m=ix?ix.length:V.length/3,k2=[];for(let t=0;t<m;t+=3){if(keep(t))k2.push(ix?ix[t]:t,ix?ix[t+1]:t+1,ix?ix[t+2]:t+2);else hcut++;}ix2=new Uint32Array(k2);}
    for(const [pc0,sub0] of regroup(V,ix2,col))for(const [pc,sub] of clearSplit(V2,sub0,pc0,piv))n+=addTris('comp_'+c,V2,sub,pc,null);}
  if(hcut)console.log('component',c,'removed baked-in hood tris',hcut);
  comps.push({pivot:piv,tris:n,...(meta.comps&&meta.comps[c]||{})});console.log('component',c,'pivot',piv.map(v=>+v.toFixed(4)),'tris',n);}
// the hood: its own group, pivot-centred
if(hood){let hn=0;for(const L of hood.list){const V2=new Float32Array(L.V.length);for(let i=0;i<L.V.length;i+=3){V2[i]=L.V[i]-hood.pivot[0];V2[i+1]=L.V[i+1]-hood.pivot[1];V2[i+2]=L.V[i+2]-hood.pivot[2];}hn+=addTris('hood',V2,L.ix,L.col,null);}console.log('hood tris',hn);}
// one node per group
const groups=new Map();for(const B of buckets.values()){if(!groups.has(B.group)){const node=out.createNode(B.group);if(B.group!=='hood')scene.addChild(node);groups.set(B.group,node);}const node=groups.get(B.group);const child=out.createNode(B.mesh.getName()).setMesh(B.mesh);node.addChild(child);}
for(let c=0;c<comps.length;c++){const node=groups.get('comp_'+c);if(node)node.setTranslation(comps[c].pivot);}
if(hood&&groups.get('hood')){const hn=groups.get('hood'),parent=groups.get('comp_'+hood.comp),pp=comps[hood.comp].pivot;hn.setTranslation([hood.pivot[0]-pp[0],hood.pivot[1]-pp[1],hood.pivot[2]-pp[2]]).setExtras({sign:hood.sign,hood:true});(parent||scene).addChild(hn);}
await out.transform(join({keepMeshes:true,keepNamed:false}),prune());
const AUD=process.env.AUDIT?(await import('./robot_audit.mjs')):null,audSnap=AUD?AUD.auditSnapshot(out):null;   /* AUDIT=<json>: what simplification keeps of each piece (robot_audit.mjs) */
const t=[0,0,0];let before=0,after=0;
for(const m of out.getRoot().listMeshes())for(const p of m.listPrimitives()){const c0=p.getIndices().getCount()/3;before+=c0;weldPrimitive(p,{tolerance:0.0004});
  const pa=p.getAttribute('POSITION');const l=[1e9,1e9,1e9],h=[-1e9,-1e9,-1e9];for(let i=0;i<pa.getCount();i++){pa.getElement(i,t);for(let k=0;k<3;k++){l[k]=Math.min(l[k],t[k]);h[k]=Math.max(h[k],t[k]);}}
  const rad=Math.max(0.005,Math.hypot(h[0]-l[0],h[1]-l[1],h[2]-l[2])/2);simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:0.02,error:Math.min(1,ABS*0.6/rad),lockBorder:false});
  const ix=p.getIndices();const c1=ix.getCount()/3;if(c1>3000){const r=MS2.simplifySloppy(new Uint32Array(ix.getArray()),new Float32Array(p.getAttribute('POSITION').getArray()),3,null,Math.floor(c1*0.5)*3,Math.min(1,ABS/rad));if(r&&r[0]&&r[0].length>=3)ix.setArray(new Uint32Array(r[0]));}
  after+=p.getIndices().getCount()/3;}
for(const m of out.getRoot().listMeshes())for(const p of m.listPrimitives()){const ix=p.getIndices();if(!ix||ix.getCount()<3||!p.getAttribute('POSITION')||p.getAttribute('POSITION').getCount()<3){p.dispose();}}
for(const m of out.getRoot().listMeshes())if(!m.listPrimitives().length)m.dispose();
if(AUD){const R=AUD.auditReport(audSnap);fs.writeFileSync(process.env.AUDIT,JSON.stringify(R));const bad=R.rows.filter(r=>r.cover<0.9);console.log('audit',R.pieces,'pieces over',R.minDiag*100,'cm;',bad.length,'under 90 % within',R.tol*1000,'mm');for(const r of bad.slice(0,25))console.log(' ',JSON.stringify(r));}
// smooth shading with creases: average face normals around each vertex, but only across edges flatter than CREASE degrees
const CREASE=+(process.env.CREASE||38),cosT=Math.cos(CREASE*Math.PI/180);let vin=0,vout=0;
for(const m of out.getRoot().listMeshes())for(const p of m.listPrimitives()){const pa=p.getAttribute('POSITION'),ixa=p.getIndices();const P=pa.getArray(),I=ixa.getArray(),nt=I.length/3,nv=pa.getCount();vin+=nv;
  const fa=new Float32Array(nt*3),fu=new Float32Array(nt*3);
  for(let t=0;t<nt;t++){const a=I[3*t]*3,b=I[3*t+1]*3,c=I[3*t+2]*3;const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1e-12;fa[3*t]=nx;fa[3*t+1]=ny;fa[3*t+2]=nz;fu[3*t]=nx/l;fu[3*t+1]=ny/l;fu[3*t+2]=nz/l;}
  const cnt=new Uint32Array(nv+1);for(let i=0;i<I.length;i++)cnt[I[i]+1]++;for(let i=0;i<nv;i++)cnt[i+1]+=cnt[i];const adj=new Uint32Array(I.length),fill=cnt.slice();for(let i=0;i<I.length;i++)adj[fill[I[i]]++]=(i/3)|0;
  const pos2=[],nor2=[],idx2=new Uint32Array(I.length),key=new Map();
  for(let i=0;i<I.length;i++){const v=I[i],t=(i/3)|0;let nx=0,ny=0,nz=0;
    for(let k=cnt[v];k<cnt[v+1];k++){const f=adj[k];if(fu[3*f]*fu[3*t]+fu[3*f+1]*fu[3*t+1]+fu[3*f+2]*fu[3*t+2]>=cosT){nx+=fa[3*f];ny+=fa[3*f+1];nz+=fa[3*f+2];}}
    const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const kk=v*1e6+(Math.round(nx*40)+50)*1e4+(Math.round(ny*40)+50)*100+(Math.round(nz*40)+50);
    let id=key.get(kk);if(id===undefined){id=pos2.length/3;key.set(kk,id);pos2.push(P[3*v],P[3*v+1],P[3*v+2]);nor2.push(nx,ny,nz);}idx2[i]=id;}
  vout+=pos2.length/3;
  p.setAttribute('POSITION',out.createAccessor().setType('VEC3').setArray(new Float32Array(pos2)).setBuffer(buf));
  p.setAttribute('NORMAL',out.createAccessor().setType('VEC3').setArray(new Float32Array(nor2)).setBuffer(buf));
  p.setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx2)).setBuffer(buf));}
console.log('normals: vertices',vin,'->',vout,'crease',CREASE);
await out.transform(prune(),quantize({quantizePosition:14,quantizeNormal:8}),meshopt({encoder:MeshoptEncoder,level:'high'}));
scene.setExtras({name:cfg.name,hood:hood?{pivot:hood.pivot,sign:hood.sign}:null,modules:mods,bumper:{x0:lo[0],x1:hi[0],z0:lo[2],z1:hi[2]},height:hi[1],frame:{fx,fz},comps});
await io.write(outPath,out);
console.log('tris',before,'->',after,'size',fs.statSync(outPath).size,'modules',JSON.stringify(Object.fromEntries(Object.entries(mods).map(([k,v])=>[k,[+v.x.toFixed(4),+v.z.toFixed(4)]]))),'frame half',fx.toFixed(3),fz.toFixed(3));
