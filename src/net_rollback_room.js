/* Experimental full-room input rollback. Kept separate from the snapshot/prediction mode and off by default.
   Frames are 20 ms, containing all 80 original 0.25 ms physics substeps. Transports and room ownership are unchanged. */
const NET_ROOM_MS=20,NET_ROOM_DELAY=1,NET_ROOM_DELAY_MAX=3,NET_ROOM_DESYNC_LIMIT=3,NET_ROOM_DESYNC_WINDOW=15000,NET_ROOM_RECOVERY_TIMEOUT=8000;
// Input delay in 20 ms frames, chosen by the host for the room: covers the slowest driver-to-driver trip through the host
// (one way for each of the two highest pings), at most 3 frames (60 ms). Controls that arrive within it never rewind.
function netRoomDelayFor(pings){const p=pings.filter(Number.isFinite).sort((a,b)=>b-a),trip=((p[0]||0)+(p[1]||0))/2;return clamp(Math.ceil((trip+10)/NET_ROOM_MS),NET_ROOM_DELAY,NET_ROOM_DELAY_MAX);}
function netRoomEffect(fn,args){const R=NETROOM;if(!R?.inStep)return false;
  R.effects.get(R.frame).push({fn,args:Array.from(args),id:CUR?.netId});return true;}
function netRoomApply(c){const v=NETROOM.controls.get(c.netId)||NetRollback.ZERO;[stick.lx,stick.ly,stick.rx]=v;stick.a=!!v[3];stick.b=!!v[4];RS.want=!!v[5];RS.shoot=!!v[6];RS.eject=!!v[7];RS.retract=!!v[8];if(v[9]&&!player.netSeedDown){player.offset=player.th-(S.alliance==='red'?Math.PI:0);if(localCtx())toast('Heading reset');}player.netSeedDown=!!v[9];}
function netRoomControl(c){return NetRollback.control([c.stick.lx,c.stick.ly,c.stick.rx,+!!c.stick.a,+!!c.stick.b,+!!c.RS.want,+!!c.RS.shoot,+!!c.RS.eject,+!!c.RS.retract]);}
function netRoomSignature(){return JSON.stringify(simLayout());}
function netRoomCreate(epoch){if(NETROOM)netRoomStop();const R={epoch,phase:'prepare',born:performance.now(),home:SPLIT.c[0],effects:new Map(),emitted:-1,delay:NET_ROOM_DELAY,nextSample:NET_ROOM_DELAY,
  ready:new Set(),acks:new Map(),checks:new Map(),revision:0,appliedRevision:0,lastSend:0,lastCheck:0,lastRecovery:0,hostFrame:0,samples:new Map(),inStep:false,signature:netRoomSignature()};
  NETROOM=R;paused=true;NET_DOFF.x=NET_DOFF.y=NET_DOFF.th=0;ONL.snaps=[];ONL.ph=null;ONL.kf=null;
  try{const url=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),25)'],{type:'text/javascript'}));R.worker=new Worker(url);URL.revokeObjectURL(url);
    R.worker.onmessage=()=>{if(NETROOM===R&&performance.now()-ONL.lastRaf>150)frame(performance.now(),true);};}catch{}
  return R;}
function netRoomSample(R){if(R.home.ghost)return;useCtx(R.home);
  // The wall clock drives catch-up, but only the simulated head may advance the local input journal.
  const until=R.session.head+R.delay;
  for(;R.nextSample<=until;R.nextSample++){
    const f=R.nextSample,id=R.home.netId;
    // A frame sampled (and sent) before a checkpoint recovery keeps that value: the host may already hold it, so
    // polling the stick again for the same frame would give the two pages different controls (found live 2026-11-19).
    let value=R.held?.get(f);
    if(value)R.held.delete(f);
    else{// Poll into a journal, not into live physics before the stamped frame takes effect.
      const previous={...stick},flags=[RS.want,RS.shoot,RS.eject,RS.retract];
      try{pollInput(.02);value=[...netRoomControl(R.home)];value[9]=+!!R.pendingSeed;R.pendingSeed=false;}
      finally{Object.assign(stick,previous);[RS.want,RS.shoot,RS.eject,RS.retract]=flags;}
      if(document.hidden)value=[...NetRollback.ZERO];}
    R.session.submit(id,f,value);
    // Every committed own input, beyond the journal's history: recovery restores from this, never from a fresh poll.
    const kept=R.session.inputs.get(id)?.get(f),log=R.ownLog||(R.ownLog=new Map());log.set(f,kept?[...kept]:value);
    if(log.size>4*R.session.history+64)for(const k of log.keys()){if(k<f-4*R.session.history)log.delete(k);else break;}}}
function netRoomSession(R){R.assetHash=simConfigureReferences();R.meshes=new Map(simCtxs().map(c=>[c.netId,c.mesh]));R.profiles=new Map(simCtxs().map(c=>[c.netId,c.RP]));R.interiors=new Map(simCtxs().map(c=>[c.netId,c.RP._interior]));R.stateLayout=simLayout();R.order=simCtxs().sort((a,b)=>a.netId-b.netId);R.session=new NetRollback.Session({players:SPLIT.c.filter(c=>!c.ghost).map(c=>c.netId),history:32,predict:12,save:()=>simCapture(R),release:s=>simRelease(R,s),load:simLoad,beforeFrame:()=>netRoomSample(R),
  advance:(f,controls)=>{const C=SPLIT.c;R.home=C[0];R.inStep=true;R.frame=f;R.controls=controls;R.effects.set(f,[]);SPLIT.c=R.order;
    try{for(let i=0;i<80;i++)step();}finally{useCtx(R.home);SPLIT.c=C;R.inStep=false;}}});
  R.nextSample=R.delay;for(const id of R.session.players)for(let f=0;f<R.delay;f++)R.session.submit(id,f,R.initial?.[id]||NetRollback.ZERO);
  R.identities=new Map(simCtxs().map(c=>[c.netId,c.player]));
}
function netRoomGeometry(reset){const saved={},tur=(RS.tur||[]).map(t=>[t,t.hoodDeg,t.turret]);
  // A host may already have an extended robot; a joiner starts stowed. Derive immutable geometry from the
  // same canonical pose before binding asset IDs, then put every live actuator back exactly where it was.
  const hood=RP.shot?.hoodMin??RS.hoodDeg;for(const k of MECH_POSE){saved[k]=RS[k];RS[k]=0;}
  try{RS.hoodDeg=hood;for(const [t]of tur){t.hoodDeg=hood;t.turret=0;}
    if(reset){delete RP._hoodProf;if(RP._interior||ROBOT3D?._riFields){delete RP._bodyTop;delete RP._intakeRestTop;delete RP._netMask;}}
    RS.cadKey=null;cadFuelPose();slapField();hoodProfile(playerMesh);if(RP._interior)netMask();
  }finally{for(const k of MECH_POSE)if(saved[k]===undefined)delete RS[k];else RS[k]=saved[k];for(const [t,h,r]of tur){t.hoodDeg=h;t.turret=r;}RS.cadKey=null;cadFuelPose();hoodPts();delete RS._roofP;RS._roofK=null;animateMechanisms(playerMesh);}
  FMAP.sdfP=buildSDF(bodyHeight());FMAP.sdfN=null;
}
// Before a match the room's frame step has not run on this page: the browser compiles the physics during the first second
// of play, where room frames took 10-65 ms instead of about 4 ms (tests/rbsync.mjs RB_HOSTDIAG, 2026-11-24). Pages fell
// behind the room clock and waited on each other, and the host replaced a late page's controls with neutral (its 300 ms
// deadline), dropping what drivers did right after the start. So every page first runs the room's step on its own boot
// state with scripted driving, intake and shooting, in short chunks that put the exact state back (as a replay does)
// before yielding, until frames are fast or the budget is spent. Nothing it simulates is kept, sent or played.
// A page that has warmed up once (the next match, a restart after a roster change) only runs a few frames.
const NET_ROOM_WARM_MS=1500,NET_ROOM_WARM_FRAMES=60,NET_ROOM_WARM_AGAIN=8;let NET_ROOM_WARMED=false;
async function netRoomWarmup(R){const t0=performance.now(),o=R.session?.o;if(!o)return;let frames=0,last=Infinity,first=0;const costs=[];
  const max=NET_ROOM_WARMED?NET_ROOM_WARM_AGAIN:NET_ROOM_WARM_FRAMES;
  // control rows (lx, ly, rx, a, b, intake, shoot, eject, retract, heading reset): drive, turn, intake and shoot, 12 frames each
  const pattern=[[0,-.8,0,0,0,1,0],[.5,0,.7,0,0,1,0],[0,.6,-.5,0,0,0,1],[-.6,-.5,.6,0,0,1,1]].map(m=>NetRollback.control([...m,0,0,0]));
  const controls=f=>new Map(R.session.players.map((id,i)=>[id,pattern[(Math.floor(f/12)+i)%pattern.length]]));
  while(NETROOM===R&&frames<max&&performance.now()-t0<NET_ROOM_WARM_MS){
    const base=simSave();let k=0,stepMs=0;
    // each frame as the session runs it: the step, then the history copy (released again); a checksum once per chunk
    try{do{const t=performance.now();o.advance(frames+k,controls(frames+k));const st=o.save();if(!k)NetState.checksum(st);o.release?.(st);stepMs+=performance.now()-t;k++;}while(k<12&&stepMs<40);}
    finally{simLoad(base);R.effects.clear();}
    frames+=k;last=stepMs/k;if(!first)first=last;costs.push(last);   // per frame, without the chunk's own save and restore
    // compiled: the cost per frame has stopped falling (the last two chunks within 10 % of the two before them)
    const n=costs.length;if(frames>=30&&n>=4&&costs[n-1]+costs[n-2]>=.9*(costs[n-3]+costs[n-4]))break;
    await netRoomYield();}
  if(NETROOM===R){NET_ROOM_WARMED=true;rebuildBallMesh();R.warm={frames,ms:Math.round(performance.now()-t0),firstMs:+first.toFixed(1),lastMs:+last.toFixed(1)};}}
