/* Utility feedback only; navigation geometry belongs to panel-motion.js. */
const utilityMotion=new Map();let utilityTrigger=null;
function cancelUtilityMotion(element){
  const record=utilityMotion.get(element);if(!record)return;
  utilityMotion.delete(element);record.animation.cancel();
  element.style.transformOrigin=record.origin;delete element.dataset.utilityMotion;
}
function animateUtility(element,keyframes,timing,kind,origin){
  if(!element)return;cancelUtilityMotion(element);
  if(reducedMotion.matches||document.hidden)return;
  const previousOrigin=element.style.transformOrigin;
  if(origin)element.style.transformOrigin=origin;
  element.dataset.utilityMotion=kind;
  const animation=element.animate(keyframes,timing),record={animation,origin:previousOrigin};utilityMotion.set(element,record);
  animation.onfinish=()=>{if(utilityMotion.get(element)!==record)return;utilityMotion.delete(element);element.style.transformOrigin=previousOrigin;delete element.dataset.utilityMotion;};
}
function revealUtilityDialog(element,trigger){
  if(!element)return;
  const rect=element.getBoundingClientRect(),origin=trigger?`${trigger.x-rect.left}px ${trigger.y-rect.top}px`:null;
  animateUtility(element,trigger?[{opacity:0,transform:'scale(.95)'},{opacity:1,transform:'scale(1)'}]:[{opacity:0},{opacity:1}],
    {duration:160,easing:navigationMotionTokens.enterEase},trigger?'trigger-reveal':'fade',origin);
}
// Capture the actual clicked source before its handler replaces or hides it.
// The anchor expires in this same event turn; unrelated shortcuts never reuse it.
document.addEventListener('click',event=>{
  const button=event.target?.closest?.('button');if(!button||!button.offsetParent)return;
  const rect=button.getBoundingClientRect(),trigger={x:rect.left+rect.width/2,y:rect.top+rect.height/2};utilityTrigger=trigger;
  const builder=button.closest('#scr-rimport'),previous=builder?new Set(document.querySelectorAll('dialog.builder-export-help[open]')):null;
  queueMicrotask(()=>{
    if(previous)for(const dialog of document.querySelectorAll('dialog.builder-export-help[open]'))if(!previous.has(dialog))revealUtilityDialog(dialog,trigger);
    if(utilityTrigger===trigger)utilityTrigger=null;
  });
},true);
const utilityOpenHelp=openHelp,utilityCloseHelp=closeHelp;
openHelp=function(...args){const opening=!helpOpen,result=utilityOpenHelp.apply(this,args);if(opening)revealUtilityDialog(document.querySelector('#help .card'),utilityTrigger);return result;};window.openHelp=openHelp;
closeHelp=function(...args){cancelUtilityMotion(document.querySelector('#help .card'));return utilityCloseHelp.apply(this,args);};window.closeHelp=closeHelp;
const utilityOpenName=openNameDlg,utilityCloseName=closeNameDlg;
openNameDlg=function(...args){const opening=document.getElementById('nameDlg').hidden,result=utilityOpenName.apply(this,args);if(opening)revealUtilityDialog(document.querySelector('#nameDlg form'),utilityTrigger);return result;};window.openNameDlg=openNameDlg;
closeNameDlg=function(...args){cancelUtilityMotion(document.querySelector('#nameDlg form'));return utilityCloseName.apply(this,args);};window.closeNameDlg=closeNameDlg;
document.addEventListener('close',event=>{if(event.target?.matches?.('dialog.builder-export-help'))cancelUtilityMotion(event.target);},true);
function isUtilitySuccess(message,warn){return !warn&&(/^(?:Goal met(?: again)?:|Done:)/.test(String(message))||/ copied$/.test(String(message)));}
const utilityToast=toast;
toast=function(message,warn){
  const element=document.getElementById('toast');cancelUtilityMotion(element);
  const result=utilityToast.apply(this,arguments);
  if((menuOpen||settingsOpen()||helpOpen||planOpen)&&isUtilitySuccess(message,warn)){
    animateUtility(element,[{scale:'1'},{scale:'1.025',offset:.45},{scale:'1'}],{duration:220,easing:navigationMotionTokens.peerEase},'success');
  }
  return result;
};window.toast=toast;
function stopUtilityMotion(){for(const element of [...utilityMotion.keys()])cancelUtilityMotion(element);utilityTrigger=null;}
reducedMotion.addEventListener('change',stopUtilityMotion);
addEventListener('resize',stopUtilityMotion);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopUtilityMotion();});
