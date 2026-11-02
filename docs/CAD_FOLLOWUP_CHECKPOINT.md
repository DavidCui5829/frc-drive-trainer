# CAD follow-up checkpoint — 2026-11-02

## Scope and constraints

Owner requests a single preview covering: move/stop aiming backlash, unintended straight-drive drift,
hood rollers colliding with the trench, automatic imported shooter/tower fuel collision, correct hopper
identification, net sizing from the fully extended hopper, correct turret/hood identification, improved
shooter-exit detection, and a live muzzle marker/arrow in the import editor. All changes must apply to
imports generally, preserve features/quality, and add no hosting/service costs.

Save and push checkpoints. Run browser tests serially. Follow CLAUDE.md and DEVELOPMENT_STANDARDS.md.
**Preview only until the owner tests it.** Earlier automatic approval review rejected a direct main push
before manual intake acceptance. Do not bypass this gate. Never merge fixture-only preview commits to main.

## Starting state

- Source branch `codex/intake-plane-preview`, starting commit `0c437fd`.
- Fixture preview worktree `work/intake-review-preview`, branch `codex/intake-review-preview`, `00ecda6`.
- Current published preview: https://drive-trainer-5829-intake-review.vercel.app/ (old follow-up code).
- Previous release record: `work/intake-plane/RELEASE_STATE.json`. Main last checked at `2dab2b9`.
- No new follow-up changes deployed yet. Production unchanged.

## Work in progress

- `src/robot_interior.js`: sample triangle interiors so long roller centres have trench contacts.
- `src/sim_src.html`: move surface samples with the hood; current aim/hood readiness gates queued releases;
  controller uses current velocity and changing lead-target velocity; turret shooter CAD contact fields
  protect stored fuel and choose an accessible feed mouth.
- Initial checks: stock move-stop tests now score all 8 shots in each tested direction;
  `aimstep` and `trenchstop` pass. All-five-profile loaded shooting diagnostic emits no page errors and
  empties every loaded ball. Imported 2910 diagnostic preloaded 40/55, so natural intake must be retested.
- Moderate-speed straight/coast baseline drift is millimetres, not persistent translation; high-speed
  verification remains. Preserve real tire dynamics and documented tower-lane assist.
- Real 1706 two-export diagnostic correctly finds two vertical turrets, two nested hoods, slapdown and
  hopper slide. Existing test only checked counts; strengthen geometry/axis checks and ambiguous-name cases.
- Root cause of wrong hopper: `RobotCAD.hopperRegion` returns most of the frame even though its detected
  roof opening is already in the receiving compartment. Mechanism and CAD surfaces must inform storage.
- Existing net defaults add travel but retained values are not refreshed after consecutive pose uploads;
  no automatic/manual state and height inherited from template. Fix without overwriting manual settings.
- Live exit preview and roller-gap detection are implemented, under fresh-import validation.

## Second checkpoint (implementation saved, validation continuing)

- Root cause of the real 1706 role reversal confirmed: the combined hood+turret motion was selected as
  the turret, while the actual pure vertical rotation became its hood. `finishGroups` now requires the
  parent rotation to be more vertical than the child's combined motion. Fresh diagnostic now reports
  turret axes exactly vertical; hood directions reverse correctly. Synthetic ordering regression added.
- `robot_cad.js`: indexed bounds, receiving-compartment estimate excluding shooter volumes, roller-gap exit.
- `robot_editor.js`: full-extension net dimensions, auto/manual flags, reset-detection buttons, reusable live
  exit marker/arrow and storage/net outlines; turret exit offset is editable and persisted too.
- `tests/cadimportgeometry.test.mjs` passes, including ambiguous motion parent ordering. `cadquality`,
  `interior`, `poseaddition`, and `shotcalibration` pass. Fresh 1706 browser test is still being refined;
  its first live-slider assertion revealed browser range-step rounding, so it now checks actual input values.
- **Rebuild browser worker after CAD source changes:** `node pipeline/build_optimizer.mjs` before
  `python3 build.py`. The worker is checked in as `assets/robot_processor.js`; Python alone does not rebuild it.
- No new changes deployed yet. Production remains unchanged.

## Useful tools and evidence

`SIM_TEST_NO_DRAW=1 node --import ./work/use-system-chromium.mjs tests/<name>.mjs dist`
uses system Chromium with loopback serving. Managed browser policy blocks native WebRTC UDP; do not
bypass it. Deterministic protocol tests are not live TURN verification.

Diagnostics: `work/drift/{baseline,transition-before,transition-after,aimstep-after,trenchstop-after,
colliders-shoot,mirage-diagnose}.log`. Logs are evidence, not shipped code.

Real CAD assets: `assets/2910 {stowed,moved} (1).glb`; `assets/Mirage Public Release stowed real (1).glb`
and `assets/Mirage Public Release really moved (1).glb`. Existing test fixtures and scripts in
`work/intake-plane` and `work/multiplayer`. Do not ship raw source exports accidentally.

## Remaining release steps

Implement shared import fixes, add meaningful regression tests, run serial build/browser/unit checks,
review diff, commit and push source branch. Merge source into fixture preview worktree, rebuild and deploy
preview using connected Vercel tools; verify version and actual page. Record exact commits/build/deployment
and remaining limitations here. Production stays gated on user testing.
