// Lighter robot copies (2026-12-18). Low graphics draws a robot from its 1 cm vertex-clustered copy even up close, Potato and
// far robots from the 2.5 cm one. Clustering drops whatever is narrower than a cell (the field's batch clustering cut holes in
// its shelves the same way), so every copied mesh of 5829 and 9995 is checked: of 1,500 seeded samples on the full mesh, at
// most 1 % may be further than 1.25 cells from the copy. On 2026-12-18 none were.
//   node tests/robotlod.mjs [dist] [robot]
import { chromium } from 'playwright';import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||'dist'),ROB=process.argv[3]||'5829';
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:640,height:400}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(VENDOR,f),contentType:'application/javascript'});if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"robots":[],"iceServers":[]}'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(r=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:r,field:'rebuilt',askedName:true,quality:'low',autoMode:'off',alliance:'blue'}));},ROB);
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
const R=await page.evaluate(()=>{startFromMenu('free');closeMenu();const out=[];let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const tri=(g)=>{const pa=g.attributes.position,dq=deqOf(pa),I=g.index?g.index.array:null,n=I?I.length:pa.count,T=[];for(let t=0;t<n;t+=3){const v=[0,1,2].map(k=>{const q=I?I[t+k]:t+k;return [pa.getX(q)/dq,pa.getY(q)/dq,pa.getZ(q)/dq];});T.push(v);}return T;};
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cp=(p,a,b,c)=>{const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a);const n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];let best=1e9;const nn=dot(n,n);
    if(nn>1e-18){const d=dot(ap,n)/nn,q=[p[0]-n[0]*d,p[1]-n[1]*d,p[2]-n[2]*d],v0=sub(q,a),d00=dot(ab,ab),d01=dot(ab,ac),d11=dot(ac,ac),d20=dot(v0,ab),d21=dot(v0,ac),den=d00*d11-d01*d01,v=(d11*d20-d01*d21)/den,w=(d00*d21-d01*d20)/den;if(v>=0&&w>=0&&v+w<=1)return Math.abs(d)*Math.sqrt(nn);}
    for(const [u,w] of [[a,b],[b,c],[c,a]]){const e=sub(w,u),t=Math.max(0,Math.min(1,dot(sub(p,u),e)/Math.max(1e-18,dot(e,e)))),q=[u[0]+e[0]*t-p[0],u[1]+e[1]*t-p[1],u[2]+e[2]*t-p[2]];best=Math.min(best,Math.sqrt(dot(q,q)));}return best;};
  for(const [o,g] of lodList(playerMesh).map(x=>[x[0],x[1]])){const L=lodGeometry(g);if(!L)continue;const F=tri(g);let area=0;const cum=[];for(const t of F){const u=sub(t[1],t[0]),w=sub(t[2],t[0]);area+=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;cum.push(area);}
    for(const [k,cell] of [[0,0.01],[1,0.025]]){if(!L[k]||(k===1&&L[1]===L[0]))continue;const T=tri(L[k]),C=0.03,grid=new Map(),key=(i,j,l)=>i+','+j+','+l,tol=cell*1.25;
      for(const t of T){const lo=[0,1,2].map(a=>Math.floor((Math.min(t[0][a],t[1][a],t[2][a])-tol)/C)),hi=[0,1,2].map(a=>Math.floor((Math.max(t[0][a],t[1][a],t[2][a])+tol)/C));for(let i=lo[0];i<=hi[0];i++)for(let j=lo[1];j<=hi[1];j++)for(let l=lo[2];l<=hi[2];l++){const K=key(i,j,l);(grid.get(K)||grid.set(K,[]).get(K)).push(t);}}
      const N=1500;let miss=0;const where=[];for(let s=0;s<N;s++){const r=rnd()*area;let a=0,b=cum.length-1;while(a<b){const m=(a+b)>>1;if(cum[m]<r)a=m+1;else b=m;}const t=F[a];let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v;}const p=[0,1,2].map(q=>t[0][q]+u*(t[1][q]-t[0][q])+v*(t[2][q]-t[0][q]));
        const Lc=grid.get(key(Math.floor(p[0]/C),Math.floor(p[1]/C),Math.floor(p[2]/C)));let ok=false;if(Lc)for(const q of Lc)if(cp(p,q[0],q[1],q[2])<tol){ok=true;break;}if(!ok){miss++;if(where.length<4)where.push(p.map(x=>+x.toFixed(2)));}}
      out.push({mesh:(o.parent?.name||'')+'/'+(o.name||''),cell,tris:F.length,lodTris:T.length,areaCm2:+(area*1e4).toFixed(0),missPct:+(100*miss/N).toFixed(1),where});}}
  return out;});
for(const r of R.sort((a,b)=>b.missPct*b.areaCm2-a.missPct*a.areaCm2))console.log(JSON.stringify(r));
const bad=R.filter(r=>r.missPct>1);console.log(bad.length?'FAIL '+ROB+' copies missing surface: '+bad.map(r=>r.mesh+' '+r.cell*100+' cm '+r.missPct+'%').join(', ')+' ERRORS '+JSON.stringify(errs):'PASS '+ROB+' lighter copies ('+R.length+') keep the whole robot (no sample over 1.25 cells away) ERRORS '+JSON.stringify(errs));await browser.close();process.exit(bad.length||errs.length||!R.length?1:0);
