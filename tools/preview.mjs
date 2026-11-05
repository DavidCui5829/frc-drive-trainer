import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createLocalRooms} from './local-rooms.mjs';
const types={'.html':'text/html','.js':'application/javascript','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.json':'application/json','.ttf':'font/ttf','.mp3':'audio/mpeg'};
export function createPreviewServer({root=path.resolve('dist/vercel'),roomsFactory=createLocalRooms}={}){
root=path.resolve(root);
let roomsPromise;
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/rooms'){
    try{
      roomsPromise??=Promise.resolve().then(roomsFactory).catch(()=>null);
      const rooms=await roomsPromise;
      if(!rooms){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Local room directory requires a Node runtime with node:sqlite. Static preview is still available.'}));return;}
      const request=new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:req,duplex:'half'}:{})});
      const response=await rooms.fetch(request);
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
    }catch{res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Local room directory is unavailable'}));}
    return;
  }
  if(url.pathname.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Local preview has no online service'}));return;}
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  fs.stat(file,(err,stat)=>{if(err||!stat.isFile()){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);});
});
server.on('close',()=>{roomsPromise?.then(rooms=>rooms?.close());});
return server;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  createPreviewServer().listen(5829,'0.0.0.0',()=>console.log('Local preview: http://localhost:5829 (LAN access enabled on port 5829; room directory is memory-only)'));
}
