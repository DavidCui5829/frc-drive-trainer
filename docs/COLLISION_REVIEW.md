# Online collision and server-connection review — November 5, 2026

Work in progress on `codex/collision-stability`, based on production `a0af77f` (v1.336). No deployment yet.

Owner reports online bouncing/spinning and a friend unable to join ENPG from Vercel. School Wi-Fi and a hotspot both
failed with the old message claiming the server might have closed. The owner's direct `/status` still shows ENPG;
the canonical Vercel API also listed it. This does not establish the friend's exact transport failure.

Confirmed issues being addressed:

- Unknown server codes used stale room lists; failed initial list discovery could recurse forever. New join lookup has
  a six-second deadline, a single P2P fallback for unlisted rooms, and cancellation/late-response guards.
- Server WebSocket connection had one direct tunnel route and a misleading pre-open failure message. It now tries the
  direct connection then existing first-party site gateways, with finite six-second attempts and socket cleanup.
  `/api/room-link` forwards native upgrades only to a live registered, validated quick tunnel. No per-message JS relay,
  paid service, arbitrary upstream destination, or new dependency is added.
- Two-page loss/jitter regression reproduced client braking and oscillating angular velocity during host-stable pushing.
  Client contacts used delayed rendered remotes as infinite-mass walls. Correction projects solid contacts against recent authoritative poses while only the server exchanges collision
  momentum. Speculative finite-mass impulses were also tested but still repeated an out-of-date collision; they were
  removed. The contact poses are distinct from the buffered robot/fuel render timeline.
- Reconciliation shifted historical positions but left historical velocities unchanged, repeatedly applying a snapshot's
  old velocity error. Reconciliation now shifts both frames consistently.

- Full room-protocol regression caught slow-start input latency persisting after the connection improved. The delay
  recovered at only 2 ms/second and queued packets kept old future timestamps. Bound the extra margin to 150 ms above
  the observed fastest trip (preserving page clock offsets) and retime pending controls when the schedule changes.
  A new numerical test failed before this fix and passes after it; the unchanged room-protocol neutral-controls
  assertion also passes after the fix.

Validation so far: thirteen numerical/Worker checks pass, including real workerd text/binary/disconnect forwarding.
Integrated host/extended-hopper contacts, robot/fuel timeline, historical velocity correction and fuel/replay handling
pass. The initial network test failure was investigated and fixed, not waived. Its rerun reports 215 matching fuel
snapshots, 55 dropped packets, zero sampled remote freezes and neutral controls/reconnect cleanup passing. The
three-scenario collision check passed before the input-schedule fix and is being rerun along with the real dedicated
server integration before release. Hot-path benchmark: 25,000 six-robot prediction passes, median of seven samples,
111.04 ms before versus 102.19 ms after (about 8% less CPU); this is not a rendered FPS claim.

All diagnostics are under `work/collision-review-2026-11-05/`. Run browser tests serially with the managed runtime adapter
described in GAMEPLAY_REGRESSION. No robot shooting/intake/graphics features or extra paid services are added or removed.
Do not treat intermediate diagnostic runs as final release acceptance. The friend's actual device/connection has not
been retested with these changes, and native PeerJS/STUN/TURN still cannot be validated in this environment.
