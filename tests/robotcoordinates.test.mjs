import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const c=vm.createContext({console});vm.runInContext(fs.readFileSync(new URL('./vendor/three.min.js',import.meta.url),'utf8'),c);vm.runInContext(fs.readFileSync(new URL('../src/robot_coordinates.js',import.meta.url),'utf8'),c);
const result=vm.runInContext(`(()=>{const root=new THREE.Group(),arm=new THREE.Group(),part=new THREE.Mesh(new THREE.BoxGeometry(.2,.1,.3));root.add(arm);arm.add(part);arm.position.set(.3016,.29,0);part.position.set(.08,.05,.02);arm.rotation.z=.3;
 const initial=RobotCoordinates.localMatrix(root,part).toArray();let exact=true;for(const x of [0,7,-40,1000000])for(const th of [0,.4,2.9]){root.position.set(x,7,-9);root.rotation.set(.1,th,-.2);root.updateMatrixWorld(true);exact=exact&&RobotCoordinates.localMatrix(root,part).toArray().every((v,i)=>Object.is(v,initial[i]));}return exact;})()`,c);
assert.equal(result,true,'collision/shadow asset geometry must be identical under every world transform');
console.log('PASS robot-local geometry: exact under translation, rotation, large coordinates and repeated rendering ERRORS []');
