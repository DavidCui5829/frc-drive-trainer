// Actual Vercel handler, in-memory Blob API only. No service writes.
const assert=require('node:assert/strict'),Module=require('module'),crypto=require('crypto');
let store=[],serial=0;
const blob={put:async(path)=>{const pathname=path.replace(/\.txt$/,'-'+(++serial)+'x.txt'),record={pathname,url:'fixture:'+pathname,uploadedAt:new Date()};store.push(record);return record;},list:async({prefix})=>({blobs:store.filter(record=>record.pathname.startsWith(prefix)),hasMore:false}),del:async urls=>{store=store.filter(record=>!urls.includes(record.url));}};
const key='fixture-host-key-not-a-secret',hash=crypto.createHash('sha256').update(key).digest('hex').slice(0,16);
// Existing public records remain listed; existing private registrations disclose nothing.
store.push({pathname:'rooms/OLDX_4c6567616379_1_5829_0_'+hash+'-old.txt',url:'fixture:old',uploadedAt:new Date()});
store.push({pathname:'rooms/HIDE_53656372657420686f7374_5_5829_0_1_'+hash+'-old.txt',url:'fixture:hidden',uploadedAt:new Date()});
const original=Module._load;Module._load=function(name,...args){return name==='@vercel/blob'?blob:original.call(this,name,...args);};
const handler=require('../../deploy/api/rooms.js');Module._load=original;
const call=(method,body,query={})=>new Promise(resolve=>handler({method,body,query},{code:200,setHeader(){},status(value){this.code=value;return this;},json(value){resolve({status:this.code,body:value});},end(){resolve({status:this.code});}}));
(async()=>{
 let response=await call('GET');assert.deepEqual(response.body.rooms.map(room=>room.code),['OLDX']);assert.equal(response.body.rooms[0].privacy,'public');assert.ok(!JSON.stringify(response.body).includes('Secret host'));
 assert.equal((await call('POST',{code:'ABCD',host:'Private host',drivers:1,robot:'5829',privacy:'private',key})).status,200);
 assert.ok(!store.some(record=>record.pathname.includes('/ABCD_')),'Private metadata is never stored');assert.ok(!(await call('GET')).body.rooms.some(room=>room.code==='ABCD'));
 await call('POST',{code:'ABCD',host:'Public host',drivers:2,key});assert.equal((await call('GET')).body.rooms.find(room=>room.code==='ABCD').privacy,'public','Omitted privacy defaults public');
 assert.equal((await call('POST',{code:'ABCD',privacy:'private',key:'different-fixture-key'})).status,409,'Other callers cannot unlist a live public room');
 await call('DELETE',undefined,{code:'ABCD',key:'different-fixture-key'});assert.ok((await call('GET')).body.rooms.some(room=>room.code==='ABCD'));
 response=await call('POST',{code:'ABCD',host:'Private host',drivers:3,privacy:'private',key});assert.equal(response.body.listed,false);assert.ok(!(await call('GET')).body.rooms.some(room=>room.code==='ABCD'),'Owner switches public to private by unlisting');
 assert.ok(!store.some(record=>record.pathname.includes('/ABCD_')));assert.ok(!JSON.stringify((await call('GET')).body).includes(hash)&&!JSON.stringify((await call('GET')).body).includes(key));
 await call('POST',{code:'ABCD',host:'Public again',drivers:2,key});await call('DELETE',undefined,{code:'ABCD',key});assert.ok(!(await call('GET')).body.rooms.some(room=>room.code==='ABCD'));
 console.log('VERCEL ROOM PRIVACY VERIFIED: public legacy/default, hidden private legacy, private no-store, owner-only unlist/removal, no private metadata or credentials.');
})().catch(error=>{console.error(error);process.exitCode=1;});
