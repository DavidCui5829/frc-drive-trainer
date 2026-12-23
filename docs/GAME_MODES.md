# Game modes

Every FRC game in the sim is a **game mode**: one file in `src/games/` that registers itself with `registerGame()`.
The core (`src/sim_src.html`) is the engine and the app around it (robot physics and drivetrains, collisions against a
field map, the fuel/ball engine, menus, online play, replays); it calls the game's hooks and never names a game, so
adding one touches only its own file, its test and the changelog. `tests/gamemodes.test.mjs` checks that.

Today: `src/games/rebuilt.js` (2026 REBUILT, the main game the site opens on), `src/games/cu23.js` (2023 CHARGED UP,
singleplayer). Template: `src/games/_template.js`. The core's `practice` field is a plain field with no game on it
(`GM` null), driven with the main game's robots.

In the core: `GM` is the game being played (null on the practice field), `GR` the game whose robots are driven,
`GMAIN` the main game, `FL` the game's field numbers (`layout`), `GS` its starting rule, `GD` its drills, `CADF` true
when it has an official CAD field, `FUEL` when it plays with the fuel engine, `gmPhase()` and `gmLight(al)` its hub
state and lights.

## Adding a game

1. Copy `src/games/_template.js` to `src/games/<id>.js`. The id is short and lower case (`rr25` for 2025 REEFSCAPE)
   and is what `S.field` holds when the game is on. Rename the `xx` prefix to your own (`rr`, `RR_`).
2. Build its field from the official CAD (next section).
3. Fill in the hooks the game needs (table below). Leave the rest out: a hook left out does nothing.
4. Add `tests/<id>.mjs` (play a match, score each way, check the field) and a `run tests/<id>.mjs "$D"` line in
   `tests/run_all.sh`. `tests/gamemodes.test.mjs` fails until both exist.
5. `python3 build.py` (it inlines every `src/games/*.js` not starting with `_`, in name order) and run
   `node tests/gamemodes.test.mjs`, your test, `node tests/rebuilt.mjs dist` and `node tests/full.mjs dist 5829 rebuilt`.
6. Measure it (sim step time and draw calls, as in the HANDOFF performance notes) and add a changelog line.

The game appears in the Game switch on the Practice screen by itself; the page reloads into it.

## The field from the official CAD

Every game's field is FIRST's own field CAD, for the 3D field and for what robots collide with; nothing is drawn or
measured by hand. FIRST publishes each season's field as a STEP assembly (firstinspires.org, Playing Field / Archived
Games; the 2026 field came from Onshape as GLB). Keep a note of the source (URL, date, checksum) in
`cad/field/<id>/SOURCE.md`; the big CAD files are not committed.

1. STEP to GLB, once per season (about half an hour for a whole field):
   `npm install --no-save occt-import-js@0.0.23` then
   `node --max-old-space-size=8000 pipeline/step_to_glb.mjs <field.step> <field.glb>`.
