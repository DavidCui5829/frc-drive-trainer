// Real Worker/auth routing and SQLite adapter; no provider credentials or network requests.
import assert from 'node:assert/strict';
import {createLocalRooms} from '../tools/local-rooms.mjs';
const services=await createLocalRooms();
try{
 for(const origin of ['http://localhost:5829','http://127.0.0.1:5829']){
  const response=await services.fetch(new Request(origin+'/api/auth?route=session'));
  assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
  const session=await response.json();assert.equal(session.user,null);
  assert.deepEqual(session.providers.map(provider=>provider.id).sort(),['discord','github','google']);
  assert.ok(session.providers.every(provider=>provider.enabled===false),'Missing credentials never pretend to enable login');
  for(const provider of ['google','github','discord'])assert.equal((await services.fetch(new Request(origin+'/api/auth?route=start&provider='+provider))).status,503);
  assert.equal((await services.fetch(new Request(origin+'/api/auth?route=logout',{method:'POST',headers:{Origin:'https://untrusted.example'}}))).status,403);
  assert.equal((await services.fetch(new Request(origin+'/api/auth?route=logout',{method:'POST',headers:{Origin:origin}}))).status,200);
  assert.equal((await services.fetch(new Request(origin+'/api/auth?route=username',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({username:'Driver_123'})}))).status,401,'Username edits require a valid server session');
  assert.equal((await services.fetch(new Request(origin+'/api/auth?route=username',{method:'POST',headers:{Origin:'https://untrusted.example','Content-Type':'application/json'},body:JSON.stringify({username:'Driver_123'})}))).status,403,'Cross-origin profile edits are rejected');
 }
 console.log('LOCAL AUTH VERIFIED: actual Worker routes, two loopback origins, guest session, disabled providers, no-store and logout Origin checks.');
}finally{services.close();}
