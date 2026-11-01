# CAD and simulation request checkpoint

Implementation and validation record for the attached simulation request and plate-scarring report. The attachment
was treated as a feature brief; repository development standards still apply. Production deployment is tracked below.

## Implemented

- Large plate corners, outlines and cutout extents are protected during simplification. Disconnected coplanar details
  are handled separately. Plate geometry error stays at 2.5 mm instead of being raised to 26 mm to meet a triangle target.
  The target remains 150k triangles; the API's hard maximum is 350k, with the 7 MB limit retained. If needed, an extra
  hardware pass uses 4–6 mm error while every vertex of the already-built planar faces is locked. Its regression test
  verifies that even a 10 mm hardware pass leaves each protected triangle unchanged. Unsafe models are rejected clearly.
  Welding also removes duplicate same-winding faces while retaining the back faces of two-sided sheets.
- The 2910 490k build refusal came from additionally locking every open boundary vertex. Removing that blanket lock
  allows redundant edge segments to collapse while explicit plate/cutout locks and the 2.5 mm plate error remain.
  Source double-sided materials are retained in the generated model so sheet backs remain visible.
- CAD motion matching, simplification, normals and Draco encoding run in a disposable local Web Worker. Numeric
  buffers transfer in short batches without detaching the editable CAD. Progress and Cancel remain available;
  cancellation, startup failure and worker crashes restore controls and release the update/reload saving guard.
  Indexed geometry joins avoid expanding every triangle into three new vertices. GLBs are encoded directly in the
  worker, retaining nested/mirrored mechanisms and pivots.
- The raw preview joins geometry by material for rendering, with a separate shared-geometry picking map preserving
  original assembly selections. Ownership, grouped triangles, material counts and guides are cached. Orbit redraws
  coalesce into animation frames. Hidden field/fuel rendering pauses in the offline editor while the animation/input
  loop continues. Preview instructions are anchored inside the canvas pane, separately from status/error text.
- Local Draco output compression, using existing dependencies. Rebuild assets with
  `node pipeline/build_optimizer.mjs`, then `python3 build.py`. Decoder support is shared by editor and saved robots.
- Bumper material is preserved where the CAD-wheel removal cylinders overlap it; deliberate CAD gaps remain.
- Test saves current settings/geometry and selects the current cached model. Value-only edits reuse built geometry.
  Imported turret feeds use the measured interior and direct belt route, avoiding an unreachable inherited back wall.
- Transparency choices render live after building. Mobile layout permits the preview/status pane to remain sticky.
- Editable CAD-derived hopper bounds, floor, roof/rim and roof-opening net span; editable shooter exit height for both
  robot types, with named-muzzle/hood/turret estimates. Adjustable agitation delay, speed, stroke, pause and on/off;
  chassis-aimed intakes support a repeated cycle.
- Intake fuel follows a continuous motor-driven path with capacity reservation, blockage, release and snapshot support.
- Slow fuel snapshot noise is filtered in its current world/robot frame; shots, ownership changes and seeks reset it.

Capacity 8–80, fire rate 1–60, automatic transparency, desktop sticky instructions, chassis stopping-profile aiming,
fuel mass/inertia and dynamic wheel load transfer already existed. The existing aim loop and tire forces were preserved
after experiments did not improve them reliably. Do not claim that every PDF item required new implementation.

## Checks already passed

- `python3 build.py`, `git diff --check`, `node tests/runner.test.mjs`.
- `tests/cadquality.mjs`: closed 3 mm plates, intentional cutout, both surface areas/heights, Draco roundtrip,
  roof coverage/opening, bumper preservation and CAD-wheel removal.
- `tests/fuelview.test.mjs`: 10 mm snapshot jitter reduced to 2.19 mm; rolling, catches, shots and backward seeks.
  `tests/snapshotfuel.mjs` exercises the real client/replay renderer: world and held jitter below 3.93 mm, no added
  fast-flight position error, immediate catches and correct seek reset.
- `tests/cfrobots.test.mjs`, including the updated 350k boundary, and `tests/robotsubmit.test.mjs`.
- Chromium `tests/robotedit.mjs`: actual 5829 CAD import, material preview, model build, drive/intake/shoot,
  stubbed submission, reload and restored draft. Latest measured build: 276,852 triangles, 1,875,632 bytes, 3.397 s.
- Real 9995 AdvantageScope CAD builds to 329,151 triangles and 2,213,732 bytes with plates protected.
- Chromium `tests/importimprovements.mjs`: compressed output, post-build transparency, value-only cache reuse,
  changed geometry in the next test and reopened draft edits. Max imported-robot flat-carpet drift 0.833 degrees
  over 4 seconds across 20 empty/55-fuel translation cases.
- Chromium `tests/fueltransfer.mjs`: continuous capture/handover/release for 5829 and 9995; capacity, blockage,
  adjustable agitation and 55 fuel inside a synthetic closed hopper.