async function netRoomYield(){if(globalThis.scheduler?.yield)return globalThis.scheduler.yield();
  return new Promise(resolve=>{if(typeof MessageChannel!=='function'){setTimeout(resolve,0);return;}const q=new MessageChannel();q.port1.onmessage=()=>{q.port1.close();q.port2.close();resolve();};q.port2.postMessage(0);});}
async function netRoomPrepare(R){
  // watchers' seats are not simulated (simCtxs): nothing to prepare for them
  for(const c of simCtxs()){if(NETROOM!==R)return;if(importedShooter(c.RP))await prepareImportedShooter(c.RP);if(NETROOM!==R)return;}
  for(const c of simCtxs().sort((a,b)=>a.netId-b.netId)){if(NETROOM!==R)return;netInCtx(c,()=>{
    // applyNet changes cap/hopper data. Give each driver its own mutable configuration, including drivers
    // using the same robot with different legal practice settings. Geometry fields themselves stay shared.
    const P=RP;RP={...P};if(P.hop)RP.hop={...P.hop};if(P.shot)RP.shot={...P.shot};if(P._base)RP._base={...P._base};ctxSave(c);applyNet();netRoomGeometry(true);
  });await netRoomYield();}
  // Geometry is identified by robot content, never by incidental object sharing on one page. Rebind each
  // driver's contacts to the same immutable fields/curves for that robot before assigning canonical IDs.
  const geometry=new Map();for(const c of simCtxs().sort((a,b)=>a.netId-b.netId)){const key=simConfigOf(c.S,true).robot,P=c.RP,G=geometry.get(key);
    if(!G)geometry.set(key,{fields:P._interior,parts:P._partF,hood:P._hoodProf,slap:P._slapF,slapAt:P._slapAt,mechs:P.mechs});
    else netInCtx(c,()=>{if(G.fields)RP._interior=G.fields;else if(G.parts)RP._partF=G.parts;if(G.hood!==undefined)RP._hoodProf=G.hood;if(G.slap!==undefined){RP._slapF=G.slap;RP._slapAt=G.slapAt;}if(G.mechs)RP.mechs=G.mechs;
      RS.cadContacts=null;RS.cadMesh=null;RS._driven=null;RS.cadKey=null;cadFuelPose();hoodPts();});}
  const q=[],seen=new Set();for(const c of simCtxs()){const sh=c.RP.shot;if(!sh||sh.hoodMin==null)continue;
    for(let e=Math.floor((90-sh.hoodMax)*Math.PI/1.8)-1;e<=Math.ceil((90-sh.hoodMin)*Math.PI/1.8)+1;e++){const k=[e,sh.k,sh.lift].join(':');if(!seen.has(k)){seen.add(k);q.push([e/100,sh]);}}}
  let t=performance.now();for(const [el,sh]of q){if(NETROOM!==R)return;shotTable(el,0,sh);if(performance.now()-t>4){await netRoomYield();t=performance.now();}}
  if(NETROOM!==R)return;if(GM&&GM.netWarm)GM.netWarm();   /* the game's tables every page builds the same way (REBUILT: the human players' throws) */
  R.assetHash=simConfigureReferences();R.signature=netRoomSignature();
}
function netRoomStop(){const R=NETROOM;if(!R)return;R.worker?.terminate();for(const state of R.drawStates||[])R.session?.unpin(state);R.drawStates=null;NETROOM=null;paused=false;ONL.snaps=[];ONL.lastK=null;ONL.kfs=null;ONL.kf=null;ONL.ph=null;ONL.mech=null;
  for(const conn of ONL.conns.keys()){conn.needFull=true;conn._rbReady=false;}NET_DOFF.x=NET_DOFF.y=NET_DOFF.th=0;}
function netRoomFail(why){const host=ONL.role==='host',ep=NETROOM?.epoch;netRoomStop();if(host)netBroadcast({t:'rbStop',why:String(why).slice(0,180)});else netSend({t:'rbFail',ep,why:String(why).slice(0,180)});toast('Rollback: '+why+(/snapshots/.test(why)?'.':'. Continuing with host snapshots.'),true);}
async function netRoomStart({resetMatch=true}={}){if(ONL.role!=='host'||!SPLIT)return false;
  const drivers=[...ONL.conns].filter(([conn,c])=>conn.open&&!c.watch);
  // Rollback needs the same physics on every page. Tell the drivers why it is off: a server room's host page is never seen.
  const note=(conns,why)=>{if(NETROOM)netRoomStop();if(ONL.rbNote!==why){ONL.rbNote=why;toast('Rollback: '+why+'.');}for(const conn of conns)if(conn.open&&conn._rbNote!==why){conn._rbNote=why;conn.send({t:'rbStop',why});}return false;};
  const old=drivers.filter(([conn])=>conn._code!==(window.SIMCODE||''));
  if(old.length)return note(drivers.map(([conn])=>conn),(old.length===1&&drivers.length>1?(old[0][1].name||'A driver')+' has':'This room has')+' a different version of the game open (refresh the page to update), so it plays with host snapshots');
  // Same game version, but a page that computes the physics' math differently would only drift apart and fall back mid-match,
  // so the room uses host snapshots from the start (said once per room). The browser itself does not matter: with the
  // page's own math functions Chrome, Edge, Firefox and Safari simulate the same bits, and their hashes (SIM_MATH) show it.
  const odd=drivers.filter(([conn])=>conn._mth!==(window.SIM_MATH||''));
  if(odd.length)return note(drivers.map(([conn])=>conn),(odd.length===1&&drivers.length>1?(odd[0][1].name||'A driver')+"'s browser computes":ONL.server&&odd.length===drivers.length?"This server's browser computes":'The browsers in this room compute')+' the physics math differently, so it plays with host snapshots');
  if(drivers.some(([conn])=>!conn._rb)){if(NETROOM)netRoomFail('drivers use different rollback protocols');toast('Drivers use different rollback protocols. Reload everyone before trying rollback.',true);return false;}
  // autoModeNow() already limits all online rooms to manual AUTO; a saved single-player PathPlanner
  // selection does not run a command scheduler here and must not disable the room's network mode.
  if(!resetMatch)netRoomBeforeRosterChange();netRoomStop();if(resetMatch){if(match.on)$('b-match').click();$('b-match').click();}
  const R=netRoomCreate('r'+Date.now().toString(36)+'-'+(ONL.rbEpoch=(ONL.rbEpoch||0)+1));
  try{netSay('Preparing rollback physics…');await netRoomPrepare(R);if(NETROOM!==R)return false;
    R.initial=Object.fromEntries(SPLIT.c.filter(c=>!c.ghost).map(c=>[c.netId,netRoomControl(c)]));R.delay=netRoomDelayFor(drivers.map(([,c])=>c.ping||0));netRoomSession(R);
    const roster=simCtxs().sort((a,b)=>a.netId-b.netId).map(c=>({id:c.netId,name:c.name,station:c.S.station,ghost:!!c.ghost,config:simConfigOf(c.S,true)}));
    const wire=NetState.pack(R.session.present);R.bootBytes=wire.length;for(const [conn]of drivers){conn._rbReady=false;conn.send({t:'rbBoot',ep:R.epoch,cap:NET_RB_CAP,assets:R.assetHash,parts:SIM_ASSET_PARTS,roster,wire,initial:R.initial,delay:R.delay,fouls:ONL.fouls!==false});}
    await netRoomWarmup(R);if(NETROOM!==R)return false;
    R.ready.add(R.home.netId);R.phase='ready';R.signature=netRoomSignature();netRoomMaybeGo(R);return true;
  }catch(e){if(NETROOM===R)netRoomFail(e.message||'could not prepare');return false;}}
function netRoomMaybeGo(R){if(NETROOM!==R||R.phase!=='ready')return;
  const pending=[...ONL.conns].some(([conn,c])=>conn.open&&!c.watch&&!R.ready.has(c.netId));if(pending)return;
  const now=performance.now();R.startAt=now+300;R.phase='running';paused=false;netSay('');for(const [conn,c]of ONL.conns)if(conn.open&&!c.watch)conn.send({t:'rbGo',ep:R.epoch,ht:now,start:R.startAt});netBroadcast({t:'go'});}
