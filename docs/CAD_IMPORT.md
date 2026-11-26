# CAD import, test and publish (design)

Status: available in the simulator. How to use it: README 6.7.

A person imports their robot's CAD in the browser, sets its values, drives it in the sim to test it, and submits it.
The owner approves it on `/admin`, and from then on everyone can pick it on the Robots screen. No robot code is needed.

## Flow

**Import robot** on the home menu (or the Robots screen's **Import robot** button) → the editor screen (`#scr-rimport`), in steps on one screen:

1. **CAD.** Pick an AdvantageScope folder (`config.json` + `model.glb` + `model_N.glb`) or one `.glb` of the whole robot
   (Onshape: export the top-level assembly as GLB with "Y axis up"). Draco and meshopt compressed files load. The step
   includes local Draco output compression; exceptionally large source exports can first be shrunk with OptimizeGLB.com:
   Draco, Weld, Prune, Deduplicate on; Flatten, Join, Instance off. `parseGLB` refuses a file using
   `EXT_mesh_gpu_instancing` (three.js r128 draws one copy of each repeated part) and marks a file whose mesh nodes all
   sit at the scene root (flattened) so the read status says why parts are picked one piece at a time.
2. **Orientation and size.** The robot is shown in a preview. The page finds the floor, the four wheel contacts, the
   bumpers (lowest band outside the frame, most-used colour) and the frame, and lists the measurements. Buttons turn
   the front by 90° and flip Z-up exports. Every measurement can be edited.
3. **Mechanisms.** Keep the first whole-robot export as the rest pose. **Add moved exports** accepts one or several
   additional poses, then **Add more poses** adds further comparisons against that same original CAD. Earlier
   mechanisms keep their identities, parts, roles, hinges, travel, direction and control settings; newly detected
   subsystems are added. A pose that only moves a hood can discover it inside a turret found in an earlier comparison.
   Repeating a pose does not duplicate mechanisms; a failed comparison does not clear earlier work. Selecting a new
   whole-robot CAD in the CAD step starts a new import. The list supports any number of each type (turret, hood, slapdown, linear intake,
   hopper slide, elevator, arm, climber, other sliding / turning part). Parts are picked by clicking them in the view
   (Bigger / Smaller walk the CAD tree, clicking an owned part takes it out, a box (Box tool, right-drag or Ctrl-drag) takes every part at least half inside it, lit up while dragging; merged meshes split into their
   pieces), or come from a separately exported part file. Each has a hinge (clicked or typed), direction, travel and a
   "try it" slider. Named sub-assemblies and AdvantageScope components are filled in automatically.
4. **Values.** Name, team number, mass, inertia, intake rate, hopper capacity and belt speed, fire rate, flywheel
   spin-up, hood and turret speed, shooting range, and net span/height for open hoppers. Capacity and fire-rate controls
   have finite limits; open-hopper net span and height are editable, and net span is bounded by the selected robot's
   hopper opening. Closed, CAD-covered hoppers default to no net. Interior bounds, floor and roof/rim are estimated
   from the CAD and editable; they no longer inherit a smaller built-in robot's storage box. Roof coverage uses actual
   triangles, and the largest roof opening sets the initial net span. Review these estimates: internal obstructions
   and sloped storage walls are not reconstructed. Capacity is a limit, not permission to overlap fuel.
   Shooter exit height is estimated from named muzzle geometry, falling back to the hood/turret mechanism height,
   and is editable for both shooter types. Agitation can be disabled or adjusted in delay, speed, stroke and pause;
   chassis-aimed intakes can retract once or repeat. Other defaults come from the built-in robot of the same type.
5. **Save and test.** The robot is processed (CAD swerve modules cut out so the sim's MK5n modules show, bumpers
   tagged so they take the alliance colour, high-confidence transparent materials are auto-detected and manually
   reviewable, meshes merged and locally simplified toward 150k triangles) and saved as a
   draft in this browser. **Test robot** swaps it in and drops into free drive with a bar: *Edit values*, *Reset*,
   *Submit*. Esc goes back to the editor. Test saves edited values or geometry first, including when reached through
   the Test tab. Value-only edits reuse the completed geometry; geometry/material changes replace the live model.
6. **Submit for approval.** Uploads the draft's profile and model. The editor shows its status (pending, approved,
   rejected with the owner's reason). If the upload is interrupted, **Retry upload** resumes the same submission,
   including after reopening the page. The upload key is saved before sending the model. If the server already has
   the model, retrying checks its status without uploading or submitting it again. A failed withdrawal keeps the key.

Drafts and community robots work in singleplayer, both splitscreen slots and online rooms. Room participants receive
the exact model privately over the existing connection; using a draft in a room does not publish it. Drafts are not
ranked; approved community robots have their own leaderboards.

Model simplification and Draco compression run locally using the existing meshoptimizer, glTF Transform and Draco
dependencies. `node pipeline/build_optimizer.mjs` rebuilds the checked-in browser assets; `python3 build.py` packages
them. Notices ship in `assets/robot_optimizer.LICENSE.txt`. No OptimizeGLB service API is used.
Imported and built-in robots share the same continuous intake channel, using their existing intake reach, frame and
hopper dimensions. Fuel stays visible as the same object moving through the extended intake opening into the hopper;
no extra wheel selection, pose export or robot-specific intake tuning is required. The mechanism comparisons above
are for discovering and animating subsystems, not for enabling the shared intake behavior.

The target is 150k triangles, with a 350k hard limit and 7 MB upload limit. Plates use a fixed 2.5 mm error budget;
if needed, remaining hardware is simplified at 4–6 mm while every vertex of the built planar faces stays locked.

## Moving parts from consecutive exports

The fastest way from a whole-robot CAD to a working robot: the team exports the robot twice from the same assembly,
then with its mechanisms moved. Different poses can expose different mechanisms; the importer accumulates them.
The rest pose and multiple moved exports can also be picked together in the CAD step. Both files have the same meshes in the same order (an export only changes
where each part sits), so `RobotCAD.diffPoses` (src/robot_cad.js) compares them point for point:

- each connected piece of the rest pose: fixed if every sampled point is within 1.5 mm of where it was; otherwise the
  rigid motion that takes it there (Horn's quaternion fit; a residual over 2 mm means the piece changed shape: left
  with the robot and reported);
- pieces go together when one group's motion puts their own points where they went (within 3 mm), so thin rods and
  screws, which have no well-defined turn of their own, still go with their mechanism; groups under 60 triangles are
  left with the robot;
- each group's motion becomes a hinge (axis, the pivot on it nearest the group, signed angle; the axis is written
  along +x, +y or +z) or a slide (direction, distance);
