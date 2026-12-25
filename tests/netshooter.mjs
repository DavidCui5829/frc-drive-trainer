// The team's own 5829 keeps its hand-set net (the hopper's net zone, from the hood's front edge, drawn whole). Imported robots get the wider cover
// with the shooter left open (netCover / netKeep).   node tests/netshooter.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||new URL('../dist',import.meta.url).pathname);
const errs=[];let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++;};
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
for(const robot of ['5829']){
  const page=await browser.newPage({viewport:{width:1000,height:560}});page.on('pageerror',e=>errs.push(robot+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
  await page.addInitScript(rb=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:rb,_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',askedName:true,quality:'low',arena:false,net:true}));},robot);
  await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&FIELD3D&&LD.done,null,{timeout:200000});
  await page.evaluate(()=>closeMenu());await page.waitForTimeout(1500);
  const r=await page.evaluate(()=>{const N=playerMesh.userData.net,z=netCover(),k=netKeep(playerMesh);if(!N||!z)return null;
    const ix=N.geo.index.array,P=N.geo.attributes.position,q=shooterSpot();let over=0,cells=0,front=0;
    for(let t=0;t<N.geo.index.count;t+=3){const x=(P.getX(ix[t])+P.getX(ix[t+1])+P.getX(ix[t+2]))/3,y=-(P.getZ(ix[t])+P.getZ(ix[t+1])+P.getZ(ix[t+2]))/3;cells++;
      if(k&&x>k.x0+0.02&&x<k.x1-0.02&&y>k.y0+0.02&&y<k.y1-0.02)over++;if(x>z.x1-0.05)front++;}
    return {k,z,q,over,cells,front,full:N.NX*N.NY*2,tent:!!N.tent};});
  console.log(robot,JSON.stringify(r));
  if(!r||r.tent){ok(!!r,robot+': has a net');continue;}
  // the team's own 5829 keeps its hand-set net: exactly the hopper's net zone, drawn whole
  const nz=await page.evaluate(()=>netZone());
  ok(r.k===null&&r.cells===r.full,'5829: the net is drawn whole ('+r.cells+' of '+r.full+' cells)');
  ok(['x0','x1','y0','y1'].every(k=>Math.abs(r.z[k]-nz[k])<1e-9)&&Math.abs(r.z.x0-0.005)<1e-9&&Math.abs(r.z.y1-0.32)<1e-9,'5829: the net is the hopper net zone (x '+r.z.x0+' to '+r.z.x1+', y +-'+r.z.y1+')');
  await page.close();}
await browser.close();
console.log('ERRORS',JSON.stringify(errs));if(bad||errs.length)process.exit(1);
