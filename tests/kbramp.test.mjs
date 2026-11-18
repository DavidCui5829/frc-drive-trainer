// Keyboard ramps: driving keys reach full in 0.2 s; turn keys in 0.4 s and let go in 0.44 s (FRS), so a quick tap on a turn
// key turns a little instead of a full-rate spin that takes the swerve modules' speed.   node tests/kbramp.test.mjs
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const KB_RAMP='),src.indexOf('\n',src.indexOf('function kbRamp(')));
const g=vm.createContext({clamp:(x,a,b)=>Math.max(a,Math.min(b,x))});vm.runInContext(code+';this.kbRamp=kbRamp;',g);
const run=(tgt,secs,kb={lx:0,ly:0,rx:0})=>{for(let t=0;t<secs-1e-9;t+=1/240)g.kbRamp(kb,tgt,1/240);return kb;};
const tap=run({lx:0,ly:0,rx:1},.06);assert.ok(Math.abs(tap.rx-.15)<.01,'a 60 ms tap turns at 15 %, got '+tap.rx);
assert.ok(Math.abs(run({lx:0,ly:0,rx:1},.2).rx-.5)<.01,'half turn after 0.2 s');assert.equal(run({lx:0,ly:0,rx:1},.41).rx,1,'full turn after 0.4 s');
const drive=run({lx:1,ly:-1,rx:0},.2);assert.equal(drive.lx,1);assert.equal(drive.ly,-1);
const rel=run({lx:0,ly:0,rx:0},.4,{lx:0,ly:0,rx:1});assert.ok(rel.rx>0&&rel.rx<.15,'letting go is a little slower than pressing');assert.equal(run({lx:0,ly:0,rx:0},.45,{lx:0,ly:0,rx:1}).rx,0);
console.log('PASS keyboard ramps: turn keys 0.4 s (tap turns 15 %), let go 0.44 s; driving keys 0.2 s ERRORS []');
