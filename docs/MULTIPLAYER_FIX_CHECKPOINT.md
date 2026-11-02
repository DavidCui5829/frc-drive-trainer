# Intake, imports and multiplayer release checkpoint

Current behavior supersedes the earlier CAD-specific stored-fuel solver experiment. The owner accepted the shooter
restoration and requested a shared intake channel rather than robot-specific roller fitting. Existing 2910 hopper
bounds remain intact. `docs/INTAKE_PREVIEW_WORK.md` records that investigation and the review deployments.

- `robot_intake.js` and the simulator use a continuous shared channel from the deployed intake inlet into the hopper.
  The same fuel object keeps its position and velocity at capture, handoff and physical release. Motor traction,
  gravity, lateral support and full-diameter ball contacts move it; hopper handoff requires physical entry. Stored
  fuel uses the accepted hopper/shooter path, without the rejected generic decorative-CAD collision layer.
- `robot_cad.js` / `robot_editor.js` accumulate additional moved exports against the original rest export. New
  mechanisms preserve existing selections, settings and parent relationships; repeated poses do not duplicate them.
- `robot_contacts.js` provides SAT contacts, thin hopper walls independent of intake deployment and kinematic
  client prediction. Integrated tests cover pushing, folded intake/extended hopper and snapshot corrections.
- `robot_room.js` / `robot_room_browser.js` privately share bounded, hashed models with decode-ready acknowledgments.
  Drafts/community robots work in room and splitscreen pickers. Queued transfers start their timeout when active;
  steady progress refreshes inactivity timers. Cache races and closure during asynchronous lookup are handled.
- Model transfers now use their own reliable ordered data channel on the existing peer connection. Gameplay
  keyframes and room events retain the original reliable channel; fast snapshots/controls retain their unreliable
  channel. Transfers choose a fixed lane, respect backpressure and fall back if unavailable. Protocol revision 6
  refuses incompatible pages with a reload explanation. No new service or fee is required.
- The client buffers at most 32 deltas whose reliable fuel keyframe has not arrived, then decodes them against the
  actual base in sequence order. It no longer relabels old fuel as a newer state. Packet debug history is bounded.
  Joining clients receive progress and periodic keepalives during model preparation, avoiding false join timeouts.
- Fuel rendering interpolates authoritative buffered positions without robot latency extrapolation. Sparse occupied
  cell broadphase/cached outlines from the previous release preserve numerical order. Prior CPU measurements were
  132.6 to 109.9 ms per simulated second for one driver and 262.9 to 245.0 ms for six (noisy local samples, not FPS).
- Future solo match scores submit own-alliance totals with revision 3. Historical bests are unchanged; online and
  splitscreen remain unranked. The isolated leaderboard hotfix is already live on Vercel.

Validation on 2026-11-02:

- Intake core, sustained collection then shooting, continuity/pressure, fresh real 2910 CAD build, sequential/multiple
  pose import and real Mirage pose tests pass. Real preview 2910 collects/shoots 55/55; 1706 collects/shoots 60/60.
  Built-in 5829 and 9995 collect/shoot 61/61 and 54/54, respectively. No shooter timing/aim retuning was introduced.
- Room transfer core tests pass, including two slow queued 900 kB assets lasting longer than their inactivity timeout,
  cache populated during a wait, and closing during a lookup. Custom-model browser tests pass with an 11-second
  preparation delay against a 6-second join watchdog. Blocking model backpressure still permits a reliable fuel
  keyframe; releasing it completes the exact model transfer. Private fields never leave the browser.
- Deterministic two-page protocol stress passes with loss, jitter, reordering, actual physics and binary codec:
  37/264 fast packets dropped, 420 movement frames, 0.24% nearly stationary frames, maximum step 3.19 cm. All 177
  checked fuel snapshots exactly match the host; neutral controls and reconnect/host cleanup pass. This is transport
  emulation, not a native WebRTC or TURN validation.
- Integrated host/client contact, hopper-wall, fuel interpolation/snapshot, force reload and blue/red/zero leaderboard
  tests pass. The build syntax checks and `git diff --check` pass. Browser tests run serially.

Native live WebRTC cannot be tested here: managed Chromium disables non-proxied UDP and gathers no ICE candidates.
Do not bypass that policy. Actual school Wi-Fi, TURN route latency and real-device controller behavior remain live
verification limits. No claim of universal network stability is made. Exact 604 CAD is not available locally; its
published profile shooting check passes, and the owner accepted shooting after testing. No paid relay was added.
