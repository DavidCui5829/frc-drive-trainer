// Owner page (deploy/api/admin.js): a plain 404 on the public site and on any other address; the page itself only on
// the owner's protected addresses (this deployment's address, the stable team address). node tests/api/admin.test.cjs
const path=require('path');process.env.VERCEL_URL='drive-trainer-5829-abc123def-team.vercel.app';
const fn=require(path.resolve(__dirname,'../../deploy/api/admin.js'));
const get=host=>new Promise(ok=>{const res={code:200,h:{},setHeader(k,v){this.h[k]=v;},status(c){this.code=c;return this;},send(b){ok({code:this.code,h:this.h,b:String(b)});}};fn({method:'GET',headers:{host}},res);});
(async()=>{const R={};
  for(const [k,h] of [['public','drive-trainer-5829.vercel.app'],['other','x-abc123def-team.vercel.app'],['none',''],['deploy',process.env.VERCEL_URL],['team','drive-trainer-5829-team.vercel.app']]){const r=await get(h);R[k]={code:r.code,page:r.b.includes('Drive Trainer · owner'),store:r.h['Cache-Control']};}
  console.log(JSON.stringify(R));
  const ok=R.public.code===404&&!R.public.page&&R.other.code===404&&R.none.code===404&&R.deploy.code===200&&R.deploy.page&&R.team.code===200&&R.team.page&&R.team.store==='no-store';
  console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);})();
