# FRS code review (2026-11-13)

The owner obtained permission to reference the FRS (rebuilt.frsim.com) client code and asked for every part of it to be
checked for anything worth taking. Two copies were read: the bundle the owner uploaded and a download from 2026-11-11
(same build: the chunk that names the sim worker's files is byte-identical). Each Turbopack chunk was parsed with acorn
(never run) into its modules: **453 modules in 46 chunks**. Module ids below are FRS's own.

## How FRS is built

- **Online play is rollback netcode.** A worker (`rebuilt-sim`) runs the whole match in a deterministic engine compiled to
  WebAssembly (`frs_match.wasm`) with a deterministic-math shim (`installDetMath`, module 18802). A rollback client
  (`frs_client.wasm`) exchanges *inputs only* with a relay (`/rollback-net`, WebTransport), re-simulates when a late input
  arrives (budget 8 ms a frame), and checks state for desyncs. Every player sees the whole field respond at once; nothing
  waits a round trip for a host. Both `.wasm` files were not in either copy: the physics and netcode engines themselves
  are not readable, only the JavaScript around them.
- The page draws from packed frames the worker posts (recycled buffers), with an adaptive draw delay (`DrawClock`) and a
  decaying visual offset for corrections (`DrawnOffset`: own robot 60 ms, at most 10 cm / 0.08 rad; others 120 ms,
  25 cm / 0.2 rad).
- 60 Hz fixed step, at most 6 steps and 0.25 s a frame. Graphics levels: high / medium / low by pixel ratio and shadows.

## Module groups and what we did with them

| FRS modules | What they are | Verdict |
| --- | --- | --- |
| 2960 field constants | Field, hub, tower, trench, outpost, timings, points, robot rules | **Taken:** hub exit lane centres (±0.418 / ±0.134 m). Checked: phase timings and tower points match ours. Their foul values (15 / 30) are wrong: the manual and Team Update 15 give 5 / 15, as we have |
| 85744 physics constants | Fuel aero (drag, Magnus, spin decay), materials, motors, solver, shot spread | Tried both FRS rolling values (the 0.128 m/s² footage measurement and their played value, twice that); fuel rolled and crept too far in play, online it read as fuel sliding. The owner chose Crr 0.07 (0.49 m/s²) between those and our earlier 0.98 m/s². Shot spread: ours already matches their best tier. Carpet bounce 0.61-0.67 has no stated source: not taken |
| 80693 battery | Fresh/used/tired battery, brownout 6.75 V, recovery | Ours models the battery from cells and current already; their battery kinds are a possible future option |
| 2849, 93734 rules | Scoring periods, `FoulJudge`, `Scoreboard`, pins, G408 | Ours was checked line by line against the manual and Q&A; the pin reset distances are the owner's. Their G408 escalation does not match the manual's "per instance" wording. Nothing taken |
| 8607 human player | Outpost throws with an accuracy bar | We have throw / dump / corral; an accuracy bar is a possible future option |
| 40932, 54491 driving | Stick deadzone (12 %) and a "fine" cubic blend; push force from motors | Our drive model is motor-based too. The stick curve setting exists already |
| 3n_loy 4415, 24908, 26744, 20349; 1n9yyu 75995, 97934, 96208; 05rz76 5693, 45057 | Wire format, clocks, pose blending, rollback client glue, fuel claims, push fields | Architecture recorded above. Our binary snapshots, 16-bit fuel and adaptive delay already match theirs. The separate visual correction offset was tried for our own robot (Settings, off by default: measured worse in pushing) |
| 42251, 76576 graphics | Graphics levels, shadow-only layer for small objects | **Taken (earlier today):** a shadow-only fuel layer and per-view fuel drawing, keeping fuel shadows |
| 44492 `perfStats` | On-screen frame / step / draws / triangles panel | **Taken:** Settings → Performance stats |
| 31791, 89968 | Hopper net height grid, chamfer give | Our nets come from CAD per robot; nothing taken |
| 16672, 1544, 1jwb6p | Replays, MP4 video export (Mediabunny, 696 KB) | We have replays and video. Their library would be a new dependency |
| 80708, 17317, 48528 | Announcer voice lines, match sounds, audio "tape" for video | We have match sounds; recorded voice lines are their own assets |
| 0q37ys 84101, 53187, 99639 | Input reading, key/pad rebinding, rumble strength | Possible future options (rebinding, rumble strength) |
| 2n4tz0 5374, 28942 | Frame driver, cameras (free, follow, film, first person) | Our camera modes cover drive views; a free spectator camera is a possible future option |
| 3cjkm2 55324, 82756, 87069, 96527 | Robot models for 254, 2481, 1323, 1360, 1678, 1690, 1833, 1114, 118 | Not taken: our robots come from team CAD through our pipeline |
| UI chunks (0wrgeb, 3peubl, 2jdwp, 1xuav2, 3gv_zq, 32sf3k, ...) | Menus, accounts, friends, events, emoji, candy shop, Halloween skins, announcements, React | Product features of theirs; the owner approved our own UI. Nothing taken |
| 1f4cyos, 3k0kyf, 3n7zfr, 0c0hxo | three.js, React-three-fiber, React, polyfills | Libraries |

## What was changed here because of this review (2026-11-13)

- Fuel rolling: Crr 0.07, the owner's choice after trying FRS's two values (was 0.14).
- Hub exits at the CAD lane positions, all straight out: the outer deflector plates were removed after Week 0
  (FIRST's fuel counter assessment, Team Update 15).
- Performance stats panel.
- Earlier the same day: shadow-only fuel layer, per-view fuel drawing, bounded rollback catch-up.
- Fuel piles (the owner's suggestion): fuel lands on fuel and rests on top instead of shoving the crowd aside.
- Not from FRS, found while measuring the cost of the above: the fuel contact passes now start only from awake fuel.
  Robot driving through fuel, SwiftShader: contact passes 60.5 -> 17.7 ms per simulated second; whole simulation
  178.5 -> 118.6 ms against the build deployed before these changes.
- Two FRS ideas built and measured, both left as settings that are off by default (details in
  `docs/ONLINE_MULTIPLAYER.md`): the own-robot visual correction offset (no visible gain driving; worse in a pushing
  match, 4.4 vs 2.1 cm largest one-frame jump) and rollback for other robots (worst-case drawn error 18 vs 31-43 cm, but
  5-7 times the frame cost and occasional 50-60 ms hitches).
- Codex's browser-sim research (branch `codex/browser-sim-research`): its frame-clock finding was fixed (whole 0.25 ms
  steps with the remainder carried; the sim ran 0.8 % fast at 144 Hz and 0.25 % slow at 30 Hz).

## The main finding

FRS's online play feels better mainly because of its architecture: every player runs the same deterministic simulation
and only inputs travel. Ours runs one authoritative host and predicts only the joiner's own robot and nearby fuel. Moving
to rollback would mean a deterministic simulation (fixed step, seeded randomness, deterministic transcendental math),
full save/restore of the match state, and a simulation cheap enough to re-run several frames in one frame. See the
recommendation in the report for the order of work.
