// Server-only OAuth. Provider credentials and bearer tokens never reach the client or activity log.
// Identity is (provider, subject), never an email address or mutable display name.
export const AUTH_SCHEMA = [
  'CREATE TABLE IF NOT EXISTS auth_accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS auth_identities (provider TEXT NOT NULL, subject TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES auth_accounts(id), PRIMARY KEY(provider, subject))',
  'CREATE TABLE IF NOT EXISTS auth_states (hash TEXT PRIMARY KEY, binding TEXT NOT NULL, provider TEXT NOT NULL, verifier TEXT NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS auth_sessions (hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES auth_accounts(id), provider TEXT NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS auth_sessions_expiry ON auth_sessions(expires_at)',
  'CREATE TABLE IF NOT EXISTS auth_rates (hash TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS auth_usernames (account_id TEXT PRIMARY KEY REFERENCES auth_accounts(id), username TEXT NOT NULL COLLATE NOCASE UNIQUE, changed_at INTEGER NOT NULL)',
];
const PROVIDERS = {
  google: {issuer:'https://accounts.google.com',authorize:'https://accounts.google.com/o/oauth2/v2/auth', token:'https://oauth2.googleapis.com/token', user:'https://openidconnect.googleapis.com/v1/userinfo', scope:'openid profile'},
  github: {issuer:'https://github.com',authorize:'https://github.com/login/oauth/authorize', token:'https://github.com/login/oauth/access_token', user:'https://api.github.com/user', scope:'read:user'},
  discord: {issuer:'https://discord.com',authorize:'https://discord.com/oauth2/authorize', token:'https://discord.com/api/oauth2/token', user:'https://discord.com/api/v10/users/@me', scope:'identify'},
};
const STATE_MS=10*60*1000, SESSION_MS=7*24*60*60*1000;
const initialized=new WeakMap();
const enc=new TextEncoder();
const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const random=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
const hash=async value=>base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value))));
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const cleanName=value=>String(value||'Driver').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,60)||'Driver';
const headers=()=>({'Cache-Control':'no-store','Pragma':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...headers(),'Content-Type':'application/json; charset=utf-8'}});
function config(env){
  try{
    const url=new URL(env.AUTH_ORIGIN);
    const local=env.AUTH_ALLOW_HTTP_LOCALHOST==='true'&&url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
    if((url.protocol!=='https:'&&!local)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)return null;
    return {origin:url.origin,secure:!local,session:local?'frc_auth':'__Host-frc_auth',flow:local?'frc_oauth':'__Host-frc_oauth'};
  }catch{return null;}
}
function credentials(env,provider){
  const prefix='AUTH_'+provider.toUpperCase();
  const id=env[prefix+'_CLIENT_ID'],secret=env[prefix+'_CLIENT_SECRET'];
  return typeof id==='string'&&id.trim()&&typeof secret==='string'&&secret.trim()?{id,secret}:null;
}
function cookie(req,name){
  const values=(req.headers.get('Cookie')||'').split(';').map(value=>value.trim()).filter(value=>value.startsWith(name+'='));
  return values.length===1?values[0].slice(name.length+1):'';
}
const setCookie=(cfg,name,value,seconds)=>`${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${cfg.secure?'; Secure':''}`;
const callback=(cfg,provider)=>cfg.origin+'/api/auth?route=callback&provider='+provider;
function redirect(location,cookies=[]){
  const h=new Headers({...headers(),Location:location});
  for(const value of cookies)h.append('Set-Cookie',value);
  return new Response(null,{status:303,headers:h});
}
async function init(DB){
  if(!initialized.has(DB))initialized.set(DB,DB.batch(AUTH_SCHEMA.map(sql=>DB.prepare(sql))).catch(error=>{initialized.delete(DB);throw error;}));
  await initialized.get(DB);
}
async function readJson(response){
  if(!response.ok)throw new Error('provider_failed');
  // Do not trust Content-Length alone or buffer an unbounded provider response.
  const reader=response.body?.getReader();if(!reader)throw new Error('provider_failed');
  let length=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>32768){await reader.cancel();throw new Error('provider_failed');}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.length;}
  return JSON.parse(new TextDecoder().decode(bytes));
}
const publicUser=row=>row?{id:row.id,name:row.name,username:row.username??null,needsUsername:!row.username,provider:row.provider,avatar:null}:null;
async function sessionUser(DB,req,cfg,now){
  const raw=cookie(req,cfg.session);
  return tokenPattern.test(raw)?DB.prepare('SELECT a.id,a.name,s.provider,u.username FROM auth_sessions s JOIN auth_accounts a ON a.id=s.account_id LEFT JOIN auth_usernames u ON u.account_id=a.id WHERE s.hash=? AND s.expires_at>?').bind(await hash(raw),now).first():null;
}
async function chooseUsername(req,DB,user,now){
  if(!user)return json({error:'signin_required'},401);
  if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json({error:'json_required'},415);
  if(Number(req.headers.get('Content-Length')||0)>512)return json({error:'body_too_large'},413);
  const reader=req.body?.getReader();if(!reader)return json({error:'invalid_username'},400);
  let size=0;const chunks=[];
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>512){await reader.cancel();return json({error:'body_too_large'},413);}chunks.push(value);}
  }catch{return json({error:'invalid_username'},400);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  let data;try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{return json({error:'invalid_username'},400);}
  const username=data?.username;
  if(!data||Array.isArray(data)||typeof username!=='string'||!/^[A-Za-z0-9_]{3,20}$/.test(username))return json({error:'invalid_username'},400);
  // One SQLite statement claims or renames the name. The NOCASE UNIQUE constraint is the final authority,
  // so simultaneous requests from different accounts cannot both obtain a spelling/case variant.
  try{
    await DB.prepare('INSERT INTO auth_usernames (account_id,username,changed_at) VALUES (?,?,?) ON CONFLICT(account_id) DO UPDATE SET username=excluded.username,changed_at=excluded.changed_at').bind(user.id,username,now).run();
  }catch(error){
    if(/UNIQUE constraint failed: auth_usernames\.username/i.test(String(error?.message||'')))return json({error:'username_taken'},409);
    throw error;
  }
  return json({user:publicUser({...user,username})});
}
async function providerIdentity(provider,code,verifier,cfg,creds,fetcher){
  const p=PROVIDERS[provider];
  const body=new URLSearchParams({grant_type:'authorization_code',client_id:creds.id,client_secret:creds.secret,code,redirect_uri:callback(cfg,provider),code_verifier:verifier});
  const token=await readJson(await fetcher(p.token,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body,redirect:'error',signal:AbortSignal.timeout(10000)}));
  if(token.error||typeof token.access_token!=='string'||!token.access_token||token.access_token.length>4096||String(token.token_type).toLowerCase()!=='bearer')throw new Error('provider_failed');
  const user=await readJson(await fetcher(p.user,{headers:{Authorization:'Bearer '+token.access_token,Accept:'application/json','User-Agent':'FRC-Drive-Trainer'},redirect:'error',signal:AbortSignal.timeout(10000)}));
  let subject;
  if(provider==='google'&&typeof user.sub==='string'&&/^[A-Za-z0-9_-]{1,255}$/.test(user.sub))subject=user.sub;
  if(provider==='github'&&Number.isSafeInteger(user.id)&&user.id>0)subject=String(user.id);
  if(provider==='discord'&&typeof user.id==='string'&&/^\d{1,25}$/.test(user.id))subject=user.id;
  if(!subject)throw new Error('provider_failed');
  // Only claims returned by the fixed official user endpoint are used. Email is not requested or stored.
  return {subject,name:cleanName(user.name||user.global_name||user.login||user.username)};
}
async function accountFor(DB,provider,identity,now){
  const candidate='a_'+random();
  await DB.batch([
    DB.prepare('INSERT INTO auth_accounts (id,name,created_at) VALUES (?,?,?)').bind(candidate,identity.name,now),
    DB.prepare('INSERT OR IGNORE INTO auth_identities (provider,subject,account_id) VALUES (?,?,?)').bind(provider,identity.subject,candidate),
    DB.prepare('DELETE FROM auth_accounts WHERE id=? AND NOT EXISTS (SELECT 1 FROM auth_identities WHERE account_id=?)').bind(candidate,candidate),
  ]);
  const row=await DB.prepare('SELECT account_id FROM auth_identities WHERE provider=? AND subject=?').bind(provider,identity.subject).first();
  await DB.prepare('UPDATE auth_accounts SET name=? WHERE id=?').bind(identity.name,row.account_id).run();
  return row.account_id;
}
async function rateAllowed(DB,req,now){
  // CF supplies this address; Node preview supplies it from the socket, never from browser input.
  const ip=req.headers.get('CF-Connecting-IP')||'unknown';
  const key=await hash('auth-start:'+ip);
  const row=await DB.prepare('INSERT INTO auth_rates (hash,count,expires_at) VALUES (?,1,?) ON CONFLICT(hash) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END, expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING count').bind(key,now+STATE_MS,now,now).first();
  return row.count<=12;
}
export async function handleAuth(req,env,{fetcher=fetch,now=Date.now()}={}){
  const url=new URL(req.url),route=url.pathname==='/api/auth'?url.searchParams.get('route')||'session':url.pathname.slice('/api/auth/'.length);
  for(const key of ['route','provider','state','code','error','iss'])if(url.searchParams.getAll(key).length>1)return json({error:'invalid_parameters'},400);
  const cfg=config(env),available=Object.keys(PROVIDERS).map(id=>({id,enabled:!!(cfg&&env.DB&&credentials(env,id))}));
  if(!['session','start','callback','logout','username','delete'].includes(route))return json({error:'not_found'},404);
  if(req.method!==(['logout','username','delete'].includes(route)?'POST':'GET'))return json({error:'method_not_allowed'},405);
  if(route==='session'&&(!cfg||!env.DB))return json({user:null,providers:available});
  if(!cfg||!env.DB)return json({error:'auth_unavailable'},503);
  if(['logout','username','delete'].includes(route)&&req.headers.get('Origin')!==cfg.origin)return json({error:'origin_required'},403);
  try{
    await init(env.DB);const DB=env.DB;
    if(route==='session'){
      const raw=cookie(req,cfg.session);
      const user=await sessionUser(DB,req,cfg,now);
      const response=json({user:publicUser(user),providers:available});
      if(raw&&!user)response.headers.append('Set-Cookie',setCookie(cfg,cfg.session,'',0));
      return response;
    }
    if(route==='username')return await chooseUsername(req,DB,await sessionUser(DB,req,cfg,now),now);
    // Delete my account: everything sign-in stored for it (sessions, username, provider identities, the account). Leaderboard
    // scores are guest entries under a typed driver name and were never tied to the account, so they are not touched.
    if(route==='delete'){
      const user=await sessionUser(DB,req,cfg,now);if(!user)return json({error:'signin_required'},401);
      // all or nothing: stopping half way would sign the user out with the rest of the data still stored
      await DB.batch(['DELETE FROM auth_sessions WHERE account_id=?','DELETE FROM auth_usernames WHERE account_id=?','DELETE FROM auth_identities WHERE account_id=?','DELETE FROM auth_accounts WHERE id=?'].map(sql=>DB.prepare(sql).bind(user.id)));
      return new Response(JSON.stringify({ok:true,deleted:true}),{headers:{...headers(),'Content-Type':'application/json','Set-Cookie':setCookie(cfg,cfg.session,'',0)}});
    }
    if(route==='logout'){
      const raw=cookie(req,cfg.session);if(tokenPattern.test(raw))await DB.prepare('DELETE FROM auth_sessions WHERE hash=?').bind(await hash(raw)).run();
      return new Response(JSON.stringify({ok:true}),{headers:{...headers(),'Content-Type':'application/json','Set-Cookie':setCookie(cfg,cfg.session,'',0)}});
    }
    const provider=url.searchParams.get('provider');
    if(!Object.hasOwn(PROVIDERS,provider))return json({error:'unknown_provider'},400);
    const creds=credentials(env,provider);if(!creds)return json({error:'provider_unavailable',provider},503);
    if(route==='start'){
      if(!await rateAllowed(DB,req,now))return json({error:'rate_limited'},429);
      await DB.batch([
        DB.prepare('DELETE FROM auth_states WHERE expires_at<=?').bind(now),
        DB.prepare('DELETE FROM auth_sessions WHERE expires_at<=?').bind(now),
        DB.prepare('DELETE FROM auth_rates WHERE expires_at<=?').bind(now),
      ]);
      const state=random(),binding=random(),verifier=random();
      await DB.prepare('INSERT INTO auth_states (hash,binding,provider,verifier,expires_at) VALUES (?,?,?,?,?)').bind(await hash(state),await hash(binding),provider,verifier,now+STATE_MS).run();
      const target=new URL(PROVIDERS[provider].authorize);
      for(const [key,value] of Object.entries({client_id:creds.id,redirect_uri:callback(cfg,provider),response_type:'code',scope:PROVIDERS[provider].scope,state,code_challenge:await hash(verifier),code_challenge_method:'S256'}))target.searchParams.set(key,value);
      return redirect(target.href,[setCookie(cfg,cfg.flow,binding,STATE_MS/1000)]);
    }
    const state=url.searchParams.get('state')||'',binding=cookie(req,cfg.flow);
    const failed=reason=>redirect(cfg.origin+'/?auth=error&reason='+reason,[setCookie(cfg,cfg.flow,'',0)]);
    if(!tokenPattern.test(state)||!tokenPattern.test(binding))return failed('invalid_state');
    // DELETE RETURNING consumes atomically. Replays and concurrent callbacks cannot exchange the code twice.
    const pending=await DB.prepare('DELETE FROM auth_states WHERE hash=? AND binding=? AND provider=? AND expires_at>? RETURNING verifier').bind(await hash(state),await hash(binding),provider,now).first();
    if(!pending)return failed('invalid_state');
    if(url.searchParams.has('iss')&&url.searchParams.get('iss')!==PROVIDERS[provider].issuer)return failed('invalid_state');
    if(url.searchParams.has('error'))return failed('provider_denied');
    const code=url.searchParams.get('code');if(!code||code.length>2048)return failed('provider_failed');
    try{
      const identity=await providerIdentity(provider,code,pending.verifier,cfg,creds,fetcher);
      const account=await accountFor(DB,provider,identity,now),session=random();
      const old=cookie(req,cfg.session);
      await DB.batch([
        DB.prepare('INSERT INTO auth_sessions (hash,account_id,provider,expires_at) VALUES (?,?,?,?)').bind(await hash(session),account,provider,now+SESSION_MS),
        DB.prepare('DELETE FROM auth_sessions WHERE hash=?').bind(tokenPattern.test(old)?await hash(old):''),
      ]);
      return redirect(cfg.origin+'/?auth=success',[setCookie(cfg,cfg.flow,'',0),setCookie(cfg,cfg.session,session,SESSION_MS/1000)]);
    }catch{return failed('provider_failed');}
  }catch{
    // Deliberately do not log request/callback URLs, credentials, codes, provider responses or bearer tokens.
    return json({error:'auth_unavailable'},503);
  }
}
