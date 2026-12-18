// Field coverage (2026-12-18): every CAD part over 30 cm (868 of them) keeps at least 90 % of its surface within 1 cm of the baked
// field mesh. The batch simplification in pipeline/build_field.mjs (clustering to 35 % of the triangles) had cut 29-55 % out of
// the four driver-station shelves (the laptops and controllers stood on air at one end), and holes in an end-station window,
// a ramp plate, an overhead pipe and the uprights' extrusions. 200 seeded samples per part.
//   node tests/fieldcoverage.test.mjs [field_m.glb]
import { NodeIO } from '@gltf-transform/core';import { ALL_EXTENSIONS } from '@gltf-transform/extensions';import draco3d from 'draco3dgltf';import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule(),'meshopt.decoder':MeshoptDecoder});
const baked=await io.read(process.argv[2]||new URL('../assets/field_m.glb',import.meta.url).pathname);
const T=[];for(const n of baked.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;const m=n.getWorldMatrix();for(const p of me.listPrimitives()){const pos=p.getAttribute('POSITION'),ix=p.getIndices().getArray(),v=[0,0,0],P=[];
  for(let i=0;i<pos.getCount();i++){pos.getElement(i,v);P.push([m[12]+m[0]*v[0]+m[4]*v[1]+m[8]*v[2],m[13]+m[1]*v[0]+m[5]*v[1]+m[9]*v[2],m[14]+m[2]*v[0]+m[6]*v[1]+m[10]*v[2]]);}
  for(let i=0;i<ix.length;i+=3)T.push([P[ix[i]],P[ix[i+1]],P[ix[i+2]]]);}}
const C=0.1,grid=new Map(),key=(i,j,k)=>i+','+j+','+k;
for(const t of T){const lo=[0,1,2].map(a=>Math.floor((Math.min(t[0][a],t[1][a],t[2][a])-0.01)/C)),hi=[0,1,2].map(a=>Math.floor((Math.max(t[0][a],t[1][a],t[2][a])+0.01)/C));
  for(let i=lo[0];i<=hi[0];i++)for(let j=lo[1];j<=hi[1];j++)for(let k=lo[2];k<=hi[2];k++){const K=key(i,j,k);(grid.get(K)||grid.set(K,[]).get(K)).push(t);}}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function ptTri(p,a,b,c){const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return dot(ap,ap);const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return dot(bp,bp);
  const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3),q=[a[0]+v*ab[0]-p[0],a[1]+v*ab[1]-p[1],a[2]+v*ab[2]-p[2]];return dot(q,q);}const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return dot(cp,cp);
  const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){const w=d2/(d2-d6),q=[a[0]+w*ac[0]-p[0],a[1]+w*ac[1]-p[1],a[2]+w*ac[2]-p[2]];return dot(q,q);}const va=d3*d6-d5*d4;
  if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6)),q=[b[0]+w*(c[0]-b[0])-p[0],b[1]+w*(c[1]-b[1])-p[1],b[2]+w*(c[2]-b[2])-p[2]];return dot(q,q);}
  const den=1/(va+vb+vc),v=vb*den,w=vc*den,q=[a[0]+ab[0]*v+ac[0]*w-p[0],a[1]+ab[1]*v+ac[1]*w-p[1],a[2]+ab[2]*v+ac[2]*w-p[2]];return dot(q,q);}
const near=(p,r)=>{const i=Math.floor(p[0]/C),j=Math.floor(p[1]/C),k=Math.floor(p[2]/C),L=grid.get(key(i,j,k));if(!L)return false;for(const t of L)if(ptTri(p,t[0],t[1],t[2])<r*r)return true;return false;};
let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;const bad=[];let parts=0;
for(const [file,skip] of [[new URL('../cad/field/rebuilt_2026_field_elements.glb',import.meta.url).pathname,/Fuel|Carpet|Seaming|SCORING TABLE|Welded Perimeter|Tower Upper Plastic Vinyl/],[new URL('../cad/field/andymark_perimeter.glb',import.meta.url).pathname,/^$/]]){const raw=await io.read(file);
  for(const n of raw.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;let s=false;for(let q=n;q;q=q.getParentNode?.()){if(skip.source!=='^$'&&skip.test(q.getName())){s=true;break;}}if(s)continue;
    const m=n.getWorldMatrix(),tris=[];let area=0;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
    for(const p of me.listPrimitives()){const pos=p.getAttribute('POSITION'),ix=p.getIndices()?.getArray();if(!ix)continue;const v=[0,0,0],P=[];
      for(let i=0;i<pos.getCount();i++){pos.getElement(i,v);const w=[m[12]+m[0]*v[0]+m[4]*v[1]+m[8]*v[2],m[13]+m[1]*v[0]+m[5]*v[1]+m[9]*v[2],m[14]+m[2]*v[0]+m[6]*v[1]+m[10]*v[2]];const t=[-w[0],w[2],w[1]];P.push(t);for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],t[a]);hi[a]=Math.max(hi[a],t[a]);}}
      for(let i=0;i<ix.length;i+=3){const a=P[ix[i]],b=P[ix[i+1]],c=P[ix[i+2]],u=sub(b,a),w=sub(c,a),cr=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],ar=Math.hypot(...cr)/2;if(ar>0){tris.push([a,b,c,ar]);area+=ar;}}}
    const diag=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);if(diag<0.3||!tris.length)continue;parts++;
    const N=200,cum=[];let acc=0;for(const t of tris){acc+=t[3];cum.push(acc);}let ok=0;
    for(let s2=0;s2<N;s2++){const r=rnd()*acc;let lo2=0,hi2=cum.length-1;while(lo2<hi2){const mid=(lo2+hi2)>>1;if(cum[mid]<r)lo2=mid+1;else hi2=mid;}const t=tris[lo2];let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v;}
      const p=[0,1,2].map(a=>t[0][a]+u*(t[1][a]-t[0][a])+v*(t[2][a]-t[0][a]));if(near(p,0.01))ok++;}
    if(ok<0.9*N)bad.push([+(ok/N).toFixed(2),+diag.toFixed(2),+area.toFixed(3),n.getName().slice(0,70),file.includes('perim')?'perim':'elem',lo.map(x=>+x.toFixed(2)).join(',')]);}}
bad.sort((a,b)=>a[0]-b[0]);for(const b of bad.slice(0,30))console.log(JSON.stringify(b));
if(parts<800){console.log('FAIL only',parts,'parts read');process.exit(1);}
console.log(bad.length?'FAIL '+bad.length+' of '+parts+' parts under 90 % covered':'PASS all '+parts+' field parts over 30 cm keep 90 %+ of their surface (1 cm)');process.exit(bad.length?1:0);
