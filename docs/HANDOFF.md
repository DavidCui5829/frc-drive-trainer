# Handoff: open work on the drive trainer (2026-11-03)

For whoever picks this up next (person or AI). Read `CLAUDE.md` and `docs/DEVELOPMENT_STANDARDS.md` first. All of the
sim is `src/sim_src.html`; `python3 build.py` writes `dist/`. Browser tests in `tests/` run one at a time
(`node tests/<name>.mjs dist`); the full run is `bash tests/run_all.sh` (about 2 hours with SwiftShader).

## Branches and sites

| What | Where |
|---|---|
| Work branch (everything below, merged with `main` at `357e719`) | `codex/intake-plane-preview` |
| Review branch = work branch + preview robots p1706 / p2910 (`robots/p*/`) | `codex/intake-review-preview` |
| Review site (Vercel, needs the owner's Vercel login) | https://drive-trainer-5829-intake-review.vercel.app |
| Main sites, **not yet updated** with this work | Cloudflare (push to `main`), https://drive-trainer-5829.vercel.app |

### Deploying to the main sites (not done yet)

1. Finish the open item "hopper churn vs fill speed" below (uncommitted in the work tree when this was written).
2. `bash tests/run_all.sh` on the work branch. The last partial run (18 tests) had no failures. Known failures that
   predate this work: `hood.mjs` (9995 raised hood stops 7 cm into the trench bar, limit 3.5), `trench9995.mjs`,
   `onlineauto.mjs` (5829 hopper pushes it off the hub at match start), `netstable.mjs` (unreliable here),
   `robot2910.mjs` ("hopper must hold 55, got 46": the CAD hopper really fits ~45, see below).
3. Merge `codex/intake-plane-preview` into `main` **without** `robots/p1706` and `robots/p2910` (preview only) and push:
   Cloudflare deploys itself.
4. `python3 build.py`, then from `dist/vercel-cf`: `npx vercel deploy --prod` (project `drive-trainer-5829`), and check
   https://drive-trainer-5829.vercel.app/version.json equals `dist/vercel-cf/version.json`.

## Done on the work branch (tested)

- Trench/bump: robot high-centred on the bump crest next to the trench now gets off (`terrainSolve`, `bellyT`).
- Lighting: washed-out look reverted; only round field parts get smooth normals (`fieldNormals`).
- Intake: fuel is taken across the full roller width (`intakeCapture`; `tests/intakecapture.mjs`, 42/42 per robot);
  fuel stuck against a full hopper stays in the intake when the driver lets go (no drop); at most two rows back up.
- Agitation (slapdown coming in) resists a full pile and stops where the fuel would not fit (`stepMech`, `armLoadS`).
- Imported hoppers collide with their own CAD (frame, inclined feeder floor, panels, sliding hopper part) and the floor
  follows the CAD floor (`hopperCADContact`, `cadFloorAt`).
- Shooter exit, width and lanes found from CAD for any imported robot (`RobotCAD.shooterGap` in `src/robot_cad.js`,
  used by the editor). 2910: (-0.164, 0.499) vs owner-tuned (-0.160, 0.505); 0.596 m wide = 4 lanes.
- Chassis aim while shooting on the move follows a smoothed lead point (`autoAlignReq`): no more wagging.
- Online name tags over other drivers (`nameUiFrame`; Settings > Display > Name tags online).
- Already earlier: referee flags/pin count, game-manual fixes (`docs/GAME_MANUAL_REVIEW.md`), 5-wide outpost dump,
  full-width outtake, loader fixes, multiplayer smoothing.

## Open items

1. **Hopper churn vs fill speed (in progress).** Owner: "fuels are bouncing around in the hopper when holding intake;
   the force should only be applied at the entrance". Changes made (in `src/sim_src.html`, `src/robot_intake.js`):
   hand-in speed capped at 2 m/s, intake fuel meets the hopper pile with a heavy/damped contact (`fuelContact(..,pile)`),
   floor belt while intaking only within 0.22 m of the entrance. Result: mean hopper fuel speed while intaking
   0.27-0.46 -> 0.15-0.26 m/s, p95 max 2.7-7.5 -> 1.6-1.9 m/s; **but** fill in 3 s dropped (1706 65 -> 46, 5829
   61 -> 55, 2910 42 -> 36) because fuel backs up at the entrance. Next: let the entrance push the pile back (a gentle
   push on the hopper fuel touching the entrance region, not the whole floor), then re-run `intakeflow`,
   `intakerelease`, `intakecapture` and the churn probe until fill is back and churn stays low.
2. **2910 capacity.** Its setting is 55 (binder: holds 50+), the sim's CAD hopper fits ~44-45 plus up to two rows
   waiting in the intake. Either measure capacity from the CAD in the import editor (pack a lattice of fuel into the
   CAD free space) and default the setting to it, or find the missing volume (e.g. fuel squeeze: foam fuel packs denser
   than rigid spheres).
3. **1706 inconsistent fire rate (bps).** Owner wants the fire rate found/streamlined automatically. Not investigated
   yet. Look at the feed: `RP.dump.lanes` / `hopPickLane`, `RS.laneT` timers and `SH.rate` (`stepShooter`, ~line 2040),
   and whether lanes starve because fuel cannot reach the lane mouths (CAD contacts, `storageRear`). Measure shots per
   0.25 s over a full hopper; the 2910 binder says 30+ bps sustained (34 max) for comparison.
4. **Import streamlining.** Owner wants every spec found from CAD automatically and checked against the 2910 tech binder
   (`2910 Tech Binder 2026 Reblitz` PDF the owner uploaded): shooter 4" drum + 1.5" hood rollers (matches), 4 fuel
   wide (matches), intake 4 fuel at once, feeder 15 degree incline (matches the CAD floor), hopper 50+ fuel (sim ~45).
   Still template-derived for imports: fire rate, capacity, intake rate.
5. Pre-existing test failures listed above.
