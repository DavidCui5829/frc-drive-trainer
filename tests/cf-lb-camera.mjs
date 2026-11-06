// Actual Worker leaderboard handler with the same in-memory D1 adapter as tools/local-rooms.mjs.
// No Wrangler, network services, credentials or persistent database are needed.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
const source=(await fs.readFile(new URL('../cf/worker.js',import.meta.url),'utf8'))
  .replace("import ADMIN_PAGE from './admin.html';","const ADMIN_PAGE='';")
  .replace("'./auth.mjs'",JSON.stringify(new URL('../cf/auth.mjs',import.meta.url).href));
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const sqlite=new DatabaseSync(':memory:');
const DB={
  prepare(sql){
    let values=[];
    const statement={
      bind(...args){values=args;return statement;},
      async first(){return sqlite.prepare(sql).get(...values)||null;},
      async all(){return {results:sqlite.prepare(sql).all(...values)};},
      async run(){return statement.execute();},
      execute(){const prepared=sqlite.prepare(sql);return prepared.columns().length?
        {results:prepared.all(...values),meta:{changes:0}}:
        {results:[],meta:{changes:prepared.run(...values).changes}};}
    };return statement;
  },
  async batch(statements){
    sqlite.exec('BEGIN');
    try{const results=statements.map(statement=>statement.execute());sqlite.exec('COMMIT');return results;}
    catch(error){sqlite.exec('ROLLBACK');throw error;}
  }
};
const env={DB,ASSETS:{fetch:async()=>new Response(null,{status:404})},
  REPLAYS:{get:async()=>null,put:async()=>{},delete:async()=>{}}};
try{
  const codes=[];
  for(const [view,board,rv,expected] of [
    ['ds','match',3,200],['chase','match',3,400],['chase','gates',3,400],['ds','gates',3,200],
    ['top','match',3,400],[undefined,'match',3,400],['unknown','match',3,400],['ds','match',2,409]
  ]){
    const response=await worker.fetch(new Request('https://local.test/api/lb',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({board,name:'Camera',value:20,robot:'5829',view,rv})}),env);
    const result=await response.json();
    assert.equal(response.status,expected,JSON.stringify({view,board,rv,result}));codes.push(response.status);
  }
  for(const board of ['match2v0','match3v0'])for(const view of ['ds','chase','top',undefined]){
    const n=board==='match2v0'?2:3,response=await worker.fetch(new Request('https://local.test/api/lb',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({board,value:100,names:['Alice','Bob','Cara'].slice(0,n),robots:['5829','9995','5829'].slice(0,n),view,rv:3})}),env);
    assert.equal(response.status,view==='ds'?200:400,'Team board camera: '+JSON.stringify({board,view}));
  }
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM scores WHERE robot='5829'").get().n,2);
  console.log('CLOUDFLARE CAMERA ELIGIBILITY VERIFIED '+JSON.stringify(codes));
}finally{sqlite.close();}
