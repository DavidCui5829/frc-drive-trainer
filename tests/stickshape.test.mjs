// The teleop stick pipeline (teleopShape): round rescaled deadzone, direction kept, response curve, gate, slow mode.
//   node tests/stickshape.test.mjs
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const a=src.indexOf('function teleopShape('),b=src.indexOf('\nfunction seed(',a);assert.ok(a>0&&b>a,'teleopShape found');
const ctx=vm.createContext({S:{},Math,clamp:(v,l,h)=>Math.min(h,Math.max(l,v))});vm.runInContext(src.slice(a,b),ctx);
const shape=(cfg,...v)=>{ctx.S=cfg;return ctx.teleopShape(...v);},near=(x,y,e=1e-9)=>assert.ok(Math.abs(x-y)<=e,x+' vs '+y);
const sq={deadband:10,stickCurve:'squared'},lin={deadband:10,stickCurve:'linear'},cub={deadband:10,stickCurve:'cubic'};
// inside the round deadzone: nothing, whatever the direction
for(const [x,y] of [[0.09,0],[0,0.099],[0.07,0.07]]){const o=shape(sq,x,y,0);assert.equal(o.lx,0);assert.equal(o.ly,0);}
// just past the edge: starts from 0 (no jump)
{const o=shape(lin,0,0.1001,0);assert.ok(Math.hypot(o.lx,o.ly)<1e-3);}
// direction kept exactly near the axes (the per-axis deadzone snapped these to straight)
for(const deg of [2,4,8,15,30,45])for(const m of [0.3,0.5,1]){const r=deg*Math.PI/180,o=shape(sq,m*Math.sin(r),m*Math.cos(r),0);near(Math.atan2(o.lx,o.ly),r,1e-9);}
// curves on the distance: half stick → (0.4/0.9)^p
const u=(0.5-0.1)/0.9;near(Math.hypot(...Object.values(shape(lin,0,0.5,0)).slice(0,2)),u);near(Math.hypot(...Object.values(shape(sq,0,0.5,0)).slice(0,2)),u*u);near(Math.hypot(...Object.values(shape(cub,0,0.5,0)).slice(0,2)),u*u*u);
// full stick is full speed in every curve and direction; a stick past the gate (keyboard diagonal) counts as full
for(const c of [lin,sq,cub]){near(Math.hypot(shape(c,1,0,0).lx,0),1);const d=shape(c,1,1,0);near(Math.hypot(d.lx,d.ly),1);near(d.lx,d.ly);}
// rotation: same deadzone and curve, sign kept
near(shape(sq,0,0,-0.5).rx,-(u*u));near(shape(lin,0,0,1).rx,1);assert.equal(shape(sq,0,0,0.08).rx,0);
// slow mode halves the output, not the stick
near(Math.hypot(...Object.values(shape(sq,0,1,0,0.5)).slice(0,2)),0.5);near(shape(sq,0,0,1,0.5).rx,0.5);
// default (no setting saved yet) is linear with a 10% deadzone, as the team's YAGSL code (2026-12-02; it was squared)
near(Math.hypot(...Object.values(shape({},0,0.5,0)).slice(0,2)),u);near(shape({},0,0,0.5).rx,u);
console.log('PASS teleop stick shaping: round rescaled deadzone, direction kept, linear/squared/cubic, gate, slow mode');
