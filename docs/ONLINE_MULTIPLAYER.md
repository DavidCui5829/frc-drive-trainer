# Online multiplayer

**GitHub-only experimental branch:** `codex/frs-netcode-integration` adds optional full-room
input rollback (protocol 9 / capability rb:2), plus blocky robot shadows. Snapshot mode
remains the default. Nothing was deployed. See the [2026-11-17 handoff](CLAUDE_NETCODE_HANDOFF_2026-11-17.md)
for implementation, tests and limits; older status text below describes the established mode.

**Status: browser-hosted and dedicated server rooms are available.** Menu → Online. One driver clicks *Host a room*; teammates type its 4-letter code
and click *Join*, or open the invite link (`?room=CODE`, from *Copy link*). Up to six drivers, three per alliance.

**Joining** goes through named steps, each with a time limit, and the status line says which one it is on:
getting ready (loading PeerJS) → reaching the connection server → opening a link to the room → found the room,
joining (the host answers "setting up your robot") → in the room. A step that runs out of time, or fails, ends with
a plain message and *Try again*: no room with that code, the connection server can't be reached, the link to the
host's computer couldn't be opened (strict school or work Wi-Fi; try a home network or a hotspot), the host's page
didn't answer, or the two pages are different versions (both reload). *Cancel* stops a join at any point.

**The room screen** (after hosting or joining): the room code with *Copy code* and *Copy link*; blue and red columns
with three stations each (name, *Host* / *You* tags, robot, ping); click an open station to move there, or *Switch
alliance*; your robot (changing it reloads the page and rejoins, or for the host reopens the same code, which the
joiners reconnect to on their own); your name; and the starting-spot map, which also shows where the other drivers
are. Seats and robots change between matches only. The host has *Start match* (joiners are taken to the field),
*Restart match* and *End match*; everyone can *Drive* while they wait. Menus never drive the robot. When a match ends,
the results screen counts down from about 9 s ("Back to the room in N s"). Since 2026-11-24 the host then ends the match
by itself, 10 s after it was over, and everyone is back in the room screen. *Return to lobby* (back to this room now) and
*Return to menu* (leaves the room; for the host this closes it) still work during the countdown. A driver who joins while a
match runs watches it and drives from the next match (see *Watching a room*). Rumble only follows your own robot: another driver's intake never shakes your controller.

How it works (`ONL` and the `net*` functions in `src/sim_src.html`):

Integration branch note (2026-11-16; not deployed): controls carry bounded,
acknowledged history to recover lost transitions within the host's playout buffer,
and joiner physics preserves fractional tick time across render frames. Exact room
save/restore is tested as groundwork for rollback. The playing mode below remains
host authoritative; see `NETCODE_REWRITE.md` for the remaining input-only rollback work.

- **Transport:** WebRTC data channels via [PeerJS](https://peerjs.com) 1.5.4 (cdnjs, jsdelivr as fallback), its free
  public signalling server, Google and Cloudflare STUN and the PeerJS TURN relays. Room code `ABCD` = peer id
  `awtybots5829-rebuilt-abcd`. Nothing to run or pay for. Protocol version 7: a page of another version is refused
  with a message instead of half-working.
- **Host authoritative:** the host's page runs the match. Each joiner is one more driver context on the host (the same
  machinery as splitscreen), fed by the joiner's controls (sticks after deadband, buttons), control changes immediately, repeated at up to 30 messages a second; if
  none arrive for a second the robot gets neutral controls. Robot-vs-robot contacts are checked for every pair.
- **Hidden host tab:** a browser gives a hidden or covered tab no animation frames, which would freeze the room. While
  hosting, a worker timer runs the simulation and the snapshots (without drawing) whenever frames stop; each joiner's
  controls arriving do the same if the worker is not allowed. Tested with the host in a background tab
  (`tests/online_tabs.mjs`).
