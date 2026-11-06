# Approved UI integration: API review

Reviewed on 2026-11-06 while merging approved UI `548cdce` into latest main `5af1214` in `codex/integrate-approved-ui`. The user's latest instruction authorizes integration into main. No production service writes, build, browser run, commit, push, or deployment were performed by this API review.

## Conflict decisions

`cf/worker.js` had three overlapping room changes. Each was combined rather than choosing either entire version:

- Retain main's `ws` schema migration, server address allowlist, server discovery, zero-driver server listings, public room relay, ownership checks, body limits, TTL, rate limits, JSON headers, and other APIs.
- Add UI's `privacy` schema migration, default public behavior for older rooms, private directory suppression, and owner-authorized unlisting. Public registrations store both `privacy` and `ws`.
- Keep private registrations out of storage. Making an owned public room private deletes its directory row; another owner cannot hide it. Private admission remains the browser's known-code path, outside these API handlers.
- Prevent old private database rows with a server address from being relayed through `/api/room-link`. Public relay headers and `redirect: 'manual'` are unchanged.

The Worker leaderboard keeps the approved UI's DS-only eligibility for solo and team boards. Main already required DS for solo scores; its previous team exemption was removed by the approved UI policy. Match scoring-version checks, own-alliance scores, per-robot rankings, recording access, and owner log safeguards remain intact.

The Vercel room handler keeps its existing Blob format compatibility, ownership, TTL and cache behavior while accepting new privacy metadata. Six-part legacy paths remain public; seven-part private legacy paths are hidden. New private registrations do not write blobs. `deploy/api/lb.js` has only a comment change versus main; its existing DS-only check remains.

The auto-merged `tests/cf.test.mjs` incorrectly expected Chase submissions to succeed. Those expectations now require HTTP 400 for both match and drill submissions, matching the actual approved policy.

## Verification

All commands below passed under Node `v24.19.0`:

| Command | Verified behavior |
| --- | --- |
| `node tests/rooms-private-api.mjs` | Actual Worker with in-memory SQLite: migrate an existing main room table without losing `ws`; both schema columns; empty server discovery; invalid address stripping; relay URL, upgrade header and redirect policy; private no-store/unlist; ownership; hidden private metadata and relay prevention |
| `node tests/cf-lb-camera.mjs` | Actual Worker with SQLite: DS accepted, Chase/overhead/missing/unknown views refused; solo and team eligibility; old solo scoring page refused |
| `node tests/api/rooms-private.test.cjs` | Actual Vercel handler with mocked Blob: legacy/public/private behavior, no private writes, owner-only unlisting and deletion |
| `node tests/api/rooms.test.cjs` | Existing Vercel room registration, refresh, ownership, TTL cleanup and listing-cache checks |
| `node tests/api/lb.test.cjs` | Existing Vercel rankings, top-ten recording upload/read/pruning, owner log/view access, cleaned settings, listing cache, and DS-only camera matrix |
| `node tests/api/admin.test.cjs` | Existing owner-page access rules and no-store policy |
| `node tests/api/turn.test.cjs` | Existing TURN providers, login caching, fallback and request methods using mocked upstreams |
| `node tests/local-rooms.mjs` | Actual Worker through local adapter and loopback HTTP: privacy, ownership, TTL, validation, streaming body limits, unavailable-runtime response and static fallback |

The HTTP fixture initially encountered the sandbox's `listen EPERM`; its rerun with local listening permission passed. All storage stayed ephemeral or mocked, and upstream relay/TURN calls were intercepted.

`git diff --check` passed for the owned API/test files. The Worker diff against `5af1214` is confined to room privacy/schema compatibility and the approved team DS policy; server discovery, public relay implementation and the other APIs retain main's implementation.

The full Wrangler `tests/cf.test.mjs` suite was not run here because this subtask was instructed not to build; it requires generated `dist/cf` assets. Its corrected expectations should be exercised by the parent integration checks. No result here establishes production deployment, real cross-network connectivity, or gameplay physics behavior.
