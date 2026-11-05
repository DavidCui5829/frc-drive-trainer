/* Static, elevated whole-field menu view. Framing never depends on robot models. */
function frameStableShowcaseCamera({camera,width,height}){
  if(!camera||!width||!height)return null;
  const center=new THREE.Vector3(0,.65,0),direction=new THREE.Vector3(-12,10,-16).normalize();
  camera.aspect=width/height;camera.fov=50;camera.near=.1;camera.far=150;
  camera.position.copy(center).add(direction);camera.lookAt(center);camera.updateMatrixWorld(true);
  const rotation=new THREE.Matrix4().extractRotation(camera.matrixWorldInverse);
  const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),corner=new THREE.Vector3();
  let distance=0;
  // Include the complete perimeter and hub tops, with room around every edge.
  for(const x of [-L/2-.35,L/2+.35])for(const y of [0,3.2])for(const z of [-W/2-.35,W/2+.35]){
    corner.set(x,y,z).sub(center).applyMatrix4(rotation);
    distance=Math.max(distance,Math.abs(corner.x)/(tan*camera.aspect)+corner.z,Math.abs(corner.y)/tan+corner.z);
  }
  camera.position.copy(center).addScaledVector(direction,distance*1.08);
  camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  return {width:1,height:1,distance:distance*1.08};
}