async function netRoomBoot(d){const R=netRoomCreate(d.ep);
  try{if(d.cap!==NET_RB_CAP)throw Error('Incompatible rollback checkpoint version');if(!Array.isArray(d.roster)||d.roster.length>7||!d.roster.some(x=>x.id===ONL.me&&!x.ghost))throw Error('Invalid rollback roster');
    const ids=new Set();for(const row of d.roster){if(!Number.isSafeInteger(row.id)||row.id<0||ids.has(row.id)||!row.config||!ROBOTS[row.config.robot])throw Error('Invalid rollback robot');ids.add(row.id);}
    for(const c of SPLIT.c.slice(1))if(!ids.has(c.netId))netDropCtx(c);
    for(const row of d.roster){let c=SPLIT.c.find(c=>c.netId===row.id);if(!c){pvLoadAll();const until=performance.now()+15000;while(!c&&performance.now()<until){if(NETROOM!==R)return;c=netAddCtx({robot:row.config.robot,name:row.name,alliance:row.config.alliance,station:row.station},row.id);if(!c)await new Promise(ok=>setTimeout(ok,50));}}
      if(!c)throw Error('Robot is not loaded');if(c.S.robot!==row.config.robot){const until=performance.now()+15000;while(!ctxSetRobot(c,row.config.robot)){if(NETROOM!==R)return;if(performance.now()>=until)throw Error('Robot could not change');await new Promise(ok=>setTimeout(ok,50));}}
      if(c===SPLIT.c[0])netOwnKeep(c.S,row.config);Object.assign(c.S,row.config);c.name=row.name;c.ghost=!!row.ghost;if(c.mesh)c.mesh.visible=!c.ghost;}
    if(!Number.isInteger(d.delay)||d.delay<NET_ROOM_DELAY||d.delay>NET_ROOM_DELAY_MAX)throw Error('Invalid input delay');R.delay=d.delay;
    ONL.fouls=d.fouls!==false;R.initial=d.initial;await netRoomPrepare(R);if(NETROOM!==R)return;
    if(typeof d.assets!=='string'||d.assets!==R.assetHash){const what=simAssetDiff(d.parts);throw Error('Robot collision assets or physical configuration differ'+(what?' ('+what+')':''));}
    simLoad(NetState.unpack(d.wire));rebuildBallMesh();netRoomSession(R);saveS();await netRoomWarmup(R);if(NETROOM!==R)return;
    R.phase='ready';R.signature=netRoomSignature();netSend({t:'rbReady',ep:R.epoch});
  }catch(e){if(NETROOM===R)netRoomFail(e.message||'could not load checkpoint');}}
// A packet carries the oldest unacknowledged frames (until the receiver confirms them), the newest ones and, when more than
// 16 are unacknowledged, 8 from between them in turn. Before, the frames between waited until acknowledgements crept 8
// frames forward per round trip: at a 150 ms round trip that is no faster than the 50 frames a second being produced, so
// after any hiccup a joiner's frames stayed missing at the host, which filled them with neutral after 300 ms (the driver's
// controls lost; measured 2026-11-24, tests/rbsync.mjs: the 70 ms joiner had over 16 unacknowledged on 7-13 % of sends).
const NET_ROOM_ROWS=24;
function netRoomRowsPick(R,frames){if(frames.length<=16)return frames;const mid=frames.slice(8,-8),k=Math.min(8,mid.length),at=R.rowTurn=((R.rowTurn||0)+8)%mid.length;
  const pick=[];for(let i=0;i<k;i++)pick.push(mid[(at+i)%mid.length]);pick.sort((a,b)=>a-b);return [...frames.slice(0,8),...pick,...frames.slice(-8)];}
function netRoomRows(R,id,ack){
  const {inputs,known,oldest}=R.session,map=inputs.get(id);
  if(!map?.size)return [];
  const last=known.get(id);
  // Every retained frame through 'known' exists. Equal size means there are no out-of-order rows beyond it.
  const frames=[];
  if(map.size===last-oldest+1){for(let f=Math.max(oldest,ack+1);f<=last;f++)frames.push(f);}
  else{for(const f of map.keys())if(f>ack)frames.push(f);frames.sort((a,b)=>a-b);}
  return netRoomRowsPick(R,frames).map(f=>[f,...map.get(f)]);
}
function netRoomAck(R,rows){if(!Array.isArray(rows))return new Map();return new Map(rows.slice(0,6).filter(x=>Array.isArray(x)&&x.length===2&&R.session.players.includes(x[0])&&Number.isSafeInteger(x[1])&&x[1]>=-1&&x[1]<=R.session.head+64));}
function netRoomAccept(R,id,rows){if(!Array.isArray(rows)||rows.length>NET_ROOM_ROWS)return false;let expired=false;
  for(const a of rows){if(!Array.isArray(a)||a.length!==11||!a.every(Number.isFinite)||!Number.isSafeInteger(a[0]))continue;
    // A delayed redundant copy of an already confirmed input needs no full-state recovery.
    if(a[0]<R.session.oldest&&a[0]<=(R.session.known.get(id)??-1))continue;
    const late=a[0]<R.session.head;let result=R.session.submit(id,a[0],a.slice(1));if(result==='conflict'&&ONL.role==='client')result=R.session.correct(id,a[0],a.slice(1));
    if(result==='accepted'&&id!==ONL.me){R.rows=(R.rows||0)+1;if(late)R.lateRows=(R.lateRows||0)+1;}if(result==='accepted'&&ONL.role==='host'&&a[0]>(R.neutralUntil?.get(id)??-1))R.suspended?.delete(id);
    if(result==='expired'||result==='conflict'&&ONL.role==='client')expired=true;}return expired;}
function netRoomSend(R,now){
  const local=ONL.role==='client',latest=local?R.session.inputs.get(ONL.me)?.get(R.nextSample-1):null;
  const changed=latest&&!NetRollback.same(latest,R.sentInput??NetRollback.ZERO);
  if(now-R.lastSend<18&&!changed)return;
  R.lastSend=now;const ak=[...R.session.known];
  if(local){const ack=R.acks.get(ONL.me)??-1;R.sentInput=latest;netFastSend(ONL.host,{t:'rbIn',ep:R.epoch,rows:netRoomRows(R,ONL.me,ack),ak,p:Math.round(ONL.rtt)});}
  else for(const [conn,c]of ONL.conns){if(!conn.open||c.watch||!conn._rbReady)continue;const have=R.acks.get(c.netId)||new Map();
    for(const id of R.session.players){const rows=netRoomRows(R,id,have.get(id)??-1);if(rows.length)netFastSend(conn,{t:'rbIn',ep:R.epoch,rv:R.revision??0,id,rows,ak,hf:R.session.head});}
    // Even an idle confirmed room needs an acknowledgement/clock heartbeat.
    if(now-(conn._rbBeat||0)>100){conn._rbBeat=now;netFastSend(conn,{t:'rbAck',ep:R.epoch,rv:R.revision??0,ak,hf:R.session.head});}}
}
// Send a newly received transition to the other drivers without waiting for the host's next replay.
// Relay only the canonical journal, with the same revision, acknowledgments and redundancy as periodic sends.
function netRoomRelayInput(R,origin,id){
  const ak=[...R.session.known];
  for(const [conn,c] of ONL.conns){
    if(conn===origin||!conn.open||c.watch||!conn._rbReady)continue;
    const rows=netRoomRows(R,id,R.acks.get(c.netId)?.get(id)??-1);
    if(rows.length)netFastSend(conn,{t:'rbIn',ep:R.epoch,rv:R.revision??0,id,rows,ak,hf:R.session.head});
  }
}
function netRoomSafeFrame(R){return Math.min(R.session.head,R.session.confirmed+1,R.session.dirty??Infinity,R.session.work?.start??Infinity);}
function netRoomBeforeRosterChange(){const R=NETROOM;if(ONL.role!=='host'||!R?.session||R.rebootStateRestored||R.inStep)return;
  R.rebootStateRestored=true;const frame=netRoomSafeFrame(R),state=R.session.states.get(frame);if(!state)return;const restore=[];
  try{for(const [id,,json]of state.layout.robots){const c=SPLIT.c.find(c=>c.netId===id);if(!c)throw Error('Room roster already changed');const old=JSON.parse(json);
      const saved=SIM_CONFIG_KEYS.map(k=>[k,Object.hasOwn(c.S,k),c.S[k]]);restore.push([c.S,saved]);for(const k of SIM_CONFIG_KEYS){if(Object.hasOwn(old,k))c.S[k]=old[k];else delete c.S[k];}}
    simLoad(state);
  }catch(e){console.warn('Could not rewind room before roster change',e);}finally{for(const [settings,rows]of restore)for(const [k,had,v]of rows){if(had)settings[k]=v;else delete settings[k];}}
}
function netRoomCheckpoint(R,conn){const f=netRoomSafeFrame(R),state=R.session.states.get(f);if(!state)return;
  const inputs=R.session.players.map(id=>[id,[...R.session.inputs.get(id)].filter(([frame])=>frame>=f).map(([frame,v])=>[frame,...v])]);
  conn.send({t:'rbState',ep:R.epoch,rv:R.revision??0,f,wire:NetState.pack(state),inputs,base:Object.fromEntries(R.session.players.map(id=>[id,R.session.at(id,f-1)]))});}
