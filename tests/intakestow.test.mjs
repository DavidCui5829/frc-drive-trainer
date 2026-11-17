// Stow/release ownership transitions must preserve pose instead of choosing a remote free slot or mouth.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const part=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const H={x0:-.35,x1:.6,y0:-.3,y1:.3,floor:.15,top:.6},RS={eject:false,hb:[]},player={x:8,y:4,th:.4,tz:.1,pitch:.12,roll:-.08,vx:.2,vy:-.1,w:.3};
let clear=true;
const c=vm.createContext({RP:{hop:H,cap:2},RS,player,BALL_R:.075,simTime:2,Math,
 hopFront:()=>H.x1,storageRear:()=>H.x0,hopFloor:()=>H.floor,intakeStorageClear:()=>clear,
 intakeWithinHopper:o=>o.hx>=H.x0+.075&&o.hx<=H.x1-.075&&Math.abs(o.hy)<=.225&&o.hz>=.225&&o.hz<=.525,
 heldSync:()=>{RS.held=RS.hb.length;}});
vm.runInContext(part('function fuelBodyVector(','// Loose fuel uses')+part('function intakeOverHopper(','function intakeLooseContact('),c);
const pose=o=>[o.hx,o.hy,o.hz],ball=()=>({st:'intake',own:RS,hx:.15,hy:.1,hz:.3,hvx:.2,hvy:-.1,hvz:.3});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);
const o=ball(),p=pose(o);assert.equal(c.intakeStow(o),true);assert.deepEqual(pose(o),p,'successful stow cannot reposition fuel');assert.equal(RS.hb[0],o);assert.equal(o.own,RS);assert.ok(o.justIntaked);
for(const reason of ['full','blocked','outside']){RS.hb=reason==='full'?[{},{}]:[];clear=reason!=='blocked';const b=ball();if(reason==='outside')b.hx=H.x1+.02;const before=pose(b);assert.equal(c.intakeStow(b),false,reason);assert.deepEqual(pose(b),before,'failed stow cannot move fuel to the mouth');}
RS.hb=[];clear=true;const loose=ball(),world={};c.fuelBodyVector(player,loose.hx,loose.hy,loose.hz,world);c.intakeRelease(loose);
near(loose.x,player.x+world.x);near(loose.y,player.y+world.y);near(loose.z,player.tz+world.z);assert.equal(loose.from,null,'ordinary fuel over storage must still collide with its own hopper');
for(const mode of ['outtake','rejected','front']){const b=ball();RS.eject=mode==='outtake';b.reject=mode==='rejected';if(mode==='front')b.hx=1;const original=pose(b);c.intakeRelease(b);assert.equal(b.from,player,'a real exit retains its existing launch immunity');assert.deepEqual(pose(b),original);}
console.log('PASS in-place stow, full/blocked rejection continuity, tilted release and own-hopper collision eligibility ERRORS []');
