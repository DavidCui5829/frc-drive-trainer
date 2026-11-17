# Netcode rewrite: rollback (started 2026-11-16)

**Latest branch checkpoint (2026-11-17):** an independent experimental full-room rollback
mode, confirmed state recovery and blocky shadows are implemented on
`codex/frs-netcode-integration`. It remains off by default and is not deployed. The stage
plan below predates that implementation; use the [Claude handoff](CLAUDE_NETCODE_HANDOFF_2026-11-17.md)
for current behavior, measured results and outstanding tests.

The owner asked for FRS-style netcode. Today one browser (the host) runs the match and everyone else sees a delayed copy with
prediction on top (`docs/ONLINE_MULTIPLAYER.md`). FRS runs the same simulation on every computer and sends only controls; a
late control makes that computer rewind a few frames and re-run them. This file is the plan and the record of what is done.
The current mode stays the default until the new one is measured better; the new one arrives behind a setting.

## What rollback needs, and where we are

| Need | State |
| --- | --- |
| The whole match state can be saved and restored exactly | **Single player and fixed room rosters tested.** `simSave()` / `simLoad()`; live robot/hopper references preserved |
| Same state + same controls = same result, bit for bit, on one computer | **Done (stage 1).** `tests/determinism.mjs` |
| The same on two different computers (browsers, CPUs) | Not yet. Risk: `Math.sin/cos/atan2/exp/pow/hypot` may differ in the last bit between engines (FRS ships its own math for this). Stage 3 |
| Every lazily built table exists before the match starts | Not yet. Found in stage 1: the first shot of a page builds shot tables, and a run before and after that differ. Stage 2 |
| Re-running N frames fits in one frame | Measured, stage 1: 5 s of match with 456 fuel takes 1.04 s here (no GPU), so 100 ms of rewind costs ~21 ms. Too slow for the full field every frame: stage 4 limits what is re-run |
| Recover lost control transitions before their host deadline | **Done on the integration branch:** numbered history, original timestamps, snapshot acknowledgements, bounded queues |
| Controls relayed with a shared frame number; input delay; late-input rewind | Still required for full input-only rollback. Current online path remains host authoritative |
| Desync detection (state checksums) and recovery (resend state) | Stage 3 |

## Stage 1 (done 2026-11-16): save, restore, repeat

- Finding: the sim did not repeat itself. The same start and controls twice in one page ended 1 m apart, because there was no
  full reset or snapshot (wheel angles, mechanism state and so on carried over).
- `simSave()` copies everything the physics reads: robot, mechanisms, battery, stick, match and score, human players, referee,
  hub lane queues and timers, every fuel, the fuel contact grid's working lists, the clocks and the seeded random number.
  Shared references are kept (a fuel in the hopper is the same object in both lists). Meshes and the DOM are not state.
- `simLoad()` puts it back into the live objects.
- Measured (`tests/determinism.mjs`, 5 s scripted drive, intake and shooting): after `simLoad`, the re-run matches bit for bit:
  robot pose, speeds, module angles, battery, and all 456 fuel (0 numbers differ). Save 0.5 ms, restore 0.5 ms.
- Not covered yet: rooms (one context per driver, `SPLIT`), the AI defender, `Math.random` (the test seeds it; 51 call sites
  in the page, 9 in simulation code: shooter spread, human player, feeder) and wall-clock time in the simulation (none found
  in the stepping functions).

## Stage 2: two pages, robots only

1. One seeded random generator for simulation code, saved with the state (replace the 9 `Math.random` calls).
2. Warm every lazy table before the match (shot solutions, imported-shooter tuning), the same way on every page.
3. `simSave` / `simLoad` for rooms: every driver's context.
4. Lockstep core: fixed 4 ms simulation ticks numbered from the match start; each page sends its controls stamped with a tick,
   applies its own after a small input delay (2-3 frames), predicts the others' as "same as last", and on a late or different
   control rewinds to that tick and re-runs. Robots only; fuel still from the host.
5. Test with two browsers under delay, loss and jitter: positions equal on both pages at the same tick.

### Integration branch, 2026-11-16

`codex/frs-netcode-integration`, based on `b4022ed`. GitHub only, not deployed.

- Fixed a stage 1 reference bug: `simLoad` cloned `fuel.own` into a detached hopper.
  Restores now bind saved root objects to the live objects **before** cloning any
  child. Held/feed/intake fuel and fuel-grid lists retain the correct shared fuel
  references. Set contents and ArrayBuffers are cloned too.
- Snapshots include every room driver's player, mechanisms, battery and stick.
  They reject changed robot/seat layouts before mutating any state. Connection,
  input-delivery and rendering state are deliberately outside the physics save.
  These remain in-memory snapshots, not a network serialization format.
- Physical randomness (shooting, feed timing, intake, human players, hub exits and
  shift tiebreak) uses its own saved integer PRNG. Drawing, audio and room IDs do
  not advance it. Distributions and physics constants are unchanged.
- `tests/netroomstate.mjs` runs actual two-robot room physics, carried and loose
  fuel, steering and 16 shots. Cold/warm runs and a mid-match rewind agree exactly;
  a second isolated Chromium page produces the same trace hash. This is **same
  browser/CPU** evidence, not proof of Chrome/Firefox/Safari equivalence. The
  scripted test does not implement input relay or late-input rollback.
- `NetInputs.Journal` sends at most 12 numbered control samples (one second of
  history), retaining their original timestamps. Snapshot acknowledgements prune
  them. The host inserts recovered entries in sequence order instead of dropping
  every entry older than the newest queued one. Already applied older controls
  never reactivate an old stick/button. History can repair loss while a control
  is still inside the playout buffer; it **cannot** undo an input that arrived
  after physics already used a newer one. That requires the shared-tick rollback
  scheduler in steps 4–5 above. No artificial extra input delay was added.
- Joiner drivetrain prediction carries fractional 0.25 ms tick time, as the host
  already did. At 144 Hz, rounding every frame previously ran 4,032 ticks/sec
  instead of 4,000. The new clock tests cover 30–240 Hz and a fractional host pace.

The uploaded client archive does not include FRS's rollback WASM engine or its
worker dependency chunks. Its visible interfaces confirm a worker, recycled
buffers, input delay and a default 8 ms work budget. They do not expose the engine
implementation. See `docs/research/FRS_UPLOAD_REVIEW_2026-11-16.json` for hashes,
observed files and source limits, and `docs/FRS_NETCODE_HANDOFF.md` for validation.

**Do not enable full-room rollback yet.** Still needed: canonical room config and
input ticks, deterministic input sampling, all lazy-table readiness, simulation
side-effect isolation (audio/rumble/events must not repeat during rewind), bounded
replay scheduling, portable state transfer/checksums, recovery on mismatch, and
cross-engine/performance tests. Fuel remains host authoritative; the dedicated
host has not been replaced by a relay. Existing `netRollback`/`netSnapCorr`
experiments remain at their prior defaults.

## Stage 3: fuel, checksums, different computers

- Fuel inside the rollback. Re-run budget: only awake fuel near robots, the rest held (it is asleep and does not change).
- A state checksum every second; on a mismatch the host's state is sent and loaded (never a silent desync).
- Deterministic math: replace the transcendental functions used by the simulation with fixed implementations if two different
  browsers disagree (to be measured first: Chrome on two CPUs, then Firefox / Safari).

## Stage 4: make it the default

- Measure against the current mode with the existing probes (drawn error, fuel jerk, input-to-motion delay) and in real rooms.
- Server rooms: the dedicated host becomes a relay and referee of record.
