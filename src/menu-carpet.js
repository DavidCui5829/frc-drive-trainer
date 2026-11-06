/* Presentation-only carpet. One cached tile/material and a two-triangle floor. */
let menuCarpetResources=null;
function createMenuCarpet(){
  if(!menuCarpetResources){
    const size=256,tile=document.createElement('canvas');tile.width=tile.height=size;
    const ctx=tile.getContext('2d',{alpha:false}),pixels=ctx.createImageData(size,size);
    let seed=58292026;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    // Tiny crossed tufts and scattered yarn ends give the carpet a woven nap.
    // The tile covers 64cm, so individual texels represent roughly 2.5mm.
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=(y*size+x)*4,weave=((x>>1)+(y>>1))%2?1.8:-1.8;
      const nap=(random()-.5)*15+weave+Math.sin(y*Math.PI/8)*.8;
      pixels.data[i]=61+nap;pixels.data[i+1]=65+nap;pixels.data[i+2]=71+nap;pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    ctx.lineWidth=.65;
    for(let i=0;i<1100;i++){
      const x=random()*size,y=random()*size,light=random()>.5;
      ctx.strokeStyle=light?'rgba(161,167,175,.18)':'rgba(20,25,31,.2)';
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(random()-.5)*3,y+1+random()*3);ctx.stroke();
    }
    const texture=new THREE.CanvasTexture(tile);texture.encoding=THREE.sRGBEncoding;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(16.54/.64,8.07/.64);
    texture.anisotropy=2;
    const material=new THREE.MeshStandardMaterial({
      color:0xffffff,map:texture,bumpMap:texture,bumpScale:.008,
      roughness:1,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    });
    const geometry=new THREE.PlaneGeometry(16.54,8.07);geometry.rotateX(-Math.PI/2);
    menuCarpetResources={geometry,material};
  }
  const mesh=new THREE.Mesh(menuCarpetResources.geometry,menuCarpetResources.material);
  mesh.name='Menu carpet';mesh.position.y=-.002;mesh.userData.presentationOnly=true;
  mesh.matrixAutoUpdate=false;mesh.updateMatrix();
  return mesh;
}
