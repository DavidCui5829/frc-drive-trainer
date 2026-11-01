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
2. Actual 2910 CAD is absent, so its specific 55-fuel claim remains unverified. The measured box and manual controls
   are implemented; the synthetic packing check passed. Arbitrary internal CAD obstructions are not reconstructed.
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
was `dpl_96KTxG7Fes9oSkuJGGk9n4kL8hQ1`, from main commit `3af251a`.
