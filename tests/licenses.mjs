// What's new -> Licenses opens the third-party notices (every open-source library and font the site ships, with its license),
// on the deployed build (assets/ as files over http) and the single-file build (the notices are a data: URL there).
import { chromium } from 'playwright';import path from 'node:path';import http from 'node:http';import fs from 'node:fs';
const VENDOR=new URL('./vendor',import.meta.url).pathname,D=path.resolve(process.argv[2]||'dist'),PORT=8811;
const types={'.html':'text/html','.js':'application/javascript','.txt':'text/plain','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf','.wasm':'application/wasm','.svg':'image/svg+xml','.mp3':'audio/mpeg','.json':'application/json'};
const srv=http.createServer((q,r)=>{const p=decodeURIComponent(new URL(q.url,'http://x').pathname),f=path.join(D,'vercel',p==='/'?'index.html':p);if(!f.startsWith(path.join(D,'vercel'))||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>srv.listen(PORT,'127.0.0.1',ok));
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),errs=[],out=[];
try{for(const [label,url] of [['deployed build',`http://127.0.0.1:${PORT}/`],['single-file build','file://'+path.join(D,'index.html')]]){
  const ctx=await b.newContext();await ctx.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{}'});return /^(file|data|blob):|127\.0\.0\.1/.test(u)?r.continue():r.abort();});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(label+': '+e.message));await p.goto(url);await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:200000});
  await p.evaluate(()=>nav('news'));await p.waitForSelector('#newsLicenses',{state:'visible'});
  const [tab]=await Promise.all([ctx.waitForEvent('page'),p.click('#newsLicenses')]);await tab.waitForFunction(()=>location.href.startsWith('blob:')&&document.body&&document.body.innerText.length>1000,null,{timeout:20000});
  const t=await tab.evaluate(()=>document.body.innerText);
  out.push({label,chars:t.length,three:t.includes('Three.js Authors'),meshopt:t.includes('Arseny Kapoulkine'),peerjs:t.includes('Michelle Bu'),draco:t.includes('Apache License'),fonts:(t.match(/SIL OPEN FONT LICENSE/g)||[]).length,first:/not\s+affiliated with/.test(t)});await ctx.close();}}
finally{await b.close();srv.close();}
console.log(JSON.stringify(out),'ERRORS',JSON.stringify(errs));
const ok=out.length===2&&out.every(o=>o.chars>20000&&o.three&&o.meshopt&&o.peerjs&&o.draco&&o.fonts===2&&o.first)&&!errs.length;
console.log(ok?'PASS What\'s new -> Licenses opens the full third-party notices on the deployed and single-file builds':'FAIL');process.exit(ok?0:1);
