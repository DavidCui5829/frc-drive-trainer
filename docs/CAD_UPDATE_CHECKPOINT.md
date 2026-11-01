# CAD and simulation request checkpoint

Implementation checkpoint for the attached simulation request and plate-scarring report. The attachment was treated
as a feature brief; repository development standards still apply. This checkpoint is not a claim that release checks
and production deployment have finished.

## Implemented

- Large plate corners, outlines and cutout extents are protected during simplification. Disconnected coplanar details
  are handled separately. Geometry error stays at 2.5 mm instead of being raised to 26 mm to meet a triangle target.
  The target remains 150k triangles; the API's hard maximum is 300k. Models that cannot fit safely are rejected clearly.
- Local Draco output compression, using existing dependencies. Rebuild assets with
  `node pipeline/build_optimizer.mjs`, then `python3 build.py`. Decoder support is shared by editor and saved robots.
- Bumper material is preserved where the CAD-wheel removal cylinders overlap it; deliberate CAD gaps remain.
- Test saves current settings/geometry and selects the current cached model. Value-only edits reuse built geometry.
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
- `tests/fuelview.test.mjs`: 10 mm snapshot jitter reduced to 2.94 mm; rolling, catches, shots and backward seeks.
- `tests/cfrobots.test.mjs`, `tests/robotsubmit.test.mjs`.
- Chromium `tests/robotedit.mjs`: actual 5829 CAD import, material preview, model build, drive/intake/shoot,
  stubbed submission, reload and restored draft. Latest measured build: 292,956 triangles, 1,940,420 bytes, 2.985 s.
- Chromium `tests/importimprovements.mjs`: compressed output, post-build transparency, value-only cache reuse,
  changed geometry in the next test and reopened draft edits. Max imported-robot flat-carpet drift 0.833 degrees
  over 4 seconds across 20 empty/55-fuel translation cases.
- Chromium `tests/fueltransfer.mjs`: continuous capture/handover/release for 5829 and 9995; capacity, blockage,
  adjustable agitation and 55 fuel inside a synthetic closed hopper.
- Existing Chromium intake checks for both 5829 and 9995 and `tests/feed9995.mjs` (324 loaded/324 shot).
- Existing `tests/hopagit.mjs` passed before adding the continuous intake path (61/61 and 24/24 fuel shot).
- Chassis aim baseline: stationary cases 20/60/150 degrees had zero measured overshoot and settled in 0.72–1.0 s.
  A moving trial collides near the hub and has a transient; instant pose snapping was deliberately not introduced.

## Remaining before declaring the release complete

1. Finish targeted compatibility checks: `robotmulti`, `robotoptimized`, `robotsubmit` (browser), `aimstep`, `aimhold`,
   `hopagit`, `jam9995`, and multiplayer/replay rendering. Run Chromium scripts one at a time.
2. Check actual scrolling at desktop and phone widths, including sticky status visibility.
3. Review the final diff and publish to main (Cloudflare Worker + Pages auto-deploy). Deploy `dist/vercel-cf` through
   the connected Vercel plugin to the existing `drive-trainer-5829` production project, then verify version/build.
4. Actual 2910 CAD is absent, so its specific 55-fuel claim remains unverified. The measured box and manual controls
   are implemented; the synthetic packing check passed. Arbitrary internal CAD obstructions are not reconstructed.

## Environment notes

Use `/usr/bin/chromium`. Scratch `work/use-system-chromium.mjs` adapts the existing file-based tests to local HTTP
and supplies fixture bytes through the browser API because managed Chromium forbids native file reads.
Example: `SIM_TEST_NO_DRAW=1 node --import ./work/use-system-chromium.mjs tests/aimstep.mjs dist`.
Local HTTP/workerd need network permission. Keep long test tool sessions awaited until completion; a completed
process or log with an explicit PASS is required before recording a result. Do not commit `work/` or credentials.

The Vercel plugin is connected; its team access was already authorized. Team `team_mY7MbXQWRDhfIZNFNeUySHfB`,
project `prj_WDM1ZgcGZoQXIxmTVqdQdl6LsDqH`. Verify the project before release. The previous production deployment
was `dpl_96KTxG7Fes9oSkuJGGk9n4kL8hQ1`, from main commit `3af251a`.
