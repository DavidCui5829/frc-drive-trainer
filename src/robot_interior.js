/* CAD surface distance fields for fuel contacts. Pure numeric code: shared by the CAD worker and regression tests. */
(function(G){
function edt(f,n,d,v,z){let k=0;v[0]=0;z[0]=-1e30;z[1]=1e30;
  for(let q=1;q<n;q++){let s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]);while(s<=z[k]){k--;s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]);}v[++k]=q;z[k]=s;z[k+1]=1e30;}
  k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])**2+f[v[k]];}}
function build(parts){const VS=.01,pad=.1,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of parts)for(let i=0;i<p.V.length;i+=3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p.V[i+k]);hi[k]=Math.max(hi[k],p.V[i+k]);}
  if(!Number.isFinite(lo[0]))return null;
  const origin=lo.map(x=>Math.floor((x-pad)/VS)*VS),size=hi.map((x,k)=>Math.ceil((x+pad-origin[k])/VS)+1),[NX,NY,NZ]=size,NN=NX*NY*NZ;
  if(NN>4000000)throw new Error('CAD collision bounds are too large');
  const f=new Float64Array(NN).fill(1e20);
  for(const {V,ix} of parts)for(let t=0;t<ix.length;t+=3){const a=ix[t]*3,b=ix[t+1]*3,c=ix[t+2]*3;
    const edge=(u,v)=>Math.hypot(V[u]-V[v],V[u+1]-V[v+1],V[u+2]-V[v+2]),n=Math.max(1,Math.ceil(Math.max(edge(a,b),edge(b,c),edge(c,a))/(VS*.5)));
    for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const u=i/n,w=j/n,r=1-u-w,x=Math.floor((V[a]*r+V[b]*u+V[c]*w-origin[0])/VS),y=Math.floor((V[a+1]*r+V[b+1]*u+V[c+1]*w-origin[1])/VS),z=Math.floor((V[a+2]*r+V[b+2]*u+V[c+2]*w-origin[2])/VS);f[(z*NY+y)*NX+x]=0;}}
  const L=Math.max(...size),fi=new Float64Array(L),di=new Float64Array(L),v=new Int32Array(L),z=new Float64Array(L+1);
  const pass=(n,index)=>{for(let i=0;i<n;i++)fi[i]=f[index(i)];edt(fi,n,di,v,z);for(let i=0;i<n;i++)f[index(i)]=di[i];};
  for(let k=0;k<NZ;k++)for(let j=0;j<NY;j++)pass(NX,i=>(k*NY+j)*NX+i);
  for(let k=0;k<NZ;k++)for(let i=0;i<NX;i++)pass(NY,j=>(k*NY+j)*NX+i);
  for(let j=0;j<NY;j++)for(let i=0;i<NX;i++)pass(NZ,k=>(k*NY+j)*NX+i);
  const d=new Uint8Array(NN);for(let i=0;i<NN;i++)d[i]=Math.round(Math.min(.255,Math.max(0,Math.sqrt(f[i])*VS-VS*.5))*1000);
  return {origin,size,VS,d,bounds:lo.concat(hi)};
}
function distance(F,x,y,z){const [NX,NY,NZ]=F.size,gx=(x-F.origin[0])/F.VS-.5,gy=(y-F.origin[1])/F.VS-.5,gz=(z-F.origin[2])/F.VS-.5,i=Math.floor(gx),j=Math.floor(gy),k=Math.floor(gz);
  if(i<0||j<0||k<0||i>=NX-1||j>=NY-1||k>=NZ-1)return .255;const u=gx-i,v=gy-j,w=gz-k,D=F.d,b=(k*NY+j)*NX+i,NXY=NX*NY;
  const a=(D[b]*(1-u)+D[b+1]*u)*(1-v)+(D[b+NX]*(1-u)+D[b+NX+1]*u)*v,b1=b+NXY,c=(D[b1]*(1-u)+D[b1+1]*u)*(1-v)+(D[b1+NX]*(1-u)+D[b1+NX+1]*u)*v;return (a*(1-w)+c*w)/1000;}
