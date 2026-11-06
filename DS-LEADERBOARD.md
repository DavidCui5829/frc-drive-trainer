# Driver Station leaderboard policy — November5,2026

Owner requests DS view only. This supersedes Luq's earlier Chase-eligible update. Delivery remains the UI branch and a
Vercel preview; no production or main deployment is authorized.

Client: `src/sim_src.html` now qualifies only DS across the full match/drill duration. Returning from Chase/Overhead
cannot restore an attempt. `lbSubmit` also blocks direct/cached submission outside DS and verifies match history.
Host team submission checks the host's DS history. Pending drill bests from the old unversioned cache are retained in
localStorage but never loaded as newly DS-qualified bests; a separate DS-only cache records future eligible attempts.
Existing uploaded scores, personal-best data, camera controls and replay camera choices are not deleted or changed.
Both setup and leaderboard guidance now say DS only.

Both API handlers reject Chase, Overhead, missing and unknown views. The Cloudflare handler applies this to2v0/3v0
payloads too; existing team names/robots/scoring rules stay intact. Camera metadata remains client-reported; this does
not add authoritative verification of every remote player's camera.

Tests passed:
- `tests/api/lb.test.cjs`: DS accepted; all five non-DS camera variants refused; existing replay/privacy/best-score checks.
- `tests/cf-lb-camera.mjs`: actual Worker handler + in-memory D1; DS match/drill acceptance, non-DS refusal, old match-page
 refusal,2v0/3v0 DS acceptance and non-DS refusal. No external requests or production database writes.
- `tests/lbview.mjs dist`: actual built client with mocked leaderboard; DS match and drill posts, Chase-only and mixed
 Chase/DS refusal, Overhead/DS refusal, direct/cached guards, old-cache provenance, a fresh later DS attempt, per-robot
 tabs and podium rows. Zero page errors.100,000 eligibility checks measured1.2ms CPU, not gameplay FPS.
- `tests/lbview.mjs dist/vercel --copy-only`: actual hosted-output copy checked.
- `tests/multiplayer-scope.mjs`: exact allowlisted camera/leaderboard source changes only; all protected robot/editor
 modules match the branch baseline. The first sandbox-only invocation failed with a child-git EPERM; a read-only
 rerun with environment network permission passed. No assertion was weakened.
- Build and JS/module syntax validation pass; final diff check/review pass.

The focused source-scope fixture now describes this explicitly authorized DS policy. Other gameplay is unchanged.
The preview forwards APIs to existing production as before; changed backend handlers are saved on the branch and tested
locally, not published to production by this preview. Future production release must include the matching backend.
