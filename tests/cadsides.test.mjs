import assert from 'node:assert/strict';import '../src/robot_interior.js';
const plate=(y)=>({V:new Float32Array([-.4,.15,-y,.7,.15,-y,-.4,.6,-y,.7,.6,-y]),ix:new Uint32Array([0,1,2,1,3,2])});
const F=RobotInterior.build([plate(-.3),plate(.3)]),M=RobotInterior.sideFaces(F,-.35,.35);
assert.equal(RobotInterior.sideFaces(F,-.35,.35),M,'static geometry reuses the map while its parent mechanism moves');
const j=Math.floor((.2-M.x0)/M.st)*M.nz+Math.floor((.3-M.z0)/M.st);assert.ok(Math.abs(M.lo[j]+.3)<.012&&Math.abs(M.hi[j]-.3)<.012,'both real side plates are detected');
const floor=RobotInterior.build([{V:new Float32Array([-.4,.3,-.4,.7,.3,-.4,-.4,.3,.4,.7,.3,.4]),ix:new Uint32Array([0,1,2,1,3,2])}]);const N=RobotInterior.sideFaces(floor,-.35,.35);
assert.ok([...N.lo].every(x=>x===-9)&&[...N.hi].every(x=>x===9),'a horizontal floor cannot become an inward side wall');
assert.equal(F._sideFaces,undefined,'runtime maps cannot leak into packed CAD metadata');const packed=await RobotInterior.pack(F);assert.equal(packed._sideFaces,undefined);
console.log('PASS CAD side plates, floor rejection, geometry cache reuse and serializable metadata ERRORS []');
