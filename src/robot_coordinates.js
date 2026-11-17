/* Asset geometry in the robot's LOCAL frame. Avoid inverse(world) * world: large field translations and rendered
   rotations introduce cancellation error, making a collision voxel depend on where/how often the robot was drawn. */
(function(root){'use strict';
function localMatrix(base,node,out=new root.THREE.Matrix4()){
  const chain=[];for(let n=node;n&&n!==base;n=n.parent)chain.push(n);
  if(node!==base&&chain.at(-1)?.parent!==base)throw Error('Geometry node is outside its robot');
  out.identity();for(let i=chain.length-1;i>=0;i--){const n=chain[i];if(n.matrixAutoUpdate)n.updateMatrix();out.multiply(n.matrix);}return out;
}
root.RobotCoordinates=Object.freeze({localMatrix});
})(typeof globalThis==='object'?globalThis:this);
