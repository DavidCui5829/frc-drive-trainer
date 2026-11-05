#!/usr/bin/env bash
# Headless regression run. Build first (python3 build.py). Needs Chromium for Playwright:
#   npx playwright install chromium      (or set CHROME_PATH to an existing Chrome/Chromium)
set -u
cd "$(dirname "$0")"
D=${1:-$(cd .. && pwd)/dist}
fail=0
source ./run_test.sh
node runner.test.mjs || fail=1
node robotsubmit.test.mjs || fail=1
node cfedge.test.mjs || fail=1
node cadquality.mjs || fail=1
node cadimportgeometry.test.mjs || fail=1
node fuelview.test.mjs || fail=1
node fuelgrid.test.mjs || fail=1
node fuelphysics.test.mjs || fail=1
node intakechannel.test.mjs || fail=1
node intakephysics.test.mjs || fail=1
node hopperphysics.test.mjs || fail=1
node drivephysics.test.mjs || fail=1
node interior.test.mjs || fail=1
node shotcalibration.test.mjs || fail=1
node poseaddition.test.mjs || fail=1
node robotroom.test.mjs || fail=1
node robotcontacts.test.mjs || fail=1
node contactcache.test.mjs || fail=1
node snapshotphysics.test.mjs || fail=1
node netinterpolation.test.mjs || fail=1
run netinteractions.mjs "$D"
for r in 5829 9995 mk5n; do for f in rebuilt practice; do run full.mjs "$D" $r $f; done; done
run intk.mjs "$D" 5829
run intk.mjs "$D" 9995
run shoot.mjs "$D" 5829 '[{"x":2.6,"y":4.0,"th":0,"n":24},{"x":6.5,"y":2.0,"th":0,"n":20}]'
run shoot.mjs "$D" 9995 '[{"x":2.6,"y":4.0,"th":0,"n":24},{"x":3.0,"y":5.6,"th":0,"n":24,"strafe":0.15}]'
run hopret.mjs "$D" 5829
run hopshoot.mjs "$D"
run appcol.mjs "$D" 5829
run wt.mjs "$D" 5829
run wt.mjs "$D" 9995
run defender.mjs "$D" 5829
run defender.mjs "$D" 9995
run menu.mjs "$D"
run loader.mjs "$D"
run split.mjs "$D" 9995 blue
run netfill.mjs "$D" 5829
run netbar.mjs "$D"
run airfuel.mjs "$D"
run corral.mjs "$D"
run outpost.mjs "$D"
run pause.mjs "$D"
run riding.mjs "$D"
run tower.mjs "$D" 5829 net
run tower.mjs "$D" 9995 net
run match.mjs "$D"
run ui.mjs "$D"
run matchflow.mjs "$D"
run results.mjs "$D"
run rtdrift.mjs "$D" 5829
run shoot.mjs "$D" 5829 '[{"x":3.52,"y":0.66,"th":0,"n":16},{"x":5.75,"y":0.66,"th":3.14,"n":16}]'
run shoot.mjs "$D" 9995 '[{"x":3.52,"y":0.66,"th":0,"n":16},{"x":5.75,"y":0.66,"th":3.14,"n":16}]'
run start.mjs "$D" blue
run start.mjs "$D" red
run settings.mjs "$D"
run shots.mjs "$D"
run trenchstop.mjs "$D"
run stopshoot.mjs "$D"
run straightcoast.mjs "$D"
run hubwall.mjs "$D" 5829
run hubwall.mjs "$D" 9995
run online.mjs "$D"
run online_tabs.mjs "$D"
run lobby.mjs "$D"
run rooms.mjs "$D"
run netice.mjs "$D"
run netcheck.mjs "$D"
run onlineauto.mjs "$D"
run onlineend.mjs "$D"
run autopick.mjs "$D"
run netjitter.mjs "$D"
run netloss.mjs "$D"
run netstable.mjs "$D"
run custommulti.mjs "$D" --slow-join
run custommulti.mjs "$D" --fallback
run replay.mjs "$D"
run lbreplay.mjs "$D"
run lbsettings.mjs "$D"
run update.mjs "$D"
run cfsite.mjs
run admin.mjs
run battery.mjs "$D"
run robotswap.mjs "$D"
run robotedit.mjs "$D"
run importimprovements.mjs "$D"
run fueltransfer.mjs "$D"
run intakemotion.mjs "$D"
run intakeflow.mjs "$D"
run intakerelease.mjs "$D"
run intakecapture.mjs "$D"
run intakebounce.mjs "$D"
run intakespeed.mjs "$D"
run importinterior.mjs "$D"
run snapshotfuel.mjs "$D"
run robotsubmit.mjs "$D"
run robotglb.mjs "$D"
run robotmulti.mjs "$D"
run robotshootkey.mjs "$D"
run robotoptimized.mjs "$D"
run robot2910.mjs "$D"
run fuelhit.mjs "$D" 5829
run trenchrt.mjs "$D"
run lbview.mjs "$D"
run onlinealign.mjs "$D"
run autostart.mjs "$D" 5829
run autostart.mjs "$D" 9995
run hopagit.mjs "$D"
run feed9995.mjs "$D"
run jam9995.mjs "$D"
run turretwrap.mjs "$D"
run under9995.mjs "$D"
run trench9995.mjs "$D"
run chasecam.mjs "$D"
run aimhold.mjs "$D"
run aimstep.mjs "$D"
run pin.mjs "$D"
run fouls.mjs "$D"
run refsync.mjs "$D"
run stressroom.mjs "$D"
node pplib.mjs || fail=1
node api/rooms.test.cjs || fail=1
node api/turn.test.cjs || fail=1
node cf.test.mjs || fail=1
node cfrobots.test.mjs || fail=1
run robotpublish.mjs
run robotpose.mjs "$D"
run robotposemulti.mjs "$D"
run robotmirage.mjs "$D"
node posediff.mjs || fail=1
node cfturn.test.mjs || fail=1
node api/lb.test.cjs || fail=1
node api/admin.test.cjs || fail=1
run ppauto.mjs "$D"
run shotmode.mjs "$D" 5829
run shotmode.mjs "$D" 9995
# imported robots (pipeline/import_robot.mjs): re-import 5829 and 9995 from their code + CAD (reusing their models), build
# a second dist with them, and drive, shoot and intake with the imported profiles
IMP=$(mktemp -d)
run import.mjs "$IMP/robots"
if ROBOTS_DIR="$IMP/robots" DIST="$IMP/dist" python3 ../build.py > /dev/null; then
  run imported.mjs "$IMP/dist"
  run full.mjs "$IMP/dist" i9995 rebuilt
  run full.mjs "$IMP/dist" i5829 rebuilt
  run shoot.mjs "$IMP/dist" i9995 '[{"x":2.6,"y":4.0,"th":0,"n":24},{"x":3.0,"y":5.6,"th":0,"n":24,"strafe":0.15}]'
  run intk.mjs "$IMP/dist" i5829
else echo "!! FAILED: build with imported robots"; fail=1; fi
rm -rf "$IMP"
exit $fail