// A driver whose packets keep arriving is behind, not gone: a page still compiling the physics in a match's first second,
// a busy laptop. Its missing controls may wait up to twice the deadline (at least 0.6 s, at most 1.5 s) before they are
// filled with neutral and it is suspended (until a resume point, netRoomResume). Before, any control 300 ms late was filled
// the same way, so a page that fell 15+ frames behind for a moment lost every control from there to about 13 frames past the
// host's newest frame (rbsync: 16-30 frames in the first seconds). The extra wait is a budget: it is used up while one of the
// driver's controls is older than the normal deadline (or the driver holds the room, below), and comes back whole after 3 s
// with nothing past that deadline. A driver that is late all the time uses it up and is back on the normal deadline (a
// gradual refill, 0.1 s per second, still let the room end 17 frames behind in rbvariants J1_LAG=300-900). A silent driver
// (a frozen tab: nothing heard for NET_ROOM_ALIVE_MS) gets none.
// Missing controls age from their first prediction because a busy host may itself be behind the clock. That age alone does
// not bound how long one driver holds the room: with controls 300-900 ms late, each wait stayed under 0.6 s while the room
// fell 8 s behind the clock in 30 s (rbvariants J1_LAG=300-900). So the time the host spends stopped at the prediction limit
// for a driver's missing control counts too, until the room is back on the clock. A busy host is not stopped there, and every
// page may sample controls a few frames past the host's newest frame, so a host stopped there is waiting on that driver.
const NET_ROOM_ALIVE_MS=200,NET_ROOM_PATIENCE_QUIET=3000;
function netRoomDeadlines(R,now){if(ONL.role!=='host')return;
  // A frozen tab can retain an open socket. Bound its authority by the shared frame clock, rather than waiting
  // for the much longer room disconnect timeout. Never overwrite input that arrived before its deadline.
  const S=R.session,stopped=S.head>=S.confirmed+1+S.predict,behind=Math.floor((now-(R.startAt||0))/NET_ROOM_MS)-S.head,patience=R.patience||(R.patience=new Map());
  for(const [conn,c]of ONL.conns){if(c.watch||!c.away&&(!conn.open||!conn._rbReady))continue;const id=c.netId,m=R.session.inputs.get(id);if(!m)continue;   // away: the link is closed and the robot waits (netHostClosed): neutral controls, or the room would wait for them for ever
    const alive=now-(conn._heard||0)<NET_ROOM_ALIVE_MS;
    const grace=clamp((c.ping||0)*2+100,300,1000),most=clamp(grace*2,600,1500)-grace,pending=(R.missing||(R.missing=new Map()));if(!pending.has(id))pending.set(id,new Map());const missing=pending.get(id),rows=[];
    const suspended=R.suspended||(R.suspended=new Set()),until=R.neutralUntil||(R.neutralUntil=new Map());
    // Age a missing input from its first actual prediction, not nominal wall time. A busy host may itself be
    // behind the clock; that must not invalidate controls for frames its peers have not simulated yet.
    for(const f of missing.keys())if(f<R.session.oldest||m.has(f))missing.delete(f);
    // Hold time and the extra-wait budget (above). Only the time past the normal deadline uses the budget.
    let p=patience.get(id);if(!p)patience.set(id,p={left:most,held:0,at:now,used:-Infinity});const dt=Math.max(0,now-p.at);p.at=now;
    if(stopped&&(S.known.get(id)??-1)<=S.confirmed){if(p.stop)p.held+=dt;p.stop=true;}else{p.stop=false;if(behind<=2)p.held=0;}
    let oldest=0;for(const t of missing.values())oldest=Math.max(oldest,now-t);
    const over=Math.max(oldest,p.held)-grace;if(over>0){p.left=Math.max(0,Math.min(most,p.left)-Math.min(dt,over));p.used=now;}else if(now-p.used>=NET_ROOM_PATIENCE_QUIET)p.left=most;
    const patient=alive&&p.left>0;
    // Resume: a suspended driver's fresh input is always a few frames behind the host's neutral frontier. Once a
    // newer packet arrives, the host stops neutral at an agreed future frame (netRoomResume) so it can land there.
    const resume=R.resumeAt?.get(id);if(resume!=null&&(!suspended.has(id)||now>R.resumeBy.get(id))){R.resumeAt.delete(id);R.resumeBy.delete(id);}
    const end=()=>suspended.has(id)?Math.min(R.session.head+(R.delay??NET_ROOM_DELAY)+1,R.resumeAt?.get(id)??Infinity):R.session.head;
    for(let f=Math.max(R.session.oldest,(R.session.known.get(id)??-1)+1);f<end()&&rows.length<16;f++)if(!m.has(f)){
      if(!missing.has(f))missing.set(f,now);if(!suspended.has(id)&&(patient||now-missing.get(f)<grace&&p.held<grace))continue;
      suspended.add(id);R.session.submit(id,f,NetRollback.ZERO);until.set(id,f);missing.delete(f);rows.push([f,...NetRollback.ZERO]);}
    if(rows.length){R.revision=(R.revision||0)+1;R.neutralFrames=(R.neutralFrames||0)+rows.length;
      // Reliable correction is needed even when the sender already ACKed its own different local input.
      for(const [peer,p]of ONL.conns)if(peer.open&&!p.watch&&peer._rbReady)peer.send({t:'rbOverride',ep:R.epoch,rv:R.revision??0,id,rows});}}
}
function netRoomResume(R,c,rows){if(!Array.isArray(rows)||rows.length>NET_ROOM_ROWS)return;const id=c.netId,S=R.session;let top=-1;
  for(const a of rows)if(Array.isArray(a)&&a.length===11&&a.every(Number.isFinite)&&Number.isSafeInteger(a[0])&&a[0]>=S.oldest&&a[0]<=S.head+S.history*2)top=Math.max(top,a[0]);
  // Frame numbers restart in every room epoch. Driver contexts survive match restarts, and c.rbRow belongs
  // to snapshot-mode prediction; neither can store this epoch's resume watermark.
  const seen=R.resumeRows||(R.resumeRows=new Map()),fresh=top>(seen.get(id)??-1);if(fresh)seen.set(id,top);if(!fresh||!R.suspended?.has(id)||R.resumeAt?.has(id))return;
  // Leave room for one sample delay plus the one-way trip; the existing grace still bounds a stalled resume.
  const lead=(R.delay??NET_ROOM_DELAY)+2+Math.ceil((c.ping||0)/20),f=Math.max(R.session.head+lead,(R.neutralUntil?.get(id)??-1)+1);
  (R.resumeAt||(R.resumeAt=new Map())).set(id,f);(R.resumeBy||(R.resumeBy=new Map())).set(id,performance.now()+(f-R.session.head)*NET_ROOM_MS+clamp((c.ping||0)*2+100,300,1000));}
