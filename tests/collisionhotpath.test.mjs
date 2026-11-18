// Compare optimized field/bumper queries with the pre-optimization implementations (main 0628ce0).
// Check all numeric outputs exactly, including tangent contacts and field-cell boundaries.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const ctx=vm.createContext({assert,performance,console});
vm.runInContext(`
const FMAP={RES:.02,NX:47,NY:31,ready:true},clamp=(v,a,b)=>v<a?a:v>b?b:v,sgn=v=>v>0?1:v<0?-1:0;
${section('function gridAt(','const sdfAt=')}
${section('function circleVsBot(','function collideBots(')}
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
for(let n=0;n<160000;n++){const b={x:rand()*16.54,y:rand()*8.07,th:(rand()-.5)*Math.PI*8,hx:.1+rand()*.6,hy:.1+rand()*.6},r=.01+rand()*.2;
 let x=b.x+(rand()-.5)*5,y=b.y+(rand()-.5)*5;
 if(n%4===0){const c=Math.cos(b.th),s=Math.sin(b.th),u=b.hx+r+(n%3-1)*Number.EPSILON,v=(rand()*2-1)*b.hy;x=b.x+u*c-v*s;y=b.y+u*s+v*c;}
 if(n%17===0){x=b.x;y=b.y;}const a=referenceCircle(b,x,y,r),v=circleVsBot(b,x,y,r),m=Math.sqrt(b.hx*b.hx+b.hy*b.hy)+r+1e-6;
 const cached=circleVsBot(b,x,y,r,{radius2:m*m,c:Math.cos(b.th),s:Math.sin(b.th)});assert.deepEqual(cached,v,'cached geometry at '+n);assert.equal(!!v,!!a,'contact presence at '+n);
 if(a){contacts++;for(const k in a)assert.ok(Object.is(a[k],v[k]),k+' differs at '+n);}bumper++;}
const BALL_R=.075,RS={hb:[]},RP={hop:{top:.5}},bodyHeight=()=>.5;
function referenceNet(z){const out=[],R=BALL_R,lim=Math.max(RP.hop.top,z.rim)+.005;
 const up=RS.hb.filter(o=>o.hz+R>lim&&o.hx>z.x0&&o.hx<z.x1&&o.hy>z.y0&&o.hy<z.y1);
 if(!up.length)return out;
 for(let x=z.x0;x<=z.x1+1e-6;x+=.05)for(let y=z.y0;y<=z.y1+1e-6;y+=.05){let h=z.rim,hh=0;
   for(const o of up){const r=Math.hypot(x-o.hx,y-o.hy),t=r<R?o.hz+Math.sqrt(R*R-r*r)+.004:o.hz+R+.004-(r-R)*.9;if(t>h)h=t;if(r<R*.9&&t>hh)hh=t;}
   const e=Math.min(1,Math.min(x-z.x0,z.x1-x,y-z.y0,z.y1-y)/.04);h=z.rim+Math.max(0,h-z.rim)*e*e*(3-2*e);if(h>bodyHeight()+.005)out.push([x,y,h,hh]);}
 return out;}
for(let n=0;n<300;n++){
 const z={x0:-.25,x1:.25+rand()*.55,y0:-.3,y1:.3,rim:.4+rand()*.25};
 RS.hb=Array.from({length:n%75},()=>({hx:rand()-.4,hy:rand()*.8-.4,hz:.25+rand()*.58}));
 assert.deepEqual(netField(z),referenceNet(z),'net support geometry at trial '+n);
}
assert.ok(contacts>5000);console.log('PASS exact collision hot paths:',field,'field samples,',bumper,'bumper queries,',contacts,'contacts and 300 net piles ERRORS []');
`,ctx);
