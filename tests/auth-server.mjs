// Real auth handler + SQLite; all external OAuth responses are offline fixtures.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {handleAuth,AUTH_SCHEMA} from '../cf/auth.mjs';
const origin='https://drive-trainer-5829.vercel.app',now=1800000000000;
const sqlite=new DatabaseSync(':memory:');
const DB={prepare(sql){let values=[];const statement={bind(...args){values=args;return statement;},async first(){return sqlite.prepare(sql).get(...values)||null;},async all(){return {results:sqlite.prepare(sql).all(...values)};},async run(){return statement.execute();},execute(){const prepared=sqlite.prepare(sql);return prepared.columns().length?{results:prepared.all(...values),meta:{changes:0}}:{results:[],meta:{changes:prepared.run(...values).changes}};}};return statement;},async batch(statements){sqlite.exec('BEGIN');try{const results=statements.map(statement=>statement.execute());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
const env={DB,AUTH_ORIGIN:origin};
const cookies=response=>response.headers.getSetCookie();
const pair=value=>value.split(';')[0];
const body=response=>response.json();
const query=(route,provider='github',extra='')=>'/api/auth?route='+route+'&provider='+provider+extra;
const call=(path,opts={},extra={})=>handleAuth(new Request(origin+path,opts),env,{now,...extra});
const profiles={google:{sub:'shared-subject',name:'Same Driver',email:'same@example.test',email_verified:true},github:{id:123,name:'Same Driver',email:'same@example.test'},discord:{id:'123',global_name:'Same Driver',email:'same@example.test',verified:true}};
const calls=[];
let currentProfile,failToken=false,failUser=false;
const fetcher=async(url,options)=>{
  calls.push({url,options});
  assert.equal(options.redirect,'error','Provider redirect cannot exfiltrate credentials or bearer tokens');
  if(options.method==='POST')return new Response(JSON.stringify(failToken?{error:'bad_code'}:{access_token:'test-token',token_type:'Bearer'}),{status:failToken?400:200});
  assert.equal(options.headers.Authorization,'Bearer test-token');
  return new Response(JSON.stringify(currentProfile),{status:failUser?401:200});
};
async function start(provider='github',extra=''){
  const response=await call(query('start',provider,extra),{}, {fetcher});
  assert.equal(response.status,303);
  const location=new URL(response.headers.get('Location'));
  assert.equal(location.searchParams.get('code_challenge_method'),'S256');
  assert.equal(location.searchParams.get('redirect_uri'),origin+query('callback',provider));
  assert.equal(location.searchParams.has('client_secret'),false);
  assert.match(cookies(response)[0],/HttpOnly; SameSite=Lax; Max-Age=600; Secure$/);
  return {response,location,state:location.searchParams.get('state'),binding:pair(cookies(response)[0])};
}
async function finish(flow,provider='github',opts={},extra={}){
  currentProfile=profiles[provider];
  return call(query('callback',provider,'&state='+flow.state+'&code=fixture-code'),{headers:{Cookie:flow.binding},...opts},{fetcher,...extra});
}
try{
  let response=await call('/api/auth/session');
  assert.deepEqual((await body(response)).providers.map(p=>p.enabled),[false,false,false]);
  assert.equal((await call(query('start'))).status,503,'Unconfigured provider cannot pretend to authenticate');
  for(const provider of Object.keys(profiles)){env['AUTH_'+provider.toUpperCase()+'_CLIENT_ID']='fixture-client';env['AUTH_'+provider.toUpperCase()+'_CLIENT_SECRET']='fixture-secret';}
  assert.equal((await call(query('session'),{method:'POST'})).status,405);
  assert.equal((await call('/api/auth?route=start&provider=__proto__')).status,400);
  assert.equal((await call('/api/auth?route=missing')).status,404);
  const sessions=[],accounts=[];
  for(const provider of Object.keys(profiles)){
    const flow=await start(provider,'&returnTo=https://attacker.invalid/');
    const before=calls.length;
    response=await finish(flow,provider);
    assert.equal(response.headers.get('Location'),origin+'/?auth=success');
    const session=cookies(response).find(value=>value.startsWith('__Host-frc_auth='));
    assert.match(session,/Path=\/; HttpOnly; SameSite=Lax; Max-Age=604800; Secure$/);
    sessions.push(pair(session));
    const tokenCall=calls[before],form=tokenCall.options.body;
    const challenge=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(form.get('code_verifier')))).toString('base64url');
    assert.equal(challenge,flow.location.searchParams.get('code_challenge'));
    assert.equal(form.get('redirect_uri'),origin+query('callback',provider));
    response=await call('/api/auth?route=session',{headers:{Cookie:pair(session)}});
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
    assert.equal(response.headers.get('Cache-Control'),'no-store');
    const result=await body(response);assert.equal(result.user.name,'Same Driver');assert.equal(result.user.provider,provider);assert.equal(result.user.username,null);assert.equal(result.user.needsUsername,true,'Provider name is never an automatically claimed username');accounts.push(result.user.id);
    assert.ok(!JSON.stringify(result).includes('email'));
    const callCount=calls.length;response=await finish(flow,provider);
    assert.ok(response.headers.get('Location').includes('invalid_state'));assert.equal(calls.length,callCount,'Replay never exchanges token');
  }
  assert.equal(new Set(accounts).size,3,'Identical email/displayname and numeric subject across providers do not link accounts');
  // Simulate the previous deployed schema: no username table, with real existing accounts/sessions.
  const oldAccountRows=JSON.stringify(sqlite.prepare('SELECT * FROM auth_accounts ORDER BY id').all()),oldSessionRows=JSON.stringify(sqlite.prepare('SELECT * FROM auth_sessions ORDER BY hash').all());
  sqlite.exec('DROP TABLE auth_usernames');
  const oldDB={...DB};response=await handleAuth(new Request(origin+query('session'),{headers:{Cookie:sessions[1]}}),{...env,DB:oldDB},{now});
  assert.equal((await body(response)).user.needsUsername,true);
  assert.equal(JSON.stringify(sqlite.prepare('SELECT * FROM auth_accounts ORDER BY id').all()),oldAccountRows);
  assert.equal(JSON.stringify(sqlite.prepare('SELECT * FROM auth_sessions ORDER BY hash').all()),oldSessionRows,'Runtime migration preserves all old sessions');
  const setUsername=(session,username,options={})=>call('/api/auth?route=username',{method:'POST',headers:{Cookie:session,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({username}),...options});
  assert.equal((await setUsername('','Guest_Name')).status,401);
  assert.equal((await setUsername(sessions[1],'Good_Name',{headers:{Cookie:sessions[1],'Content-Type':'application/json'}})).status,403);
  assert.equal((await setUsername(sessions[1],'Good_Name',{headers:{Cookie:sessions[1],Origin:'https://attacker.invalid','Content-Type':'application/json'}})).status,403);
  for(const invalid of ['ab','a'.repeat(21),'has space','emoji😀','not-hyphen',' leading','trailing ','ééé',null,123])assert.equal((await setUsername(sessions[1],invalid)).status,400,'Reject invalid username '+invalid);
  response=await setUsername(sessions[1],'Driver_5829');assert.equal(response.status,200);assert.equal((await body(response)).user.needsUsername,false);
  assert.equal((await body(await call(query('session'),{headers:{Cookie:sessions[1]}}))).user.username,'Driver_5829');
  assert.equal((await setUsername(sessions[0],'driver_5829')).status,409,'Unique names ignore ASCII case');
  const concurrent=await Promise.all([setUsername(sessions[0],'Race_Name'),setUsername(sessions[2],'race_name')]);
  assert.deepEqual(concurrent.map(result=>result.status).sort(),[200,409],'Atomic unique constraint permits only one concurrent owner');
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM auth_usernames WHERE username=? COLLATE NOCASE').get('RACE_NAME').count,1);
  response=await setUsername(sessions[1],'Corrected_Name');assert.equal(response.status,200,'Immediate correction is allowed');
  response=await setUsername(sessions[1],'Driver_5829');assert.equal(response.status,200);
  assert.equal((await setUsername(sessions[1],'Driver_5829')).status,200,'Same username save is idempotent');
  assert.equal((await setUsername(sessions[1],'Good_Name',{headers:{Cookie:sessions[1],Origin:origin,'Content-Type':'text/plain'}})).status,415);
  assert.equal((await setUsername(sessions[1],'Good_Name',{body:'{malformed'})).status,400);
  assert.equal((await setUsername(sessions[1],'Good_Name',{body:JSON.stringify({username:'Good_Name',extra:'x'.repeat(600)})})).status,413);
  assert.equal((await setUsername(sessions[1],'Good_Name',{body:new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode('x'.repeat(513)));controller.close();}}),duplex:'half'})).status,413,'Actual streamed length is bounded');
  assert.equal((await setUsername(sessions[1],'Good_Name',{headers:{Cookie:sessions[1]+'; '+sessions[1],Origin:origin,'Content-Type':'application/json'}})).status,401,'Ambiguous session cookie cannot claim a name');
  const repeat=await start('github');response=await finish(repeat);const repeatSession=pair(cookies(response).find(c=>c.startsWith('__Host-frc_auth=')));
  assert.equal((await body(await call('/api/auth?route=session',{headers:{Cookie:repeatSession}}))).user.id,accounts[1],'Provider subject is stable across logins');
  assert.equal((await body(await call(query('session'),{headers:{Cookie:repeatSession}}))).user.username,'Driver_5829','OAuth relogin preserves chosen username');
  let flow=await start();
  response=await finish(flow,'github',{headers:{Cookie:flow.binding.replace(/=.*/,'='+'x'.repeat(43))}});
  assert.ok(response.headers.get('Location').includes('invalid_state'));
  response=await finish(flow);assert.ok(response.headers.get('Location').includes('auth=success'),'Wrong browser cannot consume valid browser state');
  flow=await start();response=await finish(flow,'google');assert.ok(response.headers.get('Location').includes('invalid_state'));
  response=await finish(flow,'github');assert.ok(response.headers.get('Location').includes('auth=success'));
  flow=await start();response=await finish(flow,'github',{}, {now:now+600001});assert.ok(response.headers.get('Location').includes('invalid_state'));
  flow=await start();response=await call(query('callback','github','&state='+flow.state+'&error=access_denied'),{headers:{Cookie:flow.binding}},{fetcher});assert.ok(response.headers.get('Location').includes('provider_denied'));
  response=await finish(flow);assert.ok(response.headers.get('Location').includes('invalid_state'));
  for(const failure of ['token','user','subject']){
    // Reset abuse window for this independent failure fixture.
    sqlite.exec('DELETE FROM auth_rates');flow=await start();failToken=failure==='token';failUser=failure==='user';
    const fixture=profiles.github;profiles.github=failure==='subject'?{id:'not-numeric',name:'Bad'}:fixture;
    response=await finish(flow);assert.ok(response.headers.get('Location').includes('provider_failed'));
    profiles.github=fixture;failToken=failUser=false;
  }
  sqlite.exec('DELETE FROM auth_rates');
  flow=await start();response=await call(query('callback','github','&state='+flow.state+'&code=fixture-code&iss=https://attacker.invalid'),{headers:{Cookie:flow.binding}},{fetcher});
  assert.ok(response.headers.get('Location').includes('invalid_state'),'Provider issuer mix-up rejected');
  for(const key of ['state','provider','code','route','iss'])assert.equal((await call('/api/auth?route=callback&'+key+'=one&'+key+'=two')).status,400,'Duplicate '+key+' rejected');
  flow=await start();response=await finish(flow,'github',{headers:{Cookie:flow.binding+'; '+sessions[1]}});
  assert.ok(response.headers.get('Location').includes('auth=success'));
  assert.equal((await body(await call(query('session'),{headers:{Cookie:sessions[1]}}))).user,null,'Existing session rotates after successful authentication');
  const stored=JSON.stringify(sqlite.prepare('SELECT * FROM auth_sessions').all());
  assert.ok(!stored.includes(sessions[0].split('=')[1])&&!stored.includes('fixture-provider-access-token'),'Only session digests stored; provider tokens not persisted');
  assert.equal((await call(query('logout'),{method:'POST',headers:{Cookie:sessions[0]}})).status,403);
  assert.equal((await call(query('logout'),{method:'POST',headers:{Cookie:sessions[0],Origin:'https://attacker.invalid'}})).status,403);
  response=await call(query('logout'),{method:'POST',headers:{Cookie:sessions[0],Origin:origin}});assert.equal(response.status,200);assert.match(cookies(response)[0],/Max-Age=0/);
  assert.equal((await body(await call(query('session'),{headers:{Cookie:sessions[0]}}))).user,null);
  assert.equal((await body(await call(query('session'),{headers:{Cookie:sessions[1]}},{now:now+604800001}))).user,null);
  assert.equal((await call('/api/auth?route=username',{method:'POST',headers:{Cookie:repeatSession,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({username:'Expired_User'})},{now:now+604800001})).status,401,'Expired session cannot claim username');
  for(const invalid of ['http://drive-trainer-5829.vercel.app','https://evil.invalid/path','https://name:test@evil.invalid','https://drive-trainer-5829.vercel.app/?next=evil']){
    const result=await handleAuth(new Request(origin+query('start')),{...env,AUTH_ORIGIN:invalid});assert.equal(result.status,503);
  }
  const localEnv={...env,AUTH_ORIGIN:'http://localhost:5829',AUTH_ALLOW_HTTP_LOCALHOST:'true'};
  response=await handleAuth(new Request('http://localhost:5829'+query('start')),localEnv,{now});assert.equal(response.status,303);assert.ok(cookies(response)[0].startsWith('frc_oauth='));assert.ok(!cookies(response)[0].includes('; Secure'));
  assert.equal((await handleAuth(new Request(origin+query('start')),{...localEnv,AUTH_ORIGIN:'http://192.168.1.2:5829'})).status,503,'No insecure LAN cookies');
  sqlite.exec('DELETE FROM auth_rates');for(let n=0;n<12;n++)assert.equal((await call(query('start'))).status,303);
  assert.equal((await call(query('start'))).status,429);
  // Migration is idempotent and matches runtime schema.
  sqlite.exec(await fs.readFile(new URL('../cf/migrations/0001_accounts.sql',import.meta.url),'utf8'));
  const usernamesMigration=await fs.readFile(new URL('../cf/migrations/0002_usernames.sql',import.meta.url),'utf8');sqlite.exec(usernamesMigration);sqlite.exec(usernamesMigration);
  assert.equal(AUTH_SCHEMA.length,7);
  // Actual Worker import proves auth routes run before seed fetch/init and public CORS.
  let source=await fs.readFile(new URL('../cf/worker.js',import.meta.url),'utf8');
  source=source.replace("import ADMIN_PAGE from './admin.html';","const ADMIN_PAGE='';").replace("'./auth.mjs'",JSON.stringify(new URL('../cf/auth.mjs',import.meta.url).href));
  const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  response=await worker.fetch(new Request(origin+'/api/auth?route=session'),{DB,ASSETS:{fetch(){throw new Error('Auth must not seed from assets');}}});assert.equal(response.status,200);assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
  // Standalone Vercel proxy runs its actual CommonJS source with a fixed upstream fixture.
  const proxyCalls=[],module={exports:{}},proxyEnvironment={AUTH_UPSTREAM_ORIGIN:'https://worker.fixture.test'};
  vm.runInNewContext(await fs.readFile(new URL('../deploy/api/auth.js',import.meta.url),'utf8'),{module,process:{env:proxyEnvironment},URL,AbortSignal,fetch:async(target,options)=>{
    proxyCalls.push({target:String(target),options});
    const h=new Headers({Location:origin+'/?auth=success','Content-Type':'text/plain'});h.append('Set-Cookie','one=1; HttpOnly; Secure');h.append('Set-Cookie','two=2; HttpOnly; Secure');
    return new Response(null,{status:303,headers:h});
  },Buffer});
  const proxy=async(request)=>{const result={headers:{},setHeader(k,v){this.headers[k]=v;},end(value){this.body=value;}};await module.exports({method:'GET',url:'/api/auth?route=callback&provider=discord&code=fixture&iss=https://discord.com&upstream=https://attacker.invalid',headers:{cookie:'browser=cookie',origin,'x-forwarded-host':'attacker.invalid'},...request},result);return result;};
  let proxied=await proxy();assert.equal(proxied.statusCode,303);assert.equal(proxied.headers['Cache-Control'],'no-store');assert.equal(proxied.headers['Set-Cookie'].length,2);
  assert.ok(proxyCalls[0].target.startsWith('https://worker.fixture.test/api/auth?'));assert.ok(!proxyCalls[0].target.includes('attacker'));assert.equal(proxyCalls[0].options.redirect,'manual');assert.equal(proxyCalls[0].options.headers.cookie,'browser=cookie');assert.equal(proxyCalls[0].options.headers.origin,origin);
  assert.equal((await proxy({url:'/api/auth?state=one&state=two'})).statusCode,400);
  proxied=await proxy({method:'POST',url:'/api/auth?route=username',headers:{cookie:'session=value',origin,'content-type':'application/json'},body:{username:'Chosen_Name'}});
  assert.equal(proxied.statusCode,303);assert.equal(proxyCalls.at(-1).options.body.toString(),JSON.stringify({username:'Chosen_Name'}));assert.equal(proxyCalls.at(-1).options.headers['Content-Type'],'application/json');
  assert.equal((await proxy({method:'POST',url:'/api/auth?route=username',headers:{'content-type':'application/json'},body:{username:'x'.repeat(600)}})).statusCode,413);
  assert.equal((await proxy({method:'POST',url:'/api/auth?route=username',headers:{'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from('{"username":"Stream_Name"}');}})).statusCode,303);
  assert.equal(proxyCalls.at(-1).options.body.toString(),'{"username":"Stream_Name"}');
  assert.equal((await proxy({method:'POST',url:'/api/auth?route=username',headers:{'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.alloc(513);}})).statusCode,413);
  proxyEnvironment.AUTH_UPSTREAM_ORIGIN='https://worker.fixture.test/unsafe-path';assert.equal((await proxy()).statusCode,503);
  // Delete my account: a same-origin POST with a live session removes its sessions, username, identities and the account
  sqlite.exec('DELETE FROM auth_rates');
  const discordFixture=profiles.discord;profiles.discord={...discordFixture,id:'987654321',global_name:'Leaving Driver'};
  flow=await start('discord');response=await finish(flow,'discord');assert.ok(response.headers.get('Location').includes('auth=success'));profiles.discord=discordFixture;
  const leaving=pair(cookies(response).find(c=>c.startsWith('__Host-frc_auth=')));
  const leavingUser=(await body(await call(query('session'),{headers:{Cookie:leaving}}))).user;assert.ok(leavingUser&&leavingUser.id,'fresh account signed in');
  assert.equal((await call('/api/auth?route=username',{method:'POST',headers:{Cookie:leaving,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({username:'Leaving_Driver'})})).status,200);
  assert.equal((await call(query('delete'),{headers:{Cookie:leaving,Origin:origin}})).status,405,'delete is POST only');
  assert.equal((await call(query('delete'),{method:'POST',headers:{Cookie:leaving}})).status,403,'delete needs the site origin');
  assert.equal((await call(query('delete'),{method:'POST',headers:{Cookie:leaving,Origin:'https://attacker.invalid'}})).status,403,'cross-site delete refused');
  assert.equal((await call(query('delete'),{method:'POST',headers:{Origin:origin}})).status,401,'delete needs a session');
  const otherAccounts=sqlite.prepare('SELECT COUNT(*) n FROM auth_accounts WHERE id<>?').get(leavingUser.id).n;
  response=await call(query('delete'),{method:'POST',headers:{Cookie:leaving,Origin:origin}});assert.equal(response.status,200);assert.match(cookies(response)[0],/Max-Age=0/);
  for(const [table,column] of [['auth_accounts','id'],['auth_identities','account_id'],['auth_sessions','account_id'],['auth_usernames','account_id']])
    assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM '+table+' WHERE '+column+'=?').get(leavingUser.id).n,0,'deleted from '+table);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM auth_accounts').get().n,otherAccounts,'other accounts untouched');
  assert.equal((await body(await call(query('session'),{headers:{Cookie:leaving}}))).user,null,'old session no longer signs in');
  flow=await start('discord');profiles.discord={...discordFixture,id:'987654321',global_name:'Leaving Driver'};response=await finish(flow,'discord');profiles.discord=discordFixture;
  const again=(await body(await call(query('session'),{headers:{Cookie:pair(cookies(response).find(c=>c.startsWith('__Host-frc_auth=')))}}))).user;
  assert.ok(again&&again.id!==leavingUser.id&&again.needsUsername,'signing in again starts a new account; the old username is free again');
  console.log('AUTH SERVER PASS: three PKCE flows, browser-bound single-use state, denial/expiry/replay/mix-up, stable identities without email linking, hashed sessions, logout CSRF, account deletion (POST, same origin, session; every row removed, others untouched), strict origins, disabled providers, rate limit, migrations, unique username onboarding/rename/concurrent case-variant claims/old-account preservation, bounded JSON and actual Worker/proxy routing. No live OAuth requests.');
}finally{sqlite.close();}
