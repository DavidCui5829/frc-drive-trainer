# REEFSCAPE (FRC 2025) field assets

Outputs: `assets/field_reef.glb` (visual field), `assets/fieldmap_reef.png` + `assets/fieldtop_reef.png` (collision grid),
`assets/field_reef.json` (grid, field size, walls, driver stations, tags, reef, stations, processors, barge, marks, lines).
Source CAD kept in the repo: `cad/field/reefscape_2025_field.glb` (the official STEP, tessellated, CAD axes).

## Sources

- FIRST, 2025 archived game assets (firstinspires.org/resources/library/frc/archived-games), "CAD Models, STEP":
  https://firstfrc.blob.core.windows.net/frc2025/FieldAssets/2025Field-STEP.zip (6,833,726 bytes, last modified
  2025-01-10; contains `FE-2025.STEP`, 34,901,464 bytes, SolidWorks 2022 AP214). FIRST publishes one field model, with the
  welded ("Briweld") perimeter; the archived-games page lists no separate AndyMark-perimeter CAD for 2025 (WPILib has an AndyMark tag layout only).
  No GLB/glTF is offered; Onshape copies exist but need a login to export.
- Part names: 2025 field drawing package, https://firstfrc.blob.core.windows.net/frc2025/FieldAssets/2025FieldDrawings.pdf
  (part list and polycarbonate material notes).
- Game manual sections 5 (ARENA) and 6 (GAME DETAILS): https://firstfrc.blob.core.windows.net/frc2025/Manual/Sections/
- Tag cross-check: WPILib `fields/src/main/native/resources/org/wpilib/fields/frc/2025-reefscape-welded.json`
  (github.com/wpilibsuite/allwpilib, main). Its field-centred frame is the CAD frame used here.

## Frame

x toward the blue alliance wall, y toward the scoring-table side, z up, metres, origin at field centre: the same frame as
`field_m.json` (REBUILT) and WPILib's field JSON. The STEP is Y-up with X toward the red wall, so `step_to_glb.mjs` maps
it with `--axes "-x,z,y"` (a rotation, no mirror).

## Regenerate (from `pipeline/`)

```bash
# 1. STEP -> GLB (occt-import-js is not a project dependency; install it in any scratch folder). ~18 min, 3.6 M triangles.
npm i --prefix <scratch> occt-import-js@0.0.23
node --max-old-space-size=12000 step_to_glb.mjs <scratch>/FE-2025.STEP ../cad/field/reefscape_2025_field.glb \
  --occt <scratch> --defl 0.002 --ang 0.5 --axes "-x,z,y"
#    (an earlier output can be re-mapped without re-tessellating: step_to_glb.mjs in.glb out.glb --axes ...)

# 2. visual field + tags/coral/algae, and the cage model (the cages are not in the field: they swing in the sim)
EMUL=0.4 ABS=0.001 SLOPPY=1.0 node --max-old-space-size=12000 build_field.mjs ../cad/field/reefscape_2025_field.glb - \
  ../assets/field_reef.glb /tmp/field_reef_build.json 0.01 0.001 0.09 --game reefscape --cage ../assets/cage_reef.glb

# 3. collision grid (2 cm, x0=-8.90 y0=-4.20, 890 x 420; written to grid.json and read by make_fieldmap.py)
node raster.mjs ../cad/field/reefscape_2025_field.glb - /tmp/fm_reef --game reefscape
python3 make_fieldmap.py /tmp/fm_reef ../assets/fieldmap_reef.png ../assets/fieldtop_reef.png

# 4. layout JSON (without --wpilib the tag check already in the output file is kept)
node reef_layout.mjs ../cad/field/reefscape_2025_field.glb /tmp/field_reef_build.json ../assets/field_reef.json \
  --wpilib <path>/2025-reefscape-welded.json
```

