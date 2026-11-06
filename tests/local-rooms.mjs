// Real Worker validation/storage behavior through the ephemeral preview adapter.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {createLocalRooms} from '../tools/local-rooms.mjs';
import {createPreviewServer} from '../tools/preview.mjs';
const key='preview-owner-fixture-not-secret';
const rooms=await createLocalRooms();
async function call(method='GET',body,query=''){
  const response=await rooms.fetch(new Request('http://preview.local/api/rooms'+query,{method,...(body?{body:JSON.stringify(body)}:{})}));
  return {status:response.status,body:await response.json()};
}
try{
  assert.deepEqual((await call()).body.rooms,[],'Fresh preview has no remote or persisted listings');
  assert.equal((await call('POST',{code:'PRIV',host:'Public owner',privacy:'public',drivers:2,key})).status,200);
  assert.equal((await call('POST',{code:'PUBL',host:'Public host',drivers:99,key})).status,200);
  let listing=(await call()).body;
  assert.equal(listing.rooms.find(room=>room.code==='PRIV').privacy,'public');
  assert.equal(listing.rooms.find(room=>room.code==='PUBL').privacy,'public','Actual backend defaults remain public');
  assert.equal(listing.rooms.find(room=>room.code==='PUBL').drivers,6,'Actual driver limit remains enforced');
  assert.ok(!JSON.stringify(listing).includes(key)&&listing.rooms.every(room=>!Object.hasOwn(room,'hash')),'Directory never discloses ownership keys or hashes');
  assert.equal((await call('POST',{code:'PRIV',key:'wrong-owner-fixture-not-secret'})).status,409,'Other owner cannot overwrite a live listing');
  await call('DELETE',null,'?code=PRIV&key=wrong-owner-fixture-not-secret');
  assert.ok((await call()).body.rooms.some(room=>room.code==='PRIV'),'Other owner cannot delete listing');
  await call('POST',{code:'PRIV',host:'Public refreshed',privacy:'public',drivers:3,key});
  assert.equal((await call()).body.rooms.find(room=>room.code==='PRIV').drivers,3,'Owner heartbeat refreshes listing');
  await call('POST',{code:'PRIV',host:'Private now',privacy:'private',drivers:3,key});
  assert.ok(!(await call()).body.rooms.some(room=>room.code==='PRIV'),'Making an owned room private removes the public entry');
  await call('DELETE',null,'?code=PRIV&key='+key);
  assert.ok(!(await call()).body.rooms.some(room=>room.code==='PRIV'),'Owner can delete listing');
  const realNow=Date.now;
  try{Date.now=()=>realNow()-151000;await call('POST',{code:'OLDX',host:'Expired fixture',key});}
  finally{Date.now=realNow;}
  assert.ok(!(await call()).body.rooms.some(room=>room.code==='OLDX'),'Actual 150-second heartbeat TTL expires listing');
  assert.equal((await call('POST',{code:'invalid',key})).status,400,'Actual code validation remains');
  assert.equal((await call('PUT',{code:'PUBL',key})).status,405,'Unsupported methods remain rejected');
  assert.equal((await rooms.fetch(new Request('http://preview.local/api/lb'))).status,503,'Adapter cannot expose other Worker APIs');
  const started=performance.now();
  for(let i=0;i<100;i++)assert.equal((await call()).status,200);
  console.log('Warm room directory: 100 reads in '+(performance.now()-started).toFixed(1)+' ms (local CPU/adapter check, not multiplayer latency).');
  const fresh=await createLocalRooms();
  try{assert.deepEqual((await (await fresh.fetch(new Request('http://preview.local/api/rooms'))).json()).rooms,[],'A fresh server has independent empty memory');}
  finally{fresh.close();}
}finally{rooms.close();}

async function start(options){const server=createPreviewServer(options);server.listen(0,'127.0.0.1');await once(server,'listening');return {server,url:'http://127.0.0.1:'+server.address().port};}
async function stop(server){const ended=once(server,'close');server.close();server.closeAllConnections();await ended;}
let fixture=await start({root:fileURLToPath(new URL('../tests/',import.meta.url))});
try{
  let response=await fetch(fixture.url+'/api/rooms');assert.equal(response.status,200);assert.deepEqual((await response.json()).rooms,[]);
  response=await fetch(fixture.url+'/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:'HTTP',host:'HTTP host',privacy:'private',key})});assert.equal(response.status,200,'Streamed HTTP JSON reaches actual handler');
  assert.deepEqual((await (await fetch(fixture.url+'/api/rooms')).json()).rooms,[],'Private HTTP registration is never listed');
  assert.equal((await fetch(fixture.url+'/api/rooms',{method:'PUT',body:'{}'})).status,405);
  const chunks=new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode('x'.repeat(17000)));controller.close();}});
  assert.equal((await fetch(fixture.url+'/api/rooms',{method:'POST',body:chunks,duplex:'half'})).status,413,'Actual streaming body-size guard remains enforced');
  assert.equal((await fetch(fixture.url+'/api/lb')).status,503,'Other preview APIs remain unavailable');
  assert.equal((await fetch(fixture.url+'/local-rooms.mjs')).status,200,'Static assets continue to serve');
}finally{await stop(fixture.server);}
fixture=await start({root:fileURLToPath(new URL('../tests/',import.meta.url)),roomsFactory:async()=>{throw Error('Unsupported SQLite fixture');}});
try{
  assert.equal((await fetch(fixture.url+'/api/rooms')).status,503,'Unsupported runtime reports unavailable room directory');
  assert.equal((await fetch(fixture.url+'/local-rooms.mjs')).status,200,'Unsupported runtime still serves static preview');
}finally{await stop(fixture.server);}
console.log('LOCAL ROOM DIRECTORY VERIFIED: actual Worker privacy, ownership, TTL, validation, streaming limits and static fallback.');
