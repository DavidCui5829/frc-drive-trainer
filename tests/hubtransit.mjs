// Fuel through the hub: it is not counted when it drops in at the top but 1.0-1.4 s later (FIRST measured 1.32 s on average), at the counting sensors by
// the exit; on the way down it stays visible and moves without jumps (it used to vanish at the mouth and count at once);
// then it comes out of the hub's side. Fuel that goes in before a hub goes inactive still counts within the 3 s after.
//   node tests/hubtransit.mjs <dist>
import { chromium } from 'playwright';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=(await import('node:path')).resolve(process.argv[2]||'dist');
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:400}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await p.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',askedName:true,quality:'low'})));
await p.goto('file://'+dir+'/index.html',{waitUntil:'commit'});await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:180000});
const R=await p.evaluate(()=>{closeMenu();window.__noDraw=1;piecesOn=false;spawnBalls();rebuildBallMesh();window.__ap=()=>({lx:0,ly:0,rx:0});
  const h=hubOf('blue'),o={x:h.x+0.05,y:h.y-0.04,z:RB_LAYOUT.openZ+0.6,vx:0,vy:0,vz:-1,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'air',sl:0,shot:true};balls.push(o);rebuildBallMesh();
  const s0=GAME.score.blue,snapZ=()=>{const S=snapBuild();const i=balls.indexOf(o);return S.B?S.B[i*3+2]:null;};
  let tIn=null,tCount=null,tOut=null,maxJump=0,minZ=9,hidden=0,inside=true,prev=[o.x,o.y,o.z],snapSeen=0;
  for(let i=0;i<4000*5&&tOut==null;i++){__sim.step();const t=i/4000;
    if(tIn==null&&o.st==='hub')tIn=t;if(tCount==null&&GAME.score.blue>s0)tCount=t;if(tIn!=null&&o.st!=='hub')tOut=t;
    if(o.st==='hub'){maxJump=Math.max(maxJump,Math.hypot(o.x-prev[0],o.y-prev[1],o.z-prev[2]));minZ=Math.min(minZ,o.z);if(!o.hubP)hidden++;
      if(Math.abs(o.x-h.x)>RB_LAYOUT.hubHalf+0.12||Math.abs(o.y-h.y)>RB_LAYOUT.hubHalf+0.12)inside=false;if(i%400===0&&snapZ()!==-32768)snapSeen++;}
    prev=[o.x,o.y,o.z];}
  return {tIn,tCount,tOut,transit:tCount!=null&&tIn!=null?+(tCount-tIn).toFixed(2):null,maxJumpMm:+(maxJump*1000).toFixed(2),minZ:+minZ.toFixed(2),hidden,inside,snapSeen,
    exit:{st:o.st,x:+(o.x-h.x).toFixed(2),z:+o.z.toFixed(2),vx:+o.vx.toFixed(1)},score:GAME.score.blue-s0};});
console.log(JSON.stringify(R));
// counted 1.7-2.3 s after it drops in (the fall through the mouth is part of the 2 s); never a jump: under 12 mm per 2 ms fuel step (its 4 m/s fall into the mouth is 8 mm)
const ok=R.tIn!=null&&R.score===1&&R.transit>=0.9&&R.transit<=1.5&&Math.abs(R.tOut-R.tCount)<0.01&&R.maxJumpMm<12&&R.hidden===0&&R.inside&&R.minZ>=0.75&&R.snapSeen>3&&R.exit.st==='air'&&R.exit.x>0.6&&R.exit.vx>1&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await b.close();process.exit(ok?0:1);
