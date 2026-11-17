// 5829 agitation while shooting: fuel collides with the slapdown where it is drawn (checked against the mesh's own
// vertices: no fuel sinks into it); the slapdown starts in when shooting starts and comes in only as far as the fuel lets
// it (it stalls rather than lift fuel over itself)
// it, starting 1.5 s after RT (its plate pushes fuel toward the shooter and stalls on packed fuel; the hopper wall does not move); every fuel
// leaves through the shooter (none lost or crushed) and the slapdown ends up fully in once the hopper is empty.
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 480, height: 300 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:'5829',field:'rebuilt',_v:3,askedName:true,quality:'low',net:true}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
const R=await page.evaluate(()=>{closeMenu();startFromMenu('free');window.__noDraw=1;const P=player,run=s=>{for(let i=0;i<4000*s;i++)__sim.step();};
  // independent check of what the screen shows: the slapdown mesh's own vertices at the angle it is drawn at, against
  // every fuel in the hopper (deepest overlap = how far fuel visibly passes through the slapdown)
  const M=playerMesh,N=M.userData.comps.comp_1.node,V=[];{const z0=N.rotation.z;N.rotation.z=0;M.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(M.matrixWorld).invert(),v=new THREE.Vector3(),pv=new THREE.Vector3().setFromMatrixPosition(N.matrixWorld).applyMatrix4(inv);
    N.traverse(o=>{if(!o.isMesh)return;const A=o.geometry.attributes.position,q=A.normalized?(A.array instanceof Int16Array?32767:A.array instanceof Uint16Array?65535:A.array instanceof Int8Array?127:255):1;
      for(let i=0;i<A.count;i++){v.fromBufferAttribute(A,i).divideScalar(q).applyMatrix4(o.matrixWorld).applyMatrix4(inv);V.push(v.x-pv.x,-v.z,v.y-pv.y);}});
    N.rotation.z=z0;M.updateMatrixWorld(true);V.px=pv.x;V.pz=pv.y;}
  const phase=()=>{animateComps(M);const th=N.rotation.z,c=Math.cos(th),s=Math.sin(th);let worst=0;
    for(const o of RS.hb){let m=1e9;for(let i=0;i<V.length;i+=3){const x=V.px+V[i]*c-V[i+2]*s,z=V.pz+V[i]*s+V[i+2]*c,dx=o.hx-x,dy=o.hy-V[i+1],dz=o.hz-z,d=dx*dx+dy*dy+dz*dz;if(d<m)m=d;}worst=Math.max(worst,BALL_R-Math.sqrt(m));}return worst;};
  const trial=(fill)=>{P.x=2.0;P.y=4.03;P.th=0;P.vx=P.vy=P.w=0;resetMech();hopClear();
    window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1.0);    // intake down, hopper out
    for(let k=0;k<300&&RS.held<fill;k++){const o={x:0,y:0,z:-5,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'};balls.push(o);if(!hopAdd(o,(Math.random()-0.5)*0.5))balls.pop();run(0.03);}
    rebuildBallMesh();window.__ap=()=>({lx:0,ly:0,rx:0});run(0.6);
    const h0=RS.held,s0=GAME.shotsFired,log=[];let tEmpty=null,firstIn=null,maxNeedGap=0,maxPhase=0;window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};
    for(let i=0;i<40;i++){run(0.25);const t=0.25*(i+1);if(firstIn==null&&RS.deploy<0.97)firstIn=t;if(tEmpty==null&&RS.held===0)tEmpty=t;
      // the plate never sits deep in the fuel (it stalls instead of crushing)
      maxNeedGap=Math.max(maxNeedGap,RS.armJam);maxPhase=Math.max(maxPhase,phase());if(i%4===3)log.push([t,RS.held,+RS.deploy.toFixed(2)]);}
    // (anything left would be stuck on the folded intake); put the intake down and shoot again: it all goes
    const left1=RS.held;window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1.0);window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};run(5);
    window.__ap=null;return {left1,leftAfter:RS.held,loaded:h0,fired:GAME.shotsFired-s0,left:RS.held,tEmpty,firstIn,endDeploy:+RS.deploy.toFixed(2),maxNeedGap:+maxNeedGap.toFixed(2),maxPhaseCm:+(maxPhase*100).toFixed(1),log};};
  return {cap:RP.cap,full:trial(RP.cap),half:trial(24)};});
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
// fuel may touch the slapdown but not sink into it by more than 1.5 cm (1 cm voxels plus the solver's slack)
// the first agitation fires at least 90% (all of a half hopper) and ends fully in; the rest goes after the intake is put down again
const good=t=>t.fired>=0.9*t.loaded&&t.endDeploy<0.05&&t.maxNeedGap<0.06&&t.maxPhaseCm<=1.5&&t.leftAfter===0;
// it starts in 1.5 s after RT is pressed (not before); with a full hopper the fuel holds it out longer than with half a hopper
// with the intake rollers spinning while it agitates, nothing is left between the net and the folded slapdown: a full
// hopper empties in the first agitation too
const ok=good(R.full)&&good(R.half)&&R.full.left1===0&&R.half.left1===0&&R.half.firstIn>=1.5&&R.half.firstIn<=2.0&&R.full.firstIn>=1.5&&R.full.log[1][2]>=R.half.log[1][2]&&!errs.length;
console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
