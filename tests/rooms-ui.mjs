// Built app: real room-admission wrappers and original host/robot context creation.
// API and Peer transport are bounded fixtures; no public service writes or remote peers.
import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const vendor=fileURLToPath(new URL('./vendor/',import.meta.url)),out=path.resolve('dist/ui-review');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});const errors=[];page.on('pageerror',error=>errors.push(error.message));
const directory=[{code:'ABCD',host:'Public host',drivers:1,max:6,privacy:'public',robot:'5829'},{code:'EFGH',host:'Private host',drivers:2,max:6,privacy:'private',robot:'9995'},{code:'IJKL',host:'Full host',drivers:6,max:6,privacy:'public'},{code:'MNOP',host:'Legacy host',drivers:1,max:6},{code:'QRST',host:'In-match host',drivers:2,max:6,privacy:'private',match:true}];
let apiUnavailable=false;const publications=[];
await page.route('**/*',route=>{
 const request=route.request(),url=request.url(),name=url.split('/').pop();
 if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:path.join(vendor,name),contentType:'application/javascript'});
 if(url.includes('/api/rooms')){
  if(request.method()==='POST'){publications.push(JSON.parse(request.postData()));return route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});}
  if(request.method()==='DELETE')return route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});
  return route.fulfill({status:apiUnavailable?503:200,contentType:'application/json',body:JSON.stringify(apiUnavailable?{error:'unavailable'}:{rooms:directory})});
 }
 if(url.startsWith('http://127.0.0.1:5829')||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();return route.abort();
});
await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,quality:'low',arena:false,askedName:true,driverName:'Host'})));
try{
 await page.goto('http://127.0.0.1:5829',{waitUntil:'domcontentloaded',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:200000});
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;window.__noReload=1;nav('rooms',false);});
 await page.waitForFunction(()=>document.getElementById('roomBrowserStatus').textContent.includes('available'));
 assert.equal(await page.evaluate(()=>mScreen),'online-menu','Legacy rooms route opens the combined Online card');
 assert.equal(await page.locator('#roomDirectory [role=tab],#roomDirectory [data-access]').count(),0,'No room filter tabs');
 assert.equal(await page.locator('#onlineBrowse').count(),0,'No separate Browse rooms action');
 assert.ok(await page.locator('#scr-online-menu #roomDirectory').isVisible(),'Live rooms are inside the Online card');
 await page.locator('#onlineDriverName').fill('Driver <script>');await page.locator('#onlineDriverName').blur();assert.equal(await page.evaluate(()=>S.driverName),'Driver script','Inline driver name uses existing sanitization and persistence');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('drivetrainer5829')).driverName),'Driver script');
 assert.equal(await page.locator('#onlineDriverName').getAttribute('maxlength'),'20');
 assert.deepEqual(await page.locator('.room-browser-group h3').allTextContents(),['Public rooms']);
 assert.equal(await page.locator('[data-room-code=ABCD]').textContent(),'Join');assert.equal(await page.locator('[data-room-code=EFGH]').count(),0,'Private room is absent even when older services return it');
 assert.doesNotMatch(await page.locator('#roomDirectory').innerText(),/Private host|In-match host|Private rooms|EFGH|QRST/,'No private names, codes or group are exposed');
 assert.match(await page.locator('#roomBrowserStatus').textContent(),/^3 rooms available/,'Private rooms do not contribute to the count');
 assert.equal(await page.locator('#roomBrowserList [data-room-code]').count(),1,'First page shows one complete public row');
 const seenRooms=new Set(await page.locator('#roomBrowserList [data-room-code]').evaluateAll(buttons=>buttons.map(button=>button.dataset.roomCode)));
 await page.locator('#roomBrowserNext').click();
 assert.ok(await page.locator('[data-room-code=IJKL]').isDisabled(),'Full public room remains disabled on its page');assert.equal(await page.locator('[data-room-code=QRST]').count(),0,'In-match private rooms are also absent');
 for(const code of await page.locator('#roomBrowserList [data-room-code]').evaluateAll(buttons=>buttons.map(button=>button.dataset.roomCode)))seenRooms.add(code);
 await page.locator('#roomBrowserNext').click();
 assert.equal(await page.locator('[data-room-code=MNOP]').textContent(),'Join','Legacy public room is reachable on the final page');
 seenRooms.add('MNOP');assert.ok(await page.locator('#roomBrowserNext').isDisabled(),'Final page disables Next');
 assert.deepEqual([...seenRooms].sort(),directory.filter(room=>room.privacy!=='private').map(room=>room.code).sort(),'Pagination reaches every public room');
 await page.locator('#roomBrowserPrevious').click();await page.locator('#roomBrowserPrevious').click();
 assert.ok(await page.locator('#roomBrowserPrevious').isDisabled(),'Previous returns to first page');
 assert.equal(await page.locator('[data-room-code=ABCD]').textContent(),'Join');assert.equal(await page.locator('[data-room-code=EFGH]').count(),0,'Private room is absent even when older services return it');
 await page.locator('[data-room-code=ABCD]').focus();await page.evaluate(()=>document.getElementById('roomBrowserRefresh').click());
 await page.waitForFunction(()=>!document.getElementById('roomBrowserRefresh').disabled);assert.equal(await page.evaluate(()=>document.activeElement.dataset.roomCode),'ABCD','Refresh retains focused room action');
 for(const [width,height,label] of [[1440,960,'desktop'],[1366,768,'short-desktop'],[390,844,'mobile']]){
  await page.setViewportSize({width,height});const rect=await page.locator('#scr-online-menu').boundingBox(),header=await page.locator('.home-header').boundingBox();assert.ok(rect.width<=440&&rect.x>=0&&rect.y>=Math.max(0,header.y+header.height+16)-1&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height,'Combined Online card stays below home header and within '+label);
  const card=await page.locator('#scr-online-menu').evaluate(element=>({height:element.clientHeight,content:[...element.children].reduce((sum,child)=>sum+child.getBoundingClientRect().height,0),minimum:getComputedStyle(element).minHeight}));assert.equal(card.minimum,'0px');assert.ok(card.height<=card.content+18,'Online card follows content without empty minimum-height space');assert.ok(rect.height<=640+1,'Online card respects its bounded content height while keeping square code cells');
  const list=await page.locator('#roomBrowserList').boundingBox();assert.ok(list.height<=221,'Only room list is bounded to 220px');
  const rows=await page.locator('#roomBrowserList [data-room-code]').evaluateAll(buttons=>buttons.map(button=>{const row=button.closest('.room-browser-row').getBoundingClientRect(),action=button.getBoundingClientRect();return {top:row.top,bottom:row.bottom,actionTop:action.top,actionBottom:action.bottom};}));
  assert.equal(rows.length,1,'The public row remains complete on '+label);for(const row of rows){assert.ok(row.top>=list.y-1&&row.bottom<=list.y+list.height+1,'Complete room row stays above pager at '+label);assert.ok(row.actionTop>=list.y-1&&row.actionBottom<=list.y+list.height+1,'Join buttons are never partially clipped at '+label);}
  const driver=await page.locator('#onlineDriverName').boundingBox(),host=await page.locator('#onlineHostPrivate').boundingBox(),code=await page.locator('#netCodeIn').boundingBox(),footer=await page.locator('#scr-online-menu .multiplayer-entry-footer').boundingBox();for(const control of [driver,host,code,footer])assert.ok(control.y>=rect.y&&control.y+control.height<=rect.y+rect.height+1,'Connection control stays visible at '+label);
  await page.locator('#roomBrowserRefresh').click();await page.waitForFunction(()=>!document.getElementById('roomBrowserRefresh').disabled);assert.match(await page.locator('#roomBrowserStatus').textContent(),/available/,'Refresh is pointer reachable at '+label);
  assert.ok(await page.locator('.home-header').isVisible(),'Home identity remains visible');await page.screenshot({path:path.join(out,'rooms-'+label+'.png')});
 }
 await page.setViewportSize({width:1440,height:960});
 apiUnavailable=true;await page.locator('#roomBrowserRefresh').click();await page.waitForFunction(()=>document.getElementById('roomBrowserStatus').textContent.includes('unavailable'));assert.equal(await page.locator('#roomBrowserList [data-room-code]').count(),0,'Unavailable API does not pretend stale rooms can be joined');apiUnavailable=false;
 await page.evaluate(()=>{
  const nativeTimeout=window.setTimeout;window.__privateExpiry=[];window.setTimeout=(callback,delay,...args)=>{if(delay===90000)window.__privateExpiry.push(callback);return nativeTimeout(callback,delay,...args);};
  window.__makeRoomConn=()=>({open:true,messages:[],listeners:{},send(message){this.messages.push(message);},on(type,callback){(this.listeners[type]??=[]).push(callback);},close(){this.open=false;for(const callback of this.listeners.close||[])callback();}});
  window.__roomHello=name=>({...netInfo(),t:'hello',v:NET_V,name,alliance:'red',station:1});
  netBegin('host');ONL.code='ABCD';ONL.peer={};RoomAccess.setPrivacy('private');
  window.__approvalConn=__makeRoomConn();netHello(__approvalConn,__roomHello('Joiner'));nav('room-requests',false);
 });
 assert.ok(await page.locator('#netPub').isDisabled(),'Private rooms cannot enable listing');assert.equal(await page.locator('#netPub').isChecked(),false);
 assert.equal(await page.evaluate(()=>SPLIT.c.length),1,'Pending request has no driver context');assert.equal(await page.evaluate(()=>ONL.conns.size),0,'Pending link cannot receive snapshots');
 assert.equal(await page.evaluate(()=>RoomAccess.pendingCount),1);assert.ok(await page.locator('#roomRequestList').textContent().then(text=>text.includes('Joiner')));
 await page.locator('#roomRequestList button').first().focus();await page.evaluate(()=>netUi());assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Approve','Roster refresh retains approval focus');
 await page.evaluate(()=>netHostData(__approvalConn,{t:'robot',op:'need',key:'not-authorized'}));assert.ok(await page.evaluate(()=>!__approvalConn._roomAuthorized),'No robot-sharing authorization before approval');
 await page.locator('#roomRequestList button').first().click();await page.waitForFunction(()=>ONL.conns.has(__approvalConn),null,{timeout:45000});
 assert.equal(await page.evaluate(()=>SPLIT.c.length),2,'Approval invokes original host path and creates real robot context');assert.ok(await page.evaluate(()=>__approvalConn.messages.some(message=>message.t==='welcome')));
 // Hold the real original admission retry at its model-not-ready return, then
 // change match/session state before allowing its next context creation attempt.
 await page.evaluate(()=>{
  window.__originalRoomAddCtx=netAddCtx;window.__delayRoomContext=true;
  netAddCtx=function(info,id){if(__delayRoomContext&&['Delayed','Stale'].includes(info.name))return null;return __originalRoomAddCtx(info,id);};
  window.__delayedApproval=__makeRoomConn();netHello(__delayedApproval,__roomHello('Delayed'));
  document.querySelector('#roomRequestList button').onclick();
 });
 await page.waitForFunction(()=>__delayedApproval._adding===true,null,{timeout:45000});
 await page.evaluate(()=>{match.on=true;match.over=false;__delayRoomContext=false;});
 await page.waitForFunction(()=>!__delayedApproval.open,null,{timeout:5000});
 assert.equal(await page.evaluate(()=>SPLIT.c.length),2,'A match starting during model loading prevents late driver creation');
 assert.ok(await page.evaluate(()=>!__delayedApproval.messages.some(message=>message.t==='welcome')),'Delayed private admission never welcomes a driver mid-match');
 assert.match(await page.evaluate(()=>__delayedApproval.messages.find(message=>message.t==='bye').why),/match is in progress/);
 await page.evaluate(()=>{match.on=false;__delayRoomContext=true;window.__staleApproval=__makeRoomConn();netHello(__staleApproval,__roomHello('Stale'));document.querySelector('#roomRequestList button').onclick();});
 await page.waitForFunction(()=>__staleApproval._adding===true,null,{timeout:45000});
 await page.evaluate(()=>{window.__approvalPeer=ONL.peer;window.__approvalCode=ONL.code;ONL.peer={};ONL.code='WXYZ';__delayRoomContext=false;});
 await page.waitForFunction(()=>!__staleApproval.open,null,{timeout:5000});
 assert.equal(await page.evaluate(()=>SPLIT.c.length),2,'A stale approved connection cannot attach to a new host session');
 assert.ok(await page.evaluate(()=>!__staleApproval.messages.some(message=>message.t==='welcome')));
 assert.match(await page.evaluate(()=>__staleApproval.messages.find(message=>message.t==='bye').why),/closed or changed/);
 await page.evaluate(()=>{ONL.peer=__approvalPeer;ONL.code=__approvalCode;netAddCtx=__originalRoomAddCtx;});
 await page.evaluate(()=>{window.__deniedConn=__makeRoomConn();netHello(__deniedConn,__roomHello('Denied'));});
 await page.locator('#roomRequestList button').nth(1).click();assert.equal(await page.evaluate(()=>SPLIT.c.length),2,'Denial creates no driver');assert.match(await page.evaluate(()=>__deniedConn.messages.find(message=>message.t==='bye').why),/declined/);
 await page.evaluate(()=>{window.__expiredConn=__makeRoomConn();netHello(__expiredConn,__roomHello('Expired'));__privateExpiry.at(-1)();});assert.equal(await page.evaluate(()=>RoomAccess.pendingCount),0);assert.match(await page.evaluate(()=>__expiredConn.messages.find(message=>message.t==='bye').why),/expired/);
 await page.evaluate(()=>{window.__closedConn=__makeRoomConn();netHello(__closedConn,__roomHello('Closed'));__closedConn.close();});assert.equal(await page.evaluate(()=>RoomAccess.pendingCount),0,'Disconnected requests removed');
 await page.evaluate(()=>{window.__busyConn=__makeRoomConn();match.on=true;match.over=false;netHello(__busyConn,__roomHello('Busy'));match.on=false;});assert.equal(await page.evaluate(()=>RoomAccess.pendingCount),0);assert.match(await page.evaluate(()=>__busyConn.messages.find(message=>message.t==='bye').why),/match is in progress/);
 await page.evaluate(()=>{window.__waitingConn=__makeRoomConn();netHello(__waitingConn,__roomHello('Waiting'));match.on=true;match.over=false;document.querySelector('#roomRequestList button').onclick();match.on=false;});assert.equal(await page.evaluate(()=>SPLIT.c.length),2,'Approval rechecks match state at click');
 await page.evaluate(async()=>{window.__fullConn=__makeRoomConn();netHello(__fullConn,__roomHello('Full at approval'));const length=SPLIT.c.length;while(SPLIT.c.length<NET_MAX)SPLIT.c.push(SPLIT.c[0]);document.querySelector('#roomRequestList button').onclick();SPLIT.c.length=length;});
 assert.match(await page.evaluate(()=>__fullConn.messages.find(message=>message.t==='bye').why),/full/,'Original admission revalidates capacity at approval');
 await page.evaluate(()=>{window.__badConn=__makeRoomConn();netHello(__badConn,null);});assert.equal(await page.evaluate(()=>RoomAccess.pendingCount),0,'Malformed hello rejected');
 await page.evaluate(()=>{window.__queued=Array.from({length:7},(_,index)=>{const connection=__makeRoomConn();netHello(connection,__roomHello('Queued '+index));return connection;});});assert.equal(await page.evaluate(()=>RoomAccess.pendingCount),6);assert.match(await page.evaluate(()=>__queued[6].messages.find(message=>message.t==='bye').why),/several join requests/);
 await page.screenshot({path:path.join(out,'private-room-requests.png')});
 await page.evaluate(()=>netLeave(true));assert.equal(await page.evaluate(()=>RoomAccess.pendingCount),0,'Leaving clears every pending request');
 assert.ok(publications.every(body=>body.privacy!=='private'),'Private rooms never publish metadata to the directory');assert.deepEqual(errors,[]);
 console.log('ROOM UI + PRIVATE ADMISSION VERIFIED: public-only list without private metadata, unavailable state, focus retention, real original robot admission after approve, deny/timeout/disconnect/match/queue/leave guards. Peer transport/API are fixtures; remote reachability is not certified.');
}catch(error){
 await page.screenshot({path:path.join(out,'rooms-failure.png')}).catch(()=>{});
 const state=await page.evaluate(()=>Object.fromEntries(['scr-online-menu','roomDirectory','roomBrowserList','onlineDriverName','netCodeIn','netHost','onlineHostPrivate'].map(id=>{const node=document.getElementById(id);return [id,{rect:node.getBoundingClientRect().toJSON(),scrollHeight:node.scrollHeight,clientHeight:node.clientHeight}];}))).catch(()=>({}));
 fs.writeFileSync(path.join(out,'rooms-failure.json'),JSON.stringify(state,null,2));throw error;
}finally{await browser.close();}
