import assert from 'node:assert/strict';
import '../src/robot_cad.js';
import '../src/robot_interior.js';
const RC=globalThis.RobotCAD;
const quad=(a,b,c,d)=>({V:Float32Array.from([...a,...b,...c,...d]),ix:Uint32Array.from([0,1,2,0,2,3])});
const floor=quad([-.4,.15,-.4],[.4,.15,-.4],[.4,.15,.4],[-.4,.15,.4]);
const tower=(z)=>quad([-.34,.2,z-.10],[-.02,.2,z-.10],[-.02,.55,z+.10],[-.34,.55,z+.10]);
const towers=[tower(-.24),tower(.24)],M={frameHX:.4,frameHY:.4,heightCAD:.56};
const full=RC.hopperRegion([floor,...towers],M),cargo=RC.hopperRegion([floor,...towers],M,{shooters:towers.map(p=>[p])});
assert.ok(full.x0<-.3);
assert.ok(cargo.storageDetected&&cargo.x0>=-.025,'two shooter towers must not be treated as hopper storage');
assert.ok(cargo.x1>.35&&cargo.y1-cargo.y0>.7,'retain the open receiving compartment');
const shared={V:Float32Array.from([0,0,0,.2,.2,.2,.1,.1,0,100,100,100]),ix:Uint32Array.from([0,1,2])};
assert.deepEqual(RC.meshBounds([shared]),[0,0,0,Math.fround(.2),Math.fround(.2),Math.fround(.2)],'unused CAD vertices cannot expand a subsystem');

function roller(x,y,r,width=.32){const V=[],ix=[],n=24;for(const z of [-width/2,width/2])for(let i=0;i<n;i++){const a=i/n*Math.PI*2;V.push(x+r*Math.cos(a),y+r*Math.sin(a),z);}
  for(let i=0;i<n;i++){const j=(i+1)%n;ix.push(i,j,n+j,i,n+j,n+i);}return {V:Float32Array.from(V),ix:Uint32Array.from(ix)};}
const a=roller(-.12,.38,.035),b=roller(-.12,.55,.035),hood=[quad([-.3,.3,-.2],[-.02,.3,-.2],[-.02,.6,.2],[-.3,.6,.2])];
const start=performance.now(),exit=RC.shooterExit([a,b,...hood],hood,-1);
assert.equal(exit.method,'roller gap');assert.ok(Math.abs(exit.z-.465)<.002);
for(const r of exit.rollers)assert.ok(Math.hypot(exit.x-r.x,exit.z-r.y)>=r.r+.074,'the released fuel centre clears both rollers');
assert.equal(RC.shooterExit([floor,...hood],hood).method,'hood opening estimate','flat plates cannot invent a roller pair');
const forward=RC.shooterExit([a,b,...hood],hood,1);assert.ok(forward.x>-.12&&exit.x<-.12);
const samples=RobotInterior.surfaceSamples([roller(0,.58,.025,.65)]);
assert.ok(samples.some(p=>Math.abs(p[2])<.013&&p[1]>.59),'the middle of a long hood roller needs trench contact samples');
assert.ok(performance.now()-start<1000,'geometry detection remains bounded on small assemblies');
// A large hood's combined yaw/pitch is mostly vertical. It must not steal ownership of the actual yaw-only turret.
const qmul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const body=quad([-.2,.32,-.18],[.15,.32,-.18],[.15,.38,.18],[-.2,.38,.18]),largeHood=quad([-.19,.36,-.17],[.14,.36,-.17],[.14,.57,.17],[-.19,.57,.17]);
const yaw=[Math.cos(.8/2),0,Math.sin(.8/2),0],pitch=[Math.cos(.25/2),0,0,Math.sin(.25/2)];
const pose=[{q:yaw,t:[0,0,0]},{q:qmul(yaw,pitch),t:[0,0,0]}];
for(const order of [[0,1],[1,0]]){const r=RC.diffMotions(order.map(i=>[body,largeHood][i]),order.map(i=>pose[i]),{minTris:1,minShare:0}),parent=r.groups.find(g=>g.parent<0),child=r.groups.find(g=>g.parent>=0);
  assert.equal(r.groups.length,2);assert.ok(Math.abs(parent.motion.axis[1])>.999,'yaw-only turret stays the parent regardless of CAD ordering');
  assert.ok(child&&Math.abs(child.motion.axis[2])>.999,'hood motion is measured after removing its turret yaw');}
console.log('PASS generic indexed CAD bounds, shooter-free cargo region, roller-gap exit and roller interior contacts');
