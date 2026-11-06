/* Presentation around the original editor: source parsing and pose gates stay intact. */
function initializeBuilderLayout(){
 const builderLayoutRoot=document.getElementById('scr-rimport');
 if(!builderLayoutRoot||!window.__ri)return false;
 const help=document.createElement('dialog');help.className='builder-export-help';help.setAttribute('aria-labelledby','builderExportHelpTitle');
 const helpHead=document.createElement('header');
 const helpTitle=document.createElement('h2');helpTitle.id='builderExportHelpTitle';helpTitle.textContent='Preparing your CAD';
 const helpClose=document.createElement('button');helpClose.type='button';helpClose.textContent='Close';helpClose.onclick=()=>help.close();
 helpHead.append(helpTitle,helpClose);
 const helpBody=document.createElement('div');helpBody.className='builder-export-help-body';help.append(helpHead,helpBody);document.body.appendChild(help);
 const draftDialog=document.createElement('dialog');draftDialog.className='builder-export-help';draftDialog.setAttribute('aria-labelledby','builderDraftTitle');
 const draftHead=document.createElement('header'),draftTitle=document.createElement('h2'),draftClose=document.createElement('button'),draftBody=document.createElement('div');
 draftTitle.id='builderDraftTitle';draftTitle.textContent='Saved drafts';draftClose.type='button';draftClose.textContent='Close';draftClose.onclick=()=>draftDialog.close();draftBody.className='builder-export-help-body builder-saved-drafts';draftHead.append(draftTitle,draftClose);draftDialog.append(draftHead,draftBody);document.body.appendChild(draftDialog);
 let helpReturn=null,draftReturn=null;
 help.addEventListener('close',()=>{if(helpReturn?.isConnected)helpReturn.focus({preventScroll:true});});
 draftDialog.addEventListener('close',()=>{if(draftReturn?.isConnected)draftReturn.focus({preventScroll:true});});
 draftBody.addEventListener('click',event=>{if(event.target.closest('[data-open]'))draftDialog.close();});
 window.addEventListener('keydown',event=>{const active=help.open?help:draftDialog.open?draftDialog:null;if(!active)return;event.stopImmediatePropagation();if(event.key==='Escape'){event.preventDefault();active.close();}},true);
 function decorateBuilderLayout(){
  const state=window.__ri.E,panel=document.getElementById('riPanel');if(!panel)return;
  builderLayoutRoot.dataset.builderStep=String(state.step);
  builderLayoutRoot.dataset.builderSource=state.src||state.draft?'loaded':'empty';
  if(state.step!==0){if(help.open)help.close();if(draftDialog.open)draftDialog.close();return;}
  const intro=panel.querySelector(':scope > .pcard');
  if(!intro||intro.querySelector('.builder-upload-summary'))return;
  if(help.open)help.close();
  if(draftDialog.open)draftDialog.close();
  const originalParagraphs=[...intro.querySelectorAll(':scope > p')];
  helpBody.replaceChildren(...originalParagraphs);
  const summary=document.createElement('p');summary.className='builder-upload-summary';
  summary.textContent='Start with your team number, robot name, and matching GLB exports in the fully stowed and fully extended positions.';
  const openHelp=document.createElement('button');openHelp.type='button';openHelp.className='mbtn builder-export-help-open';openHelp.textContent='Export instructions';
  openHelp.onclick=()=>{helpReturn=openHelp;help.showModal();};intro.append(summary,openHelp);
  const drafts=panel.querySelector('.ri-drafts');if(!drafts)return;
  const draftsLabel=drafts.previousElementSibling;if(draftsLabel?.classList.contains('mlab'))draftsLabel.remove();
  draftBody.replaceChildren(drafts);
  const openDrafts=document.createElement('button');openDrafts.type='button';openDrafts.className='mbtn';openDrafts.textContent='Saved drafts';openDrafts.onclick=()=>{draftReturn=openDrafts;draftDialog.showModal();};
  const extras=document.createElement('div');extras.className='builder-source-extras';extras.append(openHelp,openDrafts);intro.appendChild(extras);
 }
 new MutationObserver(decorateBuilderLayout).observe(builderLayoutRoot,{childList:true,subtree:true});
 decorateBuilderLayout();
 return true;
}
// The core editor is injected after menu presentation and creates its screen at boot.
if(!initializeBuilderLayout()){
 const builderLayoutBoot=new MutationObserver(()=>{if(initializeBuilderLayout())builderLayoutBoot.disconnect();});
 builderLayoutBoot.observe(document.getElementById('menu'),{childList:true,subtree:true});
}