- a group whose motion is a turret's (vertical axis) followed by a level hinge of its own, sitting on that turret, is
  the turret's child with that hinge (a hood).

**First choice: each part's placement.** Two exports of one assembly (Onshape) have the same parts in the same order,
even at different detail levels; each part's placement (its node's transform) gives its motion exactly
(`RobotCAD.motionOf`, `RobotCAD.diffMotions`). A part whose box moved under 1.5 mm is still; a round part that only spun
on its own axis (wheel, roller, bearing) is still too; parts whose motions agree within 3 mm form one group, round parts
also join a group that carries them while they spin. Groups under 0.5 % of the robot's surface (chain links, belts, loose
gears that moved; on Mirage every real mechanism was over 2 % and every such group under 0.05 %) stay with the robot.
Tested on the Mirage public release (69 547 parts, the moved file at twice the detail): exactly the two turrets, a hood
riding on each, the intake swing (109.9 deg) and the hopper slide (0.305 m), in about 3 s (`tests/posediff.mjs`) and in
the editor (`tests/robotmirage.mjs`). When the placements show nothing moved (a file whose points were moved instead of
its parts), the editor falls back to the methods below.

**The front** is turned to the side the moving parts reach furthest out past the bumpers in the moved pose (the intake
side), unless the person set the front; turning the front again finds the moving parts again in the new frame. With both
files picked at once, a name word moved / deployed / extended / out / open / up marks the moved file and stowed / rest /
home / start / retracted the rest file (underscores and dashes count as spaces).

