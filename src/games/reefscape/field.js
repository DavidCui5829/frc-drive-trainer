/* =========================================================================
   FRC 2025 REEFSCAPE: field data. Spliced into the main sim script by build.py at the __GAME_REEFSCAPE__ marker, right
   after FM is fixed, so everything here can see the sim's globals at call time (not at load: L, W, player, scene and the
   rest are declared further down). Only active on a REEFSCAPE page (FM==='reefscape').

   window.FIELDDATA_REEF is assets/field_reef.json (built from FIRST's official 2025 field CAD, see
   pipeline/REEFSCAPE_FIELD.md), in CAD coordinates: x toward the blue alliance wall, origin at the field centre, z up,
   metres. Field coordinates (the sim's): x = L/2 - cadX (blue wall at x = 0), y = W/2 - cadY.
   ========================================================================= */
// built only on a REEFSCAPE page: REBUILT and practice pages never touch the 2025 data (a bad field_reef.json cannot break them)
const REEF=(()=>{const D=window.FIELDDATA_REEF;if(FM!=='reefscape'||!D||!D.field||!D.grid)return null;
  const L=D.field.L,W=D.field.W,g=D.grid,fx=c=>L/2-c[0],fy=c=>W/2-c[1];
  // driver stations 1-3 per alliance (y in field coordinates); FRC numbering, blue 1 on the blue drivers' left
  const ds=D.driverStations?{blue:D.driverStations.blue.map(y=>W/2-y),red:D.driverStations.red.map(y=>W/2-y)}
    :{blue:[W/2+1.83,W/2,W/2-1.83],red:[W/2-1.83,W/2,W/2+1.83]};
  // ROBOT STARTING LINE x per alliance in field coordinates (the line runs across the field near the BARGE)
  const sl=D.startLine,lineX=al=>sl==null?(al==='blue'?7.55:L-7.55):typeof sl==='number'?(al==='blue'?L/2-Math.abs(sl):L/2+Math.abs(sl)):fx([sl[al],0]);
  return {D,L,W,fx,fy,ds,lineX,tags:D.tags||[],grid:{nx:g.nx,ny:g.ny,gx:L/2-g.x0,gy:W/2-g.y0}};})();

/* starting pose: centred on the alliance's ROBOT STARTING LINE (its bumpers overlap the line, as MoSimulator spawns them:
   LEAVE is moving so they no longer overlap it at the end of AUTO), lined up with the driver's own station, facing the
   alliance's REEF (blue reef is toward x = 0) */
function reefStartPose(red,b){const al=red?'red':'blue',lx=REEF.lineX(al),c=reefStartCfg();
  // custom start (U31, the Practice setup's field map): S.reefStart.y is the spot along the line in the driver's frame (ay),
  // S.reefStart.th the heading in degrees in the blue frame (180 = facing the REEF); null = the station's spot / facing the
  // REEF. The robot stays centred on the line, so its BUMPERS always overlap it (2025 G303 D) whatever the heading.
  const th=c.th===180?(red?0:Math.PI):wrapPi(c.th*Math.PI/180+(red?Math.PI:0)),st=Math.min(3,Math.max(1,S.station|0||2));
  const y=c.y!=null?(red?REEF.W-c.y:c.y):REEF.ds[al][st-1];
  return {x:lx,y:clamp(y,extY(th,b)+0.05,W-extY(th,b)-0.05),th};}
// the saved REEFSCAPE start: { y: metres along the line in the driver's frame or null (the station's spot), th: degrees }
function reefStartCfg(){const s=S.reefStart&&typeof S.reefStart==='object'?S.reefStart:{},y=s.y==null||!isFinite(+s.y)?null:+s.y,th=s.th==null||!isFinite(+s.th)?180:((+s.th%360)+360)%360;return {y,th,custom:y!=null||th!==180};}

function reefInit(){REEF.ready=true;reefVolInit();reefCageInit();reefSpawnPieces();}

/* scoring volumes in field coordinates (scoring.js reads them; superstructure.js the cages): 72 branch triggers, 12 troughs,
   the NETs, the PROCESSOR openings, the 6 cages, the BARGE ZONEs (parking) and the ROBOT STARTING LINEs */
