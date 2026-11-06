// Unit test for deploy/api/lb.js (scores and top-10 recordings) against an in-memory stand-in for @vercel/blob.
// node tests/api/lb.test.cjs
const Module=require('module'),path=require('path');let store=new Map();
const blob={put:async(p,body)=>{store.set(p,Buffer.isBuffer(body)?body:Buffer.from(String(body)));return {pathname:p,url:'u:'+p};},
  list:async({prefix})=>({blobs:[...store.keys()].filter(k=>k.startsWith(prefix)).map(k=>({pathname:k,url:'u:'+k})),hasMore:false}),
  del:async urls=>{for(const u of [].concat(urls))store.delete(u.slice(2));}};
global.fetch=async url=>{const b=store.get(String(url).slice(2));return {ok:!!b,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};};
const load=Module._load;Module._load=function(r,...a){if(r==='@vercel/blob')return blob;return load.call(this,r,...a);};
process.env.BLOB_READ_WRITE_TOKEN='test-secret';
const fn=require(path.resolve(__dirname,'../../deploy/api/lb.js'));
const call=(method,{query={},body}={})=>new Promise(ok=>{const res={code:200,h:{},setHeader(k,v){this.h[k]=v;},status(c){this.code=c;return this;},json(d){ok({code:this.code,d});},send(b){ok({code:this.code,b});},end(){ok({code:this.code});}};fn({method,query,body,headers:{host:'drive-trainer-5829.vercel.app'}},res);});
const post=(name,value,robot='5829')=>call('POST',{body:{board:'match',name,value,robot,view:'ds',rv:3}});
const gz=Buffer.from([0x1f,0x8b,8,0,1,2,3,4,5]);
(async()=>{const R={};
  for(let i=1;i<=11;i++)await post('D'+i,i*10);                       // D11 best (110) ... D1 last
  R.oldPage=(await call('POST',{body:{board:'match',name:'Old',value:999,robot:'5829',view:'ds'}})).code;R.oldDrill=(await call('POST',{body:{board:'gates',name:'Old',value:20,robot:'5829',view:'ds'}})).code;
  R.first=await post('Ace',200);R.low=await post('Low',5);R.other=await post('Bot',50,'9995');
  const a=R.first.d;R.badKey=(await call('PUT',{query:{board:'match',robot:'5829',name:'Ace',ts:a.ts,key:'x'.repeat(32)},body:gz})).code;
  R.notRep=(await call('PUT',{query:{board:'match',robot:'5829',name:'Ace',ts:a.ts,key:a.repKey},body:Buffer.from('hello')})).code;
  R.up=await call('PUT',{query:{board:'match',robot:'5829',name:'Ace',ts:a.ts,key:a.repKey},body:gz});
  const g=(await call('GET',{query:{board:'match',robot:'5829'}})).d.entries;R.aceRep=(g.find(e=>e.name==='Ace')||{}).rep;R.othersRep=g.filter(e=>e.rep).length;
  const f=await call('GET',{query:{board:'match',rep:R.aceRep,by:'Viewer <x>'}});await call('GET',{query:{board:'match',rep:R.aceRep}});
  R.views=[...store.keys()].filter(k=>k.startsWith('views/match/')).map(k=>{const p=k.split('/').pop().replace(/\.txt$/,'').split('_');return [p.slice(1,-1).join('_'),Buffer.from(p[p.length-1],'hex').toString()];});
  R.viewsListed=JSON.stringify((await call('GET',{query:{board:'match',robot:'5829'}})).d).includes('Viewer');
  process.env.VERCEL_URL='drive-trainer-5829-abc123def-team.vercel.app';
  const callH=(host,query,referer)=>new Promise(ok=>{const res={code:200,setHeader(){},status(c){this.code=c;return this;},json(d){ok({code:this.code,d});},send(){},end(){}};fn({method:'GET',query,headers:{host,referer}},res);});
  R.viewsPublic=(await callH('drive-trainer-5829.vercel.app',{views:'1'})).code;const vp=await callH(process.env.VERCEL_URL,{views:'1',ap:'2'});
  R.viewsPrivate={code:vp.code,total:vp.d.total,first:vp.d.views&&vp.d.views.map(v=>[v.viewer,v.run.name,v.run.robot])};R.fetched=f.code===200&&Buffer.compare(f.b,gz)===0;
  R.missing=(await call('GET',{query:{board:'match',rep:'nope'}})).code;
  // the settings a run used ride along into the log, cleaned: known keys only, plain short values
  await call('POST',{body:{board:'match',name:'Cfg',value:7,robot:'9995',view:'ds',rv:3,cfg:{auto:'drive',stock:true,mass:57.00001,rotCap:'<b>drive</b>',evil:'x',net:{a:1}}}});
  // an old copy of the owner page (no ap=2) is told to reload, and nothing is listed
  {let n=0;const L0=blob.list;blob.list=async a=>{n++;return L0(a);};const T='drive-trainer-5829-team.vercel.app';
   R.oldOwner=[(await callH(T,{logs:'1'})).code,(await callH(T,{views:'1'})).code,(await callH(T,{board:'match'},'https://'+T+'/admin')).code];R.oldOwnerLists=n;blob.list=L0;}
  // the activity log: owner addresses only (this deployment's address and the stable team address), newest first
  const lp=await callH('drive-trainer-5829-team.vercel.app',{logs:'1',ap:'2'});R.logsPublic=(await callH('drive-trainer-5829.vercel.app',{logs:'1'})).code;R.logsOther=(await callH('evil-abc123def-team.vercel.app',{logs:'1'})).code;
  const kinds=lp.d.logs.map(e=>e.k);R.cfg=JSON.stringify((lp.d.logs.find(e=>e.name==='Cfg')||{}).cfg);R.logs={code:lp.code,total:lp.d.total,newBest:kinds.filter(k=>k==='new best').length,refused:lp.d.logs.filter(e=>e.k==='score refused').map(e=>e.why),repPosted:kinds.filter(k=>k==='replay posted').length,repRefused:lp.d.logs.filter(e=>e.k==='replay refused').map(e=>e.why).sort()};
  // ten better drivers push Ace out of the top 10; one of them uploads, which prunes Ace's recording
  let last;for(let i=1;i<=10;i++)last=(await post('Pro'+i,300+i)).d;
  await call('PUT',{query:{board:'match',robot:'5829',name:'Pro10',ts:last.ts,key:last.repKey},body:gz});
  const g2=(await call('GET',{query:{board:'match',robot:'5829'}})).d.entries;R.acePruned=![...store.keys()].some(k=>k.includes('lbrep/')&&k.includes(Buffer.from('Ace').toString('hex')));
  R.aceRep2=(g2.find(e=>e.name==='Ace')||{}).rep||null;R.lateUp=(await call('PUT',{query:{board:'match',robot:'5829',name:'Ace',ts:a.ts,key:a.repKey},body:gz})).code;
  // ten board views in a row cost one listing of scores and one of recordings (cached), not twenty
  {let n=0;const L0=blob.list;blob.list=async a=>{n++;return L0(a);};for(let i=0;i<10;i++)await call('GET',{query:{board:'match',robot:'5829'}});R.listsFor10Gets=n;blob.list=L0;}
  // improving your own best replaces the old recording's run
  const p2=(await post('Pro1',400)).d;R.pro1Rank=p2.rank;
  const cameraPost=(view,board='match')=>call('POST',{body:{board,name:'Camera',value:20,robot:'9995',view,rv:3}});
  R.cameraDs=(await cameraPost('ds')).code;R.cameraCodes=[(await cameraPost('chase')).code,(await cameraPost('chase','gates')).code,(await cameraPost('top')).code,(await cameraPost(undefined)).code,(await cameraPost('unknown')).code];
  console.log(JSON.stringify({...R,first:{rank:a.rank,key:!!a.repKey},low:{rank:R.low.d.rank,key:!!R.low.d.repKey},other:{rank:R.other.d.rank},up:R.up.code}));
  const ok=R.oldPage===409&&R.oldDrill===200&&a.rank===1&&!!a.repKey&&R.low.d.rank===13&&!R.low.d.repKey&&R.other.d.rank===1&&R.badKey===403&&R.notRep===400&&R.up.code===200&&R.aceRep&&R.othersRep===1&&R.fetched&&R.missing===404&&R.views.length===2&&R.views.some(v=>v[0]===R.aceRep&&v[1]==='Viewer x')&&R.views.some(v=>v[1]==='(no name)')&&!R.viewsListed&&R.viewsPublic===404&&R.viewsPrivate.code===200&&R.viewsPrivate.total===2&&R.viewsPrivate.first.some(v=>v[0]==='Viewer x'&&v[1]==='Ace'&&v[2]==='5829')&&
    R.listsFor10Gets<=2&&R.oldOwner.join()==='410,410,410'&&R.oldOwnerLists===0&&R.logsPublic===404&&R.logsOther===404&&R.logs.code===200&&R.logs.newBest===16&&R.cfg==='{"auto":"drive","stock":true,"mass":57,"rotCap":"bdriveb"}'&&JSON.stringify(R.logs.refused)==='["reload the page to post scores"]'&&R.logs.repPosted===1&&JSON.stringify(R.logs.repRefused)==='["not a replay","not your run"]'&&
    R.cameraDs===200&&R.acePruned&&R.aceRep2===null&&R.lateUp===409&&p2.rank===1&&!!p2.repKey&&R.cameraCodes.join()==='400,400,400,400,400';
  console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);})();
