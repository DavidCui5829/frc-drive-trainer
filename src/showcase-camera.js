/* Fixed field camera. Robot dimensions affect diagnostics, never framing. */
const stableShowcaseCameraFrames=new WeakMap();
function frameStableShowcaseCamera({camera,width,height,compact,position,box,heading=.45}){
  if(!camera||!width||!height)return null;
  const key=[width,height,compact,position.x,position.y,position.z].join('|');
  let frame=stableShowcaseCameraFrames.get(camera);
  if(frame?.key!==key){
    // Metre dimensions of the approved 5829 closeup. A fixed reference keeps the
    // field stationary when switching to a taller or wider imported robot.
    const reference=new THREE.Box3(new THREE.Vector3(-.823/2,0,-.95/2),new THREE.Vector3(.823/2,.570,.95/2));
    const center=position.clone().add(new THREE.Vector3(0,.570/2,0));
    const offset=new THREE.Vector3(8,6.5,8);
    camera.position.copy(center).add(offset);camera.lookAt(center);camera.updateMatrixWorld(true);
    const corner=new THREE.Vector3(),rotation=new THREE.Matrix4();
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    // Retain the approved closeup's original envelope, calculated only on resize.
    for(let i=0;i<16;i++){
      rotation.makeRotationY(i*Math.PI/8);
      for(const x of [reference.min.x,reference.max.x])for(const y of [reference.min.y,reference.max.y])for(const z of [reference.min.z,reference.max.z]){
        corner.set(x,y,z).applyMatrix4(rotation).add(position).applyMatrix4(camera.matrixWorldInverse);
        minX=Math.min(minX,corner.x);maxX=Math.max(maxX,corner.x);minY=Math.min(minY,corner.y);maxY=Math.max(maxY,corner.y);
      }
    }
    const aspect=width/height;
    const halfWidth=Math.max((maxX-minX)/(2*(compact?.6:.33)),(maxY-minY)*aspect/(2*(compact?.46:.48)),1);
    const halfHeight=halfWidth/aspect;
    camera.left=-halfWidth;camera.right=halfWidth;camera.top=halfHeight;camera.bottom=-halfHeight;
    const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
    const target=center.clone().addScaledVector(right,-(compact?0:.35)*halfWidth).addScaledVector(up,-(compact?.12:-.04)*halfHeight);
    camera.position.copy(target).add(offset);camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    frame={key,halfWidth,halfHeight};stableShowcaseCameraFrames.set(camera,frame);
  }
  if(!box||box.isEmpty())return null;
  // Measure the actual model at its held heading without changing camera or scale.
  const corner=new THREE.Vector3(),rotation=new THREE.Matrix4().makeRotationY(heading);
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    corner.set(x,y,z).applyMatrix4(rotation).add(position).applyMatrix4(camera.matrixWorldInverse);
    minX=Math.min(minX,corner.x);maxX=Math.max(maxX,corner.x);minY=Math.min(minY,corner.y);maxY=Math.max(maxY,corner.y);
  }
  return {width:(maxX-minX)/(frame.halfWidth*2),height:(maxY-minY)/(frame.halfHeight*2)};
}
