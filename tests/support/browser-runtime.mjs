// Optional managed-runtime adapter. Use only through SIM_TEST_PRELOAD; production is never patched.
// Local build files are served over HTTP; remote requests retain the browser/environment proxy policy.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import nodePath from 'node:path';
import {fileURLToPath} from 'node:url';
const repo = fileURLToPath(new URL('../../',import.meta.url));
const roots = new Set([nodePath.join(repo,'dist')+nodePath.sep]);
const candidate = process.argv[2] && nodePath.resolve(process.argv[2]);
if (candidate && nodePath.basename(candidate)==='dist') roots.add(candidate+'/');
const allowed = p => [...roots].some(root => nodePath.resolve(p).startsWith(root));

const server = http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!allowed(path)) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', path.endsWith('.html') ? 'text/html' : path.endsWith('.js') ? 'application/javascript' : path.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream');
    res.end(await fs.readFile(path));
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
server.unref();
const origin = `http://127.0.0.1:${server.address().port}`;

function patchPage(page) {
  const failures=[], errors=[];
  page.on('requestfailed',r=>{if(failures.length<12)failures.push({type:r.resourceType(),error:r.failure()?.errorText});});
  page.on('pageerror',e=>{if(errors.length<12)errors.push(e.message.replace(/https?:\/\/[^\s]+/g,'[url]'));});
  const wait = page.waitForFunction.bind(page);
  page.waitForFunction = async (...args) => {try{return await wait(...args);}catch(e){
    const state=await page.evaluate(()=>({title:document.title,ready:document.readyState,body:document.body?.innerText.slice(0,200),robot:window.__robotLoaded===true,cad:window.__cadLoaded===true,field:typeof FMAP!=='undefined'&&FMAP.ready,loader:typeof LD!=='undefined'&&LD.done,netRole:typeof ONL!=='undefined'?ONL.role:null,netPending:typeof ONL!=='undefined'?ONL.pend:null,netSnapshots:typeof ONL!=='undefined'?ONL.snaps.length:0})).catch(()=>({pageClosed:page.isClosed()}));
    console.log('WAIT_DIAGNOSTIC',JSON.stringify({state,failures,errors}));throw e;
  }};
  const goto = page.goto.bind(page), route = page.route.bind(page);
  page.setInputFiles = async (selector, files) => {
    const names = Array.isArray(files) ? files : [files];
    const payloads = await Promise.all(names.map(async file => typeof file==='string' ? ({ name: file.split('/').pop(), bytes: (await fs.readFile(file)).toString('base64') }) : ({ name:file.name, mimeType:file.mimeType, bytes:Buffer.from(file.buffer).toString('base64') })));
    await page.evaluate(({ selector, payloads }) => {
      const input = document.querySelector(selector), data = new DataTransfer();
      for (const p of payloads) data.items.add(new File([Uint8Array.from(atob(p.bytes), c => c.charCodeAt(0))], p.name, {type:p.mimeType||'application/octet-stream'}));
      input.files = data.files; input.dispatchEvent(new Event('change', { bubbles: true }));
    }, { selector, payloads });
  };
  page.goto = (url, options) => goto(url.startsWith('file://') ? origin + new URL(url).pathname + new URL(url).search + new URL(url).hash : url, options);
  page.route = (pattern, handler, options) => route(pattern, wrapRoute(handler), options);
  return page;
}
function wrapRoute(handler) {
  return async (route, request) => {
    if(request.url().startsWith(origin + '/')){
      const file=decodeURIComponent(new URL(request.url()).pathname);
      if(allowed(file)){
        try {
          const body=await fs.readFile(file),ext=nodePath.extname(file);
          const types={'.html':'text/html','.js':'application/javascript','.wasm':'application/wasm','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.mp3':'audio/mpeg'};
          return route.fulfill({body,contentType:types[ext]||'application/octet-stream'});
        } catch(e) {if(e.code!=='ENOENT'&&e.code!=='EISDIR')throw e;}
      }
    }
    return handler(route, request);
  };
}
async function patchContext(context) {
  if (process.env.SIM_TEST_NO_DRAW === '1') await context.addInitScript(() => { window.__noDraw = true; });
  const newPage = context.newPage.bind(context), route = context.route.bind(context);
  context.newPage = async (...args) => patchPage(await newPage(...args));
  context.route = (pattern, handler, options) => route(pattern, wrapRoute(handler), options);
  return context;
}
const launch = chromium.launch.bind(chromium);
chromium.launch = async (options = {}) => {
  const browser = await launch({ ...options, ...(options.proxy ? { proxy: { ...options.proxy, bypass: '127.0.0.1,localhost' } } : {}), executablePath: process.env.CHROME_PATH || options.executablePath });
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => patchContext(await newContext(...args));
  browser.newPage = async options => (await browser.newContext(options)).newPage();
  return browser;
};
