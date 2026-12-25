// Compare optimized field/bumper queries with the pre-optimization implementations (main 0628ce0).
// Check all numeric outputs exactly, including tangent contacts and field-cell boundaries.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const ctx=vm.createContext({assert,performance,console});
vm.runInContext(`
const FMAP={RES:.02,NX:47,NY:31,ready:true},clamp=(v,a,b)=>v<a?a:v>b?b:v,sgn=v=>v>0?1:v<0?-1:0;
${section('const FIELD_TILE_SHIFT=','function loadFieldMap(')}
${section('function gridAt(','function sdfGrad(')}
${section('function circleVsBot(','function collideBots(')}
${section('function circleVsApp(','function launchFuel(')}
${section('function netPinned(','function netKept(')}
${section('const NET_FIELD_SCRATCH=','// lowest overhead obstacle')}
function referenceGrid(arr,x,y,outside){const gx=(16.67-x)/FMAP.RES-0.5,gy=(8.235-y)/FMAP.RES-0.5;const i=Math.floor(gx),j=Math.floor(gy);
 if(i<0||j<0||i>=FMAP.NX-1||j>=FMAP.NY-1)return outside;const fx=gx-i,fy=gy-j,k=j*FMAP.NX+i;
 return (arr[k]*(1-fx)+arr[k+1]*fx)*(1-fy)+(arr[k+FMAP.NX]*(1-fx)+arr[k+FMAP.NX+1]*fx)*fy;}
function referenceDepth(x,y,z,sd,near){let d=Math.max(0,(FMAP.ready?referenceGrid(FMAP.bump,x,y,0):0)-z-.012);
 if(near&&referenceGrid(FMAP.minz,x,y,65535)/1000<z&&(!FMAP.top||referenceGrid(FMAP.top,x,y,0)/100>z))d=Math.max(d,-referenceGrid(sd,x,y,-.5));return d;}
function referenceCircle(b,cx,cy,cr){
 const c=Math.cos(b.th),s=Math.sin(b.th),dx=cx-b.x,dy=cy-b.y,lx=dx*c+dy*s,ly=-dx*s+dy*c;
 const qx=clamp(lx,-b.hx,b.hx),qy=clamp(ly,-b.hy,b.hy);let ddx=lx-qx,ddy=ly-qy,d=Math.hypot(ddx,ddy);
 if(d>=cr)return null;let nlx,nly,pen;
 if(d<1e-6){const ox=b.hx-Math.abs(lx),oy=b.hy-Math.abs(ly);if(ox<oy){nlx=-sgn(lx)||1;nly=0;pen=ox+cr;}else{nlx=0;nly=-sgn(ly)||1;pen=oy+cr;}}
 else{nlx=-ddx/d;nly=-ddy/d;pen=cr-d;}
 const nx=nlx*c-nly*s,ny=nlx*s+nly*c,px=b.x+qx*c-qy*s,py=b.y+qx*s+qy*c;return {nx,ny,pen,px,py};}
let seed=92;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296,N=FMAP.NX*FMAP.NY;
FMAP.bump=Float32Array.from({length:N},()=>rand()*.2);FMAP.bumpPeak=Math.max(...FMAP.bump);FMAP.minz=Uint16Array.from({length:N},()=>Math.floor(rand()*1000));
const top=Uint16Array.from({length:N},()=>Math.floor(rand()*160)),sd=Float32Array.from({length:N},()=>rand()*2-1);
let field=0,bumper=0,contacts=0;
for(let n=0;n<120000;n++){FMAP.ready=n%11!==0;FMAP.top=n%3?top:null;
 const i=n%7===0?Math.floor(rand()*FMAP.NX)-1:rand()*(FMAP.NX+2)-1,j=n%5===0?Math.floor(rand()*FMAP.NY)-1:rand()*(FMAP.NY+2)-1;
 const x=16.67-(i+.5)*FMAP.RES,y=8.235-(j+.5)*FMAP.RES,z=rand()*2-.15,near=n%4!==0;
 assert.ok(Object.is(fieldPointDepth(x,y,z,sd,near),referenceDepth(x,y,z,sd,near)),'field depth differs at '+n);field++;}
// Isolated obstacles and bumps, including a sample shared by four tiles at the interpolation boundary.
const sparseSdf=new Float32Array(N).fill(.3),sparseBump=new Float32Array(N);
for(const [i,j] of [[8,8],[16,9],[32,16],[46,30]]){sparseSdf[j*FMAP.NX+i]=-.3;sparseBump[j*FMAP.NX+i]=.22;}
sparseSdf.minTiles=fieldTiles(sparseSdf,false);
const bumpTiles=fieldTiles(sparseBump,true),worldX=i=>16.67-(i+.5)*FMAP.RES,worldY=j=>8.235-(j+.5)*FMAP.RES;
assert.equal(fieldTilesClear(sparseSdf.minTiles,worldX(7.95),worldX(7.8),worldY(7.93),worldY(7.8),0,false),false);
assert.equal(fieldTilesClear(bumpTiles,worldX(7.95),worldX(7.8),worldY(7.93),worldY(7.8),.1,true),false);
let clears=0;
for(let n=0;n<12000;n++){
 const x=worldX(rand()*(FMAP.NX+2)-1),y=worldY(rand()*(FMAP.NY+2)-1),limit=n%2?.004:.078;
 const exact=sdfAt(sparseSdf,x,y),contact=sdfContact(sparseSdf,x,y,limit);
 assert.equal(contact<limit,exact<limit);
 if(exact<limit)assert.equal(contact,exact);
 const x1=x+rand()*.08,y1=y+rand()*.08;
 const clearSdf=fieldTilesClear(sparseSdf.minTiles,x,x1,y,y1,0,false),clearBump=fieldTilesClear(bumpTiles,x,x1,y,y1,.1,true);
 if(!clearSdf&&!clearBump)continue;
 clears++;
 for(const px of [x,(x+x1)/2,x1])for(const py of [y,(y+y1)/2,y1]){
   if(clearSdf)assert.ok(sdfAt(sparseSdf,px,py)>=0);
   if(clearBump)assert.ok(gridAt(sparseBump,px,py,0)<=.1);
 }
}
assert.ok(clears>2000,'exercise clear regions in both grids');
for(let n=0;n<160000;n++){const b={x:rand()*16.54,y:rand()*8.07,th:(rand()-.5)*Math.PI*8,hx:.1+rand()*.6,hy:.1+rand()*.6},r=.01+rand()*.2;
 let x=b.x+(rand()-.5)*5,y=b.y+(rand()-.5)*5;
 if(n%4===0){const c=Math.cos(b.th),s=Math.sin(b.th),u=b.hx+r+(n%3-1)*Number.EPSILON,v=(rand()*2-1)*b.hy;x=b.x+u*c-v*s;y=b.y+u*s+v*c;}
 if(n%17===0){x=b.x;y=b.y;}const a=referenceCircle(b,x,y,r),v=circleVsBot(b,x,y,r),m=Math.sqrt(b.hx*b.hx+b.hy*b.hy)+r+1e-6;
 const cached=circleVsBot(b,x,y,r,{radius2:m*m,c:Math.cos(b.th),s:Math.sin(b.th)});assert.deepEqual(cached,v,'cached geometry at '+n);assert.equal(!!v,!!a,'contact presence at '+n);
 if(a){contacts++;for(const k in a)assert.ok(Object.is(a[k],v[k]),k+' differs at '+n);}bumper++;}
for(let n=0;n<20000;n++){
 const b={x:rand()*17,y:rand()*8,th:(rand()-.5)*Math.PI*8,app:{x0:.24,x1:.4+rand()*.5,hw:.2+rand()*.4}},R=.075;
 const A=b.app,pc=Math.cos(b.th),ps=Math.sin(b.th),radius=Math.hypot(A.x1,A.hw)+R+1e-6;
 const x=b.x+(rand()-.5)*3,y=b.y+(rand()-.5)*3;
 assert.deepEqual(circleVsApp(b,x,y,R,{pc,ps,appRadius2:radius*radius}),circleVsApp(b,x,y,R));
}
const BALL_R=.075,RS={hb:[]},RP={hop:{top:.5}},bodyHeight=()=>.5;
function referenceNet(z){const out=[],R=BALL_R,lim=Math.max(RP.hop.top,z.rim)+.005;
 const up=RS.hb.filter(o=>o.hz+R>lim&&o.hx>z.x0&&o.hx<z.x1&&o.hy>z.y0&&o.hy<z.y1);
 if(!up.length)return out;
 for(let x=z.x0;x<=z.x1+1e-6;x+=.05)for(let y=z.y0;y<=z.y1+1e-6;y+=.05){let h=z.rim,hh=0;
   for(const o of up){const r=Math.hypot(x-o.hx,y-o.hy),t=r<R?o.hz+Math.sqrt(R*R-r*r)+.004:o.hz+R+.004-(r-R)*.9;if(t>h)h=t;if(r<R*.9&&t>hh)hh=t;}
   const e=Math.min(1,Math.min(x-z.x0,z.x1-x,y-z.y0,z.y1-y)/.04);h=z.rim+Math.max(0,h-z.rim)*(e*e*(3-2*e));if(h>bodyHeight()+.005)out.push([x,y,h,hh]);}
 return out;}
for(let n=0;n<300;n++){
 const z={x0:-.25,x1:.25+rand()*.55,y0:-.3,y1:.3,rim:.4+rand()*.25};
 RS.hb=Array.from({length:n%75},()=>({hx:rand()-.4,hy:rand()*.8-.4,hz:.25+rand()*.58}));
 assert.deepEqual(netField(z),referenceNet(z),'net support geometry at trial '+n);
}
// Compare full wheel loads, body supports and tilt for a drive from flat carpet onto a ramp and back.
// The second robot always uses the exact point samples. Include an off-grid edge and replacement geometry.
{
 const FM='rebuilt',GM=null,GM_H=null,GRAV=9.81;let simTime=0,reads=0;
 const bumpAt=(x,y)=>{reads++;return gridAt(FMAP.bump,x,y,0);};
 ${section('function bumpGrad(','/* robot vs CAD obstacles')}
 ${section('function terrainPoints(','/* ---------------- field geometry')}
 Object.assign(FMAP,{ready:true,NX:220,NY:160,bump:new Float32Array(220*160)});
 for(let j=45;j<119;j++)for(let i=82;i<112;i++)FMAP.bump[j*FMAP.NX+i]=.008*Math.min(i-81,112-i);
 const tiles=fieldTiles(FMAP.bump,true);
 const bot=()=>({hx:.43,hy:.38,m:55,mods:[{px:.29,py:.25},{px:.29,py:-.25},{px:-.29,py:.25},{px:-.29,py:-.25}]});
 const a=bot(),b=bot();
 let skipped=0,rough=0;
 for(let t=0;t<95;t++){
   // Move smoothly for several queries within the cached area, teleport across the field, then change the footprint.
   const i=t<75?42+t*1.55:t<85?219:t-40;
   if(t===85)for(const robot of [a,b]){robot.hx=.48;robot.mods[0].px=.75;}
   for(const robot of [a,b])Object.assign(robot,{x:worldX(i),y:worldY(78+Math.sin(t*.23)*5),th:t*.13});
   simTime=t*.01;FMAP.bump.maxTiles=tiles;reads=0;terrainSolve(a);if(!reads)skipped++;if(a.N)rough++;
   FMAP.bump.maxTiles=null;terrainSolve(b);
   assert.deepEqual(a,b,'terrain support, tilt and hysteresis at step '+t);
 }
 assert.ok(skipped>0&&rough>0,'exercise both the flat region and exact support triangle paths');
 // A newly loaded terrain map can put a raised cell under a wheel in a previously clear region.
 const p=bot(),q=bot();for(const robot of [p,q])Object.assign(robot,{x:worldX(42),y:worldY(70),th:0});
 FMAP.bump.maxTiles=tiles;reads=0;terrainSolve(p);assert.equal(reads,0);
 const wheel=p.mods[0],i=Math.floor((16.67-p.x-wheel.px)/FMAP.RES-.5),j=Math.floor((8.235-p.y-wheel.py)/FMAP.RES-.5);
 FMAP.bump=new Float32Array(FMAP.bump);FMAP.bump[j*FMAP.NX+i]=.1;FMAP.bump[(j+1)*FMAP.NX+i]=.1;
 FMAP.bump.maxTiles=fieldTiles(FMAP.bump,true);reads=0;terrainSolve(p);assert.ok(reads>0);
 FMAP.bump.maxTiles=null;terrainSolve(q);assert.deepEqual(p,q);
 console.log('PASS exact terrain support for flat carpet, bumps, map boundaries and replacement geometry');
}
assert.ok(contacts>5000);console.log('PASS exact collision hot paths:',field,'field samples, 12000 tiled queries,',bumper,'bumper queries,',contacts,'contacts and 300 net piles ERRORS []');
`,ctx);
