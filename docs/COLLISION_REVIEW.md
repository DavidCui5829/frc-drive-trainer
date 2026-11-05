# Online collision and server-connection review — November 5, 2026

Scoped code and automated acceptance are complete on `codex/collision-stability`, based on production `a0af77f`
(v1.336). Direct production release target: v1.339. No preview or additional paid service is required.

The owner reported online bouncing/spinning and a friend unable to join ENPG from Vercel. School Wi-Fi and a hotspot
both failed before the server WebSocket opened. ENPG remained listed and the owner could open its status page. This
establishes a failed route, not the precise cause on the friend's device.

## Changes and root causes

- Local collision prediction used delayed rendered remotes as infinite-mass walls, then received the server's collision
  correction too. It now projects solid contacts against recent server motion; only the server exchanges momentum.
  Buffered remote rendering and loose fuel retain their shared timeline. Geometry, mass, friction and restitution in
  authoritative collision physics are preserved.
- Historical positions were shifted during reconciliation but historical velocities were not. The same old velocity
  error could be applied again every render. Both position and velocity frames now shift consistently.
- Revised extrapolation after a head-on impact could jump a contact surface by a packet interval. Small revisions now
  converge over 30 ms; respawns and long pauses remain discontinuities. A cached plain collision descriptor avoids
  prototype-chain lookups and per-physics-step allocations. Dynamic appendage geometry refreshes after updateApp.
- A slow startup packet could lock subsequent controls behind a large delay, recovered at only 2 ms/second. The extra
  buffer is now bounded to 150 ms above the observed fastest trip, preserving clock offsets. Pending packets are retimed
  together so an old future timestamp cannot block newer ready controls.
- Unknown server codes now get one fresh registry lookup with a six-second deadline, cancellation guards and exactly
  one private/P2P fallback. Stale lists and failed initial fetches no longer choose the wrong path or recurse forever.
- Server-room joins try the direct tunnel, the current site's room gateway and the existing Pages gateway, with six-second
  connection attempts, deduplicated routes and cleanup. Failure messages distinguish an unavailable connection from a
  proven room closure. `/api/room-link` resolves only live registered tunnels, rejects arbitrary destinations and redirects,
  and forwards the native upgrade without JS handling every frame or forwarding client cookies/authorization.

Runtime files: `src/sim_src.html`, `cf/worker.js`. Driver-facing notes: `src/changelog.json`, `server/README.md`.
Regression coverage: new netcontacts/netinputbuffer/serverjoin/serverlink/cfroomlink/netcollisions tests, strengthened
netinteractions and serverroom checks, and standard-runner entries. No new dependency, paid service, graphics reduction
or gameplay feature removal was introduced. The running server installation needs no update for the new gateway;
its existing empty-room refresh loads new site builds.

## Validation

All **19 unique targeted checks pass**. [The ledger](collision-results-2026-11-05.json) retains initial failures and final
results, rather than hiding failed runs. Browser checks were serial, with the optional managed runtime adapter.

- Numerical: robot contacts/momentum, contact cache, contact prediction/continuity, drivebase, fuel, ICE setup,
  interpolation, host server selection, join discovery, connection fallback, input scheduling and Worker API edges.
- Real workerd/D1: native WebSocket upgrades, text and binary forwarding, an actual network client handshake, close
  propagation, stale/missing rooms, destination validation and credential isolation.
- Browser integration: host and extended-hopper contacts; aligned robot/fuel rendering, ownership and historical velocity
  corrections; room loss/jitter/reordering, neutral inputs and reconnect; fuel bounces/catches/replay seek; real local
  dedicated rooms, leadership, match lifecycle and joining after an intentionally failed first connection.
- Two-page contact scenarios: centred pushing, offset pushing and opposing drivers, with dropped packets, jitter and
  reordering. Final contact reports are in the ledger. Centred host contacts do not spin. The joining driver receives
  the host's final yaw/position; steady pushing does not reverse by more than the 2 cm regression bound. The normalized
  contact-motion limit remains 8 cm per 60 Hz interval; it was not relaxed to accept the head-on jolt.

The first broader networking run failed its existing neutral-input assertion. A new numerical regression reproduced
slow-start delay retention, then passed after the input-buffer fix. The unchanged network check subsequently passed:
215 matching fuel snapshots, 55 dropped packets, zero sampled remote freezes, neutral controls and reconnect cleanup.
Head-on testing caught the additional extrapolation discontinuity; the final implementation passes the original motion
bound. Diagnostic/harness failures and abandoned candidates are retained under the work folder, not shipped.

Performance: 25,000 six-robot prediction passes, median of seven alternating samples: 55.50 ms baseline and 58.11 ms final
in the final idle-host microbenchmark. That is about 0.10 ms extra CPU per 1,000 passes; it is not a rendered FPS result.
Earlier busy-host timings are not used to claim an FPS improvement. Cached descriptors remove prototype traversal from
this hot path; all authoritative collision components and iterations remain intact. Gameplay responsiveness improves by
removing extra impulses and stale control delays, without claiming the physics update itself became faster.

## Release verification and limits

After release, the commit/build, Vercel production state and Cloudflare provider checks are recorded in
`work/collision-review-2026-11-05/production-release-state.json`. The local build output is `dist/vercel-cf`; the canonical
Vercel version must match it. Main pushes deploy Cloudflare Worker and Pages automatically. If the work folder is not
available to the next assistant, verify main's provider checks and live version before redeploying.

The friend's actual browser/network has not been retested with these changes. Both players should reload the deployed
trainer, refresh its room list and retry; empty server rooms may receive a new code after their automatic update.
Native PeerJS/STUN/TURN and direct production HTTP/WebSocket probes remain blocked by the execution environment.
Production HTTP/build verification uses the connected provider tools; real transport acceptance here uses local
WebSocket/Worker servers. This review does not claim every network or every possible physics interaction is proven.
