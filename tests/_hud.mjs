import { chromium } from 'playwright';
const VENDOR=new URL('./vendor', import.meta.url).pathname;const URL0='file:///home/user/frc-drive-trainer/dist/index.html';
const b=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });const ctx=await b.newContext({viewport:{width:1280,height:720}});
await ctx.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)|peerjs/.test(u))return r.abort();return r.continue();});
await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,robot:'5829'}));});
const p=await ctx.newPage();await p.goto(URL0,{waitUntil:'commit',timeout:120000});await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:240000});
await p.evaluate(()=>{startFromMenu('match');match.phase='teleop';match.t=98.4;});await p.waitForTimeout(4000);
await p.screenshot({path:'/tmp/claude-0/-home-user/60b2adc8-d851-5078-adb2-4e54182a5c81/scratchpad/hud_shift.png',clip:{x:0,y:0,width:1280,height:200}});
console.log(await p.evaluate(()=>[document.getElementById('bcPhase').textContent,JSON.stringify(hubPhase())]));await b.close();
