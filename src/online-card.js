/* Online is an extension of the opaque home menu, with the live directory above its actions. */
const compactOnline=document.getElementById('scr-online-menu');
const compactOnlineBody=compactOnline.querySelector('.multiplayer-entry-body');
compactOnline.classList.add('online-home-card');
document.getElementById('onlineBrowse')?.remove();
// Retain the legacy name IDs for the original lobby synchronization, without the old form row.
const compactOnlineLegacyName=document.getElementById('netName').closest('.netrow');compactOnlineLegacyName.hidden=true;
const compactOnlineNameRow=document.createElement('label');compactOnlineNameRow.className='online-driver-name';compactOnlineNameRow.htmlFor='onlineDriverName';
const compactOnlineNameLabel=document.createElement('span');compactOnlineNameLabel.textContent='Driver name';compactOnlineNameLabel.hidden=true;
const compactOnlineName=document.createElement('input');compactOnlineName.id='onlineDriverName';compactOnlineName.type='text';compactOnlineName.maxLength=20;compactOnlineName.autocomplete='nickname';compactOnlineName.spellcheck=false;compactOnlineName.placeholder='Driver name';
compactOnlineName.setAttribute('aria-label','Driver name');
compactOnlineNameRow.append(compactOnlineNameLabel,compactOnlineName);
document.getElementById('netIdle').before(compactOnlineNameRow);
window.RoomBrowser.mount(compactOnlineBody);
// Connection details precede the action stack, as in the primary home menu.
// Move the original controls so their existing host/join handlers remain intact.
const compactOnlineCode=compactOnline.querySelector('.multiplayer-code-row');
compactOnlineNameRow.after(compactOnlineCode);
const compactOnlineFooter=compactOnline.querySelector('.multiplayer-entry-footer');
const compactOnlineHosts=compactOnline.querySelector('.multiplayer-host-actions');
compactOnlineFooter.prepend(compactOnlineHosts);
for(const button of compactOnlineFooter.querySelectorAll('button'))button.classList.add('connection-main-action');
document.getElementById('netIdle').hidden=true;
// REEFSCAPE: one honest state in place of hosting, the room list and the code form (ids stay for REBUILT code paths).
if(typeof FM!=='undefined'&&FM==='reefscape'&&window.MultiplayerUI?.reefBlock){
 for(const node of [compactOnlineHosts,compactOnlineCode,window.RoomBrowser.element,compactOnlineNameRow])node.hidden=true;
 compactOnlineBody.prepend(window.MultiplayerUI.reefBlock('reefOnlineState'));
}
function setMultiplayerDriverName(value){
 const name=String(value||'').replace(/[^A-Za-z0-9 _.\-]/g,'').replace(/\s+/g,' ').trim().slice(0,20);
 const changed=S.driverName!==name;S.driverName=name;S.askedName=true;saveS();
 for(const id of ['netName','netName2']){const node=document.getElementById(id);if(node)node.textContent=name||'No driver name';}
 for(const id of ['onlineDriverName','lanDriverName']){const input=document.getElementById(id);if(input&&input!==document.activeElement)input.value=name;}
 if(changed)netNameChanged();return name;
}
window.MultiplayerUI.setDriverName=setMultiplayerDriverName;
let compactOnlineNameTimer=0;
function commitOnlineName(){clearTimeout(compactOnlineNameTimer);compactOnlineNameTimer=0;const name=setMultiplayerDriverName(compactOnlineName.value);if(document.activeElement!==compactOnlineName)compactOnlineName.value=name;}
compactOnlineName.addEventListener('input',()=>{compactOnlineName.value=compactOnlineName.value.replace(/[^A-Za-z0-9 _.\-]/g,'').slice(0,20);clearTimeout(compactOnlineNameTimer);compactOnlineNameTimer=setTimeout(commitOnlineName,250);});
compactOnlineName.addEventListener('blur',commitOnlineName);
compactOnlineName.addEventListener('keydown',event=>{if(event.key==='Tab')return;event.stopPropagation();if(event.key==='Enter'){event.preventDefault();commitOnlineName();compactOnlineName.blur();}});
function syncCompactOnline(){
 if(document.activeElement!==compactOnlineName)compactOnlineName.value=S.driverName||'';
 const header=document.querySelector('.home-header');if(header)compactOnline.style.setProperty('--online-clear-top',Math.max(0,header.getBoundingClientRect().bottom+16)+'px');
}
const compactOnlineNav=nav;
nav=function(screen,push){compactOnlineNav(screen,push);if(mScreen==='online-menu')syncCompactOnline();};window.nav=nav;
addEventListener('resize',syncCompactOnline);syncCompactOnline();
