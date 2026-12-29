> **December 24, close shots at the hub (Claude).** 5829 fired from 1.15 m and 9995 from anywhere, and at rest nothing went in up to 1.6 m and 1.4 m (9995's distances are from its turret). Three causes, three fixes. (1) Real geometry, the main one: at the hood's lower stop
> (22.53 and 20.6 degrees) the fuel meets the funnel's rim. A sweep of 4-16 m/s with the game's own `stepAir` found no speed that gets all four of 5829's lanes in at 1.6 m or nearer, or 9995's fuel at 1.25 m or nearer, and faster shots than
> the teams' flywheel tables give would be needed up to 1.65 and 1.4 m. The tables were left alone: 9995's Constants.java says they are solved for the hub's middle and its flight times are "MODEL OUTPUT, NOT MEASURED"; nothing in them looks at the rim. New
> `shot.rimMin` (5829 1.8 m, 9995 1.55 m from the turret), read by `hubNearest()` for the gate and the tip; `hubMin` and `minShot` stay what the team code says (`tests/import.mjs` compares them). The gate now also holds with the
> trigger already held (`shotLatch` let a robot that had fired go on while driving in). (2) Imports: `calibrateImportedShooter` checked one hood angle and `importedHood` fired another, flatter one (kitbot at 1.34 m: 0 of 8). `shot.nearHood` is the
> hood for the first 60 cm, checked shot by shot; robots saved without it are calibrated again when loaded. (3) The field map's 2 cm cell with the funnel's front corner (1.5 cm outside the hub's box) stood as a wall from carpet to rim; `columnContact`
> always leaves out the hubs' own cells now. [closeshot]. `netroomstate.mjs` starts 25 cm further back: its robots stopped at 1.76 m, where 5829 holds its fire now. Known: imported dumpers with wide lanes, set to 1.4 m, still lose their outer lanes 30-60 degrees round the hub until about 1.6 m, where the hub's square corner is nearer than its front.
>
> **December 24, 5829's net and hood (Claude).** The owner: "the net covers part of the 5829 hood". The built-in robots' nets are set by hand (`netPlain`) and skip `netKeep`, which leaves an import's shooter open; 5829's covered the whole hopper
> from its back wall (x -0.15), and the hood reaches from x -0.257 to -0.001 at every angle. `netFrom` (0.005) is where it starts now; it is the built-in robot's alone (`netPlain()`; the Robot Builder removes it from its template, so
> robots made from 5829 keep their own net) and one of the fields rollback rooms compare. Fuel no longer heaps over the hood (1-2 pieces before, none now). With the net 5829 holds 59 when filled with care (61 before), without it 40-43 on both builds:
> the card says 58 and 41 (was 60 and 37). `netfill.mjs` checks the hood's drawn points against the net's area at three hood angles, hopper in and out, and eight turret headings (9995); the build before has 4,994 points under the net.
>
> The net had hidden two faults, both found by the full suite. **Fuel went into the hopper through the net.** To loose fuel the net was the highest dome the stored fuel can push it into (`hopCeil`), full or empty: fuel lay on air up to 31 cm over a flat
> net, and one that rolled in from the side under that dome met nothing and was counted into the hopper (a fuel dropped on the hood's front bar was). Now loose fuel meets the net as it is drawn (`airVsNet`: flat at its rest height `netAt`, and the
> stored fuel that stands against it as balls), and `airRecoverFuel` never takes in a fuel whose centre is above the net. Every robot with a net; a flopper keeps `airCoverTop`. **The last fuel stayed in the hopper.** With the intake folded, the way back to
> the shooter leads over it and just in front of the hood; a rigid edge at the rim there held 1-2 fuel back in 5 of 64 emptied hoppers. The net's back edge is tied to the hood with slack: fuel beside it lifts it to the raised hood's top (`netBack` 0.625;
> `netPinned` is the one formula for the drawn net and the trench check): 0 of 24. That height is for fuel within 7.5 cm of the edge; on a heaped hopper the drawn edge also follows the higher fuel further in and arches above the hood. A rough, fast fill holds about 39 fuel (44 before), a careful one 59. `riding.mjs` drops fuel on the net, the hood and a heaped hopper.
>
> `stopshoot.mjs` failed on some random draws on every build: its third drive stopped 1.6-1.8 m from the hub, at the near end of what 5829 can score from. It starts 40 cm further back now. The misses it found close to the hub at rest are
> fixed: see the entry above.
>
> Released December 25 (UTC), build 902e3820319a on both sites. Full suite on a frozen copy: 279 repeatable (`collisionhotpath.test.mjs` failed first: it cuts the net functions out of the source and needed the new `netPinned`; test only), 29 online, 49 timing
> tests and the import stage. Stop-and-shoot from inside its range scores as before (172 of 192, the build before 167 of 192). Physics 0.75 ms per 1/60 s on both builds; a simulated second of a match 73 ms, before 80 ms (within the spread).

> **December 23, nothing made up on the field (Claude).** The owner asked to remove "stray AI elements like random wires at the driver station" and showed that the oval openings between
> the stations were nowhere near oval. Removed or corrected, against FIRST's CAD, the 2026 manual (5.9.1) and the tag guides: the four hand-drawn cables per station; the team signs (they floated 8 cm over the
> wall, and 2026 had a second, red one on the wrong side of the glass); the lamps (amber was always lit in the driver's view and 2023 had a green one that does not exist: now two alliance lamps, lit in a match, over a dark
> amber one, `stationLamps`/`lampTick`); the FRC logo cut in half at the end of the sponsor strip; the AprilTags (random patterns, a 19 cm square instead of 16.5: now `field.tags` in each game's file, drawn by
> `drawTag`); the 2023 substations' tags (both faces of a plate have a sticker, the builder kept the hidden one).
>
> Cause of the crushed openings: ordinary parts are simplified within 20 mm (2023: 10-15 mm), and a plate's outline and openings are where the simplifier spends that. `pipeline/plates.mjs` now makes every flat plate again from its
> own outline (both builders use it), which costs fewer triangles than a simplified plate. Only plates with ONE outline: pieces of a face the CAD has cut up (the bumps' skins) would show a crack along every seam. 2026: 103,755
> triangles (was 101,208; budget 105,000), 419,148 bytes (was 420,836). 2023: 119,720 (was 121,216), 394,468 bytes (was 395,272), its 200 screws are no longer drawn. The collision maps come from the raw CAD and are bit for bit the same.
> `tests/fieldshape.test.mjs` (2026: 208 plates; 2023 by hand with the raw CAD: 428; the models before fail it on 11 and 36 kinds of plate) and `tests/apriltags.mjs` (reads all 40 tags back from pictures) keep it so.
>
> Tape is a batch of its own in both models (`tape_…`; `tape: true` in a game's field profile). `prepField` marks it with `onFloor()`: what lies on the carpet is never left out of a chase picture, so everything else of a
> hidden structure goes, down to the floor (`cutBoxes`, `rbCut`; floors, carpet and tape carry the mark, `chasecam.mjs` checks them). Before, the lowest 6 mm of everything stayed for the tape's sake: white scraps of sheet metal where a trench's leg had been. Tape lies 2.7 mm over the carpet (was 4),
> under the lowest sheet metal, so it no longer shows in patches through the tower's base plate (at 0.6 mm accuracy that plate would be flat too, but costs 2,000 triangles more than the budget has). The bumps' plastic is a bent sheet, open where
> trench and hub stand against it: with those hidden one saw its white core, so `closeBumpEnd` in the field builder closes the ends just inside the cut boxes.
>
> **9995's net (the owner: "9995 net stretches too far").** Every robot without its own number got a net that gives 24 cm (`NET.h`, to the centre of the fuel; its surface is 7.5 cm higher). Over 5829's 64 cm opening that is a
> dome, over the 30 cm gap 9995 has it was taller than a half circle: up to 26 cm in play. 9995 now has its own `netHeight` (2.5 cm: 10 cm at the surface), which takes it from 54 fuel to 48-49; the same scripted drive
> scores 122 instead of 129. An import's suggested height is a half circle over its opening at most (`netRound` in `robot_editor.js`); saved robots keep their number, and 6995, 9128 and 2910 hold what they held. The numbers on
> 5829's and 9995's cards were from October (56/32 and 78/46): now 60/37 and 48/43, what `tests/netfill.mjs` gets in, and that test compares them.
>
> **The menus.** The still field picture behind them (`assets/menu-field.png`/`.webp`, also the picture a shared link shows) was November's: no nets, blank tag plates, and tape from outside the carpet hanging in the dark as loose lines.
> Taken again from today's field with the AprilTags on it (`tools/capture-menu-field.mjs`; `makeMenuField` ends tape at the carpet); WebP at quality 90: 150 kB (was 429 kB lossless). Its three tests were out of date and outside the suite; they are
> in it now. Robot Builder: the 3D view was a fixed 640 x 480 picture letterboxed into its box, and `ndc()` measures a click over the whole box, so on a wide window it picked the part beside the one clicked; now `pvFit` gives it the box's
> shape (`importimprovements.mjs`, five window sizes). On a phone held upright the view was 0 px wide (the two-column rule overrode the phone rule). A selected auto was dark on dark under the pointer:
> `tests/hovercontrast.mjs` now measures every button's text, plain and hovered, on all menu screens (470 texts, 3:1).
>
> **Released December 23** together with the steering change of the same evening (`04f9345`, build 4c34aade33b5 on both sites). Full suite on that build: 279 repeatable tests, 29 online, 49 alone and the import stage pass.
> `onlineauto` (the join through the public connection service timed out) and `stressroom` (16.6 cm in one frame, 16.2 allowed) passed when repeated. `rbsync` depends on the machine: its log says what a simulated frame costs
> (`msPerSimFrame`); at about 5 ms it passes easily, at 7 to 10 ms it fails on every build, the one before included, so repeat it when the machine is quiet before looking for a fault.
>
> Seen and left: the banners on the hall's walls are made up (only with the arena option, which is off by default); no A-stop button is drawn; the drivers' sign also says "Ready" during a match.

> **November 30, fuel and the built-in robots' parts (Claude).** The owner saw fuel pass through 5829's small shooter rollers and asked that collision with parts work on every robot. Measured in open field (fuel dropped on the robot from 1.2 m on a 10 cm grid, and thrown at its four sides at three heights, against a reference field built in the page from the drawn model): 5829 had 16/132 drops and 26/36 throws more than 3 cm inside a part (up to 7.4 cm), 9995 35/132 and 30/36 (fuel fell through its closed top cover into the hopper); the community 9128, which has CAD contacts, had 0 and 0. Cause: built-in robots collided as boxes, and the frame box only acted once a fuel's centre was inside the frame, so fuel above the bumper reached up to a radius into the parts at the frame edge and was then pushed out to the bumper line (a 17 cm pop).
>
> Now `pipeline/robot_contacts.mjs` makes the same 1 cm contact fields imports carry from each built-in model plus its add-on (`assets/r5829_ri.bin` 183 kB, `assets/r9995_ri.bin` 239 kB; format in `robot_interior.js` `unpackBin`). They load with the model (`robotParts`, `loadRobotGLB`; the robot counts as loaded only with them) into `RP._partF`, are posed by `cadFuelPose` without making the robot a CAD robot (`RP._interior` stays unset, so height, nets, intake box, trench and hopper rules are unchanged), and are part of the rollback rooms' asset fingerprint and references (shipped bytes, so every page agrees). Loose fuel uses `airVsCAD` against them, as on imports: 0/132 and 0/36 for both robots now (worst 0.3 mm and 0.9 mm). 5829's fuel on its way to the shooter is drawn along the channel `ballPaths` finds in its parts (`feedWay`, `feedWayAt`; drawing only, no staging, timing unchanged): it was drawn up to 7.5 cm into parts (its centre on the back wall and the navy roller), now 3.7 cm typical, 4.4 cm at most (the channel is 12.5 cm for 15 cm fuel). CPU per simulated second with 200 fuel falling on the robot or driving through a pile with the intake down: within the run-to-run spread of the old build (about +0 to 15 %). `tests/robotparts.mjs` (fails on the previous build where expected). Rerun the pipeline when a built-in model changes (the test checks the files' hashes).
>
> Follow-up the same day, after the owner asked to fix what was left (Claude). (1) Stored fuel meets the parts too (`hopperCADContact` for `partHopper()`; a turret's own parts, `shooterFuelContact`, stay imports-only: no stored fuel of 9995's reaches them, and fuel coming in through the intake was jerked 7 cm by them, tests/intakeflow.mjs): it squeezes up to `PART_SQUEEZE` (2.5 cm) into rollers and plates and 8 mm against other fuel, as in imports. The intake part (comp_1) keeps its own contact: a squeezed contact lifted fuel onto 9995's retracting slide, where nothing fed it. The box's rear wall is behind 5829's column of four small feeder rollers, so its back row had rested on them; its lanes now also take fuel up to `PART_REACH` (8 cm) past the box's feed depth, at any height: in front of the rollers, on them, and in the channel behind them. Without that, 11-17 of a full hopper stayed there. The drawn feed joins the channel where the straight way from the fuel cuts least into the parts (`feedWayJoin`; drawn feed 3.7 cm typical, 4.4 cm at most, as before: that is the shot's exit point). Measured with a full hopper over three fill orders (before -> now): 5829 held 41/41/47 -> 41/43/48; stored fuel more than 3 cm into a part 9-11 (up to 6.6 cm) -> 0 (2.8 cm at most); emptied by shooting in 3-3.5 s both. 9995 held 54 -> 54; 9-11 (up to 4.9 cm) -> 0 (2.5 cm); 14.7 fired after 2 s on average both; all in 5.0-5.5 s both. CPU, measured here: the hopper step with a full hopper went from 0.10 to 0.15 ms (5829) and from 0.09-0.11 to 0.13 ms (9995), about 10 ms more per simulated second (1 % of a core, as imports already pay). Whole-sim timings while driving and shooting with a full hopper stayed within run-to-run noise (medians, ms per simulated second, old -> new: 5829 driving 95.5 -> 94.2, shooting 110.6 -> 112.2; 9995 driving 137 -> 125, shooting 72.7 -> 72.6). (2) 9995's drawn path into its turret is unchanged. Its model has no open route: the widest route (a 3D search, 80 ms here) still averages 4.6 cm inside parts, against 7.0 for the straight line, and the shot's exit point itself is 5.7 cm inside the hood. A fuel takes about 0.1 s along it. (3) `cadFuelPose`: `if(!P&&rest)miss=true;` restored. It has no effect on the three published community robots, whose parts all have a measured surface. (4) `tests/netbumperwire.mjs` failed about half the time here. The joiner's `fuelPredict` was off whenever the newest snapshot was over 250 ms old, so its own robot was drawn through fuel, up to 51 cm. c84c6ba (2026-11-07, codex/swerve-ground-review, "Keep visible fuel contacts solid through online packet gaps") removed that gate, but the 2026-11-17 squash (7296d16) came from a line of history without it. Restored; `netFuelApart`, which ran only while the gate was off, is removed, because `netBumperFuelSolid` also keeps fuel out of the other robots. The test gains c84c6ba's `--clock-lag` mode, and run_all runs both. That mode fails on the previous build (48 cm) and passes on this one; 8 of 8 plain and loaded runs passed at delays of 173-301 ms, where before every run over about 180 ms failed. The rest of codex/swerve-ground-review ("unvalidated MK5n experiments ... without deployment") was not reviewed. (5) Intake: a fuel held against a nearly full pile (`pk` 2 in `stepIntake`) takes the whole overlap, and with the pile now packed under 9995's real top cover it was shoved 7.1 cm in one 4 ms step (tests/intakeflow.mjs). It now gives way at most 0.9 x the rollers' surface speed per step (worst 3.75 cm, as before). Capping the stored fuel's part push instead left 5829's fuel up to 4.2 cm in its rollers. Tests adjusted for fixtures that replace the hopper: fueltransfer's 0.74 m closed box drops the part contacts (`RP._partF=null`), as it drops the slapdown's. (6) tests/shotsmooth.mjs had failed 2 of 3 runs since 690d056 (this morning; 3 of 3 passed on da79043): the channel the feed is drawn along comes over the navy roller about level, 2.5 cm above the profile's exit, and the shot leaves up at the hood's angle, so the drawn fuel turned 90-100 degrees within one frame and seemed to stop as it left; along the longer channel in the old time it also ran up to 9 m/s into a 6.6 m/s shot. Now `feedWay` eases the last 12 cm into the exit along the shot's direction (a cubic), a feed is drawn no faster than 1.1 x the shot (a longer way takes longer; fire timing stays with the lanes' timers: 5829 still empties in 3-3.5 s), and only fuel taken from above the hopper floor joins the channel part way. tests/robotparts.mjs checks the drawn feed up to 8 cm before the exit (the profile's exit is 4.4 cm inside the CAD shooter) at 6 cm (median 3.6 cm, worst 5.1-5.4). Final full run on 3a1641d: 263 of 264 passed; crashsafe failed (the reloaded page found the tab's storage empty, the race its comments describe; 2 of 3 reruns passed, as on Nov 28). stressroom passed 3 of 3 on this build and on a7d7a67 (its one failure in an earlier run had the known 50 ms host stall signature). Turning while intaking, measured: no intake effect on the turn response (4 rad/s in 0.18-0.22 s on 5829, 9995 and 9128); fuel contacts cost about 5 % of steady turn rate and 15 % of speed; a full hopper adds up to 17 % mass; full drive plus full turn desaturates both to about half (WPILib/CTRE behaviour).

> **November 29, full-field visual review (Codex).** Compared the REBUILT field in 23 Chromium views with the source field and AndyMark CAD rendered in the same scene. The optimization had flattened profiles on the guardrails, tower rungs, and depot trim and left gaps at the driver-station tread plates. The exporter now preserves these parts through material batching. The new geometry checks compare those surfaces with the CAD, and the trench check still passes. The field has 90,380 triangles in 26 material batches and is 389 kB, compared with 155,993 triangles and 648 kB for the first CAD repair. The collision maps, fuel positions, and tag data are identical.
>
> The exporter reproduced the released mesh byte for byte. Chromium passed the draw-call, chase camera, and 9995 trench shooting checks. In the isolated SwiftShader overhead run, median render time was 912 ms for the previous optimized mesh, 1,023 ms with the restored parts, and 1,142 ms for the first CAD repair. The driver-station samples in the earlier run were within 3% of the previous optimized mesh. Real GPU frame rates were outside this verification pass.

> **November 29, field render performance (Codex).** The exporter now keeps the tightest tolerance on trench arms and risers, simplifies ordinary parts together by material, and welds identical vertices in the final batches. The REBUILT mesh went from 155,993 to 82,930 triangles and from 648 kB to 365 kB, with 26 material batches. The pre-repair mesh had 70,326 triangles. Both trench hinges matched the original CAD within 2.5 mm at 6,658 of 6,686 sampled points. Close-up Chromium renders retained the repaired hinges and hub vinyl. The regression test caps the mesh at 90,000 triangles. Collision maps, tag data, and fuel positions are identical.
>
> In the same Chromium SwiftShader scene, interleaved runs took a median 810/1,125/899 ms per synchronized overhead render and 1,373/1,645/1,468 ms from the driver station for the original mesh, first CAD fix, and optimized mesh, respectively. That is about 11% and 7% above the original in this software test. Real GPU frame rates were outside this verification pass.
> The exporter reproduced the shipped GLB byte-for-byte, and the draw-call, chase camera, and 9995 trench shooting checks passed in Chromium.

> **November 29, REBUILT field mesh (Codex).** The exporter simplifies parts from the original field and AndyMark CAD before batching by material. This removes the torn faces at the trench hinge and restores the bump skins and AprilTag mount details. A 0.65 mm outward offset separates the hub vinyl from its backing. The field has 155,993 triangles in 26 material batches and its compressed GLB grew from 309 kB to 648 kB. The collision maps and all 456 fuel positions stayed identical. Both trench hinges matched the original CAD within 2.5 mm at 6,681 of 6,686 sampled points. The old model failed the geometry regression. Chromium passed the driver station draw-call, chase camera, and 9995 trench shooting checks. The rebuilt export is reproducible byte-for-byte.

> **November 29, online host stutters (Codex).** Rollback joiners can simulate through up to 200 ms more host silence once the match is underway, within retained history and the existing input prediction limit. In a two-joiner driving comparison, frames frozen at the simulation head fell from 223/197 to 0/2. Heavier runs can still stall, and the fix leaves the host in charge of confirmed state and effects. [Details and measurements](NETCODE_REWRITE.md#joiner-prediction-during-a-host-stutter-november-29-2026).

> **November 29, Practice layout (Codex).** The second camera row left the 1366×768 laptop robot preview 145 px tall. The leaderboard hint now fits on one line there and states the Driver station rule for every camera. The Practice layout, all six camera choices and leaderboard submission checks pass in Chromium.

> **Camera and frame-limit follow-up (Codex, continuing `claude/deadline-fuel`).** Practice setup offers all six camera views. The frame limiter now passes the time between draws to camera tracking in both single-player and splitscreen. On the branch build, the setup picker had only three choices and driver-station tracking advanced 0.50 s during 2 s at 30 FPS on a simulated 120 Hz display. With the fixes, every setup button selected its view, the camera advanced 1.983 s, and the simulation advanced 2 s. The two new assertions failed on the branch build and passed after the fixes.
>
> Built with `python3 build.py`. Headless Chromium passed `shotsmooth`, `bumperpads`, `fpscap`, `padbind`, `cameras` and `netroomstate`. Two browser pages reached identical state through 16 shots and a mid-match rollback. Fourteen related physics, networking and leaderboard checks also passed. Controller checks used a simulated gamepad. The full suite and physical hardware were outside this verification pass.

> **November 28 (later), shots, settings and views (Claude):** (1) Shot fuel on 5829 left the shooter, slowed, then sped up,
worse online. Single player: the feed to the shooter advanced in the robot loop's 20 ms steps (drawn fuel stood still a
frame), a ball whose feed ended inside a step went out at the next (stop at the shooter, jump ahead), and flying fuel moves
in 2 ms steps, 8 or 9 a 60 Hz frame (12 % uneven). Now: stepShooter launches a ball as from the moment its feed ended
(stepAir for the overshoot, less this tick's own fuel step; fuel that waited launches now, o.fWait), and where the page
runs the physics frameInner draws fuel between steps (feedDrawLocal: the feed, then already flying out at the shot's speed
once its feed has ended and the shooter is ready; a single turret's path ends at its muzzle; air fuel extrapolated by its
velocity over (tick%8)*PH). Online (rollback rooms) the picture chased the newest frame (20 ms steps vs 16.7 ms screen
frames): 0.85-1.5x real time, ~590 changes a minute on a calm link. netRoomDrawClock draws NET_ROOM_DRAW_D=1.1 frames
behind the room clock at real time; behind that (about 1 % of frames) it approaches the newest frame as before and then
catches up 5 % faster, up to 25 % after a long stall; offsets over 10 frames are jumped. Measured on joiners (scratch probe
from rbsync): calm link 91-94 % of frames at real time (was 42 %), delay p50 22 ms (was 16.5); 20/70 ms with 15 ms jitter
71-80 % (was 36 %), delay p50 20-21 ms (about the same). Rejected: a delay that grew on each stall (46-53 ms) and a peak
follower (p90 66-74 ms). Snapshot rooms (rollback off) still draw a joiner's own shot from the delayed snapshots.
tests/shotsmooth.mjs. (2) 5829's bumper: the pads closed joints under 9 cm and kept "real openings"; its 16.5 cm opening
beside the ramp showed as a corner gap; profile bumperJoin 0.2 closes it (tests/bumperpads.mjs). (3) Settings → Display →
Frame rate limit (fpsCapSkip: frames sooner than the limit skip drawing only; Auto graphics counts drawn frames and judges
them against the limit; tests/fpscap.mjs). (4) Settings → Controller: rebindable buttons (PADDEF/S.padKeys, swap on
conflict, flip still applies, splitscreen per player, the help card's list is generated; tests/padbind.mjs). (5) Views:
onboard, broadcast, free (CAM_ORDER; rankedView stays ds only; tests/cameras.mjs).

> **November 28, Macs (Claude):** the drivers use Chrome or Ghost Browser (Chromium) on MacBooks. tests/macos.mjs emulates a
Mac in Chromium (navigator.platform 'MacIntel', 2 pixels per point); the same checks on the previous build (d5b0442) showed
each problem. (1) macOS sends no keyup for a key let go while Cmd is held: W stayed pressed. cmdUp() (keyup of Meta) lets go
of every held key except Shift/Alt/Ctrl still held and mouse buttons, with netDigitalEdge for each; a key still held
returns with its auto-repeat (the keydown handler adds repeats before its e.repeat return). (2) Cmd + a key is ignored as
game input unless MetaLeft/MetaRight is bound (Cmd+F reset the heading, Cmd+C changed the view). (3) html,body
overscroll-behavior:none (Chrome's two-finger swipe back left the game; there are no history entries), and in play a
non-passive wheel listener on the 3D view's canvas cancels Ctrl+wheel (trackpad pinch) and mostly-sideways wheels (on the
canvas only: a scroll-blocking listener on the page would make every menu scroll wait for the main thread). (4) #startMap wheel: 5° per notch (>=50 px, or a whole multiple of 4.000244 px, Chrome on a Mac's mouse wheel,
Mapbox's test), else 5° per 40 px accumulated (60 trackpad events of 3 px turned it 300°). (5) Replay video: IS_MAC puts
H.264 MP4 types first (Chrome 126+; QuickTime/Photos/iMovie do not play WebM), elsewhere WebM first as before; plain
'video/mp4' last (Safari before 18.4 records only that and it was saved as .webm); the file is named from the recorded
type. (6) adaptQuality: two 1-s samples after a drop settles must be 15 % faster than before it or >= 48 FPS; if not, one more
level is tried (High->Medium changes little at 1 pixel per point), and if that fails too Auto goes back to the starting
level and sets QUAL.cap (Chrome Energy Saver holds 30 FPS on battery: Auto went High->Potato and remembered it); under a
cap only < 0.85 cap is slow; the cap is forgotten above 1.3 cap. A manual level drops the pending check. (7) Arena screens: every 4th frame and >= 60 ms (8th, 120 ms on Low) since the
last, so 120 Hz does 15/s like 60 Hz (it was 30; 3.7 ms CPU each here). Shadow-map refresh stays per frame count (cheap
on real GPUs; changing its cadence would change the picture). (8) Safari has no ctx.filter: drawBlurred() makes the
Gaussian in script (three extended box blurs, premultiplied, transparent edges); the tread plate's normal map is within
mean 1.8/255 of Chrome's (it was 9.7 off), 60-100 ms extra load in WebKit here; Chrome still uses its filter. (9) Mac key
names (Option, Cmd, Return, Delete; elsewhere MetaLeft shows L-Win). WebKit (Playwright 26.6) loads and plays the site
with no errors. Not done: a frame-rate limit option for 120 Hz (owner's call), Safari-only CSS prefixes (not needed for
Chrome). Full run (256 tests, on the build before the last Auto graphics step): 253 passed. stressroom failed once with
open item 5's signature (a 50 ms host stall, the host's own robot 26 and 30 cm in two frames, joiners 64-66 cm) and passed
twice on the final build; rbengines saw one checksum mismatch on the WebKit joiner (recovered; no changed code on that
path) and passed twice; macos.mjs had been updated ahead of that build. On the final build crashsafe failed once of three
runs: after the reload the page read the settings of a fresh profile (graphics low from the setup script, no run record),
so the previous page's storage writes had not arrived (the test's comment mentions a run like it).

> **November 27 (later), lighter loading and real shadows (Claude):** (1) diamondPlate() blurred its 768 bars one canvas
filter pass at a time (1.6 s of frozen loading screen here): one layer per pass with a 16 px wrap margin, 25 ms, the same
texture within 3 of 255 (tests/loadwork.mjs). (2) First visit 11.2 MB -> 6.6 MB (local, community list stubbed): fonts as
WOFF2 and the three menu pictures as lossless WebP with a PNG <picture> fallback (tools/web-assets.py makes them from the
committed masters; the build machines need no Pillow or fontTools; tests/webassets.mjs); robots load when needed
(pvLoad/pvOnce: one download and one parse per robot; the loading screen waits for your robot only; Practice, Online
setup and matches load your robot; the robot picker, Splitscreen, rooms and replays load the roster; approved community
robots, 8.7 MB on the live site, are listed at startup and loaded when shown or driven; tests/robotsondemand.mjs). The
startup's own loads go through pvOnce too, which ended the double parse of the driven robot and the modules.
(3) Robot shadows: every robot mesh casts from its 1.5 cm clustered copy (only the team robots' meshes over 2,000
triangles did). Found: three r128 tests the RENDERED camera's layers in the shadow pass, so the shadow-only layer 5 (the
copies, the blocks, the fuel's shadow set) never cast; renderer.shadowMap.render now enables layer 5 on the camera for the
shadow pass only. Shadow pass, 5829: High 153k -> 131k with the whole robot and the fuel; Medium 66k -> 91k (the fuel's
26k, which was missing). Picture unchanged (tests/shadowlayer.mjs, drawcalls.mjs now counts layer 0 only). clusterGeometry
keys cells by number (identical output, half the time). Rooms with robots loading when needed: netAddCtx starts the
load of a robot it does not have yet (callers retry; six room tests waited for a model nothing asked for), and a server
room (netHostServer) loads the whole roster when it starts hosting. Server-room tests now stop their dedicated server on
any exit (a failed run left it on its port and failed the next one). Robot detail (open item 9) is still the owner's call.

> **November 27, six follow-ups (Claude):** (1) Leaderboard on laptops: the board and robot filters share one row,
compact rows and a sticky header; 1366x768 shows 8-10 scores (was 3); all rows 36 px (phones 32). (2) Eight UI tests
that had drifted from the menus are current again and in the suite (multiplayer-menu, multiplayer-review, rooms-ui,
training-ui, menu-polish, builder-integrated, broadcast-review, workspace-review): they now serve the build on a free
port; a driver approved mid-match joins as a late watcher (no longer refused); Back from Splitscreen/Online goes to the
Multiplayer menu; the Splitscreen Inputs card is shown; nav('online') opens the Online card (setup is 'online-setup').
Found on the way: the arrow keys moved the robot sideways on the upright phone start map; they follow the screen now
(prematch-ui.js nudgePlacement). (3) Drills: each card shows the saved best (BEST, the drill's own "New best" numbers)
and the plan card "N of 15 goals met" (screen-drills.js, refreshed when Drills opens; tests/drillbests.mjs). (4) Practice
on laptops: a size container query on the left column (under 660 px tall) puts the robot preview beside the number:
231x182 at 1366x768 (was 384x100), 209x134 at 1280x720 (was 359x64); contain:size keeps the canvas bitmap from sizing
the card (spacefill.mjs checks it). (5) Empty screens: Replays (what is recorded, Play a match, Open replay file),
PathPlanner (the field and Last run say what will show; Edit/Download/Clear disabled with nothing to act on), robot
picker (an Add your robot tile opening rimport; the scene panels strip button borders, so its dashed border is
!important). tests/emptystates.mjs. (6) updateHud wrote every readout 12 times a second, also into the hidden telemetry
panel, drill scoreboard and drill panel: values are written only when they differ from what is shown, the three panels
are tracked by a ResizeObserver and skipped while hidden (refreshed the moment they show), and the broadcast scoreboard
writes only changed fields. Driven practice match: ~205 -> ~19 DOM mutations/s, 0.55 -> 0.23 ms per refresh
(tests/hudwrites.mjs; 201/s on the old code). The HUD panels are position:fixed: offsetParent is always null there,
use getClientRects. Sim frame spikes: not catch-up (the worst frames run the usual 66-68 steps), not GC (no correlation
with heap drops), and a fixed-work loop in the same frames spikes the same way on this VM (p99 3-5x, max 8-18x its
median); the rest is real contact bursts in code already optimized with exact-preserving early-outs. Nothing changed
there: any reordering would change the bit-identical physics online play depends on.

> **November 26, screens that use their space (Claude):** The owner asked that no screen leave random dead space. A survey
script measured the largest empty area and empty bands on 18 menu screens at 8 sizes (phones, a phone on its side, tablets
both ways, 1280x720 and 1366x768 laptops, 1080p) and, later, 8 more sizes (small phones, iPads, iPad Pro, 1440x900, 1536x864,
1440p), plus controls cut off by a box that does not scroll. Most screens stacked their content at the top over a pinned
footer. Changes, all in the new `src/space-fill.css` (loaded last) except where named:
- Practice, Splitscreen, the online room setup: one part takes the room the others leave, the robot preview (drawn at its
  box's own shape: `pvFit` in `pvDraw`; a fixed 3:1 picture had been letterboxed small) or the field map. The side-by-side
  layout now starts at 1000x700 (it was 1100x780; the breakpoints in `prematch-fit.css`, `fit-single.css`, `fit-split.css`,
  `fit-online.css` and `revealFitControl` moved together), so 1280x720, 1366x768 and 1024x768 show the field without tabs.
  Portrait tablets (and portrait screens 1000+ wide and 1200+ tall) stack the sections: no tabs.
- Phones held upright: the Field tab's map stands upright (`--map-turn:1` in CSS; `drawStart` turns the drawing a quarter
  turn left and the drag handler maps back). On every tabbed layout the Field tab's map is as large as fits (it ran off the
  bottom on a 1024x768 iPad before). A `ResizeObserver` redraws the map when its box changes.
- Cards that clip their overflow have no automatic content minimum in flex or grid: `min-content` keeps their controls whole
  where they may shrink, so short screens (844x390) scroll instead of cutting anything off.
- Home: the Singleplayer, Multiplayer and Robots menus and the Online/LAN cards keep the title and the team robots; the
  Online/LAN cards are built inside the home's middle column (`multiplayer-menu.js`), where the home menu sits.
- Drills rows share the height; PathPlanner autos cards are full height with a wider map column; the Robot Builder's CAD
  step is a centred form in a full-height panel on portrait screens.
Across the first 144 screen/size cases the median largest empty area went from 24.7 % to 16.4 % of the screen, empty bands
of 120 px or more from 81 to 41 cases (most left are the home screen's own margins, empty states such as "No replays yet",
long documents and the field picture around the desktop panels). `tests/spacefill.mjs` (in `run_all.sh`) fails 11 checks on
the previous build. UI tests outside `run_all.sh`, run on the previous and the new build: menu-collapse, account-ui,
team-theme, broadcast-hud-layout and menu-cleanup-review pass on both; broadcast-home passed before and failed on its check
that the Singleplayer menu hides the title, now changed to the new requirement. Eight fail on both builds at the same line
(stale, not caused by this): multiplayer-menu (null width), rooms-ui:21, training-ui:39, menu-polish:21,
builder-integrated:26, workspace-review:20, broadcast-review:9, multiplayer-review:25.

> **November 26, lighter menus (Claude):** Measured the GPU work on each screen by counting WebGL calls in the page (this
machine draws in software, so its frame rates are only relative). The Practice and Splitscreen menus and a room's setup
screen cover the whole 3D view with an opaque backdrop, yet the field was drawn behind them every frame: about 220 draw
calls and 400k triangles a frame in the phone layout. The offline pause menu drew the unchanged scene again every frame
under a full-screen blur. Now (`drawSkip` in `sim_src.html`):
- a menu that covers the view (worked out from the menu's computed style whenever the screen, the classes or the size
  change) does not draw it; loading, warm-up and the replay video recorder still draw;
- the offline pause menu draws the paused scene until it has been still for 4 frames, then keeps it until a camera, the
  canvas size, a setting (`saveS`), restarted 3D or the tab coming back changes it; online, the match keeps drawing;
- Auto graphics count only frames that drew the 3D view in play (menu frames could raise the level before a match);
- menu robot previews scrolled out of view are not drawn (they are within 60 ms of coming back).
Software-rendered phone layout, old build against new: Practice 2.7 against 26.5 fps and 592 against 0 main draw calls a
second; the pause menu 617 against 0 after its first frames; matches unchanged. `tests/drawskip.mjs` (in `run_all.sh`)
fails 6 checks on the old build. The preview copy itself takes about 1 ms here; the 45 ms measured before was the
software renderer drawing the 262k-triangle robot, which the copy waited for. With a GPU the copy stays on the GPU, so
previews through OffscreenCanvas and `bitmaprenderer` were not done (little to gain, untested in Safari and Firefox).
Biggest gap left: the robot models, open item 9.

> **November 26, the owner's four items (Claude):**
(1) The robot editor checks the game's size rules for an imported robot (R102, R104-R107) from its CAD, frame measured from
the bumpers' inner faces (5829: 109.2 in, its code's frame 108); the Size, Values and Test steps show them, the profile
carries them, and the owner's review list has a Size rules column. A robot over a rule still drives.
[Details](CAD_IMPORT.md#game-size-rules-r102-r104-r107).
(2) Re-runs are 19% cheaper per frame and the slow batches 27% (same physics, hash `dd49bdf5` in every row): the intake
sweep tests nearby robots' parts as boxes and its points in groups (it had been ~15% of a re-run).
[Details](NETCODE_REWRITE.md#cheaper-re-runs-the-intake-sweep-tests-nearby-robots-parts-as-boxes-november-26-2026).
(3) `rbsync`'s real delayed link landed from another session first (below); its version was kept.
The hood glitch (open item 3) is measured but not changed: the owner's description is needed to pick the fix.

> **November 26 (Claude):** Reports of the site crashing in Chrome on a Xiaomi 15 (Snapdragon 8 Elite, Adreno 830). Not
reproducible here (no device; this machine's Chrome draws on the CPU). A phone emulation of that screen (400x890 at 3x,
touch, Android Chrome) loaded the live site, played two matches and opened the Robots screen with no page errors: JS heap
197-221 MB, about 80 MB of textures and geometry; a forced WebGL context loss and restore recovered on its own (three.js
r128 does that). A web search found no known Chrome crash on that GPU. Found and fixed: with no WebGL at all (Chrome turns it
off for a site after its GPU process crashed a few times) the page stayed on "Loading" for ever. Added, with
`tests/crashsafe.mjs`:
- the loading screen says 3D graphics could not start and what to try;
- a lost WebGL context is noted, and once restored Auto graphics come back one level lower and stay at or below it
  (`S._gfxCap`; picking a level in Settings ends that);
- each tab keeps a run record while on screen (cleared on hide and pagehide), so the next page in that tab notices one that
  stopped while on screen: Auto starts one level lower and a notice says why;
- Settings, Help, Problem report: device, browser, GPU string, graphics and the recorded problems, copied by the driver
  (stored on the device only, never sent).
Next step: ask the reporters to update, reproduce, then copy the Problem report, and to say what they saw (black, frozen,
"Aw, Snap!", Chrome closing) and when. (The menu work this note once blamed on the robot previews' copy is in the "lighter
menus" note: the copy is cheap; the hidden field behind the menus was not.)

> **November 26, rbsync's test links (Claude):** `tests/rbsync.mjs` connects each joiner through a delaying WebSocket
proxy in the test's own process (`tests/support/delay-proxy.mjs`, checked by the new `tests/delayproxy.test.mjs`) instead of
Playwright's `routeWebSocket`, which ran the link through the page's main thread. Same delays and seeds. In 38 alternating
runs (40, 20/70 and 80 ms links, joiner and host stalls, lobby drawing) the route had added 4-7 ms to the driver-to-driver
trip's median while the pages were idle, and up to a stall's length when they were busy (95th percentile 286 against 177 ms
with 200 ms joiner stalls). No bound changed from pass to fail. The other robot's largest jump halved on the 40 ms link
(1.55 to 0.8 cm); the clock, frozen frames (within noise), neutral fills (none), late arrivals and rewinds stayed the same.
200 ms host stalls fail the frozen-frames bound with either link: a joiner runs at most ⌈rtt/40⌉+2 frames past the host.
[Details](NETCODE_REWRITE.md#rbsyncs-links-a-delaying-proxy-instead-of-playwrights-route-november-26-2026), open item 8.

> **November 25 (Claude):** A rollback room could fall behind the clock for good when one driver's controls were always
0.3-0.9 s late. This was a regression from the November 24 "twice the deadline" change: each wait stayed under 0.6 s, so
nothing was filled. The extra wait is now a budget that comes back after 3 s on time, and the time the host is stopped
for a driver counts too. The jittery-link check (`J1_LAG=300-900 J1_RX_LAG=800 rbvariants`) passes 8 of 8 (was 1 of 7).
The November 22 "shared-frame check" failures were a test artifact (a page in the middle of a replay had no settled frames
to hash); `rbvariants` and `rbroom` now take the snapshot again.
[Details](NETCODE_REWRITE.md#a-late-driver-can-no-longer-hold-the-room-behind-the-clock-november-25-2026).
The owner's queue for the rest of November 25, most impact first: deleting leaderboard entries from the admin page,
cheaper re-runs for moving fuel, the server room as referee of record (all three with another session), one version
label on both sites, and deleting merged branches. PathPlanner autos in online matches were dropped: the owner said
they are not needed. Online AUTO stays manual.
Also fixed: joining a rollback room saved the room's copy of the joiner's settings as the joiner's own (a single-player
PathPlanner AUTO choice became "I drive" for good); `tests/roomsettings.mjs`, NETCODE_REWRITE "A room no longer changes".
Branches: the owner approved deleting the 25 merged AI branches (claude/drive-revamp, frs-netcode, fuel-cap8,
inspiring-volta-5d8sml, rb-diag, settings-cleanup, monetization-readiness, late-join, room-warmup; codex/intake-plane-preview,
cad-import-quality-20261101, multiplayer-intake-wip, shooter-restoration-preview, collision-stability, drivebase-review,
fuel-surfaces, gameplay-regression, intake-hopper-review, multiplayer-interactions, physics-review, ui-redesign,
frs-netcode-integration, rollback-hotpath, rollback-state-performance, multiplayer-fuel-piles). All are fully merged and
none has an open pull request. A cloud session's GitHub access refuses branch deletion (HTTP 403), so they are still
there for the owner to delete. Their own branches, teammates' and the 13 unmerged ones stay.

> **November 25, fuel re-runs (Claude):** Loose fuel runs only the checks of robots within reach (from each robot's
current position), and the contact passes test a pair's distance before calling `fuelPair`. Same physics (every
`fuelstep-bench` row ends in hash `4ad06167`); the fuel step fell from 28.1% to 23.5% of a six-robot re-run and the slow
replay batches by 8-11%. The rollback history copy (`clone`, 14%) is now the largest single cost.
[Details](NETCODE_REWRITE.md#cheaper-re-runs-of-moving-fuel-robot-checks-only-within-reach-the-pair-test-inline-november-25-2026).

> **November 25, rollback history and room clock (Claude):** The rollback history copies 72% fewer objects a frame (1,658
of 5,870 with six robots). The physics' point caches (bumper, intake, terrain and hood samples) are kept beside the robots
instead of on them, the net's scratch points are no longer kept, the field's starting fuel spots are fixed data outside
`GAME`, and the copy does less per object. Same physics: 399 of 399 confirmed frames matched `2dfa2d2`'s, through 341
rewinds. One frame's copy went from 1.36 to 0.69 ms and a restore from 2.28 to 1.31 ms; re-runs are 5.8% cheaper a frame.
`rbsync`'s clock bound had failed in about half its runs on every build since November 23: its joiner pages drew the lobby
in software at 4-5 frames a second, and its WebSocket route sends a page's messages only when the page is free, so every
ping before the match was lopsided. The test no longer draws the lobby (it already did not draw the match), and 6 of 6
runs pass at −4 to −12 ms. In-room pings are now stamped when they are sent.
[Clock](NETCODE_REWRITE.md#the-room-clock-at-the-start-of-a-match-on-the-test-machine-november-25-2026),
[history](NETCODE_REWRITE.md#cheaper-rollback-history-caches-kept-beside-the-robots-and-a-quicker-copy-november-25-2026), open item 8.

> **November 25, leaderboard (Claude):** The owner page removes a leaderboard entry (its score and its recording; owner
key, logged as "score removed"; `cf.test.mjs`, `cfsite.mjs`). Online team scores (2v0, 3v0) now save from server rooms:
the server room is the referee of record. Every driver's own page judges its run (Driver station view and stock settings
all match), the host asks each one, and the score goes under the drivers' own names. Before, a server room judged its
own (driverless) settings and never posted, and put its name in place of a driver's; the live team boards were empty.
[Details](NETCODE_REWRITE.md#the-server-room-as-referee-of-record-for-the-team-boards-november-25-2026), `tests/serverroomlb.mjs`.

> **November 25, test reliability (Claude):** Full suite on `main` `ae3a956` (the late-joiner work and the `stressroom`
fix): 228 of 231 passed, `netxengine` and `rbengines` skipped themselves (no Firefox or WebKit in that environment), and
`robotedit` lost its saved draft over the test's reload. That was the test, not the app: with file:// pages a reload
sometimes read an older copy of localStorage. The test now serves its pages over HTTP (open item 1). `stressroom` passed
with its new rule (open item 5).

> **November 24 (Claude):** The rest of the cross-version check. A traced server room (Chrome 153 host, Chrome 157 joiners)
with intakes and shooting stayed bit-identical for 150 s (601,280 substeps); a whole room match calls no browser random
number, clock or non-page Math function inside the physics (now checked by `tests/netcrossversion.mjs`); the
imported-shooter calibration worker now uses the page's math as well (it used the browser's, so a room mixing browsers
could have been kept out of rollback by a robot's shooter tuning).
[Details](NETCODE_REWRITE.md#fuel-play-traced-browser-calls-counted-the-calibration-worker-november-24-2026).

> **November 23 state (Claude):** Online rollback rooms were shaky because a joiner's room clock was set once at the start
from a ping average inflated by match preparation (350–600 ms off the host's), and replays of late controls froze the
picture, then jumped the other robots. Now the host stamps its time on pongs (`src/net_clock.js`); joiners follow the
host clock all match, corrections fade (0.12 s; 30 ms near your robot), replays fit in one frame up to 24 ms, and the
draw clock no longer stops dead when the simulation is behind. Measured with the new `tests/rbsync.mjs` (local server
room, two joiners, injected delay): [results](NETCODE_REWRITE.md#room-clock-replays-on-screen-and-draw-pacing-november-23-2026).
**Fixed later the same day:** the rare checksum mismatch (one joiner at 20 ms, one at 70 ms; only `_cax`/`_cay`) came from
the server room running Chrome 153 and the joiners Chrome 157, which round some `Math.cos` results differently. Older
Chromes (V8 12.4) also differ from newer ones in `exp`, `log`, `atan`, `atan2` and `tanh`. The page now brings its own
sin, cos, exp, log, atan, atan2, tanh and hypot (`src/sim_math.js`); `tests/rbtrace.mjs` compares host and joiner substeps.
[Details](NETCODE_REWRITE.md#different-chrome-versions-the-pages-own-sine-and-cosine-november-23-2026).
**November 24:** rollback rooms no longer require every driver to use the host's browser engine. Pages compare a hash
of their physics math (`window.SIM_MATH`, sent in `hello`) instead. A server room with a Firefox 155 and a WebKit 26.6 joiner
stayed in step for 60 s of driving and shooting: no mismatch and no recovery.
[Details](NETCODE_REWRITE.md#every-browser-engine-in-rollback-november-24-2026).
Later on November 24 (`NETCODE_REWRITE.md`, "Test links that reordered messages…"):
- rbsync's delayed test links reordered messages, and every recovery without a mismatch in its runs came from that. The
  links now keep order (`tests/support/ordered-delay.mjs`).
- Each page warms up the room step before a match.
- Packets carry middle rows when more than 16 frames are unacknowledged.
- Neutral fills at the start are about a third of before. Drivers still sending packets now get twice the deadline (at
  least 0.6 s) before neutral; a silent tab keeps 0.3 s.
- Drivers who join during a match watch it and drive from the next one.
- Finished matches end by themselves after 10 s of results.
- Watchers are no longer part of the rollback room (`simCtxs`), so joining to watch no longer restarts a match.
- Fuel lying still far from robots costs less in every re-run, with the same physics: the six-robot fuel A/B
  (`fuelstep-bench.mjs`) gives the same checksum and 9.6% less time per simulated frame.
- A mismatch whose two checkpoints agree value for value (seen once, in 1 of 20 runs, not reproduced) now gets a structural
  report (`netRoomWireDiff`); rbsync's `RB_DIFFDIR` saves both checkpoints. [Details](NETCODE_REWRITE.md#drivers-still-sending-packets-cheaper-fuel-re-runs-a-clearer-mismatch-report-november-24-2026).
- Those three passed the full suite (231 of 231, Firefox and WebKit checks included) and are deployed: `main` `a748e76`,
  Vercel build `8de4175e19e7`, Cloudflare `e3d06f5c6e55`. Both sites run the same code (`SIMCODE` `91c3e7a2bda8`).
**Vercel from a cloud session:** the environment has an `api.vercel.com` network secret (team-scoped token); deploy
`dist/vercel-cf` with `npx vercel deploy --prod --yes --token placeholder0000000000000000` (the proxy swaps in the real
token). Link first by writing `dist/vercel-cf/.vercel/project.json` (`{"projectId":…,"orgId":…}`, both from the Vercel
plugin's project list for `drive-trainer-5829`): `vercel link --yes` can create a new, empty project instead.

> **November 22 state (Claude):** `main` is `6d93a54` (Cloudflare live, code `98a6fa67579c`). Since November 19: the rollback out-of-sync fix (a joiner's sent controls survive checkpoint recovery), 258 instead of 418 draw calls, 40% faster shot tables, Delete account, What's new → Licenses, and three stale tests fixed; the full suite is 212/218 with all six flags resolved ([results](CLAUDE_TEST_RESULTS_2026-11-22.md)). **Pending:** the Vercel copy still serves `eead01bb8e61` (this container had no Vercel login): `python3 build.py`, then `npx vercel deploy --prod` from `dist/vercel-cf`. Owner decisions before any monetization, starting with the public repository's teammate photos: [MONETIZATION_READINESS.md](MONETIZATION_READINESS.md). The cloud environment now has a setup script (npm ci in the root, `cf/` and `server/`, Playwright linked to `/opt/node-tools`); check it in a new session with `ls node_modules/playwright` and `node tests/licenses.mjs dist` after a build.

> **November 18 rollback regression fix.** A stalled joiner samples through its simulated frame plus the negotiated input delay. Claude isolated the live-clock sampling regression under delayed input and neutral corrections. [Fix and verification](NETCODE_REWRITE.md#stalled-joiner-input-history-november-18-2026).

> **November 18 terrain, steering and fuel.** Singleplayer and online physics skip the 37 terrain height samples when the full robot footprint is on flat carpet. Swerve commands reuse four module targets, and snapshot fuel prediction stops repeating contact passes once a pass finds no overlaps. Claude owns device and live-room performance measurements. [Scope and verification](NETCODE_REWRITE.md#terrain-steering-and-snapshot-fuel-november-18-2026).

> **November 18 multiplayer input follow-up.** Snapshot clients send keyboard and mouse brake and mechanism changes directly from the input event. The host skips acknowledged inputs when packing a contiguous history. The rollback fix above supersedes the original catch-up sampling. Claude owns performance measurements on this pass. [Implementation and correctness checks](NETCODE_REWRITE.md#keyboard-mouse-and-rollback-input-delivery-november-18-2026).

> **November 18 control timing:** Snapshot WebSocket rooms cap the extra input queue at 8 ms and send before local prediction. Rollback sends changed controls before replay and forwards accepted transitions promptly. Drive, turn, and brake acknowledgments arrived 47–50 ms earlier in the dedicated burst comparison. [Measurements and recovery checks](NETCODE_REWRITE.md#control-send-and-receive-timing-november-18-2026). GitHub fuel-pile branch only.

> **November 18 dedicated-room controls:** The snapshot client shows first-press intake motion locally and updates its own shooter pose from the newest host snapshot. [WebSocket latency measurements and tests](NETCODE_REWRITE.md#dedicated-room-button-response-november-18-2026). GitHub fuel-pile branch only.

> **November 18 loose fuel optimization:** The six-driver rollback benchmark took another 13.6% less time per simulated frame with identical state hashes. [Loose fuel contact work and tests](NETCODE_REWRITE.md#loose-fuel-contact-work-november-18-2026). GitHub fuel-pile branch only.

> **November 18 field collision optimization:** Conservative field tiles skip clear bumper and intake queries. The final six-driver comparison against `ab08164` took 7.7% less time per simulated frame and 11.5% less in the 95th-percentile replay batch, with matching physics checksums. [Implementation and verification](NETCODE_REWRITE.md#field-collision-broadphase-follow-up-november-18-2026). GitHub fuel-pile branch only.

> **November 18 shared physics optimization:** The six-driver rollback benchmark took 10–12% less time per simulated frame and produced the same state checksum in two alternating comparisons. [FRS context, measurements, and verification](NETCODE_REWRITE.md#shared-physics-cpu-work-november-18-2026). GitHub fuel-pile branch only. Live laptop performance remains unverified.

> **November 18 snapshot fuel drawing:** The dense-pile shimmer reported from a dedicated room also reproduced on stable snapshot delivery. Crowded fuel now follows the server samples with local bumper projection, while sparse prediction continues. [Cause, measurements and regression](NETCODE_REWRITE.md#snapshot-drawing-of-packed-fuel-november-18-2026).

> **November 18 rollback startup:** A driver's saved PathPlanner auto could cause the collision/configuration warning at match start even with matching geometry. The room now ignores that local selection during startup and retains manual AUTO. [Reproduction, fix and dedicated-room checks](ROLLBACK_STARTUP_REVIEW_2026-11-18.md).

> **November 18 feeder and fuel reset:** The 9995 full-hopper jam recorded in the earlier gameplay sweep now clears. Field resets also clear fuel in transit through every robot. [Reproducers, verification, and rollback compatibility](NETCODE_REWRITE.md#9995-feeder-and-field-fuel-reset-november-18-2026). GitHub branch `codex/multiplayer-fuel-piles`.

> **November 18 mouse controls:** Mouse rebinding now consumes only the release and click events from the button press used to bind. The old 600 ms window could swallow the next Settings click or leave shooting held. [The regression](../tests/mousebinds.mjs) reproduced both on the `ef4ca67` baseline and passed three consecutive Chromium runs with the fix. The earlier intermittent missed right-button press did not recur in these runs. Settings, pause and match countdown also passed in Chromium with 3D rendering disabled. GitHub branch `codex/multiplayer-fuel-piles`.

> **November 18 intake and rollback follow-up:** The fuel-pile branch stabilizes deployed intake and hopper wall contacts, makes exposed mechanisms yield to other robots, and reduces fuel simulation CPU work. See the [contact tests and benchmark](NETCODE_REWRITE.md#intake-contacts-and-fuel-step-cost-november-18-2026).

> **November 18 dense pile follow-up:** `fdde89c` fixes open-field fuel pushed back into the bumper during ball contacts. See the [reproducer, measurements and physics change](NETCODE_REWRITE.md#dense-pile-drive-through-november-18-2026). Claude’s latest server-room and checkpoint improvements are included. The fix is for the GitHub fuel-pile branch.

> **Current shared verification:** [Codex / Claude test split](GAMEPLAY_TEST_SPLIT_2026-11-17.md). Claude's earlier multiplayer results are recorded below; Codex fixed the 9995 intake-bounce blocker in `7ec6026` and completed the cap7 sweep (80/82). Cap8 (`61180c9`) removes an imported-handoff position jump; 26 numerical/CAD cases,21 affected browser checks and two deterministic integration checks pass. A controlled 9995 feeder jam fails identically on this branch and old main (271/324 fired); see the exact seed/reproducer in Codex results. No all-game sign-off. GitHub branch `codex/multiplayer-fuel-piles` only; do not merge this branch into main or deploy.

> **Claude test results (2026-11-17):** [CLAUDE_TEST_RESULTS_2026-11-17.md](CLAUDE_TEST_RESULTS_2026-11-17.md): earlier cap6 fuel-pile branch, settings cleanup and chase camera. His documented 9995 blocker predates `7ec6026`; do not reinterpret his older results as validation of the later fix.

> **Original fuel-pile implementation:** [Claude fuel-pile handoff](CLAUDE_FUEL_PILES_HANDOFF_2026-11-17.md), based on main `4d4d7e5`. Current testing status is in the split document above.

> **Merged into main (Claude, 2026-11-17):** [rollback resume fix and hot-path measurements](ROLLBACK_HOTPATH_2026-11-17.md) from `codex/rollback-hotpath`, together with rollback becoming the default (NETCODE_REWRITE.md).

> **Latest implementation-only pass:** [Claude rollback implementation handoff](CLAUDE_ROLLBACK_IMPLEMENTATION_2026-11-17.md) on `codex/rollback-state-performance`. Snapshot reuse, imported-robot state and recovery/lifecycle fixes are implemented. Build/syntax checks pass; gameplay/performance testing is assigned to Claude and remains pending. GitHub only; do not deploy or merge main.

> **Earlier validated follow-up:** [rollback resume fix and hot-path measurements](ROLLBACK_HOTPATH_2026-11-17.md) on `codex/rollback-hotpath`, based on main `0628ce0`. These receipts precede the implementation-only pass and do not validate its changes. Do not deploy this branch.

> **2026-11-17 (Claude):** Codex's rollback branch is finished to opt-in quality, merged to main and deployed (owner asked for merge + deploy). Status and measurements: end of [NETCODE_REWRITE.md](NETCODE_REWRITE.md).

> **Latest resumed checkpoint:** main `a6dca99` integrated on the GitHub branch; neutral timeout implemented, but the new real-room **resume test fails**. Read the top of [Claude handoff](CLAUDE_NETCODE_HANDOFF_2026-11-17.md) before continuing. Owner asked Claude to finish; do not deploy.

> **2026-11-17 owner-requested checkpoint:** read [Claude netcode + shadows handoff](CLAUDE_NETCODE_HANDOFF_2026-11-17.md) first. Work is on `codex/frs-netcode-integration` in `/workspace/frc-frs-netcode`. **GitHub only: do not merge main or deploy.** The experimental mode remains off by default; the new handoff distinguishes passing tests from remaining checks.

> **Latest November6 field marking:** added the same5cm white centerline to REBUILT and practice at fieldX=L/2.
> Rendering only: one tape mesh, no collision/rules/control changes; practice keeps exactly one centerline.
> Release verification and a browser image are saved under `work/centerline-2026-11-06/` after checks/deployment.

> **Latest November6 multiplayer bumper/fuel fix:** read [MULTIPLAYER_BUMPER_FUEL_REVIEW.md](MULTIPLAYER_BUMPER_FUEL_REVIEW.md).
> Source branch codex/multiplayer-bumper-fuel, base9b142f1. Fixes immediate local bumpers versus delayed loose fuel,
> preserving host physics and the approved UI.17 targeted checks pass, including the final respawn assertion; release verification is
> recorded in `work/bumper-fuel-2026-11-06/production-release-state.json` and `RELEASE.md`. Earlier UI release notes below
> describe the base. Do not treat any pending release receipt as proof of successful deployment.

> **Latest November6 approved UI integration:** owner approved moving the final UI into main and deploying main sites.
> Read [UI-MAIN-INTEGRATION.md](../UI-MAIN-INTEGRATION.md) first. It preserves main5af1214 gameplay/network/input/countdown
> fixes and integrates approvedUI548cdce. Earlier UI preview-only holds are superseded. The integration worktree's
> `work/ui-main-integration/production-release-state.json` and `RELEASE.md` record exact release/verification status.
> If the work folder was not transferred, check GitHub main/Cloudflare provider checks and Vercel's canonical version.

> **Latest Nov5 fuel/intake release:** implementation and26 distinct checks are complete; release target **v1.346**.
> Read [FUEL_SURFACE_REVIEW.md](FUEL_SURFACE_REVIEW.md) and its results ledger. Deployment/retraction/pushout/hopper/
> agitation use swept physical contacts;9128 retains and fires88 fuel,2910 range scoring passes. No costs/features cuts.
> Check work/fuel-surfaces-2026-11-05/production-release-state.json or live provider/version state for release verification.
> Preserve main991484f's network-stats fix and the earlier online collision/server release below.

> **Latest Nov 5 online collision/server connection review:** scoped code and all 19 targeted acceptance checks are
> complete. Read [COLLISION_REVIEW.md](COLLISION_REVIEW.md) and its results ledger before further physics changes.
> Source: `codex/collision-stability`, based on production `a0af77f`; release target v1.339, direct main Vercel + Cloudflare.
> The release process records provider status, commit and build in `work/collision-review-2026-11-05/production-release-state.json`.
> If the work folder was not transferred, verify main's Cloudflare checks and Vercel's live version before deploying again.
> The friend's actual device is still unverified; ask them to reload and retry the current room list after release.

> **Latest gameplay regression (Nov5):** full146-invocation baseline and supplemental/targeted checks completed.
> Read [GAMEPLAY_REGRESSION.md](GAMEPLAY_REGRESSION.md) and its results ledger for exact outcomes, repaired fixtures,
> three verified game fixes and the unresolved early-run hopper observation. Final controlled30 full loads pass;
> native online routes remain environment-blocked. Source checkpoint: codex/gameplay-regression, based onmain5e40dcd.
> Authorized release is direct production (no preview), fast-forward main after final build checks. Check canonical
> version/provider statuses and work/gameplay-full-2026-11-05/production-release-state.json for the release receipt.
> Experimental roller-flow code under work/ was not validated or applied; do not treat it as a finished fix.

> **Nov 5 drivebase follow-up:** see [DRIVEBASE_REVIEW.md](DRIVEBASE_REVIEW.md), current branch
> `codex/drivebase-review`. It includes the completed intake/hopper work. Tire-load conservation and steering
> braking/current accounting fixes pass numerical and serial application checks, including final 2910 CAD scoring.
> Both reviews are ready for the combined production release; see the review docs and work/ release receipt.

> **Nov 5 intake/hopper follow-up:** see [INTAKE_HOPPER_REVIEW.md](INTAKE_HOPPER_REVIEW.md), on
> `codex/intake-hopper-review`, based on main `4c37450`. Missing intake frame forces and a stalled-ball teleport
> are fixed, with new numerical regressions. Serial checks including fill/shoot/refill and real 2910 CAD pass.
> The owner next requested a drivebase physics review; complete that before the final combined production release.

> **Nov 5 physics review:** the multiplayer update is deployed to production (`e43f5a8`, build `b94178f37e77`),
> Vercel deployment `dpl_8DUyFNmjqRtydpKLipBwa9hsFVUg`; Cloudflare Worker and Pages checks both succeeded.
> The subsequent physics review and release checkpoint is on `codex/physics-review`; see [PHYSICS_REVIEW.md](PHYSICS_REVIEW.md).
> This is the current checkpoint; the older Nov 3 deployment/review instructions below are historical.

> **Current deployment policy (owner, Nov 5):** test, commit and deploy directly to production on Vercel and
> Cloudflare. No more preview deployments or preview approval. This supersedes historical review gates below.

> **Nov 5 multiplayer follow-up:** current work starts from main `7908182`, on
> `codex/multiplayer-interactions`. See [MULTIPLAYER_INTERACTIONS_CHECKPOINT.md](MULTIPLAYER_INTERACTIONS_CHECKPOINT.md)
> for current implementation, validation and preview status. The older deployment statements below describe Nov 3.

# Handoff: open work on the drive trainer (updated 2026-11-03)

For whoever picks this up next (person or AI). Read `CLAUDE.md` and `docs/DEVELOPMENT_STANDARDS.md` first. All of the
sim is `src/sim_src.html`; `python3 build.py` writes `dist/`. Browser tests in `tests/` run one at a time
(`node tests/<name>.mjs dist`); the full run is `bash tests/run_all.sh` (about 2 hours with SwiftShader).

## Branches and sites

| What | Where |
|---|---|
| Work branch (everything below, merged with `main` at `357e719`) | `codex/intake-plane-preview` |
| Review branch = work branch + preview robots p1706 / p2910 (`robots/p*/`) | `codex/intake-review-preview` |
| Review site (Vercel, needs the owner's Vercel login) | https://drive-trainer-5829-intake-review.vercel.app |
| Main sites, **not yet updated** with this work | Cloudflare (push to `main`), https://drive-trainer-5829.vercel.app |

### Deploying to the main sites (not done yet)

1. (Hopper churn is done.)
2. `bash tests/run_all.sh` on the work branch. The last partial run (18 tests) had no failures. Known failures that
   predate this work: `hood.mjs` (9995 raised hood stops 7 cm into the trench bar, limit 3.5), `trench9995.mjs`,
   `onlineauto.mjs` (5829 hopper pushes it off the hub at match start), `netstable.mjs` (unreliable here),
   `robot2910.mjs` ("hopper must hold 55, got 46": the CAD hopper really fits ~45, see below).
3. Merge `codex/intake-plane-preview` into `main` **without** `robots/p1706` and `robots/p2910` (preview only) and push:
   Cloudflare deploys itself.
4. `python3 build.py`, then from `dist/vercel-cf`: `npx vercel deploy --prod` (project `drive-trainer-5829`), and check
   https://drive-trainer-5829.vercel.app/version.json equals `dist/vercel-cf/version.json`.

## Done on the work branch (tested)

- Trench/bump: robot high-centred on the bump crest next to the trench now gets off (`terrainSolve`, `bellyT`).
- Lighting: washed-out look reverted; only round field parts get smooth normals (`fieldNormals`).
- Intake: fuel is taken across the full roller width (`intakeCapture`; `tests/intakecapture.mjs`, 42/42 per robot);
  fuel stuck against a full hopper stays in the intake when the driver lets go (no drop); at most two rows back up.
- Agitation (slapdown coming in) resists a full pile and stops where the fuel would not fit (`stepMech`, `armLoadS`).
- Imported hoppers collide with their own CAD (frame, inclined feeder floor, panels, sliding hopper part) and the floor
  follows the CAD floor (`hopperCADContact`, `cadFloorAt`).
- Shooter exit, width and lanes found from CAD for any imported robot (`RobotCAD.shooterGap` in `src/robot_cad.js`,
  used by the editor). 2910: (-0.164, 0.499) vs owner-tuned (-0.160, 0.505); 0.596 m wide = 4 lanes.
- Chassis aim while shooting on the move follows a smoothed lead point (`autoAlignReq`): no more wagging.
- Online name tags over other drivers (`nameUiFrame`; Settings > Display > Name tags online).
- Already earlier: referee flags/pin count, game-manual fixes (`docs/GAME_MANUAL_REVIEW.md`), 5-wide outpost dump,
  full-width outtake, loader fixes, multiplayer smoothing.

## Also done (2026-11-03, later)

- **Ball paths from CAD (any chassis-aimed import):** `ballPaths()` searches each lane's free channel (1 cm x-z grid,
  fuel may squeeze 4 cm) from the shooter exit back into the hopper; `stationPaths()` parks fuel in slots one fuel
  apart along it when not shooting, and those fire first at the lane rate. 2910: 3 slots per lane, 12 stationed, 55/55
  fired at ~30/s. Inside the path the CAD still collides, with 2 cm squeeze (`hopperCADContact`), so fuel no longer
  passes through rollers and ramps.
- **Hub range sliders measured from the hub's side** (`hubGap()` in `src/robot_editor.js`: hub half-width 0.597 m +
  robot half-length); saved profiles still store centre distances.
- **Preload skips the stowed slapdown** (`slapClear` in `preloadFuel`).

## Done 2026-11-03 (later still)

- Preload fills the shooter's ball path first (2910: 8/8 stationed), then clear hopper spots; all robots 8/8 fired.
- AUTO choices: only "I drive" and PathPlanner. Settings: expert drivetrain tuning, vectors, net stats, defender speed
  removed (pinned to defaults on load). Import editor: MOI, CG, belt, flywheel spin-up/idle, hood speed, agitation
  fine-tuning removed.
- Online: host's pause menu (Esc / View) has End match: ends it for everyone and returns the room to the room screen; R,
  the HUD match button and the room's restart are off mid-match.
- Chase view 180-degree flip also flips field-oriented driving; V on the keyboard.
- 1706 shooter exit (turret-only search, signed offset); preview profile set to the owner's -0.020 / 0.475.
- Hopper fuel collides with every solid CAD part (9128 report: fuel through solid sides). Needs the 9128 CAD to confirm.
- Driver stations: sponsor panel (official FIRST / FRC logos from FIRST's logo library) over the grey band above the
  shelf rail; tread-plate texture with normal and roughness maps. Elastic field widget: the owner's field image.
- Auto builder on the Autos screen (New auto / Edit / Download for PathPlanner): legs drawn on the map, intake while
  driving, shoot or wait after; generic named commands Intake and Shoot (autos in folder "Drive Trainer"); zip laid out
  as deploy/pathplanner. Tested on 5829 and 2910: drives out intaking (33 held) and shoots 33 in AUTO.

## Done 2026-11-03 (latest)

- Shooter exit search prefers roller gaps high up on the shooting side (9128 took a low front pair; 2910 unchanged).
- Stationed fuel starts one fuel back from the exit (it sat on top of 9128's shooter).
- A fuel pushed into a thin side plate goes back into the hopper (thin plates let it through to the outside).
- Imported robots: the CAD holds hopper fuel at the sides (no box walls), so fuel leaves through real gaps and an open
  top spills; past the frame it is loose on the field (`hopSpill`). Editor "Hopper top": Open / Net / Closed (CAD
  default: solid cover closed, clear cover net, else open). Measured: closed 2910 and net 1706 spill nothing while
  spinning at 13.8 rad/s; an open-top 1706 overfilled sheds its heap (69/70 kept).
- Hopper flopper (clear Lexan cover, 9128): detected from clear roof parts, acts like a net; height for the trench is
  the solid parts; 85 % full or more, the pile under it is the height and the trench bar stops the robot. Measured on
  1706 with the flopper on: 30 fuel passes under the trench (all kept), 70 stops at x 4.13 m.
- Ready sign faces the field; Elastic field widget transparent.

## Done 2026-11-03 (9128 import)

- Automatic for any import (see docs/ROBOT_IMPORT.md "Robot types the import has to handle"): up axis from the
  wheels, face-split CAD joined per part, drum circle fallback, flywheel + fixed plate shooter exit (`plateGap`),
- Flopper motion (9128): the importer splits the parts above 0.565 m over the hopper into a 'flopper' node; the sim
  sways it on a spring against the robot's acceleration (about 3x more front/back than side to side) and squeezes it
  down to a trench bar, never below the fuel (flopperStep / flopperPose). Robots imported before this have no node:
  re-import them to see it move. Hopper fuel: rolling resistance 2.2/s, packed-fuel friction up to 0.4 m/s.
- Intake collision: the deployed intake's outline comes from its real CAD surface (intakeSurface), not its rotated box.
- 9128 / flopper hoppers: the flopper covers the hopper from the roof opening's front edge forward (flopZone); the opening
  stays open. A flopper robot is always RP.height tall (0.565): full, it drives under the trench and the bar shoves the
  fuel it cannot press down off the robot (netSqueezeOut). Hopper fuel: wall grip mu 0.5 (wallGrip); below the hopper's
  measured top its inner sides hold fuel for every robot (no bulging through CAD cut-outs).
- Import: robot type comes from the moved export (autoKind: a part turning about the vertical axis = turret, else
  chassis-aimed) until the user picks one. Capacity slider 8-120.
- What's new page: src/changelog.json (newest first), embedded by build.py as window.CHANGELOG; a dot on the menu item
  until the newest entry is opened. Brownout is a setting (S.brownout, default off). Intake width: intakeHalfW() for
  both the mouth and capture. Flopper squash samples the bar every 4 cm; flopper parts on a sliding mechanism get
  their own flopper_N node (re-import).
- Field perimeter: robots meet one flat wall face (flatPerimeter: x 0.03 / 16.51, y 0.015 / 8.055 m); the alliance-wall
  posts made 2 cm bumps when sliding along it. Fuel keeps the detailed wall (buildSDF(H,true)).
  flopper by position, reduction that never refuses a robot (and never reduces the bumper lettering), native bumpers.
- 9128 from the two files in `assets/` (owner's smaller export): Z-up, front from the intake, exit -0.203/0.532
  (owner -0.205/0.515), width 0.610, flopper (trench height 0.565), 301 k triangles, its own navy bumpers and lettering.
- After changing `src/robot_processing.mjs` or `src/robot_processor_worker.mjs`: `node pipeline/build_optimizer.mjs`
  regenerates `assets/robot_processor.js` (the importer runs that bundle, not the source).

## Done 2026-12-23 (later): 5829's steering without a motion profile, from its log

A simulated module overshot 4.3 to 5.0 degrees on the 16 module turns of `rio_2026-10-22_22-48-01_rotation.wpilog`; the real ones 0 to 2.6.

- **Cause: the motion profile.** The real robot has none. Phoenix 6 (sources of 25.4.0, 26.1.1 and 26.3.0; the robot's Talons ran 26.3) steers every
  swerve request with `SteerRequestType.Position` and the SysId rotation with `PositionVoltage`. The log agrees: modules reach 4.66 rot/s (Motion Magic would
  hold 3.83), and Motion Magic Expo misses the logged turns by 5.7 % or more. The old 110/40 rot/s², 4.1 rot/s trapezoid described what a position
  loop does at its current limit; a second loop chased it with a late encoder and fed-forward speed, and arrived too fast.
- **Two measured values were wrong too.** Gains: kP 80, kD 0.25 in the sim, 100 and 0.5 in TunerConstants; the voltage at standstill for 1, 2, 3 encoder
  counts of error (0.12, 0.14, 0.17 V) fits only 100. Encoder delay: 1 ms in the sim, 6.5 ms fitted (`steerturns.test.mjs --scan`: 1.4 % at 6.5 to 7 ms).
- **Not the cause**: kV and friction (the steer SysId log gives kV 2.45, kS 0.07 to 0.09 V; the sim's are right). With the profile kept, right gains
  and delay overshoot 6.4 to 6.8 degrees; softer profile braking or no kV cures the overshoot but misses the logged angles by 6 and 10 %.
- **Now**: overshoot 1.1 to 1.5 degrees (1.0 to 1.9 whenever the turn is asked for between two encoder frames), angle within 1.42 % rms (3.43 % before);
  the 16 turns the driver's own request made, not used in the fit, 1.82 % (3.81 %). Drive requests add kV x the target's speed (CTRE's `UpdatePeriod`,
  `md.tgtV`); its exact formula is in CTRE's closed library, here it is the change since the last request. `steerFeedback` is the one encoder read.
- **Only the MK5n with a Kraken X44 changed** (the built-in robots and the builder's default). Other CTRE modules keep the old profile (`sProf`), number for
  number: nobody has logged them, and 5829's gains on their estimated motors overshoot up to 47 degrees. A log of such a module would settle it.
- **Open**: at its limit the real motor speeds up at 85 to 115 rot/s² and its few logged stator currents are 32 to 41 A, not the 60 A of the config; the sim uses 60 A.
  Two limits instead of one took the turns only from 1.55 to 1.35 % in a stand-alone fit, so it was left out.
- **`tests/bumpcross.mjs` changed**: 9995's one full-speed crossing at y 3 fell from 0.14 to 0.07 s in the air (limit 0.08). One crossing says little: moving
  the start by 5 mm gives 0.06 to 0.2 s in the old build too (mean 0.139 s, now 0.134; 3 and 8 of 82 at 0.08 or less). It now takes the median of nine
  starts, over 0.10 s; both builds pass (lowest median 0.14 and 0.13). Height, landing, crossing and penetration are still checked on every run.

## Done 2026-12-23: links that drop during a match; the trench sides

Found while finishing the review below. Each has a test that fails on the build before it (tests in brackets).

- **A link that drops during a match**: the robot waits 30 s for its driver (`c.away`, `netHostClosed`), who gets it back with a hello from the same browser (`netSeatOf`, `netTakeBack`).
  A link is ended on purpose only through `netHostEnd`. The joiner's page notices a silent link itself (`netLinkWatch`) and goes back in after a reload (`netSeatKeep`). "WebSockets are blocked here" is remembered only
  once PeerJS has let the page into a server room: a moment without internet used to send a browser over PeerJS for 7 days [netreturn, netrejoin, serverlink].
  `tests/support/fakepeer.mjs` is a PeerJS stand-in for tests that need rooms without the internet; `__net.offline` is a dead network, `__net.cut()` a closed link.
  A model is never sent over a returning driver's own old link: dead but still called open, it answered nothing for 90 s [netreturn, with an imported robot].
- **Low robots at the trench sides**: `collideBotSDF` (the 2026-12-19 rule: no robot goes deeper into a wall than one step can take it) undid the whole step, so a robot
  turning against a panel under its frame was held fast. It now undoes only the part that goes deeper (the turn, or the way along one side of the field), and goes back to `b.sdfSafe`
  only when nothing else is left. The panel got under the frame because the trench's sides are a 2 cm wall with a hollow behind it for a robot of 17 cm (MK5n, flat imports), thinner than
  the bumper gives: `fillHollows` makes closed spaces up to 1 m2 solid in every field map, the fuel's too [trenchside].
- **Flying fuel against structures** (`airStructures`): a ball against the columns of the height map (the deepest contact, up to four in turn), instead of one point ahead of it. Of the
  fuel that fell straight down onto a trench's side one in four disappeared inside, and fuel sank up to 53 cm into edges; now 0 cm in the fuzz, at the same cost (200 in the air:
  57-60 ms for half a second before, 48-61 after) [physicsfuzz "edges", trenchside]. Hubs keep their own code.
- **The hubs' backstop nets** stop fuel where the CAD has them and `hubNets` draws them (`HUB_NET`, `hubNetStop`): back panel and both sides, from either side. The old net was an
  invisible one 9-26 cm too near the hub, open at the sides and from behind [hubnet].
- **The hub has its CAD shape** in the ball physics (`hubStop`, `hubHex`, `FL.openHalf`, `FL.shoulder`): walls, a shoulder that falls outwards at 60 degrees, and a six-sided funnel. The
  opening was a square of 1.12 m; its corners lie outside the funnel's 1.06 m hexagon, and fuel that came down there counted (5 of 75 wild shots; none of 1,300 aimed ones). The square's
  edge also stood nearer to the side nets than the real rim, and with the nets in their right place fuel could lie between the two for good (8 of 860 human player throws). Nothing lies on
  the hub now: fuel rolls off the shoulder, off the frame of the net (the only thing the height map still handles there) and round the feet of its posts [seethrough, hubnet: 6,728 fuel let
  go over the hubs]. The human player's scatter (`rbHpThrow`) is set by measurement to 8 in 10 and depends on all of this: measure again after any change here.
- **The field model waits for the page's scripts** (`SCRIPTS_RUN`): it used to be prepared as soon as it had arrived, on a slow line before the script that knows its packed
  coordinates had run. 26 of the 27 field parts then stayed rough for the whole visit [lateend].
- **Two checks against the drawn field**: the collisions work on height maps and the hubs' own code, not on the model, so they can disagree with what a driver sees. `tests/seethrough.mjs`
  throws 2,400 fuel round the field and tests every step against the model's triangles (244 of 2,200 went through something on the day it was written, now none);
  `tests/robotsolid.mjs` drives a robot into everything and looks for field parts inside it. Run both after any change to the maps, the field model or contacts.
- **The height maps had slanted parts as tall as their top end** all along: both rasterisers gave the side faces of a part the height of the edge's upper end. In 2026 the trenches'
  sloping sides were a ledge of up to 27 cm that nobody could see (1,276 cells); in 2023 the braces of the grids, 29 cm. `pipeline/raster_tri.mjs` is now the one rasteriser for both.
  2023's maps were rebuilt from the STEP; there anything lower than 1.5 cm is floor now (`ZLO` in build_game_field.mjs: the lying legs of the barrier's rails stopped robots 8 cm short of it).
  2026 robots of 0.5-0.7 m are blocked in exactly the same cells as before. The bump channel of `assets/fieldmap.png` was already right (2026-12-18) and is unchanged, byte for byte.
- **2023's cones and cubes** use that map (`cuStepPieces`: `columnContact`, the core's ball against the map's columns, shared with flying fuel) instead of six hand-written boxes: 274 of
  1,364 thrown pieces went through the grids or a wall, now none; a robot pushed a cone 25 cm through the guardrail, now the cone stops it (`cuTrapped`). A missed cone slides down the grid
  into the bottom row. A bottom-row node takes a second piece beside the first (`mate`, no points). Pieces stand square on a slope and glide into nodes and claws (`cuGlide`) [cupieces].
  The end of the 2023 barrier (1.3 cm thick) stood 8 cm inside a robot's bumpers: thin walls are `statics()` polygons with `only(robot)` now [robotsolid with cuElev].
  The practice field's trench roof uses the same `only`: closed to robots taller than `TRENCH.roof` [practicefield].
  Kept on purpose: a robot does not fall off a charge station's long side (`cuStatics` holds it at the edge); the terrain solver has never been given a cliff.

## Done 2026-12-22 (later): full review of logic and visuals

The owner asked for a complete overview with every fault fixed. Each fix has a test that fails on the build before it (tests in brackets). What a new
session should know, by area:

- **One place for each fact.** `MECH_POSE` lists every value that moves a robot part; the contact shapes (`cadFuelPose`), room set-up
  (`netRoomGeometry`) and a remote robot's drawing (`animateComps`) read it, so a new moving part's value goes there [partpose]. `placeBot` is the only
  way a robot is put somewhere [resetrest]. `rowParts`/`rowPartsN` are the extra parts in a snapshot row (from index 34) and in a replay [replayparts].
  `glbFetch` is the one download of a model file, with retries [loadretry]; only 404 and 410 are final. Files refused with a 403 (Vercel's firewall checks
  the browser of a busy shared address, seen on the live site 2026-12-23) are asked for again, then `ldFailed` loads the page again once: only a page load can pass that check. `netSnapAge` says how old a snapshot is [stressroom]. `gfxDrop`/`gfxEmpty`
  are the only way anything leaves the scene: they free its graphics memory once nothing else uses it, materials excepted on purpose [gfxmemory].
  `botNum(P)` is what a robot is called where a team number goes. `gmBlocked(screen)` is the one test for what a game does not offer; a game without
  `drills` blocks the drills and the training plan by itself [cu23rules].
- **The frame loop survives an error**: `frame()` asks for the next frame in its `finally`, so one bad frame no longer freezes the game for good. The
  error still reaches the console and the problem report, and `frameFault` tells the driver [frameerror].
- **Stored fuel, nets, trench bar**: fuel presses out the nearer way, no jumps in a full hopper [hopsteady, netbar]; 9128's cage bends under the bar; nets tie
  only to parts within 10 cm of the rim. The drawn net ends where the robot does (`netCover`, `netHole`) and has a cord along its edge (`netHem`).
- **Loose fuel** leaves a crest and lands against the slope it hits (`stepFuel`, `stepAir`) [fuelbump]. Not in contacts.c: the pair passes are untouched.
- **Steering** drags on the carpet by the weight on each wheel (from codex/swerve-ground-review) [steeringground]. The rest of that branch is superseded.
- **Snapshot rooms with a slow host** (also what a room falls back to when a computer cannot keep up): joiners took the host's slowness for time gone by and carried
  other robots up to 0.25 s ahead, through walls. `ONL.lateMin` is subtracted (which also keeps their snapshots "fresh", so their poses keep moving
  between frames). Predictions stop at the walls of `FMAP.sdfD` (a 0.5 m robot: on a joiner's page another driver's own map is this page's robot's), never
  pushing out a robot the host has there, and a correction moves a drawn robot at most `NET_FIX_V`/`NET_FIX_W` faster than it drives. Largest step on a joiner's
  screen 40-70 cm before; 9-16 cm in five runs after, two of them with snapshots up to 30 ms late [stressroom].
- **Views**: `cutBoxes()`/`GM.cut()` name the structures a chase or free camera hides whole; the overhead camera fits the field at any window [camviews, chasecam].
  Low and Potato use normals split at 40 degree edges. Hub nets are drawn as netting.
- **Drills** go over the bumps for a robot taller than the trench opening (`rbGates`, `calls`) [drillspots].
- **2023** follows section 6 of FIRST's 2023 manual [cu23rules]. The claws and arms are drawn to end at the claw's back plate (`CU_BACK`).
- **Storage**: a full browser store drops at most the three oldest replays for a new one and says so; closed databases reopen; an import on a full disk
  ends with a message instead of waiting [storagefull].
- **Autos** (Autos screen): `ppaSettings` plans with the robot's own numbers, and a named command of a robot whose code is not in the sim goes by its name
  (`ppByName`). The builder deletes an auto's paths by its own list (names overlap: "My auto" and "My auto 2") [autobuilder].
- **Ranked drills**: `newBest(key, value, dur)` checks settings and view over the whole attempt [lbview].
- **What an online room holds** (seat, side, field, fuel, match): `inRoom(why)` and `setBlocked(k)` are the two tests; every way of starting another mode
  or changing one of these goes through them (replays also run with `SPLIT.online` and are let through) [roomguard]. `endSplit()` ends the running match with its
  session, for every way out of a room or a splitscreen [roomguard].
- **Watching** (`ONL.wantWatch`, `netWatchSet`): the menu redesign had dropped the button, so nobody could. The switch lives in `multiplayer-menu.js` (`watchSwitchSync`), the
  host ignores a spectator's seat and robot messages, `netWatchToDrive` joins again as a driver, and `netFull(hello)` is the one count of a full room [watchroom].
  The menu modules are one scope of their own: what the core calls must be put on `window`.
- **Ranked matches**: `lbFresh()` at the start of a match or drill, `lbSpoil(why)` for what no real match has (called by `spawnPlayer` and `swapRobot`) [lbsettings].
- **Settings and fields**: every change goes through `setVal(f, v)`, Reset to defaults included [settings]; every field change through `switchField`, which keeps a robot per game
  (`S.robotBy`); `S.massOf` names the robot whose mass is in the settings [gameswitch]. `PRACTICE_BLOCKED` is what the practice field does not offer; `?room=` and `?replay=` links
  open 2026 from any field [practicefield].
- **Keys** have one owner. `ownKeys()` is action -> key as it counts now, `keyOwned(code)` whether a key is anybody's action: the fixed keys (H, 1 2 3, 2023's T)
  do nothing else when a driver bound them. In splitscreen `p1Keys(shared)`: on a shared keyboard player 2's keys (`P2_KEYS`) are taken out of player 1's;
  with player 2 on a controller all of the driver's own count [splitkeys]. Texts never name a key themselves: `<kbd data-key="shoot">` in the page
  (`data-code="KeyH"` for a fixed key), `holdName('shoot')` in a text written while playing. A shortcut is read with `keyShort(e)`, by its place on the keyboard like the
  driving keys; `keyName` gives what is printed there where the browser tells (`KEYCAPS`) [keyboards]. Player 2's fixed keys are the table `P2`.
  `splitPads()` says which driver has which controller, for the inputs, the card and the start message; a driver keeps theirs for the session.
- **The screen stays on** while a game is on it (`src/keep-awake.js`, Screen Wake Lock): a controller, a spectator or a room's host may press no key for long [keepawake].
- **The browser's Back** is Esc (`src/back-button.js`): one history entry of our own while there is something to go back to.
  The entry is laid down a moment after a touch; a Back cancels that moment (2026-12-23: on a busy page it came after the Back, and the second one stayed) [backbutton].
- **Touch screens** (`src/touch-pad.js`): until this week a phone could start a game but not drive it or get back to the menu. The sticks go into `pollInput`, the buttons hold the driver's keys
  in `codes`. The pause menu and the name dialog had their last buttons below the edge of a phone held sideways [touchpad, shortwindow].
- **Random testers**: `tests/uifuzz.mjs` (one page) and `tests/roomfuzz.mjs` (three pages in a room, also `--server`) press anything and check that what is shown is what the game does.
  Most faults above were found that way: run a few new seeds after any change to menus, settings or rooms.
- **Room server**: a request for "//" threw outside any handler and stopped the process; links per room are capped at 40 [serverroom].
- **Leaderboard server** (`cf/worker.js`): showing a board read every driver's row each time. Indexes in the board's order (`scores_hi`, `scores_lo`,
  `scores_all`, made on first use) and `LIMIT 50` read only what is shown [cfedge].
- **Tests that depend on this machine's speed** (stressroom, rbroom, rbsync, crashsafe) must run with nothing else on it. rbroom runs again when its only fault is
  "cannot keep up" (the live build did that one time in three).

Known limits, not faults to chase again: tower climbs are not simulated (owner, 2026-12-23: no robot in the game can climb for now); neutral fuel is always 360; 9995's frame is 0.5 cm and a few of 9128's bolts 2 cm into the
trench bar in their CAD; 5829 inside 1.8 m and 9995 inside 1.55 m of its turret would hit the hub's rim (real geometry), so they do not fire there (`rimMin`, 2026-12-24); airborne fuel stays inside the field.

## Done 2026-12-22: fuel contacts in WebAssembly; privacy draft

- Floor fuel contacts run in WebAssembly with the JavaScript as reference and fallback, bit for bit the same: read
  "Fuel contacts in WebAssembly" in `docs/OPTIMIZATION_RESEARCH.md` before touching `fuelGrid`, `fuelPair`, `fuelOnFuel` or the
  passes in `stepFuel`. Any change there goes into `pipeline/fuel_contacts/contacts.c` too, then `bash pipeline/fuel_contacts/build.sh`
  and `node tests/fuelwasm.mjs dist`.
- Full suite on this build: 291 checks, 4 failed, all four then compared with the live build 195cc8711d8e. netbumperwire: the slow
  Playwright courier again (now `tests/pagelink.mjs`; 4 of 4 pass on both). netbar, trench9995, stressroom fail at the same rate
  on both builds (5 of 17 seeds, 1 of 4, 1 of 2).
- **Fixed later the same day** (see "full review" above; an open bug when this was written) (netbar): with a full net, in about 3 of 10 fills one fuel of 5829's goes 8 cm into the
  trench bar (2.5 cm allowed). With the solver on or off the same seed gives the same result, so it can be replayed.
- `docs/legal/`: draft privacy policy and terms, not published (owner, 2026-12-23: leave it for now). Its README lists the owner's gaps and three storage fixes.

## Done 2026-12-21: release check and optimization research

- Full suite on the deployed build 8a62e1798c88: 289 checks, 1 failed (netstable). netstable then failed 6 of 6 alone, on that
  build and an older one, so the note below that it fails "only under CPU load" was wrong: its packets went through Playwright one
  call at a time and arrived seconds late in clumps. They now go page to page (BroadcastChannel) with the same loss, jitter and
  reordering: 3 of 3 pass, no freezes, largest remote step 2 cm (it was 0.6 m).
- `server/`: ws 8.18.3 -> 8.23.2 (three advisories, one high). Running servers need `npm install` and a restart.
- `build.py` `META`: tab icon, description, link preview. `tests/releasecheck.mjs`: all fuel moving, long tasks, long session.
- `docs/OPTIMIZATION_RESEARCH.md`: what published engine methods we use, which we do not and why, with measurements.
- Open: physicsfuzz failed once on 2026-12-19 and has passed since; cause unknown. Owner: privacy policy and terms before sign-in
  is switched on; permissions in `docs/MONETIZATION_READINESS.md` before charging.

## Done 2026-12-19 (later): robot launches at walls and the depot; fuel inside imported robots' parts

- Launches (owner: 9128 "jumped 5 meters" at the trench; robots fly over the depot). Three causes, each fixed at the root:
  the floor map had bump height inside walls (1,472 cells, up to 16.5 cm at the hub): `loadFieldMap` now clears floor under
  any obstacle. `terrainSolve` took the launch speed from the support height's change, so a step (the depot rim, 2.9 cm) became
  speed: `terrainSupportRate` takes each support point's own climb rate and a step gives height, not speed (STEP_SLOPE).
  `collideBotSDF` had no continuous collision: it now keeps the last pose clear of every wall (`b.sdfSafe`, SDF_DEEP) and goes
  back to it instead of pushing a robot that went deep out the far side (time of impact, as Box2D/PhysX CCD).
- Fuel in parts (owner: 6995's fuel in its truss, polycarbonate, top bar). `cadFuelPush` is the one push-out for stored and
  shooter-path fuel. It keeps a contact normal per fuel per part (`o._cn[part]`, as a contact manifold); a fuel deeper than
  0.6 of a radius whose gradient points against the kept normal, and that really travelled past that surface, crossed and goes
  back. The travel check matters: Mirage's slide is one part with several faces and flipping without it threw 9 fuel out of
  its hopper (robotmirage caught it). `cadFuelClear` keeps `hopSpot` from placing new fuel centred in a part (2910's hand-off
  spot was on its chassis plate; touching is allowed, or 9128's fill dropped from 85 to 76). The box roof (`hopCeil` clamp in
  `hopWalls`) always holds; where it would hold a fuel more than 0.6 R into a part (`cadPartDepth`, 6995's turret and truss,
  which fought it every step) the fuel goes to the nearest clear spot up to 15 cm under it. A first version let the roof give
  way instead: fuel the pile pushed up then sat on 6995's rear rail outside its net (owner's picture, deployed as 221a09e6229c,
  fixed the same day). commparts now checks stored fuel stays under the roof/net (`overRoof`).
- Tests: `tests/edgefuzz.mjs` (legal starts near every feature, wall slides, depot crossings, a shove) and
  `tests/commparts.mjs` (6995, 9128, 2910 from the live site's public /api/robots, cached in the OS temp dir; SKIP offline).
- Known: 6995 can keep one fuel 3.0 cm into its turret's underside while it spins with a full pile (0-433 of 220,000 samples
  over 3 cm, run to run; at most 2 over 5 cm). A turret that stalls on fuel it cannot push would remove it; not done. Sliding
  the CAD push along the roof instead was tried and made it worse (2,500 samples), so it was reverted. commparts results vary
  between runs (import fields load asynchronously); its bounds have margin for that.

## Done 2026-12-19: MoSim merge on every robot path; hidden-part removal measured and not shipped
- Imported robots (draft:/comm:/room:) all load through `prepRobotModel`, so the 2026-12-18 `mergeNodeMeshes` change already
  covers them and every future import, in each player's browser, with nothing re-imported. Measured on the real 9128 import
  (tests/robot9128.mjs flow): 89 meshes, 303,108 triangles -> 6 meshes (one per moving part + bumper); the merge takes
  47-74 ms once at load (SwiftShader). The stored GLB keeps one node per colour on purpose: the editor reads them back
  (`riColor`, clear-colour choice), so the merge stays at load, not in `robot_processing.mjs`.
- The MK5n swerve base (`robotUsesCad`: robots built without a CAD model) never merged: `prepCadBase` = `prepCad` +
  `mergeNodeMeshes` at both `mk5n_base` loads, and `addElectronics` builds + merges the static electronics once per frame
  size (`ELEC` cache) and clones it (each copy gets its own blinking signal-light lens material; the lens is transparent, so it
  is never merged). Player robot 162 -> 42 meshes; draw calls 225 -> 153 (350 -> 223 with shadows); main-pass triangles
  unchanged (256,462); robot pixels identical. `rebuildRobots` median 25.1 -> 7.4 ms. Test: tests/robotmerge.mjs (fails on the
  old build: chassis 24 meshes).
- Hidden-detail removal for imports (the other MoSim idea), measured on 9128 and NOT shipped: ray casting (64 directions,
  own rigid part only) finds 26% of triangles unseen but takes 8 minutes; a safe outside-air voxel flood fill (4 mm) finds
  only 6% and takes 3.7 s per robot (a load freeze). Neither pays.

## Done 2026-12-18 (latest): robot model audit

- `AUDIT=<json>` on build_robot.mjs (pipeline/robot_audit.mjs): coverage of every connected CAD piece over 3 cm after
  simplification (3 mm). 5829: 531 pieces, 0.09 % of surface missing, largest 1.9 cm2; 9995: 466 pieces, 0.05 %, largest
  4.5 cm2 (a dark part on the slide intake). Rebuilds were byte-identical to assets/r5829.glb and r9995.glb. No change needed.
- tests/robotlod.mjs: the browser's 1 cm / 2.5 cm clustered copies (Low, Potato, far robots) lose nothing (0 of 1,500
  samples per mesh beyond 1.25 cells), 5829 and 9995. In run_all.

## Done 2026-12-18 (later): bumper clearance, whole field CAD, fewer draw calls

- **Clearance** (`terrainDense`/`terrainDenseH`/`terrainClearZ` in sim_src.html): bumper bottom (outer + inner edge) and frame
  bottom sampled every 2 cm; the robot's height is the lowest at which none is below the floor for the tilt it HAS (tilt is
  rate limited at 3.5 rad/s). `terrainAir(b,z0,zc)`: airborne only while the support plane falls away faster than gravity AND
  nothing touches at the current tilt; the launch speed comes from the support plane (tz0), not the clearance (that jumps when
  the tilt catches up and threw slow robots up). syncBotMesh never draws a robot below its clearance for the drawn (eased) tilt
  (`terrainNearRaised` keeps that cheap off the bumps). bumpcross now checks penetration: physics <= 1.5 cm (floor read every
  10 ms), drawn <= 0.5 cm. Measured worst before: 12.6 cm bumper, 10.5 cm frame.
- **Field CAD holes**: build_field.mjs's batch clustering (simplifySloppy to 35 %) had cut 29-55 % out of the four DS shelves,
  plus window, ramp plate, pipe and extrusion holes. Those parts are in DETAILED_PART now; field 90k -> 101k triangles, still 26
  draws. `tests/fieldcoverage.test.mjs` checks all 868 parts over 30 cm (90 % of surface within 1 cm). Robot models
  (build_robot.mjs) also use simplifySloppy (parts > 3000 tris, 50 %): not audited yet.
- **Outpost face** stays polycarbonate (splitDSPlates skips the layout's outpost span).
- **Draw calls** (MoSim Lite devlog, Chief Delphi 515773/353: merge pieces that never move relative to each other):
  mergeNodeMeshes no longer splits by roughness/metalness (robots draw with Lambert: no visible difference, checked by pixel
  diff); rebuilt.js mergeStatic bakes colour into vertices. Default free view 192 -> 134 draws (269 -> 179 with shadows).

## Done 2026-12-18: bump shape, airborne robots, glass, stands, flaky tests

- **Bump map** (`assets/fieldmap.png`, B channel only): regenerated from `cad/field/rebuilt_2026_field_elements.glb`.
  Where "GE-26101: Bump Plastic" exists the height is the plastic only; the "Bump Socket Bulkhead" parts under it made
  a false 6.9->11.2 cm step at x~4.27 that stalled robots. Vertical faces are interpolated, not max-stamped. Profile now
  2.3 cm edge, ~15 deg ramps, 16.5 cm crest (manual 5.5: 6.513 in tall, 15 deg HDPE ramps). R/G channels unchanged.
- **Airborne** (`terrainAir` in sim_src.html): terrainSolve keeps a vertical speed `b.tvz`; when the ground support
  plane drops away faster than gravity the robot is ballistic (`b.air=1`, no wheel/belly loads, so no traction) until it
  meets the ground again. `flat()` eases pitch/roll back at the tilt rate limit. `placeBot` resets tz/tvz/air/tilt.
- **tests/bumpcross.mjs**: profile checks, 32 crossings per robot (5829, 9995) at two speeds/lanes/headings, full
  speed must fly 0.12 s+ and land within 2 m of the crest, 30% stick must not fly.
- **Glass**: field CAD polycarbonate is FrontSide + flatShading (DoubleSide smoothed normals drew grey/white wedges
  over the stands). **Stands**: riser and seat canvas textures.
- **Flaky tests**: crashsafe served over HTTP (file:// localStorage writes were lost under load); the run record is
  also kept in sessionStorage. netstable, stressroom, rbroom still fail only under CPU load (Playwright per-packet relay
  backlog; SwiftShader frame time). A batched relay in netstable fixed motion but broke the neutral-controls check, so
  it was reverted. Run them alone.

## Done 2026-12-16 (later): physics edge cases and a full-sim stress test

Owner asked for tests and anything possible to keep the base physics accurate in all cases.
- **tests/physicsedge.test.mjs** (unit, ~1 s, real code in a vm): random fuzz with a fixed seed. Ball-ball pairs (4,000,
  every pass): momentum exact, no energy gain, overlap resolved. Ball-robot impulses (4,000, spinning robots, random
  e and mu): momentum exact, robot spin change equals the impulse's moment, no energy gain, contact no longer closing.
  Ball in/on a robot (3,000 incl. dead centre, faces, corners): unit normal, depth that leaves it touching. Flight:
  landing converges with the step (2 ms within 3 cm of 0.5 ms), terminal speed sqrt(g/k) approached monotonically, no
  energy gain from drag + Magnus at 1-30 m/s, carpet bounce never faster. Carpet: 1 m/s roll ~1 m, 3.6 m/s roll ~11 m
  (the "hard knock ~11 m" comment means a rolling ball; a sliding 3.6 m/s knock rolls at ~2.46 m/s and goes 6.2 m),
  step-size independent, straight line. Robot-robot (RobotContacts.collide, ~1,100 overlapping random pairs): momentum,
  no energy gain, overlap gone, same result whichever robot is passed first.
- **tests/physicsfuzz.mjs** (browser, ~3 min): storm of 170 balls up to 22 m/s (some at HUB, TOWER, TRENCH), three
  coincident pairs and a coincident stack of four, random full-stick driving with intake/shooter toggling; 30 full-speed
  crashes (every wall, both HUBs, TRENCH; three spins); 8 s settle. Checked every 20 ms: finite, count conserved (456),
  above the carpet, on the field or in the CORRAL, wall depth <= FUEL_WALL_GIVE + 5 mm, structure depth <= 3 cm, floor
  ball <= 4 cm in the bumpers, robot on the field / out of the HUBs / under 7 m/s; after the settle nothing rolls.
  Measured worst: wall 3.0 cm, bumper 3.0 cm, structure 2.6 cm, robot 5.19 m/s.
- **Fixed 1:** fuelPair skipped two balls closer than 10 um (no direction between them), so coincident balls stayed
  merged forever. They now part along their relative motion, or along x when both are still (deterministic).
- **Fixed 2:** a robot ramming a pile against a wall: the ball-ball passes ran after each ball's own wall contact, so
  the balls behind pushed the front one 6.6-9.1 cm into the HUB face (designed: hard) and 8.9 cm into the perimeter
  (designed: 3 cm give), its centre past the face for a moment. After the passes, fuel they moved in cells near a wall
  (not FUEL_PIN_CLEAR) meets the walls again. Ramming 30-ball piles from 3 headings at 4 walls: worst 9.1 -> 3.0 cm.
- **Fixed 3 (found by the full suite, tests/lockstep.mjs):** a feed way (feedWay, cached on RP._feedWays and shared
  read-only by every fuel fed along it) came back from simLoad as a copy, so fuel fed before a rollback held a copy and
  fuel fed after it the cached way: the same physics, but NetState.checksum counts shared objects, so re-run frames
  hashed differently (first at frame 268, 33 frames). The wall pass only changed when fuel was fed. simLoad now runs
  feedWayIntern (each way carries its cache key `k`), and the cache is no longer cleared at 64 entries (bounded anyway).
- **Found, not changed:** fuelCarpet leaves a ball creeping at ~7e-5 m/s (the 1e-4 guard); the fuel step's sleep stops
  it in play. A robot teleported inside a HUB box (not reachable in play: the start picker rejects it) is not pushed
  straight out (the HUB's map is its faces), it wandered inside for a while.

## Done 2026-12-16: ideas from tylerhandel's REBUILT sim (owner has permission)

Source: a saved copy of tylerhandel.github.io/rebuilt-sim-2026 (three r169 + Rapier, 120 Hz) plus its public js/ modules.
- **Shipped:** the arena stands (18 rows, 18 seat strips, 4 walls) are built as one mesh per material at load (their
  js/merge.js idea, done once instead of their per-frame watcher, since nothing there moves). Draw calls in a REBUILT
  match: 226 -> 190 (303 -> 267 on shadow-update frames), High and Low alike; triangles unchanged at Low. Renders from
  three cameras: 0 / 2 / 2 pixels differ (edges), max 19 of 255. JS submit time unchanged within noise (SwiftShader).
- **Physics checked, nothing to change** (theirs vs ours): air drag k = 0.0237 vs 0.023; ball-ball restitution 0.45
  vs 0.4; HUB 47 in, rim 72 in, trench clearance 22.25 in, all equal; 3 s scoring grace after a HUB deactivates (both);
  their swerve (Kraken curves, current limits, battery sag, tire friction circle, module flip at 90 deg, cosine scaling)
  is what ours already does, ours calibrated to logs. Their FUEL wear is drawing-only. Their carpet roll is 0.35 m/s^2;
  ours is the owner's 2026-11-13 choice (Crr 0.07 + drag), kept.
- **Not adopted:** spin-ratio Magnus lift (C_L = S/(1+2S)); our per-robot `lift` is fitted to each team's real range,
  so switching models means refitting every robot for a few cm. Their Rapier trench-arm fix is Rapier-specific
  (speculative contacts); our SDF contacts have no such problem.
- **Worth knowing for 2910 (preview):** 2910's stated capacity is 55 (owner, 2026-12-16; robot2910.mjs checks 55).
  tylerhandel's config says 60 (retracted 40): not the team's number, do not copy it. Their sim gets past rigid packing
  by modelling foam squeeze (AndyMark test report: about 33 lb/in over the first inch, stiffening) and an intake that
  crams the load (~180 N). Our rigid packing tops out near 46, which is why robot2910.mjs ("must hold 55") fails.
- Remaining draw-call groups if ever needed: driver-station details (48 meshes, 25 materials) and signage (38, 25).

## Done 2026-12-12: ideas from G-Sim, CadCove-FRC and cad2ascope (owner had permission from G-Sim)

Read: g-simulator.com (unbundled ES modules, three 0.160), github.com/gfleming1992/CadCove-FRC (Rust/Rapier sim, WebGPU
CAD viewer), cad2ascope.pages.dev / github.com/FRC1076/cad2ascope (Onshape export to AdvantageScope models). What we
already had: automatic resolution and graphics levels (ours also guards against see-saw and battery-saver caps), the
hidden-tab worker ticker, instanced fuel, robot LOD, fuel keyframes plus deltas (CadCove's `state_delta`), shadows
redrawn only every 2nd/4th frame, a high-performance GPU request.

Shipped: `ldWarmGraphics()` (sim_src.html, called by `loaderTick`). It does G-Sim's compile-before-the-match step
properly. `renderer.compile` missed 8 programs: `cutSweep` gave out the see-through (`'cut'`) material variants only
after loading, and nothing drew the shadow depth shader while a menu covered the view. It also builds `slapField()`
(120 ms, pure per model) ahead. Measured on the first frame of play (SwiftShader): 346–369 ms on old main and 410 ms
before this change, against 40–44 ms now; 0 programs compiled in play (was 6–8). Load time not measurably changed.
netroomsix hashes are identical to main (rollback sim bit-for-bit unchanged).

Measured and NOT worth doing (do not retry without new evidence):
- One hidden class for all fuel objects (pre-declared fields): 7 shapes today, but after warm-up one shape was not
  faster (75–84 vs 78–123 µs per full fuel step), and the state checksum includes keys (old/new pages would disagree).
- Leaving the static field out of the shadow pass: warm shadow updates cost about 0.3 ms; no difference.
- Removing repeated triangles (cad2ascope's clean step): about 1% of the scene; many repeats are reversed-winding
  copies that make faces two-sided, so they cannot simply go.
- cad2ascope's per-part triangle budget for robots: 5829 (about 320k tris on High) was built at ABS=0.0009 on purpose;
  reducing it is a visible quality change the owner must ask for.
- Fuel step: already a counting-sort grid with bitsets and sleep maps; full step about 100 µs at 464 balls, 250 per
  sim second. Frame JS is under 1% of a frame profile; the rest is GPU.
- V8: fuelGrid/stepFuel churn between Maglev and TurboFan for a few seconds after start, then settle (not a steady cost).

## Done 2026-12-11: every game a plug-in; 2023 on FIRST's field CAD

- 2026 REBUILT is a game mode like 2023: `src/games/rebuilt.js` (`registerGame({id:'rebuilt', main:true, ...})`) holds its
  layout (`RB_LAYOUT`), robots, rules, timeline, start rule, drills, hub lights, dashboards and online state. The core
  reaches it only through hooks (`GM.*`; `GM` null is the plain practice field, `GR` the game supplying robots, `FL` its
  layout, `GS` its start rule, `GD` its drills, `CADF` official CAD field, `FUEL` the fuel engine). The fuel/hopper/shooter
  engine and the 5829/9995 mechanisms stay in the core as the ball engine any ball game can turn on (`fuel:true`).
  `tests/gamemodes.test.mjs` fails if the core names a game; `tests/rebuilt.mjs` checks the hooks end to end.
- Field CAD for every game: `pipeline/step_to_glb.mjs` (STEP, via occt-import-js installed with `--no-save`), a profile
  `pipeline/fields/<id>.mjs`, `pipeline/build_game_field.mjs`, `make_fieldmap.py`; build.py serves `assets/<id>_field.*`
  by name. Helpers: `pipeline/inspect/boxes.mjs`, `colours.mjs`. Guide: docs/GAME_MODES.md; source note
  `cad/field/cu23/SOURCE.md` (the 47 MB STEP is not committed).
- 2023 uses it: 121k triangles, 395 KB, 8 tags, 8 staged pieces, collision map; the charge stations are left out of the
  map (their terrain is `cuH`) and their platform/ramps are CAD nodes `cs_<al>_plat|ramp0|ramp1` that `cuSyncCS` turns.
  Measured from the CAD: charge station centre 3.8855/2.7495, half width 1.2255, ramp foot 0.9425; single substation chute
  2.31 m, 0.62 wide, lip 0.715; field width 8.022 (`CU_W`). The CAD stages cubes outside, cones inside.
- Measured (SwiftShader, same probe, quality high): 2023 draw calls 321 -> 265, triangles drawn 118k -> 234k, load 7.6 s
  -> 15.7 s (now loads the field model and builds the maps, as 2026 does); 2026 unchanged at 228 calls / 419k triangles.

## Done 2026-12-10: 2023 Charged Up and five new 2026 robot types

- 2026 generic robots (`pipeline/archetypes/specs.mjs` + `gen.js`, built by `node pipeline/build_archetypes.mjs [--only k]`
  into `robots/<key>/`): `tall` (tall dumper), `bigshort` (short dumper, big sliding hopper), `twinturret`, `kitbot`
  (tank drive, one-lane funnel), `blocker` (Retract raises a two-stage polycarbonate wall). Checks: `intakeflow.mjs`
  (all 7 robots), `archetypes.mjs` (trench clearance, blocker), `full.mjs <key> rebuilt`.
- 2023 CHARGED UP singleplayer: a game mode (`docs/GAME_MODES.md`), all in `src/games/cu23.js`, which registers its
  hooks with `registerGame()`; build.py inlines every `src/games/*.js`. `S.field='cu23'` turns it on (the Game switch on
  the Field card reloads into it). The core has no 2023 code: `tests/gamemodes.test.mjs` checks that, and
  `tests/gamemenu.mjs` the switch. Robots
  `cuElev cuTele cuDJ cuShoot cuKit` are the MK5n base plus a drawn mechanism (`RP.cu.type`). Online, drills, autos,
  replays and robot import are blocked in 2023 with a toast. Test: `node tests/cu23.mjs dist <robot>` (in run_all.sh).
- Not done in 2023: multiplayer/online, a defender, leaderboard, autos. Pieces are separate meshes.

## Open items

1. `tests/robotedit.mjs` once failed on the draft fixture robot (1 fuel left on top of its folded intake; its hopper is
   overfilled by the test's 16 preloaded fuel). The owner said not to worry about it; it has not come back.
   A different, intermittent failure (2026-11-23 and 11-25: the saved draft gone after the test's reload) came from the
   test, not the app. Logged runs showed the page before the reload holding the draft, settings and community keys, and
   nothing removing them; the reloaded page then read storage without the draft key, or empty. With file:// pages 4 of 10
   such runs lost the draft (also with the fixture page in a browser context of its own); served over HTTP, 0 of 10. Fixed
   2026-11-25: the test serves `dist` from a web server of its own on 127.0.0.1 (any free port), reloads with
   `page.reload()`, and seeds its settings only when none are saved (it used to clear localStorage whenever a
   sessionStorage flag was missing, and one reload came up with empty sessionStorage). 12 of 12 runs passed, 45-47 s each
   as before. The real sites are HTTPS, so drivers were not affected.
2. 9128 (fuel showing through solid sides): fixed generically (hopper fuel collides with every CAD part); needs the
   9128 CAD (stowed + moved GLB) to confirm on that robot.
3. Hood glitch slamming into the trench with the hood up: deferred by the owner, then asked for on 2026-11-26. Measured
   that day (a raised hood driven into the trench lane at 60% and full speed, straight and at 20°; 5 ms samples): the
   hood is a hard stop as designed (no bounce, 1-4 mm into the bar, from 4.3 m/s to rest within one sample); 5829 shooting
   turns to aim while its hood is against the bar, which spins it ~6 rad/s for 50 ms on an angled hit and then levers it
   back up to 36 cm at up to 1 m/s while the driver pushes forward; 9995's hood (on its turret, 20 cm off the centreline)
   turns the robot 27-33° on a straight hit, and at full speed its hood does not tuck in time for the far trench (its team
   code's 0.6 m lock, no lookahead, 40°/s hood: 1.6 cm into the bar, 6.6 rad/s). The stepShooter comment had the two locks
   the wrong way round (5829's code defines a 0.8 m / 0.5 s lock but never uses it; 9995's tucks within 0.6 m): corrected,
   comment only. Which of these the owner saw decides the fix; the physics was not changed.
4. The test failures once listed at the top (hood, trench9995, onlineauto's old robot-auto case, netstable, robot2910
   capacity) all passed in the 2026-11-24 full run: 225 of 225 checks, on the calibration-worker build before it was
   merged with that day's `main`.
5. `tests/stressroom.mjs` (a host and three joiners in one snapshot room) used to fail now and then on this 4-core test
   machine when the host's page stalled; it was not a code fault. In the 2026-11-24 full run on the merged `main`
   (`9225413`) J2 showed robot 9995 jump 58.7 cm in one frame, where the host's own screen had 27.1 and 24 cm in two
   frames; nine of ten reruns passed, and on one page with exact 60 Hz frames no robot moved more than 9.6 cm a frame.
   Fixed in the test the same day. A host frame that runs more than 34 ms of game time is a stall and is left out of the
   host's own figures. A joiner frame that had no newer snapshot to move toward, while showing the host's game time from
   0.1 s before a stall to 1 s after it, is left out of the joiner's; at most 10 % of a joiner's frames may be. Checked
   with a copy of the test that injects a fault halfway through:
   - A 250 ms host stall (also two in a row): the host caught up 17 ms and then 100 ms of game time in two frames (the
     second through `netBgKick`'s background frame). Each joiner held the last snapshot for 13 frames, then showed one
     new snapshot per frame until it had drawn ahead again 0.56-0.80 s after the stall. 48-73 frames (2-3 %) left out;
     all six runs passed. The 2026-11-24 failure fits this, with both catch-up snapshots reaching J2 in one frame.
   - A joiner fault still fails, as before: one frame with a robot moved 30 cm ("jump 30.4 cm, host at most 5.2") and
     a joiner updating the others every second frame ("frozen 32.5 %, host 26.4 %").
   - Ten plain runs: all passed; two had a natural 50 ms host stall, with 3 frames left out per joiner.
   Neither version of the test noticed a joiner drawing with no buffer or with its clock moved 150 ms: on this local
   link both still looked smooth. Fixed in the test 2026-11-25. A joiner may draw at most 10 % of its frames at its newest
   snapshot with nothing newer to move toward (healthy 0-1.4 %, no buffer 88-98 %, drawing ahead 93 %), and at most 120 ms behind its newest
   snapshots (healthy 23-62 ms, a clock moved back 190-211 ms). `STRESS_JITTER=30` (also in `run_all.sh`) delays snapshots
   up to 30 ms, in order; `STRESS_FAULT=nobuffer|ahead|behind` puts a fault on J1, and each of the three fails.
6. `tests/robotedit.mjs` checked the part roles by printing `m.sel[0].comp`, which a part found by its motion between the
   two exports does not have: every role read `undefined@...` and passed. Fixed 2026-11-25: each role must hold exactly
   the parts of the fixture component that had it (slap 21 of 21, hood 2 of 2, hopper 5 of 5); one part moved to the
   wrong role fails.
7. Fixed 2026-11-25: the version label is the date of the commit the page is built from (`build.py`), so both sites
   show the same one and serve the same page (same build id). It used to count commits, which depends on the build
   machine's checkout: Cloudflare's holds one commit (v1.1), a cloud session about a hundred (v1.95), the full history 656.

8. Fixed 2026-11-26: `tests/rbsync.mjs` delays each joiner's link with a WebSocket proxy in the test's own process
   (`tests/support/delay-proxy.mjs`, `tests/delayproxy.test.mjs`) instead of Playwright's `routeWebSocket`
   (`connectToServer`), which ran the connection through the page's main thread. The route had added 4-7 ms to the
   driver-to-driver trip's median while the pages were idle and up to a stall's length when they were busy; no bound
   changed from pass to fail (NETCODE_REWRITE "rbsync's links"). Drawing the lobby in software still skews a joiner's start
   clock through a real WebSocket (late instead of early), so the test still does not draw it. Still open:
   - Before the November 29 fix above, `RB_STALL=200:4:host` failed the frozen-frames bound with either link (4.0-4.6 % of frames): a joiner runs at most
     ⌈rtt/40⌉+2 frames past the host's last stamped frame (`netRoomFrame`), so each 200 ms host stall stops both joiners
     for about 150 ms. The extra lead added November 29 addresses that cap. Missing inputs can still stop prediction.
   - `tests/rbtrace.mjs` and `tests/netmechlead.mjs` still delay their links with the route.

9. Robot detail, for the owner to decide (2026-11-26). The robot models are most of the GPU work in play: 5829 has 316k
   triangles, 9995 302k, MK5n 109k. In a match the robot is about 334k of 458k visible triangles and the shadow pass
   draws about 210k more every second frame; a 6-robot room draws about 1.8M robot triangles a frame. No graphics level
   reduces them (Potato draws the full robot). A coarser copy of each robot made by the same pipeline
   (`pipeline/build_robot.mjs`, meshoptimizer, a larger error than its 2.5 mm `ABS`), drawn at the lower graphics levels
   and/or beyond a few metres, would remove most of that. It changes how robots look up close at those levels and adds a
   small download per robot, so it waits for the owner. Physics (fuel against the robot's parts) must keep the full shapes.
   Owner, 2026-11-26: wait on this for now, but keep it in mind.
