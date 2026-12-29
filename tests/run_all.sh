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
unit tests/gamemodes.test.mjs || fail=1
unit tests/netroomrecoverheld.test.mjs || fail=1
unit tests/cadquality.mjs || fail=1
unit tests/cadimportgeometry.test.mjs || fail=1
unit tests/robotrules.test.mjs || fail=1
unit tests/fuelview.test.mjs || fail=1
unit tests/fuelgrid.test.mjs || fail=1
run tests/fuelwasm.mjs "$D"
run tests/simpleshading.mjs "$D"
run tests/materials.mjs "$D"
run tests/trenchside.mjs "$D"
run tests/hubnet.mjs "$D"
run tests/seethrough.mjs "$D"
run tests/robotsolid.mjs "$D" 5829
run tests/robotsolid.mjs "$D" 9995
run tests/robotsolid.mjs "$D" mk5n
run tests/robotsolid.mjs "$D" cuElev
run tests/bumpshake.mjs "$D"
run tests/bumpcross.mjs "$D"
run tests/edgefuzz.mjs "$D"
run tests/commparts.mjs "$D"
run tests/hopsteady.mjs "$D"
run tests/plantask.mjs "$D"
run tests/splitkeys.mjs "$D"
run tests/shortwindow.mjs "$D"
run tests/touchpad.mjs "$D"
run tests/keyboards.mjs "$D"
run tests/keepawake.mjs "$D"
run tests/backbutton.mjs "$D"
run tests/camviews.mjs "$D"
run tests/drillspots.mjs "$D"
run tests/replayparts.mjs "$D"
run tests/settingslimits.mjs "$D"
run tests/partpose.mjs "$D"
run tests/resetrest.mjs "$D"
run tests/fuelbump.mjs "$D"
run tests/loadretry.mjs "$D"
run tests/lateend.mjs "$D"
run tests/storagefull.mjs "$D"
run tests/blockedstorage.mjs "$D"
run tests/gfxmemory.mjs "$D"
run tests/frameerror.mjs "$D"
run tests/releasecheck.mjs "$D"
run tests/robotlod.mjs "$D" 5829
run tests/robotlod.mjs "$D" 9995
run tests/robotmerge.mjs "$D"
unit tests/fuelphysics.test.mjs || fail=1
unit tests/steeringground.test.mjs || fail=1
unit tests/steerturns.test.mjs || fail=1
unit tests/physicsedge.test.mjs || fail=1
run tests/physicsfuzz.mjs "$D"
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
unit tests/netsnapshot.test.mjs || fail=1
unit tests/netclock.test.mjs || fail=1
unit tests/simmath.test.mjs || fail=1
unit tests/simmathfp.test.mjs || fail=1
unit tests/netroomdraw.test.mjs || fail=1
unit tests/ordereddelay.test.mjs || fail=1
unit tests/delayproxy.test.mjs || fail=1
unit tests/robotcoordinates.test.mjs || fail=1
unit tests/fieldmesh.test.mjs || fail=1
unit tests/fieldcoverage.test.mjs || fail=1
unit tests/fieldshape.test.mjs || fail=1
run tests/apriltags.mjs "$D"
unit tests/menu-field.mjs || fail=1
unit tests/field-only-home.mjs || fail=1
unit tests/showcase-camera.mjs || fail=1
run tests/drawcalls.mjs "$D"
run tests/licenses.mjs "$D"
run tests/netroomstate.mjs "$D"
run tests/netmathdeterminism.mjs "$D"
run tests/netcrossversion.mjs "$D"
run tests/netxengine.mjs "$D"
run tests/netrollbackroom.mjs "$D"
run tests/netrollbackserver.mjs "$D"
run tests/robotshadows.mjs "$D"
unit tests/outlinecache.test.mjs || fail=1
run tests/netinteractions.mjs "$D"
run tests/netbumperfuel.mjs "$D"
run tests/netsnapshotpile.mjs "$D"
run tests/netdensefuel.mjs "$D"
run tests/netbumperwire.mjs "$D"
run tests/netbumperwire.mjs "$D" --clock-lag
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
run tests/split.mjs "$D" 9995 blue
run tests/netfill.mjs "$D" 5829
run tests/netfill.mjs "$D" 9995
run tests/netfill.mjs "$D" 5829 off
run tests/netfill.mjs "$D" 9995 off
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
run tests/closeshot.mjs "$D"
run tests/feedpath.mjs "$D"
run tests/straightcoast.mjs "$D"
run tests/hubexits.mjs "$D"
run tests/hubgrace.mjs "$D"
run tests/hubtransit.mjs "$D"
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
run tests/netlatejoin.mjs "$D"
run tests/autopick.mjs "$D"
run tests/netjitter.mjs "$D"
run tests/netloss.mjs "$D"
run tests/netstable.mjs "$D"
run tests/netcollisions.mjs "$D"
run tests/netwatch.mjs "$D"
run tests/watchroom.mjs "$D"
run tests/netreturn.mjs "$D"
run tests/roomfuzz.mjs "$D"
run tests/roomfuzz.mjs "$D" 2 45 --server
run tests/determinism.mjs "$D"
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
run tests/hovercontrast.mjs "$D"
run tests/fueltransfer.mjs "$D"
run tests/intakemotion.mjs "$D"
run tests/intakecontact.mjs "$D" 5829
run tests/intakecontact.mjs "$D" 9995
run tests/intakeobstacles.mjs "$D" 5829
run tests/intakeobstacles.mjs "$D" 9995
run tests/intakegeneric.mjs "$D"
run tests/fuelsupport.mjs "$D"
run tests/intakeflow.mjs "$D"
run tests/intakeflow.mjs "$D" tall,bigshort,twinturret,kitbot,blocker
run tests/archetypes.mjs "$D"
run tests/brakemode.mjs "$D"
run tests/rebuilt.mjs "$D"
run tests/cu23.mjs "$D" cuElev
run tests/cu23rules.mjs "$D"
run tests/cupieces.mjs "$D"
run tests/cu23.mjs "$D" cuTele
run tests/cu23.mjs "$D" cuDJ
run tests/cu23.mjs "$D" cuShoot
run tests/cu23.mjs "$D" cuKit
run tests/gamemenu.mjs "$D"
run tests/uifuzz.mjs "$D"
run tests/uifuzz.mjs "$D" 2 45 cuKit cu23 844x390
run tests/gameswitch.mjs "$D"
run tests/practicefield.mjs "$D"
for r in tall bigshort twinturret kitbot blocker; do run tests/full.mjs "$D" $r rebuilt; done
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
run tests/robot9128.mjs "$D"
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
STRESS_JITTER=30 run tests/stressroom.mjs "$D"   # snapshots up to 30 ms late, in order
run tests/rbroom.mjs "$D" 30 1
run tests/rbroom.mjs "$D" 20 3
run tests/rbmixed.mjs "$D"
run tests/rbversion.mjs "$D"
run tests/rbmath.mjs "$D"
run tests/slapstandin.mjs "$D"
run tests/serverroom.mjs "$D"
run tests/serverroomlb.mjs "$D"
run tests/rbsync.mjs "$D"
run tests/rbengines.mjs "$D"
run tests/netmechlead.mjs "$D"
run tests/netdrivesync.mjs "$D"
run tests/roomsettings.mjs "$D"
run tests/roomguard.mjs "$D"
run tests/crashsafe.mjs "$D"
run tests/drawskip.mjs "$D"
run tests/spacefill.mjs "$D"
run tests/drillbests.mjs "$D"
run tests/emptystates.mjs "$D"
run tests/hudwrites.mjs "$D"
run tests/loadwork.mjs "$D"
run tests/webassets.mjs "$D"
run tests/robotsondemand.mjs "$D"
run tests/shadowlayer.mjs "$D"
run tests/macos.mjs "$D"
run tests/shotsmooth.mjs "$D"
run tests/bumperpads.mjs "$D"
run tests/fpscap.mjs "$D"
run tests/padbind.mjs "$D"
run tests/cameras.mjs "$D"
run tests/robotparts.mjs "$D"
# Menu and room-screen reviews, brought back up to date on 2026-11-27 (they had drifted from the current menus). They give
# their verdict by exit code; screenshots go to dist/ui-review, which is not deployed.
unit tests/multiplayer-menu.mjs "$D"
unit tests/multiplayer-review.mjs "$D"
unit tests/rooms-ui.mjs "$D"
unit tests/training-ui.mjs "$D"
unit tests/menu-polish.mjs "$D"
unit tests/builder-integrated.mjs "$D"
unit tests/broadcast-review.mjs "$D"
unit tests/workspace-review.mjs "$D"
# Written with the menus, sign-in and room list of November and left out of this list until 2026-12-22
unit tests/menu-cleanup-review.mjs "$D"
unit tests/team-theme.mjs "$D"
unit tests/broadcast-home.mjs "$D"
unit tests/match-presentation.mjs "$D"
unit tests/robot-builder-gate.mjs "$D"
unit tests/leaderboard-team-colors.mjs "$D/vercel"
unit tests/account-ui.mjs
unit tests/auth-server.mjs
unit tests/broadcast-hud.mjs
unit tests/broadcast-hud-layout.mjs
unit tests/cf-lb-camera.mjs
unit tests/connection-controls.mjs
unit tests/home-overlay.mjs
unit tests/intakestow.test.mjs
unit tests/local-auth.mjs
unit tests/local-rooms.mjs
unit tests/match-controls.mjs
unit tests/match-crowd.mjs
unit tests/menu-collapse.mjs
unit tests/motion-controls.mjs
unit tests/panel-motion.mjs
unit tests/room-publication.test.mjs
unit tests/rooms-private-api.mjs
unit tests/secrets.mjs
unit tests/singleplayer-labels.mjs
unit tests/ui-main-network.test.mjs
unit tests/update-defer.mjs
run tests/netrejoin.mjs "$D"
unit tests/pplib.mjs || fail=1
unit tests/api/rooms.test.cjs || fail=1
unit tests/api/rooms-private.test.cjs || fail=1
unit tests/api/turn.test.cjs || fail=1
unit tests/cf.test.mjs || fail=1
unit tests/cfretention.test.mjs || fail=1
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
run tests/autobuilder.mjs "$D"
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
