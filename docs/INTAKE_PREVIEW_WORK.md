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

Current intake branch: `codex/intake-plane-preview`. Consecutive comparisons are committed in `4b96fd5`.

The owner clarified that a universal intake is preferred: the same visible fuel must enter through the gap between
its extended intake and bumper/kicker, rather than disappear and be inserted in the hopper. Exact CAD wheel fitting
is unnecessary. The current implementation therefore uses one shared powered channel based on existing intake,
frame and hopper dimensions. It preserves each fuel object's position and velocity at capture, release and handoff.
It has no vertical-lift stage, no destination reservation and no generic CAD collision layer for stored fuel.

- `src/robot_intake.js`: small numeric channel and fuel-contact solver. Finite motor pull follows the opening;
  gravity, fuel contacts and side constraints remain active. Fuel outside the channel releases at its actual pose;
  it is not pulled back from outside. Earlier roller fitting and extra startup field generation were removed.
- `stepIntake` integrates at 2 ms, hands over as soon as fuel is inside valid hopper space, and prevents a second
  integration of that same ball in `stepHopper`. Loose field fuel can push waiting intake fuel. No per-step combined
  hopper/queue array allocation remains. Shooting, feeder, rate and aiming code stays on the accepted restoration.
- `tests/intakeflow.mjs`: built-in 5829 collects 61/61 and then fires 61/61; 9995 collects 54/54 and fires 54/54.
  All fuel remains accounted for, including physical spill/release. Maximum 4 ms intake movement is under 12 mm.
- `tests/fueltransfer.mjs`: zero capture/release jump, same-object handoff, bounded travel, packed contact pressure,
  capacity rejection, agitation and closed-hopper checks pass.
- `tests/importinterior.mjs`: real two-export 2910 import builds 338339 triangles / 3167388 bytes, keeps its prior
  .6787 x .666 m hopper / .155 m floor / .546 m rim, fills 55/55 and stays within its profile bounds. Maximum intake
  movement is under 12 mm; rear pickup is refused. The old assertion requiring every decorative CAD surface to
  collide with stored fuel was replaced: that rejected layer was the cause of the user-reported shooter regression.
- Full gameplay pickup diagnostics: real 2910 reaches 55 held; published 1706 profile on real Mirage CAD carries
  57 held + 3 intake fuel (capacity 60). Fuel is conserved and maximum movement is under 13 mm.
- Full shooting checks after the universal rewrite: 61/61, 54/54, 55/55, 60/60 and 73/73 drain, respectively, for
  5829, 9995, 2910, 1706 and the published 604 profile on template geometry; no feed remains and no page errors.
  Exact 604 CAD is still not local. `work/intake-plane/shoot-universal.log` records the outcomes.

Consecutive CAD comparisons:

- The original CAD remains the reference; each additional moved export adds mechanisms without deleting earlier
  ones or replacing edited roles, pivots, travel, direction or controls. Several files can be selected at once.
- Known groups are reused; independently moving subsets can become children (e.g. a hood on an earlier turret).
  Part ownership remains stable, and repeated poses do not duplicate subsystems. Failed files preserve prior work.
- Orientation changes preserve the accumulated mechanisms. Ownership masks are copied once and updated incrementally
  during merging, with UI yields between groups; whole-CAD ownership is not rebuilt for every incoming mechanism.
- `tests/poseaddition.test.mjs`, `tests/robotposemulti.mjs` (including a rest + three poses together), and the existing
  `tests/robotpose.mjs` pass. The real Mirage regression also passes: all six subsystems and the two turret/hood parent links are preserved.

Leaderboard hotfix (production, explicitly authorized without preview testing by the owner):

- Live rollback `3af251a` / build `84e54e08445d` still submitted revision 2 while the deployed API required revision 3.
  Reloading that rollback could never fix rejected scores.
- Isolated branch `codex/leaderboard-hotfix`, commit `1c95a2f58c80b5ba691f8b5f79b47dd052246de6`, changes only the
  match metric to own-alliance total and submission revision to 3, plus its regression test. It preserves that live
  rollback's intake/shooter behavior. Pushed to origin.
- Production Vercel `dpl_9kMxz8c3R5NnToP4vq6paZoYwmyc`, build `8e9d6dd72000`, is live on
  https://drive-trainer-5829.vercel.app/. Verified live HTML and version.json. Twenty other deployment files match
  the prior production hashes. `lbscore`, `update`, and Worker `cf.test.mjs` pass.
- This was an explicit exception for the leaderboard patch. The owner's earlier intake-preview testing request
  remains in effect for the physics update.

Next requested order: finish intake + consecutive imports, investigate online stability (loss/jitter, synchronization,
reconnects and connection failures), then deploy the complete tested update. Do not mistake the leaderboard-only
production artifact for a deployment of the unfinished intake/multiplayer branch.

Useful local scripts and logs are under `work/intake-plane/`; browser adapter is `work/use-system-chromium.mjs`.
Run browser tests serially. The old work scripts which refer to fitted rollers are obsolete; use `gameplay-2910.mjs`,
`gameplay-1706.mjs`, the `universal-*.log` logs and the current tests instead.

