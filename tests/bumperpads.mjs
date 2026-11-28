// Bumper pads (2026-11-28). The sim rebuilds a built-in robot's bumper as clean pads along each side of its CAD bumper,
// closing the joints between CAD bumper pieces and keeping real openings. 5829's CAD bumper has a 16.5 cm opening beside its
// ramp, which was kept and showed as a gap at a corner; the owner asked for it filled (the profile's bumperJoin).
// 1. 5829: every side of the bumper is covered from corner to corner (no hole over 1 cm along any side).
// 2. Other built-in robots keep their pads as before (9995: the same sides and holes as with the default joint size).
//                                                                              node tests/bumperpads.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor/',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
async function sides(robot,join){const page=await b.newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>errs.push(robot+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
    if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
  await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,_v:3,field:'rebuilt',autoMode:'off',quality:'low',arena:false}));},robot);
  await page.goto(URL0,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
  const r=await page.evaluate(join=>{if(join!==undefined){RP.bumperJoin=join;delete ROBOT3D.userData.shell;}const sh=bumperShell(ROBOT3D);
    // each pad's box in the model: the side it lies on (its thin axis and sign) and its extent along that side
    const pads=sh.map(g=>{g.computeBoundingBox();const q=g.boundingBox,dx=q.max.x-q.min.x,dz=q.max.z-q.min.z,a=dx<dz?'x':'z',u=a==='x'?'z':'x';
      return {side:a+(q.min[a]+q.max[a]>0?'+':'-'),lo:q.min[u],hi:q.max[u]};});
    const out={};for(const p of pads)(out[p.side]||(out[p.side]=[])).push([p.lo,p.hi]);
    const lim={x:[Infinity,-Infinity],z:[Infinity,-Infinity]};for(const p of pads){const u=p.side[0]==='x'?'z':'x';lim[u][0]=Math.min(lim[u][0],p.lo);lim[u][1]=Math.max(lim[u][1],p.hi);}
    const res={};for(const [s,iv] of Object.entries(out)){iv.sort((a,b)=>a[0]-b[0]);const u=s[0]==='x'?'z':'x';let holes=[],at=lim[u][0];for(const [lo,hi] of iv){if(lo-at>0.01)holes.push(+(lo-at).toFixed(3));at=Math.max(at,hi);}
      if(lim[u][1]-at>0.01)holes.push(+(lim[u][1]-at).toFixed(3));res[s]={pads:iv.length,holes};}
    return res;},join);
  await page.close();return r;}
const s5829=await sides('5829');console.log('5829',JSON.stringify(s5829));
ok(Object.keys(s5829).length===4,'5829 has pads on four sides ('+Object.keys(s5829)+')');
ok(Object.values(s5829).every(v=>v.holes.length===0),'5829: every side is covered corner to corner ('+JSON.stringify(s5829)+')');
const a=await sides('9995'),d=await sides('9995',0.09);console.log('9995',JSON.stringify(a),'default joints',JSON.stringify(d));
ok(JSON.stringify(a)===JSON.stringify(d),'9995 keeps its pads as with the default joints');
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS bumper pads: 5829 covered corner to corner, other robots unchanged ERRORS []');process.exit(ck.length||errs.length?1:0);
