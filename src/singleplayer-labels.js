/* Display terminology only. Match IDs, saved data, scores and simulation state stay unchanged. */
const singleplayerLabelStats={batches:0,records:0,elementsVisited:0,textNodesVisited:0,textReplacements:0,attributeReplacements:0,canvasLabels:0};
const singleplayerLabelPattern=/\bpractice[\s-]+match(?:es)?\b/i;
const singleplayerLabelProtected='script,style,textarea,code,pre,[contenteditable],[data-singleplayer-label-preserve],#lbTab,#lbMe,#netName,#netName2,#rGrid,.ri-d,.rp-sc,.lby-rob,.room-browser-row b';
function singleplayerLabelText(value){
 if(typeof value!=='string')return value;
 let label=value;
 // This is an official-rule reference, not the numbered phase label in the new HUD.
 if(label.includes('hub OFF in Shift 1 (manual 6.4)'))label=label.replace('hub OFF in Shift 1 (manual 6.4)','hub OFF in the first alternating shift');
 if(!singleplayerLabelPattern.test(label))return label;
 return label
   .replace(/\bonline\s+practice[\s-]+matches\b/gi,'online matches')
   .replace(/\bonline\s+practice[\s-]+match\b/gi,'online match')
   .replace(/\b(every|each)\s+practice[\s-]+match\b/gi,(_,word)=>word+' Singleplayer session')
   .replace(/\b(a|an)\s+practice[\s-]+match\b/gi,'a Singleplayer session')
   .replace(/\bpractice[\s-]+matches\b/gi,'Singleplayer sessions')
   .replace(/\bpractice[\s-]+match\b/gi,'Singleplayer');
}
function singleplayerLabelAttributes(element){
 for(const name of ['aria-label','title','placeholder','alt']){
   const original=element.getAttribute(name);if(original===null)continue;
   const label=singleplayerLabelText(original);if(label!==original){element.setAttribute(name,label);singleplayerLabelStats.attributeReplacements++;}
 }
}
function updateSingleplayerLabelNode(node){
 if(node.nodeType===Node.TEXT_NODE){
   if(node.parentElement?.closest(singleplayerLabelProtected))return;
   singleplayerLabelStats.textNodesVisited++;
   const original=node.nodeValue,label=singleplayerLabelText(original);
   if(label!==original){node.nodeValue=label;singleplayerLabelStats.textReplacements++;}
   return;
 }
 if(node.nodeType!==Node.ELEMENT_NODE||node.closest(singleplayerLabelProtected))return;
 singleplayerLabelStats.elementsVisited++;singleplayerLabelAttributes(node);
 for(let child=node.firstChild;child;child=child.nextSibling)updateSingleplayerLabelNode(child);
}
// Observe bounded UI containers, never the body, frame-updated score digits or the broadcast HUD.
// The HUD module owns bcTitle. Changed text nodes and newly added subtrees are inspected once.
const singleplayerLabelRoots=['menu','drawer','results','pauseMenu','help','plan','nameDlg'];
const singleplayerLabelsObserver=new MutationObserver(records=>{
 singleplayerLabelStats.batches++;singleplayerLabelStats.records+=records.length;
 for(const record of records){
   if(record.type==='attributes'){
     if(!record.target.closest(singleplayerLabelProtected))singleplayerLabelAttributes(record.target);
   }else if(record.type==='characterData')updateSingleplayerLabelNode(record.target);
   else for(const node of record.addedNodes)updateSingleplayerLabelNode(node);
 }
});
for(const id of singleplayerLabelRoots){
 const root=document.getElementById(id);if(!root)continue;updateSingleplayerLabelNode(root);
 singleplayerLabelsObserver.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder','alt']});
}
if(typeof LB_BOARDS!=='undefined'&&LB_BOARDS.match)LB_BOARDS.match.n='Singleplayer';
if(typeof RP_MODE!=='undefined')RP_MODE.single='Singleplayer';
// Audience screens use this one existing canvas, not DOM text. Keep the override local
// to its context and preserve native arguments/receiver; no Canvas prototype changes.
if(typeof ovC!=='undefined'){
 const context=ovC.getContext('2d'),originalFillText=context?.fillText;
 if(originalFillText){
   context.fillText=function(text,x,y,maxWidth){
     const label=singleplayerLabelText(text);if(label!==text)singleplayerLabelStats.canvasLabels++;
     return arguments.length>3?originalFillText.call(this,label,x,y,maxWidth):originalFillText.call(this,label,x,y);
   };
   if(typeof ovKey!=='undefined')ovKey='';
 }
}
window.SingleplayerLabels={rename:singleplayerLabelText,get stats(){return {...singleplayerLabelStats};}};
