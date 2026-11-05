# Fuel surfaces, hopper containment and intake motion — active November 5, 2026

Work in progress on `codex/fuel-surfaces`, based on production `19e6378` / v1.339. No deployment yet. Preserve all online
collision and server fallback changes. Owner requests: prevent 9128 fuel leaving through the low hopper side, clear fuel
stranded near bumpers even while agitating, correct robot/trench-top rolling, and make deployment/retraction/extension/
agitation physics aware for all intakes. Direct main Vercel + Cloudflare deployment remains authorized; no paid services,
feature removal or graphics reductions. No sub-agents are authorized by the current instructions.

Confirmed code problems and partial fixes:

- Upper robot surfaces removed 30% of translation every 2 ms; field tops removed 15%, without converting slip to spin.
  Shared `fuelSurface` now resolves normal response, Coulomb slip/spin and small hard-surface rolling resistance.
  Numerical test fails on the original robot-top path and passes after this change; fuelphysics also passes.
- `sideHold` exempted every point sharing a shooter lane's y/z, even at the far end of the hopper. The exemption now
  also requires the real feeder x position, consistent with hopperCADContact. New numeric regression passes.
- `hopPickLane` used H.floor instead of the CAD-aware local floor. Fuel on a raised support could remain unreachable.
  It now uses hopFloorNear, preserving the lane and rear-position constraints. The new numeric regression passes.

Still to finish: integration, actual low-side overlap/escape and bumper recovery reproductions, upper CAD/tilt support,
physics-aware intake actuation sweeps against fuel/field/robots, no-phase tests and deployment. Do not claim all fixed.

9128 evidence/fixtures under `work/fuel-surfaces-2026-11-05/`:

- Both source CAD files exist in assets (`FRC V6.2 Worlds Retracted (1).glb`, `...Extended (1).glb`). `tests/robot9128.mjs`
  currently imports them and exports a runtime model/profile; it is a diagnostic, not yet an asserted acceptance test.
- `9128-model.glb` (2.6 MB), `9128-profile.json` from this import; `9128-published.json` from the actual public API.
  Published community ID cbef0544f, cap90 plus runtime net bonus becomes106. Hopper floor .155, top .7537, sides±.3459;
  frame half-width .3559, bumper .438, intake angle2.70526, sliding extension .291, flopper height .565.
- `tests/fuelstorage.mjs` loads that saved model with the published profile via __ri.register + swapRobot. It currently
  preloads only47 fuel (preload placement reaches47 despite cap106), so its neutral/spin/agitation runs did not reproduce
  an ownership spill. More targeted low-wall geometry and realistic intake filling are needed. Do not call this a pass
  for the user's fully loaded case. Initial log storage-before.log; generated source CAD model has complete contact fields.
- Real browser checks use `CHROME_PATH=/usr/bin/chromium SIM_TEST_NO_DRAW=1 node --import ./tests/support/browser-runtime.mjs ... dist`;
  run serially, with localhost network permission. Tests/vendor contains the Three/Draco libraries. Build with python3 build.py.

Additional findings to investigate:

- `slapField` revoxelizes a fixed84x72x84 grid even for imported arms; 9128 comp_1 CAD field is58x47x91, potentially clipped.
  Prefer complete cached import contact fields, or measured dynamic bounds; verify transforms and reversed mechanisms.
- Only the sliding hopper has a field obstruction check (slideBlocked). Pushout and rotating intake actuation do not
  independently sweep against field/other robots. Existing hopSlap handles stored fuel load and torque/stall for retraction.
- `hopWalls` marks _spill during iterative contact solving, before CAD/side contacts have finished; verify whether temporary
  overlap produces false releases. Its escape bounds use the frame instead of the supported hopper extent.
- `airVsBots` treats the whole frame as a flat roof at bodyHeight; side appendages use fixed APP_TOP. Loose fuel cannot
  currently rejoin the intake except from floor state. Avoid any teleport/through-wall catch while correcting these.

Networking is restricted/enforced; direct production domains denied by the environment. Use connected Vercel/GitHub tools
for deployment/verification as in work/collision-review-2026-11-05/production-release-state.json. That release's uploaded
manifest can be reused for unchanged Vercel assets. Current project prj_WDM1ZgcGZoQXIxmTVqdQdl6LsDqH,
team team_mY7MbXQWRDhfIZNFNeUySHfB. Cloudflare deploys automatically on main push. Do not commit work fixtures or secrets.
