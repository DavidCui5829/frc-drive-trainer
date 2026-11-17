#!/usr/bin/env bash
# Owner's split: Codex = shared physics / solo gameplay; Claude = online/netcode and device performance.
# Browser cases run SERIAL. Build first. Uses run_test.sh so failures cannot be hidden by later passes.
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
D=${1:-$ROOT/dist}
D=$(cd "$D" && pwd)
lane=${2:-browser}
fail=0
source tests/run_test.sh

if [[ "$lane" == unit || "$lane" == all ]]; then
  for name in runner fuelview fuelgrid fuelphysics intakechannel intakephysics intakestow hopperphysics fuelsurface fuelstorage fuelcadcontact cadsides intakemotionlimit collisionhotpath drivephysics stickshape interior shotcalibration feederrelease poseaddition robotcontacts contactcache outlinecache robotcoordinates; do
    unit "tests/$name.test.mjs"
  done
  unit tests/drivetrains.mjs
  unit tests/posediff.mjs
fi
if [[ "$lane" == browser || "$lane" == all ]]; then
  run tests/straightcoast.mjs "$D"
  run tests/chasecam.mjs "$D"
  for name in intakeflow intakespeed intakebounce intakerelease intakecapture intakegeneric intakemotion fuelsupport fueltransfer hopagit feed9995 jam9995 hopshoot stopshoot trenchstop trenchrt outpost airfuel matchflow results pause lbscore lbview lbsettings replay lbreplay countdownstart mousebinds settings; do
    run "tests/$name.mjs" "$D"
  done
  for robot in 5829 9995 mk5n; do
    for field in rebuilt practice; do run tests/full.mjs "$D" "$robot" "$field"; done
  done
  for robot in 5829 9995; do
    run tests/intk.mjs "$D" "$robot"
    run tests/intakeobstacles.mjs "$D" "$robot"
    run tests/hubwall.mjs "$D" "$robot"
  done
  run tests/shoot.mjs "$D" 5829 '[{"x":2.6,"y":4.0,"th":0,"n":24},{"x":6.5,"y":2.0,"th":0,"n":20}]'
  run tests/shoot.mjs "$D" 9995 '[{"x":2.6,"y":4.0,"th":0,"n":24},{"x":3.0,"y":5.6,"th":0,"n":24,"strafe":0.15}]'
  run tests/hopret.mjs "$D" 5829
  run tests/fuelhit.mjs "$D" 5829
  run tests/appcol.mjs "$D" 5829
  run tests/start.mjs "$D" blue
  run tests/start.mjs "$D" red
  run tests/fouls.mjs "$D"
  run tests/pin.mjs "$D"
  run tests/hood.mjs "$D"
  run tests/trench9995.mjs "$D"
  run tests/importinterior.mjs "$D"
  run tests/importimprovements.mjs "$D"
  run tests/robot2910.mjs "$D"
fi
if [[ "$lane" == integration ]]; then
  # Direct post-fix shared-physics determinism checks; Claude retains live network/recovery/device coverage.
  run tests/netroomstate.mjs "$D"
  run tests/netroomsix.mjs "$D"
fi
exit "$fail"
