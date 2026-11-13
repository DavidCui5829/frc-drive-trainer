# Browser simulation optimization and realistic collision research

Research date: November 13, 2026. Repository baseline: `abe31d7` from `origin/main`, fetched during this review.
Branch: `codex/browser-sim-research`. **Research only; no runtime change or website deployment.**

The owner requested current, comprehensive research on polished browser simulations, implementation techniques,
multiplayer performance, and physically credible collision. Existing features, graphics options, school-browser
access, and the no-extra-hosting/service-cost requirement must be preserved. The owner's latest instruction is
to commit/push work for GitHub review without deploying it.

## Recommendation

Keep the existing authoritative host and the current features. Improve the agreement between authoritative
contacts and client prediction first. Develop a shared, testable contact model and better CAD collision assets;
then compare the existing solver with Jolt and Rapier in identical FRC scenes. **JoltPhysics.js is my first
prototype candidate for a unified 3D contact world; Rapier is the comparison candidate. Neither has won a
performance or accuracy comparison in our sim yet.** A renderer rewrite, a new transport, or a paid server is
not a prerequisite.

The important improvement is a coherent collision pipeline: believable geometry, material response, contact
constraints, time stepping, and networking must agree. Installing a physics library alone cannot fix a ball
shown on the wrong timeline, a convex hull sealing an intake, an unlimited moving arm, or an incorrect friction
model. There is useful existing work to preserve, rather than restart.

### Reading guide

