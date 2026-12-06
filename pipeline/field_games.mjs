// Per-game rules for the field pipeline (build_field.mjs, raster.mjs, reef_layout.mjs).
// `rebuilt` is the default and holds exactly the rules the scripts had before games were split out, so REBUILT output is
// unchanged. Select another game with `--game <name>`; grid flags (--res --x0 --y0 --nx --ny) override the game's grid.

// "--key value" flags anywhere in argv; everything else stays positional (in order).
export function parseArgs(argv){const pos=[],opt={};for(let i=0;i<argv.length;i++){const a=argv[i];if(a.startsWith('--')){opt[a.slice(2)]=argv[++i];}else pos.push(a);}return {pos,opt};}

export function gridFrom(G,opt){const g=G.grid;const res=opt.res!=null?+opt.res:g.res;
  return {res,x0:opt.x0!=null?+opt.x0:g.x0,y0:opt.y0!=null?+opt.y0:g.y0,nx:opt.nx!=null?+opt.nx:g.nx,ny:opt.ny!=null?+opt.ny:g.ny};}

const REBUILT={
  // 2 cm cells over 16.8 x 8.4 m, field centre at the middle
  grid:{res:0.02,x0:-8.40,y0:-4.20,nx:Math.round(16.8/0.02),ny:Math.round(8.4/0.02)},
  build:{
    // element names skipped in the field file / the perimeter file
    skipField:/Fuel|Carpet|Seaming|SCORING TABLE|Welded Perimeter/,skipPerim:/^$/,
    // clear polycarbonate parts of the field elements (rendered transparent): the hub's lower front/rear panels and funnel,
    // and the tower's upper plastic. Its vinyl sits 6 mm in front of it and turns to jagged z-fighting once simplified: dropped.
    // the outpost's upper and lower panels, its chute and the corral walls (game manual 5.9.2: polycarbonate) too
    // thin perimeter sheets that are not polycarbonate: the driver station shelf (aluminium) and the white sponsor panel
    SOLID:/^Shelf\b|Sponsor Panel/,
    CLEAR:/Hub (Front|Rear) Panel, Bottom|Hub Funnel Side|Hub Funnel Base|Tower Upper Plastic(?! Vinyl)|Outpost (Lower|Upper) Panel|Outpost Chute (Side|Top|Bottom)|Outpost Exchange Border/,
    DROP:/Tower Upper Plastic Vinyl/,
    tape:el=>/Gaffer Tape/.test(el),
    // AprilTag vinyl parts: id from the node name
    tagId:nm=>/AprilTag/.test(nm)&&/Vinyl/.test(nm)?(nm.match(/ID(\d+)/)||[])[1]:null,
    // game pieces recorded (centre of the bbox, page axes) before simplification
    pieces:{fuel:/^GE-26900: Fuel$/},
    // thin perimeter sheets are clear polycarbonate unless SOLID; which elements count as perimeter
    perimFile:true,perimEl:()=>false,
    // per-element simplification error budget (m)
    eAbs:el=>/Hub/.test(el)?0.010:/Bump/.test(el)?0.02:/Guardrail|Driver Station|Upright|Trench|Tower|Outpost/.test(el)?0.008:0.005,
  },
  raster:{
    // TOWER BASE: a thin floor plate (manual 5.8: 0.5-0.8 cm edges) that robots drive over; its brackets would read as 4-5 cm bumps,
    // so it is rasterized as a plate capped at 6 mm. Hook tape on the carpet is ignored.
    partKind:(n,k)=>/Hook Tape/.test(n)?null:/Tower Base/.test(n)?'plate':k,
    field:n=>/Fuel|Carpet|Gaffer|Seaming|SCORING TABLE|Welded Perimeter/.test(n)?null:/Bump/.test(n)?'bump':/Depot/.test(n)?'depot':'solid',
    perim:n=>'solid',
    // console check of the bump profile (no effect on the output)
    debug({bump,RES,X0,Y0,NX}){
      for(const yy of [1.6,0.7,2.6]){const j=Math.floor((yy-Y0)/RES);let s='';for(let x=2.9;x<=4.4;x+=0.05){const i=Math.floor((x-X0)/RES);s+=bump[j*NX+i].toFixed(3)+' ';}console.log('bump z along x @y='+yy+':',s);}
      {const i=Math.floor((3.645-X0)/RES);let s='';for(let y=0.3;y<=3.0;y+=0.1){const j=Math.floor((y-Y0)/RES);s+=bump[j*NX+i].toFixed(3)+' ';}console.log('bump z along y @x=3.645:',s);}
    },
  },
};

