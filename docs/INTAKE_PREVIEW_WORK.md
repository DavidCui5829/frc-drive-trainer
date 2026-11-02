# Intake correction after shooter review — work in progress

The owner requires a temporary Vercel preview and manual testing before any production update. This overrides the
older automatic-deploy instruction for these changes. Do not push main or promote a deployment without acceptance.

The owner tested and accepted the shooting restoration on 2026-11-02, then requested intake work only. Preserve its
pre-update firing, feeder and stored-fuel behavior. The new generic CAD-distance contacts for stored fuel caused the
shooting regression. Removing those contacts and restoring the previous preload and slapdown logic fixes that root
cause; changing fire rates or aiming tables is not the solution.

Accepted shooting preview:

- Branch `codex/shooter-restoration-preview`, commit `00a799dc6d504a965486638d26c35130c30379df`.
- Vercel `dpl_7EaaPMtCUZaERteComybgcqqFpB5`, build `9e46bcf53cd5`, Preview environment.
- https://drive-trainer-5829-p3vtbqfnc-davidcuizhh1-2945s-projects.vercel.app/
- Intake rewrite is **not** included in that preview. It must not be represented as an intake fix.
- Full loaded-hopper browser checks drain 61/61 (5829), 54/54 (9995), 55/55 (2910), 60/60 (1706 with net), and
  73/73 for the published 604 profile on template geometry. Exact 604 CAD is not local; the owner will check it.
  Current and pre-update reference tests have zero fuel remaining and closely matching firing rates. Artifacts:
  `work/intake-plane/shoot-all.jsonl`, `shoot-preview.jsonl`. The robot editor's regression now requires its entire
  16-ball preload to fire, not merely a positive shot count.

Current intake branch: `codex/intake-plane-preview`, rooted at main `2dab2b9`. Not a release candidate yet.

- `robot_intake.js` fits circles to connected CAD parts (including half-shells and segmented wheels), rejects flat
  plates, and derives the entrance normal from the upper roller and lower kicker/bar axes. Runtime transforms follow
  actual mechanism nodes. Imported legacy models get this metadata locally in the worker.
- Replaces the vertical lift / horizontal run with gravity and roller contact/friction. There is no `cadIntakePort`
  wall exception or `intakeEntry` enlarged container. The same ball keeps its position and velocity at handoff.
- CAD distance contacts apply to intake fuel only. Stored-fuel/feeder physics stays on the accepted restoration.
- Actual 2910 identifies upper axis (0.6104, 0.1669), radius 0.0270 m, and lower axis (0.4832, 0.0483), radius
  0.0175 m. Entry normal is approximately (-0.682, +0.731) in forward/up coordinates. One-ball capture reaches the
  hopper in about 0.14 s without crossing its front wall. A sustained stationary check captures all 55 fuel, storing
  51–52 with 3–4 at the rollers. Conservation holds; the maximum 4 ms movement is still just over the old 25 mm bound
  (25.5 mm after 2 ms substeps), so the continuity assertion still fails. Investigate, do not weaken it to pass.
- Built-in 5829 has a detected pair. Built-in 9995 does **not** yet have a valid detected pair; its simplified CAD
  lacks an identifiable lower ground-contact roller. Do not publish this branch with that intake disabled.
- Rebuilt real Mirage/1706 fixture is available at `work/intake-plane/1706-fixture.glb`, with its generated profile
  beside it. Tests should also use the exact published profile from `work/intake-plane/published-profiles.json`.

Useful local scripts/artifacts are under `work/intake-plane/` (not committed): `oneball-cached.mjs`,
`sustained-cached.mjs`, `throat-builtins.mjs`, `throat-cached.mjs`, `build-mirage.mjs`, and side-view screenshots.
The existing `tests/intakeflow`, `fueltransfer`, and `importinterior` still assume the old guided path and must be
updated to exercise actual roller contact and wall clearance. Keep their conservation/capacity/continuity coverage.
Run browser tests serially using the local Chromium adapter `work/use-system-chromium.mjs`.
