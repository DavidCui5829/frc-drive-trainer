/* Presentation roster only. Bare practice chassis remain available in gameplay. */
function getMenuShowcaseRoster(){
  const seen=new Set();
  return ROSTER.filter(key=>{
    if(typeof key!=='string'||seen.has(key))return false;
    seen.add(key);
    const profile=ROBOTS[key],info=RINFO[key];
    if(!profile||!info||profile.kind==='none'||!['turret','dumper'].includes(profile.kind))return false;
    // Do not require a loaded PV model here: known robots may still be loading.
    // The 3D showcase validates the actual visible mesh before replacing its current robot.
    return typeof profile.model==='string'&&profile.model.length>0;
  });
}
