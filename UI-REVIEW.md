# Local UI result

The requested repository is checked out directly in this project root on local branch `codex/ui-redesign`. No code was committed, pushed, or deployed. Local preview remains available at http://127.0.0.1:5829 (verified HTTP200, build `b3466709bb9e`).

## Changes

Home uses a static Monopo-inspired blue/gold color field, authentic AwtyBots marks, and restrained glass navigation. Utility pages share the editorial navy family. Singleplayer, splitscreen and online pre-match setup use the deliberate Elastic treatment. Loading shares the updated identity and preserves real progress. 

Singleplayer groups practice, drills and training plan; Multiplayer groups splitscreen and online; Robot groups import and autos; Controls is accessible in Settings. D-pad, left stick, bumpers, face buttons and Start navigate the menus. Native form controls participate through their existing handlers, while text entry uses a keyboard.

Implementation is in `src/menu.css`, `src/menu-ui.js`, menu/loading markup in `src/sim_src.html`, and bundling in `build.py`. `DESIGN.md` and `.impeccable/design.json` capture the final visual system. Existing simulation scripts, robot modules and driving HUD remain unchanged.

## Verification

- Local build passes, including inline/module syntax validation and standalone/hosted outputs.
- `tests/ui-scope.mjs` verifies original inline scripts, original CSS/HUD, and robot modules against fetched `origin/main`; its changed-script positive control is detected.
- `tests/redesign.mjs` passes grouped navigation, original launch/pause/splitscreen transitions, actual pause-entry input dispatch, form handlers, disabled filtering, keyboard links, compact focus clearance, static background, and layout checks. Recorded runtime errors:0.
- Twenty-seven screenshots are in `dist/ui-review/`, at desktop1440x960 and compact390x844. Results are in `dist/ui-review/results.json`.
- Ten synchronous home/single navigation pairs span9.7–13.0ms. Independently calculated median from raw samples:10.75ms. This measures menu work, not rendering FPS.
- Independent finish review accepts the visual result; controller, native number-event and keyboard-link findings are resolved with passing regression assertions.
- `git diff --check` passes. Completion ledger:10 met,0 unmet,0 abandoned.

The UI test loads genuine assets, then freezes its own render loop and explicitly draws menu previews; it does not validate gameplay FPS. Static-background equality is checked before that freeze. Physical controllers and live multiplayer peers remain unverified. The loopback preview does not run the hosted API services; online rooms, leaderboard persistence and submissions need the original backend.

## Review images

- `dist/ui-review/home-desktop.png`
- `dist/ui-review/loading-desktop.png`
- `dist/ui-review/singleplayer-desktop.png`
- `dist/ui-review/splitscreen-desktop.png`
- `dist/ui-review/online-desktop.png`
- Matching compact captures and the utility-page captures are in the same directory.

## Typography follow-up

Replaced Manrope with locally bundled DM Sans variable fonts across editorial menus and loading, with Inter variable fonts for Elastic setup. Home/loading weight350; real medium/semibold weights for controls. Rebuilt locally and repeated UI checks:27 captures,0 runtime errors,10 gates met. Latest synchronous navigation work: 10.3-14.3ms, median 11.60ms from raw samples; not gameplay FPS. Simulation/HUD remain unchanged.

## AwtyBots-only branding

Removed secondary team logos, credits and brand asset registration; neutralized team-specific visible changelog and tooltip mentions. Blue/gold palette retained. Rebuilt and refreshed27 screenshots; branding absence check and all10 completion gates pass. Simulation source and saved robot profiles remain unchanged. No push or deployment.

## Final MoSim revision

Build 20126c5b9774. The current acceptance ledger is HOME-GATES.md; earlier visual directions and measurements above are historical.

Plain white navigation is anchored at bottom left, without a left-side scrim or filled selection slab. Singleplayer, Multiplayer and Robot transform the existing home list in place. Their category heads the list, with children and Back below. Leaderboard, Replays and Settings retain readable panels over the shared scene.

The isolated orthographic presentation shows the actual roster robot on clear carpet within the cloned field. It sits eight seconds, drives out and the next drives in. Static rasterized scene/robot layers avoid continuous 3D redraws; compositor transforms handle the swaps. No menu controls or input hints appear on home. Reduced motion presents a still robot.

Pre-match Position robot exposes keyboard/mouse/controller guidance and existing placement setters. Popcorn presets configure opposite-side trench starts; the original split launch/spawn functions apply exact non-overlapping Free drive positions. Existing practice-match line rules remain. No autonomous behavior or fuel feeding was added. Pause styling is updated while original actions remain.