Cages (2026-12-06, docs/REEFSCAPE_DECISIONS.md CG1-CG9): all six hang deep. The six cage assemblies (GE-25200 children
below the truss: cage, chain, carabiners, eyebolt, washers; `REEF_CAGE` in field_games.mjs) are left out of
`field_reef.glb` (65,049 -> 63,753 triangles; the carabiner and eyebolt materials go) and of the collision grid. `--cage`
writes the outer red cage nearest the centre (deep in the CAD) to `assets/cage_reef.glb` about its pivot (where the top
carabiner hangs in the barge eye nut, 1.5138 m): meshes `frame` (plates and pipes) and `hw` (chain, carabiners, eyebolt,
washers), 1,512 triangles, the alliance colours in the scene's extras. `reef_layout.mjs` writes every cage at the deep
heights with its pivot (`barge.cages`), and the reference cage's shape, mass (16.2 kg), centre of mass (1.07 m below the
pivot) and moment of inertia about the pivot (20.3 kg m^2) as `barge.cage`, from the part sizes (steel; 1 in Schedule 40
pipe per manual 5.4.1; 1/4 in chain).

(The REBUILT commands in README 6.1/6.2 are unchanged; `--game` defaults to `rebuilt`.) The STEP converted with the
command above was 2 mm absolute deflection; `EMUL=0.4` gives ~65 k triangles (215 KB), about REBUILT's 70 k (309 KB).

## Game rules (`field_games.mjs`, `reefscape`)

- Visual: drops carpet (FE-2024-01), scoring table, game pieces (their positions go to the JSON), hook-and-loop, and the
  barge vinyl wraps (z-fight on the clear panels). Tape is kept and lifted 4 mm like REBUILT's. Clear polycarbonate per the
  drawing package: guardrail panels, gate plastic, coral station front/bumper/chute cover/dividers, processor panels and
  corral, barge backboard/fronts/side panels, reef coral catchers; the nets use the same see-through material.
- Paint (`paint`): the reef branches (GE-25301-01/-02/-03, scoring pipe, bent branches and caps) are drawn RAL 4008 Signal
  Violet as sRGB #924E7D, per drawing GE-25301 rev D note 1 ("Powder coat color: RAL-4008"); the STEP has them dark grey. The
  other parts in that grey join the (54,54,54) material (same material count).
  Colour only: the build JSON, collision grid and layout JSON do not change.
- Collision: everything solid except carpet, tape, pieces, scoring table, hook-and-loop, and the six cages with their
  chains/carabiners/eyebolts (they swing and their height is a team choice; see `barge.cages`). The barge truss (bottom
  ~1.50 m), nets and branches stay in the minz channel, so robots below those heights drive under them.
- The CAD labels the red processor's AprilTag ID16 (assembly reuse); `tagFix` renames it to ID 3.

## Checked

- REBUILT unchanged: with the refactored scripts, `build_field.mjs` reproduces `assets/field_m.glb` and `field_m.json`
  byte-for-byte; `raster.mjs` writes byte-identical occ/minz/bump/maxz.bin to the pre-change script; `make_fieldmap.py`
  output is byte-identical to the pre-change script's and pixel-identical to `assets/fieldmap.png` / `fieldtop.png`
  (PNG bytes differ from the committed files only through the Pillow version, for both old and new script).
- Tags: 22 ids found (both vinyl faces each). Against WPILib 2025 welded: front faces within 3.2 mm, mean of both faces
  within 5 mm.
- Field: 17.548 x 8.052 m (WPILib: 17.548 x 8.052). Reef centres +-4.2848 m (WPILib tag mid-points 4.2847). Branch tips at
  L2 0.79 / L3 1.20 / L4 1.83 m (pipe-cap centres; manual: highest points 81/121/183 cm). Processor opening 71.1 x 50.8 cm,
  bottom 17.8 cm (manual 71 x 51, 18). Coral station chute slope 35 deg below horizontal (manual: 55 deg tunnel).
  Branch letters checked against manual Figure 5-8.
- Collision grid spot checks: reef and walls block at 6 mm, open carpet free, barge truss ~1.5-1.9 m, cages free.
- Rendered top/side views of `field_reef.glb` by a software projection of its triangles.

## Uncertain / to verify in the sim

- Which NET belongs to which alliance is inferred (blue on the -y half over the blue cages and blue ribs), not stated in
  the manual text.
- The STEP has no driver-station polycarbonate above the diamond plate, so the alliance walls render without it.
- Branch directions are snapped to the manual (L4 vertical, L2/L3 35 deg); the CAD ring estimate differed by <= 3.4 deg.