- **Snapshots:** 30 a second: every robot's pose, velocity, module angles, mechanism state, battery; the clock, phase,
  shift order and score; fuel as 16-bit cm positions, only the pieces that changed, with a full refresh every second and
  for each new joiner. Fuel held or feeding in a robot is sent in that robot's frame with the holder's id, so every
  page draws it inside the robot where that page shows the robot (and the hopper net shapes around it). Match
  sounds, the results screen, seat changes and "match started" are sent as events; the roster (names, seats, robots,
  ping) once a second.
- **Joiners:** other robots and loose fuel share a buffered host timestamp (normally about 66 ms behind the
  estimated host timeline, rising with jitter and missing snapshots, capped at 350 ms). Robot interpolation uses
  velocity without overshooting collision endpoints; there is no separate robot-only latency lead. Fuel ownership
  transitions blend in world coordinates before attaching to the new owner. Slow-fuel noise filtering cannot trail
  its sample by more than 1 cm. These are visual operations; the host still owns physical contacts and scoring.
- **Other robots near yours (2026-11-13):** each robot's row in a snapshot ends with the chassis velocity its driver is
  commanding (`botCmd`, from the module targets the robot code set, field coordinates) and a marker (7777). The joiner carries
  the host's state forward to now toward that command at the drivetrain's acceleration (`netPredict`), as FRS's rollback
  holds the other driver's last input; rows without the marker (older pages, replays) are carried at constant velocity.
  Every other robot is drawn at that present pose (Settings -> Other robots where they are now; off restores the old
  view: only robots within 0.8 m of yours in the present, the rest ~0.17 s in the past). A robot whose driver asks for
  speed it does not get in two snapshots running (a wall, a pushing match) is carried at its own speed (`netBlocked`).
  Revisions are smoothed over 30 ms within 0.8 m of this page's robot (it is also the collision pose) and 120 ms elsewhere
  (FRS's other-player offset). Measured (tests/_remotedraw.mjs, simulated 130 ms round trip, 1/7 loss, jitter): drawn
  lag 160-180 ms -> -30 to -40 ms; distance from the true position at the same moment, median ~20 cm -> 4.6-5.9 cm;
  netjitter frozen frames 5.4 % -> 0.2 %.
- **Pushing another robot (2026-11-13):** this page's contact with another robot shares the overlap by mass
  (`NET_PUSH_OPTIONS`, position only); the other robot's share is kept as an offset on its pose (`netPushX/Y`, at most
  0.4 m) that fades over about one round trip, when the host's snapshots carry the push. Blocked robots stay kinematic.
  Measured (netcollisions, joiner's largest one-frame correction): straight 4.1 -> 3.0 cm, head-on 3.5 -> 1.9 cm.
- **Two FRS ideas tried and measured (2026-11-13), both shipped as settings, off by default:**
  - *FRS-style corrections to my robot* (`netSnapCorr`, FRS `DrawnOffset`: the physics takes the host's correction at
    once and only the drawn robot eases over 60 ms, at most 10 cm / 0.08 rad). Driving alone under jitter both look the
    same (largest drawn step 0.2-0.4 mm a frame); in a pushing match (netcollisions) the joiner's robot jumped up to
    4.4 cm in one frame against 2.1 cm with the default blend, outside the test's bound.
  - *Rollback other robots* (`netRollback`): each host row also carries the robot's four module commands (target angle,
    speed, voltage; `NET_SP_MARK`), and the joiner restores every other robot to the host's state, re-runs it to now
    through the full drivetrain (`netRbRun`: steering, motors, tyres, walls, bumps, this page's robot from its history),
    keeps running it between updates and draws the jump away over 120 ms (FRS's other-robot offset, at most 25 cm).
    Full momentum exchange with this page's robot made two drivers pushing head-on spin the joiner (netcollisions), so
    the contact is position only, shared by mass. Measured with one other robot (two-browser probe, two runs):
    drawn error p95 18 cm (off: 31-43 cm), median 4.7-6.4 cm (off: 4.6-5.1); cost 2.1-2.9 ms a frame per other robot
    (off: 0.4 ms for the whole of `netDraw`), worst frame 54-63 ms when a re-run covers a long gap. netcollisions,
    contactflow, netbumperwire, netjitter, netloss, netbar, netice, netfill and netdrivesync pass with it on;
    netinteractions does not (it edits a row in place, which rollback reads once per new row). Not clearly better, and
    with five other robots it would cost ~10-15 ms a frame, so it stays a setting for drivers to try.
- **Watching a room (2026-11-16):** a joiner's hello with `watch:1` gets a driverless seat on the host (`ghost`, as the server
  room's own slot: not simulated, not in snapshots or the roster, no driver station, not counted toward the six drivers; at
  most `NET_WATCH_MAX` = 6). The watcher's page draws every robot from snapshots (`netDraw` with me = -1), sends pings but no
  controls, keeps its own robot off the field and hidden, and its camera follows a driver (`netWatched`, Tab for the next).
  `tests/netwatch.mjs`. On the Online and LAN cards the **Just watch** switch (`ONL.wantWatch`) applies to the code boxes and
  the room list, full rooms too. The roster's `look` list names who is watching on every room screen. A spectator who picks an open
  station joins again as a driver asking for it (`netWatchToDrive`); the host ignores seat, robot and start messages from a watching
  seat, which used to put a robot there that nobody drove. `tests/watchroom.mjs` (2026-12-22).
- **Joining during a match (2026-11-24):** a driver's hello while a match runs or shows its results (`match.on`) gets a watching
  seat like the above, marked `late`. It counts toward the six drivers, and the roster's `wait` list names it on every room
  screen. When the match ends (the automatic end, *End match*) or the next one starts, `netPromoteLate` gives each waiting
  driver a free station (the one asked for if free) and sends a second `welcome` on the same link, so that page becomes a
  driver's in the room screen without reconnecting. Watching seats are not part of a rollback room (`simCtxs`): before, every
  watcher who joined during a rollback match restarted the room for everyone and rewound it to its last confirmed frame.
  `tests/netlatejoin.mjs`.
- **A link that drops during a match (2026-12-22):** the robot stays on the field, stopped, and waits 30 s (`NET_AWAY_MS`) for its driver, as a real robot that
  lost its radio; the roster row says so (`away`). It used to be taken off, and the driver, back two seconds later, came in as somebody who joins during a match
  (above), or stood outside a private room. On the host a link that closes by itself goes through `netHostClosed`, one that is ended (goodbye, kick, silence) through
  `netHostEnd`. A hello from the same browser (`cid`) with the same robot takes the seat back (`netSeatOf`, `netTakeBack`), also while the old link still looks open;
  a private room lets a driver back in for two minutes without asking (`netLostLately`). In a rollback room the waiting robot has neutral controls, and the return
  starts the room again from the last state all pages agree on (the others' match stands still for about half a second).
  The joiner's page finds a dead link itself (`netLinkWatch`): a browser can call it open for minutes. After 3 s without a word from the host it says so; after 8 s
  (16 s over a room server's WebSocket) it gets a new link, but not while the browser still reaches the other computer, whose page is then only busy.
  It gives up after 30 s and offers *Try again*. A page that goes away in the middle of a match (a reload, a crash) counts as a dropped link: it says `gone` instead of `bye`,
  and the tab keeps the room's code (`netSeatKeep`, sessionStorage, 30 s) and joins again when it loads. A host with people in the room is asked by the browser before the page
  closes (`beforeunload`), since the room ends with it. `tests/netreturn.mjs`, `tests/netrejoin.mjs` (room server).
- **New netcode (rollback):** plan and progress in `docs/NETCODE_REWRITE.md`.
- **Known gap:** fuel the joiner knocks follows the host's copy, where the joiner's controls arrive about a trip late:
  measured, the knocked ball's path runs ~35 cm off the host's and comes to rest ~30 cm away, then glides back. Fixing it
  needs the host to compensate the joiner's lag (rewind its contacts to the joiner's time), the next step.
- **Your own robot:** the same drivetrain and field contacts run locally so the controls answer immediately.
  Reconciliation compares the host's last acknowledged input with the matching prediction history. Large corrections
  reset that history, preventing the same correction from being applied twice. Remote robots are kinematic contacts
  locally; only the host changes their authoritative state. Growing the interpolation buffer does not delay local inputs.
- **Server rooms:** `server/dedicated.mjs` runs the same authoritative browser simulation without a driver in slot 0.
  Players use its WebSocket relay over a free Cloudflare tunnel. Snapshot framing and model-transfer behavior remain
  shared with browser rooms. Hidden/server hosts publish fuel directly from simulation state and skip invisible mesh
  transforms. See `server/README.md` for setup and `TUNNEL=0` local testing.
- **Tests:** `tests/online.mjs` (two browsers: join, drive, held fuel drawn inside both robots, match, leave),
  `tests/online_tabs.mjs` (host in a background tab), `tests/lobby.mjs` (wrong code, invite link, seats, start spot,
  rename, start/end match, robot changes by a joiner and by the host, older page refused, host closing the room).

**Performance notes (2026-11-13), compared against FRS.** The owner obtained permission to reference the FRS
(rebuilt.frsim.com) client code, and we read it while chasing lag reports in online and splitscreen play. FRS runs its sim in
a Web Worker at a fixed 60 Hz step, caps the catch-up work per frame (at most 6 steps, at most 0.25 s of frame time),
sends packed binary snapshots (keyframes plus deltas, fuel as 16-bit positions), smooths remote motion with an
adaptive playback delay, and has graphics levels where small objects stop casting shadows below "high". We already had
the binary snapshots, 16-bit fuel and the adaptive delay. What we took from it:

- *Bounded catch-up work:* the joiner's fuel rollback (`netFuelRollback`) re-runs at most 90 steps per host update
  (4 ms steps up to 360 ms behind; longer steps beyond that), so a lag spike cannot turn into one long frame. Fuel
  at rest that nothing touched last step is skipped.
- *Cheaper small objects, same features:* every fuel's pose lives in one shadow-only mesh (a low-poly ball on its own
  layer, `FUEL_SHADOW_LAYER`, seen only by the sun's shadow camera). Each view, including each splitscreen half and
  the arena screen, draws only the fuel inside it (`fuelView`): the full ball within 6 m, a lighter one beyond. Unlike
  FRS's lower levels, fuel keeps its shadows.

And one fix of our own, found while profiling: the joiner's local fuel step tested every claimed ball against every
reachable one (about 700,000 pairs a frame when pushing into a pile of 150). It now uses a grid (`netFuelGrid` /
`netFuelNear`). We did not move the sim into a Worker: that would be a large rewrite of a single-file sim whose
rendering, splitscreen and netcode share state directly.

Why not the MoSim model (each player simulates its own robot and the fuel it touches, the host settles ownership)?
Measured here, a 6-driver room costs the host about 0.2 s of CPU per second of play (1 robot: 0.04 s), so the host is
not the bottleneck; that model sends more (robots 50/s and fuel 25/s, relayed through the host, against 20/s here) and
brings its own known problems (fuel stuck in or dropping through robots when ownership changes, pushes that disagree).

Limits: the host's computer does all the physics for everyone; fuel pickups and collisions with other robots are
host-only, so a joiner sees them corrected a moment later; WebRTC reachability still depends on the configured TURN/STUN route. Server rooms offer the existing WebSocket route.

---

## Original options and recommendation (historical reference)

# Online multiplayer: options and recommendation

Scope: up to ~10 AwtyBots members, a few at a time (one match = up to 6 drivers). No public matchmaking, no accounts.

## What the sim already gives us

Splitscreen (section 4.6 of the README) runs each driver as a **context** (`useCtx`): own robot, mechanism state,
battery, inputs, settings copy and camera, with fuel, hubs, score and the match clock shared. An online driver is the
same thing with its inputs arriving over the network instead of from a local controller. The alliance slots on the
score bar and the results screen already read from `drivers()`, which is where remote players would be added.

## Options

| | How it works | Needs running | Fit for us |
|---|---|---|---|
| **A. Host in a browser (recommended)** | One teammate clicks *Host*; their browser runs the authoritative sim. Others join with a room code. Peers connect directly over **WebRTC data channels**; a tiny signalling service only swaps the connection offers. Clients send inputs (≈50 Hz), the host sends state snapshots (≈30 Hz) and clients interpolate. | A free signalling endpoint (e.g. a Cloudflare Worker + Durable Object, or PeerJS's public server to start). A **TURN relay** for networks that block direct peer connections (school Wi-Fi often does). | Best: no machine to keep on, the host is whoever is playing, the existing contexts carry over. |
| B. FRS-style: server on a spare computer | A Node process runs the sim headless (or relays), exposed through a **Cloudflare Tunnel**; everyone connects with WebSockets. | That computer must be on and online whenever someone plays; someone maintains it. | Works (FRS does this), but adds a machine and an always-on dependency for a team of ten. |
| C. Hosted relay/server | Same as B but on a cloud host (Workers/Durable Objects as the room, or a small VM). | A cloud account and, for a VM, upkeep. | Reasonable later if browser hosting proves unreliable. |

## Recommendation: A, in three steps

1. **Room + signalling.** A Worker with one Durable Object per room code: holds the host's offer, the joiners' answers
   and ICE candidates, then forgets them. Start with PeerJS's hosted server to prototype without writing any backend.
2. **Netcode in the page.**
   - Joiner → host: inputs only (sticks after deadband, triggers, buttons), sequence-numbered, unreliable/unordered channel.
   - Host → joiners: snapshot of every robot pose/velocity/mechanism state, the match clock and score, and the fuel that
     moved since the last snapshot (sleeping fuel is skipped; positions quantised to 1 cm). Reliable channel for events
     (match start/reset, scoring, results).
   - Joiners render 100 ms in the past and interpolate; their own robot can be predicted locally and corrected.
   - The host keeps running `stepSplit`-style contexts, one per driver; a joiner's camera/HUD use its own context.
3. **TURN.** Add a TURN service (Cloudflare and others offer one; check current free limits) and pass its credentials
   from the Worker, so school and home networks that block peer-to-peer still connect.

Rough bandwidth with 6 drivers and a full field: inputs are tiny; snapshots are a few KB each at 30 Hz, so a few hundred
KB/s out of the host in the busiest case (most fuel is asleep), which home upload links handle.

## Open questions before building

- Should every client see the host's physics exactly (host authoritative, ~50–100 ms input delay for joiners), or do we
  want lockstep? Host-authoritative is simpler and tolerant of packet loss; recommended.
- Who may start/reset a match and change settings (host only is simplest).
- Whether to record matches (snapshots are already the replay format).

## Rollback default (2026-11-17)

Online matches run in rollback by default (Settings: Rollback netcode, host / room leader). Each page simulates the whole
room from numbered controls; the host relays controls, sends a checksum every second and repairs a disagreeing page
from a checkpoint. A page that cannot keep up for 3 s moves the room to host snapshots for the rest of the room.
Watchers always get host snapshots. Details and measurements: NETCODE_REWRITE.md.

Since 2026-11-23 a joiner's room clock follows the host's clock for the whole match. The estimate comes from ping
answers stamped with the host's time, using the fastest round trip. Robot corrections from late controls are drawn as
a short fade (0.12 s; 30 ms near your own robot) instead of a jump. Replays finish within one display frame where they
fit in 24 ms. The joiner's ping is now the median of recent answers, leaving out answers held up by a busy page.
Measurements: [NETCODE_REWRITE.md](NETCODE_REWRITE.md#room-clock-replays-on-screen-and-draw-pacing-november-23-2026).

Since 2026-11-24 the browser does not decide whether a room uses rollback. Each page sends a hash of its physics math
(`SIM_MATH`), and the host compares the hashes. With the page's own math functions, Chrome, Edge, Firefox and Safari's
engine give the same hash and simulate the same bits. A driver whose hash differs puts the room on host snapshots from the
start, with a message that names that driver.
[Measurements](NETCODE_REWRITE.md#every-browser-engine-in-rollback-november-24-2026).
