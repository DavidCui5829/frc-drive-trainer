// A room slot that switches robot is set up while it still shows its previous model. The slapdown pivot measured on that
// stand-in must not stick: on a server room (host slot 5829) it gave a community robot the 5829's pivot on the host only,
// and rollback refused to start ("Robot collision assets or physical configuration differ"). A driver joins on 5829, then
// switches to the published 9128 in the room: that slot's pivot must equal a fresh measurement on its own model.
//   node tests/slapstandin.mjs <dist> [community id]      (fetches the published robot from the live site's API)
import assert from 'node:assert/strict';import { chromium } from 'playwright';import {serve,openCommunity} from './support/community.mjs';
const site=await serve(process.argv[2]||'dist'),CID=process.argv[3]||'cbef0544f';const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{const {page,errors}=await openCommunity(b,site.url,CID);
  await page.evaluate(()=>new Promise(res=>swapRobot('5829',res)));await page.waitForFunction(()=>S.robot==='5829'&&window.__robotLoaded,null,{timeout:180000});
  const R=await page.evaluate(async id=>{netBegin('host');ONL.peer={destroy(){}};ONL.code='SLAP';paused=true;closeMenu();
    let c=null;const until=performance.now()+30000;while(!c&&performance.now()<until){c=netAddCtx({name:'J',robot:'5829',alliance:'red',station:2},1);if(!c)await new Promise(r=>setTimeout(r,50));}
    if(!c)throw new Error('5829 not added');const ask=window.slapField,meshes=[];window.slapField=function(){if(RP.kind==='dumper')meshes.push(playerMesh);return ask.apply(this,arguments);};
    delete ROBOTS[id]._slapF;delete ROBOTS[id]._slapAt;   // like a server host, which never drove this robot itself
    const until2=performance.now()+30000;while(!ctxSetRobot(c,id)){if(performance.now()>until2)throw new Error('could not switch');await new Promise(r=>setTimeout(r,50));}
    window.slapField=ask;const early=meshes.filter(m=>m!==c.mesh).length;let got,fresh;
    netInCtx(c,()=>{const F=slapField();got=F&&{px:F.px,pz:F.pz};});
    netInCtx(c,()=>{const keep=[RP._slapF,RP._slapAt];RP._slapF=undefined;RP._slapAt=undefined;const F=slapField();fresh=F&&{px:F.px,pz:F.pz,mesh:playerMesh===c.mesh};RP._slapF=keep[0];RP._slapAt=keep[1];});
    return {robot:c.S.robot,got,fresh,early};},CID);
  console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errors));
  assert.equal(R.robot,CID);assert.ok(R.fresh&&R.fresh.mesh,"reference measured on the slot's own model");
  assert.deepEqual(R.got,{px:R.fresh.px,pz:R.fresh.pz},'pivot from the robot\'s own model, not the stand-in');assert.deepEqual(errors,[]);
  console.log('PASS a slot that switches robot measures the slapdown pivot on its own model (stand-in asked '+R.early+'x) ERRORS []');
}finally{await b.close();site.close();}