Combined release preparation (2026-11-02):

- Intake review: https://drive-trainer-5829-intake-review.vercel.app/ (`dpl_A5YtpmSf3ejTouHpPBH7js7H9MmV`, build
  `52080248b2d6`). It includes real 2910 and 1706 fixtures for review and is unranked. Those preview-only fixtures
  and loader changes are not part of the production branch. Both preview robots pass full collection/shooting.
- The owner's latest instruction is to investigate online stability after intake/imports and deploy everything.
  The combined release follows that instruction after regression checks; the earlier leaderboard exception remains
  separate from this release. Intake manual acceptance has not been reported, so do not claim it was approved.
- Online root causes, fixes, measured stress results and live-network limitations are recorded in
  `docs/MULTIPLAYER_FIX_CHECKPOINT.md`. Logs are under `work/intake-plane/`. Native WebRTC policy was not bypassed.

Follow-up after the owner tested intake flow (2026-11-02):

- The owner reports improved flow and requests intake roller surface speed >= 2x maximum drivetrain speed. The
  old channel was capped at 2.5 m/s and the slapdown surface at 3 m/s. Both now use 2 x the current driver's
  configured `speedAt12` (10.6 m/s at stock 5.3). Current velocity, battery sag and half-speed controls do not reduce
  that target. Traction remains finite; capture/handoff remain continuous. `intakespeed` covers 4/5.3/6.5 settings,
  50/100% limiters, stopped robots and separate player contexts. Continuity limits now use speed x step duration.
- The new screenshot confirms stored 2910 fuel overlapped its fixed shooter. Its measured frame box includes that
  equipment. A cached hopper-facing rear boundary sampled from the existing chassis field now excludes its solid
  shooter surfaces; horizontal floor/roof surfaces do not replace the editable hopper planes. The feed selector
  reaches the actual boundary instead of demanding that fuel first enter the shooter. No generic decorative-CAD
  stored-fuel solver was restored. Preloads skip occupied shooter space too.
- Imported shooters now calibrate absolute hood zero/backspin for the requested scoring range while retaining hood
  travel. Inherited template angles could not produce descending closest shots; excessive backspin also folded the
  high-speed table's range and invalidated its binary search. Tables keep their lowest-energy increasing-range
  branch. Calibration checks front-wall clearance with speed/angle scatter and a solution at the far endpoint.
- Flywheel recovery is tuned to the requested load/rate, and every imported release checks recovery instead of
  letting a full-hopper latch launch under-speed fuel. Import turret solutions also account for muzzle offset.
  Closest/farthest distances are robot-centre to hub-centre; outside that range the controller explains why it holds.
  Impossible requested ranges produce a clear import/save error rather than a silently ineffective setting.
- Calibration runs in a cached worker using the same numeric trajectory functions as gameplay. Fresh saves and
  values-only edits await it; test-drive entry awaits model/calibration readiness. Drive-base-only imports skip it.
  This tunes the simulator; CAD alone does not identify real hardware motor/hood calibration.
- Fresh real two-export 2910 build: original .6787 x .666 / .155 floor / .546 rim preserved; 49 naturally stored fuel
  plus 5 waiting on the intake, with physical releases conserved. Six shooter-blocking probes and stored-fuel
  clearance assertions pass. Every one of those 49 stored fuel scores on its first shot at 1.2, 2.5 and 4.8 m; an
  8-fuel closest-shot load also scores 8/8. Each load drains completely. These are actual field flight/sensor checks,
  not a success flag or an empty-hopper-only check. The 55 configured capacity was not relabeled as 55 collected.
- A cold background recalibration takes ~150 ms; maximum main-thread timer gap ~34 ms in the headless check. Browser
  timing is not a guarantee of FPS on other machines. Sustained built-in intake/shooting, transfer continuity,
  all-five-profile loaded shooting, robot editor/save/reload/submit, slow multiplayer custom-robot join, core CAD,
  range physics and runner checks pass. Exact 604 CAD remains unavailable; its published profile uses template CAD.
- Production is still held for the requested preview check. Previous automatic review refused the direct main push
  before manual acceptance; do not bypass it by another deployment route. The owner accepted improved intake flow
  but has since requested these speed, collision and shooter changes, which need an updated review artifact.
- The owner clarified that every update should include optimization, with **no extra hosting/service costs and no
  sacrifice of existing game functionality or quality**. This is now recorded in CLAUDE.md. The current work uses
  cached data and a browser worker; it adds no paid infrastructure and does not reduce graphics options, fuel count,
  collision fidelity or drivetrain/other existing features as a performance shortcut.
- Multiplayer integration also canonicalizes custom-shooter calibration before computing the shared model identity.
  Runtime room profiles now deep-copy the verified manifest profile, so tuning or net geometry cannot mutate an
  already-hashed asset and break later model transfers. The browser regression explicitly mutates nested runtime
  values and verifies the manifest remains unchanged. Protocol revision 7 requires both sides to reload for the
  combined imported-shooter/collision update. This is still one peer connection and the same free infrastructure.
