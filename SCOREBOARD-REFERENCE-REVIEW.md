# Reference scoreboard — November 6, 2026

Owner requested the attached competition scoreboard composition on both the in-match HUD and hanging arena screens.

## Implementation

Only src/broadcast-hud.js/.css and focused tests changed. The simulator-owned numeric/team/clock IDs and original
updateBcast are preserved. The presentation rearranges those existing nodes into red side panel, red score, white
phase-icon clock, blue score and blue side panel. Each side has actual alliance teams above the fuel counter and
real active-hub indicator. Only authentic matching 5829/9128 logo assets are used; other teams show their real number.
Empty stations stay empty. Autonomous/teleop/final icons reflect the real phase, and teleop shift countdown stays.

The supplied /240 cannot be derived from this branch: GAME exposes scored fuel but no configurable fuel target. By
parent instruction, counters show actual fuel plus FUEL, without a fabricated threshold, RP or unlock rule.

The arena hook replaces drawOverlay's 2D canvas presentation only. Existing camera/video renderer, render target,
texture, visibility checks and update cadence stay in the core. It shares the same read-only state snapshot and
reference layout, keeps the existing lower third information, updates the texture only when data changes, and
falls back to the original painter for other fields/modes. No new renderer, timer, polling or layout read is added.
A loaded-logo revision invalidates the canvas cache without forcing a render outside the existing cadence.

## Validation

- node --check src/broadcast-hud.js: passed.
- node tests/broadcast-hud.mjs: passed. Eight real phase boundaries, scores/fuel/clock and teams unchanged, online/
  splitscreen/final/free-drive labels, active-hub semantics, canvas red-left/blue-right geometry and no invented target.
  Frozen game-score/fuel objects detect mutation. No new loop/polling/geometry-read tokens in the module.
- node --check tests/broadcast-hud-layout.mjs: passed. Parent must run browser suite serially after the combined build.
- Browser fixture now checks six widths, all six actual team numbers, auto/teleop visibility/bounds and strip ordering.
  It also invokes the actual new arena hook, checks alliance/clock pixel colors, texture invalidation, change-only
  redraw and delegation outside REBUILT, and saves the real overlay canvas for inspection.

Pending parent integration: normal build, focused browser suite, existing full app broadcast review and visual
inspection. Physical controllers, FPS and live remote peers are outside this presentation-only change. No commit,
push, build, browser run or deployment was performed by this child agent.

## Parent review refinements

- Red background is #e51623 in both DOM/canvas, giving white labels at least 4.5:1 contrast (about 4.70:1).
- At 320/390px, actual teams stack as three rows within each alliance header at 12px. RED/BLUE and phase captions
  are at least 12px. Normal fuel counts use at least 18px. The redundant visual FUEL micro-label is hidden; the fuel
  icon and named fuel group identify the count. Canvas fuel text is centered without the micro-label.
- Free Drive, Auto scoring, Final scoring and Final each have a visible concise caption. Live-auto icon and normal
  teleop shift caption remain. Shared caption state drives both HUD padding and the arena overlay.
- Each alliance has named score, teams and fuel-scored groups in the accessibility tree. No per-frame live region.
- Added browser assertions for exception captions, minimum mobile font sizes, complete readable team numbers,
  red contrast and semantic group names. Known reference pixel expectation updated to [229,22,35].
- After refinements, module/layout-test syntax and the VM data/canvas suite pass. Parent still owns browser execution.

## Final parent integration

Combined normal build passes. Parent ran the VM/data/canvas test (eightphasecases), expanded isolated layout fixture
(sixwidths, auto/teleop plus exception captions, contrast/semantic groups, real arena hook colors/cache/delegation),
and the actual built-app broadcast-review (threeviewports,21phasecases). All pass, zero app page errors;100HUD updates
measure6.5msCPU, not FPS. Home/team/menu regression suites and exact protected-source scope also pass. Updated HUD,
mobile and arena canvas snapshots visually inspected. No physics, score rules, clocks, original models, controls or
network protocols changed. Physical screen readers/controllers, hardware FPS and external live peers remain untested.
See IMPECCABLE-DESIGN-REVIEW.md for independent pre-fix findings and the honest missing-detector limitation.
