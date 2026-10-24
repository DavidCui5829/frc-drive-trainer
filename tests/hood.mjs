// Hood collision from the CAD: 9995 drives forward into the trench lane with its hood held fully up (0.59 m, above the
// 0.565 m roof) and is stopped at the trench edge; with the hood stowed (0.54 m) it drives under. Also checks the hood
// profile was read from the model for both robots.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const R={},errs=[];
for(const rob of ['9995','5829']){const page=await browser.newPage({ viewport:{ width:640, height:400 } });page.on('pageerror',e=>errs.push(rob+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
  await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,_v:3,field:'rebuilt',alliance:'blue',quality:'low'}));},rob);
  await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:200000});
  R[rob]=await page.evaluate(()=>{closeMenu();const P=player,sh=RP.shot,out={prof:(hoodProfile(playerMesh)||[]).length};
    const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f&&i%20===0)f();}};
    const go=(up,turret)=>{spawnBalls();rebuildBallMesh();P.x=3.0;P.y=0.66;P.th=0;P.vx=P.vy=P.w=0;RS.deploy=0;hopClear();run(0.2);
      window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:-0.6,rx:0};};let xmax=0,hmax=0;
      run(4,()=>{if(up){RS.hoodDeg=sh.hoodMax;RS.hood=1;}if(turret!=null)RS.turret=turret;xmax=Math.max(xmax,P.x);const h=hoodPts();if(h&&h.length)hmax=Math.max(hmax,...h.map(q=>q[2]));});window.__ap=null;
      return {xmax:+xmax.toFixed(3),hoodTop:+hmax.toFixed(3)};};
    if(RP.kind==='turret'){out.up=go(true,null);out.upTurned=go(true,-1.2);out.down=go(false,null);}
    return out;});
  await page.close();}
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const T=R['9995'],ok=R['9995'].prof>5&&R['5829'].prof>5&&T.up.xmax<4.3&&T.up.hoodTop>0.565&&T.upTurned.xmax<4.4&&T.down.xmax>4.8&&!errs.length;
console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
