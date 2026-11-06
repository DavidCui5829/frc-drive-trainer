# Approved UI integration into main

Owner approval: November 6, 2026 — “this looks good, i want u to take this and put this ui in main.”
This authorizes main and the main Vercel/Cloudflare release and supersedes earlier UI preview-only holds.

## Source and preserved behavior

- Main base: `5af1214fe4d215de9d69d2caf0fcc9a828589104` (mouse keybinds, countdown/GO sound, human-player timing, recent physics and server-room fixes).
- Approved UI: `548cdce`, with functional appearance at `ec5144817b5c1df362ea5031370acf7a3c407dc7`; approved preview build `d7d59593e9b2`.
- True merge with both histories. Approved home has three equal choices, actual5829-left/9128-right renders, compact HUD and matching arena broadcast scoreboard, team colors and podium medals. All original modes, import/editor, settings, controls and graphics options remain.
- Exact preservation gate reverses 13 approved UI/DS-ranking hunks to reproduce main's complete simulation; 12 existing gameplay/import/server modules match main byte-for-byte. No physics, mouse, countdown, fuel authority or transport protocol changes.
- Public Host retains main's automatic dedicated-server selection; room publishing retains its WebSocket endpoint and empty server listings. Private/LAN rooms remain browser hosted and unlisted. Private approval preferences never block the dedicated headless host.
- Worker merge combines existing server schema/discovery/relay safeguards with private-room suppression and DS-only team ranking. All ranked attempts require stock settings and DS view throughout. Existing own-alliance score submission stays intact.
- Main's full real release history stays in What's new; abandoned UI prototype entries are omitted. Main deployment/server instructions remain authoritative. Removed the UI prototype's unused liquidglass dependency; approved visuals use no extra dependency or service.

Detailed reviews: [gameplay](UI-MAIN-GAMEPLAY-REVIEW.md), [network](UI-MAIN-NETWORK-REVIEW.md), [APIs](UI-MAIN-API-REVIEW.md).

## Combined validation

Passing so far: clean build; exact scope/mutation controls; numerical drive/fuel/hopper/intake/snapshot/input checks; new UI network fixture; server selection/join/link; all eight targeted API/privacy/DS suites; full local Wrangler/D1/KV regression; credential scan (528 text files, zero candidates); home18 layouts; scoreboard7 widths and21 full-app phase/viewport cases; mouse bindings and countdown browser checks.

Measured local CPU:100 home navigations40.2ms; scoreboard fixture calls8.6ms (see generated JSON for iteration count). These are CPU fixture timings, not hardware FPS or real-network latency.

The two pre-existing server VM fixtures lacked main's `srvP2PRecent` helper. Supplying the normal-browser false stub makes them pass; production logic is unchanged. Wrangler's first attempt hit a read-only global registry path; retry with `XDG_CONFIG_HOME=/tmp/ui-main-wrangler-config` passed against fresh local storage.

Real local two-player WebSocket server-room test passes: public Host selects the dedicated room, endpoint fallback connects, authoritative movement reaches the other player, only the leader starts, leaving hands leadership on, and the empty room resets. Native external PeerJS fallback is excluded from this local transport check and covered only by controlled route fixtures.

The final secondary checks pass:24 theme screens, menu native input/highlight/motion, actual CAD import through current stowed/extended intake on laptop/phone, and the complete client DS-only submission/cache/podium matrix. The historical builder fixture referenced removed selectors and bypassed the approved two-pose intake; it now follows the real current UI instead. The actual18.27MB synthetic moved export retains the original stowed model, finds both known moved modules and preserves repeat-upload deduplication. Comparison CPU elapsed1761.2ms in this local fixture; this is not a claim about full real-robot pose quality.

All required combined checks are complete. Main remote was re-fetched and still matches5af1214. Release proceeds with the tested source. Production provider verification and the exact commit/build are recorded in the release receipt. Browser suites run serially. No real user rooms or scores are written by tests.

## Release handoff

Main sites: https://drive-trainer-5829.vercel.app/ , https://5829-sim.pages.dev/ , https://frc-drive-trainer.davidcuizhh1.workers.dev/ .
A main push invokes the existing Cloudflare builds; the tested static `dist/vercel-cf` artifact is deployed to the existing Vercel project (production), with matching build ID verified afterward. No extra hosting/services or feature cuts.

Release receipt is saved as `work/ui-main-integration/production-release-state.json` and `work/ui-main-integration/RELEASE.md` in this integration worktree. If transferring to another AI, include these alongside this committed review. Until the receipt records successful provider checks, do not assume a deployment succeeded. Direct Cloudflare HTTP access is blocked by this environment's host policy; provider checks and an available connected web fetch will be used for verification. Real school-browser/physical-controller tests remain outside these fixtures.