When the two files are not point for point alike (another tessellation, mesh order or merging: a different export
setting, or a file saved again by another program), `RobotCAD.diffShapes` matches pieces by shape instead: each piece's
surface area, centre and the spread of its surface along its three main axes (area moments, independent of how it is
triangulated), with each axis signed by which way the surface leans along it. A piece with a twin of the same shape at
the same place (3 mm) stayed still. Moved pieces: lopsided ones fix a motion first (largest first; a mirror-symmetric
one tries each way its axes can point and keeps the smallest turn), then every piece joins the group whose motion lands
it on a twin of the same shape (5 mm); each group's motion is refitted on all its pieces. Round or tiny pieces (screws,
rods, discs) cannot show their own turn: they only join groups, so a mechanism made only of round parts needs the
point-for-point export. Tolerances: area 5 %, spreads 4 % of the largest + 2 mm. `tests/posediff.mjs` runs every case a
second time with the moved file re-tessellated (welded and simplified by up to 20 %, surfaces moved up to 2 mm) and its
meshes shuffled: the same mechanisms, hinges within 0.5 mm and 0.1 deg, under 1 % of triangles unmatched.

The editor (`addPose` in src/robot_editor.js) turns each group into a mechanism: the type from how and where it moved
(`guessType`), the pivot, travel and direction (Reversed when the motion runs against the sim's own direction for that
type). `tests/posediff.mjs` (Node) checks it on the MK5n Onshape export, 5829 and 9995 with known moves (pivots within
3 mm, axes within 1 deg, travel exact); `tests/robotpose.mjs` checks the editor end to end with a moved export written
by GLTFExporter, and both files picked at once.

`tests/poseaddition.test.mjs` checks additive ownership planning. `tests/robotposemulti.mjs` exercises consecutive and
batch uploads in the editor, including independently moved nested hoods, preserved edited settings, repeated poses,
failed files and orientation changes. Comparisons never replace established part assignments merely because a
subsystem was stationary in the new pose.

## Pieces

| File | What |
|---|---|
| `src/robot_cad.js` | Shared CAD core (browser and Node): triangle lists in the robot frame → measurements, module cut-out, bumper tagging. `pipeline/import/measure.mjs` uses it too, so the import tests cover it. |
| `src/robot_editor.js` | The editor screen, drafts (IndexedDB `drivetrainer5829-robots`), test mode, submit, community robot list. Injected by build.py after the main script. |
| `src/robot_import.js` | Before the sim reads `ROBOTS`: merges build-time, cached community and draft profiles; loads draft models from IndexedDB. |
| `src/sim_src.html` | Small hooks only: draft model loading in `loadGLB`, leaderboard exclusion in `lbWhyNot`, no online with a draft, robot labels from the profile. |
| `cf/worker.js`, `cf/admin.html` | Robots API and the owner's approval tab. |

Profiles are the same shape as a `ROBOTS` entry, plus `_draft` / `_community`. Draft model keys are `draft:<key>`;
community model URLs are `/api/robots?model=<id>`.

## Game size rules (R102, R104-R107)

The editor checks an imported robot against the 2026 manual's size rules (section 8.3) from its CAD
(`RobotCAD.ruleCheck` in `src/robot_cad.js`, measured by `rulesNow` in `src/robot_editor.js`):

| Rule | What is checked | Limit |
| --- | --- | --- |
| R104 | frame perimeter as it starts; height as it starts (every mechanism stowed) | 110 in; 30 in |
| R107 | highest point at any time (each mechanism the sim moves, along its travel) | 30 in |
| R105 | farthest any mechanism reaches beyond the frame | 12 in |
| R106 | sides a mechanism goes beyond the frame (one at a time), and within that side's width | one side |
| R102 | every mechanism inside the frame as it starts | inside |

- A mechanism the sim moves (a game part, or one driven by the intake or shooting) is measured at five points of its
  travel; a turret every 15 degrees round, and a hood that rides on a turret at each of those angles too. One that does not
  move counts as it stands. Every mechanism counts as able to be out at the same time: the sim slides a hopper out with the
  intake, and a hood or turret can move while it is out.
- The frame (the ROBOT PERIMETER, without bumpers) is, in this order: the Size step's frame values when they were edited;
  each side's inner face of the bumper fabric (the colour with the most area low down outside the frame, `sortChassis`), on
  the side's straight middle part and in the bumper's outer 30 %; else the swerve-module estimate (`modX + MOD_HALF`). For
  5829 the bumpers give 0.346 m from the centre on three sides and 0.348 on the fourth (109.2 in around); its code's frame is
  27 in square (108 in), and the module estimate (0.366 m, 115.3 in) would have failed it. The Size step says which was used.
