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
