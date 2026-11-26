// A delaying WebSocket proxy for a test's links, run in the test's own Node process (one per page). The page connects to it
// with its own WebSocket (netJoinWs(code, proxy.url)). For each connection the proxy opens one to the target with the same
// path and passes every message on after the delay given for it, in order (orderedDelay), as text or binary as it came;
// messages due before the target side is open wait for it. A close is passed on the same way, after the messages before it.
// Playwright's routeWebSocket with connectToServer (tests/rbsync.mjs's links until 2026-11-25) runs the server side of the
// connection through the page: a message the page sends leaves only when its main thread is free, and one it receives
// waits for that twice. Here the page's WebSocket sends at once and receives as it would from a real server.
//   const link = await delayProxy('ws://127.0.0.1:8812', () => upMs, () => downMs);   // ... link.url ... await link.close();
import {createRequire} from 'node:module';
import {orderedDelay} from './ordered-delay.mjs';
export async function delayProxy(target,upDelay,downDelay){
  // ws comes with the server room (server/node_modules), loaded here so that a test can still report SKIP without it
  const {WebSocket,WebSocketServer}=createRequire(new URL('../../server/package.json',import.meta.url))('ws');
  const wss=new WebSocketServer({host:'127.0.0.1',port:0,perMessageDeflate:false}),open=new Set();
  await new Promise((ok,no)=>{wss.once('listening',ok);wss.once('error',no);});
  // A close passes on its code and reason; one without a close frame (1006) is passed on as such, one without a code as one.
  const shut=(ws,code,reason)=>{if(ws.readyState===WebSocket.CLOSING||ws.readyState===WebSocket.CLOSED)return;
    if(code===1006||ws.readyState===WebSocket.CONNECTING)ws.terminate();else if(code===1005)ws.close();else ws.close(code,reason);};
  wss.on('connection',(page,req)=>{const server=new WebSocket(target+req.url,{perMessageDeflate:false}),held=[];
    let nextUp=0,nextDown=0;const toServer=orderedDelay(go=>go()),toPage=orderedDelay(go=>go());
    for(const ws of [page,server]){open.add(ws);ws.on('error',()=>{});ws.on('close',()=>open.delete(ws));}
    const send=(ws,data,binary)=>{if(ws.readyState===WebSocket.OPEN)ws.send(data,{binary});else if(ws.readyState===WebSocket.CONNECTING)held.push([data,binary]);};
    server.on('open',()=>{for(const [data,binary] of held.splice(0))server.send(data,{binary});});
    page.on('message',(data,binary)=>{nextUp=Math.max(nextUp,performance.now()+upDelay());toServer(nextUp,()=>send(server,data,binary));});
    server.on('message',(data,binary)=>{nextDown=Math.max(nextDown,performance.now()+downDelay());toPage(nextDown,()=>send(page,data,binary));});
    page.on('close',(code,reason)=>{nextUp=Math.max(nextUp,performance.now()+upDelay());toServer(nextUp,()=>shut(server,code,reason));});
    server.on('close',(code,reason)=>{nextDown=Math.max(nextDown,performance.now()+downDelay());toPage(nextDown,()=>shut(page,code,reason));});});
  return {url:'http://127.0.0.1:'+wss.address().port,
    close:()=>new Promise(ok=>{for(const ws of open)ws.terminate();wss.close(()=>ok());})};}
