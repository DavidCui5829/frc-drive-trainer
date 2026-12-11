// Keyboard ramps: driving keys reach full in 0.2 s; turn keys in 0.4 s, so a quick tap on a turn key turns a little instead of
// a full-rate spin that takes the swerve modules' speed. A turn key lets go at once (0.08 s; it was 0.44 s, FRS, until
// 2026-12-11: with the linear stick curve the robot kept turning after the key came up). Reversing passes zero at once.   node tests/kbramp.test.mjs
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const KB_RAMP='),src.indexOf('\n',src.indexOf('function kbRamp(')));
const g=vm.createContext({clamp:(x,a,b)=>Math.max(a,Math.min(b,x))});vm.runInContext(code+';this.kbRamp=kbRamp;',g);
const run=(tgt,secs,kb={lx:0,ly:0,rx:0})=>{for(let t=0;t<secs-1e-9;t+=1/240)g.kbRamp(kb,tgt,1/240);return kb;};
const tap=run({lx:0,ly:0,rx:1},.06);assert.ok(Math.abs(tap.rx-.15)<.01,'a 60 ms tap turns at 15 %, got '+tap.rx);
assert.ok(Math.abs(run({lx:0,ly:0,rx:1},.2).rx-.5)<.01,'half turn after 0.2 s');assert.equal(run({lx:0,ly:0,rx:1},.41).rx,1,'full turn after 0.4 s');
const drive=run({lx:1,ly:-1,rx:0},.2);assert.equal(drive.lx,1);assert.equal(drive.ly,-1);
const rel=run({lx:0,ly:0,rx:0},.04,{lx:0,ly:0,rx:1});assert.ok(rel.rx>.4&&rel.rx<.6,'letting go is quick: half way in 0.04 s, got '+rel.rx);assert.equal(run({lx:0,ly:0,rx:0},.085,{lx:0,ly:0,rx:1}).rx,0,'let go in 0.08 s');
assert.equal(run({lx:0,ly:0,rx:0},.085,{lx:0,ly:0,rx:-1}).rx,0,'the other way too');
const rev=run({lx:0,ly:0,rx:-1},.1,{lx:0,ly:0,rx:1});assert.ok(rev.rx<-.02&&rev.rx>-.1,'reversing: through zero at once, then eases in ('+rev.rx+')');
assert.equal(run({lx:0,ly:0,rx:.5},.1,{lx:0,ly:0,rx:1}).rx,.5,'a smaller turn is reached at once');
console.log('PASS keyboard ramps: turn keys 0.4 s (tap turns 15 %), let go 0.08 s; driving keys 0.2 s ERRORS []');
