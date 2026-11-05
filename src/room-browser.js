/* Compact, live room directory. No fabricated rooms or admission results. */
const roomBrowser=document.createElement('section');roomBrowser.id='roomDirectory';roomBrowser.className='inline-room-directory';
roomBrowser.innerHTML='<header class="room-directory-heading"><div class="room-directory-title"><h3>Rooms</h3><div id="roomBrowserStatus" role="status"></div></div><button type="button" id="roomBrowserRefresh" aria-label="Refresh rooms" title="Refresh rooms"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 4v7h-7M20 11a8 8 0 1 0-2 6"/></svg></button></header><div id="roomBrowserList" class="room-card-list"></div><nav class="room-directory-pages" aria-label="Room pages"><span id="roomBrowserPage"></span><button type="button" id="roomBrowserPrevious" aria-label="Previous room page">Previous</button><button type="button" id="roomBrowserNext" aria-label="Next room page">Next</button></nav>';
document.querySelector('#scr-online-menu .multiplayer-entry-body').prepend(roomBrowser);
const roomBrowserGroupSize=1;
let roomBrowserPage=0,roomBrowserLoading=false;
function roomBrowserJoin(code){
 if(window.MultiplayerUI?.openSetup)window.MultiplayerUI.openSetup();else nav('online');
 document.getElementById('netCodeIn').value=code;netJoin(code);
}
function renderRoomBrowser(){
 const focusedRoom=document.activeElement?.dataset?.roomCode;
 const onlineCard=document.getElementById('scr-online-menu'),before=onlineCard?.offsetParent?onlineCard.getBoundingClientRect():null;
 const all=Array.isArray(ROOMS.list)?ROOMS.list:[],groups=[all.filter(room=>room.privacy!=='private'),all.filter(room=>room.privacy==='private')];
 const pages=Math.max(1,...groups.map(group=>Math.ceil(group.length/roomBrowserGroupSize)));roomBrowserPage=Math.max(0,Math.min(roomBrowserPage,pages-1));
 const status=document.getElementById('roomBrowserStatus'),list=document.getElementById('roomBrowserList');list.replaceChildren();
 status.textContent=roomBrowserLoading?'Looking for rooms…':ROOMS.err?'Room list unavailable. Try again, or join with a room code.':all.length?all.length+' room'+(all.length===1?'':'s')+' available.':'';
 document.getElementById('roomBrowserRefresh').disabled=roomBrowserLoading;
 // Failed refreshes do not show stale Join/Ask buttons as if the listing were current.
 if(!roomBrowserLoading&&!ROOMS.err){
  for(const [index,group] of groups.entries()){
   const section=document.createElement('section'),heading=document.createElement('h3'),rows=document.createElement('div');
   section.className='room-browser-group';heading.textContent=index?'Private rooms':'Public rooms';rows.setAttribute('role','list');section.append(heading,rows);list.appendChild(section);
   const current=group.slice(roomBrowserPage*roomBrowserGroupSize,(roomBrowserPage+1)*roomBrowserGroupSize);
   for(const room of current){
    const code=String(room.code||'');if(!/^[A-Z]{4}$/.test(code))continue;
    const privateRoom=index===1,full=Number(room.drivers)>=Number(room.max||6),running=!!room.match;
    const row=document.createElement('div');row.className='room-browser-row';row.setAttribute('role','listitem');
    const information=document.createElement('div'),name=document.createElement('b'),description=document.createElement('small');
    name.textContent=String(room.host||'Host').slice(0,40);
    description.textContent=(privateRoom?'Host approval required':code)+' · '+Number(room.drivers||1)+'/'+Number(room.max||6)+' drivers'+(running?' · Match running':'');
    information.append(name,description);const join=document.createElement('button');join.type='button';join.dataset.roomCode=code;
    join.textContent=full?'Full':privateRoom?(running?'In match':'Ask to join'):'Join';join.disabled=full||(privateRoom&&running);
    join.onclick=()=>roomBrowserJoin(code);row.append(information,join);rows.appendChild(row);
   }
   if(!current.length){const empty=document.createElement('p');empty.className='room-empty';empty.textContent=group.length?'No more rooms on this page.':'No '+(index?'private':'public')+' rooms right now.';rows.appendChild(empty);}
  }
 }
 document.getElementById('roomBrowserPage').textContent=(roomBrowserPage+1)+' / '+pages;
 document.getElementById('roomBrowserPrevious').disabled=roomBrowserLoading||roomBrowserPage===0;document.getElementById('roomBrowserNext').disabled=roomBrowserLoading||roomBrowserPage===pages-1;
 roomBrowser.querySelector('.room-directory-pages').hidden=pages<=1||roomBrowserLoading||ROOMS.err;
 if(focusedRoom&&!roomBrowserLoading){const button=[...list.querySelectorAll('[data-room-code]')].find(item=>item.dataset.roomCode===focusedRoom&&!item.disabled);(button||document.getElementById('roomBrowserRefresh')).focus({preventScroll:true});}
 if(before&&window.MultiplayerUI?.animateCard)window.MultiplayerUI.animateCard(before,onlineCard);
}
async function refreshRoomBrowser(){
 if(roomBrowserLoading)return;const focusedRoom=document.activeElement?.dataset?.roomCode;roomBrowserLoading=true;renderRoomBrowser();const sequence=++ROOMS.seq;
 try{const response=await fetch(ROOMS_URL,{cache:'no-store'});if(!response.ok)throw Error('Room directory unavailable');const result=await response.json();if(sequence!==ROOMS.seq)return;ROOMS.list=Array.isArray(result.rooms)?result.rooms:[];ROOMS.err=false;}
 catch(error){if(sequence===ROOMS.seq){ROOMS.err=true;ROOMS.list=null;}}
 finally{roomBrowserLoading=false;renderRoomBrowser();if(focusedRoom&&mScreen==='online-menu'&&document.activeElement===document.body){const button=[...roomBrowser.querySelectorAll('[data-room-code]')].find(item=>item.dataset.roomCode===focusedRoom&&!item.disabled);(button||document.getElementById('roomBrowserRefresh')).focus({preventScroll:true});}}
}
document.getElementById('roomBrowserRefresh').onclick=refreshRoomBrowser;
document.getElementById('roomBrowserPrevious').onclick=()=>{roomBrowserPage--;renderRoomBrowser();};document.getElementById('roomBrowserNext').onclick=()=>{roomBrowserPage++;renderRoomBrowser();};
// Keep the legacy detailed directory honest too: private rooms use the same gated handshake.
const roomBrowserOriginalUi=roomsUi;
roomsUi=function(){roomBrowserOriginalUi();document.querySelectorAll('#netRooms button[data-code]').forEach(button=>{const room=(ROOMS.list||[]).find(item=>item.code===button.dataset.code);if(room?.privacy==='private'&&!button.disabled){button.textContent=room.match?'In match':'Ask to join';button.disabled=!!room.match;}});if(mScreen==='online-menu')renderRoomBrowser();};window.roomsUi=roomsUi;
const roomBrowserOriginalNav=nav;
nav=function(screen,push){if(screen==='rooms'){screen='online-menu';push=false;}roomBrowserOriginalNav(screen,push);if(mScreen==='online-menu')refreshRoomBrowser();};window.nav=nav;
window.RoomBrowser={refresh:refreshRoomBrowser,mount(target){target.prepend(roomBrowser);},get element(){return roomBrowser;}};
renderRoomBrowser();
