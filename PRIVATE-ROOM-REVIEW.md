# Private rooms and the public directory — November5,2026

The owner's current rule is explicit: a private room is never listed and is hosted by the browser. This supersedes
this UI branch's earlier private-directory/Ask-to-join listing behavior. Known-code joins still use host approval.

Changes:
- Both rooms API GET paths omit legacy private registrations before returning names/codes/counts. Private POSTs are
  authorized unlist requests, not stored listings. Public registration, default/legacy public paths, owner keys,
  collision guards, stale expiry and removal remain intact.
- The UI defensively filters private records returned by older APIs, including the detailed legacy room list, public
  count and pagination. There is no Private rooms group or misleading empty-private-directory copy.
- Browser private hosts never publish a directory heartbeat. Switching private removes an existing registration; a
  late successful public heartbeat is also removed. The listing toggle becomes unchecked/disabled with a truthful
  share-the-code hint. No private-host metadata is sent to directory POSTs.
- Host approval, denial, timeout, capacity/match/session rechecks and robot-sharing guards are unchanged. Private-code
  admission is independent of directory registration.

Validation performed by the subtask agent (no browser runs, no external services):
- tests/api/rooms-private.test.cjs: actual Vercel handler with Blob fixture; public defaults/legacy, suppression of old
  private rows, private no-store, public-to-private unlist, ownership protection, removal, no private metadata/keys.
- tests/rooms-private-api.mjs: actual Worker + real in-memory SQLite; schema migration, legacy private suppression,
  private no-store/unlist, public defaults, owner collision/removal and metadata protections.
- tests/api/rooms.test.cjs: existing public registration/refresh/expiry/delete/cache tests pass.
- tests/local-rooms.mjs: actual Worker/preview adapter including HTTP streaming/body limits, TTL, privacy, independent
  memory, unavailable adapter and static fallback pass.100 warm reads measured13.9ms local CPU, not network latency.
- tests/room-publication.test.mjs: exact shipped roomsPublish function in a VM; private no-publication, existing unlist,
  public heartbeat, late-public-response privacy race and unlisted preference pass.
- tests/cf-lb-camera.mjs: prior DS-only leaderboard rules still pass after Worker edits.
- Syntax checks and git diff --check pass. Parent ran the changed browser room/layout suites serially after the combined build: rooms-ui, menu-polish and
  multiplayer-review all passed. Known-code approval coverage remains; only obsolete private-directory expectations changed.

Preexisting branch limitation: its protected netHost implementation always creates a browser PeerJS host. It does
not contain main's later public dedicated-server host-selection/fallback implementation. Thus private hosting stays
browser-hosted here, but the broader public server-room/operator workflow must not be advertised as verified by this
UI preview. Do not insert fake server status. Matching backend changes are saved on the UI branch; production is not
being deployed by this preview-only task.