Current UI oracle passed with 31 screenshots and zero runtime errors. It covers keyboard/controller routing, pre-match placement, name prompt persistence, actual single/split launch and pause actions, compact overflow/focus clearance, and the timed showcase swap without changing S.robot. Synchronous menu timing median 12.2ms; maximum 15.1ms. These timings do not measure gameplay FPS or certify physical controller hardware.

Build, syntax/scope checks and git diff --check pass. The scope oracle permits only removal of the startup name-prompt timer from the original inline script; original simulation implementation, robot modules, original in-match styles and HUD are preserved. No commit, push or deployment. Preview remains http://127.0.0.1:5829; LAN binding is enabled. Windows Firewall was not changed: automatic review rejected the persistent all-profile inbound rule. Cross-PC access is not verified.

## Completed Settings-family and 3D showcase integration

This section supersedes the historical visual directions above. Build: **94efc81f8f88**.

The narrow opaque home card uses14px outer radius,8px inset and6px highlighted-row radius. It remains bottom left and transforms categories into children in place. Settings, Replays, Leaderboard, Autos, Import and the update dialog now share opaque charcoal surfaces, left-aligned headers, consistent controls/footers and subtle desktop perspective. Compact/reduced-motion panels flatten. Independent visual review approved the result after Autos footer gutters and a cramped Splitscreen control label were fixed; desktop and compact captures were reviewed again.

The actual3D robot appears in an alliance-zone closeup at its original metre scale. It enters from upper right, completes a360-degree turn, exits lower right, and hands off to the next complete robot. The field and robot share depth-tested WebGL rendering; there is no2Drobot sprite. Menu-only entry/exit/tilt never invokes collision or robot physics. Models are cached, presentation rendering is capped at30fps/resolution1600px/pixelratio1, hidden rendering stops, and reduced motion is static. Covered gameplay GPU draws are skipped only behind a ready opaque full-viewport menu. This is not a measured hardware FPS guarantee.

Geometry verification uses the real decoded field:70326source triangles,64165after the first cleanup, then260remaining net-holder triangles removed. Eight closed trench sideplates replace jagged sheets.32blank tag infills are watertight, untextured and idempotent. Original indices/materials/transforms and asset bytes are checked for immutability; goal rim witnesses remain. AprilTag markings, upper nets, funnel protrusions and cut net-holder remnants are removed from the presentation clone only.

The browser suite passed 40 pre-match layout cases across1440x960,1366x768,1100x760 and390x844, including four six-seat lobby fixtures, with no clipped controls or pre-match page scrolling. Smaller screens select sections; online rooms paginate three per page. The fixtures create no real peers or room messages. Existing single/split launch, popcorn free-drive starting poses, keyboard/gamepad UI routing, settings and pause paths remain exercised. All 43 current screenshots are in dist/ui-review, and runtime errors are empty.

Synchronous menu navigation samples: median10.9ms, maximum13.8ms. These measure synchronous menu handlers in a software-rendered test environment, not gameplay FPS. Physical controller hardware and live network peers remain unverified. Full CAD calibration was not repeated; its original implementation is protected byte-for-byte and the wizard shell, initial controls and native-link focus were checked.

All26current acceptance gates are met across CONSISTENCY-GATES.md and SHOWCASE-GATES.md. Build, scope, geometry, UI, secret scan and diff checks passed. The secret scan found no confirmed hardcoded production credentials; its limitations are documented in SECURITY.md. CLAUDE.md / README.md / AGENTS.md include the requested context links, delegation rule, secret handling and actual usage-tool-based15percent checkpoint. No commit, push or deployment performed. Preview remains http://127.0.0.1:5829; LAN binding is enabled but firewall unchanged and cross-device reachability unverified.

## Calm-motion checkpoint

Build4a31a2fc2c62. Latest user steering: remove spin, calm entry/exit, improve loading, flatten all workspaces. Scoped source changes complete and build/scope/credential checks pass; REFINE-GATES.md browser verification is in progress. The five-hour account tool reported14% remaining, triggering the authorized GitHub branch checkpoint. No deployment.

Final refinement verified: all7REFINE-GATES met; browser suite passed40fit cases and44 screenshots withzero runtimeerrors. Robot angle remains0 during its8-secondhold; no spin/pitch/roll. Entry/exit2.8seconds, stationaryrender suppression counter 7. All workspace/update panels areflat. Newloadingdesktop/mobile captures reviewed. Build4a31a2fc2c62, scope and redacted credential scan pass. Checkpoint0905379 pushed to codex/ui-redesign (withoutdeployment); finalverificationfollowup follows.
