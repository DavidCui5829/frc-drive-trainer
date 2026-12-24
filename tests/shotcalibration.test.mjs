// Exercise the real trajectory tables/tuner against an independent fine-step flight integration.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),profile={shot:{k:.06,lift:.7,x:-.30,z:.52,hubMin:1.4,hubMax:9,hoodMin:22.53,hoodMax:45.33}};
const ctx={GRAV:9.81,FL:{openZ:1.829,hubHalf:.597},BALL_R:.075,RP:{...profile,kind:'dumper',_draft:true},clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};vm.createContext(ctx);
vm.runInContext(source.slice(source.indexOf('const SHOTTAB={}'),source.indexOf('/* intake / outpost / shooting control'))+source.slice(source.indexOf('function importedShooter('),source.indexOf('function stepShooter(dt)'))+'\nthis.table=shotTable;this.solve=solveShot;this.tune=tuneImportedShooter;this.calibrate=calibrateImportedShooter;this.hood=importedHood;this.clear=shotEntryClear;',ctx);
function crossing(v,el,dz,SH){let x=0,z=0,vx=v*Math.cos(el),vz=v*Math.sin(el);const dt=.00025;for(let i=0;i<30000;i++){const speed=Math.hypot(vx,vz),k=SH.k*speed,l=SH.lift*k,px=x,pz=z;const ax=-k*vx-l*vz,az=-9.81-k*vz+l*vx;vx+=ax*dt;vz+=az*dt;x+=vx*dt;z+=vz*dt;if(vz<0&&pz>=dz&&z<dz)return px+(x-px)*(pz-dz)/(pz-z);}return null;}
const cases=[];
for(const min of [1.2,1.4,2]){
 ctx.RP.shot={...profile.shot,hubMin:min,hubMax:4.8};const SH=ctx.RP.shot,dz=1.829+.1-SH.z;Object.assign(SH,ctx.calibrate({...SH},min-Math.abs(SH.x),dz,SH.hoodMax-SH.hoodMin,SH.lift,4.8-Math.abs(SH.x)));
 assert.ok(Math.abs(SH.hoodMax-SH.hoodMin-(profile.shot.hoodMax-profile.shot.hoodMin))<1e-9,'calibration retains hood travel');
 for(const centre of [min,(min+4.8)/2,4.8]){const d=centre-Math.abs(SH.x),el=(90-ctx.hood(SH,d,dz))*Math.PI/180,sol=ctx.solve(d,dz,el);assert.ok(sol,'both requested endpoints need a descending solution');const actual=crossing(sol.v,el,dz,SH);assert.ok(actual!==null&&Math.abs(actual-d)<.06,JSON.stringify({centre,d,actual,sol}));cases.push({min,centre,rangeError:actual-d});}
}
/* the kitbot's shooter at its nearest shot: the hood it fires with clears the hub, at every distance and not only at the calibrated one (it fired 3 degrees flatter than the angle checked, 2026-12-24) */
{const K={k:.06,lift:0,z:.3137,x:-.4858},near=1.3392-.4858,dz=1.829+.1-K.z;Object.assign(K,ctx.calibrate(K,near,dz,12,0,3.5392-.4858));assert.ok(K.nearHood,'its own formula is too flat here');
 for(let d=near;d<near+.7;d+=.01){const el=(90-ctx.hood(K,d,dz))*Math.PI/180;assert.ok(ctx.clear(d,dz,el,ctx.solve(d,dz,el,K),K),'the hood fired clears the hub at '+d.toFixed(2));}}
assert.throws(()=>ctx.calibrate({...profile.shot},.2,1.409,22.8,.7,4.5),/muzzle inside the hub/,'impossible near ranges fail explicitly');
const T=ctx.table(80*Math.PI/180,1.4,ctx.RP.shot);assert.ok(T.length>2&&T.every((r,i)=>!i||r[1]>T[i-1][1]),'high-backspin trajectory folds must not break range search');
ctx.RP={kind:'dumper',shot:{...profile.shot}};const original=JSON.stringify(ctx.RP.shot);ctx.tune();assert.equal(JSON.stringify(ctx.RP.shot),original,'built-in calibration remains untouched');
ctx.RP={kind:'none',_draft:true};assert.equal(ctx.tune(),true,'custom drive bases do not require shooter calibration');
console.log(JSON.stringify(cases));console.log('PASS imported hood calibration, closest/farthest descending trajectories, preserved travel and steep backspin lookup');