2. Write `pipeline/fields/<id>.mjs` (copy `fields/cu23.mjs`): `toCad` (CAD axes to the sim's CAD frame), and `part(name)`
   for each part: drawn or not, see-through, what robots meet (`collide: 'solid'` or `'bump'` for drivable terrain, or
   nothing for tape and game pieces; `tape: true` for tape, which stays in the picture when a camera leaves a structure out), a moving group (`group`, with its `pivot`), an AprilTag (`tag: id`), a game-piece
   spot (`piece`).
3. `node pipeline/build_game_field.mjs pipeline/fields/<id>.mjs <field.glb> /tmp/<id>` then
   `python3 pipeline/make_fieldmap.py /tmp/<id>/grid assets/<id>_fieldmap.png assets/<id>_fieldtop.png`, and copy
   `<id>_field.glb` and `<id>_field.json` into `assets/`.
4. Add the files to `FILES` in `build.py` (and the json to the field data it writes), and declare them in the game:
   `field:{model, map, top, data, tags}`. `tags` has the AprilTags' patterns, read from the season's printing guide (FIRST's Playing Field
   page): `{cells, black, codes}`, cells a side, the black square's side in metres, one hex code per ID from 1 (see `RB_TAGS`). The core then loads the model, the AprilTags and both collision maps, and robots
   collide with the CAD. Moving parts (a charge station's platform) are nodes the game turns in `draw()`.
   Flat plates keep their true outline (`plates.mjs`); check them with `node --max-old-space-size=8000 tests/fieldshape.test.mjs assets/<id>_field.glb list
   pipeline/fields/<id>.mjs <field.glb>`, and add the season's tag positions to `tests/apriltags.mjs`.
5. Compare the maps with what is drawn (`tests/support/drawnfield.mjs`): nothing solid where nothing is visible, and nothing visible that a thrown
   piece goes through. `tests/cupieces.mjs` and `tests/seethrough.mjs` show how.

## Hooks

Every hook is optional except `id`, `title` and `defaultRobot`. `registerGame()` throws on a missing one or on a
name it does not know (a typo would otherwise be ignored silently).

| Hook | Called | Does |
|---|---|---|
| `id`, `title`, `short` | | `S.field` value; name on buttons and the scoreboard (`2023 CHARGED UP`); menu bar (`2023 Charged Up`) |
| `robots`, `info`, `defaultRobot` | at load | robot profiles (merged into `ROBOTS`), their menu cards (into `RINFO`), the robot driven first. The roster shows only these |
| `blockedScreens`, `blockedMsg` | `nav()` | menu screens the game does not offer (`online`, `multi`, `drills`, `autos`, `replays`, `rimport`...) and the toast shown instead. A game without `drills` blocks the drills and the training plan by itself |
| `leaderboard`, `imports`, `startMap` | menus | ranked runs, the Add-your-robot import, the draggable start spot (all off by default) |
| `matchLabel`, `startNote` | menus | the Practice-match button's text; HTML shown in the Field card instead of the start map (`<kbd data-key="shoot">` there names the driver's own key for that action) |
| `padTakes` | `pollInput` | controller actions the game uses itself (`seed`, `view`, `stationL`, `stationR`, `retract`); `stationL` also takes the keys 1 2 3 from the driver stations |
| `controls` | help card, touch buttons | what its controls do where they are not REBUILT's: `say` {action: text}, `pad` {button it takes: text}, `keys` [['KeyT', text]] of its own (by `KeyboardEvent.code`, several with spaces; the card names them as printed and leaves out one the driver bound), `touch` {action: short name}, `touchExtra` [[name, function]] |
| `height(x,y)`, `terrainNear(bot)` | physics | floor height (charge stations, ramps); where the 4-wheel terrain solve runs (keep it narrow: it is costly) |
| `stations` | driver station view, team signs | where a wall's three driver stations are, `{blue:[y,y,y],red:[y,y,y]}`, station 1 (the drivers' left) first; only for a game whose `layout` has none (2023, from its CAD) |
| `cut()`, `wallClear` | chase and free cameras | the structures left out of the picture when they hide the robot: boxes `[x0,x1,y0,y1,z0,z1,name]` in field metres, both alliances', boxes of one name together (2026: `rbCut`); and the height above which nothing stands against the alliance walls (1.4 m if not given), over which the wall goes with its screens and signs. The walls themselves are the core's. A game without `cut` (2023) loses only the walls |
| `statics()` | collision build | polygons robots collide with (`[[x,y],...]` lists) that the CAD collision map leaves out, such as the sides of moving terrain (2023: the charge stations) and plates under 3 cm thick, which the map's 2 cm cells cannot hold a bumper up with (2023: the barriers). A polygon's `only(robot)` says for which robots it is solid just now: make a thin wall a thick block for the robots on its other side, or a corner that is halfway in is pushed out the wrong way |
| `buildField()` | once, at boot | meshes the CAD does not have (lights, signs, dashboards), and the game's field data |
| `spawn(bot, red)` | reset | the start pose |
| `reset()` | reset | set out the game pieces and clear the game's state |
| `step(dt)` | 50 Hz | mechanisms and scoring, alongside the robot code (`dt` = 0.02) |
| `stepFast(dt)` | 500 Hz | game-piece physics (`dt` = 0.002) |
| `matchStart()`, `matchTick(dt)` | match | set `match.t`/`match.phase` and run the periods; end with `match.over=true` and `GAME.score` |
| `phaseLabel()`, `boardLabel()` | HUD | the phase text; the scoreboard's word |
| `infoHTML()` | HUD | the free-drive side panel |
| `pad(edge)` | `pollInput` | controller presses (`edge(action)` is true on the press) |
| `menuSetup()` | once | the game's own page pieces (a HUD panel, styles) after the menus exist |
| `attach(mesh)` | robot rebuild | the mechanism meshes on the robot |
| `draw()` | each frame | move meshes to the current state (no allocation per frame) |
| `main` | | the game the site opens on (one game: REBUILT) |
| `layout` | everywhere | the field's numbers the core reads (`FL`: hubs, zones, stations, `trenchClear` ...) |
| `start` | spawn, Field card | the starting rule (`GS`): `pose`, `legal`, `canUnder`, `height`, `line`, `presets`, `snap` |
| `plan(g, w, h)` | start map, autos | the field drawn from above on a 2D canvas |
| `field`, `fieldLoaded(root)`, `mapsReady()`, `perimeterFix(occ)` | field load | the official CAD (see above); after the model loads (find moving parts by group name); after both maps; a fix to what robots collide with |
| `fuel`, `preload` | robots | the core's fuel/ball engine (intakes, hoppers, shooters) is on; pieces each robot starts a match with |
| `goal(piece, hub)`, `phase()`, `humanFeed(al)`, `fuelStep(dt)` | fuel engine | a piece went in a hub; which hubs are live; the human player's pieces a robot takes; rules inside each fuel step |
| `corral(piece)`, `outOfZone(bot)`, `guarded()` | rules | a piece off the field the game takes; a shot from outside the allowed zone; an element robots must not touch now |
| `assist(bot, vx, vy, w)`, `gates()`, `drills` | driving, drills | a driving help; drill gates (give the list a `key` that changes when another robot needs another course, e.g. one too tall for a trench); drill spots and coach calls on the game's field (`calls(list)` may swap calls this robot cannot carry out) |
| `state()`, `netState()`, `netApply(v)`, `netWarm()` | online, rollback | the game's mutable state objects; the small value each host snapshot carries; applying it; tables every page in a room builds before it starts |
| `lights(now)`, `lightMode(al)`, `frame(now)`, `broadcast` | arena | hub lights; a hub's light pattern; once per drawn frame; the broadcast scoreboard in free drive |

