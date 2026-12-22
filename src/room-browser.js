/* Compact, live room directory. No fabricated rooms or admission results. */
const roomBrowser=document.createElement('section');roomBrowser.id='roomDirectory';roomBrowser.className='inline-room-directory';
roomBrowser.innerHTML='<header class="room-directory-heading"><div class="room-directory-title"><h3>Rooms</h3><div id="roomBrowserStatus" role="status"></div></div><button type="button" id="roomBrowserRefresh" aria-label="Refresh rooms" title="Refresh rooms"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 4v7h-7M20 11a8 8 0 1 0-2 6"/></svg></button></header><div id="roomBrowserList" class="room-card-list"></div><nav class="room-directory-pages" aria-label="Room pages"><span id="roomBrowserPage"></span><button type="button" id="roomBrowserPrevious" aria-label="Previous room page">Previous</button><button type="button" id="roomBrowserNext" aria-label="Next room page">Next</button></nav>';
document.querySelector('#scr-online-menu .multiplayer-entry-body').prepend(roomBrowser);
const roomBrowserGroupSize=1000;   // every room at once in the scrolling list (one per page, with Previous / Next, was tiring with several rooms)
const publicDirectoryRooms=rooms=>(Array.isArray(rooms)?rooms:[]).filter(room=>room.privacy!=='private');
let roomBrowserPage=0,roomBrowserLoading=false,roomBrowserRefreshAt=0;
function roomBrowserJoin(code){
 if(window.MultiplayerUI?.openSetup)window.MultiplayerUI.openSetup();else nav('online');
 document.getElementById('netCodeIn').value=code;netJoin(code);
}
function renderRoomBrowser(){
 const focusedRoom=document.activeElement?.dataset?.roomCode;
 const onlineCard=document.getElementById('scr-online-menu'),before=onlineCard?.offsetParent?onlineCard.getBoundingClientRect():null;
 const all=publicDirectoryRooms(ROOMS.list),groups=[all];
 const pages=Math.max(1,...groups.map(group=>Math.ceil(group.length/roomBrowserGroupSize)));roomBrowserPage=Math.max(0,Math.min(roomBrowserPage,pages-1));
 const status=document.getElementById('roomBrowserStatus'),list=document.getElementById('roomBrowserList');list.replaceChildren();
 status.textContent=roomBrowserLoading?'Looking for rooms…':ROOMS.err?'Room list unavailable. Try again, or join with a room code.':all.length?all.length+' room'+(all.length===1?'':'s')+' available.':'';
 document.getElementById('roomBrowserRefresh').disabled=roomBrowserLoading;
 // Failed refreshes do not show stale Join buttons as if the listing were current.
 if(!roomBrowserLoading&&!ROOMS.err){
  for(const group of groups){
   const section=document.createElement('section'),heading=document.createElement('h3'),rows=document.createElement('div');
   section.className='room-browser-group';heading.textContent='Public rooms';rows.setAttribute('role','list');section.append(heading,rows);list.appendChild(section);
   const current=group.slice(roomBrowserPage*roomBrowserGroupSize,(roomBrowserPage+1)*roomBrowserGroupSize);
   for(const room of current){
    const code=String(room.code||'');if(!/^[A-Z]{4}$/.test(code))continue;
    const full=Number(room.drivers)>=Number(room.max||6),running=!!room.match,watch=!!ONL.wantWatch;   // someone watching needs no driver station
    const row=document.createElement('div');row.className='room-browser-row';row.setAttribute('role','listitem');
    const information=document.createElement('div'),name=document.createElement('b'),description=document.createElement('small');
    name.textContent=String(room.host||'Host').slice(0,40);
    description.textContent=code+' · '+Number(room.drivers??1)+'/'+Number(room.max||6)+' drivers'+(room.ws?' · Server room':'')+(running?' · Match running':'');
    information.append(name,description);const join=document.createElement('button');join.type='button';join.dataset.roomCode=code;
    join.textContent=watch?'Watch':full?'Full':'Join';join.disabled=full&&!watch;
    join.onclick=()=>roomBrowserJoin(code);row.append(information,join);rows.appendChild(row);
   }
   if(!current.length){const empty=document.createElement('p');empty.className='room-empty';empty.textContent=group.length?'No more rooms on this page.':'No public rooms right now.';rows.appendChild(empty);}
  }
 }
 document.getElementById('roomBrowserPage').textContent=(roomBrowserPage+1)+' / '+pages;
 document.getElementById('roomBrowserPrevious').disabled=roomBrowserLoading||roomBrowserPage===0;document.getElementById('roomBrowserNext').disabled=roomBrowserLoading||roomBrowserPage===pages-1;
 roomBrowser.querySelector('.room-directory-pages').hidden=pages<=1||roomBrowserLoading||ROOMS.err;
 if(focusedRoom&&!roomBrowserLoading){const button=[...list.querySelectorAll('[data-room-code]')].find(item=>item.dataset.roomCode===focusedRoom&&!item.disabled);(button||document.getElementById('roomBrowserRefresh')).focus({preventScroll:true});}
 if(before&&window.MultiplayerUI?.animateCard)window.MultiplayerUI.animateCard(before,onlineCard);
}
async function refreshRoomBrowser(){
 if(roomBrowserLoading)return;roomBrowserRefreshAt=Date.now();const focusedRoom=document.activeElement?.dataset?.roomCode;roomBrowserLoading=true;renderRoomBrowser();const sequence=++ROOMS.seq;
 /* a filtered network can hold a request open for minutes: the list said "Looking for rooms…" with its refresh button off all that time */
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),12000);
 try{const response=await fetch(ROOMS_URL,{cache:'no-store',signal:stop.signal});if(!response.ok)throw Error('Room directory unavailable');const result=await response.json();if(sequence!==ROOMS.seq)return;ROOMS.list=publicDirectoryRooms(result.rooms);ROOMS.at=Date.now();ROOMS.err=false;}
 catch(error){if(sequence===ROOMS.seq){ROOMS.err=true;ROOMS.list=null;}}
 finally{clearTimeout(timer);roomBrowserLoading=false;renderRoomBrowser();if(focusedRoom&&mScreen==='online-menu'&&document.activeElement===document.body){const button=[...roomBrowser.querySelectorAll('[data-room-code]')].find(item=>item.dataset.roomCode===focusedRoom&&!item.disabled);(button||document.getElementById('roomBrowserRefresh')).focus({preventScroll:true});}}
}
document.getElementById('roomBrowserRefresh').onclick=refreshRoomBrowser;
document.getElementById('roomBrowserPrevious').onclick=()=>{roomBrowserPage--;renderRoomBrowser();};document.getElementById('roomBrowserNext').onclick=()=>{roomBrowserPage++;renderRoomBrowser();};
// Filter before the legacy renderer too, including data returned by older directory services.
const roomBrowserOriginalUi=roomsUi;
roomsUi=function(){if(Array.isArray(ROOMS.list))ROOMS.list=publicDirectoryRooms(ROOMS.list);roomBrowserOriginalUi();if(mScreen==='online-menu')renderRoomBrowser();};window.roomsUi=roomsUi;
const roomBrowserOriginalNav=nav;
nav=function(screen,push){if(screen==='rooms'){screen='online-menu';push=false;}roomBrowserOriginalNav(screen,push);if(mScreen==='online-menu')refreshRoomBrowser();};window.nav=nav;
// The modern core polls its original Online screen; this card is a separate route.
// Keep its directory live at the same cadence, with no polling during gameplay.
setInterval(()=>{if(menuOpen&&mScreen==='online-menu'&&!netLive()&&!ONL.pend&&!roomBrowserLoading&&Date.now()-roomBrowserRefreshAt>=15000)refreshRoomBrowser();},5000);
window.RoomBrowser={refresh:refreshRoomBrowser,render:renderRoomBrowser,mount(target){target.prepend(roomBrowser);},get element(){return roomBrowser;}};
renderRoomBrowser();
