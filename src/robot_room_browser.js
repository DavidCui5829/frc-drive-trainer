/* Multiplayer/splitscreen integration. Loaded after the simulator and robot editor; core transfer code is DOM-free. */
(function(G){
'use strict';
const RR=G.RobotRoom,assets=new Map(),wire=new Map(),channels=new Map(),loads=new Map();let epoch=0,begin=0;
const CACHE='drivetrainer5829roomrobots';
const custom=p=>!!(p&&(p._draft||p._community||p._room));
/* Community robots (approved, on the server) are not sent between drivers (2026-11-14): every browser loads them itself
   (commModel, loaded when a room, a menu or a replay needs it), so a room only names them. Only a draft, which exists in one browser, is
   still shared as a room robot. */
const community=p=>!!(p&&p._community&&!p._room),commId=k=>/^c[0-9a-f]{8}$/.test(String(k||''));
const ready=k=>{const p=ROBOTS[k];return !!(p&&(robotUsesCad(p)?CAD||PV.cad:PV.models[p.model]||(p.model===RP.model&&ROBOT3D)));};
const say=e=>toast('Could not load the robot: '+(e.message||e),true);
function alias(asset,model,source){const k=asset.manifest.key,p=Object.assign({},JSON.parse(JSON.stringify(asset.manifest.profile)),{key:k,model,_room:true,_draft:true});if(source?._interior)p._interior=source._interior;ROBOTS[k]=p;RINFO[k]=asset.manifest.info;return k;}
async function saveAsset(asset){const k=asset.manifest.key;await riPut('glb','room:'+k,asset.bytes);await riPut('drafts','room:'+k,asset.manifest);
  let list=[];try{list=JSON.parse(localStorage.getItem(CACHE)||'[]');}catch(e){}if(!Array.isArray(list))list=[];list=list.filter(x=>x&&RR.isKey(x.key)&&Number.isInteger(x.size)&&x.key!==k);list.push({key:k,size:asset.bytes.byteLength,at:Date.now()});let total=list.reduce((s,x)=>s+x.size,0);
  while(list.length>18||total>64000000){const i=list.findIndex(x=>!SPLIT?.c.some(c=>netWireRobot(c.S.robot)===x.key));if(i<0)break;const old=list.splice(i,1)[0];total-=old.size;await riDel('glb','room:'+old.key);await riDel('drafts','room:'+old.key);assets.delete(old.key);}
  try{localStorage.setItem(CACHE,JSON.stringify(list));}catch(e){}
}
async function install(asset,guard=()=>true){const k=asset.manifest.key;if(ready(k))return k;const parsed=await riParse(asset.bytes);if(!guard())throw new Error('Room closed while loading the robot');
  alias(asset,'room:'+k);PV.models['room:'+k]=prepRobotModel(parsed.scene,'room:'+k);assets.set(k,asset);return k;}
async function cached(k,guard){let a=assets.get(k);if(!a){const meta=await riGet('drafts','room:'+k).catch(()=>null),b=meta&&await riGet('glb','room:'+k).catch(()=>null);if(!b)return null;a=await RR.makeAsset(meta.profile,meta.info,b);if(a.manifest.key!==k)throw new Error('Cached robot identity does not match');assets.set(k,a);}await install(a,guard);return a;}
async function sourceBytes(k){const p=ROBOTS[k];let b=await riGet('glb',p.model).catch(()=>null);if(!b&&p._community){const r=await fetch(netApi('robots?model='+k));if(!r.ok)throw new Error('Community robot is unavailable');b=await r.arrayBuffer();await riPut('glb',p.model,b).catch(()=>{});}if(!b)throw new Error('The draft model is no longer in this browser. Save it again in the robot editor.');return b;}
async function prepare(k){let p=ROBOTS[k];if(!p&&commId(k)&&G.communityRefresh){await G.communityRefresh();p=ROBOTS[k];}if(!p)throw new Error('Unknown robot');if(community(p)){await model(k);await prepareImportedShooter(ROBOTS[k]);return k;}if(p._room){const a=await cached(k);if(!a)throw new Error('The room robot model is unavailable');return k;}if(!custom(p))return k;
  await prepareImportedShooter(p);const a=await RR.makeAsset(p,RINFO[k]||{},await sourceBytes(k));assets.set(a.manifest.key,a);wire.set(k,a.manifest.key);alias(a,p.model,p);await saveAsset(a).catch(()=>{});return a.manifest.key;}
G.netWireRobot=k=>wire.get(k)||k;
G.netPrepareRobot=prepare;
G.netRoomAsset=k=>assets.get(k);
function channel(conn){if(channels.has(conn))return channels.get(conn);const token=epoch,guard=()=>epoch===token&&conn.open!==false;
  const bulk=conn.bulk?.readyState==='open'?conn.bulk:null;
  const c=new RR.Channel({send:m=>bulk?bulk.send(netPack(m)):conn.send(m),isOpen:()=>guard()&&(!bulk||bulk.readyState==='open'),bufferedAmount:()=>bulk?bulk.bufferedAmount:conn.dataChannel?.bufferedAmount||conn._dc?.bufferedAmount||0,
    lookup:k=>cached(k,guard),put:a=>saveAsset(a).catch(()=>{}),install:async(m,b)=>install({manifest:m,bytes:b},guard),
    onProgress:(m,n,direction)=>{if(ONL.pend==='join'){const now=performance.now();ONL.stageT=now;if(now-(ONL.assetUiAt||0)<100&&n<m.size)return;ONL.assetUiAt=now;ONL.stageMsg=(direction==='send'?'Sending ':'Receiving ')+(m.info.name||'robot')+' · '+Math.floor(n/m.size*100)+'%';netShowWait();}}});channels.set(conn,c);return c;}
G.netRoomBulkLost=conn=>{channels.get(conn)?.close();channels.delete(conn);};
async function model(k){const p=ROBOTS[k];if(!p)throw new Error('Unknown robot');if(ready(k))return;if(loads.has(k))return loads.get(k);
  const task=(async()=>{if(community(p)&&G.commModel){await G.commModel(k);return;}if(custom(p)){const g=await riParse(await sourceBytes(k));PV.models[p.model]=prepRobotModel(g.scene,p.model);return;}
    // the team robots and the MK5n: the same once-only load as the menus (one download and one parse per robot)
    await new Promise((ok,no)=>{const timer=setTimeout(()=>no(new Error('Robot model loading timed out')),30000);G.pvLoad(k).then(r=>{clearTimeout(timer);r?ok():no(new Error('Robot model could not load'));});});})();loads.set(k,task);try{await task;}finally{loads.delete(k);}}
G.netRobotMenus=function(){for(const [k,p]of Object.entries(ROBOTS)){if(!custom(p)||p._room)continue;for(const id of ['p1Rob','p2Rob','onRob','lbyRobs']){const box=$(id);if(!box||box.querySelector('[data-k="'+k+'"]'))continue;
    const b=document.createElement('button');b.dataset.k=k;b.textContent=RINFO[k]?.num||p.team||'Draft';b.title=(RINFO[k]?.name||p.name||'Robot')+(p._draft?' · draft':' · community');box.insertBefore(b,box.querySelector('[data-k="mk5n"]'));
    b.onclick=()=>{S._riMultiplayer=true;if(id==='p1Rob'||id==='p2Rob'){const i=id==='p2Rob'?1:0;model(k).then(()=>prepare(k)).then(()=>splitSetRobot(i,k)).catch(say);}
      else netChangeRobot(k);};}}};
// a robot changed in the room (no reload): a draft or community robot is made a room robot first; the host sends its model to
// every joiner before switching (a joiner's goes to the host when it asks, see netPref below)
const change0=G.netChangeRobot;G.netChangeRobot=function(k,...rest){const p=ROBOTS[k];if(!custom(p)||rest.length)return change0(k,...rest);
  S._riMultiplayer=true;model(k).then(()=>prepare(k)).then(async key=>{const a=assets.get(key);
    if(a&&ONL.role==='host')await Promise.all([...ONL.conns.keys()].map(c=>channel(c).sendAsset(a).catch(()=>{})));change0(k);}).catch(say);};
// the host, when a joiner changes robot in the room: fetch a room robot's model from that joiner first, pass it on to the others
const pref0=G.netPref;G.netPref=function(c,d){if(!d||typeof d.robot!=='string'||!c||!c.conn||d.robot===c.S.robot)return pref0(c,d);
  const conn=c.conn,k=d.robot;(async()=>{if(RR.isKey(k)){await channel(conn).wait(k);const a=assets.get(k);if(a)await Promise.all([...ONL.conns.keys()].filter(o=>o!==conn).map(o=>channel(o).sendAsset(a).catch(()=>{})));}
      else if(ROBOTS[k])await model(k);else throw new Error('Unknown robot');})()
    .then(()=>{if(ONL.conns.get(conn)===c)pref0(c,d);})
    .catch(e=>{try{conn.send({t:'robotNo',robot:c.S.robot,why:'Could not share the robot: '+(e.message||e)});}catch(x){}const d2=Object.assign({},d);delete d2.robot;pref0(c,d2);});};
const leave0=G.netLeave;G.netLeave=function(...args){begin++;epoch++;for(const c of channels.values())c.close();channels.clear();const result=leave0(...args);return result;};
const drop0=G.netHostDrop;G.netHostDrop=function(conn){channels.get(conn)?.close();channels.delete(conn);return drop0(conn);};
const start0=G.startSplit;G.startSplit=async function(mode){try{if(!ready(rkey())||!ready(ROBOTS[S.p2?.robot]?S.p2.robot:'9995'))toast('Loading player 2 robot…');   // robots load when needed: the first Splitscreen may wait for one
  await model(rkey());await model(ROBOTS[S.p2?.robot]?S.p2.robot:'9995');await prepare(rkey());if(S.p2?.robot)await prepare(S.p2.robot);S._riMultiplayer=true;saveS();return start0(mode);}catch(e){say(e);}};
const host0=G.netHost,join0=G.netJoin;
function loading(role,k,go){const serial=++begin;if(custom(ROBOTS[k])){S._riMultiplayer=true;saveS();}ONL.pend=role;netStage('hello','Loading the selected robot…');netUi();return model(k).then(()=>prepare(k)).then(()=>{if(serial===begin)return go();}).catch(e=>{if(serial===begin)netFail(e.message);});}
G.netHost=code=>loading('host',rkey(),()=>host0(code));G.netJoin=(code,...rest)=>String(code||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4).length===4?loading('join',rkey(),()=>join0(code,...rest)):join0(code,...rest);   // every argument: netJoin's third (lookedUp) stops the room lookup repeating
const info0=G.netInfo;G.netInfo=function(){const r=info0();r.robot=netWireRobot(r.robot);return r;};
const hello0=G.netHello;G.netHello=async function(conn,d){if(ONL.conns.has(conn)||conn._roomAdding)return;
  if(d.v!==NET_V||SPLIT.c.length>=NET_MAX&&!netSeatOf(conn,d))return hello0(conn,d);conn._roomAdding=true;conn._roomAuthorized=true;const peer=ONL.peer;
  // Preparing models for the other drivers can outlast the page's join watchdog, even after this joiner's own
  // upload finished. Keep the handshake alive while the bounded model transfers are still running.
  const pulse=setInterval(()=>{if(ONL.role!=='host'||ONL.peer!==peer||!conn.open){clearInterval(pulse);return;}try{conn.send({t:'wait',keep:true});}catch(e){}},5000);
  try{conn.send({t:'wait',why:'Sharing the robots used in this room…'});await netBulkReady(conn);const ch=channel(conn);if(RR.isKey(d.robot))await ch.wait(d.robot);else{if(!ROBOTS[d.robot]&&commId(d.robot)&&G.communityRefresh)await G.communityRefresh();if(!ROBOTS[d.robot])throw new Error('Unknown robot');if(community(ROBOTS[d.robot]))await prepare(d.robot);}
    for(const c of SPLIT.c){const key=await prepare(c.S.robot),a=assets.get(key);if(a)await ch.sendAsset(a);}
    const incoming=assets.get(d.robot);if(incoming)await Promise.all([...ONL.conns.keys()].filter(o=>o.open&&!(conn._cid&&o._cid===conn._cid)).map(async other=>{try{await channel(other).sendAsset(incoming);}catch(e){if(other.open)throw e;}}));   // not to this driver's own old link (netTakeBack): dead but still called open, it never answers
    if(ONL.role==='host'&&ONL.peer===peer&&conn.open)hello0(conn,d);
  }catch(e){try{conn.send({t:'bye',why:'Could not share the robot: '+e.message});setTimeout(()=>conn.close(),300);}catch(x){}}finally{clearInterval(pulse);conn._roomAdding=false;}};
const hostData0=G.netHostData;G.netHostData=function(conn,d){if(d?.t==='robot'){if(conn._roomAuthorized||ONL.conns.has(conn))channel(conn).receive(d).catch(()=>{});return;}return hostData0(conn,d);};
const clientData0=G.netClientData;G.netClientData=function(d,at){if(d?.t==='robot'){if(ONL.host)channel(ONL.host).receive(d).catch(()=>{});return;}return clientData0(d,at);};
const add0=G.netAddCtx;G.netAddCtx=function(info,id){const k=info.robot,p=ROBOTS[k];
  if(!p){if(commId(k)&&G.communityRefresh&&!loads.has(k)){const t=G.communityRefresh().catch(()=>{});loads.set(k,t);t.finally(()=>loads.delete(k));}return null;}
  if(community(p)&&!ready(k)){model(k).catch(()=>{});return null;}return add0(info,id);};
const roster0=G.netRosterNow;G.netRosterNow=function(){return roster0().map(r=>Object.assign({},r,{robot:netWireRobot(r.robot)}));};
const snap0=G.snapBuild;G.snapBuild=function(){const s=snap0();if(SPLIT?.online)for(const row of s.base.rb)row[1]=netWireRobot(row[1]);return s;};
const nav0=G.riNav;G.riNav=function(scr){if((scr==='online'||scr==='multi')&&custom(RP)){S._riMultiplayer=true;saveS();}const r=nav0(scr);netRobotMenus();return r;};
const rec0=G.recFrame;G.recFrame=function(){const r=rec0();for(const m of REC.meta.values()){const k=netWireRobot(m.robot),a=assets.get(k);if(a){m.robot=k;m.team=a.manifest.info.num;m.robotName=a.manifest.info.name;}}return r;};
const watch0=G.repWatch;G.repWatch=async function(rep,...args){if(netLive())return watch0(rep,...args);try{for(const r of rep.robots||[])if(RR.isKey(r.robot)){if(!await cached(r.robot))throw new Error((r.robotName||r.team||'Custom robot')+' model is not available in this browser. Watch from a driver’s browser where the model is cached.');}return watch0(rep,...args);}catch(e){toast(e.message,true);}};
NET_LIM.hello=120000;netRobotMenus();
})(window);
