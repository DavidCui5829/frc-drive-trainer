/* Remove the remaining net mounting tubes from the presentation clone only. */
function repairMenuNetHolders(field){
  const stats={netHolderTrianglesRemoved:0,netHolderMeshesRepaired:0};
  const read=(attribute,index,target)=>{
    const divisors={Int8Array:127,Uint8Array:255,Int16Array:32767,Uint16Array:65535};
    const divisor=attribute.normalized?divisors[attribute.array.constructor.name]||1:1;
    return target.set(attribute.getX(index)/divisor,attribute.getY(index)/divisor,attribute.getZ(index)/divisor);
  };
  field.updateMatrixWorld(true);
  const points=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  field.traverse(mesh=>{
    // These two source CAD materials carry the sloping net rods and their hollow mounts.
    // In particular, do not alter the red/blue goal rim or the broad silver top plates.
    if(!mesh.isMesh||!['c_70_70_70','c_90_90_90'].includes(mesh.name))return;
    const source=mesh.geometry,position=source.attributes.position,index=source.index;
    if(!position||!index)return;
    const kept=[],groups=[],oldGroups=source.groups.length?source.groups:[{start:0,count:index.count,materialIndex:0}];
    let groupIndex=0,removed=0;
    for(let offset=0;offset<index.count;offset+=3){
      for(let corner=0;corner<3;corner++)read(position,index.getX(offset+corner),points[corner]).applyMatrix4(mesh.matrixWorld);
      const inHolder=points.every(p=>Math.abs(p.x)>3.30&&Math.abs(p.x)<3.72&&Math.abs(p.z)>.66&&Math.abs(p.z)<.80&&p.y>1.275&&p.y<1.70);
      const crossedOldCut=points.some(p=>p.y>1.53)&&points.every(p=>Math.abs(Math.abs(p.x)-3.645)<1.3&&Math.abs(p.z)<1.25&&p.y>1.275);
      if(inHolder||crossedOldCut){removed++;continue;}
      while(groupIndex+1<oldGroups.length&&offset>=oldGroups[groupIndex].start+oldGroups[groupIndex].count)groupIndex++;
      const materialIndex=oldGroups[groupIndex].materialIndex,start=kept.length;
      kept.push(index.getX(offset),index.getX(offset+1),index.getX(offset+2));
      const previous=groups[groups.length-1];
      if(previous&&previous.materialIndex===materialIndex)previous.count+=3;else groups.push({start,count:3,materialIndex});
    }
    if(!removed)return;
    // Attributes remain shared and read-only. Replacing indices never edits the original CAD.
    const geometry=new THREE.BufferGeometry();
    for(const [name,attribute] of Object.entries(source.attributes))geometry.setAttribute(name,attribute);
    geometry.setIndex(new THREE.BufferAttribute(position.count>65535?Uint32Array.from(kept):Uint16Array.from(kept),1));
    for(const group of groups)geometry.addGroup(group.start,group.count,group.materialIndex);
    geometry.boundingBox=source.boundingBox?.clone()||null;geometry.boundingSphere=source.boundingSphere?.clone()||null;
    mesh.geometry=geometry;stats.netHolderTrianglesRemoved+=removed;stats.netHolderMeshesRepaired++;
  });
  return stats;
}
