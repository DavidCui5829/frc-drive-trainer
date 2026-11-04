/* Plain, closed infill for the presentation field's former tag mounts. No tag markings. */
function fillMenuTagHolders(field){
  if(field.getObjectByName('Blank tag holder infills'))return {blankTagCaps:MENU_TAG_REGIONS.length};
  const material=new THREE.MeshStandardMaterial({color:0xc8cbce,roughness:.8,metalness:.1});
  const group=new THREE.Group();group.name='Blank tag holder infills';
  const inverse=new THREE.Matrix4().copy(field.matrixWorld).invert();
  for(const [x,y,z,thin] of MENU_TAG_REGIONS){
    const geometry=new THREE.BoxGeometry(thin===0?.012:.258,.258,thin===1?.012:.258);
    geometry.translate(x,y,z);geometry.applyMatrix4(inverse);
    const cap=new THREE.Mesh(geometry,material);cap.name='menu-blank-tag-mount';group.add(cap);
  }
  field.add(group);return {blankTagCaps:MENU_TAG_REGIONS.length};
}
