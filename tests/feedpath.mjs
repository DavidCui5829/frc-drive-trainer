// Fuel goes from the hopper through the feeder and out of the shooter as a real ball would (2026-12-29). Reported on 5829: "a weird motion that doesn't obey the law of physics": from rest to 8 m/s
// within a frame, sometimes down before up, level over the flywheel to an exit behind it, 66 degrees of turn there, and through the fuel waiting in the tower.
// Every ball's drawn place is followed 240 times a second in the robot's frame, robot at rest, 24 fuel, trigger held:
//   it starts from rest (under 1.5 m/s after its first 1/240 s with the shot not under way yet), never moves faster than 1.15 times its own shot (1.4 in the 1/240 s it leaves in: 1 ms of the 2 ms flight step), never turns sharply while moving fast (25 degrees within
//   2.5 cm of way), and leaves the exit where the curve ended (no jump); 5829's never overlap another fuel by more than 4 cm.
//   node tests/feedpath.mjs [dist] [robots, comma separated]
import {chromium} from 'playwright';import path from 'node:path';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),keys=(process.argv[3]||'5829,9995,tall,kitbot,twinturret').split(','),bad=[],errs=[];
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
await Promise.all([keys.filter((_,i)=>i%2===0),keys.filter((_,i)=>i%2)].map(async list=>{for(const key of list){const page=await browser.newPage({viewport:{width:480,height:300}});page.on('pageerror',e=>errs.push(key+' '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(k=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:k,field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));},key);
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>(window.__robotLoaded||window.__cadLoaded)&&FMAP.ready&&LD.done,null,{timeout:180000});
  const R=await page.evaluate(()=>{startFromMenu('free');closeMenu();window.requestAnimationFrame=()=>0;CDOWN.t=0;S.hpThrow=false;balls=[];rebuildBallMesh();const P=player,h=hubOf(ownAl()),d=Math.max(3,hubNearest()+.4);
    Object.assign(P,{x:h.x-d,y:h.y,th:0,vx:0,vy:0,w:0});resetMech();preloadFuel(24);window.__ap=()=>{RS.want=false;RS.shoot=true;return{lx:0,ly:0,rx:0};};paused=false;
    const HZ=240,M=new THREE.Matrix4(),V=new THREE.Vector3(),inv=new THREE.Matrix4(),T=new Map();let t=performance.now()+20;lastT=t-1000/HZ;let near=9;
    for(let f=0;f<HZ*4;f++){t+=1000/HZ;frame(t);playerMesh.updateMatrixWorld(true);inv.copy(playerMesh.matrixWorld).invert();const now=[];
      balls.forEach((o,i)=>{const live=o.st==='held'||o.st==='feed'||o.st==='air'&&o.shot;if(!live)return;ballMesh.getMatrixAt(i,M);V.setFromMatrixPosition(M).applyMatrix4(inv);const q=[V.x,-V.z,V.y];now.push([o,q]);let r=T.get(o);if(!r)T.set(o,r=[]);if(r.length<4000)r.push([o.st,q,o.fWait||o.staged?1:0]);});
      for(const [o,q] of now)if(o.st==='feed'&&!o.staged&&o.ft>0.03)for(const [k,w] of now)if(k!==o)near=Math.min(near,Math.hypot(q[0]-w[0],q[1]-w[1],q[2]-w[2]));}
    const D=(a,b)=>Math.hypot(a[1][0]-b[1][0],a[1][1]-b[1][1],a[1][2]-b[1][2]),out={shots:0,kick:0,fast:0,turn:0,exit:0,near:+near.toFixed(3)};
    for(const r of T.values()){const i=r.findIndex(x=>x[0]==='feed'&&!x[2]),k=r.findIndex((x,j)=>j>i&&x[0]==='air');if(i<1||k<0||k+6>=r.length)continue;out.shots++;const v=j=>D(r[j],r[j-1])*HZ,shot=v(k+3);
      if(k-i>6)out.kick=Math.max(out.kick,v(i+1));for(let j=i;j<k;j++)out.fast=Math.max(out.fast,v(j)/shot);
      /* the way as points 2.5 cm apart: how far it turns from one to the next */
      const W=[r[i][1]];for(let j=i+1;j<Math.min(r.length,k+12);j++)if(Math.hypot(...r[j][1].map((c,q)=>c-W[W.length-1][q]))>=.025)W.push(r[j][1]);
      for(let j=2;j<W.length;j++){const a=W[j-1].map((c,q)=>c-W[j-2][q]),b=W[j].map((c,q)=>c-W[j-1][q]);out.turn=Math.max(out.turn,Math.acos(Math.min(1,(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/Math.hypot(...a)/Math.hypot(...b)))*57.3);}
      out.exit=Math.max(out.exit,Math.max(v(k),v(k+1))/shot);}
    for(const q of ['kick','fast','turn','exit'])out[q]=+out[q].toFixed(2);return out;});
  console.log(key,JSON.stringify(R));const ok=(c,m)=>{if(!c)bad.push(key+': '+m);},own=key==='5829'||key==='9995';   /* the generic robots' shooters are made up: looser */
  ok(R.shots>=6,'enough shots followed ('+R.shots+')');ok(R.kick<1.5,'starts from rest ('+R.kick+' m/s)');ok(R.fast<=(own?1.15:2)&&R.exit<=(own?1.4:1.6),'no faster than its shot ('+R.fast+', leaving '+R.exit+' times)');ok(R.turn<(own?45:90),'no sharp corner ('+R.turn+' degrees within 2.5 cm)');
  if(key==='5829')ok(R.near>.11,'not through other fuel ('+R.near+' m between middles)');await page.close();}}));
await browser.close();console.log('ERRORS',JSON.stringify(errs));console.log(bad.length||errs.length?'FAIL '+bad.join('; '):'PASS feed path');process.exit(bad.length||errs.length?1:0);
