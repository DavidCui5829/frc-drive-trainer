// Serves the deployed copy of the site (dist/vercel-cf: the page plus separate asset files, as Vercel serves it) on a
// free local port, so a test needs no server started by hand. serveSite(dist) -> {origin, close()}.
import http from 'node:http';import fs from 'node:fs/promises';import path from 'node:path';
const TYPES={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json',
  '.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
export async function serveSite(dist='dist'){
  const d=path.resolve(dist),root=await fs.stat(path.join(d,'vercel-cf')).then(()=>path.join(d,'vercel-cf'),()=>path.join(d,'vercel'));
  const server=http.createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';
      const f=path.join(root,p);if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
      const body=await fs.readFile(f);res.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});res.end(body);}
    catch{res.writeHead(404).end();}});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));server.unref();   // never keeps the test process alive
  return {origin:`http://127.0.0.1:${server.address().port}`,root,close:()=>new Promise(ok=>server.close(ok))};}