## Conventions

These keep game modes alike, so one can be read, changed and tested like another.

- **One prefix per game.** Functions `cu*`, constants `CU_*`, live state `CU`. Nothing outside the game's file uses
  them; tests reach the game through a `window.<ID>` object it exports (`window.CU23`), or its names directly.
  REBUILT's older pieces (hub lights, driver-station dashboards) keep the names they had in the core.
- **Units and axes as the core.** Metres, seconds, radians; x from the blue alliance wall, y to the blue drivers'
  left, `fp(x,y,h)` to scene space. Write the field for blue and mirror it for red with one helper (`cux(al,x)`).
- **Sources for numbers.** Field sizes, timings and points name their source (the game manual section or drawing)
  in a comment beside the constant.
- **Comments are block comments.** Use `/* ... */` for a comment on the same line as code, or put `//` comments on a
  line of their own. A trailing `//` comment swallows any code later added after it on that line; this happened four
  times (a lost replay clean-up, a lost substation wall, a lost scoring pose, a lost fuel-pin check).
  `tests/gamemodes.test.mjs` flags comments that contain code.
- **Game pieces are solid against the collision map, not against boxes written by hand.** A ball for the piece and
  `columnContact(x, y, z, R)` give the deepest contact with the field (`COL`: how deep, and the way out); `fuelBodyLocal`/`fuelBodyVector` turn a
  point into a tilted robot's frame and back; `impulseStatic` lets a piece held by the field stop a robot. `cuStepPieces` in cu23.js is the example.
- **Hot paths.** `step`/`stepFast`/`draw` run 50, 500 and 60+ times a second: no allocation, no DOM work, no searches
  over all pieces where a small list will do.
- **No new dependencies, services or hosting costs.** Use three.js and the core's helpers.
- **Tests come with the game** (`tests/<id>.mjs`) and the 2026 suite (`tests/rebuilt.mjs`, `tests/run_all.sh`) must still pass.
