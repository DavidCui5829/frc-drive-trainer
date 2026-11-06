/* Presentation shell for the existing import wizard. Preserve every control and handler. */
function decorateImportWindow(){
  const screen=document.getElementById('scr-rimport');
  const heading=screen?.querySelector(':scope > .mh');
  if(heading&&heading.textContent!=='Robot Builder')heading.textContent='Robot Builder';
  if(!screen||screen.dataset.importShell==='ready')return;
  const grid=screen.querySelector(':scope > .ri-grid'),footer=screen.querySelector(':scope > .mfoot2');
  if(!grid||!footer)return;
  screen.classList.add('scene-panel','import-window');
  const body=document.createElement('div');body.className='import-body';
  screen.insertBefore(body,grid);body.appendChild(grid);
  screen.dataset.importShell='ready';
}
const robotBuilderLabel=document.querySelector('#scr-robot [data-nav="rimport"] span')?.firstChild;
if(robotBuilderLabel)robotBuilderLabel.textContent='Robot Builder';
decorateImportWindow();
const importShellObserver=new MutationObserver(decorateImportWindow);
importShellObserver.observe(document.getElementById('menu'),{childList:true,subtree:true});
