// Real Cloudflare handler + real SQLite, including upgrading the existing rooms table.
import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
const source=fs.readFileSync(new URL('../cf/worker.js',import.meta.url),'utf8').replace("import ADMIN_PAGE from './admin.html';","const ADMIN_PAGE='';");
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const sqlite=new DatabaseSync(':memory:');sqlite.exec('CREATE TABLE rooms (code TEXT PRIMARY KEY, host TEXT, drivers INTEGER, robot TEXT, match INTEGER, hash TEXT, at INTEGER)');
sqlite.prepare('INSERT INTO rooms VALUES (?,?,?,?,?,?,?)').run('OLDX','Legacy',1,'5829',0,'legacy',Date.now());
const DB={prepare(sql){let values=[];const statement={bind(...args){values=args;return statement;},async first(){return sqlite.prepare(sql).get(...values)||null;},async all(){return {results:sqlite.prepare(sql).all(...values)};},async run(){return statement.execute();},execute(){const prepared=sqlite.prepare(sql);return prepared.columns().length?{results:prepared.all(...values),meta:{changes:0}}:{results:[],meta:{changes:prepared.run(...values).changes}};}};return statement;},async batch(statements){sqlite.exec('BEGIN');try{const results=statements.map(statement=>statement.execute());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
const env={DB,ASSETS:{fetch:async()=>new Response(null,{status:404})},REPLAYS:{get:async()=>null,put:async()=>{},delete:async()=>{}}};
async function call(method='GET',body,query=''){const response=await worker.fetch(new Request('https://fixture.local/api/rooms'+query,{method,...(body?{body:JSON.stringify(body)}:{})}),env);return {status:response.status,body:await response.json()};}
try{
 let response=await call();assert.equal(response.status,200);assert.equal(response.body.rooms[0].privacy,'public','Existing table migrated without discarding public listing');
 const key='fixture-host-key-not-a-secret';
 sqlite.prepare('INSERT INTO rooms (code,host,drivers,robot,match,hash,at,privacy) VALUES (?,?,?,?,?,?,?,?)').run('HIDE','Secret host',5,'5829',0,'hidden',Date.now(),'private');
 response=await call();assert.deepEqual(response.body.rooms.map(room=>room.code),['OLDX']);assert.ok(!JSON.stringify(response.body).includes('Secret host'),'Legacy private metadata is never listed');
 assert.equal((await call('POST',{code:'ABCD',host:'Private',drivers:1,robot:'5829',privacy:'private',key})).status,200);
 assert.equal(sqlite.prepare("SELECT count(*) AS n FROM rooms WHERE code='ABCD'").get().n,0,'Private metadata is never stored');assert.ok(!(await call()).body.rooms.some(room=>room.code==='ABCD'));
 await call('POST',{code:'ABCD',host:'Public',drivers:2,key});assert.equal((await call()).body.rooms.find(room=>room.code==='ABCD').privacy,'public');
 assert.equal((await call('POST',{code:'ABCD',host:'Impostor',privacy:'private',key:'different-fixture-key'})).status,409,'An impostor cannot hide another live room');
 await call('DELETE',null,'?code=ABCD&key=different-fixture-key');assert.ok((await call()).body.rooms.some(room=>room.code==='ABCD'));
 response=await call('POST',{code:'ABCD',host:'Private',drivers:3,privacy:'private',key});assert.equal(response.body.listed,false);assert.ok(!(await call()).body.rooms.some(room=>room.code==='ABCD'));
 assert.equal(sqlite.prepare("SELECT count(*) AS n FROM rooms WHERE code='ABCD'").get().n,0,'Switching public to private unlists it');
 await call('POST',{code:'ABCD',host:'Public again',drivers:2,key});await call('DELETE',null,'?code=ABCD&key='+key);assert.ok(!(await call()).body.rooms.some(room=>room.code==='ABCD'));
 assert.ok(!JSON.stringify((await call()).body).includes(key)&&!Object.hasOwn((await call()).body.rooms[0],'hash'));
 console.log('CLOUDFLARE ROOM PRIVACY VERIFIED: existing-schema migration, default public, legacy private suppression, private no-store/unlist, owner authorization, no metadata disclosure.');
}finally{sqlite.close();}
