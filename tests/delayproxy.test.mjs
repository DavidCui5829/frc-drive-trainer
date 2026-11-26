// tests/support/delay-proxy.mjs: the delaying WebSocket proxy that tests/rbsync.mjs, rbtrace.mjs and netmechlead.mjs put
// between each joiner and the server room. A server that takes 120 ms to accept stands in for the room. Checked: the path
// is passed on; messages sent before the server side is open are held and arrive in order; each direction keeps order, text
// or binary framing and bytes, and nothing arrives before its delay; a close (with its code and reason) follows the messages
// before it, both ways; a connection cut without a close frame is passed on as one; close() leaves nothing running.
import assert from 'node:assert/strict';import http from 'node:http';import {createRequire} from 'node:module';
import {delayProxy} from './support/delay-proxy.mjs';
let ws;try{ws=createRequire(new URL('../server/package.json',import.meta.url))('ws');}catch(e){console.log('SKIP: run npm install in server/ first');process.exit(0);}
const {WebSocket,WebSocketServer}=ws,UP=30,DOWN=20,JIT=10,ACCEPT_MS=120;
const rng=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};const up=rng(3),down=rng(4);
const wss=new WebSocketServer({noServer:true}),web=http.createServer(),conns=[];
web.on('upgrade',(req,sock,head)=>setTimeout(()=>wss.handleUpgrade(req,sock,head,s=>{const c={s,url:req.url,got:[],closed:null};conns.push(c);
  s.on('message',(d,binary)=>c.got.push({t:performance.now(),binary,text:binary?null:d.toString(),bytes:binary?[...d]:null}));
  s.on('close',(code,reason)=>{c.closed={t:performance.now(),code,reason:reason.toString()};});}),ACCEPT_MS));
await new Promise(ok=>web.listen(0,'127.0.0.1',ok));
const link=await delayProxy('ws://127.0.0.1:'+web.address().port,()=>UP+up()*JIT,()=>DOWN+down()*JIT);
const wait=ms=>new Promise(ok=>setTimeout(ok,ms)),until=async(f,ms=3000)=>{const t=performance.now();while(!f()){if(performance.now()-t>ms)throw Error('timed out');await wait(5);}};
const open=async()=>{const c=new WebSocket(link.url.replace(/^http/,'ws')+'/ws?room=ABCD'),got=[];let closed=null;
  c.on('message',(d,binary)=>got.push({t:performance.now(),binary,text:binary?null:d.toString(),bytes:binary?[...d]:null}));c.on('close',(code,reason)=>{closed={t:performance.now(),code,reason:reason.toString()};});
  c.on('error',()=>{});await new Promise(ok=>c.once('open',ok));return {c,got,closed:()=>closed};};
// Up: 60 messages, alternating binary and text: 30 from the moment the page's side is open (due before the server side is
// open, so held), 30 once the server side is open.
const a=await open(),sent=[];
for(let i=0;i<60;i++){if(i===30)await until(()=>conns.length===1);const t=performance.now();if(i%2)a.c.send('text '+i);else a.c.send(new Uint8Array([i,255-i,i>>1]));sent.push(t);if(i%10===9)await wait(4);}
await until(()=>conns[0]?.got.length===60);const s=conns[0];
assert.equal(s.url,'/ws?room=ABCD','the path and query are passed on');
s.got.forEach((m,i)=>{assert.equal(m.binary,i%2===0,'framing kept, message '+i);
  if(i%2)assert.equal(m.text,'text '+i,'text in order');else assert.deepEqual(m.bytes,[i,255-i,i>>1],'bytes in order');
  assert.ok(m.t-sent[i]>=UP-0.5,'not early: message '+i+' took '+(m.t-sent[i]).toFixed(1)+' ms');});
assert.ok(s.got[0].t-sent[0]>=ACCEPT_MS-5,'the first messages waited for the server side to open');
// Down: 40 messages; the server then closes with a code and a reason, which must come after all of them.
const out=[];for(let i=0;i<40;i++){out.push(performance.now());if(i%2)s.s.send('down '+i);else s.s.send(Buffer.from([i,7]));if(i%8===7)await wait(3);}
s.s.close(4004,'no such room');
await until(()=>a.closed());
assert.equal(a.got.length,40,'every message before the close delivered');
a.got.forEach((m,i)=>{assert.equal(m.binary,i%2===0,'framing kept down, message '+i);
  if(i%2)assert.equal(m.text,'down '+i);else assert.deepEqual(m.bytes,[i,7]);assert.ok(m.t-out[i]>=DOWN-0.5,'not early down: message '+i);});
assert.equal(a.closed().code,4004,'close code passed on');assert.equal(a.closed().reason,'no such room','close reason passed on');
assert.ok(a.closed().t>=a.got.at(-1).t,'the close follows the messages before it');
// The page's side closes: the server side closes with the same code and reason, after the page's last message.
const b=await open();await until(()=>conns.length===2);b.c.send('last');b.c.close(4100,'bye');
await until(()=>conns[1].closed);assert.deepEqual(conns[1].got.map(m=>m.text),['last']);
assert.equal(conns[1].closed.code,4100);assert.equal(conns[1].closed.reason,'bye');assert.ok(conns[1].closed.t>=conns[1].got[0].t);
// Cut without a close frame (the server's process gone): the page's side sees an abnormal close (1006) too.
const c=await open();await until(()=>conns.length===3);conns[2].s.terminate();await until(()=>c.closed());
assert.equal(c.closed().code,1006,'an abnormal close stays abnormal');
// close(): the proxy stops and terminates what is still open; nothing keeps this process alive afterwards.
const d=await open();await until(()=>conns.length===4);await link.close();await until(()=>d.closed()&&conns[3].closed);
await new Promise(ok=>web.close(ok));for(const x of wss.clients)x.terminate();
console.log('PASS delay proxy: 60 messages up and 40 down in order with their framing, none early (up '+UP+'-'+(UP+JIT)+' ms, down '+DOWN+'-'+(DOWN+JIT)+
  ' ms), held until the server side opened ('+(s.got[0].t-sent[0]).toFixed(0)+' ms), closes passed on both ways');