function netRoomHostData(conn,d){if(!/^rb/.test(d.t||''))return false;const R=NETROOM,c=ONL.conns.get(conn);if(!R||!c||c.watch||d.ep!==R.epoch)return true;
  if(d.t==='rbReady'){conn._rbReady=true;R.ready.add(c.netId);netRoomMaybeGo(R);}
  else if(d.t==='rbFail'){if(d.why==='slow'){ONL.rbSlow=true;netRoomFail((c.name||'A driver')+"'s computer could not keep up");}else{const why=typeof d.why==='string'?d.why.replace(/[^\w .,'()\/-]/g,'').slice(0,170):'';
      netRoomFail((c.name||'a driver')+(!why||/out of sync/.test(why)?"'s game got out of sync":"'s game could not run rollback ("+why+")")+", so the room switched to host snapshots (the match goes on)");}}
  else if(d.t==='rbIn'&&R.session){
    const last=Array.isArray(d.rows)?d.rows.at(-1):null,f=Array.isArray(last)?last[0]:null,inputs=R.session.inputs.get(c.netId),had=inputs?.has(f);
    netRoomResume(R,c,d.rows);const expired=netRoomAccept(R,c.netId,d.rows);R.acks.set(c.netId,netRoomAck(R,d.ak));if(Number.isFinite(d.p))c.ping=clamp(d.p,0,5000);
    const latest=inputs?.get(f);
    if(!had&&latest&&R.phase==='running'&&!NetRollback.same(latest,R.session.at(c.netId,f-1)))netRoomRelayInput(R,conn,c.netId);
    const sig=latest?.join(',');if(sig&&sig!==c.inSig){c.inSig=sig;c.activeAt=performance.now();}if(expired&&performance.now()-(conn._rbRecovery||0)>1000){conn._rbRecovery=performance.now();netRoomCheckpoint(R,conn);}netBgKick();}
  else if(d.t==='rbDiagReq'&&Number.isSafeInteger(d.f)&&!conn._rbDiag){const w=R.sentChecks?.get(d.f);if(w){conn._rbDiag=true;conn.send({t:'rbDiag',ep:R.epoch,f:d.f,wire:w});}}
  else if(d.t==='rbRecover'&&performance.now()-(conn._rbRecovery||0)>1000){conn._rbRecovery=performance.now();netRoomCheckpoint(R,conn);}
  return true;}
function netRoomMergeAcks(R,rows,revision){if(!Number.isSafeInteger(revision)||revision<0)return;const ack=netRoomAck(R,rows);
  // Reliable neutral overrides may arrive after a fast-lane ACK. Do not commit effects or discard the local
  // journal on that ACK until the corresponding authoritative correction has actually been applied.
  if(revision>(R.appliedRevision??0)){const pending=R.deferredAcks||(R.deferredAcks={revision,rows:new Map()});pending.revision=Math.max(pending.revision,revision);
    for(const [id,f]of ack)pending.rows.set(id,Math.max(pending.rows.get(id)??-1,f));return;}
  for(const [id,f]of ack)R.acks.set(id,Math.max(R.acks.get(id)??-1,f));}
function netRoomFlushAcks(R){const pending=R.deferredAcks;if(pending&&pending.revision<=(R.appliedRevision??0)){R.deferredAcks=null;netRoomMergeAcks(R,[...pending.rows],pending.revision);}}
function netRoomClientData(d){if(d.t==='room'&&NETROOM){netRoomStop();return false;}if(d.t==='s'&&NETROOM&&!ONL.watch)return true;if(!/^rb/.test(d.t||''))return false;
  if(d.t==='rbBoot'&&ONL.role==='client'&&!ONL.watch){netRoomBoot(d);return true;}if(d.t==='rbStop'){netRoomStop();if(d.why)toast('Rollback: '+d.why+(/snapshots/.test(d.why)?'.':'. Continuing with host snapshots.'),true);return true;}
  const R=NETROOM;if(!R||d.ep!==R.epoch)return true;
  if(d.t==='rbGo'){R.hostStart=d.start;const at=ONL.clock?.toLocal(d.start);R.startAt=at??performance.now()+(d.start-d.ht)-(ONL.rtt||0)/2;R.phase='running';paused=false;netSay('');}
  else if(d.t==='rbOverride'&&R.session&&R.session.players.includes(d.id)&&Array.isArray(d.rows)&&d.rows.length<=16&&Number.isSafeInteger(d.rv)&&d.rv>(R.appliedRevision??0)){
    if(d.rv!==(R.appliedRevision??0)+1){netRoomRecover(R);return true;}
    for(const a of d.rows){if(!Array.isArray(a)||a.length!==11||!a.every(Number.isFinite)||!Number.isSafeInteger(a[0]))continue;
      if(a[0]<R.session.oldest||R.session.correct(d.id,a[0],a.slice(1))==='invalid'){netRoomRecover(R);continue;}}
    R.neutralFrames=(R.neutralFrames||0)+d.rows.length;R.appliedRevision=d.rv;netRoomFlushAcks(R);}
  else if((d.t==='rbIn'||d.t==='rbAck')&&R.session){if(d.t==='rbIn'&&R.session.players.includes(d.id)){if(netRoomAccept(R,d.id,d.rows))netRoomRecover(R);}
    netRoomMergeAcks(R,d.ak,d.rv);if(Number.isSafeInteger(d.hf))R.hostFrame=Math.max(R.hostFrame,d.hf);}
  else if(d.t==='rbDiag'&&typeof d.wire==='string'&&R.firstMismatch?.f===d.f){try{R.diff=netRoomStateDiff(NetState.unpack(d.wire),NetState.unpack(R.firstMismatch.wire));if(!R.diff.length)R.diff=netRoomWireDiff(d.wire,R.firstMismatch.wire);window.__rbDiff={f:d.f,diff:R.diff,host:d.wire,mine:R.firstMismatch.wire};console.warn('Rollback: first differences from the host at frame '+d.f+':',R.diff.slice(0,8).join(' | '));}catch(e){}}
  else if(d.t==='rbHash'&&Number.isSafeInteger(d.f)&&typeof d.hash==='string'){if(!Number.isSafeInteger(d.rv)||d.rv<0)return true;R.checks.set(d.f,{hash:d.hash,revision:d.rv});while(R.checks.size>8)R.checks.delete(R.checks.keys().next().value);}
  else if(d.t==='rbState'&&R.session){try{if(!Number.isSafeInteger(d.rv)||d.rv<0)throw Error('Invalid checkpoint revision');if(d.rv<(R.appliedRevision??0))return true;
      // Everything this page already committed from the checkpoint on (the journal, then the longer own log), at ANY
      // distance: frames past the reset session's window are held and replayed by netRoomSample, never polled again.
      const pending=new Map([...R.session.inputs.get(ONL.me)].filter(([f])=>f>=d.f));
      for(const [f,v]of R.ownLog||[])if(f>=d.f&&!pending.has(f))pending.set(f,v);
      const state=NetState.unpack(d.wire);R.session.reset(d.f,state,d.base,{discardInputs:true});R.acks.clear();R.appliedRevision=d.rv;R.deferredAcks=null;R.recoveryPending=0;
      for(const [id,rows]of Array.isArray(d.inputs)?d.inputs.slice(0,6):[])if(R.session.players.includes(id)&&Array.isArray(rows))for(const row of rows.slice(0,64))if(Array.isArray(row)&&row.length===11)R.session.submit(id,row[0],row.slice(1));
      // A command sent before recovery can still be travelling to the host. Restore its original value
      // wherever the checkpoint has no authoritative row, so a retransmission cannot disagree with it.
      const own=R.session.inputs.get(ONL.me),edge=d.f+2*R.session.history;R.held=new Map();
      for(const [f,v] of [...pending].sort((a,b)=>a[0]-b[0]))if(!own.has(f)){if(f<=edge)R.session.submit(ONL.me,f,v);else R.held.set(f,v);}
      // The old local journal may have expired ahead of this confirmed checkpoint. Reconstruct the server's known
      // entries first; use neutral for any genuinely lost local holes so stale shooting cannot be resurrected.
      const last=Math.max(d.f-1,...own.keys());for(let f=d.f;f<=last;f++)if(!own.has(f))R.session.submit(ONL.me,f,NetRollback.ZERO);R.nextSample=last+1;
      for(const f of R.held.keys())if(f<=last)R.held.delete(f);
      R.emitted=Math.max(R.emitted,d.f-1);R.effects.clear();R.checks.clear();R.recoveries=(R.recoveries||0)+1;rebuildBallMesh();}catch(e){netRoomFail('checkpoint recovery failed');}}
  return true;}
// Recovery is pending from the first request, also when a repeat is held back by the one-a-second limit: until the host's
// checkpoint arrives this page's history is known to be wrong (e.g. a neutral override for a frame older than it keeps), so
// its own checks are not compared and the request is repeated each second (NET_ROOM_RECOVERY_TIMEOUT still bounds it).
function netRoomRecover(R){const now=performance.now();R.recoveryPending=R.recoveryPending||now;if(now-R.lastRecovery<1000)return;R.lastRecovery=now;netSend({t:'rbRecover',ep:R.epoch});}
function netRoomMismatch(R){const now=performance.now();R.mismatches=(R.mismatches||0)+1;R.desyncTimes=(R.desyncTimes||[]).filter(t=>now-t<NET_ROOM_DESYNC_WINDOW);R.desyncTimes.push(now);
  if(R.desyncTimes.length>=NET_ROOM_DESYNC_LIMIT){netRoomFail('this computer got out of sync with the host'+(R.diff?.length?' (first difference: '+R.diff[0].split(' ')[0].replace(/^s\./,'').slice(0,60)+')':'')+', so the room switched to host snapshots (the match goes on)');return false;}netRoomRecover(R);return true;}
function netRoomCommit(R){if(R.session.work||R.session.dirty!=null)return;const acknowledged=ONL.role==='host'?R.session.confirmed:Math.min(...R.session.players.map(id=>R.acks.get(id)??-1));
  const end=Math.min(R.session.head-1,R.session.confirmed,acknowledged),home=SPLIT.c[0];
  for(let f=R.emitted+1;f<=end;f++){for(const event of R.effects.get(f)||[]){const c=SPLIT.c.find(c=>c.netId===event.id);if(c)useCtx(c);try{event.fn(...event.args);}finally{useCtx(home);}}R.effects.delete(f);R.emitted=f;}
  for(const f of R.effects.keys())if(f<R.session.oldest)R.effects.delete(f);}
// A joiner's room clock follows the host's (estimated from stamped ping answers, net_clock.js) for the whole match. A better
// estimate never jumps the clock: a jump later would freeze the picture, a jump earlier would run a burst of frames at once.
// It slews at 2 % of real time (10 % while more than 50 ms off), i.e. the page runs that much faster or slower until aligned.
const NET_ROOM_REPLAY_MS=24,NET_ROOM_PING_MS=500,NET_ROOM_SLEW=.02,NET_ROOM_SLEW_FAST=.1,NET_ROOM_SLEW_FAST_MS=50;
function netRoomClockFollow(R,dt){if(R.hostStart==null)return;const at=ONL.clock?.toLocal(R.hostStart);if(at==null)return;
  const err=at-R.startAt,step=(dt||0)*1000*(Math.abs(err)>NET_ROOM_SLEW_FAST_MS?NET_ROOM_SLEW_FAST:NET_ROOM_SLEW);R.startAt+=clamp(err,-step,step);R.clockErr=err;}
const NET_ROOM_HOST_STALL_FRAMES=10;  // 200 ms of additional silence after the first host frame
function netRoomFrame(now,dt){const R=NETROOM;if(!R||!SPLIT)return;
  // stamped when it leaves (net_clock.js): now is this frame's start, earlier by the work the frame did before this point
  if(ONL.role==='client'&&now-ONL.lastPing>NET_ROOM_PING_MS){ONL.lastPing=now;netFastSend(ONL.host,{t:'ping',c:performance.now()});}
  if(ONL.role==='client')netRoomClockFollow(R,dt);
  const changed=netRoomSignature()!==R.signature||!!R.identities&&simCtxs().some(c=>R.identities.get(c.netId)!==c.player||R.profiles.get(c.netId)!==c.RP||R.interiors.get(c.netId)!==c.RP._interior);
  if(ONL.role==='host'&&changed){netRoomStart({resetMatch:false});return;}
  if(ONL.role==='client'&&R.phase!=='prepare'&&changed){netRoomFail('local physics configuration changed');return;}
  if(R.phase!=='running'){if(ONL.role==='host'&&now-R.born>20000)netRoomFail('a driver did not finish loading');return;}
  if(R.meshes&&simCtxs().some(c=>R.meshes.get(c.netId)!==c.mesh)){try{simConfigureReferences(false);R.meshes=new Map(simCtxs().map(c=>[c.netId,c.mesh]));}catch(e){netRoomFail('robot asset references changed');return;}}
  if(R.recoveryPending&&now-R.recoveryPending>NET_ROOM_RECOVERY_TIMEOUT){netRoomFail('checkpoint recovery did not complete');return;}
  if(R.recoveryPending&&now-R.lastRecovery>=1000)netRoomRecover(R);
  if(now<R.startAt)return;let target=Math.max(0,Math.floor((now-R.startAt)/NET_ROOM_MS));
  if(ONL.role==='client'){
    // A busy host stops stamping frames. Let joiners use the spare rollback history through that gap.
    // Keep room for inputs the host itself may be predicting. Session.advance still enforces the
    // separate prediction limit from the last contiguous inputs.
    const networkLead=Math.ceil((ONL.rtt||120)/(2*NET_ROOM_MS))+2;
    const spareHistory=R.session.history-R.session.predict-1-networkLead;
    const stallLead=R.hostFrame>0?clamp(spareHistory,0,NET_ROOM_HOST_STALL_FRAMES):0;
    target=Math.min(target,R.hostFrame+networkLead+stallLead);
  }
  target=Math.min(target,R.session.head+R.session.history);R.target=target;
  try{netRoomSample(R);const next=R.nextSample;
  if(ONL.role==='client')netRoomSend(R,now);
  netRoomDeadlines(R,now);
  // Normally 8 ms per display frame. Behind the room clock (a step costs more than the budget, so a slower display
  // would only ever get one step), catch up with up to 14 ms: falling behind for good is worse than one longer frame.
  // A page that draws slowly (heavy graphics on a weak GPU) gets few display frames: while behind, it may use up to 60 % of
  // the time between them (14-45 ms), or it could never catch up even with most of its time idle.
  // A replay (another driver's late controls) holds the picture still until it finishes: split over display frames it only
  // shows the same picture for longer, so it may use up to 24 ms of one frame (a long replay is still split).
  const lag=target-R.session.head,replay=!!R.session.work||R.session.dirty!=null,begin=performance.now(),
    res=R.session.advance(target,{budgetMs:Math.max(lag>=3?clamp((dt||0)*600,14,45):8,replay?NET_ROOM_REPLAY_MS:0),maxSteps:replay?24:12});PERF.sim+=performance.now()-begin;if(NETROOM!==R)return;if(netRoomSlow(R,now,target,res))return;
  if(ONL.role==='host'||R.nextSample!==next)netRoomSend(R,now);
  netRoomCommit(R);
  if(ONL.role==='host'&&now-R.lastCheck>1000&&!R.session.work&&R.session.dirty==null){R.lastCheck=now;const f=netRoomSafeFrame(R),state=R.session.states.get(f);if(state){const hash=NetState.checksum(state);(R.sentChecks||(R.sentChecks=new Map())).set(f,NetState.pack(state));if(R.sentChecks.size>4)R.sentChecks.delete(R.sentChecks.keys().next().value);for(const [conn,c]of ONL.conns)if(conn.open&&!c.watch&&conn._rbReady)netFastSend(conn,{t:'rbHash',ep:R.epoch,rv:R.revision??0,f,hash});}}
  if(ONL.role==='client'&&!R.recoveryPending&&!R.session.work&&R.session.dirty==null)for(const [f,check]of R.checks){if(check.revision>(R.appliedRevision??0))continue;const {hash}=check;const state=R.session.states.get(f);if(state&&f<=R.session.confirmed+1){R.checks.delete(f);if(NetState.checksum(state)!==hash){if(!R.firstMismatch){R.firstMismatch={f,wire:NetState.pack(state)};netSend({t:'rbDiagReq',ep:R.epoch,f});}if(!netRoomMismatch(R))return;}}else if(f<R.session.oldest){R.checks.delete(f);netRoomRecover(R);}}
  }catch(e){if(NETROOM!==R)return;try{simLoad(R.session.present);}catch(restore){console.warn('Could not restore rollback checkpoint',restore);}console.warn('Rollback room failed',e);netRoomFail('rollback processing failed');}
}
// A computer that cannot keep up (behind the room clock while not waiting for anyone's controls) for 3 s sends the whole
// room back to host snapshots, which only the host simulates. Hidden tabs and the first 2 s after the start are exempt.
function netRoomSlow(R,now,target,res){const behind=target-R.session.head;
  if(document.hidden||now-R.startAt<2000||res.waiting||behind<=NET_ROOM_SLOW_FRAMES){R.slowSince=null;return false;}
  R.slowSince??=now;if(now-R.slowSince<3000)return false;
  if(ONL.role==='host'){ONL.rbSlow=true;netRoomFail('the host computer cannot keep up');}
  else{const ep=R.epoch;netRoomStop();netSend({t:'rbFail',ep,why:'slow'});toast('Rollback: this computer could not keep up. The room continues with host snapshots.',true);}
  return true;}
const NET_ROOM_SLOW_FRAMES=15;
function netStartRoomMatch(){if(ONL.role!=='host'){if(netAmLead()){netSend({t:'lead',a:'start'});closeMenu();}return;}
  netPromoteLate();ONL.overAt=0;   // drivers who joined during the last match start this one with everyone
  if(SPLIT.c[0].S.netRoomRollback&&!ONL.rbSlow){netRoomStart().then(ok=>{if(!ok&&!NETROOM)netStartRoomLegacy();});closeMenu();return;}netRoomStop();netStartRoomLegacy();}
function netStartRoomLegacy(){if(match.on)$('b-match').click();$('b-match').click();netBroadcast({t:'go'});closeMenu();}
function netRoomSetting(f,v){if(!NETROOM||ONL.role!=='client'||!SIM_CONFIG_KEYS.includes(f.k))return false;
  if(['fieldCentric','speedLimit','speedAt12','autoAlign','rotCap','maxRot','mass','moi'].includes(f.k)){
    netSend({t:'pref',drv:netDrvOf({...SPLIT.c[0].S,[f.k]:v})});return true;}
  // Retain existing settings behavior through the established mode while broader configuration events are added.
  netRoomFail('a physics setting changed');return false;}

/* One coherent draw clock for robots AND fuel. The physics stays at its original substeps; a 144 Hz display draws
   between complete 20 ms states. Temporary view objects are never saved into the simulation contexts. */
function netRoomFloorSample(a,b,u,i,p){const x=a?.balls[i],y=b?.balls[i];
  if(!x||!y||x.st!=='floor'||y.st!=='floor'||x.own||y.own||!Number.isFinite(x.x)||!Number.isFinite(x.y)||!Number.isFinite(x.z)||!Number.isFinite(y.x)||!Number.isFinite(y.y)||!Number.isFinite(y.z))return false;
  p.x=x.x+(y.x-x.x)*u;p.y=x.y+(y.y-x.y)*u;p.z=x.z+(y.z-x.z)*u;
  // The draw path is linear between 20 ms checkpoints; preserve that slope, including a held newest sample.
  p.vx=(y.x-x.x)*50;p.vy=(y.y-x.y)*50;return true;}
// Rebase ONLY a revised floor trajectory, at the same timestamp as the previous drawing. Ordinary motion
// gets no low-pass filter or additional playout delay. This state belongs to presentation, never a checkpoint.
function netRoomFuelCorrections(R,draw,dt){const old=R.draw,offsets=R.fuelOffsets||(R.fuelOffsets=[]),rows=R.fuelDrawRows||(R.fuelDrawRows=[]),contacts=R.fuelDrawContacts||(R.fuelDrawContacts=[]),
    scratch=R.fuelDrawScratch||(R.fuelDrawScratch=[{},{},{}]),[before,after,current]=scratch,limit=BALL_R;
  const revised=old&&(old.rewinds!==draw.rewinds||old.recoveries!==draw.recoveries),lo=old&&Math.floor(old.at),hi=old&&Math.min(R.session.head,lo+1),
    a=revised?R.session.states.get(lo):null,b=revised?R.session.states.get(hi):null,elapsed=Math.max(0,Math.min(dt,.1)),w=24,e=Math.exp(-w*elapsed);
  if(!revised&&!R.fuelCorrectionsActive)return;
  contacts.length=0;offsets.length=draw.balls.length;rows.length=draw.balls.length;let active=0;
  for(let i=0;i<draw.balls.length;i++){const v=draw.balls[i],p=v._drawWorld;
    if(!p||dt>.1||!netRoomFloorSample(draw.a,draw.b,draw.at-Math.floor(draw.at),i,current)){offsets[i]=null;continue;}
    let q=offsets[i];if(revised){const shown=old.balls[i]?._drawWorld;
      if(shown&&a&&b&&netRoomFloorSample(old.a,old.b,old.at-lo,i,before)&&netRoomFloorSample(a,b,old.at-lo,i,after)&&Math.hypot(shown[0]-after.x,shown[1]-after.y)<=limit){
        q=offsets[i]={x:shown[0]-after.x,y:shown[1]-after.y,vx:before.vx+(q?.vx||0)-after.vx,vy:before.vy+(q?.vy||0)-after.vy};
      }else q=offsets[i]=null;}
    const row=rows[i]||(rows[i]={});row.x=row.rx=p[0];row.y=row.ry=p[1];row.z=p[2];row.i=i;row.active=false;contacts.push(row);
    if(!q)continue;
    // Elevated stack/support trajectories remain exact anchors; do not shift them into a CAD mechanism.
    if(current.z>bumpAt(current.x,current.y)+BALL_R+.03){offsets[i]=null;continue;}
    // Exact critically damped update is stable across display rates; no render-sized Euler impulse.
    const cx=q.vx+w*q.x,cy=q.vy+w*q.y;q.x=(q.x+cx*elapsed)*e;q.y=(q.y+cy*elapsed)*e;q.vx=(q.vx-w*cx*elapsed)*e;q.vy=(q.vy-w*cy*elapsed)*e;
    if(Math.hypot(q.x,q.y)>limit||Math.abs(q.x)+Math.abs(q.y)<1e-5&&Math.abs(q.vx)+Math.abs(q.vy)<1e-4){offsets[i]=null;continue;}
    row.x+=q.x;row.y+=q.y;row.active=true;row.sx=row.x;row.sy=row.y;active++;
  }
  R.fuelCorrectionsActive=active>0;if(!active)return;
  // Anchors use the corrected trajectory. Only bodies with a draw offset may move; no offset propagates
  // across the untouched pile. Retain any baseline physics overlap instead of manufacturing extra separation.
  const diameter=BALL_R*2,diameter2=diameter*diameter;
  for(let pass=0;pass<6;pass++){netFuelGrid(contacts,true);
    for(let i=0;i<contacts.length;i++){const A=contacts[i];if(!A.active)continue;const nb=netFuelNear(A.x,A.y);
      for(let t=0;t<nb.n;t++){const j=nb.u[t],B=contacts[j];if(j===i||B.active&&j<i)continue;
        const dz=A.z-B.z,target2=diameter2-dz*dz;if(target2<=0)continue;
        const rx=A.rx-B.rx,ry=A.ry-B.ry,raw=Math.hypot(rx,ry),target=Math.min(Math.sqrt(target2),raw);let dx=A.x-B.x,dy=A.y-B.y,d=Math.hypot(dx,dy);
        if(d>=target-.0001)continue;
        if(raw>1e-8&&dx*rx+dy*ry<=0){dx=rx/raw;dy=ry/raw;d=(A.x-B.x)*dx+(A.y-B.y)*dy;}
        else if(d>1e-8){dx/=d;dy/=d;}else if(raw>1e-8){dx=rx/raw;dy=ry/raw;}else continue;
        const pen=target-d-.0001,f=B.active ? .5 : 1;A.x+=dx*pen*f;A.y+=dy*pen*f;if(B.active){B.x-=dx*pen*.5;B.y-=dy*pen*.5;}
      }
    }
    for(const q of contacts)if(q.active)netRoomFuelDrawBounds(q,draw.ctx);
  }
  for(const row of contacts)if(row.active&&Math.hypot(row.x-row.rx,row.y-row.ry)>limit){offsets[row.i]=null;row.active=false;row.x=row.rx;row.y=row.ry;}
  // If a packed corner cannot accommodate the correction in the bounded passes, use the exact trajectory.
  // Never hide a replay jump by publishing a newly intersecting pile. Nothing has been written to draw yet.
  netFuelGrid(contacts,true);for(let i=0;i<contacts.length;i++){const A=contacts[i];if(!A.active)continue;const nb=netFuelNear(A.x,A.y);
    for(let t=0;t<nb.n;t++){const j=nb.u[t],B=contacts[j];if(j===i||B.active&&j<i)continue;
      const dz=A.z-B.z,rx=A.rx-B.rx,ry=A.ry-B.ry,target=Math.max(0,Math.min(diameter,Math.hypot(rx,ry,dz))-.001),dx=A.x-B.x,dy=A.y-B.y;
      if(dx*dx+dy*dy+dz*dz<target*target){offsets.fill(null);R.fuelCorrectionsActive=false;return;}}}
  for(const row of contacts)if(row.active){const q=offsets[row.i];
    q.x=row.x-row.rx;q.y=row.y-row.ry;if(Math.abs(row.x-row.sx)+Math.abs(row.y-row.sy)>1e-6)q.vx=q.vy=0;
    const p=draw.balls[row.i]._drawWorld;p[0]=row.x;p[1]=row.y;}
}
function netRoomFuelDrawBounds(q,ctx){for(const {player:p}of ctx.values()){
    const z=(p.tz||0)+(p.bumperBottom??.03);if(q.z+BALL_R<=z||q.z-BALL_R>=z+.127)continue;
    const r=circleVsBot(p,q.x,q.y,BALL_R);if(!r)continue;const raw=circleVsBot(p,q.rx,q.ry,BALL_R),pen=Math.max(0,r.pen-(raw?.pen||0));q.x-=r.nx*pen;q.y-=r.ny*pen;
  }
  // Keep the host's foam give and any pre-existing baseline penetration. These queries change no live velocities.
  const r=BALL_R-FUEL_WALL_GIVE;q.x=clamp(q.x,Math.min(r,q.rx),Math.max(L-r,q.rx));q.y=clamp(q.y,Math.min(r,q.ry),Math.max(W-r,q.ry));
  const sd=FMAP.sdfB;if(sd&&q.z<=bumpAt(q.rx,q.ry)+BALL_R+.03){const target=Math.min(fuelAtPerimeter(q)?r:BALL_R,sdfAt(sd,q.rx,q.ry)),d=sdfAt(sd,q.x,q.y);
    if(d<target){const g=sdfGrad(sd,q.x,q.y),n=Math.hypot(g[0],g[1])||1;q.x+=g[0]*(target-d)/n;q.y+=g[1]*(target-d)/n;}}
}
// A rewind or checkpoint recovery can move a robot in the frames being drawn (another driver's controls arrived after their
// frame was predicted). Drawn as it is, the robot jumps. Instead it is drawn from where it was just shown and eases onto the
// corrected path: the offset is the shown pose minus the corrected pose at the same moment, and it fades (time constant 0.12 s,
// FRS's offset for other robots; 30 ms for this page's robot and within 0.8 m of it, so contacts look right). The physics,
// checkpoints and collision poses never see it. Late turning controls can revise the heading by over 90 degrees at 200 ms,
// so any heading eases; a move over 1 m (a checkpoint recovery after a desync) is shown as it is.
/* picture clock (netRoomBeginDraw): its delay behind the room's frame clock (frames), the share of real time it runs faster or
   slower to reach that moment (5 % per frame behind it, at most NET_ROOM_DRAW_CATCH) and the offset (frames) jumped instead */
const NET_ROOM_DRAW_D=1.1,NET_ROOM_DRAW_TRIM=.05,NET_ROOM_DRAW_CATCH=.25,NET_ROOM_DRAW_SNAP=10,NET_ROOM_DRAW_SOFT=1/3,NET_ROOM_DRAW_APPROACH=.05,NET_ROOM_DRAW_TAU=.12,NET_ROOM_DRAW_TAU_NEAR=.03,NET_ROOM_DRAW_NEAR=.8,NET_ROOM_DRAW_MAX=1;
function netRoomRobotRevisions(R){const old=R.draw,offsets=R.robotOffsets||(R.robotOffsets=new Map());
  if(!old||old.rewinds===R.session.stats.rewinds&&old.recoveries===(R.recoveries||0))return;
  const lo=Math.floor(old.at),hi=Math.min(R.session.head,lo+1),A=R.session.states.get(lo),B=R.session.states.get(hi),u=old.at-lo;
  for(const [id,view]of old.ctx){const shown=view.player,pa=A?.r['player:'+id],pb=B?.r['player:'+id];
    if(!pa||!pb){offsets.delete(id);continue;}
    const x=shown.x-(pa.x+(pb.x-pa.x)*u),y=shown.y-(pa.y+(pb.y-pa.y)*u),th=wrapPi(shown.th-(pa.th+wrapPi(pb.th-pa.th)*u));
    if(Math.hypot(x,y)>NET_ROOM_DRAW_MAX)offsets.delete(id);else offsets.set(id,{x,y,th});}}
function netRoomRobotOffset(R,id,p,dt){const o=R.robotOffsets?.get(id);if(!o)return;
  const me=R.draw?.ctx.get(SPLIT.c[0].netId)?.player,near=id===SPLIT.c[0].netId||me&&Math.hypot(p.x-me.x,p.y-me.y)<NET_ROOM_DRAW_NEAR;
  const k=Math.exp(-Math.max(0,Math.min(dt||0,.1))/(near?NET_ROOM_DRAW_TAU_NEAR:NET_ROOM_DRAW_TAU));o.x*=k;o.y*=k;o.th*=k;
  if(Math.abs(o.x)+Math.abs(o.y)<1e-4&&Math.abs(o.th)<1e-4){R.robotOffsets.delete(id);return;}
  p.x+=o.x;p.y+=o.y;p.th+=o.th;}
/* The picture's moment (frames), drawn NET_ROOM_DRAW_D frames behind the room's frame clock `sched` so it moves at exactly real
   time (2026-11-28). It used to chase the newest frame, which steps every 20 ms while the screen draws every 16.7 ms: the
   picture ran at 0.85 to 1.5 times real time, about 590 changes a minute even on a calm link, so fast fuel visibly slowed
   down and sped up. (The newest frame lags the clock by 0 to 1 frame, p90 0.96; the delay was about 0.8 frame.) When the
   simulation is further behind (a slow frame, a replay of late controls: about 1 % of frames), the newest frame is
   approached gradually as before. The picture then catches up 5 %
   faster than real time, up to 25 % after a long stall, so it and this page's own robot are not left behind for long; it
   slows by at most 5 % to fall back to its moment, and a large offset (a recovery) is jumped. */
function netRoomDrawClock(at,sched,dt,head,oldest){const adv=Math.max(0,dt)*1000/NET_ROOM_MS,ideal=sched-NET_ROOM_DRAW_D;
  if(at==null||Math.abs(ideal-at)>NET_ROOM_DRAW_SNAP)return Math.max(oldest,Math.min(head,ideal));
  if(ideal<=head){const e=ideal-(at+adv),up=adv*clamp(NET_ROOM_DRAW_TRIM*e,NET_ROOM_DRAW_TRIM,NET_ROOM_DRAW_CATCH);
    return Math.max(oldest,Math.min(head,at+adv+clamp(e,-NET_ROOM_DRAW_TRIM*adv,up)));}
  const gap=head-at,step=Math.min(adv,Math.max(0,gap-NET_ROOM_DRAW_SOFT)+Math.min(gap,NET_ROOM_DRAW_SOFT)*(1-Math.exp(-Math.max(0,dt)/NET_ROOM_DRAW_APPROACH)));
  return Math.max(oldest,Math.min(head,at+Math.max(0,step)));}
function netRoomBeginDraw(now,dt){const R=NETROOM;if(!R?.session||R.phase!=='running'||!R.session.head)return false;
  if(!R.session.work&&R.session.dirty==null){const head=R.session.head,oldest=R.session.oldest;
    R.drawAt=netRoomDrawClock(R.drawAt,(now-R.startAt)/NET_ROOM_MS,dt,head,oldest);
    const lo=Math.floor(R.drawAt),hi=Math.min(head,lo+1),a=R.session.states.get(lo),b=R.session.states.get(hi);
    if(a&&b){const u=R.drawAt-lo,lerp=(x,y)=>(x||0)+((y||0)-(x||0))*u,ang=(x,y)=>(x||0)+wrapPi((y||0)-(x||0))*u,ctx=new Map(),holdersA=new Map(),holdersB=new Map(),views=new Map();
      netRoomRobotRevisions(R);
      for(const c of SPLIT.c){const id=c.netId,pa=a.r['player:'+id],pb=b.r['player:'+id],ra=a.r['RS:'+id],rb=b.r['RS:'+id];if(!pa||!pb||!ra||!rb)continue;
        const p={...pb};for(const k of ['x','y','tz','pitch','roll','vx','vy','w'])p[k]=lerp(pa[k],pb[k]);p.th=ang(pa.th,pb.th);netRoomRobotOffset(R,id,p,dt);p.mods=pb.mods.map((m,i)=>({...m,az:ang(pa.mods[i].az,m.az),spin:lerp(pa.mods[i].spin,m.spin)}));
        const rs={...rb,shot:{...rb.shot}};for(const k of ['deploy','slide','push','hoodDeg','hood','block','rpm','rpmT','aimX','aimY'])rs[k]=lerp(ra[k],rb[k]);rs.turret=ang(ra.turret,rb.turret);
        if(rb.tur)rs.tur=rb.tur.map((t,i)=>({...t,turret:ang(ra.tur?.[i]?.turret,t.turret),hoodDeg:lerp(ra.tur?.[i]?.hoodDeg,t.hoodDeg)}));
        holdersA.set(ra,id);holdersB.set(rb,id);ctx.set(id,{player:p,RS:rs});
        const v=c.mesh?.userData.terrainPose,k=v?._tv===undefined?1:.25;views.set(id,{player:{...p,tz:(v?.vz??p.tz)+(p.tz-(v?.vz??p.tz))*k,pitch:(v?.vp??p.pitch)+(p.pitch-(v?.vp??p.pitch))*k,roll:(v?.vr??p.roll)+(p.roll-(v?.vr??p.roll))*k}});}
      const local=o=>{if(o.st==='feed'){const f=Math.min(1,o.ft/Math.max(1e-9,o.fd));return [o.f0[0]+(o.f1[0]-o.f0[0])*f,o.f0[1]+(o.f1[1]-o.f0[1])*f,o.f0[2]+(o.f1[2]-o.f0[2])*f];}return [o.hx,o.hy,o.hz];};
      const point=(o,state,holders)=>{if(!o||o.st==='hub'&&(!o.hubP||o.hubHide))return null;const id=holders.get(o.own),p={};
        if(id!=null&&['held','feed','intake'].includes(o.st)){const xyz=local(o);if(!xyz.every(Number.isFinite))return null;netFuelWorld(...xyz,id+1,new Map([[id,{player:state.r['player:'+id]}]]),p);return p;}
        return Number.isFinite(o.x)&&Number.isFinite(o.y)?{x:o.x,y:o.y,z:o.z??BALL_R}:null;};
      R.drawQ=R.drawQ||[];const visualBalls=balls.map((live,i)=>{const aa=a.balls[i],bb=b.balls[i]||aa,p0=point(aa,a,holdersA),p1=point(bb,b,holdersB),v={...live,q:R.drawQ[i]||(R.drawQ[i]=live.q.clone())};
        let p=null;const ha=holdersA.get(aa?.own),hb=holdersB.get(bb?.own);
        if(p0&&p1&&ha!=null&&ha===hb&&['held','feed','intake'].includes(aa.st)&&['held','feed','intake'].includes(bb.st)){
          const l0=local(aa),l1=local(bb),xyz=l0.map((n,k)=>lerp(n,l1[k]));v.hx=xyz[0];v.hy=xyz[1];v.hz=xyz[2];p={};netFuelWorld(...xyz,ha+1,views,p);
        }else if(p0&&p1)p={x:lerp(p0.x,p1.x),y:lerp(p0.y,p1.y),z:lerp(p0.z,p1.z)};else if(p0&&u<1)p=p0;else if(p1&&u>=1)p=p1;
        v._drawWorld=p?[p.x,p.y,p.z]:null;v._drawHidden=!p;v._drawSample=true;return v;});
      const index=new Map(b.balls.map((v,i)=>[v,i]));for(const [id,v]of ctx){const rs=b.r['RS:'+id];for(const k of ['hb','feedQ','intakeQ'])v.RS[k]=(rs[k]||[]).map(o=>visualBalls[index.get(o)]).filter(Boolean);}
      const draw={ctx,balls:visualBalls,a,b,at:R.drawAt,rewinds:R.session.stats.rewinds,recoveries:R.recoveries||0};netRoomFuelCorrections(R,draw,dt);
      const pins=new Set([a,b]),old=R.drawStates||new Set();for(const state of pins)if(!old.has(state))R.session.pin(state);R.draw=draw;R.drawStates=pins;for(const state of old)if(!pins.has(state))R.session.unpin(state);}}
  if(!R.draw)return false;R.realBalls=balls;R.inDraw=true;balls=R.draw.balls;netRoomDrawContext(SPLIT.c[0]);return true;}
function netRoomDrawContext(c){if(!c||!SPLIT)return;const view=NETROOM.draw.ctx.get(c.netId);CUR=c;player=view?.player||c.player;RS=view?.RS||c.RS;
  ({RP,battery,stick,S,camera,look,camMode,ROBOT3D,CAD}=c);playerMesh=c.mesh;FMAP.sdfP=c.sdfP;FMAP.sdfN=c.sdfN;}
function netRoomEndDraw(){const R=NETROOM;if(!R?.inDraw)return;balls=R.realBalls;R.inDraw=false;CUR=null;useCtx(SPLIT.c[0]);}

// Paths where the host's checked state and this page's state differ (first 40), for out-of-sync reports: "r.player:3.x host=1.2 here=1.3".
// Equal values can still hash differently: a shared object on one page and two copies on the other, a key present but
// undefined, a null-prototype object, another asset reference. netRoomStateDiff compares values only, so when it finds
// nothing, compare the two packed graphs node by node (in the host's order; fuel spin skipped, as in the checksum).
function netRoomWireDiff(host,mine){try{const a=JSON.parse(host),b=JSON.parse(mine),out=[],J=v=>String(JSON.stringify(v)).slice(0,60);
  const kids=x=>x?.[0]==='a'||x?.[0]==='o'?x[2]:x?.[0]==='m'?x[1].map((e,j)=>[j,e[1]]):x?.[0]==='s'?x[1].map((e,j)=>[j,e]):[];
  const paths=w=>{const p=new Map([[0,'s']]);w.nodes.forEach((x,i)=>{for(const [k,v]of kids(x))if(Array.isArray(v)&&v[0]==='r'&&!p.has(v[1]))p.set(v[1],(p.get(i)||'node '+i)+'.'+k);});return p;};
  const pa=paths(a),pb=paths(b),say=(v,p,at)=>Array.isArray(v)&&v[0]==='r'?(p.get(v[1])===at?'object':'same object as '+p.get(v[1])):J(v);
  for(let i=0;i<Math.max(a.nodes.length,b.nodes.length)&&out.length<8;i++){const x=a.nodes[i],y=b.nodes[i],at=pa.get(i)||'node '+i;
    if(x?.[0]==='q'&&y?.[0]==='q'||JSON.stringify(x)===JSON.stringify(y))continue;
    if(x?.[0]===y?.[0]&&(x[0]==='o'||x[0]==='a')){const k=[...Array(Math.max(x[2].length,y[2].length)).keys()].find(k=>JSON.stringify(x[2][k])!==JSON.stringify(y[2][k])),kx=x[2][k],ky=y[2][k];
      if(k===undefined)out.push(at+(x[0]==='o'?' prototype':' length')+' host='+x[1]+' here='+y[1]);
      else if(kx?.[0]===ky?.[0])out.push(at+'.'+kx[0]+' host='+say(kx[1],pa,at+'.'+kx[0])+' here='+say(ky[1],pb,at+'.'+kx[0]));
      else out.push(at+' keys host='+(kx?.[0]??'none')+' here='+(ky?.[0]??'none'));}
    else out.push(at+' host='+J(x)+' here='+J(y));}
  return out;}catch(e){return [];}}
function netRoomStateDiff(host,mine){const out=[],seen=new WeakMap();const walk=(a,b,p)=>{if(out.length>=40||Object.is(a,b)||a?.isQuaternion&&b?.isQuaternion)return;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'){out.push(p+' host='+String(JSON.stringify(a)).slice(0,40)+' here='+String(JSON.stringify(b)).slice(0,40));return;}if(seen.get(a)===b)return;seen.set(a,b);
    if(a instanceof Map&&b instanceof Map)return walk([...a],[...b],p+'.map');if(a instanceof Set&&b instanceof Set)return walk([...a],[...b],p+'.set');
    if(ArrayBuffer.isView(a)&&ArrayBuffer.isView(b)){for(let i=0;i<Math.max(a.length,b.length)&&out.length<40;i++)if(!Object.is(a[i],b[i]))out.push(p+'['+i+'] host='+a[i]+' here='+b[i]);return;}
    for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],p+'.'+k);};walk(host,mine,'s');return out;}
