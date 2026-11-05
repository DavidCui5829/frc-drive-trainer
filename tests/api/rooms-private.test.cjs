// Actual Vercel handler, in-memory Blob API only. No service writes.
const assert=require('node:assert/strict'),Module=require('module'),crypto=require('crypto');
let store=[],serial=0;
const blob={put:async(path)=>{const pathname=path.replace(/\.txt$/,'-'+(++serial)+'x.txt'),record={pathname,url:'fixture:'+pathname,uploadedAt:new Date()};store.push(record);return record;},list:async({prefix})=>({blobs:store.filter(record=>record.pathname.startsWith(prefix)),hasMore:false}),del:async urls=>{store=store.filter(record=>!urls.includes(record.url));}};
// Existing six-part records must remain visible as public after the upgrade.
const key='fixture-host-key-not-a-secret',hash=crypto.createHash('sha256').update(key).digest('hex').slice(0,16);
store.push({pathname:'rooms/OLDX_4c6567616379_1_5829_0_'+hash+'-old.txt',url:'fixture:old',uploadedAt:new Date()});
const original=Module._load;Module._load=function(name,...args){return name==='@vercel/blob'?blob:original.call(this,name,...args);};
const handler=require('../../deploy/api/rooms.js');Module._load=original;
const call=(method,body,query={})=>new Promise(resolve=>handler({method,body,query},{code:200,setHeader(){},status(value){this.code=value;return this;},json(value){resolve({status:this.code,body:value});},end(){resolve({status:this.code});}}));
(async()=>{
 let response=await call('GET');assert.equal(response.body.rooms[0].privacy,'public');
 assert.equal((await call('POST',{code:'ABCD',host:'Private host',drivers:1,robot:'5829',privacy:'private',key})).status,200);
 response=await call('GET');const privateRoom=response.body.rooms.find(room=>room.code==='ABCD');assert.equal(privateRoom.privacy,'private');assert.equal(privateRoom.drivers,1);
 assert.ok(!JSON.stringify(response.body).includes(hash)&&!JSON.stringify(response.body).includes(key),'Listing does not disclose ownership credentials');
 assert.equal((await call('POST',{code:'ABCD',privacy:'public',key:'different-fixture-key'})).status,409,'Other callers cannot change access');
 await call('POST',{code:'ABCD',host:'Private host',drivers:2,privacy:'private',key});assert.equal((await call('GET')).body.rooms.find(room=>room.code==='ABCD').privacy,'private');
 await call('POST',{code:'ABCD',host:'Public host',drivers:2,key});assert.equal((await call('GET')).body.rooms.find(room=>room.code==='ABCD').privacy,'public','Legacy omitted privacy defaults public');
 await call('DELETE',undefined,{code:'ABCD',key:'different-fixture-key'});assert.ok((await call('GET')).body.rooms.some(room=>room.code==='ABCD'));
 await call('DELETE',undefined,{code:'ABCD',key});assert.ok(!(await call('GET')).body.rooms.some(room=>room.code==='ABCD'));
 console.log('VERCEL ROOM PRIVACY VERIFIED: legacy/default public, private publish/refresh, owner-only updates/removal, no credential disclosure.');
})().catch(error=>{console.error(error);process.exitCode=1;});