// FRC 2025 REEFSCAPE, from FIRST's official STEP (welded perimeter field, FE-2025.STEP) converted by step_to_glb.mjs.
// Part names are FIRST part numbers (2025 field drawing package): GE-250xx coral station, GE-251xx processor,
// GE-252xx barge (GE-25201/25202 red/blue cages), GE-253xx reef, GE-25410 coral holder, GE-25500 coral, GE-25501 algae,
// FE-2025-02_* guardrails (with the processors), FE-2025-03 alliance walls, FE-2024-01 carpet, FE-00083 AprilTags.
// Polycarbonate per the drawing package's material notes.
const REEF_PIECES=/^GE-2550[01]$/;
const REEF_TAPE=/^tape_|Tape$/;                                    // tape_*, HP Tape, Game Piece Tape, Processor (Trip) Tape
// a part of one of the six cage assemblies (cage, chain, carabiners, eyebolt, washers: children of the barge GE-25200),
// from its world bounding box: below the truss's eye nuts, on the centre line, between the barge's end posts
const REEF_CAGE_PART=b=>{const cx=(b.mn[0]+b.mx[0])/2,cy=(b.mn[1]+b.mx[1])/2;return b.mx[2]<1.53&&Math.abs(cx)<0.2&&Math.abs(cy)>0.5&&Math.abs(cy)<3.9;};
// CG1-CG3 (docs/REEFSCAPE_DECISIONS.md): the cages are not part of the static field. One reference assembly, the red cage
// nearest the field centre (an outer cage, staged DEEP in the CAD: bottom 8.25 cm), goes to its own model (cage_reef.glb)
// in coordinates about its pivot, and the sim draws it six times where its cage physics puts each cage. Pivot: where the
// top carabiner hangs in the barge's eye nut, `pivotDrop` below the carabiner's top (about half its wire).
export const REEF_CAGE={el:/^GE-25200$/,part:REEF_CAGE_PART,ref:b=>{const cy=(b.mn[1]+b.mx[1])/2;return cy>0.5&&cy<1.6;},
  frame:/^GE-2520([12])-0[123]$/,frameAl:{'1':'red','2':'blue'},carabiner:/Carabiner/,pivotDrop:0.004};
const REEFSCAPE={
  // 2 cm cells over 17.8 x 8.4 m (field inside the walls is 17.548 x 8.052 m), field centre at the middle
  grid:{res:0.02,x0:-8.90,y0:-4.20,nx:890,ny:420},
  build:{
    skipField:/^FE-2024-01$|^Scoring Table$|^GE-2550[01]$/,skipPerim:/^$/,
    SOLID:/^$/,
    // guardrail panels (FE-00008/9/10, the extra welded panel, gate plastic FE-00044); coral station bumper, front, chute cover,
    // back divider and side plastics; processor panels, sensor plate and corral; barge backboard, fronts and side panels;
    // reef coral catcher sides; the barge NETs (GE-25228, knit mesh) use the same see-through material
    CLEAR:/^FE-0000[89]$|^FE-00010$|^Extra Wall Panel|^FE-00044$|^GE-250(07|08|09|17|20|21)$|^GE-251(05|08|11|12|15|21|22|23)$|^GE-252(07|08|10|11|12|28)$|^GE-25306$/,
    // vinyl wraps sit on the clear barge panels and z-fight once simplified (as REBUILT's tower vinyl); hook-and-loop on the carpet
    DROP:/^GE-25209-Vinyl$|^GE-25211_Vinyl$|^Hook_4_/,
    tape:el=>REEF_TAPE.test(el),
    tagId:nm=>{const m=nm.match(/^FE-00083-Vinyl_FE-00083-ID(\d+)-Vinyl$/);return m?m[1]:null;},
    // the STEP reuses the blue guardrail/processor assembly for red: the red processor's tag is labelled ID16 there (game
    // manual and WPILib: red processor = ID 3, at -y); ID3 does not occur in the file
    tagFix:(id,c)=>id===16&&c[1]<0?3:id,
    pieces:{coral:/^GE-25500$/,algae:/^GE-25501$/},
    // paint over the CAD colour (its own material bucket): the reef BRANCHES. Drawing GE-25301 "Scoring Pipe" (rev D, 2/18/2025)
    // note 1: "Powder coat color: RAL-4008 'Signal Violet', or equivalent" for the whole assembly (-01 bent branches, -02 vertical
    // pipe, -03 pipe caps); the STEP exports them dark grey (62,67,67). RAL 4008 as sRGB #924E7D (146,78,125): the sim's field
    // factors are sRGB (linearized at load). Only those three parts: the base, trough and catchers keep their colours.
    // The few other parts in that dark grey (washers, screws, GE-25102-01, GE-25203-02) join the near-identical (54,54,54)
    // bucket, so the field keeps its number of materials and draw calls.
    paint:(nm,el,col)=>/^GE-25301-0[123]$/.test(nm)?[146/255,78/255,125/255,1]
      :col&&col.slice(0,3).map(v=>Math.round(v*100)).join('_')==='24_26_26'?[54/255,54/255,54/255,1]:null,
    perimFile:false,perimEl:()=>false,
    eAbs:el=>/^GE-252/.test(el)?0.008:/^GE-250|^FE-2025-0[23]/.test(el)?0.008:0.005,
    cage:REEF_CAGE,
  },
  raster:{
    // cages (and their chains, carabiners and eyebolts) hang from the barge truss and swing (all deep here, CG1): they are left
    // out of the fieldmap and listed in field_reef.json (barge.cages, barge.cage) for the sim's cage physics instead.
    partKind:(n,k,ctx)=>{if(/^Hook_4_/.test(n))return null;
      if(ctx&&ctx.el==='GE-25200'&&REEF_CAGE_PART(ctx.bbox()))return null;
      return k;},
    field:n=>/^FE-2024-01$|^Scoring Table$/.test(n)||REEF_PIECES.test(n)||REEF_TAPE.test(n)?null:'solid',
    perim:n=>'solid',
  },
};

export const GAMES={rebuilt:REBUILT,reefscape:REEFSCAPE};
export function game(name){const G=GAMES[name||'rebuilt'];if(!G)throw new Error('unknown game '+name+' (have: '+Object.keys(GAMES).join(', ')+')');return G;}