- Parts within 1.5 cm of the frame count as inside it: the manual allows minor protrusions, and the bumpers' inner face is a
  few mm wide of the frame (5829's hopper walls sit 11 mm past its 27 in frame).
- The Size step shows R104, the Values step every rule, the Test step what the draft saved. A robot over a rule still
  drives and can be submitted; the profile carries a brief (`profile.rules`: the verdict, the frame's source, the
  measurements and the rules failed), and the owner's review list shows it in a Size rules column ("not checked" for
  robots sent before this).
- Tests: `tests/robotrules.test.mjs` (each rule alone past its limit), `tests/robotedit.mjs` (5829 passes every rule, with
  the numbers above), `tests/cfrobots.test.mjs` (the review list carries the brief).

## Robots API (Cloudflare Worker, `/api/robots`)

Robot ids are `c` + 8 hex characters (no `_`: replay ids split on it). Bodies are JSON (≤ 16 KB) except the model PUT.

| Call | Who | Does |
|---|---|---|
| `POST /api/robots` `{team, name, by, kind, profile, info, size, tris}` | anyone | Checks and cleans the profile (allow-listed keys, numeric bounds), team 1-5 digits, size ≤ 7 MB. Returns `{id, upKey}`; status `uploading`. |
| `PUT /api/robots?id=&key=` (GLB bytes) | submitter | Checks the GLB (magic, version 2, lengths, no external `uri`, ≤ 350k triangles), stores it in KV `robot:<id>`; status `pending`. |
| `GET /api/robots?status=&key=` | submitter | `{status, why}` |
| `DELETE /api/robots?id=&key=` | submitter | Withdraws a pending or rejected robot. |
| `GET /api/robots` | anyone | Approved robots: `{robots: [{id, team, name, kind, info, profile, size, at}]}` |
| `GET /api/robots?model=` | anyone (approved); `&t=` review token or `&key=` for pending | The GLB. |
| `GET /api/robots?review=&t=` | owner's review link | `{id, team, name, kind, info, profile, status}` of any robot. |
| `GET /api/robots?pending=1` | owner (`X-Admin-Key`) | Every robot that is not removed, with `by`, status and a review token `t`. |
| `POST /api/robots?approve=` / `?reject=` `{why}` / `DELETE ?remove=` | owner | Approve, reject (model deleted), unpublish. |

Limits: 3 submissions a minute per player, at most 3 pending per player, at most 40 a day in total, 7 MB per model.
Owner failures answer 404 like the other owner routes. Events go to the activity log.

The owner's review link opens the site with `?robotReview=<id>&t=<token>`, which loads that robot (even pending) in
test mode.

## As built: details and limits