function reefVolInit(){const D=REEF.D,L0=REEF.L,W0=REEF.W,fx=c=>L0/2-c[0],fy=c=>W0/2-c[1];
  const V={br:[],trough:[],net:{},proc:{},cage:[],bargeZone:{},line:{},reefC:{},reefHex:{}};
  for(const al of ['blue','red']){const R=D.reef[al];V.reefC[al]=[fx(R.centre),fy(R.centre)];
    R.faces.forEach((f,fi)=>{
      for(const Lt of f.branches){const b=R.branches[Lt];for(const l of [2,3,4]){const t=b['L'+l],dir=[-t.dir[0],-t.dir[1],t.dir[2]],tip=[fx(t.tip),fy(t.tip),t.tip[2]];
        V.br.push({al,face:fi,letter:Lt,lvl:l,tip,dir,len:l===4?0.194:0.277,seat:[tip[0]-dir[0]*0.10,tip[1]-dir[1]*0.10,tip[2]-dir[2]*0.10]});}}
      // trough: the face's front top edge, 0.29 m deep into the REEF; a coral lying in the trough rests about 0.28 m above its top and
      // one stacked on it about 0.39 m, so up to 0.42 m above the top admits that second layer
      const T=f.trough;V.trough.push({al,face:fi,cx:fx(T.centre),cy:fy(T.centre),nx:-T.normal[0],ny:-T.normal[1],half:T.length/2,depth:0.29,z0:T.top-0.10,z1:T.top+0.42});});
    // the whole REEF base footprint for L1 (SP1): the hexagon inside the six troughs' front top edges (apothem from the CAD,
    // 0.832 m), outward face normals. Everything a coral can lie on inside it below the branches is trough or reef base:
    // the trough tray (0.41-0.47 m), the base top ring (0.52 m) and the clear coral catchers over the alliance-coloured top
    // (0.52-0.80 m; the field map's top there)
    {const C=V.reefC[al],n=[];let A=0;for(const T of V.trough)if(T.al===al){n.push(T.nx,T.ny);A+=(T.cx-C[0])*T.nx+(T.cy-C[1])*T.ny;}
      V.reefHex[al]={cx:C[0],cy:C[1],n,A:A/6,z0:0.35,z1:0.86};}
    const N=D.barge.nets[al];V.net[al]={x0:L0/2-N.max[0],x1:L0/2-N.min[0],y0:W0/2-N.max[1],y1:W0/2-N.min[1],z0:N.min[2],z1:N.max[2]+ALGAE_R};
    const P=D.processor[al];V.proc[al]={x:fx(P.opening),y:fy(P.opening),zc:P.opening[2],w:P.width,h:P.height,nx:-P.normal[0],ny:-P.normal[1]};
    const E=D.startLineEdges&&D.startLineEdges[al];const lx=REEF.lineX(al);
    V.line[al]=E?{x0:L0/2-Math.max(E[0],E[1]),x1:L0/2-Math.min(E[0],E[1]),mid:L0/2-(E[0]+E[1])/2,half:Math.abs(E[1]-E[0])/2}:{x0:lx-0.0254,x1:lx+0.0254,mid:lx,half:0.0254};}
  // all six cages hang deep (CG1, field_reef.json): x, y their centre at rest, px, py, pz the pivot they swing about (cage.js)
  for(const c of D.barge.cages){const pv=c.pivot||[c.pos[0],c.pos[1],(D.barge.cage&&D.barge.cage.pivotZ)||1.5138];V.cage.push({al:c.alliance,x:L0/2-c.pos[0],y:W0/2-c.pos[1],deep:true,px:L0/2-pv[0],py:W0/2-pv[1],pz:pv[2]});}
  // the BARGE's faces for a flying ALGAE (scoring.js, AS4): the NETs' top edges (x edges of the CAD net boxes, z 2.2386 m)
  // and the face under them down to the truss bottom, along both nets
  {const n=[V.net.blue,V.net.red];V.bargeF={x0:Math.min(n[0].x0,n[1].x0),x1:Math.max(n[0].x1,n[1].x1),y0:Math.min(n[0].y0,n[1].y0),y1:Math.max(n[0].y1,n[1].y1),
    zl:D.barge.trussBottom||1.4985,zt:Math.max(n[0].z1,n[1].z1)-ALGAE_R};}
  // BARGE ZONE (interim, MoSim's 1.17 x 3.72 m): across the centre line, centred on the alliance's middle cage
  for(const al of ['blue','red']){const cs=V.cage.filter(c=>c.al===al).sort((a,b)=>a.y-b.y),m=cs[1]||cs[0];V.bargeZone[al]={x0:L0/2-0.585,x1:L0/2+0.585,y0:m.y-1.86,y1:m.y+1.86};}
  REEF.vol=V;return V;}

function reefFreeHTML(){const nm=RP.ss?esc(RP.name):RP.kind!=='none'?esc(RP.name||'Imported robot'):'MK5n drive base (no mechanisms)';
  return `<h2>REEFSCAPE · free drive</h2><p>The FRC 2025 field from FIRST's official CAD. Coral stands on the marks with algae on top, the REEF holds its algae, and the CORAL STATIONS drop coral every 3 s.${RP.ss?' Score coral on the branches and the trough, algae in the processor and the net, and climb a deep cage.':' Pick the 2910 robot in Settings to score.'}</p>`+
    `<div class="rows"><span>Robot</span><span>${nm}</span><span>Top speed</span><span>${vMax(player).toFixed(2)} m/s</span><span>Max rotation</span><span>${S.maxRot.toFixed(2)} rot/s</span><span>Deadband</span><span>${S.deadband}%</span></div>`+reefFreeExtra();}
