// Unit test for deploy/api/rooms.js against an in-memory stand-in for @vercel/blob (no network).
// node tests/api/rooms.test.cjs
const Module=require('module'),path=require('path');let store=[],clock=Date.now(),seq=0;
const blob={put:async(p,body,o)=>{const pn=o&&o.addRandomSuffix?p.replace(/\.txt$/,'-'+(++seq).toString(36)+'x.txt'):p;store.push({pathname:pn,url:'u:'+pn,uploadedAt:new Date(clock)});return {pathname:pn,url:'u:'+pn};},
  list:async({prefix})=>({blobs:store.filter(b=>b.pathname.startsWith(prefix)),hasMore:false}),del:async urls=>{store=store.filter(b=>!urls.includes(b.url));}};
const load=Module._load;Module._load=function(r,...a){if(r==='@vercel/blob')return blob;return load.call(this,r,...a);};
const fn=require(path.resolve(__dirname,'../../deploy/api/rooms.js'));
const call=(method,{query={},body}={})=>new Promise(ok=>{const res={code:200,h:{},setHeader(k,v){this.h[k]=v;},status(c){this.code=c;return this;},json(d){ok({code:this.code,d});},end(){ok({code:this.code});}};fn({method,query,body},res);});
(async()=>{const R={};const K1='k'.repeat(20),K2='z'.repeat(20);
  R.reg=await call('POST',{body:{code:'ABCD',host:'Sam <b>',drivers:2,robot:'5829',match:false,key:K1}});
  R.list1=(await call('GET')).d.rooms;
  R.refresh=await call('POST',{body:{code:'ABCD',host:'Sam',drivers:3,robot:'5829',match:true,key:K1}});
  R.blobsAfterRefresh=store.length;R.list2=(await call('GET')).d.rooms;
  R.taken=(await call('POST',{body:{code:'ABCD',host:'Eve',drivers:1,robot:'9995',key:K2}})).code;
  R.badDel=await call('DELETE',{query:{code:'ABCD',key:K2}});R.listAfterBadDel=(await call('GET')).d.rooms.length;
  R.bad=(await call('POST',{body:{code:'ab',key:K1}})).code;
  // rooms not refreshed for 150 s (hosts refresh every 60 s) drop out; 9 s later, so the 8 s listing cache has run out
  const realNow=Date.now;Date.now=()=>realNow()+9000;store.forEach(b=>{b.uploadedAt=new Date(Date.now()-151000);});clock=Date.now();R.listStale=(await call('GET')).d.rooms.length;R.blobsAfterStale=store.length;
  R.reg2=await call('POST',{body:{code:'WXYZ',host:'Ann',drivers:1,robot:'mk5n',key:K2}});R.del=await call('DELETE',{query:{code:'WXYZ',key:K2}});R.listAfterDel=(await call('GET')).d.rooms.length;
  // ten list views in a row cost one store listing (cached), not ten
  let lists=0;const L0=blob.list;blob.list=async a=>{lists++;return L0(a);};for(let i=0;i<10;i++)await call('GET');R.listsFor10Gets=lists;blob.list=L0;Date.now=realNow;
  console.log(JSON.stringify(R));
  const ok=R.reg.code===200&&R.list1.length===1&&R.list1[0].host==='Sam b'&&R.list1[0].drivers===2&&R.list1[0].max===6&&R.refresh.code===200&&R.blobsAfterRefresh===1&&R.list2[0].drivers===3&&R.list2[0].match===true&&
    R.taken===409&&R.listAfterBadDel===1&&R.bad===400&&R.listStale===0&&R.blobsAfterStale===0&&R.listAfterDel===0&&R.listsFor10Gets<=1;
  console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);})();
