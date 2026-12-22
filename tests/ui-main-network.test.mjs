// Actual UI wrappers + main connection selection with local clocks/transports only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {performance} from 'node:perf_hooks';
const read=file=>fs.readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const main=read('sim_src.html'),menu=read('multiplayer-menu.js'),access=read('room-access.js'),directory=read('room-browser.js');
function section(src,start,end){const a=src.indexOf(start),b=src.indexOf(end,a);assert.ok(a>=0&&b>a,start);return src.slice(a,b);}
const drain=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
const server={code:'TEST',ws:'https://relay.invalid',drivers:0,max:6,match:false};
const began=performance.now();
// Invoke the real home action, then main's real server-selection function.
for(const [visibility,mode,available,blocked] of [['public','online',true,false],['private','online',true,false],['private','lan',true,false],['public','online',false,false],['public','online',true,true]]){
 const listing={checked:true,dispatchEvent(){}};const calls={auto:0,browser:0,ws:[],peer:[],setup:0};
 const context={ONL:{},ROOMS:{list:available?[server]:[],at:100000},ROOMS_URL:'/api/rooms',Date:{now:()=>100000},Event:class{},document:{getElementById:()=>listing},
 netLive:()=>false,roomsPubOn:()=>listing.checked,srvP2PRecent:()=>blocked,chooseMultiplayerVisibility:v=>assert.equal(v,visibility),openMultiplayerSetup:()=>calls.setup++,
 netWatchSet(){},performance,clearTimeout(){},netHost:()=>calls.browser++,netJoinWs:(...args)=>calls.ws.push(args),netJoin:(...args)=>calls.peer.push(args),netSay(){},netStage(){},netUi(){},roomsUi(){},setTimeout(){},
 fetch:async()=>({ok:true,json:async()=>({rooms:[]})})};
 vm.createContext(context);vm.runInContext(section(main,'function netHostAuto(){','// ---- joining a server room'),context);
 const original=context.netHostAuto;context.netHostAuto=()=>{calls.auto++;return original();};
 vm.runInContext(section(menu,'function hostFromMultiplayerMenu(','function joinFromMultiplayerMenu('),context);
 context.hostFromMultiplayerMenu(visibility,mode);await drain();assert.equal(calls.setup,1);
 const automatic=visibility==='public'&&mode!=='lan';assert.equal(calls.auto,automatic?1:0);assert.equal(listing.checked,automatic);
 if(automatic&&available){assert.equal(calls.browser,0);assert.equal(calls.ws.length,blocked?0:1);assert.equal(calls.peer.length,blocked?1:0);assert.equal(context.ONL.autoHost,true);}
 else assert.equal(calls.browser,1,'private/LAN and unavailable-server fallback retain browser hosting');
}
// A refreshed UI directory must keep the ws field for main's netServerFor and
// its exact refresh time, so clicking Join and Host reuse the same current list.
{
 const context={ROOMS:{seq:0},ROOMS_URL:'/api/rooms',Date:{now:()=>150000},document:{activeElement:null,getElementById:()=>({}),body:{}},roomBrowserLoading:false,mScreen:'online-menu',AbortController,setTimeout,clearTimeout,
 publicDirectoryRooms:rooms=>rooms.filter(room=>room.privacy!=='private'),renderRoomBrowser(){},fetch:async()=>({ok:true,json:async()=>({rooms:[server,{code:'HIDE',privacy:'private'}]})})};
 vm.createContext(context);vm.runInContext(section(directory,'async function refreshRoomBrowser(){',"document.getElementById('roomBrowserRefresh').onclick"),context);
 await context.refreshRoomBrowser();assert.equal(context.ROOMS.at,150000);assert.equal(context.ROOMS.list.length,1);assert.equal(context.ROOMS.list[0].ws,server.ws);assert.equal(context.ROOMS.list[0].drivers,0);
 vm.runInContext(section(main,'function netServerFor(','function netJoinWs('),context);context.ONL={};assert.equal(context.netServerFor('TEST'),server.ws);
}
// Execute the actual publication path; private browser rooms stay unlisted,
// dedicated rooms keep their endpoint even with a persisted private preference.
{
 const posts=[],pending=[],removed=[];const context={ONL:{role:'host',code:'TEST'},ROOMS:{listed:false,sig:'',pubT:0},roomPrivacy:'private',roomsPubOn:()=>true,
 roomsUnlist:code=>{removed.push(code);context.ROOMS.listed=false;},netRosterNow:()=>[],S:{driverName:'Host',robot:'5829'},match:{on:false},performance:{now:()=>100000},roomsKey:()=> 'fixture-key',ROOMS_URL:'/api/rooms',
 fetch:(_url,options)=>{posts.push(JSON.parse(options.body));return new Promise(resolve=>pending.push(resolve));}};context.window=context;
 vm.createContext(context);vm.runInContext(section(access,'roomsPublish=function(force){','window.RoomAccess='),context);
 context.roomsPublish(true);assert.equal(posts.length,0);
 context.ONL.server={ws:server.ws};context.roomsPublish(true);assert.equal(posts.length,1);assert.equal(posts[0].ws,server.ws);assert.equal(posts[0].drivers,0);assert.equal(posts[0].privacy,'public');pending.shift()({ok:true});await drain();assert.equal(context.ROOMS.listed,true);
 delete context.ONL.server;context.roomsPublish(true);assert.equal(posts.length,1);assert.deepEqual(removed,['TEST']);
 context.roomPrivacy='public';context.roomsPublish(true);assert.equal(posts.length,2);assert.equal(posts[1].ws,undefined);context.roomPrivacy='private';pending.shift()({ok:true});await drain();assert.equal(context.ROOMS.listed,false);assert.deepEqual(removed,['TEST','TEST']);
}
// A headless server has nobody to approve requests. Its normal capacity/version
// admission path remains authoritative regardless of a saved UI preference.
{
 let originalCalls=0;const context={ONL:{role:'host',server:{ws:server.ws},conns:new Map()},SPLIT:{c:[{ghost:true}]},roomPrivacy:'private',roomAdmitted:new WeakSet(),roomApprovals:new Map(),
 roomOriginalHello:()=>originalCalls++,roomRejectConnection:()=>assert.fail('valid server hello must reach core admission')};context.window=context;
 vm.createContext(context);vm.runInContext(section(access,'netHello=function(connection,hello){','// Pending links have neither'),context);
 context.netHello({open:true},{v:1,name:'Driver'});assert.equal(originalCalls,1);
}
// Both native and overlay controls still feed the existing code-lookup/join path;
// no UI transport implementation can skip cancellation/retry/fallback safeguards.
{
 const calls=[];const context={window:{MultiplayerUI:{openSetup:()=>calls.push('setup')}},document:{getElementById:()=>({value:''})},netJoin:code=>calls.push(code)};
 vm.createContext(context);vm.runInContext(section(directory,'function roomBrowserJoin(code){','function renderRoomBrowser(){'),context);context.roomBrowserJoin('TEST');assert.deepEqual(calls,['setup','TEST']);
 const join=section(menu,'function joinFromMultiplayerMenu(',"onlineHost.onclick=");assert.match(join,/openMultiplayerSetup\(\);netJoin\(code\)/);
 const controls=read('connection-controls.js');assert.match(controls,/connectionCodeFailure\.apply\(this,args\);resetConnectionCodeAttempts\(\)/);
 assert.match(directory,/Number\(room\.drivers\?\?1\)/,'empty dedicated rooms show zero drivers');
 assert.match(directory,/mScreen==='online-menu'.*Date\.now\(\)-roomBrowserRefreshAt>=15000/,'directory polling is scoped to idle Online UI');
}
console.log(`PASS UI/main networking: public dedicated-room selection, private/LAN browser hosting, blocked-server PeerJS route, endpoint publication/discovery, zero-driver list, headless admission, privacy race, native retry dispatch (${(performance.now()-began).toFixed(1)} ms; fixture CPU time, not remote latency).`);
