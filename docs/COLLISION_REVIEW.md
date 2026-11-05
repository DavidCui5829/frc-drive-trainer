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

Validation so far: serverjoin/serverlink/serverselection numerical regressions pass; existing robot contact, shape cache,
drivebase and fuel numerical tests pass. The new contact timeline/host-momentum test passes. Real workerd gateway text/binary/disconnect checks pass. The final three-scenario two-page collision regression and
serial existing browser checks must still pass before release. Do not treat intermediate collision measurements
or unasserted diagnostic browser runs as successful acceptance tests. All diagnostics are under
`work/collision-review-2026-11-05/`. Run browser tests serially with the managed runtime adapter described in the prior
GAMEPLAY_REGRESSION report. No other robot shooting/intake/graphics features are changed by this task.
