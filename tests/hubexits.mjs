// Hub exits (2026 manual 5.4: fuel is distributed into the NEUTRAL ZONE "via one of four exits"): a stream of fuel poured
// into the hub leaves through all four exits at random, at most four at a time (one per exit lane), spread across the
// neutral zone, each counted 1.0-1.4 s after it went in.   node tests/hubexits.mjs [dist]
import assert from 'node:assert/strict';import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errors=[];
try{const page=await browser.newPage({viewport:{width:800,height:500}});page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f)});return r.continue();});
  await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  const R=await page.evaluate(()=>{startFromMenu('free');closeMenu();player.x=1;player.y=1;const h=RB_LAYOUT.hubs[0];
    let st=777;Math.random=()=>((st=Math.imul(st,1664525)+1013904223|0)>>>0)/4294967296;
    // 60 fuel poured in over 3 s (20 a second, as a fast shooter does), each where a shot lands: near the middle of the opening
    const fuel=[];for(let k=0;k<60;k++)fuel.push({at:k*0.05,b:null});const t0=simTime;
    const exits=[];
    for(let i=0;i<4000*8;i++){const t=simTime-t0;
      for(const f of fuel)if(!f.b&&t>=f.at){f.b={x:h.x+(Math.random()-0.5)*0.3,y:h.y+(Math.random()-0.5)*0.3,z:2.2,vx:0,vy:0,vz:-1,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'air',shot:false};balls.push(f.b);rebuildBallMesh();f.inT=simTime;}
      const was=fuel.map(f=>f.b&&f.b.st);step();
      fuel.forEach((f,j)=>{if(was[j]==='hub'&&f.b.st!=='hub')exits.push({t:+(simTime-t0).toFixed(3),y:+(f.b.y-h.y).toFixed(3),vx:+f.b.vx.toFixed(2),vy:+f.b.vy.toFixed(2),transit:+(simTime-f.inT).toFixed(2)});});}
    return {exits,n:fuel.length};});
  const lanes={};for(const e of R.exits){const k=e.y.toFixed(2);(lanes[k]=lanes[k]||[]).push(e.t);}
  let maxTogether=0;for(const e of R.exits){const n=R.exits.filter(x=>Math.abs(x.t-e.t)<0.06).length;maxTogether=Math.max(maxTogether,n);}
  let minGap=9;for(const k in lanes){const ts=lanes[k].sort((a,b)=>a-b);for(let i=1;i<ts.length;i++)minGap=Math.min(minGap,ts[i]-ts[i-1]);}
  const angles=R.exits.map(e=>Math.atan2(e.vy,Math.abs(e.vx))*180/Math.PI),tr=R.exits.map(e=>e.transit);
  const summary={exited:R.exits.length,lanes:Object.fromEntries(Object.entries(lanes).map(([k,v])=>[k,v.length])),maxTogether,minLaneGap:+minGap.toFixed(3),
    angle:[+Math.min(...angles).toFixed(1),+Math.max(...angles).toFixed(1)],transit:[Math.min(...tr),Math.max(...tr),+(tr.reduce((a,b)=>a+b,0)/tr.length).toFixed(2)]};
  console.log(JSON.stringify(summary));
  assert.equal(R.exits.length,60,'every fuel comes out');
  assert.equal(Object.keys(lanes).length,4,'four exits');{const ys=Object.keys(lanes).map(Number).sort((a,b)=>a-b),mid=(ys[0]+ys[3])/2,off=ys.map(y=>+(y-mid).toFixed(3));assert.ok([-0.418,-0.134,0.134,0.418].every((v,i)=>Math.abs(off[i]-v)<0.012),'exit lanes at the field CAD positions: '+off);}for(const k in lanes)assert.ok(lanes[k].length>=5,`exit ${k} used ${lanes[k].length} times of 60`);
  assert.ok(maxTogether<=4&&maxTogether>=2,`at most four at a time (${maxTogether})`);assert.ok(minGap>=0.119,`one at a time per exit lane (${minGap})`);
  assert.ok(Math.max(...angles.map(Math.abs))<=10.5,`every exit sends fuel straight out (no deflector plates since Team Update 15): ${Math.min(...angles).toFixed(1)}..${Math.max(...angles).toFixed(1)} deg`);
  assert.deepEqual(errors,[]);console.log('PASS hub exits: four exits at random, at most four at a time, spread across the neutral zone ERRORS []');
}finally{await browser.close();}
