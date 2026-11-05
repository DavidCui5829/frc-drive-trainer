// Ephemeral preview storage for the actual Cloudflare rooms handler. No credentials,
// remote services, seed imports or disk database are used by this adapter.
import fs from 'node:fs/promises';
let instance=0;
export async function createLocalRooms(){
  const {DatabaseSync}=await import('node:sqlite');
  const source=(await fs.readFile(new URL('../cf/worker.js',import.meta.url),'utf8'))
    .replace("import ADMIN_PAGE from './admin.html';","const ADMIN_PAGE='';");
  // Each server gets independent Worker initialization and abuse-limit state.
  const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64')+'#local-rooms-'+(++instance));
  const sqlite=new DatabaseSync(':memory:');
  const DB={
    prepare(sql){
      let values=[];
      const statement={
        bind(...args){values=args;return statement;},
        async first(){return sqlite.prepare(sql).get(...values)||null;},
        async all(){return {results:sqlite.prepare(sql).all(...values)};},
        async run(){return statement.execute();},
        execute(){
          const prepared=sqlite.prepare(sql);
          return prepared.columns().length?{results:prepared.all(...values),meta:{changes:0}}:
            {results:[],meta:{changes:prepared.run(...values).changes}};
        }
      };
      return statement;
    },
    async batch(statements){
      sqlite.exec('BEGIN');
      try{const results=statements.map(statement=>statement.execute());sqlite.exec('COMMIT');return results;}
      catch(error){sqlite.exec('ROLLBACK');throw error;}
    }
  };
  const env={DB,ASSETS:{fetch:async()=>new Response(null,{status:404})},
    REPLAYS:{get:async()=>null,put:async()=>{},delete:async()=>{}}};
  return {
    fetch(request){
      if(new URL(request.url).pathname!=='/api/rooms')return Promise.resolve(new Response(null,{status:503}));
      return worker.fetch(request,env);
    },
    close(){sqlite.close();}
  };
}
