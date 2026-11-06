# Approved UI integration: gameplay preservation review

Reviewed against main `5af1214fe4d215de9d69d2caf0fcc9a828589104`, integrating approved UI `548cdce`. This review covers preservation of main's gameplay implementation; browser presentation and online UI adapters have separate integration checks.

## Source audit

The merged `src/sim_src.html` contains 13 grouped changes relative to current main. All are approved UI presentation or the explicitly requested driver-station-only leaderboard rule:

- CSS insertion marker, loading screen markup, settings Controls reference.
- Home/menu navigation and setup-screen presentation, retaining existing action IDs.
- Ranked-camera explanatory copy, shared DS-only eligibility predicate, team/match/drill submission guards and an isolated cache for drill results with camera provenance.
- First-visit name dialog deferred to the UI's ready-state handler; the actual model/field/warmup loading conditions remain unchanged.

Reversing only those exact changes yields main's complete simulation source byte-for-byte after newline normalization. There are no changes to drivebase forces, input handling or mouse bindings, countdown timing, intake/hopper/flight/contact physics, authoritative fuel snapshots, packet processing, host selection or room protocol functions.

All 11 existing robot CAD/import/editor/physics/room modules and `server/dedicated.mjs` are also unchanged from current main. The new scoreboard wraps existing HUD/canvas presentation; its source-only test confirms original clock, phase, score and fuel state are preserved.

## Strict regression gate

`node tests/multiplayer-scope.mjs` now uses the current main baseline instead of obsolete `6bd83c9`. `tests/fixtures/ui-main-gameplay-scope.json` records each audited presentation/ranking hunk with its reason. The gate reverses them, compares the entire simulation to main and checks all existing robot/server modules. It validates the forward fixture application too, and deliberate in-memory drive, network-input, collision and camera mutations must fail.

This is an exact allowlist, with no exempted physics or networking region. Future intentional gameplay changes require a new review and baseline update.

## Completed checks

Passed in the integration worktree:

- `tests/multiplayer-scope.mjs`: 13 exact UI/ranking hunks, 12 preserved modules and mutation controls.
- `tests/drivephysics.test.mjs`: conserved tire loads, current budgets, bounded braking and disabled rest.
- `tests/fuelphysics.test.mjs`: friction energy, flight, bounces, momentum and raised robot contacts.
- `tests/fuelstorage.test.mjs`: low side-wall containment, localized feeder clearance and raised-floor shot selection.
- `tests/hopperphysics.test.mjs`: momentum/energy, foam packing, tilted gravity, walls and passive grip.
- `tests/intakephysics.test.mjs`: acceleration, inertial forces, tilted gravity, blocked-inlet continuity and ownership.
- `tests/netinputbuffer.test.mjs`: bounded startup delay, neutral controls, clock offsets and reordering.
- `tests/snapshotphysics.test.mjs`: authoritative floor/flight/hub/intake/held/feed snapshots with absent or stale rendering.
- `tests/broadcast-hud.mjs`: scoreboard state and canvas, eight phase cases, unchanged scores/fuel/clock.
- `tests/serverlink.test.mjs`: fallback, bounded attempts, cancellation and live-room gateway validation.

Two existing server VM fixtures fail identically on untouched main `5af1214` and the integration tree:

- `tests/serverselection.test.mjs`: fixture does not provide `srvP2PRecent`, now referenced by main's host selector.
- `tests/serverjoin.test.mjs`: fixture expects a direct WebSocket call that is absent; accessing its expected call fails.

Baseline reproduction used main's exact test/source content in a temporary directory. These failures predate the UI merge; the responsible production functions are unchanged. The integration owner repaired both fixtures by supplying `srvP2PRecent:()=>false`, the ordinary non-fallback browser state. Both original suites then pass; the new UI network fixture separately covers the remembered PeerJS path. Production connection functions remain unchanged.

## Remaining integration verification

After the final build, run browser tests serially, including `mousebinds.mjs`, `countdownstart.mjs`, `serverroom.mjs`, DS leaderboard eligibility and the approved UI navigation/scoreboard suites. Source preservation and numerical checks do not establish final browser layout, controller routing or remote transport connectivity. This review did not build, run browser tests, commit, push or deploy.
