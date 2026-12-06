#!/usr/bin/env bash
# Headless regression run. Build first (python3 build.py). Needs Chromium for Playwright:
#   npx playwright install chromium      (or set CHROME_PATH to an existing Chrome/Chromium)
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
D=${1:-$ROOT/dist}
D=$(cd "$D" && pwd)
fail=0
source tests/run_test.sh
unit tests/runner.test.mjs || fail=1
unit tests/robotsubmit.test.mjs || fail=1
unit tests/cfedge.test.mjs || fail=1
unit tests/kbramp.test.mjs || fail=1
unit tests/netroomrecoverheld.test.mjs || fail=1
unit tests/cadquality.mjs || fail=1
unit tests/cadimportgeometry.test.mjs || fail=1
unit tests/fuelview.test.mjs || fail=1
unit tests/fuelgrid.test.mjs || fail=1
run tests/simpleshading.mjs "$D"
run tests/bumpshake.mjs "$D"
unit tests/fuelphysics.test.mjs || fail=1
unit tests/intakechannel.test.mjs || fail=1
unit tests/intakephysics.test.mjs || fail=1
unit tests/hopperphysics.test.mjs || fail=1
unit tests/fuelsurface.test.mjs || fail=1
unit tests/fuelstorage.test.mjs || fail=1
unit tests/fuelcadcontact.test.mjs || fail=1
unit tests/cadsides.test.mjs || fail=1
unit tests/intakemotionlimit.test.mjs || fail=1
unit tests/collisionhotpath.test.mjs || fail=1
unit tests/drivephysics.test.mjs || fail=1
unit tests/drivetrains.mjs || fail=1
unit tests/stickshape.test.mjs || fail=1
unit tests/interior.test.mjs || fail=1
unit tests/shotcalibration.test.mjs || fail=1
unit tests/feederrelease.test.mjs || fail=1
unit tests/poseaddition.test.mjs || fail=1
unit tests/robotroom.test.mjs || fail=1
unit tests/robotcontacts.test.mjs || fail=1
unit tests/contactcache.test.mjs || fail=1
unit tests/snapshotphysics.test.mjs || fail=1
unit tests/netinterpolation.test.mjs || fail=1
unit tests/netsetup.test.mjs || fail=1
unit tests/serverselection.test.mjs || fail=1
unit tests/serverjoin.test.mjs || fail=1
unit tests/serverlink.test.mjs || fail=1
unit tests/cfroomlink.test.mjs || fail=1
unit tests/netcontacts.test.mjs || fail=1
unit tests/netbumperfuel.test.mjs || fail=1
unit tests/netinputbuffer.test.mjs || fail=1
unit tests/netinputhistory.test.mjs || fail=1
unit tests/netmechlead.test.mjs || fail=1
unit tests/netpredictionclock.test.mjs || fail=1
unit tests/netrollback.test.mjs || fail=1
unit tests/netroomdeadline.test.mjs || fail=1
unit tests/netstate.test.mjs || fail=1
unit tests/netclock.test.mjs || fail=1
unit tests/simmath.test.mjs || fail=1
unit tests/netroomdraw.test.mjs || fail=1
unit tests/robotcoordinates.test.mjs || fail=1
run tests/drawcalls.mjs "$D"
run tests/licenses.mjs "$D"
run tests/netroomstate.mjs "$D"
run tests/netmathdeterminism.mjs "$D"
run tests/netrollbackroom.mjs "$D"
run tests/netrollbackserver.mjs "$D"
run tests/robotshadows.mjs "$D"
unit tests/outlinecache.test.mjs || fail=1
run tests/netinteractions.mjs "$D"
run tests/netbumperfuel.mjs "$D"
run tests/netsnapshotpile.mjs "$D"
run tests/netdensefuel.mjs "$D"
run tests/netbumperwire.mjs "$D"
run tests/intakefuelblock.mjs "$D" 5829 9995 c4b17c446
run tests/trenchjam9128.mjs "$D"
run tests/intakefull9128.mjs "$D"
run tests/draftio.mjs "$D"
run tests/drivetrainbuilder.mjs "$D"
run tests/countdownstart.mjs "$D"
run tests/mousebinds.mjs "$D"
run tests/roomrules.mjs "$D"
run tests/contactflow.mjs "$D"
run tests/fuelrubberband.mjs "$D"
run tests/reef_field.mjs "$D"    # REEFSCAPE (?game=reefscape): field, start pose, collision, step cost vs REBUILT
run tests/reef_pieces.mjs "$D"   # REEFSCAPE coral/algae: layout, drops, robot contact, coral stations
run tests/reef_robotpieces.mjs "$D"   # REEFSCAPE pieces vs robots: full speed and spinning from every side, dropped onto the top, station chute, coral marks
run tests/reef_robotsolids.mjs "$D"   # REEFSCAPE pieces vs the whole robot (G13): mechanism links and 9128 stage 0 at every setpoint, dropped on, driven into, defender squeeze, released coral
run tests/reef_coral_mesh.mjs "$D"  # REEFSCAPE coral drawn as an open PVC pipe: OD/ID/length, one draw call, simple shading
run tests/reef_ui.mjs "$D"    # REEFSCAPE (?game=reefscape) UI labels; REBUILT labels unchanged
run tests/reef_assets.mjs "$D"   # hosted build: each game fetches only its own field files; collision PNGs match the grid
run tests/apriltags.mjs "$D"     # both fields: real tag36h11 codes read back from the texture, WPILib facing, size, one face, one draw call
run tests/glcontextloss.mjs "$D"   # WebGL context loss mid-frame: no throw, loop keeps running, redraws after restore
unit tests/reef_ss.test.mjs || fail=1      # REEFSCAPE M3 (node): 2910 state machine, joints, wrist no-wrap, release gate
unit tests/reef_score.test.mjs || fail=1   # REEFSCAPE M3 (node): scoring volumes, algae blocking, branch locking, tally, RPs
unit tests/reef_hooks.test.mjs || fail=1   # REEFSCAPE M3 (node): every hook guarded, REBUILT key/button/settings tables as on main
run tests/reef_ss.mjs "$D"         # REEFSCAPE M3: pickup, lost pull, drive multiplier, station feed
run tests/reef_reefspeed.mjs "$D"  # REEFSCAPE: full speed at the REEF until the bumper touches it (every face, 2910 / 9128 / MK5n states)
run tests/reef_score.mjs "$D"      # REEFSCAPE M3: L2-L4 on the REEF, algae blocking, trough, processor, net
run tests/reef_coralphys.mjs "$D"  # REEFSCAPE coral physics: L1 anywhere on the trough and the coloured top, stacked; branches by physics (no snap, no jump over 2 cm)
run tests/reef_match.mjs "$D"      # REEFSCAPE M3: match flow, LEAVE/PARK/DEEP CAGE, results, determinism; REBUILT Match button
run tests/reef_cage.mjs "$D"       # REEFSCAPE cages: all deep, swing when rammed (no driving through), algae bounce, deep climb on each own cage, 2 draw calls
run tests/reef_scoreboard.mjs "$D" # REEFSCAPE top scoreboard: 2025 broadcast layout, 1000 x 80 budget, fits 375 px; REBUILT keeps its own
run tests/reef_controls.mjs "$D"   # REEFSCAPE M3: MoSim keys, taps, rebinding, controller; REBUILT controller unchanged
run tests/reef_model.mjs "$D"      # REEFSCAPE M3: placeholder arm roles, drawn effector vs hold pose, climb lift
run tests/reef_parity.mjs "$D"     # REBUILT drive with 5829 matches the fixture recorded from main
unit tests/reef_9128.test.mjs || fail=1  # REEFSCAPE M4 (node): 9128 CAD setpoints, faces, L3-forward order, no climb
unit tests/reef_mechcollide.test.mjs || fail=1  # REEFSCAPE (node, real field JSON): mechanism pushes at most 1 cm a check, 9128 arm stops at the REEF going home and resumes
run tests/reef_9128.mjs "$D"       # REEFSCAPE M4: 9128 scores L2-L4 rear and front, no climb, drawing, bumpers
run tests/reef_9128_intake.mjs "$D"   # 9128 intake: starts folded, cradle rest pose, 1 m/s pickups, floating roller, super cycling, algae hold, navy bumpers
run tests/reef_9128_place.mjs "$D"   # 9128 Place drops onto the branch from the L2-L4 poses (RA39): drop sizes, scored, no pipe through the coral, open-field and L1 places
run tests/reef_mechcollide.mjs "$D" # REEFSCAPE mechanisms vs the field: L4 arm at the barge, deployed intake at the reef, raising under the truss
run tests/reef_algae.mjs "$D"        # algae scoring: 9128 front algae poses, side by heading, net shots (both robots, standoff window), processor both sides
run tests/reef_2910.mjs "$D"   # 2910: L1 intake mode (sideways pickup, rigid sideways hold, L1 trough from a standoff), CAD bumpers in alliance colours
run tests/reef_start.mjs "$D"      # REEFSCAPE start poses, red/blue stations 1-3
run tests/reef_custom_start.mjs "$D" # U31 REEFSCAPE custom start: map, drag/turn, saved, deterministic, red mirror
run tests/game_pick.mjs "$D"       # U27 first-open game choice page: keyboard, D-pad, touch, forced links bypass
run tests/reef_autoalign.mjs "$D"  # REEFSCAPE auto-align (LB/RB, Q/E): every face, < 1 cm / 1 deg, full-speed approach, scores L2-L4 both robots, release, rebinding
run tests/game_switch.mjs "$D"     # M4 game switcher: persist, reload, ?game= override, REBUILT default, no-data fallback
# run tests/reef_perf.mjs "$D"     # REEFSCAPE M3 cost vs REBUILT: run alone on a quiet machine, after the suite
for r in 5829 9995 mk5n; do for f in rebuilt practice; do run tests/full.mjs "$D" $r $f; done; done
run tests/intk.mjs "$D" 5829
run tests/intk.mjs "$D" 9995
run tests/shoot.mjs "$D" 5829 '[{"x":2.6,"y":4.0,"th":0,"n":24},{"x":6.5,"y":2.0,"th":0,"n":20}]'
run tests/shoot.mjs "$D" 9995 '[{"x":2.6,"y":4.0,"th":0,"n":24},{"x":3.0,"y":5.6,"th":0,"n":24,"strafe":0.15}]'
run tests/hopret.mjs "$D" 5829
run tests/hopshoot.mjs "$D"
run tests/appcol.mjs "$D" 5829
run tests/wt.mjs "$D" 5829
run tests/wt.mjs "$D" 9995
run tests/defender.mjs "$D" 5829
run tests/defender.mjs "$D" 9995
run tests/menu.mjs "$D"
run tests/loader.mjs "$D"
run tests/loader_menu.mjs "$D"   # hosted build: start-up files preloaded once each; the menu works while loading (P60-P63)
run tests/fonts_woff2.mjs "$D"   # the WOFF2 menu fonts draw the same pixels as their .ttf (P64)
run tests/split.mjs "$D" 9995 blue
run tests/netfill.mjs "$D" 5829
run tests/netbar.mjs "$D"
run tests/airfuel.mjs "$D"
run tests/netshooter.mjs "$D"
run tests/corral.mjs "$D"
run tests/outpost.mjs "$D"
run tests/pause.mjs "$D"
run tests/riding.mjs "$D"
run tests/tower.mjs "$D" 5829 net
run tests/tower.mjs "$D" 9995 net
run tests/match.mjs "$D"
run tests/ui.mjs "$D"
run tests/matchflow.mjs "$D"
run tests/results.mjs "$D"
run tests/rtdrift.mjs "$D" 5829
run tests/shoot.mjs "$D" 5829 '[{"x":3.52,"y":0.66,"th":0,"n":16},{"x":5.75,"y":0.66,"th":3.14,"n":16}]'
run tests/shoot.mjs "$D" 9995 '[{"x":3.52,"y":0.66,"th":0,"n":16},{"x":5.75,"y":0.66,"th":3.14,"n":16}]'
run tests/start.mjs "$D" blue
run tests/start.mjs "$D" red
run tests/settings.mjs "$D"
run tests/panelscroll.mjs "$D"
run tests/shots.mjs "$D"
run tests/trenchstop.mjs "$D"
run tests/stopshoot.mjs "$D"
run tests/straightcoast.mjs "$D"
run tests/hubwall.mjs "$D" 5829
run tests/hubwall.mjs "$D" 9995
run tests/hood.mjs "$D"
run tests/online.mjs "$D"
run tests/online_tabs.mjs "$D"
run tests/lobby.mjs "$D"
run tests/rooms.mjs "$D"
run tests/netice.mjs "$D"
run tests/netcheck.mjs "$D"
run tests/onlineauto.mjs "$D"
run tests/onlineend.mjs "$D"
run tests/autopick.mjs "$D"
run tests/netjitter.mjs "$D"
run tests/netloss.mjs "$D"
run tests/netstable.mjs "$D"
run tests/netcollisions.mjs "$D"
run tests/netwatch.mjs "$D"
run tests/determinism.mjs "$D"
run tests/perfparity.mjs "$D"     # Performance pass: the faster intake sweep and hopper pass match the original loops bit for bit
run tests/lockstep.mjs "$D"
run tests/netroomsix.mjs "$D"
run tests/custommulti.mjs "$D" --slow-join
run tests/custommulti.mjs "$D" --fallback
run tests/replay.mjs "$D"
run tests/lbreplay.mjs "$D"
run tests/lbsettings.mjs "$D"
run tests/update.mjs "$D"
run tests/cfsite.mjs
run tests/admin.mjs
run tests/battery.mjs "$D"
run tests/robotswap.mjs "$D"
run tests/robotedit.mjs "$D"
run tests/importimprovements.mjs "$D"
run tests/fueltransfer.mjs "$D"
run tests/intakemotion.mjs "$D"
run tests/intakecontact.mjs "$D" 5829
run tests/intakecontact.mjs "$D" 9995
run tests/intakeobstacles.mjs "$D" 5829
run tests/intakeobstacles.mjs "$D" 9995
run tests/intakegeneric.mjs "$D"
run tests/fuelsupport.mjs "$D"
run tests/intakeflow.mjs "$D"
run tests/intakerelease.mjs "$D"
run tests/intakecapture.mjs "$D"
run tests/intakebounce.mjs "$D"
run tests/intakespeed.mjs "$D"
run tests/importinterior.mjs "$D"
run tests/snapshotfuel.mjs "$D"
run tests/robotsubmit.mjs "$D"
run tests/robotglb.mjs "$D"
run tests/robotmulti.mjs "$D"
run tests/robotshootkey.mjs "$D"
run tests/robotoptimized.mjs "$D"
run tests/robot2910.mjs "$D"
run tests/fuelhit.mjs "$D" 5829
run tests/trenchrt.mjs "$D"
run tests/lbview.mjs "$D"
run tests/lbscore.mjs "$D"
run tests/onlinealign.mjs "$D"
run tests/autostart.mjs "$D" 5829
run tests/autostart.mjs "$D" 9995
run tests/hopagit.mjs "$D"
run tests/feed9995.mjs "$D"
run tests/jam9995.mjs "$D"
run tests/turretwrap.mjs "$D"
run tests/under9995.mjs "$D"
run tests/trench9995.mjs "$D"
run tests/chasecam.mjs "$D"
run tests/aimhold.mjs "$D"
run tests/aimstep.mjs "$D"
run tests/pin.mjs "$D"
run tests/fouls.mjs "$D"
run tests/refsync.mjs "$D"
run tests/stressroom.mjs "$D"
run tests/rbroom.mjs "$D" 30 1
run tests/rbroom.mjs "$D" 20 3
run tests/rbmixed.mjs "$D"
run tests/rbversion.mjs "$D"
run tests/slapstandin.mjs "$D"
run tests/serverroom.mjs "$D"
run tests/rbsync.mjs "$D"
run tests/netmechlead.mjs "$D"
run tests/netdrivesync.mjs "$D"
run tests/netrejoin.mjs "$D"
unit tests/pplib.mjs || fail=1
unit tests/api/rooms.test.cjs || fail=1
unit tests/api/turn.test.cjs || fail=1
unit tests/cf.test.mjs || fail=1
unit tests/cfrobots.test.mjs || fail=1
run tests/robotpublish.mjs
run tests/robotpose.mjs "$D"
run tests/robotposemulti.mjs "$D"
run tests/robotmirage.mjs "$D"
unit tests/posediff.mjs || fail=1
unit tests/cfturn.test.mjs || fail=1
unit tests/api/lb.test.cjs || fail=1
unit tests/api/admin.test.cjs || fail=1
run tests/ppauto.mjs "$D"
run tests/shotmode.mjs "$D" 5829
run tests/shotmode.mjs "$D" 9995
# imported robots (pipeline/import_robot.mjs): re-import 5829 and 9995 from their code + CAD (reusing their models), build
# a second dist with them, and drive, shoot and intake with the imported profiles
IMP=$(mktemp -d)
run tests/import.mjs "$IMP/robots"
if ROBOTS_DIR="$IMP/robots" DIST="$IMP/dist" python3 build.py > /dev/null; then
  run tests/imported.mjs "$IMP/dist"
  run tests/full.mjs "$IMP/dist" i9995 rebuilt
  run tests/full.mjs "$IMP/dist" i5829 rebuilt
  run tests/shoot.mjs "$IMP/dist" i9995 '[{"x":2.6,"y":4.0,"th":0,"n":24},{"x":3.0,"y":5.6,"th":0,"n":24,"strafe":0.15}]'
  run tests/intk.mjs "$IMP/dist" i5829
else echo "!! FAILED: build with imported robots"; fail=1; fi
rm -rf "$IMP"
exit $fail