- Existing Chromium intake checks for both 5829 and 9995 and `tests/feed9995.mjs` (324 loaded/324 shot).
- `tests/hopagit.mjs` passes with the final intake path (61/61 and 24/24 fuel shot); `aimhold`, `aimstep`,
  `robotoptimized`, browser `robotsubmit`, `robotswap`, and rendered `robotglb` mouse selection checks also pass.
- `tests/robotmulti.mjs` passes after correcting the imported feed route: 16 fuel fired from both muzzles, none left.
- `tests/jam9995.mjs` passed its final randomized run. One earlier randomized run exceeded the 2.5 s gap bound;
  unchanged assertions passed on rerun and in paired baseline/current seeded trials. No jam-test assertion was weakened.
- Sticky status visibility passed after scrolling 500 px at both 1280 px and 430 px viewport widths.
- Chassis aim baseline: stationary cases 20/60/150 degrees had zero measured overshoot and settled in 0.72–1.0 s.
  A moving trial collides near the hub and has a transient; instant pose snapping was deliberately not introduced.

## Release and limits

Targeted validation is complete. Deployment status is recorded in GitHub checks and Vercel deployment metadata.

1. Publishing to main auto-deploys Cloudflare Worker + Pages. Deploy `dist/vercel-cf` through
   the connected Vercel plugin to the existing `drive-trainer-5829` production project, then verify version/build.
2. Correction to the earlier checkpoint: the actual 2910 stowed and moved exports are tracked in `assets/` and were
   available all along. They now pass import, closed-hopper 55-fuel packing, trench clearance and spin checks.
   Arbitrary internal CAD obstructions are not reconstructed; measured hopper bounds remain editable.
3. Client/replay rendering is tested with synthetic host snapshots; school-network latency and live human play still
   need observation on the actual network. The full all-tests runner was not run; the affected suites above were run.

## Environment notes

Use `/usr/bin/chromium`. Scratch `work/use-system-chromium.mjs` adapts the existing file-based tests to local HTTP
and supplies fixture bytes through the browser API because managed Chromium forbids native file reads.
Example: `SIM_TEST_NO_DRAW=1 node --import ./work/use-system-chromium.mjs tests/aimstep.mjs dist`.
Local HTTP/workerd need network permission. Set `WRANGLER_REGISTRY_PATH` and `WRANGLER_LOG_PATH` to directories
under `work/` when the default home configuration is read-only. Keep long test tool sessions awaited until completion; a completed
process or log with an explicit PASS is required before recording a result. Do not commit `work/` or credentials.

The Vercel plugin is connected; its team access was already authorized. Team `team_mY7MbXQWRDhfIZNFNeUySHfB`,
project `prj_WDM1ZgcGZoQXIxmTVqdQdl6LsDqH`. Verify the project before release. The previous production deployment
was `dpl_7Z6FHZ1YL16m5nLeT9dFZzVaDN1Q`, from main commit `d02006d`.

## 2910 build and responsiveness follow-up

- Reproduced the screenshot's 490k refusal on the tracked exports: the build blocked the UI for 11.41 seconds.
  The corrected build produced 338,339 triangles and 2,912,296 bytes, within the existing 350k/7 MB limits.
- Rendered preview: 93,925 CAD mesh primitives render in 82 draw calls after batching; GPU geometry count stays at
  82 while orbiting. An intermediate instancing-only version still needed 33,459 calls, so it was replaced with
  material joins for display while retaining instanced pickers.
- Final `tests/robot2910.mjs` measured 9.04 s total build, 394 event-loop heartbeat ticks, and a longest pause of 1.01 s.
  These are local Chromium measurements; file decoding, GPU speed and available memory vary by machine.
- That test selects the Closed option explicitly. Actual triangle roof coverage is 79.2%, so automatic classification
  is advisory. Its previous axis expectations predated automatic intake-front detection: yaw 1 correctly gives wheel
  offsets X=0.283 m, Y=0.276 m. Assertions now check that orientation, measured bounds and actual closed-hopper packing.
- `tests/cadquality.mjs` checks both solid and open 3 mm plates, exact face area and deliberate cutouts without blanket
  border locks, plus compressed nested/mirrored pivots, full resting bounds and double-sided sheet materials.
- `tests/importimprovements.mjs` passes on `dist/vercel-cf`, including Cancel/retry, unavailable/crashing workers,
  navigation cancellation, attached source buffers, balanced reload guards, continuing input/animation frames and
  resuming automatic gameplay after leaving the editor; also live transparency, cached values, rebuilt geometry, restored drafts,
  stable preview resources and separate instructions/error text at 1280 px and 430 px.
- Rendered `tests/robotglb.mjs` passes click, Bigger/Smaller, take-out, Undo, Box, mouse drags and hinge placement with
  the joined preview. Node runner, resumable submission and Cloudflare community-robot API regressions also pass.
- `robotedit`, `robotpose`, `robotmulti` and `robotoptimized` pass. The latest 5829 import builds to 217,323 triangles
  and 1,571,004 bytes in 2.68 s; its drive/intake/shoot, submission and restored draft pass. Force reload (`update`)
  still waits for active matches/saves, blocks Esc/controller dismissal and reloads from its button or controller A.
