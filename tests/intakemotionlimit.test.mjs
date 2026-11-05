import assert from 'node:assert/strict';import '../src/robot_intake.js';
const limit=RobotIntake.limitMotion;
assert.equal(limit(.5,()=>0),1);
const stop=limit(.4,u=>Math.max(0,u*.4-.15));assert.ok(stop>=.375&&stop<.378,'actuator stops at the contacted surface');
const thin=limit(.6,u=>{const x=u*.6;return x>.21&&x<.25?.01:0;});assert.ok(thin>.34&&thin<.36,'a clear endpoint cannot tunnel through a thin obstacle');
assert.equal(limit(-.4,u=>.02*(1-u)),1,'a mechanism can move out of existing overlap');
assert.ok(limit(.4,u=>.02+.03*u)<.034,'existing overlap cannot justify deeper motion');
for(const distance of [.01,.08,.3]){const out=limit(distance,u=>Math.max(0,u*distance-.007));assert.ok(out*distance<=.00805);}
console.log('PASS swept intake/extension stops, thin obstacles, overlap recovery and bounded contact error ERRORS []');
