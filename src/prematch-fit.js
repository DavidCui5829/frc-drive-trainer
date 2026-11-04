/* Compact pre-match views switch sections instead of making the driver scroll. */
const fitScreens=['single','multi','online'];
const chaseLabel=document.querySelector('#scr-multi .keyt tr:last-child td:first-child');
if(chaseLabel){chaseLabel.title=chaseLabel.textContent;chaseLabel.textContent='Chase flip';}
for(const key of fitScreens){
  const screen=document.getElementById('scr-'+key),tabs=document.createElement('nav');
  tabs.className='fit-tabs';tabs.setAttribute('aria-label','Setup sections');
  const names=key==='single'?['Robot & match','Field & position']:key==='multi'?['Players','Field & position','Inputs']:['Room & robot','Field','Rooms','Network'];
  names.forEach((name,index)=>{const b=document.createElement('button');b.textContent=name;b.type='button';b.dataset.fit=String(index);b.setAttribute('aria-pressed',String(index===0));b.onclick=()=>setFitSection(key,index);tabs.appendChild(b);});
  screen.querySelector('.elastic-tabs').after(tabs);screen.dataset.fit='0';
}
const onlineBody=document.querySelector('#scr-online>.msingle');
for(const [id,child] of [['onRoomsPane','netRoomsBox'],['onNetworkPane','netChkBox']]){
  const pane=document.createElement('div');pane.id=id;pane.className='online-extra-pane';pane.appendChild(document.getElementById(child));onlineBody.appendChild(pane);
}
const roomsPager=document.createElement('nav');roomsPager.className='rooms-pager';roomsPager.setAttribute('aria-label','Room pages');
roomsPager.innerHTML='<button type="button" class="mbtn" data-page="-1">Previous rooms</button><span></span><button type="button" class="mbtn" data-page="1">Next rooms</button>';
document.getElementById('netRoomsBox').appendChild(roomsPager);let roomsPage=0;
function pageRooms(){
  const list=document.getElementById('netRooms'),items=[...list.children],count=Math.max(1,Math.ceil(items.length/3));roomsPage=Math.min(Math.max(0,roomsPage),count-1);
  items.forEach((item,i)=>item.hidden=Math.floor(i/3)!==roomsPage);
  roomsPager.hidden=count===1;roomsPager.querySelector('span').textContent=(roomsPage+1)+' / '+count;
  roomsPager.querySelector('[data-page="-1"]').disabled=roomsPage===0;roomsPager.querySelector('[data-page="1"]').disabled=roomsPage===count-1;
}
roomsPager.querySelectorAll('button').forEach(b=>b.onclick=()=>{roomsPage+=+b.dataset.page;pageRooms();});
new MutationObserver(pageRooms).observe(document.getElementById('netRooms'),{childList:true});pageRooms();
function setFitSection(key,index){
  const screen=document.getElementById('scr-'+key);screen.dataset.fit=String(index);
  screen.querySelectorAll('.fit-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.fit===index)));
  if(key==='single'||key==='online'||key==='multi')setTimeout(drawStart,0);
}
function revealFitControl(el){
  if(!el)return;const screen=el.closest('.elastic-screen');if(!screen)return;
  const key=screen.id.slice(4),compact=innerWidth<1100||innerHeight<780;
  if(!compact)return;
  const section=key==='single'?(el.closest('#spStartSlot')?1:0):key==='multi'?(el.closest('#mpStartSlot')?1:el.closest('.mpctl')?2:0):(el.closest('#onStartSlot')?1:0);
  setFitSection(key,section);
}
document.addEventListener('focusin',event=>revealFitControl(event.target));
const fitNav=nav;nav=function(screen,push){fitNav(screen,push);if(fitScreens.includes(mScreen)){setFitSection(mScreen,0);document.getElementById('menu').scrollTop=0;}};window.nav=nav;
