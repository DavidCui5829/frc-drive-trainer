
/* imported robots (pipeline/import_robot.mjs -> robots/<key>/profile.json, injected by build.py as ROBOTS_EXTRA).
   sim_src.html merges ROBOTS_EXTRA into ROBOTS and calls robotImportMenu() once RINFO / ROSTER exist; this adds each
   imported robot to the robot screen and to the player 1 / player 2 / online robot buttons (before MK5n). */
window.robotImportMenu=function(RINFO,ROSTER){
  const X=window.ROBOTS_EXTRA||{};
  for(const k of Object.keys(X)){const P=X[k],I=P._info||{};
    RINFO[k]={num:String(I.num||P.team||k),name:I.name||P.name||k,loc:I.loc||'Imported robot',tags:I.tags||['Imported']};
    if(!ROSTER.includes(k))ROSTER.splice(Math.max(0,ROSTER.indexOf('mk5n')),0,k);
    for(const id of ['p1Rob','p2Rob','onRob','lbyRobs']){const g=document.getElementById(id);if(!g||g.querySelector('[data-k="'+k+'"]'))continue;
      const b=document.createElement('button');b.dataset.k=k;b.textContent=RINFO[k].num+'*';b.title=RINFO[k].name+' (imported)';g.insertBefore(b,g.querySelector('[data-k="mk5n"]'));}}};
