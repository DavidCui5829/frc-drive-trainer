/* Shared presentation shell. Existing controls and handlers are moved, never recreated. */
const settingsWindow=document.createElement('section');settingsWindow.className='settings-window';
const settingsRoot=document.getElementById('drawer');
while(settingsRoot.firstChild)settingsWindow.appendChild(settingsRoot.firstChild);
settingsRoot.appendChild(settingsWindow);
// the panel has a fixed height: content that can be taller than the window goes in this scrolling body (the robot
// picker and Rules had none, so their lower part was cut off and could not be scrolled to on short windows)
for(const id of ['scr-replays','scr-leader','scr-autos','scr-robots','scr-rules']){
  const screen=document.getElementById(id),body=document.createElement('div');body.className='panel-body';
  const content=[...screen.childNodes].filter(node=>!(node.nodeType===1&&node.matches('.mbar,.mh,.mfoot2')));
  for(const node of content)body.appendChild(node);
  const footer=screen.querySelector(':scope > .mfoot2');screen.insertBefore(body,footer);
}
