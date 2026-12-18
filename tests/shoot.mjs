import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url)); // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';const cases=JSON.parse(process.argv[4]);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 720 } });
const errs=[]; page.on("pageerror", e => errs.push("PAGE: "+e.message+" "+(e.stack||"").split("\n").slice(1,4).join(" | ")));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(r=>{try{const s=JSON.parse(localStorage.getItem('drivetrainer5829')||'{}');s.robot=r;s._v=3;s.field='rebuilt';localStorage.setItem('drivetrainer5829',JSON.stringify(s));}catch(e){}},robot);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,{timeout:90000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
for(const C of cases){
 const r=await page.evaluate((C)=>{const P=player;const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f&&i%400===0)f();}};
  let ap={lx:0,ly:0,rx:0};let want=true,shoot=false;window.__ap=()=>{RS.want=want;RS.shoot=shoot;return ap;};
  spawnBalls();rebuildBallMesh();GAME.score={blue:0,red:0};GAME.fuel={blue:0,red:0};GAME.shotsFired=0;
  P.x=C.x;P.y=C.y;P.th=C.th;P.vx=P.vy=P.w=0;RS.deploy=1;RS.slide=1;RS.slapT=1;if(RP.push){RS.push=RS.pushT=RP.push.ext;}run(0.2);want=false;preloadFuel(C.n||24);run(0.8);
  const n0=RS.held,t0=simTime;shoot=true;if(C.strafe)ap={lx:C.strafe,ly:0,rx:0};const trace=[];let tEmpty=null;
  let apex=0;const shotT=[];let lastN=GAME.shotsFired;run(C.t||8,()=>{for(const o of balls)if(o.st==='air'&&o.shot)apex=Math.max(apex,o.z);if(GAME.shotsFired>lastN){for(let q=lastN;q<GAME.shotsFired;q++)shotT.push(simTime-t0);lastN=GAME.shotsFired;}trace.push([+(simTime-t0).toFixed(1),RS.shot.mode,+RS.shot.d.toFixed(2),+(RS.dumpAng||0).toFixed(1),Math.round(RS.rpm),Math.round(RS.rpmT),+RS.hoodDeg.toFixed(1),RS.held,RS.shot.ready?1:0,RS.shot.why]);if(RS.held===0&&tEmpty===null)tEmpty=simTime-t0;});
  shoot=false;ap={lx:0,ly:0,rx:0};run(3);
  const bps=shotT.length>2?+((shotT.length-1)/(shotT[shotT.length-1]-shotT[0])).toFixed(2):0;const gaps=shotT.slice(1).map((t,i)=>t-shotT[i]);const inZone=balls.filter(o=>o.st==='floor'&&(S.alliance==='red'?o.x>L-RB_LAYOUT.zoneX:o.x<RB_LAYOUT.zoneX)).length;return {case:C,bps,gapMin:gaps.length?+Math.min(...gaps).toFixed(3):0,gapMax:gaps.length?+Math.max(...gaps).toFixed(3):0,apex:+apex.toFixed(2),inZoneFloor:inZone,start:n0,left:RS.held,shots:GAME.shotsFired,scored:GAME.score[ownAl()],fuelHub:GAME.fuel[ownAl()],tEmpty:tEmpty&&+tEmpty.toFixed(2),endPose:[+P.x.toFixed(2),+P.y.toFixed(2),+(P.th*57.3).toFixed(0)],trace:trace.filter((_,i)=>i%5===0)};},C);
 console.log(JSON.stringify(r));}
console.log('ERRORS',JSON.stringify(errs));
await browser.close();
