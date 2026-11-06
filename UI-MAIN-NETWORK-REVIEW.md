# Approved UI / current main network integration review

Date: 2026-11-06. Integration base: main `5af1214`, approved UI `548cdce`.
Owner approved moving this UI to main and production. This review adds no deployment restriction.

## Root causes and targeted fixes

The approved UI had copied network wrappers from before current main's dedicated server rooms.

- `src/multiplayer-menu.js`: its public Host button called browser-only `netHost`, bypassing current main's `netHostAuto`. Public hosting now uses the existing automatic dedicated-room selection, including cached room discovery, six-second server lookup, unavailable-server browser fallback, and remembered school-browser PeerJS fallback. Private/LAN hosts explicitly turn listing off and still call browser-only hosting.
- `src/room-access.js`: its replacement publication function dropped main's `ws` endpoint. Publication now carries the existing endpoint and uses it in the heartbeat signature. Private browser rooms retain publication suppression and late-response unlisting. Dedicated headless rooms always enter core admission directly, even if their browser profile retained a private-room UI preference, because no person is available there to approve requests. Dedicated room privacy controls are hidden; core capacity, version, leader and seat rules remain authoritative.
- `src/room-browser.js`: empty server rooms incorrectly displayed one driver because `0 || 1` produced one. Zero now remains zero and server rooms are identified. Successful refresh updates `ROOMS.at`, keeps complete endpoint metadata, and continues to call existing `netJoin(code)` for connection discovery. The UI's new idle Online route refreshes every 15 seconds, including after failed requests, matching main's directory cadence; no refresh runs during gameplay or a pending connection.

Reviewed `src/online-card.js`, `src/lan-card.js`, and `src/connection-controls.js`: no changes required. They retain actual original input IDs and handlers, existing connection cancellation, native code lookup, retry reset, explicit microphone permission, and keyboard/controller dispatch. No layout/CSS, simulation, transport framing, leader commands, input packets, physics, or gameplay changes were made in this subtask.

## Validation performed

- `node tests/ui-main-network.test.mjs` — PASS. Executes actual UI host action plus main selection, current registry lookup, publication and admission wrappers under local VM fixtures. Covers public dedicated hosting, private/LAN browser hosting, empty-server availability, no-server fallback, remembered blocked-WebSocket PeerJS route, endpoint discovery/publication, headless approval bypass, late privacy-response cleanup, zero-driver presentation, and existing join/retry dispatch. Fixture CPU run: 7.9 ms; this is not FPS or remote latency.
- `node tests/room-publication.test.mjs` — PASS. Existing private-publication and late-response privacy regression fixture.
- `node --check src/room-access.js`, `node --check src/room-browser.js`, `node --check src/multiplayer-menu.js` — PASS.

No build, browser suites, commits, pushes or deployments were performed by this subtask; the integration owner handles them serially against the combined artifact. These fixtures do not certify remote school-network reachability, real peers or server hardware.

The existing `tests/serverselection.test.mjs` and `tests/serverjoin.test.mjs` fixtures lack a `srvP2PRecent` stub required by current main. The integration owner supplied the missing normal-browser stub in both fixtures; both suites now pass without changing production code. The new fixture also checks the remembered PeerJS path.
