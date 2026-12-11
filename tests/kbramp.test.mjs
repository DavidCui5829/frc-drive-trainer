// Keyboard ramps (2026-12-11): driving keys are full on press and zero on release, as a keyboard joystick on the Driver
// Station; a turn key lets go at once and eases in over 0.15 s, so a quick tap turns a little instead of a full-rate spin
// that takes the swerve modules' speed. Reversing goes through zero at once. (Before: driving keys eased 0.2 s each way,
// turn keys 0.4 s in and 0.44 s out, FRS; with the linear stick curve the robot rolled and turned on after a key came up.)
//                                                                                         node tests/kbramp.test.mjs
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const KB_RAMP='),src.indexOf('\n',src.indexOf('function kbRamp(')));
const g=vm.createContext({clamp:(x,a,b)=>Math.max(a,Math.min(b,x))});vm.runInContext(code+';this.kbRamp=kbRamp;',g);
const z=()=>({lx:0,ly:0,rx:0});
const run=(tgt,secs,kb=z(),dt=1/50)=>{for(let t=0;t<secs-1e-9;t+=dt)g.kbRamp(kb,tgt,dt);return kb;};
// driving keys: at once, both ways, at the 50 Hz input poll and at a 240 Hz frame
for(const dt of [1/50,1/240]){
  const on=run({lx:1,ly:-1,rx:0},dt,z(),dt);assert.equal(on.lx,1,'drive key full on the first poll');assert.equal(on.ly,-1);
  const off=run(z(),dt,{lx:1,ly:-1,rx:0},dt);assert.equal(off.lx,0,'drive key zero on the first poll after release');assert.equal(off.ly,0);
  const rev=run({lx:-1,ly:0,rx:0},dt,{lx:1,ly:0,rx:0},dt);assert.equal(rev.lx,-1,'drive key reversed at once');}
// turn keys: ease in over 0.15 s
const tap=run({lx:0,ly:0,rx:1},.06,z(),1/240);assert.ok(Math.abs(tap.rx-.4)<.03,'a 60 ms tap turns at 40 %, got '+tap.rx);
assert.ok(Math.abs(run({lx:0,ly:0,rx:1},.075,z(),1/240).rx-.5)<.03,'half turn after 0.075 s');assert.equal(run({lx:0,ly:0,rx:1},.16).rx,1,'full turn after 0.15 s');
// and let go at once, either way
assert.equal(run(z(),1/50,{lx:0,ly:0,rx:1}).rx,0,'turn key zero on the first poll after release');assert.equal(run(z(),1/50,{lx:0,ly:0,rx:-1}).rx,0,'the other way too');
assert.equal(run({lx:0,ly:0,rx:.5},1/50,{lx:0,ly:0,rx:1}).rx,.5,'a smaller turn is reached at once');
const rev=run({lx:0,ly:0,rx:-1},1/50,{lx:0,ly:0,rx:1});assert.ok(rev.rx<0&&rev.rx>-.2,'reversing: through zero at once, then eases in ('+rev.rx+')');
// driving and turning together keep their own ramps
const both=run({lx:1,ly:0,rx:1},1/50);assert.equal(both.lx,1);assert.ok(both.rx>0&&both.rx<.2);
console.log('PASS keyboard ramps: driving keys at once both ways; turn keys ease in 0.15 s (tap turns 40 %), let go at once ERRORS []');
