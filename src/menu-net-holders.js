/* Keep the original structural net frame and mounting brackets on both hubs.
   The separate black cloth/funnel is removed by makeMenuField; no replacement
   geometry is invented here, and the gameplay source is never edited. */
function repairMenuNetHolders(field){
  const stats={netHolderTrianglesRemoved:0,netHolderTrianglesRetained:0,netHolderUpperByAlliance:{blue:0,red:0}};
  const read=(attribute,index,target)=>{
    const divisors={Int8Array:127,Uint8Array:255,Int16Array:32767,Uint16Array:65535};
    const divisor=attribute.normalized?divisors[attribute.array.constructor.name]||1:1;
    return target.set(attribute.getX(index)/divisor,attribute.getY(index)/divisor,attribute.getZ(index)/divisor);
  };
  field.updateMatrixWorld(true);
  const points=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],center=new THREE.Vector3();
  field.traverse(mesh=>{
    if(!mesh.isMesh||!['c_60_60_60','c_70_70_70','c_90_90_90'].includes(mesh.name))return;
    const position=mesh.geometry.attributes.position,index=mesh.geometry.index;
    if(!position||!index)return;
    for(let offset=0;offset<index.count;offset+=3){
      for(let corner=0;corner<3;corner++)read(position,index.getX(offset+corner),points[corner]).applyMatrix4(mesh.matrixWorld);
      center.copy(points[0]).add(points[1]).add(points[2]).multiplyScalar(1/3);
      if(Math.abs(Math.abs(center.x)-3.645)>=1.3||Math.abs(center.z)>=1.25||center.y<=1.275)continue;
      const upper=center.y>1.58;
      const mountingBracket=points.every(point=>Math.abs(point.x)>3.30&&Math.abs(point.x)<3.72&&Math.abs(point.z)>.66&&Math.abs(point.z)<.80&&point.y>1.275&&point.y<1.70);
      const crossesOldCut=points.some(point=>point.y>1.53)&&points.every(point=>Math.abs(Math.abs(point.x)-3.645)<1.3&&Math.abs(point.z)<1.25&&point.y>1.275);
      if(upper||mountingBracket||crossesOldCut)stats.netHolderTrianglesRetained++;
      if(upper)stats.netHolderUpperByAlliance[center.x<0?'blue':'red']++;
    }
  });
  return stats;
}
