/* Optional server accounts. OAuth tokens and provider credentials stay on the server. */
(()=>{
const accountProviders=[['google','Google'],['github','GitHub'],['discord','Discord']];
const accountDialog=document.createElement('dialog');accountDialog.id='accountDialog';accountDialog.setAttribute('aria-labelledby','accountTitle');
const accountTitle=document.createElement('h2');accountTitle.id='accountTitle';accountTitle.textContent='Your account';
const accountDescription=document.createElement('p');accountDescription.className='account-description';accountDescription.textContent='Sign in with an account, or keep driving as a guest.';
const accountStatus=document.createElement('p');accountStatus.className='account-status';accountStatus.setAttribute('role','status');accountStatus.setAttribute('aria-live','polite');
const accountActions=document.createElement('div');accountActions.className='account-actions';
const usernameForm=document.createElement('form');usernameForm.className='account-username-form';usernameForm.noValidate=true;usernameForm.hidden=true;
const usernameLabel=document.createElement('label');usernameLabel.htmlFor='accountUsername';usernameLabel.textContent='Username';
const usernameInput=document.createElement('input');usernameInput.id='accountUsername';usernameInput.name='username';usernameInput.autocomplete='username';usernameInput.minLength=3;usernameInput.maxLength=20;usernameInput.pattern='[A-Za-z0-9_]{3,20}';usernameInput.required=true;usernameInput.spellcheck=false;usernameInput.autocapitalize='none';usernameInput.setAttribute('aria-describedby','accountUsernameHelp accountUsernameError');
const usernameHelp=document.createElement('p');usernameHelp.id='accountUsernameHelp';usernameHelp.textContent='3–20 letters, numbers or underscores. Your driver name stays unchanged.';
const usernameError=document.createElement('p');usernameError.id='accountUsernameError';usernameError.setAttribute('role','status');usernameError.setAttribute('aria-live','polite');usernameError.hidden=true;
const usernameSave=document.createElement('button');usernameSave.type='submit';usernameSave.textContent='Save username';
const usernameCancel=document.createElement('button');usernameCancel.type='button';usernameCancel.textContent='Cancel';usernameCancel.hidden=true;
usernameForm.append(usernameLabel,usernameInput,usernameHelp,usernameError,usernameSave,usernameCancel);
const providerButtons=new Map();
for(const [id,name] of accountProviders){const button=document.createElement('button');button.type='button';button.textContent='Continue with '+name;button.dataset.provider=id;button.disabled=true;button.onclick=()=>{if(!button.disabled)window.location.assign('/api/auth?route=start&provider='+id);};providerButtons.set(id,button);accountActions.append(button);}
const logout=document.createElement('button');logout.type='button';logout.textContent='Sign out';logout.hidden=true;accountActions.append(logout);
const deleteAccount=document.createElement('button');deleteAccount.type='button';deleteAccount.textContent='Delete account';deleteAccount.className='account-delete';deleteAccount.hidden=true;accountActions.append(deleteAccount);
const usernameEdit=document.createElement('button');usernameEdit.type='button';usernameEdit.textContent='Edit username';usernameEdit.hidden=true;accountActions.prepend(usernameEdit);
const retry=document.createElement('button');retry.type='button';retry.textContent='Try again';retry.hidden=true;retry.onclick=()=>loadAccount();accountActions.append(retry);
const guest=document.createElement('button');guest.type='button';guest.textContent='Continue as guest';guest.className='account-guest';accountActions.append(guest);
accountDialog.append(accountTitle,accountDescription,accountStatus,usernameForm,accountActions);document.body.append(accountDialog);
let accountNotice='';let accountUser=null,accountAvailable=new Set(),accountLoading=true,accountError='',accountReturn=null,accountRequest=0,accountEditing=false,accountSaving=false,accountUsernameError='',accountOnboardingShown=false;
const accountLaunchers=[];
let accountPointer=false;
function accountControls(){return [...accountDialog.querySelectorAll('button,input')].filter(control=>!control.disabled&&control.getClientRects().length);}
function highlightAccount(button){for(const action of accountDialog.querySelectorAll('button'))action.classList.toggle('account-input-active',action===button&&!action.disabled);}
accountDialog.addEventListener('pointermove',event=>{const button=event.target.closest('button');if(button&&!button.disabled){accountPointer=true;highlightAccount(button);}});
accountDialog.addEventListener('focusin',event=>{accountPointer=false;highlightAccount(event.target);});
accountDialog.addEventListener('pointerleave',()=>{if(accountPointer)highlightAccount(null);});
function accountRender(){
 const username=accountUser?.username,choosing=!!accountUser&&(!username||accountEditing);
 for(const launcher of accountLaunchers){const avatar=launcher.id==='homeAccount'&&!!username;launcher.classList.toggle('account-avatar',avatar);launcher.textContent=avatar?username[0].toUpperCase():username|| (accountUser?'Choose username':'Sign in');launcher.setAttribute('aria-label',username?'Open account for '+username:accountUser?'Choose your account username':'Sign in or continue as guest');launcher.title=username||'';}
 accountTitle.textContent=choosing?(username?'Edit username':'Choose your username'):accountUser?'Your account':'Sign in';accountDescription.textContent=choosing?'Choose how your account appears. You can change this later.':accountUser?'Signed in as '+username+'. Your driver name stays unchanged.':'Sign in with an account, or keep driving as a guest.';
 usernameForm.hidden=!choosing;usernameInput.disabled=accountLoading;usernameSave.disabled=accountLoading;usernameSave.textContent=accountSaving?'Saving…':'Save username';usernameCancel.hidden=!username;usernameCancel.disabled=accountLoading;usernameError.textContent=accountUsernameError;usernameError.hidden=!accountUsernameError;usernameInput.setAttribute('aria-invalid',String(!!accountUsernameError));
 usernameEdit.hidden=!username||accountEditing;usernameEdit.disabled=accountLoading;
 for(const [id,button] of providerButtons){button.hidden=!!accountUser;button.disabled=accountLoading||!accountAvailable.has(id);button.title=accountLoading?'Checking sign-in availability':!accountAvailable.has(id)?'This provider is not configured on this site':'';}
 logout.hidden=!accountUser;logout.disabled=accountLoading;deleteAccount.hidden=!accountUser||accountEditing;deleteAccount.disabled=accountLoading;retry.hidden=!accountError||accountLoading;
 guest.textContent=accountUser?(!username?'Continue later':'Back'):'Continue as guest';
 const missingProviders=accountProviders.filter(([id])=>!accountAvailable.has(id)).map(([,name])=>name);
 accountStatus.textContent=accountLoading?(accountSaving?'Saving your username…':'Checking your account…'):accountError||accountNotice||(!accountUser&&!accountAvailable.size?'Sign-in is not configured on this site yet. You can continue as a guest.':!accountUser&&missingProviders.length?missingProviders.join(' and ')+' sign-in is not configured on this site.':'');
 accountStatus.hidden=!accountStatus.textContent;accountDialog.setAttribute('aria-busy',String(accountLoading));
}
async function accountFetch(route,options={}){
 // opened as a local file there is no account server: a guest with sign-in unavailable, and no failing request
 if(!/^https?:$/.test(location.protocol)){if(route==='session')return {user:null,providers:[]};throw Object.assign(new Error('Account service unavailable'),{status:503,code:'auth_unavailable'});}
 const response=await fetch('/api/auth?route='+route,{credentials:'include',cache:'no-store',...options,signal:AbortSignal.timeout?.(10000)});
 const data=await response.json().catch(()=>({}));if(!response.ok)throw Object.assign(new Error('Account service unavailable'),{status:response.status,code:data.error,retryAfter:data.retryAfter});return data;
}
async function loadAccount(){
 const request=++accountRequest;accountLoading=true;accountError='';accountNotice='';accountRender();
 try{const data=await accountFetch('session');if(request!==accountRequest)return;accountUser=data.user&&typeof data.user.name==='string'?{id:String(data.user.id),name:data.user.name,username:typeof data.user.username==='string'?data.user.username:null}:null;accountEditing=false;accountUsernameError='';usernameInput.value=accountUser?.username||'';accountAvailable=new Set((Array.isArray(data.providers)?data.providers:[]).filter(provider=>provider?.enabled&&accountProviders.some(([id])=>id===provider.id)).map(provider=>provider.id));}
 catch{if(request!==accountRequest)return;accountError='Account sign-in is unavailable. Try again or continue as a guest.';accountAvailable.clear();}
 finally{if(request===accountRequest){accountLoading=false;accountRender();if(accountUser&&!accountUser.username&&!accountOnboardingShown){accountOnboardingShown=true;openAccount();}}}
}
function closeAccount(){if(!accountDialog.open)return;accountDialog.close();accountEditing=false;accountUsernameError='';usernameInput.value=accountUser?.username||'';accountReturn?.focus({preventScroll:true});}
function openAccount(event){
 accountReturn=event?.currentTarget||document.activeElement;accountRender();if(!accountDialog.open)accountDialog.showModal();
 const trigger=accountReturn?.getBoundingClientRect();if(typeof revealUtilityDialog==='function')revealUtilityDialog(accountDialog,trigger?{x:trigger.left+trigger.width/2,y:trigger.top+trigger.height/2}:null);
 (accountControls()[0]||guest).focus({preventScroll:true});
}
usernameEdit.onclick=()=>{accountEditing=true;accountUsernameError='';usernameInput.value=accountUser.username;accountRender();usernameInput.focus({preventScroll:true});};
usernameCancel.onclick=()=>{accountEditing=false;accountUsernameError='';usernameInput.value=accountUser.username;accountRender();usernameEdit.focus({preventScroll:true});};
usernameInput.addEventListener('input',()=>{if(accountUsernameError){accountUsernameError='';usernameError.hidden=true;usernameInput.setAttribute('aria-invalid','false');}});
usernameForm.addEventListener('submit',async event=>{
 event.preventDefault();if(accountLoading||!accountUser)return;
 const username=usernameInput.value;
 if(!/^[A-Za-z0-9_]{3,20}$/.test(username)){accountUsernameError='Use 3–20 letters, numbers or underscores.';accountRender();usernameInput.focus();return;}
 accountLoading=true;accountSaving=true;accountError='';accountUsernameError='';++accountRequest;accountRender();
 try{const data=await accountFetch('username',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username})});if(!data.user||typeof data.user.username!=='string')throw new Error('Missing account');accountUser={id:String(data.user.id),name:data.user.name,username:data.user.username};accountEditing=false;usernameInput.value=accountUser.username;}
 catch(error){if(error.code==='signin_required'){accountUser=null;accountEditing=false;accountError='Your session expired. Sign in again to choose a username.';}else accountUsernameError=error.code==='username_taken'?'That username is taken. Choose another.':error.code==='invalid_username'?'Use 3–20 letters, numbers or underscores.':error.code==='username_rate_limited'?'Please wait before changing your username again, then retry.':'Could not save your username. Try again.';}
 finally{accountLoading=false;accountSaving=false;accountRender();if(accountDialog.open)(!accountUser?accountControls()[0]:accountUsernameError?usernameInput:usernameEdit)?.focus({preventScroll:true});}
});
guest.onclick=closeAccount;
accountDialog.addEventListener('cancel',event=>{event.preventDefault();closeAccount();});
accountDialog.addEventListener('click',event=>{if(event.target===accountDialog){const rect=accountDialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeAccount();}});
// Delete account: removes the sign-in, username and sessions on the server (leaderboard scores are saved under a typed driver
// name and are not part of the account). Asks first: it cannot be undone.
deleteAccount.onclick=async()=>{
 if(accountLoading||!accountUser)return;
 if(!window.confirm('Delete your account?\n\nThis removes your sign-in, username and sessions from this site. Scores you saved on the leaderboard under a driver name stay. This cannot be undone.'))return;
 accountLoading=true;accountError='';accountNotice='';accountRender();
 try{await accountFetch('delete',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});accountUser=null;accountEditing=false;accountNotice='Your account was deleted.';}
 catch(error){accountError=error&&error.status===401?'You are already signed out.':'Could not delete your account. Try again.';if(error&&error.status===401)accountUser=null;}
 finally{accountLoading=false;accountRender();guest.focus({preventScroll:true});}
};
logout.onclick=async()=>{accountNotice='';
 if(accountLoading)return;accountLoading=true;accountError='';accountRender();
 try{await accountFetch('logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});accountUser=null;}
 catch{accountError='Could not sign out. Try again.';}
 finally{accountLoading=false;accountRender();(accountUser?logout:guest).focus({preventScroll:true});}
};
for(const [selector,id] of [['.home-header','homeAccount'],['.settings-heading','settingsAccount']]){
 const parent=document.querySelector(selector);if(!parent)continue;const button=document.createElement('button');button.type='button';button.id=id;button.className='account-launcher';button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','accountDialog');button.onclick=openAccount;parent.append(button);accountLaunchers.push(button);
}
// Keep Tab within app actions, including browsers that otherwise focus browser chrome.
// Capture also keeps game shortcuts out of this utility surface.
window.addEventListener('keydown',event=>{
 if(!accountDialog.open)return;event.stopImmediatePropagation();
 if(event.key==='Escape'){event.preventDefault();closeAccount();}
 else if(event.key==='Tab'){
  const items=accountControls(),index=items.indexOf(document.activeElement);
  if(index<0||event.shiftKey&&index===0||!event.shiftKey&&index===items.length-1){event.preventDefault();items[event.shiftKey?items.length-1:0]?.focus();}
 }else if(accountPointer&&(event.key==='Enter'||event.key===' ')){event.preventDefault();if(!event.repeat)accountDialog.querySelector('.account-input-active')?.click();}
},true);
const accountMenuPad=menuPad;
menuPad=function(edge){
 if(!accountDialog.open)return accountMenuPad(edge);
 if(edge(1)){closeAccount();return;}
 const items=accountControls(),index=items.indexOf(document.activeElement);
 if(edge(12)||edge(14)||edge(4)){items[(index-1+items.length)%items.length]?.focus();return;}
 if(edge(13)||edge(15)||edge(5)){items[(index+1+items.length)%items.length]?.focus();return;}
 if(edge(0)&&items.includes(document.activeElement))document.activeElement.click();
};
const authQuery=new URL(location.href),authResult=authQuery.searchParams.get('auth'),authReason=authQuery.searchParams.get('reason');
if(authResult==='error'){
 const messages={provider_denied:'Sign-in was cancelled. Choose a provider to try again, or continue as a guest.',invalid_state:'Your sign-in request expired. Choose a provider to try again.',provider_failed:'The provider could not complete sign-in. Try again or continue as a guest.'};
 loadAccount().then(()=>{accountError=messages[authReason]||'Sign-in could not be completed. Try again or continue as a guest.';openAccount();});
}else loadAccount();
if(authResult==='success'||authResult==='error'){authQuery.searchParams.delete('auth');authQuery.searchParams.delete('reason');history.replaceState(history.state,'',authQuery.pathname+authQuery.search+authQuery.hash);}
window.AccountUI={open:openAccount,close:closeAccount,refresh:loadAccount};
accountRender();
})();
