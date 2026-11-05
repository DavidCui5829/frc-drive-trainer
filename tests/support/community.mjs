// Test helper: load a published community robot (fetched from the live site's API through the test's own network
// route, with CORS added) into a page served from dist. Usage: await openCommunity(browser,dist,id[,setup])
import path from 'node:path';import http from 'node:http';import fs from 'node:fs';
const API='https://frc-drive-trainer.davidcuizhh1.workers.dev';
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg'};
export async function serve(dist){const root=path.resolve(dist);const s=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
  await new Promise(ok=>s.listen(0,'127.0.0.1',ok));return {url:'http://127.0.0.1:'+s.address().port,close:()=>s.close()};}
export async function openCommunity(browser,site,id,opts={}){const vendor=path.resolve('tests/vendor');const page=await browser.newPage({viewport:{width:640,height:480}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{const u=r.request().url();
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});
    if(/\/api\/robots(\/|\?|$)/.test(u)&&r.request().method()==='GET'){const p=new URL(u);try{const res=await fetch(API+p.pathname+p.search);const body=Buffer.from(await res.arrayBuffer());return r.fulfill({status:res.status,body,headers:{'Content-Type':res.headers.get('content-type')||'application/octet-stream','Access-Control-Allow-Origin':'*'}});}catch(e){return r.abort();}}
    return u.startsWith(site)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(o=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',...(o.settings||{})}));},opts);
  await page.goto(site+'/');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  await page.evaluate(()=>{nav('robots');});await page.waitForFunction(id=>!!ROBOTS[id],id,{timeout:60000});
  await page.evaluate(id=>new Promise(res=>swapRobot(id,res)),id);await page.waitForFunction(id=>S.robot===id&&window.__robotLoaded,id,{timeout:180000});
  await page.evaluate(()=>{paused=true;closeMenu();CDOWN.t=0;});return {page,errors};}
