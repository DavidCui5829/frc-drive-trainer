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

/* starting pose: bumpers behind the alliance's ROBOT STARTING LINE, lined up with the driver's own station, facing the
   alliance's REEF (blue reef is toward x = 0) */
function reefStartPose(red,b){const al=red?'red':'blue',th=red?0:Math.PI,e=extX(th,b),lx=REEF.lineX(al);
  const st=Math.min(3,Math.max(1,S.station|0||2)),y=REEF.ds[al][st-1];
  return {x:red?lx+e+0.01:lx-e-0.01,y:clamp(y,extY(th,b)+0.05,W-extY(th,b)-0.05),th};}

function reefInit(){REEF.ready=true;reefSpawnPieces();}

function reefFreeHTML(){const nm=RP.kind!=='none'?esc(RP.name||'Imported robot'):'MK5n drive base (no mechanisms)';
  return `<h2>REEFSCAPE · free drive</h2><p>The FRC 2025 field from FIRST's official CAD. Coral stands on the marks with algae on top, the REEF holds its algae, and the CORAL STATIONS drop coral every 3 s. Picking up and scoring are on the way.</p>`+
    `<div class="rows"><span>Robot</span><span>${nm}</span><span>Top speed</span><span>${vMax(player).toFixed(2)} m/s</span><span>Max rotation</span><span>${S.maxRot.toFixed(2)} rot/s</span><span>Deadband</span><span>${S.deadband}%</span></div>`;}
