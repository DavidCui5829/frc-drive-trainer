/* Presentation-only field repair. Original CAD, collision maps and gameplay scene stay untouched. */
const MENU_TAG_REGIONS=[[8.26604,0.55245,-3.36867,0],[8.26604,0.55245,-2.93688,0],[-8.26569,0.55245,0.28892,0],[-8.26569,0.55245,-0.14288,0],[-8.26604,0.55245,3.36867,0],[-8.26604,0.55245,2.93688,0],[3.6449,1.12395,0.60015,1],[4.0005,1.12395,-0.60015,1],[4.2454,1.12395,-0.0,0],[3.04459,1.12395,-0.3556,0],[4.2454,1.12395,0.3556,0],[3.04459,1.12395,-0.0,0],[3.6449,1.12395,-0.60015,1],[4.0005,1.12395,0.60015,1],[-3.04459,1.12395,0.3556,0],[-4.2454,1.12395,-0.3556,0],[-4.0005,1.12395,0.60015,1],[-3.6449,1.12395,-0.60015,1],[-4.2454,1.12395,0.0,0],[-3.04459,1.12395,0.0,0],[-3.6449,1.12395,0.60015,1],[-4.0005,1.12395,-0.60015,1],[3.67911,0.889,3.39014,0],[3.61069,0.889,3.39014,0],[3.61069,0.889,-3.39014,0],[3.67911,0.889,-3.39014,0],[8.26569,0.55245,-0.28892,0],[8.26569,0.55245,0.14288,0],[-3.61069,0.889,-3.39014,0],[-3.67911,0.889,-3.39014,0],[-3.67911,0.889,3.39014,0],[-3.61069,0.889,3.39014,0]];
function makeMenuField(source){
  const field=source.clone(true),stats={sourceTriangles:0,resultTriangles:0,aprilTagTrianglesRemoved:0,netTrianglesRemoved:0,hubProtrusionTrianglesRemoved:0,trenchTrianglesReplaced:0,trenchPanelsAdded:0,floorTrianglesRemoved:0,tapeTrianglesRemoved:0};
  field.updateMatrixWorld(true);
  const inverseRoot=new THREE.Matrix4().copy(field.matrixWorld).invert();
  const read=(attribute,index,target)=>{
    const a=attribute.array;
    let q=1;if(attribute.normalized)q=({Int16Array:32767,Uint16Array:65535,Int8Array:127,Uint8Array:255})[a.constructor.name]||1;
    return target.set(attribute.getX(index)/q,attribute.getY(index)/q,attribute.getZ(index)/q);
  };
  const A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3();
  const materials={},materialCache=new Map();
  const cloneMaterial=original=>{
    if(!materialCache.has(original)){
      const material=original.clone();
      // Menu rendering does not need the gameplay chase-camera cutout shader.
      material.onBeforeCompile=()=>{};material.customProgramCacheKey=()=> 'menu-field';
      materialCache.set(original,material);
    }
    return materialCache.get(original);
  };
  const inTag=(points)=>MENU_TAG_REGIONS.some(([x,y,z,thin])=>points.every(p=>Math.abs(p.x-x)<(thin===0?.045:.146)&&Math.abs(p.y-y)<.146&&Math.abs(p.z-z)<(thin===1?.045:.146)));
  const panelPlanes=[-4.09,-2.7535,2.7535,4.09];
  /* The menu's field has no floor outside the carpet: the tape around the driver stations hung in the dark as loose lines. Every strip ends at the carpet's edge. */
  const onCarpet=mesh=>{
    const source=mesh.geometry,position=source.attributes.position,index=source.index,edge=position&&new Float32Array(position.count*3),kept=[],back=new THREE.Matrix4().copy(mesh.matrixWorld).invert();
    if(!position||!index)return;
    for(let i=0;i<position.count;i++){read(position,i,A).applyMatrix4(mesh.matrixWorld);A.set(clamp(A.x,-L/2,L/2),A.y,clamp(A.z,-W/2,W/2)).applyMatrix4(back).toArray(edge,i*3);}
    for(let i=0;i<index.count;i+=3){
      const t=[index.getX(i),index.getX(i+1),index.getX(i+2)];A.fromArray(edge,t[0]*3);B.fromArray(edge,t[1]*3).sub(A);C.fromArray(edge,t[2]*3).sub(A);
      if(B.cross(C).length()*mesh.matrixWorld.getMaxScaleOnAxis()**2>1e-7)kept.push(...t);else{stats.tapeTrianglesRemoved++;stats.sourceTriangles++;}
    }
    const cut=new THREE.BufferGeometry();for(const [key,attribute] of Object.entries(source.attributes))cut.setAttribute(key,key==='position'?new THREE.BufferAttribute(edge,3):attribute);
    cut.setIndex(new THREE.BufferAttribute(position.count>65535?Uint32Array.from(kept):Uint16Array.from(kept),1));mesh.geometry=cut;
  };
  field.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(/^tape_/.test(mesh.name||''))onCarpet(mesh);
    const geometry=mesh.geometry,position=geometry.attributes.position,index=geometry.index;
    if(!position||!index)return;
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(cloneMaterial):cloneMaterial(mesh.material);
    const name=mesh.name||'',isBlue=name==='c_0_0_100',isRed=name==='c_100_0_0',colored=isBlue||isRed;
    if(colored&&!materials[isBlue?'blue':'red'])materials[isBlue?'blue':'red']=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
    const kept=[],runs=[];let groupIndex=0;
    const oldGroups=geometry.groups.length?geometry.groups:[{start:0,count:index.count,materialIndex:0}];
    for(let i=0;i<index.count;i+=3){
      stats.sourceTriangles++;
      read(position,index.getX(i),A).applyMatrix4(mesh.matrixWorld);read(position,index.getX(i+1),B).applyMatrix4(mesh.matrixWorld);read(position,index.getX(i+2),C).applyMatrix4(mesh.matrixWorld);
      const points=[A,B,C],cx=(A.x+B.x+C.x)/3,cy=(A.y+B.y+C.y)/3,cz=(A.z+B.z+C.z)/3;
      const hub=Math.abs(Math.abs(cx)-3.645)<1.3&&Math.abs(cz)<1.25;
      let removed=false;
      if(cy>.35&&cy<1.35&&inTag(points)){stats.aprilTagTrianglesRemoved++;removed=true;}
      // Net cloth is a separate black CAD material. Keep the real metal frame
      // and its mounting brackets instead of slicing every upper-hub material.
      else if(hub&&cy>1.58&&name==='c_0_0_0'){stats.netTrianglesRemoved++;removed=true;}
      else if(hub&&cy>1.36&&/^poly_(92|65)_/.test(name)){stats.hubProtrusionTrianglesRemoved++;removed=true;}
      else if(colored&&points.every(p=>Math.abs(p.x)>3.025&&Math.abs(p.x)<4.26&&p.y>=-.01&&p.y<.535)&&Math.max(A.y,B.y,C.y)>.02&&panelPlanes.some(z=>points.every(p=>Math.abs(p.z-z)<.022))){stats.trenchTrianglesReplaced++;removed=true;}
      else if((name==='c_40_40_40'||name==='c_19_19_19')&&points.every(p=>Math.abs(p.x)<8.28&&Math.abs(p.z)<4.04&&p.y<.011)&&Math.max(A.y,B.y,C.y)-Math.min(A.y,B.y,C.y)<.001){
        const twiceArea=Math.abs((B.x-A.x)*(C.z-A.z)-(B.z-A.z)*(C.x-A.x));
        if(twiceArea>.1){stats.floorTrianglesRemoved++;removed=true;}
      }
      if(removed)continue;
      while(groupIndex+1<oldGroups.length&&i>=oldGroups[groupIndex].start+oldGroups[groupIndex].count)groupIndex++;
      const materialIndex=oldGroups[groupIndex].materialIndex,start=kept.length;
      kept.push(index.getX(i),index.getX(i+1),index.getX(i+2));
      const run=runs[runs.length-1];if(run&&run.materialIndex===materialIndex)run.count+=3;else runs.push({start,count:3,materialIndex});
      stats.resultTriangles++;
    }
    if(kept.length!==index.count){
      // Reuse immutable vertex attributes; allocate only a new triangle index for this clone.
      const repaired=new THREE.BufferGeometry();
      for(const [key,attribute] of Object.entries(geometry.attributes))repaired.setAttribute(key,attribute);
      repaired.setIndex(new THREE.BufferAttribute(position.count>65535?Uint32Array.from(kept):Uint16Array.from(kept),1));
      for(const group of runs)repaired.addGroup(group.start,group.count,group.materialIndex);
      repaired.boundingBox=geometry.boundingBox?.clone()||null;repaired.boundingSphere=geometry.boundingSphere?.clone()||null;
      mesh.geometry=repaired;
    }
    mesh.castShadow=false;mesh.receiveShadow=false;
  });
  // Replace decimated, overlapping side-sheet triangles with eight closed thin plates.
  // These sit at the original CAD sheet locations; the trench opening remains empty.
  const profile=[[3.05,.003],[4.24,.003],[4.24,.20],[3.90,.335],[3.70,.51],[3.59,.51],[3.39,.335],[3.05,.20]];
  for(const side of [-1,1]){
    const material=(materials[side<0?'blue':'red']||new THREE.MeshStandardMaterial({color:side<0?0x2756d6:0xd6323c})).clone();
    material.flatShading=true;
    for(const z of panelPlanes){
      const shape=new THREE.Shape();profile.forEach(([x,y],i)=>i?shape.lineTo(side*x,y):shape.moveTo(side*x,y));shape.closePath();
      const geometry=new THREE.ExtrudeGeometry(shape,{depth:.008,bevelEnabled:false,steps:1,curveSegments:1});
      geometry.translate(0,0,z-.004);geometry.applyMatrix4(inverseRoot);
      const plate=new THREE.Mesh(geometry,material);plate.name='menu-trench-sideplate';field.add(plate);
      stats.trenchPanelsAdded++;stats.resultTriangles+=geometry.index?geometry.index.count/3:geometry.attributes.position.count/3;
    }
  }
  field.name='Menu field (clean presentation clone)';field.userData.menuFieldStats=stats;
  stats.tagTrianglesRemoved=stats.aprilTagTrianglesRemoved;
  stats.trenchPlates=stats.trenchPanelsAdded;
  stats.protrusionTrianglesRemoved=stats.hubProtrusionTrianglesRemoved;
  stats.materials=materialCache.size;
  return {field,stats};
}
