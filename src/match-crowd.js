/* Match presentation: keep the venue, lights and screens, but clear people from
   the driver's view. In the venue builder the two direct Lambert instances are
   seated bodies/heads; the standing people have their own persistent group. */
const matchCrowdMeshes=arena.children.filter(object=>object.isInstancedMesh&&object.material?.isMeshLambertMaterial);
const matchPeople=[...matchCrowdMeshes,staffGroup];
let matchPeopleHidden=null;
function updateMatchPeople(){
 const hidden=!!(match.on&&!match.over);
 if(hidden===matchPeopleHidden)return;
 matchPeopleHidden=hidden;
 for(const object of matchPeople)object.visible=!hidden;
}
// The bundled three r128 renderer (tests/vendor/three.min.js) invokes the scene
// callback before projecting objects and drawing shadows. This covers ordinary,
// split-screen and post-processed rendering without adding a frame loop.
const matchCrowdBeforeRender=scene.onBeforeRender;
scene.onBeforeRender=function(){
 matchCrowdBeforeRender.apply(this,arguments);
 updateMatchPeople();
};
updateMatchPeople();
