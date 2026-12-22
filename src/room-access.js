/* Private-room admission ends before the existing robot sharing and game protocol begins. */
const roomAccessStorage='drivetrainer5829roomprivacy';
let roomPrivacy='public';try{roomPrivacy=localStorage.getItem(roomAccessStorage)==='private'?'private':'public';}catch(error){}
const roomPending=new Map(),roomAdmitted=new WeakSet(),roomRequestLimit=6,roomRequestLifetime=90000;
const roomApprovals=new Map(),roomApprovalHellos=new WeakMap();
let roomRequestPage=0,roomRequestSerial=0,roomRequestRenderSignature='';
const roomRequests=document.createElement('section');roomRequests.id='scr-room-requests';roomRequests.className='mscr compact-room-card';roomRequests.hidden=true;
roomRequests.innerHTML='<header class="room-card-heading"><h2>Join requests</h2><p>Approve a driver before they enter your private room.</p></header><div id="roomRequestList" class="room-card-list" role="list"></div><footer class="room-card-footer"><button type="button" id="roomRequestsBack">Back</button><span id="roomRequestPage"></span><button type="button" id="roomRequestsPrev" aria-label="Previous requests">Previous</button><button type="button" id="roomRequestsNext" aria-label="Next requests">Next</button></footer>';
document.getElementById('menu').appendChild(roomRequests);
const roomAccessControls=document.createElement('div');roomAccessControls.id='roomAccessControls';
roomAccessControls.innerHTML='<label for="roomPrivacy">Room access</label><select id="roomPrivacy"><option value="public">Public · join directly</option><option value="private">Private · host approval</option></select><button type="button" id="roomReviewRequests">Join requests</button>';
document.getElementById('netPubRow').after(roomAccessControls);
for(const node of document.getElementById('netPubRow').childNodes)if(node.nodeType===Node.TEXT_NODE)node.textContent=' Show this room in the room list';
const roomRequestNotice=document.createElement('button');roomRequestNotice.type='button';roomRequestNotice.id='roomRequestNotice';roomRequestNotice.hidden=true;document.body.appendChild(roomRequestNotice);
function roomSafeSend(connection,message){try{if(connection.open)connection.send(message);}catch(error){}}
function roomRejectConnection(connection,why){roomSafeSend(connection,{t:'bye',why});setTimeout(()=>{try{connection.close();}catch(error){}},300);}
function roomForgetApproval(connection){const approval=roomApprovals.get(connection);if(!approval)return;roomApprovals.delete(connection);roomApprovalHellos.delete(approval.hello);}
function roomStopApproval(connection,why){
 roomForgetApproval(connection);roomAdmitted.delete(connection);connection._roomAuthorized=false;
 roomSafeSend(connection,{t:'bye',why});try{connection.close();}catch(error){}
}
function roomRemoveRequest(connection){const request=roomPending.get(connection);if(!request)return;clearTimeout(request.timer);roomPending.delete(connection);renderRoomRequests();}
function roomResolveRequest(connection,accept){
 const request=roomPending.get(connection);if(!request)return;
 roomRemoveRequest(connection);
 if(ONL.role!=='host'||ONL.peer!==request.peer||ONL.code!==request.code||!connection.open)return;
 if(!accept){roomRejectConnection(connection,'The host declined your join request.');return;}
 if(match.on&&!match.over){roomRejectConnection(connection,'A match is in progress. Ask to join after it ends.');return;}
 const approval={connection,hello:request.hello,peer:request.peer,code:request.code};
 roomApprovals.set(connection,approval);roomApprovalHellos.set(request.hello,approval);
 roomAdmitted.add(connection);roomOriginalHello(connection,request.hello);
}
function renderRoomRequests(){
 for(const connection of roomApprovals.keys())if(ONL.conns.has(connection)||!connection.open)roomForgetApproval(connection);
 const host=ONL.role==='host';roomAccessControls.hidden=!host||!!ONL.server;
 const privacySelect=document.getElementById('roomPrivacy');privacySelect.value=ONL.server?'public':roomPrivacy;
 const publicToggle=document.getElementById('netPub');publicToggle.disabled=!!ONL.server||roomPrivacy==='private';publicToggle.checked=(!!ONL.server||roomPrivacy==='public')&&roomsPubOn();
 for(const node of document.getElementById('netPubRow').childNodes)if(node.nodeType===Node.TEXT_NODE)node.textContent=roomPrivacy==='private'?' Private room · share its code to invite drivers':' Show this room in the room list';
 const count=roomPending.size,reviewLabel='Join requests'+(count?' ('+count+')':''),reviewButton=document.getElementById('roomReviewRequests');if(reviewButton.textContent!==reviewLabel)reviewButton.textContent=reviewLabel;
 roomRequestNotice.hidden=!host||!count||mScreen==='room-requests';const noticeLabel=count+' join request'+(count===1?'':'s');if(roomRequestNotice.textContent!==noticeLabel)roomRequestNotice.textContent=noticeLabel;
 const list=document.getElementById('roomRequestList'),focusedRequest=document.activeElement?.closest('[data-request-id]')?.dataset.requestId,focusedAction=document.activeElement?.dataset.requestAction;
 const requests=[...roomPending.entries()],pages=Math.max(1,Math.ceil(requests.length/2));roomRequestPage=Math.min(roomRequestPage,pages-1);
 const renderSignature=[host,roomRequestPage,!!(match.on&&!match.over),...requests.map(([,request])=>request.id)].join('|');
 if(renderSignature===roomRequestRenderSignature)return;roomRequestRenderSignature=renderSignature;list.replaceChildren();
 for(const [connection,request] of requests.slice(roomRequestPage*2,roomRequestPage*2+2)){
   const row=document.createElement('div');row.className='room-browser-row';row.dataset.requestId=String(request.id);row.setAttribute('role','listitem');
   const text=document.createElement('div'),name=document.createElement('b'),hint=document.createElement('small');name.textContent=request.name;
   hint.textContent=match.on&&!match.over?'Waiting for the current match to end.':'Wants to '+(request.watch?'watch':'join')+' room '+request.code;
   text.append(name,hint);const actions=document.createElement('div');actions.className='room-request-actions';
   for(const [label,accept] of [['Approve',true],['Deny',false]]){const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.requestAction=label;button.disabled=accept&&match.on&&!match.over;button.onclick=()=>roomResolveRequest(connection,accept);actions.appendChild(button);}
   row.append(text,actions);list.appendChild(row);
 }
 if(!requests.length){const empty=document.createElement('p');empty.className='room-empty';empty.textContent=host?'No drivers are waiting to join.':'Host a private room to review join requests.';list.appendChild(empty);}
 document.getElementById('roomRequestPage').textContent=(roomRequestPage+1)+' / '+pages;
 document.getElementById('roomRequestsPrev').disabled=roomRequestPage===0;document.getElementById('roomRequestsNext').disabled=roomRequestPage===pages-1;
 if(focusedRequest&&mScreen==='room-requests'){
   const row=[...list.children].find(element=>element.dataset.requestId===focusedRequest),button=row&&[...row.querySelectorAll('button')].find(element=>element.dataset.requestAction===focusedAction&&!element.disabled);
   (button||list.querySelector('button:not(:disabled)')||document.getElementById('roomRequestsBack')).focus({preventScroll:true});
 }
}
function openRoomRequests(){if(!menuOpen)openMenu();nav('room-requests');renderRoomRequests();}
document.getElementById('roomReviewRequests').onclick=openRoomRequests;roomRequestNotice.onclick=openRoomRequests;
document.getElementById('roomRequestsBack').onclick=()=>{if(window.MultiplayerUI?.openSetup)window.MultiplayerUI.openSetup();else nav('online');};
document.getElementById('roomRequestsPrev').onclick=()=>{roomRequestPage--;renderRoomRequests();};document.getElementById('roomRequestsNext').onclick=()=>{roomRequestPage++;renderRoomRequests();};
function setRoomPrivacy(value){
 roomPrivacy=value==='private'?'private':'public';try{localStorage.setItem(roomAccessStorage,roomPrivacy);}catch(error){}
 if(roomPrivacy==='public')for(const connection of [...roomPending.keys()])roomResolveRequest(connection,true);
 ROOMS.sig='';if(ONL.role==='host')roomsPublish(true);renderRoomRequests();
}
document.getElementById('roomPrivacy').onchange=event=>setRoomPrivacy(event.target.value);
const roomOriginalHello=netHello;
// The original admission path calls netSeat immediately before every context
// creation attempt, including retries after model loading. Scope the guard to
// this exact approved hello so public admission and normal seating stay intact.
const roomOriginalSeat=netSeat;
netSeat=function(hello){
 const approval=roomApprovalHellos.get(hello);
 if(approval){
  const sameRoom=ONL.role==='host'&&ONL.peer===approval.peer&&ONL.code===approval.code;
  if(!sameRoom||!approval.connection.open||(match.on&&!match.over)){
   roomStopApproval(approval.connection,sameRoom?'A match is in progress. Ask to join after it ends.':'The host closed or changed the room. Ask to join again.');
   return null;
  }
 }
 return roomOriginalSeat(hello);
};window.netSeat=netSeat;
netHello=function(connection,hello){
 if(ONL.role!=='host'||!SPLIT)return;
 if(!hello||typeof hello!=='object'||Array.isArray(hello)){roomRejectConnection(connection,'Invalid join request.');return;}
 if(ONL.server||ONL.conns.has(connection)||roomAdmitted.has(connection)||roomPrivacy!=='private')return roomOriginalHello(connection,roomApprovals.get(connection)?.hello||hello);
 if(netSeatOf(connection,hello)||netLostLately(connection)){roomAdmitted.add(connection);return roomOriginalHello(connection,hello);}   // let in before, and the link dropped: no need to ask again, and the robot still waits in the match
 if(hello.v!==NET_V||netFull(hello))return roomOriginalHello(connection,hello);   // refused there, with the reason (people watching do not count as drivers: counted here, a sixth person came in without being asked about)
 if(match.on&&!match.over){roomRejectConnection(connection,'A match is in progress. Ask to join after it ends.');return;}
 if(roomPending.has(connection)){roomSafeSend(connection,{t:'approval-wait',why:'Waiting for the host to approve your join request.'});return;}
 if(roomPending.size>=roomRequestLimit){roomRejectConnection(connection,'The host already has several join requests. Try again shortly.');return;}
 const name=String(hello.name||'Driver').replace(/[^A-Za-z0-9 _.\-]/g,'').replace(/\s+/g,' ').trim().slice(0,20)||'Driver';
 const request={id:++roomRequestSerial,hello:{...hello,name},name,watch:!!hello.watch,peer:ONL.peer,code:ONL.code,timer:null};roomPending.set(connection,request);
 request.timer=setTimeout(()=>{if(roomPending.get(connection)!==request)return;roomRemoveRequest(connection);roomRejectConnection(connection,'Your join request expired. Ask the host, then try again.');},roomRequestLifetime);
 const removeClosed=()=>{roomForgetApproval(connection);roomAdmitted.delete(connection);roomRemoveRequest(connection);};
 connection.on?.('close',removeClosed);connection.on?.('error',removeClosed);
 roomSafeSend(connection,{t:'approval-wait',why:'Waiting for the host to approve your join request.'});renderRoomRequests();
 if(typeof toast==='function')toast(name+' asked to '+(request.watch?'watch':'join')+' your room.');
};window.netHello=netHello;
// Pending links have neither a driver context nor robot-transfer authorization.
const roomOriginalHostData=netHostData;
netHostData=function(connection,data){if(roomPending.has(connection)&&data?.t!=='hello')return;if(!ONL.server&&!ONL.conns.has(connection)&&!roomAdmitted.has(connection)&&roomPrivacy==='private'&&data?.t!=='hello')return;return roomOriginalHostData(connection,data);};window.netHostData=netHostData;
const roomOriginalClientData=netClientData;
netClientData=function(data,...args){if(data?.t==='approval-wait'&&ONL.pend==='join'){netStage('approval',data.why||'Waiting for host approval…');return;}return roomOriginalClientData(data,...args);};window.netClientData=netClientData;
NET_LIM.approval=roomRequestLifetime+1000;NET_STUCK.approval='The host did not approve your request in time. Ask the host, then try again.';
const roomOriginalLeave=netLeave;
netLeave=function(...args){for(const connection of [...roomPending.keys()]){roomRemoveRequest(connection);roomRejectConnection(connection,'The host closed the room.');}for(const connection of [...roomApprovals.keys()])roomStopApproval(connection,'The host closed the room.');const result=roomOriginalLeave(...args);renderRoomRequests();return result;};window.netLeave=netLeave;
const roomOriginalUi=netUi;
netUi=function(...args){const result=roomOriginalUi(...args);renderRoomRequests();return result;};window.netUi=netUi;
// Keep the existing public heartbeat cadence; private rooms never publish a directory entry.
roomsPublish=function(force){
 if(ONL.role!=='host'||!ONL.code)return;
 if((!ONL.server&&roomPrivacy==='private')||!roomsPubOn()){if(ROOMS.listed)roomsUnlist(ONL.code);return;}
 const code=ONL.code,ws=ONL.server&&ONL.server.ws||undefined,drivers=netRosterNow().length,signature=[code,S.driverName,drivers,match.on,roomPrivacy,ws].join('|'),now=performance.now();
 if(!force&&(signature===ROOMS.sig?now-ROOMS.pubT<60000:now-ROOMS.pubT<10000))return;
 ROOMS.sig=signature;ROOMS.pubT=now;
 fetch(ROOMS_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,host:S.driverName||'Host',drivers,robot:S.robot,match:!!match.on,privacy:'public',key:roomsKey(),ws})}).then(response=>{if(response.ok&&(ONL.role!=='host'||ONL.code!==code||(!ONL.server&&roomPrivacy==='private')||!roomsPubOn())){roomsUnlist(code);return;}ROOMS.listed=response.ok;}).catch(()=>{});
};window.roomsPublish=roomsPublish;
window.RoomAccess={setVisibility:setRoomPrivacy,setPrivacy:setRoomPrivacy,get privacy(){return roomPrivacy;},get pendingCount(){return roomPending.size;},openRequests:openRoomRequests};
renderRoomRequests();
