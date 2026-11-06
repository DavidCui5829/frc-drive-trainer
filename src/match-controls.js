/* Keep the passive controller/keyboard hint off the field during a match.
   The original H shortcut and pause-menu Controls reference remain available. */
const matchControlsHint=document.getElementById('hint');
function syncMatchControls(){
  const hidden=!!(match.on&&!match.over);
  if(matchControlsHint.hidden!==hidden)matchControlsHint.hidden=hidden;
}
const matchControlsUpdateHud=updateHud;
updateHud=function(now){
  syncMatchControls();
  return matchControlsUpdateHud.call(this,now);
};
syncMatchControls();
