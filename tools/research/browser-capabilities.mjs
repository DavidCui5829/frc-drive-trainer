// Research probe only: loads a local build, checks actual APIs and a few bounded operations.
// No production writes, network services, dependency installation or gameplay performance claims.
// Usage: CHROME_PATH=/usr/bin/chromium node tools/research/browser-capabilities.mjs dist [output.json]
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serveSite} from '../../tests/support/static-site.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const dist=path.resolve(process.argv[2]||path.join(root,'dist'));
const output=process.argv[3]&&path.resolve(process.argv[3]);
const site=await serveSite(dist);
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
    args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({viewport:{width:1000,height:640}}),errors=[];
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),name=url.pathname.split('/').pop();
    if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))
      return route.fulfill({path:path.join(root,'tests/vendor',name),contentType:'application/javascript'});
    if(url.origin===site.origin)return route.continue();
    return route.abort(); // never contact public rooms, scores, analytics, fonts or third-party services
  });
  await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,uiOff:true})));
  await page.goto(site.origin,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>typeof renderer!=='undefined'&&typeof LD!=='undefined'&&LD.done&&FMAP.ready,null,{timeout:180000});
  const app=await page.evaluate(async()=>{
    paused=true;window.__noDraw=true;
    const gl=renderer.getContext(),exts={};
    for(const name of ['KHR_parallel_shader_compile','EXT_disjoint_timer_query_webgl2','WEBGL_multi_draw',
      'WEBGL_compressed_texture_s3tc','WEBGL_compressed_texture_etc','WEBGL_compressed_texture_astc',
      'EXT_texture_compression_bptc','WEBGL_provoking_vertex'])exts[name]=!!gl.getExtension(name);
    const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const until=async(fn,ms=1500)=>{const end=performance.now()+ms;do{if(fn())return true;await sleep(8);}while(performance.now()<end);return false;};
    const shader={extension:exts.KHR_parallel_shader_compile,completed:false,linked:false};
    if(shader.extension){
      const ext=gl.getExtension('KHR_parallel_shader_compile'),p=gl.createProgram(),v=gl.createShader(gl.VERTEX_SHADER),f=gl.createShader(gl.FRAGMENT_SHADER);
      try{
        const v2=renderer.capabilities.isWebGL2;
        gl.shaderSource(v,v2?'#version 300 es\nvoid main(){gl_Position=vec4(0,0,0,1);}':'void main(){gl_Position=vec4(0,0,0,1);}');
        gl.shaderSource(f,v2?'#version 300 es\nprecision mediump float;out vec4 c;void main(){c=vec4(1);}'
          :'precision mediump float;void main(){gl_FragColor=vec4(1);}');
        gl.compileShader(v);gl.compileShader(f);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);
        shader.completed=await until(()=>gl.getProgramParameter(p,ext.COMPLETION_STATUS_KHR));
        if(shader.completed)shader.linked=!!gl.getProgramParameter(p,gl.LINK_STATUS);
      }finally{gl.deleteProgram(p);gl.deleteShader(v);gl.deleteShader(f);}
    }
    const timer={extension:exts.EXT_disjoint_timer_query_webgl2,completed:false,disjoint:null,resultNanoseconds:null};
    if(timer.extension&&renderer.capabilities.isWebGL2){
      const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),q=gl.createQuery();
      try{
        gl.beginQuery(ext.TIME_ELAPSED_EXT,q);gl.clear(gl.COLOR_BUFFER_BIT);gl.endQuery(ext.TIME_ELAPSED_EXT);gl.flush();
        timer.completed=await until(()=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE));
        timer.disjoint=!!gl.getParameter(ext.GPU_DISJOINT_EXT);
        if(timer.completed&&!timer.disjoint)timer.resultNanoseconds=gl.getQueryParameter(q,gl.QUERY_RESULT);
      }finally{gl.deleteQuery(q);}
    }
    const fence={api:typeof gl.fenceSync==='function',completed:false};
    if(fence.api){const s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);try{gl.flush();
      fence.completed=await until(()=>{const r=gl.clientWaitSync(s,0,0);return r===gl.ALREADY_SIGNALED||r===gl.CONDITION_SATISFIED;});
    }finally{gl.deleteSync(s);}}
    let simd=false;
    try{simd=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,22,1,20,0,253,12,...Array(16).fill(0),11]));}catch{}
    let workerResult;
    const code=`onmessage=e=>{let webgl2=false,canvas2d=false;try{webgl2=!!new OffscreenCanvas(1,1).getContext('webgl2');canvas2d=!!new OffscreenCanvas(1,1).getContext('2d');}catch{}
      const b=e.data;postMessage({webgl2,canvas2d,offscreen:typeof OffscreenCanvas==='function',byte:b[0],buffer:b.buffer},[b.buffer]);};`;
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));let worker;
    try{
      worker=new Worker(url);const bytes=new Uint8Array(1024*1024);bytes[0]=42;
      const reply=new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(new Error('Worker probe timed out')),5000);
        worker.onmessage=e=>{clearTimeout(t);resolve(e.data);};worker.onerror=()=>{clearTimeout(t);reject(new Error('Worker probe failed'));};});
      worker.postMessage(bytes,[bytes.buffer]);const detached=bytes.byteLength===0,r=await reply;
      workerResult={offscreen:r.offscreen,webgl2:r.webgl2,canvas2d:r.canvas2d,originalBufferDetached:detached,
        returnedBytes:r.buffer.byteLength,returnedMarker:r.byte};
    }catch(e){workerResult={error:e.message};}finally{worker?.terminate();URL.revokeObjectURL(url);}
    let webgpu={api:!!navigator.gpu,adapter:false,status:'api-unavailable'};
    if(navigator.gpu){let t;try{
      const result=await Promise.race([navigator.gpu.requestAdapter().then(adapter=>({adapter})),
        new Promise(resolve=>{t=setTimeout(()=>resolve({timeout:true}),2500);})]);
      webgpu.adapter=!!result.adapter;webgpu.status=result.timeout?'timeout':result.adapter?'adapter-returned':'null-adapter';
    }catch(e){webgpu.status='request-error';webgpu.error=e.name;}finally{clearTimeout(t);}}
    const glError=gl.getError();
    return {build:window.BUILD||null,version:window.VERSION||null,secureContext:isSecureContext,crossOriginIsolated,
      threeRevision:THREE.REVISION,webgl2:renderer.capabilities.isWebGL2,contextAttributes:gl.getContextAttributes(),
      extensions:exts,operations:{parallelShaderCompile:shader,gpuTimer:timer,fence,workerTransfer:workerResult},
      apis:{schedulerYield:typeof scheduler!=='undefined'&&typeof scheduler.yield==='function',
        schedulerPostTask:typeof scheduler!=='undefined'&&typeof scheduler.postTask==='function',
        requestIdleCallback:typeof requestIdleCallback==='function',offscreenCanvas:typeof OffscreenCanvas==='function',
        sharedArrayBuffer:typeof SharedArrayBuffer==='function',wasmSimdValidated:simd,
        performanceEntryTypes:PerformanceObserver.supportedEntryTypes,measureMemory:typeof performance.measureUserAgentSpecificMemory==='function',
        compressionStream:typeof CompressionStream==='function',decompressionStream:typeof DecompressionStream==='function',
        createImageBitmap:typeof createImageBitmap==='function',indexedDB:typeof indexedDB==='object',
        opfs:typeof navigator.storage?.getDirectory==='function',storageEstimate:typeof navigator.storage?.estimate==='function',
        caches:typeof caches==='object',serviceWorker:'serviceWorker' in navigator,videoEncoder:typeof VideoEncoder==='function',
        contentVisibility:CSS.supports('content-visibility','auto'),fetchPriority:'fetchPriority' in HTMLImageElement.prototype},
      webgpu,glError};
  });
  // A separate blank page establishes header prerequisites only; this does not test app/auth/CDN compatibility.
  const isolated=await context.newPage(),isolatedUrl=site.origin+'/research-isolated.html';
  await isolated.route(isolatedUrl,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Isolation capability probe</title>',
    headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}}));
  await isolated.goto(isolatedUrl);
  const isolatedBlankPage=await isolated.evaluate(()=>({secureContext:isSecureContext,crossOriginIsolated,
    sharedArrayBuffer:typeof SharedArrayBuffer==='function',measureMemory:typeof performance.measureUserAgentSpecificMemory==='function'}));
  const result={schema:1,observedAt:new Date().toISOString(),browser:browser.version(),mode:'local Chromium/SwiftShader capability checks; not an FPS benchmark',
    app,isolatedBlankPage,pageErrors:errors};
  if(output)await fs.writeFile(output,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
  if(errors.length||!app.webgl2||app.glError!==0||!app.operations.workerTransfer.originalBufferDetached||
    app.operations.workerTransfer.returnedMarker!==42||app.operations.workerTransfer.returnedBytes!==1024*1024)
    process.exitCode=1;
}finally{if(browser)await browser.close();await site.close();}
