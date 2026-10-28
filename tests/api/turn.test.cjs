// Unit test for deploy/api/turn.js with a stand-in for Cloudflare's TURN credentials API (no network).
// node tests/api/turn.test.cjs
const path=require('path');const calls=[];let reply={status:201,body:{iceServers:[
  {urls:['stun:stun.cloudflare.com:3478','stun:stun.cloudflare.com:53']},
  {urls:['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:53?transport=udp','turn:turn.cloudflare.com:3478?transport=tcp','turns:turn.cloudflare.com:443?transport=tcp'],username:'u1',credential:'c1'}]}};
global.fetch=async(url,o)=>{calls.push({url,o});return {ok:reply.status<300,status:reply.status,json:async()=>reply.body};};
const load=()=>{delete require.cache[require.resolve('../../deploy/api/turn.js')];return require(path.resolve(__dirname,'../../deploy/api/turn.js'));};
const call=(fn,method='GET')=>new Promise(ok=>{const res={code:200,h:{},setHeader(k,v){this.h[k]=v;},status(c){this.code=c;return this;},json(d){ok({code:this.code,d,h:this.h});},end(){ok({code:this.code,h:this.h});}};fn({method,query:{}},res);});
(async()=>{const R={};
  delete process.env.CF_TURN_KEY_ID;delete process.env.CF_TURN_KEY_API_TOKEN;let fn=load();
  R.unset=await call(fn);R.unsetCalls=calls.length;
  process.env.CF_TURN_KEY_ID='key123';process.env.CF_TURN_KEY_API_TOKEN='tok456';fn=load();
  R.on=await call(fn);R.req=calls[0]&&{url:calls[0].url,method:calls[0].o.method,auth:calls[0].o.headers.Authorization,body:calls[0].o.body};
  R.again=await call(fn);R.callsAfterAgain=calls.length;   // cached: no second request
  R.post=(await call(fn,'POST')).code;R.opt=(await call(fn,'OPTIONS')).code;
  reply={status:401,body:{}};fn=load();R.bad=await call(fn);
  delete process.env.CF_TURN_KEY_ID;delete process.env.CF_TURN_KEY_API_TOKEN;
  process.env.METERED_DOMAIN='https://myapp.metered.live/';process.env.METERED_API_KEY='mk1';reply={status:200,body:[{urls:'turns:global.relay.metered.ca:443?transport=tcp',username:'m',credential:'n'}]};
  fn=load();const n0=calls.length;R.metered=await call(fn);R.meteredUrl=calls[n0]&&calls[n0].url;
  delete process.env.METERED_DOMAIN;delete process.env.METERED_API_KEY;
  process.env.TURN_URLS='turns:relay1.expressturn.com:443?transport=tcp, turn:relay1.expressturn.com:3478';process.env.TURN_USERNAME='e';process.env.TURN_CREDENTIAL='f';
  fn=load();const n1=calls.length;R.stat=await call(fn);R.statCalls=calls.length-n1;
  const urls=(R.on.d.iceServers||[]).flatMap(s=>s.urls);
  console.log(JSON.stringify({...R,urls}));
  const ok=R.unset.code===200&&R.unset.d.iceServers.length===0&&R.unset.d.provider===null&&R.unsetCalls===0&&
    R.on.code===200&&R.on.d.provider==='cloudflare'&&R.on.h['Access-Control-Allow-Origin']==='*'&&
    R.req.url==='https://rtc.live.cloudflare.com/v1/turn/keys/key123/credentials/generate-ice-servers'&&R.req.method==='POST'&&R.req.auth==='Bearer tok456'&&JSON.parse(R.req.body).ttl===86400&&
    urls.includes('turns:turn.cloudflare.com:443?transport=tcp')&&!urls.some(u=>/:53(\?|$)/.test(u))&&R.on.d.iceServers[1].username==='u1'&&
    R.callsAfterAgain===1&&R.post===405&&R.opt===204&&R.bad.code===200&&R.bad.d.iceServers.length===0&&!JSON.stringify(R.bad.d).includes('tok456')&&
    R.metered.d.provider==='metered'&&R.meteredUrl==='https://myapp.metered.live/api/v1/turn/credentials?apiKey=mk1'&&R.metered.d.iceServers[0].urls[0]==='turns:global.relay.metered.ca:443?transport=tcp'&&
    R.stat.d.provider==='static'&&R.statCalls===0&&R.stat.d.iceServers[0].urls.length===2&&R.stat.d.iceServers[0].urls[0]==='turns:relay1.expressturn.com:443?transport=tcp'&&R.stat.d.iceServers[0].credential==='f';
  console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);})();
