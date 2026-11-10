// The drawn net leaves the shooter open: no net cell is drawn over the hood's footprint (the gap between the hood and the
// shooter roller, where fuel comes out), while the rest of the open top stays covered.   node tests/netshooter.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||new URL('../dist',import.meta.url).pathname);
const errs=[];let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++;};
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
for(const robot of ['5829']){
  const page=await browser.newPage({viewport:{width:1000,height:560}});page.on('pageerror',e=>errs.push(robot+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
  await page.addInitScript(rb=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:rb,_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',askedName:true,quality:'low',arena:false,net:true}));},robot);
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
  ok(r.over===0,robot+': no net drawn over the hood/shooter');
  ok(r.front>0&&r.cells>r.full*0.8,robot+': the rest of the open top is still covered ('+r.cells+' of '+r.full+' cells)');
  if(robot==='5829'){ok(!!r.k&&r.k.x1>r.z.x0+0.02&&r.k.x1<-0.05&&r.q.x<r.k.x1,'5829: the net ends at the hood\'s top edge ('+(r.k&&r.k.x1.toFixed(3))+'), short of the shooter roller, and still reaches back over the hopper');ok(r.cells<r.full,'5829: the net is cut back from the hood');}
  await page.close();}
await browser.close();
console.log('ERRORS',JSON.stringify(errs));if(bad||errs.length)process.exit(1);