async function pack(F){let bytes=F.d,zip=typeof CompressionStream!=='undefined';if(zip)bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return {...F,d:btoa(s),zip};}
const FIELD_NAME=/^(chassis|comp_\d+|hood|tur_\d+(_hood)?|mech_\d+)$/;
function fieldCells(F){const N=Array.isArray(F.size)&&F.size.length===3&&F.size.every(n=>Number.isInteger(n)&&n>1)&&F.size.reduce((a,b)=>a*b,1);
  if(!N||N>4000000||F.VS!==.01||!Array.isArray(F.origin)||F.origin.length!==3||!F.origin.every(Number.isFinite)||!Array.isArray(F.rest)||F.rest.length!==16||!F.rest.every(Number.isFinite)||typeof F.name!=='string'||!FIELD_NAME.test(F.name))throw new Error('Invalid CAD contact field');return N;}
// deflate-compressed bytes back to exactly N cells (refusing anything that would grow past them)
async function inflateCells(bytes,N){const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(),parts=[];let total=0;
  for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>N){await reader.cancel();throw new Error('CAD contact field exceeds its bounds');}parts.push(value);}
  const out=new Uint8Array(total);let offset=0;for(const p of parts){out.set(p,offset);offset+=p.length;}if(out.length!==N)throw new Error('Incomplete CAD contact field');return out;}
async function unpack(F){const N=fieldCells(F);if(typeof F.d!=='string'||F.d.length>5500000)throw new Error('Invalid CAD contact field');
  let bytes=Uint8Array.from(atob(F.d),c=>c.charCodeAt(0));if(F.zip)bytes=await inflateCells(bytes,N);
  if(bytes.length!==N)throw new Error('Incomplete CAD contact field');return {...F,d:bytes};}
/* A built-in robot's contact fields, made once from its model by pipeline/robot_contacts.mjs and shipped beside it (2026-11-30):
   'RIF1', the header's byte length (uint32, little endian), the header (JSON: each field's name, rest matrix, origin, size,
   voxel size, bounds and compressed length), then each field's cells, deflate-compressed, in the header's order. Every page
   reads the same bytes, so online rooms agree on them (fields built in each browser could differ in the last bit) */
async function unpackBin(buf){const b=buf instanceof Uint8Array?buf:new Uint8Array(buf);
  if(b.length<8||b[0]!==82||b[1]!==73||b[2]!==70||b[3]!==49)throw new Error('Not a CAD contact file');
  const n=new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(4,true);if(n<2||n>262144||8+n>b.length)throw new Error('Invalid CAD contact file');
  const H=JSON.parse(new TextDecoder().decode(b.subarray(8,8+n)));if(!H||H.v!==1||!Array.isArray(H.fields)||!H.fields.length||H.fields.length>32)throw new Error('Invalid CAD contact file');
  let at=8+n,total=0;const out=[];
  for(const F of H.fields){const N=fieldCells(F);total+=N;if(total>8000000||!Number.isInteger(F.bytes)||F.bytes<1||at+F.bytes>b.length||!Array.isArray(F.bounds)||F.bounds.length!==6||!F.bounds.every(Number.isFinite))throw new Error('Invalid CAD contact file');
    const d=await inflateCells(b.subarray(at,at+F.bytes),N);at+=F.bytes;out.push({name:F.name,rest:F.rest,origin:F.origin,size:F.size,VS:F.VS,bounds:F.bounds,d});}
  if(at!==b.length)throw new Error('Invalid CAD contact file');return out;}
// Hopper-facing envelope of fixed shooter surfaces. Horizontal floor/roof triangles do not become rear walls.
// Keep a whole fuel radius clear of the shooter, including its curved rollers, rather than using the frame as storage.
function storageRear(F,H,R=.075){const step=.02,y0=H.y0+R,y1=H.y1-R,z0=H.floor+R,z1=H.top-R;
  const ny=Math.max(2,Math.ceil((y1-y0)/step)+1),nz=Math.max(2,Math.ceil((z1-z0)/step)+1),dy=Math.max(.00001,(y1-y0)/(ny-1)),dz=Math.max(.00001,(z1-z0)/(nz-1)),base=H.x0+R,stop=Math.min(H.x1-R,(H.x0+H.x1)/2+R),data=new Float32Array(ny*nz).fill(base);
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++){const y=y0+j*dy,z=z0+k*dz;let rear=base;
    for(let x=base;x<=stop+1e-6;x+=.01){const d=distance(F,x,z,-y);if(d>=R+.005)continue;
      const gx=distance(F,x+.01,z,-y)-distance(F,x-.01,z,-y),gz=distance(F,x,z+.01,-y)-distance(F,x,z-.01,-y);
      if(gx>Math.max(.001,Math.abs(gz)*.5))rear=x+.015;}
    data[k*ny+j]=rear;}
  return {base,y0,z0,dy,dz,ny,nz,data};}
