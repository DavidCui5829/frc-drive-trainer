# Online multiplayer

**Status: built (option A below).** Menu → Online. One driver clicks *Host a room*; teammates type its 4-letter code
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
the results screen offers only *Return to lobby* (back to this room) and *Return to menu* (leaves the room; for the host
this closes it). Rumble only follows your own robot: another driver's intake never shakes your controller.

How it works (`ONL` and the `net*` functions in `src/sim_src.html`):

- **Transport:** WebRTC data channels via [PeerJS](https://peerjs.com) 1.5.4 (cdnjs, jsdelivr as fallback), its free
  public signalling server, Google and Cloudflare STUN and the PeerJS TURN relays. Room code `ABCD` = peer id
  `awtybots5829-rebuilt-abcd`. Nothing to run or pay for. Protocol version 3: a page of another version is refused
  with a message instead of half-working.
- **Host authoritative:** the host's page runs the match. Each joiner is one more driver context on the host (the same
  machinery as splitscreen), fed by the joiner's controls (sticks after deadband, buttons), ~30 messages a second; if
  none arrive for a second the robot gets neutral controls. Robot-vs-robot contacts are checked for every pair.
- **Hidden host tab:** a browser gives a hidden or covered tab no animation frames, which would freeze the room. While
  hosting, a worker timer runs the simulation and the snapshots (without drawing) whenever frames stop; each joiner's
  controls arriving do the same if the worker is not allowed. Tested with the host in a background tab
  (`tests/online_tabs.mjs`).
- **Snapshots:** 20 a second: every robot's pose, velocity, module angles, mechanism state, battery; the clock, phase,
  shift order and score; fuel as 16-bit cm positions, only the pieces that changed, with a full refresh every 2 s and
  for each new joiner. Fuel held or feeding in a robot is sent in that robot's frame with the holder's id, so every
  page draws it inside the robot where that page shows the robot (and the hopper net shapes around it). Match
  sounds, the results screen, seat changes and "match started" are sent as events; the roster (names, seats, robots,
  ping) once a second.
- **Joiners:** other robots and the fuel are drawn 100 ms in the past, interpolated between snapshots. The joiner's own
  robot is **predicted**: the page runs the same drivetrain physics for it locally, so it answers the sticks at once,
  and each snapshot pulls it toward the host's state extrapolated by half the measured round trip (eased over
  ~120 ms; snapped if more than 1 m or 1 rad off). Prediction runs at the host's measured sim speed, so a slow host
  computer doesn't make joiners run ahead. If the link drops, the joiner reconnects on its own for 30 s (2 minutes
  while the host is reloading for a robot change).
- **Tests:** `tests/online.mjs` (two browsers: join, drive, held fuel drawn inside both robots, match, leave),
  `tests/online_tabs.mjs` (host in a background tab), `tests/lobby.mjs` (wrong code, invite link, seats, start spot,
  rename, start/end match, robot changes by a joiner and by the host, older page refused, host closing the room).

Why not the MoSim model (each player simulates its own robot and the fuel it touches, the host settles ownership)?
Measured here, a 6-driver room costs the host about 0.2 s of CPU per second of play (1 robot: 0.04 s), so the host is
not the bottleneck; that model sends more (robots 50/s and fuel 25/s, relayed through the host, against 20/s here) and
brings its own known problems (fuel stuck in or dropping through robots when ownership changes, pushes that disagree).

Limits: the host's computer does all the physics for everyone; fuel pickups and collisions with other robots are
host-only, so a joiner sees them corrected a moment later; no TURN of our own (PeerJS's shared TURN covers most school
and home networks, but not all).

---

## Original options and recommendation (kept for reference)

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
