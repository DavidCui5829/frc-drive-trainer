// Every match starts on a fresh battery: drain it in free drive (single player, then splitscreen), start a match, check it is full.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const D=process.argv[2]||fileURLToPath(new URL('../dist', import.meta.url));const URL0='file://'+path.resolve(D)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const b=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const ctx=await b.newContext({viewport:{width:640,height:400}});const errs=[];
await ctx.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,robot:'5829',p2:{robot:'9995',alliance:'blue',station:3}}));});
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(URL0,{waitUntil:'commit'});await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:180000});
const R={};
R.single=await p.evaluate(()=>{closeMenu();battery.ah=1.5;battery.Isum=40;battery.V=9.1;battery.brown=true;if(match.on)$('b-match').click();$('b-match').click();return {V:+battery.V.toFixed(2),ah:battery.ah,Isum:battery.Isum,brown:battery.brown,Voc:K.Voc};});
await p.evaluate(()=>{$('b-match').click();startSplit('free');});await p.waitForFunction(()=>SPLIT&&SPLIT.c.length===2,null,{timeout:60000});
R.split=await p.evaluate(()=>{splitEach(()=>{battery.ah=2;battery.Isum=30;battery.V=8.5;});$('b-match').click();const o=[];splitEach(()=>o.push([+battery.V.toFixed(2),battery.ah,battery.Isum]));return o;});
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const full=v=>Math.abs(v-R.single.Voc)<1e-6;
const ok=full(R.single.V)&&R.single.ah===0&&!R.single.brown&&R.split.every(x=>full(x[0])&&x[1]===0&&x[2]===0)&&!errs.length;console.log(ok?'PASS':'FAIL');await b.close();process.exit(ok?0:1);
