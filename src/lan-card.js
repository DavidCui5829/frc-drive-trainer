/* LAN shares the home card vocabulary, while its network actions remain original. */
const lanCard=document.getElementById('scr-lan'),lanCardBody=lanCard.querySelector('.multiplayer-entry-body');
const lanDriverRow=document.createElement('label');lanDriverRow.className='lan-driver-row';lanDriverRow.htmlFor='lanDriverName';
const lanDriverLabel=document.createElement('span');lanDriverLabel.textContent='Driver name';lanDriverLabel.hidden=true;
const lanDriverInput=document.createElement('input');lanDriverInput.id='lanDriverName';lanDriverInput.maxLength=20;lanDriverInput.autocomplete='nickname';lanDriverInput.placeholder='Driver name';lanDriverInput.value=S.driverName||'';lanDriverInput.setAttribute('aria-label','Driver name');
lanDriverRow.append(lanDriverLabel,lanDriverInput);
function saveLanDriverName(){
  if(window.MultiplayerUI?.setDriverName)return window.MultiplayerUI.setDriverName(lanDriverInput.value);
  const value=lanDriverInput.value.replace(/[^A-Za-z0-9 _.\-]/g,'').replace(/\s+/g,' ').trim().slice(0,20);
  S.driverName=value;S.askedName=true;saveS();netNameChanged();
  for(const id of ['netName','netName2'])document.getElementById(id).textContent=value||'No driver name';
  const other=document.getElementById('onlineDriverName');if(other&&document.activeElement!==other)other.value=value;
  return value;
}
lanDriverInput.addEventListener('input',saveLanDriverName);
lanDriverInput.addEventListener('change',()=>{lanDriverInput.value=saveLanDriverName();});
lanDriverInput.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Enter'){event.preventDefault();lanDriverInput.value=saveLanDriverName();focusControl(document.getElementById('lanHost'));}});

const lanCardDescription=lanCardBody.querySelector('p');lanCardDescription.textContent=typeof FM!=='undefined'&&FM==='reefscape'?'LAN rooms are REBUILT only for now. Split screen works on REEFSCAPE today.':'Same-network play. Internet is needed to set up the room.';
const lanPermissionCopy=[...lanCardBody.querySelectorAll(':scope > p')].find(p=>p!==lanCardDescription&&!p.hasAttribute('role'));
lanPermissionCopy?.remove();
const lanCardHost=document.getElementById('lanHost'),lanCardAllow=document.getElementById('lanAllowLinks'),lanCardCheck=document.getElementById('netChkGo');
const lanCardReef=typeof FM!=='undefined'&&FM==='reefscape';
// The REEFSCAPE label is set once, in multiplayer-menu.js.
if(!lanCardReef)lanCardHost.textContent='Host LAN';lanCardCheck.textContent='Check network';
const lanCardJoin=document.getElementById('lanCode').parentElement;
const lanCardStatus=lanCardBody.querySelector(':scope > [role="status"]');lanCardStatus.id='lanEntryStatus';
const lanReadPanel=document.createElement('div');lanReadPanel.className='lan-read-panel';lanReadPanel.hidden=true;
const lanPermissionPanel=document.createElement('section');lanPermissionPanel.className='lan-permission-panel';lanPermissionPanel.hidden=true;
lanPermissionPanel.innerHTML='<h3>Allow local connections</h3><p>Microphone access shows local addresses. Audio opens and closes immediately; nothing is recorded.</p><div><button type="button" id="lanPermissionContinue">Continue</button><button type="button" id="lanPermissionCancel">Cancel</button></div>';
const lanDiagnostics=document.getElementById('netChkBox');lanDiagnostics.classList.add('lan-diagnostics');lanDiagnostics.hidden=true;
lanDiagnostics.querySelector('.netrooms-h').remove();
lanReadPanel.append(lanPermissionPanel,lanDiagnostics);
// Readable content and the original code/join row precede one bottom action group.
// Moving the actual nodes preserves their network, permission and controller handlers.
lanCardBody.replaceChildren(lanDriverRow,lanCardDescription,lanCardStatus,lanReadPanel,lanCardJoin);
const lanCardActions=lanCard.querySelector('.multiplayer-entry-footer');
lanCardActions.classList.add('connection-action-group');
lanCardActions.setAttribute('role','group');lanCardActions.setAttribute('aria-label','LAN actions');
lanCardActions.prepend(lanCardHost,lanCardAllow,lanCardCheck);
if(lanCardReef)lanCardAllow.hidden=true;   // REEFSCAPE: no LAN rooms yet, so no permission to ask for
for(const button of lanCardActions.querySelectorAll(':scope > button'))button.classList.add('connection-main-action');
// Read the explanation before the existing permission function is allowed to run.
const grantLanPermission=lanCardAllow.onclick;
lanCardAllow.onclick=()=>{lanReadPanel.hidden=false;lanPermissionPanel.hidden=false;lanDiagnostics.hidden=true;focusControl(document.getElementById('lanPermissionContinue'));};
document.getElementById('lanPermissionCancel').onclick=()=>{lanPermissionPanel.hidden=true;lanReadPanel.hidden=lanDiagnostics.hidden;focusControl(lanCardAllow);};
document.getElementById('lanPermissionContinue').onclick=()=>{
  lanPermissionPanel.hidden=true;lanDiagnostics.hidden=false;lanReadPanel.hidden=false;
  grantLanPermission();
};
lanCardCheck.addEventListener('click',()=>{lanReadPanel.hidden=false;lanPermissionPanel.hidden=true;lanDiagnostics.hidden=false;});
const previousLanCardNav=nav;
function syncLanCard(){
  if(document.activeElement!==lanDriverInput)lanDriverInput.value=S.driverName||'';
  const header=document.querySelector('.home-header');
  if(header)lanCard.style.setProperty('--lan-clear-top',Math.max(0,header.getBoundingClientRect().bottom+16)+'px');
}
nav=function(screen,push){previousLanCardNav(screen,push);if(mScreen==='lan')syncLanCard();};window.nav=nav;
addEventListener('resize',syncLanCard);syncLanCard();