- Speed (2910, two 29 MB exports, 1.1 M vertices; profiled with Chrome's CPU profiler, tests/robot2910.mjs): node
  names made unique in linear time (three.js r128's `createUniqueName` is quadratic in nodes sharing a name: 2.3 s);
  mechanisms found by name before measuring, so the robot is measured once less; centring moves the cached triangles
  instead of transforming the CAD again (`setShift`); the comparison of two exports splits meshes into pieces only when
  it matches by shape, and reads a part's shape only when it moved; the per-triangle loops of `measure`,
  `sortChassis` and `shapeInfo` allocate nothing (garbage collection was the largest single cost). Tried and dropped:
  decoding both exports at once (both 29 MB robots in memory: twice the garbage collection) and simplifying each pass
  from the last one's result (errors add up: 71 k triangles instead of 125 k).
- Ownership: every triangle of the CAD belongs to the fixed robot, one mechanism, or nobody (a part file's copy in the
  full robot, found by matching piece boxes like build_robot.mjs). Clicks, boxes and part files all write into that.
- Model nodes: turret shooter: comp_0 = first turret with its `hood`, comp_1 = first linear intake; chassis-aimed:
  comp_0 = first hood, comp_1 = first slapdown, comp_2 = first hopper slide (the comp_N the sim's `animateComps`
  moves; a "Reversed" one sits in a mirrored wrapper so the sim's motion runs the other way). Other turrets are `tur_N`
  with `tur_N_hood`; everything else is `mech_N`, moved by `riAnimate` (src/robot_editor.js, called from
  `animateComps`) with the intake deploy, the shooting hood or nothing, from `RP.mechs`.
- Several turrets (`RP.turrets`): `stepShooters` in sim_src.html runs `stepShooter` once per turret, swapping in that
  turret's state (angle, hood, flywheel, feeder queue, fire latch; turret 1's stays in RS for the HUD, online play and
  replays), its position, shooter height and feed point. Fuel on the hopper floor heads for the nearest turret's feed
  (`hopFeedOf`), and the belts run while any turret is feeding. Each turret's feed point is 9995's offset turned toward
  the robot's centre line, inside the hopper. One turret: exactly the old code path. Online and replays show the
  extra turrets at rest. A drive
  base only (kind `none`) is not offered: the sim always draws those as the MK5n base.
- The profile is the built-in robot of the same type (`ROBOTS['9995']` / `['5829']`) with the measured size, the
  picked pivots (turret position and shooter height, or hood pivot and shot position, follow them), the intake zone
  moved with the bumper front, and the person's values. Its hopper ramp and turret-base block (9995 CAD features) are
  dropped. Profiles never use the sim's own cache keys (`_base`, `_hoodProf`, `_slapF`, `_slots`); drafts mark their
  origin in `_from`.
- The Worker keeps one upload per robot, needs a reason to reject, expires uploads not finished within an hour
  (status `removed`, "upload not finished"), keeps removed and rejected rows 30 days (so the daily cap counts them),
  rate-limits model uploads (10 a minute), cleans profile keys to `^[A-Za-z][A-Za-z0-9]{0,23}$` and strings to
  `[A-Za-z0-9 ._-]` (24 characters), and keeps only plain text in card fields and reasons.
- Not verified: the Worker's real Cloudflare limits (KV consistency, CPU time on large GLB JSON) and whether the Vercel
  copy's rewrite accepts a 7 MB upload.

Imported shooter tuning runs automatically when saving or editing a shooter profile. Set **Closest hub shot** and
**Farthest hub shot** as distances from robot centre to hub centre. The simulator calibrates the arc/backspin and
flywheel recovery for that scoring range, preserves mechanism travel, and checks that near shots clear the hub wall.
It reports ranges that cannot be reached with the selected exit height/travel. Actual field obstacles, motion,
shot scatter and hub activity still matter. Calibration runs in a background worker, not on the gameplay thread.

Stored fuel in imported chassis-aimed shooters respects a cached boundary at the fixed shooter's hopper-facing
surfaces. The measured frame box is not all usable hopper space. Fuel feeds from that boundary when shooting;
preloading does not insert it inside the shooter. The shared intake rollers target twice the driver's configured
maximum drivetrain speed, independent of half-speed driving controls.

The importer separates a turret's vertical rotation from its hood's combined yaw/tilt before assigning roles.
This avoids reversing the two when both moved in one comparison. Additional poses still preserve previously
assigned mechanisms and manual settings. A mechanism that did not move needs another comparison or a manual assignment.

The Values preview shows a **cyan exit marker and direction arrow**, a **green storage outline**, and a
**gold net outline at full hopper extension**. Exit position controls redraw the marker live without rebuilding
or recalibrating the robot. Detection prefers named CAD outlets, then a recognizable roller gap, then an explicitly
labelled hood-opening estimate; ambiguous geometry still needs visual review. The turret's muzzle offset is editable too.

Storage estimates exclude detected shooter assemblies instead of treating their space as cargo. Actual moving
shooter surfaces use the CAD collision data to keep stored fuel clear. Net length includes the detected hopper
slide's full travel even on turret robots with a separate hopper slide. Width follows its clear opening; height
starts from an editable estimate of the hopper depth. Use **Detect hopper**, **Detect shooter exit**, or **Detect net**
to restore the estimates. Manual hopper/net edits are retained across later comparisons; automatic dimensions follow
new mechanism travel. Previously misclassified drafts need a fresh import/comparison to repair their geometry roles.

After changing CAD worker sources, run `node pipeline/build_optimizer.mjs` before `python3 build.py`.