function rearAt(F,y,z){const gy=Math.max(0,Math.min(F.ny-1,(y-F.y0)/F.dy)),gz=Math.max(0,Math.min(F.nz-1,(z-F.z0)/F.dz)),j=Math.min(F.ny-2,Math.floor(gy)),k=Math.min(F.nz-2,Math.floor(gz)),u=gy-j,v=gz-k,D=F.data,i=k*F.ny+j;
  return (D[i]*(1-u)+D[i+1]*u)*(1-v)+(D[i+F.ny]*(1-u)+D[i+F.ny+1]*u)*v;}
// Surface samples include triangle interiors: a long cylinder can have vertices only on its end rings.
function surfaceSamples(parts,step=.025){const points=new Map(),cell=step/2;
  for(const {V,ix} of parts)for(let t=0;t<ix.length;t+=3){const a=ix[t]*3,b=ix[t+1]*3,c=ix[t+2]*3,edge=(u,v)=>Math.hypot(V[u]-V[v],V[u+1]-V[v+1],V[u+2]-V[v+2]),n=Math.max(1,Math.ceil(Math.max(edge(a,b),edge(b,c),edge(c,a))/step));
    for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const u=i/n,v=j/n,w=1-u-v,x=V[a]*w+V[b]*u+V[c]*v,y=V[a+1]*w+V[b+1]*u+V[c+1]*v,z=V[a+2]*w+V[b+2]*u+V[c+2]*v,key=Math.round(x/cell)+','+Math.round(y/cell)+','+Math.round(z/cell);if(!points.has(key))points.set(key,[x,y,z]);}}
  return [...points.values()];}
// Lateral plate envelope in the immutable field's own coordinates. Read occupied voxels once instead of repeatedly
// ray-marching moving world poses. Lateral curvature rejects horizontal floor/roof sheets masquerading as side walls.
const SIDE_FACES=new WeakMap();
function sideFaces(F,y0,y1){const key=y0+'|'+y1;let cache=SIDE_FACES.get(F);if(!cache){cache=new Map();SIDE_FACES.set(F,cache);}if(cache.has(key))return cache.get(key);
  const st=.02,B=F.bounds,[NX,NY,NZ]=F.size,plane=NX*NY,nx=Math.max(1,Math.ceil((B[3]-B[0])/st)+1),nz=Math.max(1,Math.ceil((B[4]-B[1])/st)+1),lo=new Float32Array(nx*nz).fill(-9),hi=new Float32Array(nx*nz).fill(9),D=F.d;
  for(let z=1;z<NZ-1;z++){const y=-(F.origin[2]+(z+.5)*F.VS),left=y>=y0-.015&&y<=y0+.12,right=y>=y1-.12&&y<=y1+.015;if(!left&&!right)continue;
    for(let k=1;k<NY-1;k++)for(let i=1;i<NX-1;i++){const j=(z*NY+k)*NX+i;if(D[j]!==0)continue;const lateral=D[j-plane]+D[j+plane],vertical=D[j-NX]+D[j+NX],along=D[j-1]+D[j+1];if(lateral<4||lateral<Math.max(vertical,along)*.6)continue;
      const x=F.origin[0]+(i+.5)*F.VS,h=F.origin[1]+(k+.5)*F.VS,ix=Math.max(0,Math.min(nx-1,Math.floor((x-B[0])/st))),iz=Math.max(0,Math.min(nz-1,Math.floor((h-B[1])/st))),n=ix*nz+iz;if(left)lo[n]=Math.max(lo[n],y);if(right)hi[n]=Math.min(hi[n],y);}}
  const out={x0:B[0],z0:B[1],st,nx,nz,lo,hi};if(cache.size>=8)cache.delete(cache.keys().next().value);cache.set(key,out);return out;
}
G.RobotInterior={build,distance,pack,unpack,unpackBin,storageRear,rearAt,surfaceSamples,sideFaces};
})(globalThis);