- [1. Evidence and freshness](#1-evidence-and-freshness)
- [2. Current simulator audit](#2-current-simulator-audit)
- [3. Polished examples and what to borrow](#3-polished-examples-and-what-to-borrow)
- [4. Measurements from this review](#4-measurements-from-this-review)
- [5. Multiplayer architecture](#5-multiplayer-architecture)
- [6. Realistic collision design](#6-realistic-collision-design)
- [7. Imported CAD collision pipeline](#7-imported-cad-collision-pipeline)
- [8. Collision-engine comparison](#8-collision-engine-comparison)
- [9. Browser performance work](#9-browser-performance-work)
- [10. Verification and benchmark plan](#10-verification-and-benchmark-plan)
- [11. Ordered implementation backlog](#11-ordered-implementation-backlog)
- [12. Handoff and remaining uncertainty](#12-handoff-and-remaining-uncertainty)

## 1. Evidence and freshness

This report distinguishes **observed code**, **measurements made here**, **reported results**, and **proposals**.
Source inspection does not establish actual driving accuracy or a universal FPS result. Live page content was
checked where available; these remote games were not subjected to instrumented gameplay or network testing here.

The local main checkout was stale at `6f89765`. Fetching found newer main
[`abe31d78a453b0858c40678ba288f07b7ee2be3e`](https://github.com/DavidCui5829/frc-drive-trainer/commit/abe31d78a453b0858c40678ba288f07b7ee2be3e),
dated November 13 at 04:56 UTC. All current-code findings below use that newer baseline. Earlier November 7
drivetrain experiments remain separate and unvalidated for release; they must not overwrite this newer work.

### Source revision ledger

Commit dates were read from GitHub's commit API, not inferred from search-result crawl dates. These are the
branch heads returned during this review, not a claim that every repository has a new release on that date.

| Project | Pinned revision | Commit date | Role |
| --- | --- | --- | --- |
| Our simulator | `abe31d7` | November 13, 2026 | Actual baseline; newer than local main checkout |
| Bruno Simon folio-2025 | `70764a94756cc4de564e493c8ba46c4b5fe03ed1` | November 4, 2026 | Polished driving presentation and Rapier integration |
| Marble Blast Web | `6deead07ce80cde47541edae70c9256dc0e40314` | October 24, 2026 | Ball contact, CCD and replay implementation |
| JoltPhysics.js | `784c98c0c09e51c6d47700bc16fbbe8c211eb434` | October 29, 2026 | WASM contact, surface velocity, snapshot examples |
| Rapier source | `475caa3ff4646fd9a796b67d14116256f4962bc7` | October 10, 2026 | Solver/collision candidate; check JS package separately |
| Babylon Havok distribution | `21a30bdbc338ef7c808862152431ccb00b88ef8c` | July 27, 2026 | Alternative physics integration, package license |
| Maple-Sim | `1b1e8ea7278de01d40a5ea14dffbaaf13381512a` | July 8, 2026 | FRC mechanism/tire reference, not measured hardware calibration |
| Colyseus | `ce781b98bfc595d7fe243409b9a79087c8785109` | November 10, 2026 | Current authoritative prediction/rollback architecture |
| Mk48.io public source | `277fa87fe6707bd256029337ca4dab83efd2323d` | August 11, 2025 | Additional networking reference; not current live-server source |

Current package/document versions also matter:

- Rapier's live JavaScript guide identifies itself as **0.21**. Bruno's inspected package instead specifies
  `@dimforge/rapier3d ^0.19.3`. His November 4 commit deliberately avoids a Rapier upgrade because of a sleep bug.
  Do not mix version-specific APIs or assume an upgrade is automatically an improvement.
- JoltPhysics.js's inspected package is **1.1.1**. Its wrapper version is not the native Jolt engine version.
- Babylon's inspected Havok package is **1.3.14**, with an MIT license in the distributed package. It would be
  incorrect to dismiss this particular web distribution as necessarily requiring a commercial Havok license.
- Colyseus's current documentation is **0.18**; older advice saying it has no client prediction is obsolete.
- Our runtime still imports **Three.js r128**. Modern Three.js examples are architectural references, not code
  that can simply be pasted into this build.

Primary sources: [Bruno package](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/package.json),
[Bruno update](https://github.com/brunosimon/folio-2025/commit/70764a94756cc4de564e493c8ba46c4b5fe03ed1),
[Jolt package](https://github.com/jrouwe/JoltPhysics.js/blob/784c98c0c09e51c6d47700bc16fbbe8c211eb434/package.json),
[Havok package](https://github.com/BabylonJS/havok/blob/21a30bdbc338ef7c808862152431ccb00b88ef8c/packages/havok/package.json),
[Havok license](https://github.com/BabylonJS/havok/blob/21a30bdbc338ef7c808862152431ccb00b88ef8c/packages/havok/LICENSE),
[Colyseus 0.18 source](https://github.com/colyseus/colyseus/blob/ce781b98bfc595d7fe243409b9a79087c8785109/PREDICTION.md).

The 2004–2018 Gaffer articles and the 2024 Box2D solver article cited later explain enduring algorithms. They
are explicitly historical foundations, not evidence of current browser support or current package behavior.

## 2. Current simulator audit

### What already exists

The source has substantial optimization and physics work. The next implementation must preserve it.

| System | Observed implementation at `abe31d7` | Consequence for the next pass |
| --- | --- | --- |
| Drivetrain | `PH=1/4000`; controller, feedback and target updates use different scheduled rates; motor/current/battery and tire forces are modeled | Do not replace it with direct position or velocity steering |
| Robot contact | `src/robot_contacts.js`: height-filtered 2D SAT, clipped face contact, compound bumper/frame/intake/hopper boxes, cached shape transforms, inverse mass/inertia impulse response | Useful foundation, but not a general 6-DOF rigid-body solver |
| Fuel | `stepBallsRebuilt`: airborne updates on the 2 ms beat, full floor/contact work and hopper on a 4 ms beat; spatial grid; sleeping; three fixed-order contact passes | A claim that every ball runs at 4 kHz would be wrong |
| Robot CAD | `RobotInterior` stores a sampled 1 cm surface-distance field with millimeter distance values; per-mechanism transforms; stored and airborne fuel query CAD | Collision is already more than a hopper box; improve its resolution/topology and integration |
| Fuel surface response | `fuelSurface` and `fuelCarpet` include spin/slip and rolling losses | The prior complaint about sticking should be investigated per contact path, not answered by setting all friction to zero |
| Online authority | Browser or dedicated browser host owns contacts, mechanism capture, score and match state | Preserve one owner of outcomes |
| Snapshots | `netHostTick` targets up to about 60/s, not the older documented 30/s; binary arrays, float32 robot rows, cm fuel coordinates, horizontal fuel velocity, reliable keyframes, deltas against a keyframe | Keep loss-tolerant baselines and inspect real rate/bytes before changing cadence |
| Client motion | Local drivetrain prediction plus acknowledged-input history reconciliation; remotes usually buffered; nearby remotes receive special treatment | This is a hybrid timeline, not simple interpolation everywhere |
| Local fuel | `netFuelLocal`, `netFuelRollback`, `netFuelGrid`, `netFuelNear`: nearby prediction, replay from host state along local robot history, spatial queries and resting-ball skips | Do not propose adding these as if missing |
| Local claim limit | `netFuelClaim` admits at most 96 locally claimed fuel; unclaimed contacts have a different response path | Stress a pile larger than 96 and record prediction-boundary error; this is not total field/hopper capacity |
| Rollback limit | At most 90 fuel steps per new snapshot; nominal 4 ms steps up to 360 ms; longer steps for a larger accepted span under 700 ms | Bounded iteration count does not guarantee bounded CPU time or preserve contact accuracy at long spans |
| Rendering | Instanced fuel, separate shadow poses, per-camera near/far fuel draw sets and frustum checks; terrain/CAD compression; static home artwork | Preserve multi-camera and shadow behavior when optimizing |
| Dedicated rooms | Same browser simulation, no driver in ghost slot 0, hidden-host drawing skipped, WebSocket relay through existing tunnel/site routes | A headless simulation core could lower overhead later; paid hosting is not required |

Source anchors: [simulation source](https://github.com/DavidCui5829/frc-drive-trainer/blob/abe31d78a453b0858c40678ba288f07b7ee2be3e/src/sim_src.html),
[robot contacts](https://github.com/DavidCui5829/frc-drive-trainer/blob/abe31d78a453b0858c40678ba288f07b7ee2be3e/src/robot_contacts.js),
[CAD distance fields](https://github.com/DavidCui5829/frc-drive-trainer/blob/abe31d78a453b0858c40678ba288f07b7ee2be3e/src/robot_interior.js),
[server](https://github.com/DavidCui5829/frc-drive-trainer/blob/abe31d78a453b0858c40678ba288f07b7ee2be3e/server/dedicated.mjs).

### Specific issues worth investigating

1. **Multiple implementations of related contacts.** Host floor contacts, local fuel simulation, fuel rollback,
   display separation, hopper contacts and CAD contacts have different code paths. Repeating the same coefficient
   in these paths does not make their state, step order or collision response equivalent. Nearby rollback treats
   its robot as almost infinitely massive and uses mostly planar fuel state. This is an approximation to the host.
2. **Contact persistence is limited.** Robot contact response computes a clipped representative point and solves
   it immediately, ordinarily for two passes. It does not keep a persistent multi-point manifold with accumulated
   impulses across ticks. Long pushing chains and broad bumper faces are better tests than isolated impacts.
3. **Position correction precedes impulse calculation.** Both `RobotContacts.solve` and `impulsePair` translate
   overlapping bodies before calculating contact lever arms. That is a modeling choice to examine with angular
   momentum/energy tests and coupled contacts; the existing passing tests do not prove it causes every reported spin.
4. **Sampling error can look like material behavior.** A sampled CAD distance field is not an exact signed solid.
   Thin sheets, close roller gaps, interior/exterior side selection and moving parts need explicit treatment.
   Increasing friction or allowing more penetration can conceal, rather than fix, a geometric error.
5. **The outer clock rounds each frame independently.** `frameInner` rounds `dt/PH` after clamping foreground
   time to 50 ms and background time to 100 ms. There is no carried fractional remainder in this host loop. Repeated
   frame timing can bias elapsed simulation time; a hitch can discard time. This is distinct from `netFuelLocal`,
   which already carries its 4 ms remainder. A fixed accumulator is a targeted candidate, with match-clock tests.
6. **Rollback still allocates per snapshot.** `netFuelRollback` creates state objects, a Map and typed-grid arrays;
   `netFuelLocal` creates temporary lists. These are concrete allocation candidates. Their actual GC cost needs
   profiling before pooling them or changing layout.
7. **Visibility and physics must remain independent.** `fuelView` changes what each camera submits; it must never
   change ball simulation, scoring, or which collision shapes exist. Split view and the arena screen multiply
   rendering work without multiplying authoritative game worlds.

The current [online notes](../ONLINE_MULTIPLAYER.md) contain useful November 13 measurements and comparisons,
but also historical 30 Hz/protocol descriptions. For implementation decisions, use current code and an observed
wire trace; do not copy an older paragraph as the protocol contract.

## 3. Polished examples and what to borrow

These references solve different problems. None is evidence that its exact settings reproduce FRC physics.

### Bruno Simon's portfolio: presentation and interaction polish

Visit [Bruno's driving world](https://bruno-simon.com/). Its public 2026 source separates rendering, input,
vehicle behavior, physics, quality and event handling. Physics descriptions specify body type, damping,
colliders, friction and contact notifications. A vehicle controller and visual vehicle are separate objects.
Sources: [Physics.js](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Physics/Physics.js),
[PhysicsVehicle.js](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Physics/PhysicsVehicle.js).

**Borrow:** a clear boundary between physical bodies, visual meshes and audio/impact events; deliberate loading
and recovery states; consistent controller support. Our importer could offer equally clear collision overlays
and a safe reset without making the main menu busy again.

**Do not borrow blindly:** its inspected physics timestep follows `ticker.deltaScaled`. The ticker clamps a
variable frame delta and includes intentional time scaling. It is not a fixed-step competitive simulation model.
Its car's tuned suspension and grip are not MK5n measurements.
[Ticker source](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Ticker.js).

### Marble Blast Web: sphere contacts, seams and replays

[Marble Blast Web](https://marbleblast.vaniverse.io/) is a particularly relevant ball-contact reference. The
maintainer describes a 120 Hz fixed-step simulation with CCD and state-based replays. The inspected world uses
an octree, cached broadphase results, a bounded recursive impact substep, and correction for internal-edge
contacts. This is useful for investigating balls catching on robot surfaces or trench seams.
[README](https://github.com/Vanilagy/MarbleBlast/blob/6deead07ce80cde47541edae70c9256dc0e40314/README.md),
[world.ts](https://github.com/Vanilagy/MarbleBlast/blob/6deead07ce80cde47541edae70c9256dc0e40314/src/ts/physics/world.ts),
[collision response](https://github.com/Vanilagy/MarbleBlast/blob/6deead07ce80cde47541edae70c9256dc0e40314/src/ts/physics/collision_response.ts).

**Borrow:** preserve edge adjacency, sweep a sphere rather than raycasting only its center, record enough state
to reproduce a contact bug, and keep deterministic scene setup. **Limit:** one player marble is not six robots
compressing hundreds of foam balls. The author also explicitly distinguishes its physics from the original
game. Its asset rights and source license must be checked before reuse; this report copies no assets or code.

### Jolt browser demos: moving surfaces, stacking and restore

The [JoltPhysics.js demo collection](https://jrouwe.github.io/JoltPhysics.js/) supplies practical source-backed
examples of conveyor belts, friction, vehicle constraints, piles, snapshots and cleanup. The conveyor example
sets **relative contact-surface velocity**, including angular motion, instead of teleporting cargo along a path.
This is directly relevant to an intake roller or kicker.
[Conveyor source](https://github.com/jrouwe/JoltPhysics.js/blob/784c98c0c09e51c6d47700bc16fbbe8c211eb434/Examples/conveyor_belt.html).

The [snapshot example](https://github.com/jrouwe/JoltPhysics.js/blob/784c98c0c09e51c6d47700bc16fbbe8c211eb434/Examples/snapshot.html)
shows saving/restoring engine state. **Borrow:** inspectable contact scenes, motor/surface motion tests and exact
restore experiments. **Limit:** a snapshot demo is not multiplayer netcode. Its simple buffer/example cleanup is
not a production ownership protocol, memory policy or bandwidth format.

### Slow Roads: smoothness through scheduling and reuse

[Slow Roads](https://slowroads.io/) has an unusually useful first-person
[engineering case study](https://web.dev/case-studies/slow-roads). It spreads generation work over time and reuses
memory/geometry. Its pleasant presentation is achieved with carefully chosen constraints, including minimal
dynamic collision. **Borrow:** remove allocation spikes, prepare upcoming work and profile actual hot paths.
**Do not borrow:** excluding dynamic collisions, assuming a single road corridor, or deleting gameplay to make
the performance numbers good. Those shortcuts conflict with this trainer's requirements. The case study is
older supporting material, not a verified 2026 description of the live game's internals.

### Rebuilt FRS: the closest product comparison

The [current public page](https://rebuilt.frsim.com/) exposes the same broad practice/online/replay loop and a
2026 robot roster. Our November 13 online notes record an earlier source review: worker simulation, bounded
catch-up, binary snapshots and adaptive playback were the useful architectural comparisons. Several are
already present here. This review independently checked the live landing content, **not a pinned current FRS
client bundle**, so those implementation details remain attributed to the repository's prior review.

Use it as a comparative test subject: join, push a pile, collide, stop and shoot under the same induced latency.
Do not infer its current collision engine, server capacity, or measured advantage from appearance. Do not copy
its home layout; the owner already rejected a look-alike design. Preserve our approved UI identity.

### Colyseus 0.18: current networking patterns

Current [prediction source documentation](https://github.com/colyseus/colyseus/blob/ce781b98bfc595d7fe243409b9a79087c8785109/PREDICTION.md)
describes authoritative fixed ticks, input buffers, prediction, replay reconciliation and interpolation. Its
examples distinguish independently integrated entities from a shared solver that advances everyone together.
That distinction matters when a robot, fuel and another robot are touching.

**Borrow the architecture**, especially shared-step input consumption and bounded history. Adopting the entire
framework would not automatically solve our 3D contacts, nor is its hosted service required. The current sim
already has much of the transport and room lifecycle it needs.
[Netcode guide](https://docs.colyseus.io/netcode), [state optimization](https://docs.colyseus.io/state/optimization).

### Additional references with narrower applicability

- [Mk48.io](https://mk48.io/) has a public source split between shared simulation, authoritative world logic and
  interpolated client views. Its inspected client advances a model and a view separately. That separation is
  useful; naval motion is not a contact-rich FRC benchmark. The public source head is from 2025 and carries
  AGPL notices, so do not transplant its code without a license review.
  [Interpolated contact source](https://github.com/SoftbearStudios/mk48/blob/277fa87fe6707bd256029337ca4dab83efd2323d/client/src/interpolated_contact.rs).
- [Maple-Sim](https://github.com/Shenzhen-Robotics-Alliance/maple-sim/tree/1b1e8ea7278de01d40a5ea14dffbaaf13381512a)
  integrates FRC motor/tire concepts with dyn4j. It is useful for model comparisons, but is Java and primarily
  planar rigid-body physics. Its intake contact listener removes collected game pieces into an abstract
  inventory. That abstraction does not meet our requirement for visible physical travel into the hopper.
  [Intake implementation](https://github.com/Shenzhen-Robotics-Alliance/maple-sim/blob/1b1e8ea7278de01d40a5ea14dffbaaf13381512a/project/src/main/java/org/ironmaple/simulation/IntakeSimulation.java),
  [module implementation](https://github.com/Shenzhen-Robotics-Alliance/maple-sim/blob/1b1e8ea7278de01d40a5ea14dffbaaf13381512a/project/src/main/java/org/ironmaple/simulation/drivesims/SwerveModuleSimulation.java).

## 4. Measurements from this review

The unchanged current baseline built successfully with `python3 build.py`: version **1.495**, hosted HTML
**1,751,603 bytes**, standalone HTML **15,097,277 bytes**. These are generated file sizes, not compressed HTTP
transfer sizes or total model download size.

Five numerical suites passed: fuel, hopper, intake, robot contacts and drivetrain. The existing Playwright
`tests/perf.mjs` also completed with **no page errors**, using Chromium **154.0.8037.57**, Node **24.19.0** and
SwiftShader at **1000×640**. Full recorded output is in [verification JSON](BROWSER_SIM_VERIFICATION_2026-11-13.json).

| Existing fixture output | Recorded result | What it actually means |
| --- | ---: | --- |
| Single-player 4,000 `step()` calls | 381 ms / simulated second | One sequential CPU fixture with 456 fuel, not a sustained rendered frame percentile |
| Isolated 4,000 `physBot` calls | 2 ms | Warm in-process drivetrain path in that fixture |
| Isolated fuel updates | 269 ms | 500 scheduled calls, alternating full work, in the fixture's evolving scene |
| Isolated robot collision calls | 2 ms | 1,000 calls; does not stress every imported robot or robot pair |
| Isolated hopper calls | 1 ms | No full-hopper stress claim; fixture reported zero held fuel |
| Mesh/HUD synchronization | 0.10 ms / iteration | Selected non-render work only |
| Split fixture | 203 ms / simulated second | Later scene and warmer runtime; **not evidence that splitscreen is faster** |
| Direct scene render counters | 310 calls / 391,277 triangles | Not a full frame across all cameras/passes; both legacy shadow labels returned the same count |

The two shadow-counter labels do not isolate a shadow cost. Do not derive a shadow optimization claim from
them. Likewise, do not add these independent evolving-scene measurements as if they partition one identical
frame. The useful initial signal is to investigate fuel/contact/rollback work before simplifying motor physics.

No engine-versus-engine benchmark, physical laptop GPU measurement, WAN latency test, six-driver capacity test,
or new real-robot calibration was performed in this research task. Prior online notes' approximately 0.2 CPU
seconds per simulated second for a six-driver room are **reported earlier results**, not replicated here.

A separate exact calculation exposes the frame-rounding risk: for ideal constant render intervals over 160
wall seconds, the current outer loop would advance 159.6 simulated seconds at 30 Hz, 160.8 at 60 Hz and 161.28
at 144 Hz. This follows directly from rounding the step count independently each frame. It is not a live-match
measurement; real frame jitter changes the accumulated bias. A carried remainder removes this particular bias.

## 5. Multiplayer architecture

### Keep one authority; predict a coherent interaction neighborhood

Recommended direction:

```mermaid
flowchart LR
    I[Timestamped driver inputs] --> H[Authoritative fixed-step world]
    H --> S[Versioned snapshots and acknowledged inputs]
    S --> C[Client restore and bounded replay]
    I --> C
    C --> N[Local robot and nearby contact island]
    S --> D[Buffered distant world]
    N --> V[Render poses and decaying visual error]
    D --> V
    H --> R[Capture, fouls, score and replay events]
```

The hybrid should predict the local robot **with the fuel and contacts that affect it**, while distant objects
remain cheaper buffered views. A ball between two robots is not independent of either robot. Include relevant
remote motion and the connected contact chain, or explicitly bound the prediction when the remote input is
unknown. The client may predict an outcome visually; the host resolves it exactly once.

This is an extension of current nearby fuel rollback, not a proposal to remove it. The immediate task is to
make its kernels, timestamps and state agree more closely with the host. Gaffer's older
[state synchronization analysis](https://gafferongames.com/post/state_synchronization/) explains why velocities,
consistent update timing and separated visual error matter. Its sample's settings are not our acceptance values.

### A useful snapshot/history contract

Use a simulation tick as the primary ordering key. Keep clock estimation for presentation and input timing, but
do not infer the authoritative step solely from elapsed local wall time. A future packet contract should contain:

| Field | Purpose |
| --- | --- |
| Protocol, physics and collision-asset versions | Reject incompatible peers and identify replay behavior |
| Room/match epoch and authoritative tick | Make restart/reconnect packets unambiguous |
| Highest applied input sequence per driver | Restore and replay precisely the commands not yet acknowledged |
| Stable entity ID plus generation | Avoid reusing an old ball/robot reference after a lifecycle transition |
| Pose, linear/angular motion and active/sleep state | Reconstruct the predicted subsystem rather than only its visible position |
| Fuel mode, owner and transition tick | Make floor → intake → hopper → shot → hub transitions explicit |
| Keyframe/baseline ID and validation | Apply a delta only against the correct complete state |

Not every internal field belongs in every network packet. Decide which are required by a demonstrated
prediction/replay error. A **local rollback checkpoint** can be richer than the wire state: controller profiles,
rotor speeds, current filters, battery, mechanism velocities and solver caches may affect future dynamics.
Restoring positions alone while retaining future controller or contact state is not an exact replay.

Current floor rollback sends horizontal fuel velocity but reconstructs rolling state from it. That can differ
from a spinning/sliding ball. Its near-plane approximation should be tested when fuel rises, hits a bar or is
compressed between robots. Expand state/physics only where the error warrants the bandwidth and CPU.

### Choose prediction by physical influence, not camera visibility

A candidate active set is the local robot's swept bounds over the replay horizon, its moving mechanisms,
touching fuel and the contacts those fuel transmit into nearby piles. Add a margin for relative velocity and
acceleration; a fixed center-distance alone can miss an extended intake or an approaching fast ball. Sleeping
and offscreen entities still belong if they can transmit force.

Maintain stable contact/entity order. Rebuilding a spatial grid should not randomly change solver order on
every replay. Track how often the active set grows and its replay cost. A dense pile can connect much farther
than one ball radius; use measured error to decide whether to expand the island, temporarily reduce speculative
lead, or request authoritative resynchronization. Never silently delete blocking balls to meet a time budget.

### Keep corrected physics and displayed smoothing separate

After restore/replay, correct the physical state coherently. Decay a separate render error for small visible
differences. Do not apply the same physical impulse once on the host, again in prediction and again as a
render correction. Do not smooth physical balls into walls or interpolate two touching bodies on unrelated
clocks. If a visual correction would cross a solid, constrain its path or choose an explicit discontinuity.

Our current `netCurve`, owner-relative held fuel and correction history are valuable. Preserve them for their
intended roles. Generic Hermite curves can overshoot collisions; the current monotone endpoint limits should
remain tested. Foundational reference: [snapshot interpolation](https://gafferongames.com/post/snapshot_interpolation/).

### Transport and bandwidth

Keep WebRTC and WebSocket routes. School browser access is a requirement, not an optional compatibility case.

- WebSocket is ordered/reliable and its browser API has no automatic receive backpressure. Stale queued
  snapshots can therefore arrive too late even when bandwidth is adequate. Measure queue age and pending bytes;
  avoid enqueueing superseded snapshots before congestion grows. Existing relay dropping is useful, but cannot
  remove bytes already sent. [MDN WebSocket](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket).
- WebRTC's existing fast lane checks `bufferedAmount`; its 64 KiB threshold and the relay's 256 KiB threshold
  should be evaluated as latency, not only memory limits. A full 64 KiB queue alone takes about 524 ms to drain
  at an illustrative 1 Mbit/s, excluding overhead. This calculation is not a measurement of any user's link.
  [Data-channel buffering](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/bufferedAmount).
- Keep reliable lifecycle events/keyframes separate from droppable motion. A delta should recover after a lost
  intermediate packet; current deltas against the same reliable keyframe already do this.
- Compact unchanged state, IDs, modes and sleeping markers before reducing active-contact cadence. Prioritize
  interactions and score-relevant events, with periodic refresh so distant/resting entities cannot starve.
  Foundational reference: [snapshot compression](https://gafferongames.com/post/snapshot_compression/).
- WebTransport offers unreliable datagrams and reliable streams, but requires a compatible server endpoint and
  route. It is not a drop-in replacement for the existing Worker/tunnel/WebSocket setup. Feature-detect it in
  any later experiment and retain current routes. [Current API](https://developer.mozilla.org/en-US/docs/Web/API/WebTransport_API).

Do not transfer authoritative ownership of fuel to each client just to reduce host CPU. Simultaneous contact,
capture and scoring would require a conflict protocol. Current visual claims can remain a local latency tool
without granting score authority. Keep guests, private rooms, leader handoff and reconnect behavior intact.

## 6. Realistic collision design

### Define the target realistically

The goal is a validated real-time engineering approximation, not full finite-element foam/cloth simulation.
It should reproduce the interactions drivers train against: pushing, glancing impacts, rolling, intake travel,
packing, spill, moving mechanisms and trench clearance. Accuracy must be expressed as observed error against
measurements and repeatable scenarios, not the choice of engine or its AAA credentials.

### A common contact representation

For every contact family, retain stable body/shape IDs, local contact anchors, normal, separation, material
pair, normal/tangent accumulated impulse and contact age. The broadphase finds possible pairs; narrowphase
produces physical contact points; the solver enforces them. Collision notifications and scoring triggers are
separate from response. [Rapier's current contact-graph documentation](https://rapier.rs/docs/user_guides/javascript/advanced_collision_detection/)
is a useful model for these boundaries.

For the present custom solver, persistent bumper face contacts are an incremental step. Two stable face
points for a planar box contact can represent rotational support better than a changing single representative
point. A 3D engine should manage its own contact manifolds rather than receiving another layer of arbitrary
post-solve pushout.

The older [Box2D solver comparison](https://box2d.org/posts/2024/02/solver2d/) explains accumulated-impulse
clamping, warm starting, temporal substeps and the energy risks of penetration correction. Borrow the method,
then validate it for our dimensionality, masses and foam; do not copy its iteration counts as a guarantee.

### Collision speed, angular motion and thin plates

A fast fuel can cross a thin wall between discrete samples. Illustratively, a 20 m/s ball moves 40 mm in a
2 ms step; a 3 mm plate is much thinner. A 4 kHz drivetrain loop does not protect the separately stepped fuel.

Use sphere/convex sweeps or a tested time-of-impact scheme for high relative travel. Include **both objects'
motion**; the intake can hit a resting ball, and a rotating hood can sweep through fuel without much center
translation. Expand broadphase bounds over the motion interval. Where rotational CCD is incomplete, adapt
mechanism substeps from tip travel/angular change or use a conservative swept shape.

Important 2026 caveats: Rapier's current CCD guide explicitly warns that two CCD-enabled moving bodies can
still tunnel in some cases. Jolt's LinearCast documents limitations for fast rotating long bodies. Thus the
robot's long intake/hood needs an explicit regression, even after enabling CCD.
[Rapier CCD](https://rapier.rs/docs/user_guides/javascript/rigid_body_ccd/),
[Jolt CCD architecture](https://jrouwe.github.io/JoltPhysics/#continuous-collision-detection).

### Contact response and material calibration

Normal impulse, tangent impulse, restitution, rolling resistance and deformation are different mechanisms.
For a rigid pair, normal response depends on inverse masses **and rotational inertia at the contact**. Friction
acts on relative surface velocity, including spin; it cannot be inferred from the robot's translational speed.
For passive contacts, total kinetic energy should not grow. Actuator-driven contacts may add energy, but only
within their motor/torque/power budget.

Use a material-pair table rather than one global coefficient:

| Pair | Needed behavior | Calibration experiment |
| --- | --- | --- |
| Fuel–carpet | Sliding-to-rolling transition, settling, spin decay | Roll/slide launch at several speeds, film distance and spin |
| Fuel–fuel | Compression, weak rebound, packing | Two-ball impact and loaded stack compression |
| Fuel–aluminum/polycarbonate | Bounce and roll-off, no invisible seam grip | Drop, oblique impact and tilted sheet |
| Fuel–bumper fabric/foam | Compliant push and release without explosive rebound | Quasistatic squeeze plus moving-bumper test |
| Bumper–bumper | Pushing and glancing yaw with soft impact | Centered and offset robot impacts/pushing |
| Tire–carpet versus tire–HDPE | Distinct traction and scrub behavior | On-surface acceleration, braking and direction reversal |
| Fuel–roller | Tangential traction, compression, slip and ejection | Known roller speed/gap, measured ball entry/exit speed |

The manufacturer's fuel is 5.91 in diameter, high-density polyurethane foam, and 0.448–0.5 lb
(about 0.203–0.227 kg). Current radius 0.075 m and mass 0.215 kg are consistent nominal values. The listing does
**not** supply stiffness, damping or friction, so it does not validate our current squeeze or bounce constants.
[AndyMark specifications](https://andymark.com/products/official-rebuilt-fuel),
[official 2026 manual](https://firstfrc.blob.core.windows.net/frc2026/Manual/HTML/2026GameManual.htm).

Do not infer that a ball sticking on a roof means its friction coefficient is one. On an incline, static
friction can enable rolling instead of stopping it. For an ideal homogeneous sphere rolling without slip,
the elementary result is `a = (5/7) g sin(slope)`; foam and rolling losses alter that approximation. Check the
actual surface normal, gravitational tangent component, angular state, contact response, seams and sleep rules.
A flat roof may legitimately hold a stationary ball. A sloped surface should not acquire an unexplained pin.

### Foam without arbitrary phasing

Represent normal compliance with a calibrated spring/damper or a solver's compliant-contact formulation.
For a simple linear approximation, `Fn = max(0, k*compression + c*compressionRate)`; a nonlinear force curve may
fit foam better. Measure loading and unloading because hysteresis matters. Bound compression by material and
geometry; separate actual deformable travel from numerical slop and network quantization.

The existing universal 3 cm squeeze allowance is a model assumption, not measured material truth. Letting a
ball penetrate a rigid aluminum tower by that amount is different from compressing foam against foam. A more
credible implementation retains the plate as a solid boundary and associates deformation with the foam contact.
Visible deformation, if added, must match the allowed contact model and preserve all current graphic options.

A full soft-body model for every fuel is not the first step. Use a rigid sphere with calibrated compliant
contacts first, then evaluate deformable rendering or a small high-fidelity comparison fixture if necessary.

### Rollers, intake travel and shooter contacts

At a contact point, compute the moving surface's velocity:

```text
surface velocity = body translation
                 + body angular velocity × contact offset
                 + mechanism motion at that point
                 + roller spin × radius-to-contact vector
```

Solve tangential slip against that velocity with a normal-load-dependent traction limit. Rotating a perfectly
cylindrical collider may leave its geometry unchanged, but its surface still moves. This is why a contact-surface
velocity technique, as demonstrated by Jolt's conveyor, is useful.

Keep the requested roller **commanded surface-speed target at least 2× maximum drivetrain speed**. Loaded
roller speed may fall because of current limits or compression; record and model that rather than forcing an
unlimited ball velocity. Capture should happen after continuous passage through the physical throat into usable
hopper volume. A trigger can detect entry; it should not delete the ball at the front and recreate it inside.

Moving mechanisms need achievable velocity/torque or a blockage rule. Prescribed kinematic bodies are useful
for initial geometry tests, but they ignore contact reaction and can inject unlimited energy. A physical actuator
should stall, yield or limit force when obstructed. Likewise, the whole robot should not become a kinematic
infinite-mass bumper in an authoritative contact world.
[Current kinematic-body behavior](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/).

For shooting, retain flywheel speed/dip/recovery and validated trench behavior. A CAD roller collider alone
does not establish an exit velocity. Compare full-hopper and near-empty launch distributions, hood clearance,
moving-to-stopped shots and shots that actually cross the hub scoring plane. Aiming errors and geometry errors
must be logged separately.

### Drivebase interaction with collision

Preserve motor voltage/current limits, rotor state, tire force limits, module-angle optimization and battery
behavior. In a future engine integration, the custom drive model supplies forces/torques to a dynamic chassis.
Exactly one system integrates the chassis pose; do not integrate it in `physBot` and again in the engine.

Current code now also supports imported drivetrain choices. A collision migration must preserve those newer
features and must not silently restore the older all-robots-one-preset behavior. The user's earlier real-MK5n
reference goal still matters for its default, but newer builder settings need independent preservation tests.

Manufacturer gearing and motor data constrain the model; they do not determine carpet traction. CTRE's current
stock swerve simulation explicitly assumes perfect no-slip/no-scrub behavior. It is a control-functionality
reference, not a substitute for a loaded ground model.
[SDS MK5n](https://www.swervedrivespecialties.com/products/mk5n-swerve-module),
[CTRE stable 2026 simulation](https://api.ctr-electronics.com/phoenix6/stable/java/com/ctre/phoenix6/swerve/SimSwerveDrivetrain.html).

Spectrum's original MK5n tilt-table experiment reports an effective static traction ratio of 2.255. Its
follow-up describes the test setup and weight limitations. It is useful evidence of spiked-tread traction,
but not a dynamic turning curve or an HDPE coefficient. Do not replace every friction value with 2.255.
[Original experiment](https://www.chiefdelphi.com/t/spectrum-3847-build-blog-2025/478254/420),
[method discussion](https://www.chiefdelphi.com/t/spectrum-3847-build-blog-2025/478254?page=22).

## 7. Imported CAD collision pipeline

Adding collision to the imported model is the right direction. The important question is **which geometry and
physical metadata** are added. Render triangles alone do not say which region stores fuel, which wheel is
powered, which void is an inlet, or how much a plate or foam ball deforms.

### Proposed pipeline

1. **Normalize and validate.** Convert to meters and one documented coordinate basis; validate transforms,
   finite vertices, mirrored scale and dimensions. Preserve original node identities. Report oversized/corrupt
   exports before cooking; keep the local draft recoverable.
2. **Accumulate mechanism evidence across uploads.** Compare each moved pose against the stable base; merge
   confirmed mechanism groups instead of replacing the first comparison. Conflicts need visible review.
   A few poses suggest axes and connectivity, but cannot uniquely establish all joint limits or actuators.
3. **Separate visual and collision assets.** Keep full display detail. Cook a collision description per rigid
   mechanism group with provenance, material, parent transform and source node IDs.
4. **Fit primitives where appropriate.** Cylinders/capsules for rollers and bars; finite-thickness boxes/convex
   pieces for plates; convex decomposition for irregular solid groups. Preserve hollow hopper space, the roller
   gap and intake throat. Do not hull an entire robot or hopper into one filled solid.
5. **Use detailed geometry selectively.** A cleaned static field triangle mesh/BVH can preserve ramps and
   overhangs. An engine-appropriate convex compound is preferable for most moving bodies. Heightfields cannot
   represent all overhangs. Existing CAD distance fields remain useful as a fallback/reference, but their
   sampled surface requires side-aware thin-wall handling and swept queries.
6. **Find usable free space with a ball-sized probe.** Inflate solids by the allowed ball radius for rigid
   clearance tests; find connected free space from intake throat to hopper and shooter entry. Add a separate,
   calibrated compression test where a roller gap intentionally squeezes fuel. This validates a path; it does
   not prescribe a teleport spline through obstacles.
7. **Validate the swept mechanism envelope.** Check stowed, fully extended and intermediate joint positions.
   Re-evaluate hopper floor, spill openings and net attachment surfaces in their correct parent frames. A net
   fitted only to stowed CAD cannot reliably cover an extended hopper.
8. **Preview and persist.** Show actual collision surfaces, contact normals, ball-radius clearance, throat,
   shooter exit vector and joint axes live beside the controls. Save source hashes, collision recipe, tolerances,
   model version and user overrides. Reuse the cache until geometry/recipe changes.

This directly addresses 1706 tower/hood classification, 2910 fuel near the shooter, 9128 low-side spill and
future imports with different layouts. The solution should not depend on team numbers.

Geometry classification should express confidence and permit correction. Two identical-looking cylinders may
be a passive bar and a powered roller; CAD position differences do not provide motor speed. Wrongly labeling a
turret as a hood should not destroy its collision group. Collision and semantic mechanism labels are related
but should remain independently inspectable.

Current Rapier documentation specifically cautions against moving concave triangle meshes and distinguishes
convex decomposition from whole-shape hulls. Meshoptimizer's simplification API exposes geometric error, but
appearance-oriented simplification alone does not certify ball passage or plate thickness.
[Collider geometry](https://rapier.rs/docs/user_guides/javascript/colliders/),
[meshoptimizer implementation guide](https://github.com/zeux/meshoptimizer/blob/master/README.md).

Cache portable recipes/source data rather than only an engine's opaque cooked bytes. Jolt's cooked shape format
is version-dependent. Its docs also warn about restoring untrusted binary data. Imported community files need
strict size/count validation before cooking/restoring, regardless of engine.
[Jolt shape serialization](https://jrouwe.github.io/JoltPhysics/#shapes).

For GLB metadata, use a versioned project-owned `extras`/sidecar schema that we control. The inspected Khronos
extension registry lists collision/physics proposals in review; do not assume arbitrary CAD tools export a
ratified interoperable physics model or silently require draft extensions.
[Current glTF extension registry](https://github.com/KhronosGroup/glTF/blob/main/extensions/README.md).

## 8. Collision-engine comparison

This is a selection plan, not a fabricated benchmark ranking.

| Option | Why evaluate it | Main integration/accuracy risks | Recommendation |
| --- | --- | --- | --- |
| Existing custom solver | Already integrated; inexpensive specialized queries; no new runtime dependency | Divergent contact paths; limited persistent manifolds and general 3D coupling; growing special cases | Improve shared kernels and clock now; keep as comparison baseline |
| JoltPhysics.js | Current WASM wrapper; compound bodies, constraints, material/contact control, surface velocity, state restore and debug tools | WASM memory ownership, JS binding cost, rotational CCD limits, integration with custom drive and ranked replay | First unified-world prototype candidate |
| Rapier JavaScript/WASM | Current TypeScript-facing API; contact graph, convex shapes, snapshots, documented deterministic WASM conditions | Version-specific APIs; deterministic engine does not make our JS/game logic deterministic; CCD caveats and material tuning | Comparison prototype on the same scenes |
| Babylon Havok web distribution | Current MIT-distributed runtime; mature Babylon physics integration and shape reuse | Our renderer is Three r128; Babylon plugin convenience does not carry over automatically; source/debug and restore needs must be assessed | Keep as an alternative, not a renderer migration requirement |
| Ammo/Bullet web port | Established browser use, including PlayCanvas; much contact functionality | Exact maintained build/bindings, cleanup, download/bridge cost and replay support need their own audit | Secondary choice if a measured requirement favors it |
| Box2D / dyn4j | Strong planar collision concepts, useful FRC references | Cannot alone represent airborne fuel, hopper volume, hood/trench contact and net geometry | Algorithm references, not the complete 3D replacement |

Primary capability/license references: [JoltPhysics.js README](https://github.com/jrouwe/JoltPhysics.js/blob/784c98c0c09e51c6d47700bc16fbbe8c211eb434/README.md),
[Jolt native MIT license](https://github.com/jrouwe/JoltPhysics/blob/master/LICENSE),
[Rapier Apache-2.0 source](https://github.com/Dimforge/rapier/tree/475caa3ff4646fd9a796b67d14116256f4962bc7),
[Rapier determinism conditions](https://rapier.rs/docs/user_guides/javascript/determinism/),
[Babylon physics](https://doc.babylonjs.com/features/featuresDeepDive/physics),
[Havok package license](https://github.com/BabylonJS/havok/blob/21a30bdbc338ef7c808862152431ccb00b88ef8c/packages/havok/LICENSE),
[PlayCanvas physics](https://developer.playcanvas.com/user-manual/physics/physics-basics/).

For each prototype, use identical geometry, masses, motor force inputs, initial states, packet recordings and
rendering. Run single-thread first. Compare contact error, passive energy, yaw, jam/escape behavior, rollback
restore consistency, time percentiles, allocations, startup and reset memory. Do not compare a sleeping box
demo in one engine with a fully active hopper in another.

Start world-step candidates at **120, 250 and 500 Hz** to study the accuracy/cost curve, adding 60 Hz as a
reference. These are experiments, not a proposed reduction of current drive fidelity. Retain fast internal
motor/controller integration where needed and apply its accumulated force/impulse consistently at world steps.
Solve drive/contact coupling explicitly; a stiff tire model may require substeps rather than merely averaging
a force. Test every rate against turns, impacts and mechanism response before adopting it.

One contact pair must have one solver owner. Running the old pair response and an engine response on the same
pair doubles impulses. During a staged migration, partition contact families explicitly and test interface
momentum; the safest long-term design is one world handling all mutually coupled rigid contacts.

Determinism requires identical initial states, creation order, parameters, engine version, inputs and game
logic. Rapier's deterministic WASM claim does not cover arbitrary cross-platform `Math.sin/cos` setup or our
custom forces. Jolt exposes a deterministic build option; default package behavior must be verified rather
than assumed. Preserve authoritative snapshots and versioned state replays even if deterministic experiments
succeed. Full deterministic lockstep is not needed to serve six drivers.

No candidate was installed in this task and no dependency was added. Open-source engines can run on the current
home server and static hosts, but actual CPU/memory capacity must be measured. No new hosting subscription is
part of this recommendation.

## 9. Browser performance work

### Measure the four budgets independently

Separate CPU simulation, CPU rendering/submission, GPU work, and network scheduling. Low FPS may delay packet
handling; a delayed stream may look jerky at high FPS; a high solver rate can coexist with poor contacts.
Lighthouse scores and a single average FPS do not diagnose these differences.

Add inexpensive optional timings around authoritative fuel, local fuel, rollback, CAD contacts, hopper,
serialization, decode/reconciliation, render preparation, every camera/pass and UI. Record fixed-size histories
and summarize p50/p95/p99 once per second. Avoid allocating or uploading an event per contact. Export an
on-demand local diagnostic file with build, scene, route, simulation rate and relevant metrics; no paid
observability service is required.

Chrome's Long Animation Frames API identifies frames delayed over 50 ms, but that threshold misses many
16.7–50 ms hitches relevant to a 60 Hz game. Keep our own frame interval histogram and input timestamps.
Feature-detect the observer. [Current LoAF guidance](https://developer.chrome.com/docs/web-platform/long-animation-frames),
[DevTools runtime analysis](https://developer.chrome.com/docs/devtools/performance).

### Fixed clocks and overload handling

Carry elapsed-time remainder in a fixed accumulator; tag inputs and snapshots by tick. Keep a bounded catch-up
budget with measured headroom. Do not increase physics `dt` arbitrarily when behind, silently speed up the
match clock, or discard time while reporting a healthy room. If the authoritative host cannot recover, report
degraded simulation rate and stop admitting extra rooms. Transient stalls need a documented recovery policy.
Foundational accumulator reference: [Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/).

For rollback, bound **time and active work**, not only the number of steps. Replaying 90 steps through 150
contacts can be much more expensive than 90 empty steps. Keep one coherent completed result for display; do not
publish half a contact island. If replay cannot finish within its configured latency budget, resynchronize or
reduce speculative lead visibly rather than changing physical rules only for the joining player.

### Physics data and broadphase

Reuse arrays, Maps or typed-array arenas after measuring allocation hot spots. Pool per-snapshot rollback
scratch capacity; clear logical lengths without exposing old entity IDs. Cache immutable CAD shapes, local
transforms and material lookups. Rebuild only moving group bounds and invalidated contact caches. Batch JS/WASM
state access; a bridge call for every triangle/contact can erase a solver's native speed advantage.

Use the existing floor grid as the starting point. For 456 fuel, an unfiltered all-pairs pass would consider
103,740 unordered pairs; a grid removes irrelevant candidates but cannot eliminate true dense pile contacts.
Use height-aware queries for airborne/stacked fuel and a static BVH/shape tree for field geometry. Compare broadphase
output against brute force in small randomized scenes so optimization never removes real contacts.

Sleeping must preserve collisions. A moving bar, roller activation, changing support, gravity change, net
movement or contacting ball must wake affected bodies. A moving mechanism's swept bounds should query sleepers.
A rotating roller whose geometric AABB is unchanged still needs contact wake behavior when powered.
[Jolt sleeping/island behavior](https://jrouwe.github.io/JoltPhysics/#sleeping-bodies).

### Workers: useful after a simulation boundary exists

Extract a DOM-free core before moving it. It should accept numeric input/state, advance fixed ticks and emit
numeric poses/events. Rendering, gamepad polling, sound and menus remain outside. The same core should support
single player, authoritative rooms and client replay. Test parity before introducing threads.

Start with a dedicated Worker and pooled **transferable ArrayBuffers**, with a buffer returned for reuse after
the receiver is finished. Use sequence/tick IDs and bounded queues so stale work is superseded safely. Measure
input-to-render delay: moving CPU work off the main thread can improve responsiveness while adding message
latency. It does not reduce the total arithmetic automatically.

SharedArrayBuffer/multithreaded WASM is a later optional path. It requires cross-origin isolation and safe
publication/Atomics rules. COOP/COEP can affect CDN assets and OAuth popups; current optional accounts must keep
working. Retain a non-isolated transferable-buffer fallback and test both hosting domains. Never block the main
thread waiting for a worker. [Current isolation requirements](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated),
[transfer semantics](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage).

OffscreenCanvas is another independent choice. The Three manual demonstrates moving render code and events,
but its introductory Chrome-only support wording is stale: current MDN marks broad availability since 2023,
with varying support for individual capabilities. Feature-test the required context rather than copy the old
browser claim. [Three example](https://threejs.org/manual/pages/offscreencanvas.html),
[current MDN](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas).

### Rendering without losing the game's graphics

Preserve current graphic settings, PBR options, crowds, shadows, robot detail and all views. Optimize redundant
work before changing user-selected quality:

- Instance repeated objects and group compatible **static** meshes by material without merging moving CAD
  mechanisms into the chassis. Keep picking and source-node metadata usable in the importer.
- Keep per-camera fuel culling/near-far draw sets. Ensure camera bounds include a ball's radius and deformed
  net extent. Offscreen objects still cast relevant shadows and participate in physics.
- Reuse render scratch matrices and update instance/color buffers only when needed. A stationary ball on a
  moving robot still changes world pose; a dirty flag must account for parent motion.
- Count the full frame: main view, both splitscreen cameras, shadow pass, arena screen and postprocessing.
  Throttle only redundant static redraws or already-designed auxiliary update cadence; keep all content available.
- Warm shader variants and model resources before a ranked countdown. Avoid compiling a material on the first
  shot/contact. Profile transparent hopper/net overdraw separately from triangle count.
- Use compressed GPU texture formats where compatible and validate color/alpha/normal quality. PNG/WebP
  download size is not VRAM usage. Dispose removed models, render targets and old CAD preview resources.
- Treat WebGPU/modern Three migration as its own measured compatibility project. Preserve a functioning
  WebGL route for school devices. A newer backend will not solve CPU rollback or contact-timeline errors.

References: [PlayCanvas optimization guidance](https://developer.playcanvas.com/user-manual/optimization/guidelines/)
and [MDN WebGL practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices).
Their advice to reduce features for performance is not authorization to do so in this project.

### Loading and long sessions

Keep CAD parsing/collision cooking in the existing import worker. Cache recipes by source and cooker version;
stream progress and allow cancellation. Don't keep raw triangles, decompressed assets and several obsolete
collision grids alive after an import if no active feature needs them. Validate repeated robot swaps, replays,
room reconnects and editor entry/exit for retained memory, event handlers and worker leaks.

Host immutable assets by content hash and ensure compatible loader/cache invalidation. Avoid downloading a
new model or cooking its collisions during an active match. Keep community-robot transfer bounded and cancelable;
model downloads must not queue behind or block realtime state delivery.

## 10. Verification and benchmark plan

### Required scenarios

| Family | Scenarios | Measure |
| --- | --- | --- |
| Robot–robot | Centered, offset, corner, wall-backed push, six-body scrum, different masses/bumper sizes | Momentum, passive energy, yaw, penetration, chatter, host/client agreement |
| Robot–fuel | Full-speed face/corner push, reverse, stop, wall pin, pile of 150, raised bumper | Minimum separation, compression, spurious ejection, spin and end-state error |
| Ball surfaces | Flat/tilted sheet, coplanar seams, curved bar, trench top, transitions from airborne | Roll-off time, stop distance, bounce ratio, energy, sleep/wake |
| Intake | Deploy/retract through fuel; all intake types; full hopper then shoot; angled approach; obstruction | Continuous path, gap clearance, roller slip, motor/force limit, no duplication/loss |
| Hopper/net | Empty to full, 120 capacity setting, hard turn/brake, deployed/stowed net, trench squeeze, spill | Packing/contact error, valid exits, force budget, stable count and no tower penetration |
| Shooter | Full versus empty hopper, immediate stop-and-shoot, hood sweep, near/far hub limits, trench shot | Exit velocity/angle, scoring-plane crossing, repeatability, no collider bypass |
| Online | Two and six drivers, browser/dedicated hosts, each transport, competing intakes, restart/rejoin | Input age, authoritative rate, snapshot age, correction distribution, ownership/event consistency |
| Views/lifecycle | DS, chase, overhead, split, arena display, replay seek, editor, optional auth, hidden tab | Per-view cost, visual contact consistency, memory recovery, ranked eligibility preservation |

Use every built-in robot, then imported 1706/2910/9128 and at least one unusually tall/wide/fast-moving fixture.
Test 48 and 456 field fuel, dense local piles, nearly full hoppers and multiple deployed intakes. Randomized
scenes should be seeded and saved when they fail.

### Network conditions

Run clean local baseline, then **added end-to-end RTT** of 50, 100, 200 and 350 ms. State explicitly whether the
harness delays one or both directions. Add symmetric and asymmetric jitter, loss/reordering on the datagram
path, and burst/stall behavior on the reliable path. TCP packet loss normally appears to the application as
delay, not arbitrary missing WebSocket messages; test that distinction.

Include 250 ms and 1 s delivery stalls, a CPU hitch, tab hiding, host slowdown, clock-offset changes and route
fallback. Test simultaneous claims/captures of one ball, lost/reordered lifecycle events, a stale keyframe,
late packets after restart and leadership handoff. Retain failed traces. Existing `netstable`, `netbumperwire`,
`netcollisions`, `netdrivesync`, `netmechlead`, `netrejoin` and `serverroom` tests are useful starting points;
they do not replace actual route tests on a managed school browser.

### Suggested acceptance gates, not measured promises

- **Frame budget:** on a named reference laptop at a specified quality/resolution, aim for 60 Hz play with p95
  total frame time ≤16.7 ms, track p99 and frames over 33.3 ms, and keep simulation/replay headroom. Publish the
  actual result if the device cannot meet it; do not lower graphics or accuracy silently to pass.
- **Authority:** sustain approximately 1 simulated second per wall second over full matches, record drift and
  catch-up backlog, and qualify room capacity at the chosen load. An overloaded host is not a client smoothing bug.
- **Input response:** local input reaches the next scheduled simulation opportunity without waiting for a
  snapshot. Record event-to-step and step-to-submission separately; actual input-to-photon needs display measurement.
- **Contacts:** no missed rigid wall/plate passage in swept fixtures; no unexplained energy gain; symmetric
  head-on pushing does not acquire systematic yaw. Specify separate tolerances for rigid penetration, foam
  compression and render separation using the geometry's real resolution.
- **Time-step convergence:** halving the tested step should converge trajectory, contact outcome and force
  response within declared tolerances. Significant changes identify an under-resolved scene.
- **Networking:** measure physical prediction error at matched ticks, separately from render offsets and
  interpolation age. No repeated application of one correction, backward ownership transitions or duplicate score.
- **Preservation:** all existing modes, drivetrain choices, controller mappings, game rules, stock DS-only ranking,
  imported robot workflow, replays and graphics settings remain available. No new hosting/service charge.

Centimeter-rounded positions have up to 5 mm error per axis for one point; two independently rounded ball
centers can have nearly 17.3 mm relative 3D error in the worst direction. That is a simple quantization bound,
not measured penetration. Do not set a submillimeter network contact gate while ignoring this encoding or
hide the error inside an arbitrary foam coefficient. Use appropriate state precision or contact-aware rendering.

Record raw displacement, elapsed frame time and normalized motion together. A ball physically moving during a
100 ms stalled frame is not automatically a netcode teleport, but the stall remains a user-visible failure.
Never normalize it away and then claim smooth gameplay. Existing geometric/time bounds should not be loosened
solely because a candidate fails.

For engine comparison, use warmups and multiple alternating runs, report medians and tail latencies, save exact
builds and hardware/browser/route metadata, and measure end-to-end JS/WASM transfer cost. Pair CPU-only fixtures
with real GPU runs; SwiftShader timing is not a laptop graphics benchmark. Use free built-in tools and local
JSON/trace artifacts. No benchmark-hosting or analytics subscription is necessary.

## 11. Ordered implementation backlog

| Priority | Concrete work | Main source boundary | Exit condition |
| --- | --- | --- | --- |
| P0 | Capture baseline traces and per-subsystem timings on current main | `NETSTAT`, `frameInner`, `netFuelLocal`, `netFuelRollback`, render passes | Same build/scene reproduced; actual hitch owner identified |
| P0 | Unify floor/bumper/fuel contact primitives used by host, local prediction and rollback | `impulsePair`, `fuelCarpet`, fuel pair loops, `RobotContacts` | Identical tick/input/state yields matching outcomes in parity fixtures |
| P0 | Introduce carried fixed clocks and explicit tick/epoch IDs without changing physical cadence | `frameInner`, `netPredictStep`, input history, snapshots | 30/60/144 Hz and hitch runs agree on simulated time and match lifecycle |
| P1 | Persistent face contacts, bounded energy-safe correction and explicit material-pair response | `src/robot_contacts.js`, common fuel contacts | Pushing, seam, slope, rolling, corner and energy suites pass unchanged bounds |
| P1 | CAD collision recipes, hole-preserving primitives/compounds, swept mechanisms and overlays | `robot_processing.mjs`, worker, `robot_interior.js`, editor | Import fixtures validate throat/storage/shooter clearance across poses |
| P1 | Contact-aware local prediction set and complete rollback state | `netFuelRollback`, `netFuelLocal`, nearby remote contacts | Competing robots/piles remain coherent under the network matrix |
| P1 | Pool measured rollback scratch allocations and batch state access | Local fuel/grid/snapshot preparation | Lower p95 CPU/GC in identical scenes, same physical results |
| P2 | Matched Jolt/Rapier/custom collision prototypes outside production | A small DOM-free experiment harness | Evidence-based engine decision covering realism, CPU, reset memory and restore |
| P2 | Extract simulation core, then optional Worker execution | `step`, `stepSplit`, context state, game events | Main-thread/worker parity and measured responsiveness improvement |
| P2 | Optimize remaining multi-view/render/asset bottlenecks | `fuelView`, render targets, material and model lifetime | Real-device full-frame improvement while preserving selected quality/features |
| P3 | Optional headless core server and transport experiments | `server/dedicated.mjs`, stable protocol adapter | Proven benefit on existing hardware/routes, no new required paid infrastructure |

Do not combine all phases into one physics rewrite. Review each as a separate GitHub change with baseline,
candidate evidence, known limits and a small rollback surface. The owner currently wants **GitHub visibility
without website deployment**, so branch commits are the delivery mechanism until instructed otherwise.

## 12. Handoff and remaining uncertainty

**Delivered research:** current-source audit, pinned 2026 examples and alternatives, physical contact/CAD design,
network/render/worker tradeoffs, baseline fixture results and an ordered implementation plan. Runtime physics,
UI, protocol, assets and deployments are unchanged by this branch.

**Not established:** a winning collision engine, calibrated foam/contact coefficients, real MK5n on-carpet
turning accuracy, real-laptop frame percentiles, school-browser route success or six-driver WAN capacity. The
passing numerical invariants are valuable but do not prove all physical behavior is correct.

**Next developer:** fetch newest main again before implementation; it can change independently. Keep
`codex/swerve-ground-review` separate. Its November 7 tests and prototype contact fixes describe an older
baseline, and later coupled-drive edits were not fully validated. Do not cherry-pick them wholesale into the
newer drivetrain builder and fuel rollback code. Reproduce any remaining defect on current main first.

The earlier unfinished files were separately saved in
[`a4a7128` on the WIP drivetrain branch](https://github.com/DavidCui5829/frc-drive-trainer/commit/a4a7128).
Its [checkpoint warning](https://github.com/DavidCui5829/frc-drive-trainer/blob/codex/swerve-ground-review/docs/SWERVE_WIP_CHECKPOINT_2026-11-13.md)
records the unvalidated edits and known failed intermediate bounds. This prevents lost work without presenting
it as a production-ready physics change. It is not included in this research branch's runtime.

See [verification JSON](BROWSER_SIM_VERIFICATION_2026-11-13.json), [research index](README.md),
and [repository handoff](../HANDOFF.md). No deploy command, main push or release promotion is part of this task.
