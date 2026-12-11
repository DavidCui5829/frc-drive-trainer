# Game modes

2026 REBUILT is the core game of the sim (`src/sim_src.html`, with `practice` as its plain field). Every other game
is a **game mode**: one file in `src/games/` that registers itself with `registerGame()`. The core calls the
game's hooks and never names a game, so adding one touches only its own file, its test and the changelog.

Today: `src/games/cu23.js` (2023 CHARGED UP, singleplayer). Template: `src/games/_template.js`.

## Adding a game

1. Copy `src/games/_template.js` to `src/games/<id>.js`. The id is short and lower case (`rr25` for 2025 REEFSCAPE)
   and is what `S.field` holds when the game is on. Rename the `xx` prefix to your own (`rr`, `RR_`).
2. Fill in the hooks the game needs (table below). Leave the rest out: the core keeps its own behaviour.
3. Add `tests/<id>.mjs` (play a match, score each way, check the field) and a `run tests/<id>.mjs "$D"` line in
   `tests/run_all.sh`. `tests/gamemodes.test.mjs` fails until both exist.
4. `python3 build.py` (it inlines every `src/games/*.js` not starting with `_`, in name order) and run
   `node tests/gamemodes.test.mjs`, your test, and `node tests/full.mjs dist 5829 rebuilt` (2026 unchanged).
5. Measure it (sim step time and draw calls, as in the HANDOFF performance notes) and add a changelog line.

The game appears in the Game switch on the Practice screen by itself; the page reloads into it.

## Hooks

Every hook is optional except `id`, `title` and `defaultRobot`. `registerGame()` throws on a missing one or on a
name it does not know (a typo would otherwise be ignored silently).

| Hook | Called | Does |
|---|---|---|
| `id`, `title`, `short` | | `S.field` value; name on buttons and the scoreboard (`2023 CHARGED UP`); menu bar (`2023 Charged Up`) |
| `robots`, `info`, `defaultRobot` | at load | robot profiles (merged into `ROBOTS`), their menu cards (into `RINFO`), the robot driven first. The roster shows only these |
| `blockedScreens`, `blockedMsg` | `nav()` | menu screens the game does not offer (`online`, `multi`, `drills`, `autos`, `replays`, `rimport`...) and the toast shown instead |
| `leaderboard`, `imports`, `startMap` | menus | ranked runs, the Add-your-robot import, the draggable start spot (all off by default) |
| `matchLabel`, `startNote` | menus | the Practice-match button's text; HTML shown in the Field card instead of the start map |
| `padTakes` | `pollInput` | controller actions the game uses itself (`seed`, `view`, `stationL`, `stationR`, `retract`) |
| `height(x,y)`, `terrainNear(bot)` | physics | floor height (charge stations, ramps); where the 4-wheel terrain solve runs (keep it narrow: it is costly) |
| `statics()` | collision build | static polygons the robots collide with (`[[x,y],...]` lists) |
| `buildField()` | once | the field's meshes. Merge fixed parts (`mergeStatic`) and keep moving ones in their own group |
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

## Conventions

These keep game modes alike, so one can be read, changed and tested like another.

- **One prefix per game.** Functions `cu*`, constants `CU_*`, live state `CU`. Nothing outside the game's file uses
  them; tests reach the game through a `window.<ID>` object it exports (`window.CU23`).
- **Units and axes as the core.** Metres, seconds, radians; x from the blue alliance wall, y to the blue drivers'
  left, `fp(x,y,h)` to scene space. Write the field for blue and mirror it for red with one helper (`cux(al,x)`).
- **Sources for numbers.** Field sizes, timings and points name their source (the game manual section or drawing)
  in a comment beside the constant.
- **Comments are block comments.** Use `/* ... */` for a comment on the same line as code, or put `//` comments on a
  line of their own. A trailing `//` comment swallows any code later added after it on that line; this happened four
  times (a lost replay clean-up, a lost substation wall, a lost scoring pose, a lost fuel-pin check).
  `tests/gamemodes.test.mjs` flags comments that contain code.
- **Hot paths.** `step`/`stepFast`/`draw` run 50, 500 and 60+ times a second: no allocation, no DOM work, no searches
  over all pieces where a small list will do.
- **No new dependencies, services or hosting costs.** Use three.js and the core's helpers.
- **Tests come with the game** (`tests/<id>.mjs`) and the 2026 suite must still pass.
