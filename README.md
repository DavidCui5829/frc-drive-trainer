# FRC Drive Trainer — 2026 REBUILT edition

A browser driver-training simulator for teams 5829 and 9995. You stand behind the driver station glass on the official
2026 REBUILT field and drive a swerve robot whose physics come from the real robot code and logs:

- **Drive base:** SDS MK5n R2 with Kraken X60 drive / Kraken X44 steer, simulated from `TunerConstants.java` and fitted to
  the team's own SysId logs (voltage control, current limits, wheel slip, battery sag, 100 Hz CAN 2.0 timing).
- **Field:** official FIRST field CAD (REBUILT elements + AndyMark perimeter) for both the visuals and the collision map,
  including the bumps you drive over and the trench you drive under.
- **Robots:** 5829 (Goldfire4, wide rear shooter + slapdown intake + sliding hopper) and 9995 (Offseason-Kraken, turret +
  rack-and-pinion intake), built from each team's CAD, with mechanisms that behave like their robot code
  (shot lookup tables, auto-aim, hood tuck under the trench, intake/hopper state machines).
- **Game:** fuel on the floor and in the hopper, shooting with drag and backspin lift, hub scoring with the alliance shifts
  and hub lights, full Singleplayer matches (20 s auto + 2:20 teleop) with the G303 start rule, drills, a training plan, a
  defender bot, an FRC-broadcast score bar and a hanging arena screen.
- **Two drivers on one screen:** local splitscreen (two controllers, or controller + keyboard, or both on the keyboard).
- **Looks:** optional *Realistic graphics* (ambient occlusion, bloom, anti-aliasing, sharper shadows, haze), a loading
  screen so the game opens fully rendered. The home screen uses a quiet centered launcher with team colors,
  Elastic-style pre-match setup and a broadcast scoreboard driven by the original match data.

The owner approved this UI for main on November 6, 2026. It combines the three primary home choices
(Singleplayer, Multiplayer, Robots), 5829-left/9128-right artwork, team colors and the compact broadcast HUD and
arena scoreboard with the latest gameplay, mouse controls, countdown and server-room fixes from main.
[UI-MAIN-INTEGRATION.md](UI-MAIN-INTEGRATION.md) records the integration and verification. Earlier UI review notes
and preview receipts are historical; their preview-only restrictions are superseded by this approval.

Main sites: <https://drive-trainer-5829.vercel.app> (the school-network address),
<https://5829-sim.pages.dev> and <https://frc-drive-trainer.davidcuizhh1.workers.dev> (shared Cloudflare data).

Everything is one HTML file plus a handful of compressed models. No server and no install: open `dist/index.html`.

---

## Contents

Optional account sign-in is available from the home header and Settings. Google, GitHub and Discord are supported through server-side OAuth; guest play and existing driver names remain available. Each provider requires its own server credentials and registered callback before live sign-in is enabled. See [account setup](docs/OAUTH_SETUP.md) for the confirmed production URL, migration, exact callbacks and local testing. Accounts currently store identity/session only; historical leaderboard entries are not automatically linked or migrated.

1. [Quick start](#1-quick-start)
2. [Controls](#2-controls)
3. [Repository layout](#3-repository-layout)
4. [How the simulator is put together](#4-how-the-simulator-is-put-together) (PathPlanner autos: [4.9](#49-pathplanner-autos))
5. [Where every number comes from](#5-where-every-number-comes-from)
6. [Asset pipeline: CAD → web models](#6-asset-pipeline-cad--web-models) (import your robot in the page: [6.7](#67-importing-a-robot-in-the-page-cad-values-test-drive-approval))
7. [Testing](#7-testing)
8. [Deploying](#8-deploying)
9. [**Next year: porting to a new game**](#9-next-year-porting-to-a-new-game)
10. [Drivetrain calibration from SysId logs](#10-drivetrain-calibration-from-sysid-logs)
11. [Troubleshooting and known limits](#11-troubleshooting-and-known-limits)
12. [History of the interface](#12-history-of-the-interface)

---

## 1. Quick start

```bash
npm ci
node tools/local-build.mjs  # writes self-contained and hosted outputs in dist/
node tools/preview.mjs      # keep running while reviewing the UI
```

Open [http://127.0.0.1:5829](http://127.0.0.1:5829) on this PC. The portable build wrapper uses the bundled Python
runtime when available; otherwise set `PYTHON` to a Python 3 executable or put `python3` on PATH. With Python already
configured, `python3 build.py` remains supported. For the standalone build, open `dist/index.html` in Chrome or Edge.
The page still needs its external libraries on first load.

The real loading screen tracks field, robot, collision-map and shader readiness. The bottom-left home card contains
**Singleplayer**, **Multiplayer**, **Robot**, **Leaderboard**, **Replays** and **Settings**. Singleplayer opens Practice,
Drills and Training plan in the same card; Multiplayer opens Splitscreen, Online and LAN; Robot opens Robot Builder and
Autos. Controls reference is in Settings. After the first load, the welcome dialog asks for a driver name;
Continue and Skip both remember dismissal in this browser.

The current local UI uses Poppins for menus and neutral panels, Inter for Elastic-style setup, Drills and Training
plan, and authentic colored team marks. Training plan presents one level at a time; LB/RB changes levels while its original
goals and launch settings remain intact. The Robot submenu's import workflow is labeled **Robot Builder**. ITKAN's
FRC9128 contribution is credited in the footer. Update notices wait until an active match ends before requiring
a reload. The home background shows a static elevated view of the whole field, with both hubs lit and no robots.

Robot Builder starts with team number, robot name, the whole robot's stowed GLB and the same assembly fully extended.
Next stays locked until the details are valid and both GLBs parse and compare successfully. The stowed model remains
the base. Export every mechanism fully extended yourself: the comparison detects movement, not physical limits.
ITKAN's blue logo sits beside AwtyBots in the header; both teams have matching plain footer credits.

The home background is a still image of the actual simulator field alone, without robots, spectators, officials,
stands or venue rigging. It runs no live menu scene. Presentation cleanup preserves the original gameplay field assets.
Submenu cards shrink to fit their options and expand on Back,
with reversed navigation motion; reduced motion changes the layout immediately. Footer numbers use brighter text
and a small dark shadow for readability over the field.

**Singleplayer setup** has robot selection, alliance, station, match/free-drive mode, view and a field map. Drag to place,
then use `J`/`L` or the mouse wheel to turn. Focus the field to position with arrow keys or a controller;
Enter/Esc or A/B finishes positioning. The field has no preset toolbar or repeated instructions.
Singleplayer matches keep their starting-line rules. The Singleplayer training family retains its sibling navigation;
Multiplayer setup has no tab strips. Pre-match screens omit driving-control tables and input-type displays. Hopper net, game pieces,
defender, sound and graphics options remain in Settings.

During an active match, seated spectators, sideline people and the small controller/keyboard hint are hidden to clear
the field view. The arena, lights, screens, scoreboard and countdown remain visible. People and the hint return after
the match or in free drive; `H` and pause-menu Controls still open the full controls reference.

Plug in an Xbox-style controller and press a button so the browser can see it. D-pad or stick moves UI focus; A selects,
B returns and LB/RB changes sections where a screen has tabs. Settings contains the Controls reference. Start launches the applicable pre-match
mode or resumes an existing run. Gameplay mappings below remain unchanged. `Esc` opens the pause menu while driving;
local play pauses, while an online match continues for the other drivers. Home does not open gameplay controls through
H/Y or empty-focus Enter; the explicit Controls reference remains available in Settings.

Online and LAN open compact home-style cards, at most 440px wide. Both have an inline driver-name textbox. Online
uses an icon refresh control and both cards show four code slots above their bottom action group. The original
four-letter room codes use four full-width square cells and join automatically on the fourth user-entered letter. Native paste and correction remain available; programmatic prefill does not join. Repeated Enter or controller A cannot duplicate a pending attempt, and either can retry after an error. Driver name stays accessible through its input label and placeholder without a separate visible label.
Their highlight behavior and Poppins styling match the main menu. Neutral utility panels expand from that card and
contract on return, with shade-based controls and immediate reduced-motion navigation. Loader team credits align
with the home footer. Use the 8px UI spacing scale (4px only in compact areas) and [UI motion rules](MOTION.md).

Online
automatically lists public and private rooms above its host/join actions, one of each per page, with real loading,
empty and unavailable states. Private rooms require host approval before creating a driver or sharing room robots;
the host can approve or deny pending requests. Private requests expire after 90 seconds and cannot bypass a full room
or active match. LAN uses the existing WebRTC transport and still needs internet access for PeerJS signaling.

The preview server listens on `0.0.0.0:5829`, so a second computer on the same network uses this PC's LAN IP with
`http://<LAN-IP>:5829`, not its own `localhost`. Windows Firewall or network isolation may block access. No firewall
change was made during this work; cross-PC reachability is unverified. The preview serves `dist/vercel`. On a Node
runtime with `node:sqlite`, `/api/rooms` uses the real Worker rooms handler with memory-only SQLite: room listings
reset when this server restarts. Other `/api/*` routes return 503; leaderboard storage, TURN credentials and submissions
still require the hosted services. The local directory does not replace PeerJS signaling or certify remote connectivity.
See [LOCAL-UI.md](LOCAL-UI.md) for earlier local-preview notes and [CLAUDE.md](CLAUDE.md) for the current
implementation handoff and collaboration rules.

Requirements for working on it (not for playing it):

| Tool | Used for |
|---|---|
| Python 3 | `build.py`; numpy + Pillow for `pipeline/make_fieldmap.py`; numpy for the calibration scripts |
| Node 20+ and `npm ci`; Node 22.13+ for `node:sqlite` | the CAD → model pipeline and Playwright tests; SQLite is needed for the preview room directory |
| Chromium (`npx playwright install chromium`, or set `CHROME_PATH`) | headless tests |
| Vercel CLI (`npx vercel`) | deploying the hosted copy |

---

## 2. Controls

The gamepad mapping matches the robots' `RobotContainer` bindings so practice transfers to the real robot.

| Xbox controller | Action | Keyboard | Action |
|---|---|---|---|
| Left stick | Drive, field-centric | W A S D | Drive |
| Right stick X | Rotate | J / L, Q / E, ← / → | Turn left / right |
| LT (hold) | Intake (stays deployed) | Left Shift (hold) | Intake |
| RT (hold) | Shoot, aims itself | Space (hold) | Shoot, aims itself |
| RB (hold) | Outtake | O | Outtake |

The outtake runs the intake rollers backwards: the front row of stored fuel (up to 3 at a time) leaves through the
intake mouth across its whole width, each from its own place, low at the roller, at the roller's surface speed plus the
robot's own motion and turning.
| LB | Retract intake (team robots) / reset heading (bare drive base) | G | Retract intake |
| A (hold) | X-brake | X | X-brake |
| B (hold) | Point wheels at left stick | Z / Right Shift | Half speed |
| Start | **Restart the match** (robots, fuel, clock, score) | F | Reset heading |
| D-pad ↓ | Reset heading | Enter (results screen) | Next match |
| X | Reset robot | R | Reset robot, or restart the match |
| D-pad ↑ | Change camera | C | Change camera |
| View | Pause menu (press again to resume) | Esc | Pause menu |
| D-pad ← → | Change driver station | 1 2 3 | Driver station |
| Y | Hide / show UI | U | Hide / show UI |
| Right stick press | Chase view: camera in front of / behind the robot | | |
| D-pad / A / B in the menus | Move / pick / back (B also resumes from the pause menu) | Esc · P · H | Pause menu · pause · controls card |

**Chase view:** the camera always sits the same distance behind and above the robot (3 m back, 2.7 m up) and never
slides in or out. When the hub or a tower is between the camera and the robot, that part of the field (and its tags
and lights) is drawn see-through along the line to the robot, so the robot stays in view (`CUT` in `sim_src.html`;
`tests/chasecam.mjs` checks the offset and that the robot shows through). Pressing the right stick moves the camera to
the front of the robot, looking back toward your driver station, and pressing it again puts it back.

**Pause menu:** Esc, the controller's View button or the Menu button in a game opens a small pause menu instead of the main menu: Resume, Restart
match / Reset robot, Settings, Controls, Quit to main menu. The game stops while it is up; online it keeps going for
everyone else and your robot just stops. `tests/pause.mjs`.

**Touch screens** (phones, tablets; `src/touch-pad.js`): while the last input was a finger, or on a device without a mouse, a
game shows two thumb sticks (left drives, right turns) and buttons: Intake (tap on, tap off: both thumbs are busy), Shoot,
Outtake and Retract (hold), View and Menu. A key, a mouse or a controller puts them away. The buttons hold the driver's own keys,
so every mode and online room takes them; a game names its own (`controls` in `docs/GAME_MODES.md`). Splitscreen shows only Menu.
`tests/touchpad.mjs`, and `tests/shortwindow.mjs` for a phone held sideways.

**Splitscreen** (Multiplayer → Splitscreen). Pick each player's robot and the input layout: *Auto* (two controllers: one
each; one controller: P1 keyboard + P2 controller; none: both on the keyboard), *P1 keyboard · P2 controller*, *Two
controllers* or *Both on keyboard*. Each player's inputs only reach their own robot.

Player 1 drives with the keys set in Settings → Keyboard (the defaults are listed). On a shared keyboard a key player 2 uses stays
player 2's.

| | Player 1 (left) | Player 2 (right) |
|---|---|---|
| Drive / turn | W A S D · Q / E (or J / L) | arrow keys · `,` / `.` |
| Intake · shoot · brake | Left Shift · Space · X | Right Shift · Enter · `/` |
| Camera | C | `\` (or the controller's D-pad ↑) |

Fuel, hubs, score and the match clock are shared; each driver has their own robot, battery, camera and station.

**Online** (Multiplayer → Online): host a public/private room, use the integrated directory or join by code. Private
room requests require the host's approval even when joining with a code. Up to six
drivers, each on their own computer; the host's page runs the match and the others see it in real time with their own
robot predicted locally. The room screen shows both alliances' stations (move, switch alliance), robots, ping, the
starting spots, and the host's Start / End match. Every join step has a time limit and a clear message if it fails.
A driver whose link drops in the middle of a match, or who reloads the page, gets the robot back: it stands on the field for 30 s and waits, and the page goes back in by itself.
Every driver drives during AUTO in a room; PathPlanner autos are single player (a PathPlanner pick falls back to I drive). The host sends 30 snapshots a second on a "fast lane": a
second WebRTC data channel on the same link that is unordered and never resends (`maxRetransmits: 0`), so a lost
snapshot is simply skipped instead of holding up everything behind it the way the reliable PeerJS channel does on a
lossy link; controls and pings use it too. Fuel goes as a keyframe (every fuel, on the reliable channel) once a second
plus, in each snapshot, only the fuel that differs from that keyframe, so a lost snapshot never leaves fuel wrong. Room,
roster and match events stay on the reliable channel. **Lag hiding** (each kept only where a test showed a gain, with
150 ms of extra delay on the joiner's link): other robots are drawn where they are now, carried forward along a velocity
blended between snapshots by the smoothing buffer plus half the ping (230 ms behind before, ~15 ms now, path as smooth as
the host's within a few times); moving fuel the same, with gravity in the air and only above ~1 m/s so resting fuel does
not shimmer (flying fuel 63 cm off before, ~19 cm now); the joiner's own robot is corrected against where this page had it
when the host took the snapshot, timed by the host's echo of the last control packet it applied (tug while weaving 60-100
cm/s before, ~16 now); a control change goes out in the next two packets too (with 15% loss, 90th percentile 130 ms to the
host before, ~58 now). Curved (Hermite) paths for the others were tried and dropped: no measurable gain. **Network stats**
(Settings, off by default): ping and direct/relay from the browser's own connection stats, traffic, lost snapshots,
jitter, buffer, frame rate and frame work time, corrections. Snapshots are timed by the
host's clock, and the others are drawn 60-350 ms behind depending on how late snapshots arrive (a relay over TCP
delivers in bursts), carried on at their last speed for up to 0.2 s if one is late, so robots keep moving instead of
freezing and jumping. The host's speed is measured over 1 s windows for the joiner's own-robot prediction.
**Open rooms:** the Online screen lists the rooms being hosted right now (code, host, drivers, whether a match is
running) with a Join button, refreshed every 15 s; a host can untick "List this room" to keep it code-only. The list is
`deploy/api/rooms.js` on the same Blob store: a hosting page registers its room and refreshes it every 60 s and on every
roster change (at most every 10 s), closing the room removes it, and a room not refreshed for 150 s drops off; only the page that opened a
room (it holds a random key) can refresh or remove it.

**LAN links and the network check:** two computers on the same network link straight across it when they can (no
setting needed; ICE tries local addresses first), and the room shows **LAN** next to that driver (or *direct* /
*relay*). On a relay link, the room says why: the local addresses were tried and got no answer (the Wi-Fi keeps
computers apart: client isolation), or they were never tried because Chrome hides each computer's local address behind
a random `.local` name and the Wi-Fi didn't pass the lookup. **Allow LAN links** (in the room or the check) asks for
microphone permission once; with it the browser uses the real local address (the mic is opened and closed at once,
nothing is recorded), and one computer doing this is enough. **Check this network** (Online screen) reports in a few
seconds: connection server reachable, local address hidden or visible, direct internet links (STUN; strict router if
the two STUN servers see different outside ports) and the relay (protocols, about how far away).

**School Wi-Fi relay:** school and work networks usually block direct links between computers, so a joiner can find
the room but not connect. Before hosting or joining, the page asks `deploy/api/turn.js` for short-lived Cloudflare TURN
relay logins (including `turns:` on port 443, which such networks let through) and puts them ahead of the built-in
STUN/TURN servers; a slow (>2.5 s) or missing answer falls back to the built-in list. To turn it on, set ONE of these in
the Vercel project's environment variables, then redeploy: Cloudflare (`CF_TURN_KEY_ID`, `CF_TURN_KEY_API_TOKEN`),
Metered (`METERED_DOMAIN`, `METERED_API_KEY`), or any fixed TURN login such as ExpressTURN's free plan (`TURN_URLS`
comma separated, `TURN_USERNAME`, `TURN_CREDENTIAL`).
Details: [docs/ONLINE_MULTIPLAYER.md](docs/ONLINE_MULTIPLAYER.md).

**Keyboard keys are rebindable** in Settings → Keyboard (stored as `KeyboardEvent.code`, so they follow the key's
position on any layout). The arrows and J / L also turn unless you bind them to something else. Settings → Controller
picks the controller (*Auto* = first connected), flips A/B and X/Y, and sets rumble strength (one short pulse per fuel taken in, at most every
0.2 s; no rumble when the hopper fills or when shooting) and the stick deadzone.

**On-screen while driving:** only the broadcast scoreboard and the controller box (bottom right). Drill buttons, the
drill/shot panel and speed/battery can be turned back on in Settings → Display; otherwise set things up in the menu
(Esc) before you start. Match phases and shifts show on the scoreboard and with the field audio, with no text pop-ups: the shift countdown
is the bold strip inside the timer box, in the colour of the alliance whose hub is live.

### Settings

A neutral charcoal panel over the shared field scene, tabbed like the FRC sims: **General** (robot, field, team, driver name, net, game pieces, defender robot,
match and practice options, **Sound**: robot sounds, FRC field audio and one *Volume* slider for all of it),
**Display** (graphics, driver-station view, on-screen panels), **Robot** (mass, grip, TunerConstants drivetrain values,
fresh battery), **Keyboard** (rebinding), **Controller**. Off/On toggles, sliders with live values and ‹ › selectors;
every change saves at once. *Reset* resets only the open tab (*Reset controls* on the Keyboard and Controller tabs).

### Leaderboard and driver name

The first entry to Singleplayer or Multiplayer asks for a driver name (Skip is fine; dismissal persists in this
browser, and the name can be changed later in Settings → General or on the Leaderboard screen). Your best **practice match** score (single player) and your best **drill** times post
automatically, per robot, and only with stock drivetrain settings (no higher `kSpeedAt12`, grip, current limits, custom
rotation rate or speed limit). Menu → Leaderboard shows the top 50 per board, filterable by robot.

The backend is one Vercel function, `deploy/api/lb.js`, on a public Vercel Blob store (`drive-trainer-leaderboard`,
connected to the project, which gives the function `BLOB_READ_WRITE_TOKEN`). Every score is its own tiny blob whose
path carries the data (`lb/<board>/<value>_<robot>_<name hex>_<time>.txt`), so a read is one `list()` call and two
drivers posting at once never overwrite each other; a driver's older, worse entry is deleted. The leaderboard only
works on the hosted copy (the single-file build shows "online only"). Scores are not authenticated: it is a team
practice board, not an anti-cheat system.

**Top-10 recordings:** a practice match that lands in its robot's top 10 posts its recording automatically. The score
post returns the run's rank and, in the top 10, an upload key (an HMAC of the run made with the store's token, so only
the page that posted the run can attach one); the page then `PUT`s the .dtreplay file and keeps it in its own Replays for
good. The leaderboard shows **▶ Replay** next to those drivers' names: it plays the run in the sim (Esc returns to the
leaderboard), and the link itself (`?replay=match/<id>`) opens the site and plays it, so it can be shared. Recordings are
stored as `lbrep/<board>/<robot>_<name hex>_<time>.dtreplay` and read through the function (`GET /api/lb?board=match&rep=<id>`),
and one whose run leaves the top 10 or is beaten by the same driver is deleted. Drills are not recorded.

**Version.** The home screen shows the version bottom right: `v1.<number of commits>` from `build.py` and, on the
hosted site, the first 7 characters of the build id (hover for the build date).

**Blob usage.** The free plan allows 2,000 Blob "advanced operations" (put, list, copy) a month; past that Vercel pauses
the site. So listings are reused: each function instance keeps the score, recording and room listings for 8-20 s
(its own writes update them at once; a replay or run missing from the cached listing is looked up fresh), the CDN
caches board and room-list answers for 10-15 s, the room list refreshes every 15 s, a hosted room every 60 s (rooms
expire after 150 s), a score post lists once, and the owner page loads only when opened or refreshed.

**Ranked runs use the real robot.** A practice match or drill attempt counts only if every setting that changes how the
robot or field plays is at its default for the whole run: mass and rotational inertia (the chosen robot's own values),
bumper size, grip, battery resistance, top speed, turn rate, current limits, steer kP / kD, Pro steering, the practice
speed limit, fuel on the field, game pieces, the hopper net and drill target tolerance (`LB_LOCK`). It is
checked every frame, so changing one mid-match and putting it back still keeps that run off the board (one put back before
the run starts does not). A match also stops counting when the robot is put back at its start (Reset robot, which refills the
field too, a drill, the other alliance) or changed for another one; it can be played on, and the results screen says why. When
a host leaves a room, its running match ends with the room. Preferences that
give no edge stay free (views, graphics, sound, controls, deadzone, field-centric, auto-align, aim aids, the defender).
Settings → **Leaderboard settings** puts every locked one back. Each score post and replay carries the settings it was
played with (`cfg`: those values, the AUTO mode and whether all stayed stock); the owner page shows them on each score.
AUTO defaults to **I drive during AUTO** (an old saved robot-AUTO default switches over once). AUTO is picked on the
Single player screen: I drive, or your PathPlanner auto once there is one. In splitscreen and online every driver drives.

**Updates are required.** The deployed page carries a build id (`window.BUILD`, written by `build.py` next to
`version.json`). An open tab checks `version.json` every minute and when it comes back to the foreground; when a newer
build is out, a full-screen *New version out* screen with only a **Reload now** button takes over (keyboard and controller
too: Enter or A reloads, nothing else gets through). During a match (single player, splitscreen or online) only a banner
shows; the match finishes, its score and recording are saved (the screen waits for the upload, 30 s at most, and a
recording still uploading is queued so it finishes after the reload), and then the reload is required before the next one.

**Owner page (private).** On Cloudflare: `/admin` on the site with the owner key (see Deploying). The old Vercel version used `/admin` on the project's protected team address,
`https://drive-trainer-5829-davidcuizhh1-2945s-projects.vercel.app/admin`, shows the leaderboard activity log (every score
post: new best with rank, kept, refused and why; every recording upload or refusal), who watched which replay, and the
practice-match boards with replay view counts. Vercel's Deployment Protection puts that address behind the owner's Vercel
login; on the public site `/admin`, `?logs=1` and `?views=1` are plain 404s (`deploy/api/_owner.js`). Log records are
`log/<time>_<event hex>` blobs, kept 90 days.

### Replays

Every match played on the page (single player, splitscreen, or hosting a room) is recorded while it runs, as the same
snapshots the host sends its joiners (`snapBuild`): 20 per second of match time, each robot's pose and mechanisms, the
fuel (only what moved, with a full copy every 5 s), the clock and the score. About 0.04 ms per snapshot and roughly
100 KB per match once compressed. Menu → **Replays** lists the last 25 (IndexedDB in this browser; leaderboard runs are
never dropped) in a Settings-family panel: mode, time, teams, score, and **Watch replay**, **Video** (plays it once and
saves a .webm with a scoreboard), **File** (a gzip .dtreplay); **Open replay file** loads one. Watching plays the
snapshots through the joiner's drawing code (`netDraw`) with no robot of your own: play/pause (Space), seek (slider,
←/→ 5 s), speed 0.5-4×, Overhead / Driver station / Chase (C), the robot to follow (V), Esc back to the list.

---

## 3. Repository layout

```
src/sim_src.html          Core simulator: original HTML + CSS + JS; preserve gameplay during UI-only work.
src/menu-ui.js / menu.css Menu presentation and keyboard/controller navigation.
src/static-home.js / .css Static field-image background; no production menu WebGL renderer.
src/home-showcase.js      Authoring scene used to capture the static image; not a production robot carousel.
src/multiplayer-menu.*    Tabless setup and Online/LAN navigation.
src/online-card.* / lan-card.*  Compact home-card connection forms and inline name editing.
src/room-browser.* / room-access.js  Live directory and private peer admission.
src/broadcast-hud.* / singleplayer-labels.js  Display-only scoreboard and terminology.
src/menu-field.js / menu-carpet.js  Presentation-only field cleanup and carpet.
src/panel-ui.js / panels.css       Shared Settings-family panel shell.
src/screen-*.css / .js    Screen-specific presentation modules (bundled when integrated).
src/prematch-ui.js        Existing starting-position handlers exposed through menu controls.
src/card-refine.css       Narrow opaque home card with concentric corner radii.
CLAUDE.md / AGENTS.md     Assistant context, delegation, checkpoint and secret-handling policy.
tools/local-build.mjs     Local build wrapper resolving an available Python runtime.
tools/preview.mjs         Local/LAN preview server on port 5829.
tools/local-rooms.mjs     Actual Worker rooms handler with ephemeral in-memory SQLite.
assets/                   Build-ready models the page loads (output of pipeline/)
  field_m.glb / .json     field visuals; json = fuel positions + AprilTag poses pulled from the CAD
  fieldmap.png            2 cm collision + terrain grid (see 4.3)
  mk5n_base.glb           bare MK5n drive base
  mk5n_mods.glb           MK5n modules (Kraken X60 + X44) with separate steer nodes
  r5829.glb / r9995.glb   team robots with their moving parts as comp_0, comp_1, comp_2
build.py                  src + assets -> dist/index.html, dist/standalone.html, dist/vercel/
deploy/vercel.json        static hosting config (cache headers)
pipeline/                 Node scripts that turn CAD exports into assets/ (section 6)
  import_robot.mjs, import/  team robot importer: CAD + robot code -> robots/<key>/ (6.6)
robots/<key>/             imported robots: robot.json (input), profile.json + report.md (+ model.glb); build.py adds them
src/robot_import.js       imported, draft and community robots before the sim reads ROBOTS (build.py injects it)
src/robot_editor.js       the in-page robot editor (6.7), injected after the sim's script with src/robot_cad.js (CAD maths)
  inspect/                measuring helpers used while tuning (footprints, widths, node trees, materials)
cad/                      the raw inputs the assets were built from
  field/andymark_perimeter.glb        FE-2026-03 AndyMark perimeter assembly (REUSABLE NEXT YEAR)
  field/rebuilt_2026_field_elements.glb  FE-2026 REBUILT playing field (game-specific)
  drivebase/mk5n_drivebase.glb        Onshape export of the MK5n drive base
  robots/9995/  robots/5829/          AdvantageScope custom-asset exports (config.json + model*.glb)
  robots/5829/painted.glb             fully painted Goldfire4 used only to transfer colours
tests/                    headless Playwright checks + offline three.js copies in tests/vendor/
tools/calibration/        WPILOG reader and the fits that produced the drive/steer constants, with the logs
```

---

## 4. How the simulator is put together

`src/sim_src.html` uses plain JavaScript and three.js r128 (loaded from cdnjs/jsdelivr). `build.py` injects the assets
and bundles the separate menu presentation modules into the generated HTML. UI-only work belongs in those scoped
modules where possible; simulation logic, gameplay inputs, scoring and the in-match HUD remain protected. Search for these section banners in the file:

| Section (comment banner) | What lives there |
|---|---|
| `settings` | `DEFAULTS`, localStorage key `drivetrainer5829`, migrations (`_v`, `_mv`) |
| `constants` | `K` (drivetrain physics constants), `FIELD` (16.54 × 8.07 m) |
| `REBUILT 2026 field ... and robot profiles` | `RB` (field element positions), `ROBOTS` (every robot parameter) |
| `starting position` | `START_LINE`, presets, `startPose()`, `startLegal()` (G303) |
| `field map` / `robot vs CAD obstacles` | loads `fieldmap.png`, builds signed distance fields, robot-vs-field contacts |
| `bump terrain` | rigid-body support plane over the bumps, per-wheel loads, high-centering |
| `physics: robot` | `makeBot`, `spawnPlayer`, CTRE `SwerveRequest` handling, steer controller, `physBot` (4 kHz) |
| `collisions` | impulses, robot-robot contact over the full bumper outline |
| `REBUILT gameplay` | fuel states, hopper physics, intake, outpost, hub phases, mechanisms from the team code, shooting |
| `drills` / `training drills` / `defender AI` | targets, gates, aim, snaps, cycles, coach calls, training plan; the defender (4.8) |
| `input` / `simulation loop` | keyboard + gamepad, fixed-step loop |
| `venue`, `CAD assets`, `robot assembly`, `cameras`, `HUD` | rendering |
| `UI wiring` / `main menu` / `starting position picker` | toolbar, menu, start map |

### 4.1 Time steps

| Loop | Rate |
|---|---|
| Robot rigid body, motors, tires (`physBot`) | 4 kHz |
| Steer controller | 1 kHz; CANcoder feedback 100 Hz (CAN 2.0) or 1 kHz with the *Pro + CAN FD* setting |
| Module targets from the drive request | 100 Hz (250 Hz with Pro) |
| Robot vs field / robot vs robot collisions | 1 kHz |
| `robotPeriodic` (driver input, mechanisms, shooter) | 50 Hz, like the roboRIO |
| Hopper fuel / air fuel / floor fuel | 500 Hz / 500 Hz / 250 Hz (floor fuel sleeps when still) |

### 4.2 Drive physics (per module, every 4 kHz tick)

- **Drive motor:** Kraken X60 DC model (`R`, `kT`, `ke` from the motor curve and the measured kV), voltage control
  (`VoltageOut`, open loop like the team code), stator limit = slip current 120 A, supply limit 40 A, both applied by
  lowering the voltage the way the Talon does. Battery: 12.65 V open circuit with adjustable internal resistance; brownout at 6.75 V.
- **Tire:** linear slip stiffness (`Cl`, `Ct`) clipped to a friction circle μ·N, with μ_slide = 0.86 μ. N comes from the
  terrain solver plus **weight transfer**: the CG sits `cgH` above the carpet, so accelerating loads the rear wheels and
  braking loads the front (≈73 % rear at full throttle, ≈78 % front under hard braking for 5829).
- **Steer:** Kraken X44 through 287:11 with back-EMF and 60 A stator / 35 A supply limits, a motion-profile reference
  (fitted from 16 logged module moves), then TunerConstants Slot0 kP/kD/kS/kV on stale CANcoder feedback.
- **Body:** mass = robot + fuel in the hopper (0.215 kg each), inertia likewise; `SwerveRequest.FieldCentric` with
  MaxSpeed = kSpeedAt12Volts and MaxAngularRate 0.75 rot/s, 10 % deadband.

### 4.3 Field collision and terrain

`fieldmap.png` is an 840 × 420 grid (2 cm cells) over the field. Red+green = height of the lowest obstacle surface in the
cell (mm, 16 bit), blue = drivable bump height (mm). At load the page builds signed distance fields for the player (its
real height: 9995 is 22.2 in and drives under the 22.25 in trench, a taller robot would hit it), the defender, and the fuel. Robots are checked along their
bumper outline every 2.5 cm; the deployed intake/hopper adds its own outline. On the bumps a support-plane solver finds
how the robot rests on wheels, belly pan and bumpers (it can high-centre), and the plane tilts the robot and the hopper fuel.

### 4.4 Game pieces and scoring (REBUILT)

Fuel is a 0.15 m foam ball, 0.215 kg. 456 fuel: 360 in the neutral zone, 24 per depot, 24 per outpost (positions from the
CAD, `assets/field_m.json`). States: `floor` → `held` (simulated inside the hopper in the robot frame: gravity with tilt,
the robot's acceleration and turning, ball-ball contact, walls, a belt that feeds the shooter) → `air` (quadratic drag +
backspin lift, fitted per robot to the team's time-of-flight / roller-speed tables; the shot solver's trajectory tables
are one set per 0.01 rad of launch angle covering every release height, built a few ms per frame after a robot loads so
none is built mid-match) → `hub` (scored, exits the hub) →
back to `floor`. Matches follow the 2026 manual (TU22): 20 s AUTO (the robot runs a simple auto: back up and shoot its
8 preloaded fuel; every match starts on a fresh battery), a 3 s scoring delay, then TELEOP 2:20 = 10 s transition, four 25 s shifts and a 30 s end game. The
alliance that scored more in AUTO has its hub **inactive in Shift 1** (tie: random), then the hubs alternate. Fuel still
counts for 3 s after a hub turns off and for 3 s after the match ends. Hub lights follow Table 5-3: solid = active,
pulse = 3 s warning, white chase during the transition = this hub starts inactive, off = inactive.

**Outpost human player** (both ends; Settings → Human players throw into the hub). Rules: fuel comes onto the field only
through the chute, through the opening at the bottom of the outpost, or thrown over the alliance wall (G425); off the
field it is kept only in the chute and the corral (G427); a thrown fuel that goes in scores like a robot's. The 24 outpost
fuel sit in the chute where the CAD has them and are drawn there. Fuel pushed through the bottom opening stays in the
corral until the human player picks it up. The human player:
- with a robot of their alliance waiting near the outpost (within 1.7 m of the wall, slower than 1.8 m/s, for 0.4 s;
  not full): dumps the chute for it. Lined up with the intake running, the robot is fed straight in (one every 0.28 s);
  otherwise the chute door opens and its front row (5 across the 80.8 cm opening) rolls out together, each fuel from
  its own lane across the full width, then the next row (every 0.3 s);
- with nobody near and their hub active (always, outside a match): throws fuel into the hub about every 1.7 s, corral
  fuel first, from above the wall. 81% go in (2,016 throws measured), close to what a practised human player makes;
- otherwise: puts corral fuel back into the chute, about one a second.

Human player points count for the alliance (results screen: "Human player" row). The match leaderboard saves the
margin: your alliance's score minus the opponent's, human player points included on both sides (fouls not counted), so
it can be below zero. A score only replaces a driver's best when it is higher (older totals stay until beaten), and
pages from before the change are asked to reload. Published community robots (604, 1706, …) have their own boards. `tests/outpost.mjs` checks throws, the inactive hub, the dump and the
catch; `tests/corral.mjs` the corral.

**Hopper net** (Settings → Hopper net, both team robots): a loose cargo net stretched across the open top of the hopper
and pinned at the rim (5829: from the hood's front edge, `netFrom`, to the front wall; 9995: only the gap between the fixed top cover and the intake's top
plate, `netZone`). `netHeight` says how far it gives (24 cm unless the robot has its own number): over 9995's gap of 30 cm that was more than a half circle, so it has its own since
2026-12-23: the net rises 10 cm at most and the robot holds 49 fuel (it was 26 cm and 54). An import's suggested height is a half circle over its opening at most (`netRound`). Fuel that fits through the opening can stack above the walls and pushes the net up into a dome
(`hopCeil`), which adds capacity. The net is not a wall: driving under the trench bar (or the tower supports), the bar
presses the fuel under it down (foam fuel squeezes up to 2 cm), and fuel it cannot press down because the pile under it
is packed is squeezed out of the net and drops to the floor behind the robot (`netSqueezeOut`). The bar presses fuel in
an open hopper the same way. Fuel in the air (bouncing, dropped, coming out of the hub) hits robots too: below a robot's frame
top it bounces off the robot like fuel on the floor, a deployed intake is solid up to 0.30 m, and fuel coming down onto
either lands on it (`airVsBots`); a robot's own shot or outtake leaves it freely. **Outpost (game manual 5.9.2):** the upper panel and chute are clear
polycarbonate, the lower panel is diamond plate like the rest of the alliance wall; fuel rolled or pushed at the 81 cm
opening at its base (split by a pipe) goes through into the CORRAL behind the wall and, once at rest there, to the human
player's supply (`corralStep`); robots cannot follow. The alliance slots on the score bar only show real drivers
(you, player 2 in splitscreen); the empty ones are left for online players later.

**Sticks:** the team robots use YAGSL's `SwerveInputStream.deadband(0.1)` (per axis, rescaled), like their
`RobotContainer`, so a drifting stick inside the band commands nothing; the bare MK5n keeps CTRE's request deadband.
**Auto:** the robot runs its preload auto (backs straight off the starting line until it is clear of the trench, bumps and hub, drives to a shooting spot inside the alliance zone, aims and fires) until the driver touches any input, then the driver has it for the rest of AUTO.
**Hub or ferry (both robots):** the shooter aims at the hub anywhere short of the ferry line (alliance zone,
the near half of the bump, at the trench) and ferries once the robot's centre is past the middle of its bump (8 cm
hysteresis), the opponent's alliance zone included. **Turret (9995):** tracks that target all the time; RT only fires. Once lined up it keeps firing while RT is held, but it holds fire (fuel waits in the
feeder) while the turret wraps, while the hood is tucked for the trench, and until the hood reaches its angle again. **9995 pushout:** agitates while shooting between 20 cm out and fully out (30.5 cm), not to flush, about 0.6 s per in-and-out (120 rot/s, 320 rot/s² while agitating), and turns around when packed fuel stops it for 0.15 s: the full stroke used to crush a full hopper and keep pressing, lifting the fuel over the turret feed out of reach (a jam). **5829 hopper:** slides out at the match start and stays out; only the slapdown
retracts, and while shooting (from 1.5 s after RT is pressed) it comes in only as far as the fuel lets it (its plate pushes the fuel toward the shooter and
stalls on packed fuel), so it is fully in once the hopper is empty. The intake rollers spin while it agitates and carry fuel
resting on the slapdown back over its roller, so nothing stays between the net and the folded slapdown (the robot code's RT
command does not run the intake yet; autos run it only with the "Intake" command). The hopper floor runs back under the
folded slapdown to the wall in front of the shooter (from the CAD). **9995 hopper:** the floor rollers carry fuel straight back,
then the back wall carries it sideways to the turret feed at the corner beside the blue plate under the turret; the plate
and the turret base over it are solid, so fuel only feeds along that path (about 12 fuel/s from a full 49-fuel hopper; feed 14/s, floor
rollers 6 m/s). There is no unjam cycle: reversing the rollers when the feed came up empty cost more time than it saved
with a full hopper (11.3 fuel/s with it, 12.9 without, same settings). **Aim hold (5829, RT with the stick idle):** once the
robot has stopped, every wheel turns tangential and only rotates the robot: a defender's shove has to slide the treads
sideways (as with an X-lock) while the heading loop keeps the shooter on the hub; moving the stick lets go. (Measured with a 0.7 m/s
side shove for 4 s: an X-lock moved 31 cm and, unable to turn, was knocked 30° off aim; the aim hold moved 25 cm and
stayed within 3°.) **Trench:** 5829 has no trench lock: with its hood up it backs into the trench until the hood is
right against the trench's crossbar, a hard stop it shoots from (once aligned it keeps firing for as long as RT is
held); a defender shoving it holds it there too (the hood does not fold). 9995 tucks its hood near the trench (team
code, 0.8 m buffer). **Hood collision:** each hood's top height is read from the CAD at five hood angles, so a raised
hood (5829 up to 0.62 m, 9995 up to 0.59 m, turning with the turret) hits the trench's crossbar (underside 0.565 m,
at 4.54-4.70 m from the alliance wall; read from the field CAD, the rest of the trench is open above) where the hood
really is; stowed, both fit under. **Hub:** fuel bounces off the rim, falls down the clear funnel and counts at the sensors 0.32 m below
the opening. **Fuel in the air** hits field structures using the top-height map (`fieldtop.png`).
**Match audio** (`assets/audio/`): start, end of auto (End then Resume), every shift change, 30 s warning, end of match,
Match Result before the results screen. **Results screen:** blue/red scores, winner banner, AUTO/TELEOP fuel and fuel into
an inactive hub, foul points in splitscreen and online matches (4.10), team cards for the real drivers. Tower climbs are not simulated.

### 4.6 Splitscreen (two drivers, one page)

The sim keeps its per-robot state in a handful of globals (`player`, `RS`, `RP`, `battery`, `stick`, `S`, `camera`,
the collision maps, the robot mesh). A splitscreen driver is a *context* object holding its own copies;
`useCtx(c)` points the globals at it before that driver's input, mechanisms, physics and hopper run (`stepSplit`), and
`renderSplit` draws the scene twice with scissored viewports. Fuel, hubs and the match run once. Player 2 gets a copy of
the settings with its own robot, alliance, station and start spot (`startSplit`). This is also the shape online
multiplayer would use: one context per remote driver.

### 4.7 Realistic graphics

Opt-in (`S.realistic`). Loads three r128's post-processing scripts from the CDN on first use (`loadPP`): SAO ambient
occlusion, Unreal bloom, gamma, FXAA, a light vignette; 4096 sun shadows redrawn every frame with a normal bias; a thin
arena haze. The effect render targets use a 24-bit depth buffer (the default 16-bit one z-fights on the field panels),
and r128's `SAOPass` has a bug on its depth-texture path (it passes the flag instead of the texture) that `buildPP`
patches. Off by default; Graphics: Auto still lowers resolution if the frame rate drops.

**Lighting (always on):** a dim hemisphere ambient, a warm key light from the stage truss that casts the shadows, two
soft spot-light pools over the field that fall off toward the walls, a cool back light that rims the robots, and an
environment map of a dark hall with a grid of overhead point lights for reflections (the Lexan is glossy enough to pick
them up). ACES filmic tone mapping. **Arena (from a photo of an event):** dark walls and stands, and a dark roof covered in a
grid of bright point lights with soft glows.

**Driver stations (from a photo of 5829's station):** on each shelf the laptop on an aluminium stand running an Elastic
dashboard (your own station's is live: the robot on the field widget, fuel held, shooter ready, intake down, battery,
mode and match time), a black and a green Xbox controller, the FMS e-stop box and a velcro strip. No loose cables: drawn
by hand, one of them starting in mid-air, they were taken out on 2026-12-23 (owner). Team signs and lamps follow the 2026 manual (5.9.1), also in
2023: the sign stands on the wall, the number in the alliance's colour for the field and in red dot-matrix for the drivers ("5829  Ready"); beside it (2026:
under the top rail, right of the driver, clear of the line to the hub) two lamps in the alliance's colour, lit during a match at a station with a driver,
over the amber one, which stays dark: it means an e-stop (`stationLamps`, `lampTick`). The shelf (aluminium) and the sponsor panel are
solid, not polycarbonate.

**AprilTags:** FIRST's own patterns, sizes and ID labels at the CAD's positions (`addTags`). Each game's file has its patterns (`field.tags`: `RB_TAGS`,
`CU_TAGS`), read by a script from the pictures in FIRST's printing guides; `tests/apriltags.mjs` looks at every tag from the place in FIRST's position table.

**Carpet:** `assets/carpet.jpg` + `carpet_n.jpg`, a seamless 512 px tile (~16 cm of carpet) made from a photo of grey
loop-pile field carpet: lighting and local contrast flattened, then made tileable with minimum-error seam cuts
(image quilting) instead of cross-fades so the loops stay sharp; the normal map comes from the same height field.

**Friction:** wheel tread on carpet μ = 1.15 (MK5n 4 in wheels with nitrile tread; published values for nitrile and
similar treads on FRC carpet are about 1.1–1.2), elastic up to the friction circle, then sliding friction that falls off
gently with slip speed. Fuel rolling on carpet decelerates at 0.55 + 0.25·v m/s² (rolling-resistance coefficient
≈ 0.056 plus pile drag), so a ball rolled at 3 m/s stops after about 4.4 m; landing keeps 32 % of the vertical speed
and 72 % of the horizontal speed.

### 4.8 Defender

`defenderBrain()` drives the opposing robot; the referee (`refStep()`, 4.10) calls its fouls like any other robot's
(tests can replace the brain; the referee still runs). The defender sees the driver with a reaction delay and extrapolates their velocity, leads toward whatever the
drill or game says they want next (target, gate, loading station), and guards: it shadows the driver between them and the
score pose in Cycles, or their hub once they carry fuel or are in their alliance zone. It drives around field elements
with A* on a 25 cm grid over the collision map (bumps cost 3×; below 2.5 m/s it cannot climb them, so it uses the trench
lanes) and keeps its bumpers square to the lane while doing so. Settings → General → *Defender skill* sets reaction time,
prediction, lead, guarding and ramming speed (Easy / Normal / Hard); *Defender speed* is its top speed.

Rules it follows (2026 Game Manual, TU22):

| Rule | What the defender does |
|---|---|
| G418 3-count on PINS | A PIN = contact while the pinned robot is held still (under 0.3 m/s) against the field (wall, hub, trench, tower) and the other robot pushes into it; a shove across open carpet is not a PIN. Counted both ways: the defender pinning the driver, and the driver pinning the defender (fouls then go to the defender's alliance). The HUD shows the count. The defender breaks off early enough to be 72 in (1.83 m) away before 3 s and stays away until the count ends (more than 3 s at 72 in, or either robot 72 in from the PIN start). Referee: MINOR FOUL past 3 s, MAJOR every further 3 s |
| G420 TOWER protection | Last 30 s: keeps off a driver whose bumpers touch their tower. Referee: MAJOR FOUL per contact |
| G403 AUTO | Stays on its own side of the CENTER LINE. Referee: MAJOR FOUL for crossing, plus one per contact while across |
| G416 | Closing speed near the driver is capped (no ramming) |

### 4.10 Referee (fouls for every robot)

`refStep()` runs every 20 ms in every mode (free drive, drills, practice matches, splitscreen, and online on the host's
page) for every robot on the field: you, player 2 or the online drivers, and the defender. Online joiners get the calls
relayed from the host and the foul points in the snapshot.

| Rule | Called when | Foul |
|---|---|---|
| G403 AUTO | A robot's bumpers are completely across the CENTER LINE in AUTO; and each contact with an opponent while across | MAJOR each |
| G407 | Fuel scores in a robot's own hub after it was launched with the bumpers completely outside the alliance zone (for example a ferry shot that drops in). The shooter itself holds fire at the hub there ("outside the alliance zone (G407)") | MAJOR |
| G408 | Fuel released by the hub rides on top of a robot for more than 3 s (MOMENTARY) before touching anything else. Intakes only take fuel off the carpet, which already counts as touching something else. Called per instance (a flow of hub fuel), not per FUEL: a new instance starts after the flow has stopped for 2 s | MINOR |
| G418 PINS | Between any two opponents, as in 4.8. The count ends when the robots are 1.83 m apart (or one has moved 1.83 m) for 3 s, or when the PINNING robot gets PINNED | MINOR past 3 s, MAJOR every further 3 s |
| G420 TOWER | Last 30 s of a match: contact with an opponent touching its own tower, whoever starts it | MAJOR per contact |

**Referee signals over the robots:** a yellow *PIN* badge counting 1, 2, 3 (again for every further 3 s; ringed in
the pinning robot's alliance colour) floats over a robot that is pinning an opponent, in every mode including single
player. When a foul is called, a flag in the colour of the alliance that committed it (*MINOR* / *MAJOR* and the rule)
waves over that robot for 2.5 s instead of a text pop-up. Online, the host sends both to the joiners.

Fouls are called in splitscreen and online only; single player has none (nothing called or counted; the pin count
still shows, and the AI defender times its own pins to back off). In a splitscreen or online match a foul credits
the other alliance (MINOR 5, MAJOR 15, Table 6-6) and shows as *Foul points* on the results screen; outside a match
fouls are shown and tallied (`GAME.foulN`) but score nothing. The leaderboard never counts them. Settings → Display → *Referee flags and pin count* turns both signals off. Not judged, because
they need a referee's read of intent or damage: G404, G416/G417 (damage, tipping), G410/G412 (field interaction), and the
"push or redirect" part of G408. G405 cannot happen: the field walls keep fuel in.

### 4.9 PathPlanner autos

**Robot → Autos** runs your team's PathPlanner autos the way the robot code does, so the people who write the
autos can see whether one works before it goes on the robot.

- **Import** the robot project's `src/main/deploy/pathplanner` folder (autos, paths, `settings.json`, `navgrid.json`),
  or single files. They stay in this browser. Without a `settings.json`, the team's own one for the robot picked in
  Singleplayer is used (5829 goldfire4-rookie, 9995 offseason-kraken); any other robot uses its own numbers.
- **Same math as the robot:** the `PPLIB` block in `sim_src.html` is PathPlannerLib 2026.1.2 (the version both robots
  run) ported from its Java source: path points, trajectory generation with the module-force passes, sampling, red
  alliance flipping (the origin stays on blue), and the PPHolonomicDriveController with the gains from both robots'
  `SwerveSubsystem` (translation P 10, rotation P 8). `tests/pplib.mjs` checks it against the real Java library: on all
  72 of the team's trajectories and on the test paths in `tests/pplib/` it agrees to under 0.001 mm and 0.0001 s.
- **Same commands:** PathPlannerAuto and CommandUtil build the auto (sequential, parallel, race, deadline groups, waits,
  `resetOdom`), FollowPathCommand picks the ideal trajectory or regenerates one from the robot's speed exactly as the
  library does, and its EventScheduler runs the event markers (they are cancelled when their path ends). The named
  commands are the ones each robot registers in `RobotContainer`, with the same finish behaviour: a `RunCommand` never
  ends, `withTimeout` ends it; 5829: `extend`, `Intake`, `shoot` (AimAtTarget + shooting, slow retract after 3 s, 5 s
  timeout), `test`; 9995: `extend intake`, `retract intake`, `intake`, `Control All Shooting`, `Shoot With Timeout`
  (4 s), `Shoot and Intake`. They drive the sim's mechanisms (slapdown/pushout, rollers, shooter). The sim has no code for
  any other robot, so there a named command goes by its name (`ppByName`: intake, retract, stop, shoot), and the checks
  below say what each one does.
- **Checks before running:** missing path files, named commands the robot does not register, a command that never
  finishes with more of the auto after it, an event-marker command that needs the drivetrain (the robot code throws),
  a marker at the very end of a path (cancelled right away), paths that do not join up, more than 20 s of paths and
  waits, and where a planned path would run the bumpers into the field.
- **Run in a match:** the robot is placed at the auto's starting pose and the auto runs in the 20 s AUTO with the sim's
  drivetrain physics, fuel and field. Afterwards a report shows when it finished (or what was still running at 20 s),
  each path's planned and actual time and tracking error, field hits, the command timeline and fuel shot and scored.
- **Single player only:** in splitscreen and online it falls back to I drive. If the chosen auto is gone (the list
  was cleared), it falls back to I drive, and clearing the list sets *Practice match AUTO* back to I drive.
- **Not modelled:** odometry drift (the controller sees the true pose, as if vision keeps it right), PathPlanner's
  per-module force feedforwards (the sim's drive motors run their own velocity loop), EventTriggers and
  `PointTowardsZone` triggers (neither robot binds any), Choreo autos, pathfinding commands.

### 4.5 Robot profiles (`ROBOTS` in `sim_src.html`)

| Key | Meaning |
|---|---|
| `mass`, `moi`, `cgH` | kg (with battery + bumpers), kg·m², CG height m. From the team PathPlanner settings and code |
| `modX`, `modY` | module positions (m) |
| `hx`, `hy` | half size over bumpers (m), from the CAD footprint |
| `frameHX/HY`, `belly`, `bumperBottom`, `height` | frame half size, belly pan and bumper clearance, overall height (trench) |
| `kind` | `none` / `turret` / `dumper`, picks the mechanism code |
| `cap`, `hop{...}` | hopper capacity and box (x0..x1, y0..y1, floor, top), extension, entry, feed |
| `netZone{x0,x1,slide}` | where the hopper net spans (default: the whole hopper top, following the hopper slide) |
| `finish:'real'` | map the CAD colours to real finishes (`realFinish`: aluminium, anodised, rubber, polycarbonate, plywood) |
| `intake{...}` | type (`slide`/`slapdown`), capture zone, width, rate (fuel/s) |
| `app{...}` | collision outline of the deployed intake/hopper (`hw` rollers for fuel, `hwW` sides for walls/robots) |
| `turret{...}`, `push{...}`, `dump{...}` | turret pose/limits/slew; 9995 pushout positions; 5829 shooter lanes |
| `shot{...}` | drag `k`, lift, shooter position, LUT ranges, tolerances, flywheel model, feed rate, trench tuck zone, and the hub/ferry hood + RPM lookup tables copied from the team code |

---

## 5. Where every number comes from

| Value | Source |
|---|---|
| Drive ratio 6.0268:1, steer 287:11, 2 in radius wheels, modules ±10.875 in, kSpeedAt12Volts 5.30 m/s, slip current 120 A, supply 40 A, steer 60 A/35 A, steer kP 100 kD 0.5 kV 2.49 kS 0.1 (the log's voltages at standstill show kP and kS too) | `TunerConstants.java` (copy in `tools/calibration/reference/`) |
| MaxAngularRate 0.75 rot/s, 10 % deadband, A brake, B point, LB seed | MK5n `RobotContainer.java` |
| Drive kV 0.1145 V/rps, kS 0.04 V; steer encoder 6.5 ms late (fitted to 16 logged turns, `tests/steerturns.test.mjs`) | SysId logs of 2026-10-22 (`tools/calibration/`) |
| Steering by a plain position request, no motion profile; while driving also kV 2.49 x the target angle's own speed | Phoenix 6 sources, 25.4 to 26.3 (`SteerRequestType.Position` is the default, `SysIdSwerveRotation` sends `PositionVoltage`, a drive request's `UpdatePeriod` adds the feedforward); the same log; kV from `TunerConstants.java` |
| 5829: 58.97 kg, 6.905 kg·m², CG 8 in, 27 in frame, 34.6 in over bumpers | Goldfire4-Rookie `Constants.java` + PathPlanner `settings.json`, CAD |
| 9995: 57.0 kg, 7.8 kg·m², 32.2 × 37.2 in over bumpers (CG height estimated) | Offseason-Kraken (NTX) PathPlanner `settings.json`, AdvantageScope README, CAD |
| Hood/RPM tables, ferry targets, zones, trench tuck, turret limits −353°..+53°, pushout 0.305/0.1116/0.0824 m, agitation, 0.8/0.5 drive scaling, slapdown behaviour, 3 s slow retract | the two team repos (`awtybots/Goldfire4-Rookie`, `awtybots/Offseason-Kraken` branch NTX) |
| Field positions (hubs, bumps, trenches, tower, depot, outpost, starting line), fuel layout, AprilTags | official field CAD + 2026 Game Manual (zone 158.6 in deep, G303 start rule, 8 fuel preload) |

Hood angles in the team code are measured from the horizontal and the exit angle is `90° − hood`
(Offseason-Kraken: "Hood angle = 90 - ball_exit_angle").

---

## 6. Asset pipeline: CAD → web models

Install once: `npm install` (repo root). All scripts take paths as arguments; run them from `pipeline/`.

### 6.1 Field (visuals + fuel/tag positions)

Export the official field assemblies from Onshape as **GLB** (units metres): the game's playing field and the AndyMark
perimeter. Then:

```bash
cd pipeline
node build_field.mjs ../cad/field/rebuilt_2026_field_elements.glb ../cad/field/andymark_perimeter.glb \
  ../assets/field_m.glb ../assets/field_m.json
```

The exporter records fuel and AprilTag positions from the source CAD, then skips the carpet, seaming, scoring table and
original welded perimeter. It classifies transparent panels and simplifies each physical part before batching by material.
Trench arms and risers use a 1.5 mm error budget. The other protected details, including the bump skins, AprilTag mounts,
hub side panels, guardrails, tower rungs, depot tubes, driver-station tread plates, the driver-station shelves, the
perimeter's aluminium extrusions, end-station windows, rail glass, ramp plates and overhead pipes, use 3 mm and stay out of
the batch clustering (it had cut holes in them; `tests/fieldcoverage.test.mjs` checks every part over 30 cm against the CAD). The remaining parts
use 20 mm, with up to 48 mm for dense hardware, then get a 1 mm simplification pass in material groups.
Flat plates are not simplified at all: `pipeline/plates.mjs` makes them again from their own outline and openings (within 3 mm, clear ones 1 mm; bolt holes of
26 mm or less are closed), the true shape in fewer triangles. As ordinary parts at 20 mm their openings had been crushed: the ovals in the clear panels beside
the driver stations were crooked four-sided holes. `tests/fieldshape.test.mjs` compares every plate with the CAD.
Two things are not in the CAD: tape is a batch of its own (`tape_…`), so that it stays on the carpet when a chase camera leaves a structure out, and the open ends of the
bumps' bent plastic are closed (`closeBumpEnd`), because one looks into them then.
The hub vinyl has a 0.65 mm render offset to separate it from the adjacent metal. Meshopt compresses the field on a shared 16-bit position grid.
The optional trailing arguments are target triangle ratio, simplification error in metres, and minimum part size in metres
(defaults: `0.01 0.008 0.09`).
CAD axes: x toward the blue wall, origin at field centre; the page converts with `x = 8.27 + x_cad, y = 4.035 − y_cad`.

### 6.2 Field collision grid

```bash
node raster.mjs ../cad/field/rebuilt_2026_field_elements.glb ../cad/field/andymark_perimeter.glb /tmp/fm
python3 make_fieldmap.py /tmp/fm ../assets/fieldmap.png ../assets/fieldtop.png   # + top heights for fuel in the air
```

`raster.mjs` rasterises every triangle onto the 2 cm grid (`raster_tri.mjs`, shared with `build_game_field.mjs`). Its classifier (bottom of the file) decides what each CAD part
is: `Fuel|Carpet|Gaffer|Seaming|SCORING TABLE|Welded Perimeter` are ignored, `Bump` and `Depot` become drivable terrain,
everything else is a solid obstacle with its lowest surface height recorded. `partKind` overrides single parts: the
tower base plates and hook tape are drivable (robots pass behind the tower over them). The lane behind each tower (between its uprights and
the alliance wall) is 0.98 m wide, about 5 cm a side for 5829, so the sim helps a driver going along it without turning:
it squares the robot to the wall and centres it in the lane (`towerLane` in `sim_src.html`; turning, or heading out
between the uprights, is left alone).

### 6.3 MK5n drive base and modules

```bash
node build_model.mjs ../cad/drivebase/mk5n_drivebase.glb /tmp/robot_final.glb 0.12 0.005 q
node compress.mjs /tmp/robot_final.glb ../assets/mk5n_base.glb
MODS_OUT=1 node build_model.mjs ../cad/drivebase/mk5n_drivebase.glb /tmp/mk5n_modules.glb 0.12 0.005 q
node compress.mjs /tmp/mk5n_modules.glb ../assets/mk5n_mods.glb '^pan$'
```

`build_model.mjs` finds the four `SDS MK5n <n>` sub-assemblies and the wheels, splits each module into a static part and a
steering part (so the page can rotate the azimuth and spin the wheel), and centres everything on the robot.

### 6.4 Team robots

Each robot is an **AdvantageScope custom-asset export**: `config.json` + `model.glb` (everything that never moves) +
`model_0.glb`, `model_1.glb`, … (one file per moving component). Teams usually keep this in the robot repo under
`advantagescope/` (see `cad/robots/9995/README.md`).

```bash
# 9995: comp_0 = turret, comp_1 = linear slide intake; the hood is a separate export that pivots inside the turret;
#       thin orange plates and the curved turret sheet are clear polycarbonate on the real robot
ABS=0.0015 node --max-old-space-size=14000 build_robot.mjs ../cad/robots/9995 ../assets/r9995.glb \
  '{"comps":[{"kind":"turret"},{"kind":"slide"}],"clearPlates":{"colors":[[0.94,0.24,0],[0.96,0.47,0]],"thick":0.008,"area":0.01,"to":[0.8,0.82,0.84],"pieces":[{"color":[0.82,0.82,0.82],"at":[0.066,0.433,-0.23]}]},"hood":{"path":"../cad/robots/9995/hood.glb","floor":0.101,"axis":[0.1252,0.2007],"yaw":171.75,"t":[-0.0045,0.012,-0.0095],"pivot":[0.196,-0.177,0.357],"comp":0,"cut":0.006,"drop":[[-0.272,-0.217,0.502,0.556,-0.30,-0.08]]}}'

# 5829: comp_0 = hood, comp_1 = slapdown, comp_2 = sliding hopper; colours from the painted full-robot GLB
PAINT=../cad/robots/5829/painted.glb ABS=0.0009 node --max-old-space-size=12000 build_robot.mjs ../cad/robots/5829 ../assets/r5829.glb \
  '{"modSq":0.075,"paintFix":[{"box":[-0.36,0.36,0.10,0.53,0.31,0.375],"from":[0.82,0.82,0.82],"to":[0.0103,0.0103,0.0103]}],"comps":[{"kind":"hood"},{"kind":"slapdown"},{"kind":"fixed"}]}'
```

**Checking a build** (`AUDIT=<out.json>`, `pipeline/robot_audit.mjs`): samples every connected CAD piece over 3 cm before
simplification and reports how much of it is still within 3 mm of the built mesh (`AUDIT_TOL`, `AUDIT_MIN` change those).
On 2026-12-18: 5829 misses 0.09 % of its surface (largest gap 1.9 cm²), 9995 0.05 % (4.5 cm²); the rebuilt files were
byte-identical to the shipped ones. `tests/robotlod.mjs` checks the browser's lighter copies of each robot the same way.

`build_robot.mjs` applies the AdvantageScope rotations/position, removes the CAD's own swerve modules (the page draws
MK5n modules at `modX/modY` instead), keeps one
node per moving component (`comp_0…`), recolours bumpers, flattens bumper lettering (the page draws its own numbers),
computes creased normals (`CREASE`, default 38°) so rollers look smooth, simplifies to the `ABS` error (m) and compresses.
`PAINT` copies colours from a painted export by nearest-triangle lookup; `paintFix` recolours a box
`[xmin,xmax,ymin,ymax,zmin,zmax]` (robot frame, three.js axes) where the painted file is wrong.

**Removing the old modules never cuts a part.** Each corner has a module zone (a cylinder of radius `modR`, default 7.8 cm,
up to `modH`, default 23 cm, plus with `modSq` a square of that half-size between 11.5 and 28.5 cm). Whole connected
parts are removed only when at least `modPartFrac` (default 0.5) of their surface is inside a zone **and** they reach no
more than `modReach` (default 14.5 cm) from the module axis, i.e. they are module-sized. Every other part (plates, gussets,
rails, ramps that pass over a module) is kept whole. The build prints what it decided:

- `mostly inside a module zone but larger than a module part, so kept` — check these are not old module parts;
- `parts that cross a module zone but stay whole` — inside fraction and area of each;
- `non-bumper parts in the bumper band` — lettering, plywood, ramps; only thin lettering on the outer face is flattened.

Then check the result by eye before committing: `node tests/robotcheck.mjs dist <robot> <old dist>` renders the robot
from four corners, front and back, old build next to new, into one image. Colour rules in the page (`recolor` in
`ROBOTS`) can still hide a part (a part turned into clear Lexan reads as missing), so look at that image after any colour
change too.

`clearPlates` turns connected pieces of the listed colours that are at most `thick` thick and at least `area` m² into
clear polycarbonate (the export lost their transparency), plus any piece of `pieces[].color` containing `pieces[].at`
(robot frame). `hood` adds a separately exported part as its own pivoting node under component `comp`: the Onshape export
(Z up) is mapped to `(x, z − floor, −y)`, turned `yaw`° about the turret `axis` and moved by `t` (found with
`inspect/azimuth.mjs` + `inspect/refine.mjs`: plate-normal azimuth histograms, then a local fit), and the copy baked into
the component export is cut out within `cut` m. The page rotates it with the hood angle (20.6° down … 46.6° up, as in the
9995 code).

How the page moves each component is in the robot-assembly / mechanism render code (search `C.comp_1`):
9995 `comp_0` rotates about Y with the turret angle and `comp_1` slides along X; 5829 `comp_0` rotates with the hood,
`comp_1` rotates down to `intake.angle` (150°) and `comp_2` slides `hopperSlide` (0.281 m).

Measuring helpers in `pipeline/inspect/`: `foot.mjs` (footprint at bumper height, `Y0`/`Y1` env for other heights),
`iwidth.mjs` (width of a component per x band), `ifront.mjs` (front of the deployed slapdown), `tree.mjs`/`hier.mjs`
(node tree), `mats.mjs`/`fmats.mjs`/`matstats.mjs`/`matlist.mjs` (materials), `matbox.mjs`/`colorparts.mjs`/`components.mjs`
(where a colour is, split into connected pieces), `hmap.mjs`/`htris.mjs`/`hplates.mjs`/`topz.mjs` (top-down maps of
horizontal surfaces and heights: hopper covers, wall tops), `hubparts.mjs`/`parts.mjs`/`bounds.mjs` (field parts),
`analyze_robot.mjs`. Render checks: `tests/studio.mjs` (robot on white, CAD-screenshot angles), `tests/pick.mjs` (what
is under a pixel), `tests/hubview.mjs`, `tests/towerview.mjs`.

---

**Back to AdvantageScope.** `node tools/export_advantagescope.mjs dist 9995 cad/robots/9995 <out>/Robot_Kraken blue` writes the
robot as the sim draws it (cleaned CAD, add-on rollers, bumper pads and numbers, MK5n modules, hopper net) as an
AdvantageScope folder: `model.glb`, `model_0.glb`, `model_1.glb` (zero pose; the 9995 hood baked into the turret, as in the
original export) in the source export's model frame, with the source `config.json`, so its transforms and the robot
code's component poses still apply. Last arg: bumper colour (`blue` or `red`).

### 6.5 Add-on parts (`build_extra.mjs`)

Some sub-assemblies are missing from the AdvantageScope exports: the 9995 hopper floor rollers (the stands are there,
the rollers are not) and the 5829 indexer belts toward the shooter. They come from separate Onshape exports and are
registered onto the built robot automatically:

1. `node inspect/dumppts.mjs <glb> <out.bin> 0.006` samples both models into point clouds (grouped by sub-assembly).
2. A Python script (numpy + scipy) tries the 24 axis-aligned orientations, finds the best translation for each with an
   FFT cross-correlation of 1 cm occupancy grids, then refines the top candidates with ICP (rotation + translation)
   using only the structural parts that exist in both models (plates, tubes, motors). The winner is the candidate whose
   structural parts match and whose new parts land in empty space (9995: 55 % of plate points within 3 mm, 2 % of the
   rollers touching existing geometry; 5829: 55 % and 0 %).
3. `node build_extra.mjs <export.glb> ../assets/r9995_x.glb '{"R":…,"t":…,"groups":[…]}'` writes the chosen
   sub-assemblies (rollers, belts, pulleys) in the robot frame as one black mesh, simplified and meshopt-compressed
   (~60–75 KB). The page loads `<model>_x` with the robot and adds it to the chassis.

### 6.6 Importing a team robot (CAD + robot code)

`pipeline/import_robot.mjs` turns a team's CAD export and robot code into a sim robot without editing `sim_src.html`.
The design notes and the code-side options (parsing constants, or running the real code over HALSim / NT4) are in
[`docs/ROBOT_IMPORT.md`](docs/ROBOT_IMPORT.md).

**What a team provides**

- **CAD:** an AdvantageScope custom-asset folder (`config.json` + `model.glb` + `model_N.glb`; see 6.4, and
  `cad/robots/9995/README.md` for the STEP → GLB export). A single `.glb` also works for measuring, with `frame`
  rotations in `robot.json`, but then no model is built.
- **Robot code:** the repo folder (Java, C++ or Python). The importer reads PathPlanner `settings.json` (mass, MOI,
  bumpers, module offsets), YAGSL `deploy/swerve/*.json` or CTRE Tuner X `TunerConstants` (drivetrain), every numeric
  constant (`double`, WPILib units, `Units.inchesToMeters`, C++ `2_in`, Python assignments), and every
  `InterpolatingDoubleTreeMap` filled with `put(...)` or with a `for (... : List.of(Pair.of(...)))` loop.

**Steps**

```bash
npm run import-robot -- robots/1234 --cad path/to/advantagescope --code path/to/robot-repo   # writes a draft robots/1234/robot.json
# edit robots/1234/robot.json: kind, component roles, overrides (below)
npm run import-robot -- robots/1234                                                         # profile.json, report.md, model.glb
python3 build.py                                                                            # the robot is on the robot screen as "1234*"
```

`robot.json`:

| Key | Meaning |
|---|---|
| `key`, `team`, `name`, `info{title,loc,tags}` | menu key (keep it different from 5829 / 9995 / mk5n), bumper number, names on the robot screen |
| `kind` | which sim mechanism code drives it: `turret` (turret shooter, like 9995), `dumper` (aims with the chassis, like 5829) or `none` |
| `cad`, `code` | paths, relative to the robot folder |
| `components[]` | one `{role}` per AdvantageScope component, in its order: `turret`, `intake-slide` (turret kind), `hood`, `intake-slapdown`, `hopper-slide` (dumper kind), or `fixed`. The model gets them in the order the page animates |
| `model` | `{"build": {build_robot.mjs options}, "env": {"ABS": 0.0015}, "heapMB": 8000}` builds `model.glb` from the CAD (the 6.4 options such as `PAINT`, `clearPlates`, `modSq` go here); `{"asset": "r9995"}` reuses a model build.py already ships |
| `set` | overrides by profile path (`"shot.hubMin": 1.4`), or values from the code: `{"code": "PushoutConstants.PUSHOUT_EXTENDED_POS", "scale": 0.016489}` (any expression over the team's constants; `"unit": "deg"` converts degrees to radians), `{"table": "hubHoodTable"}` |

Each profile value is taken from, in order: `set`, the team code, the CAD measurement (module positions, bumper box,
frame, height, belly and bumper clearance, a CG height estimate, the turret pivot), and finally the built-in robot of
the same kind (9995 for `turret`, 5829 for `dumper`), so the robot always runs. `report.md` lists every value with its
source (file and line). Go through its "From the template robot" section: those are the other robot's numbers (hopper
box, intake zone, ball paths). What the code says about the drivetrain (ratios, wheel size, free speed, motors) is
reported but not applied, because every robot drives on the sim's MK5n model (4.2). PathPlanner autos are listed, not
imported. An imported robot works offline and on Vercel; online, every player in the room needs the same build.

`pipeline/import/examples/9995` and `examples/5829` re-import the two built-in robots from their real code
(`tests/fixtures/code/`, copied from `awtybots/Offseason-Kraken` NTX @ 694b80f and `awtybots/Goldfire4-Rookie` @ c8166f5)
and their CAD; `tests/import.mjs` checks the result against the hand-made `ROBOTS` entries.

### 6.7 Importing a robot in the page: CAD, values, test drive, approval

Anyone can bring their own robot into the sim without the repo or any tools. Design notes: [`docs/CAD_IMPORT.md`](docs/CAD_IMPORT.md).

**For a team**

1. **Robot → Robot Builder**. Enter the team number and robot name, then provide a stowed GLB of the whole robot
   and a fully extended GLB of the same assembly. Next requires valid identity and successful parsing/comparison of
   both exports. This detects movement, not physical travel limits. In Onshape: right-click the top-level assembly → Export → GLB, tick "Export models oriented Y
   axis up". From other CAD, export STEP and convert it to GLB first (CAD Assistant or Mayo).
   **Shrink it first** with [OptimizeGLB](https://optimizeglb.com/dashboard) (free, runs in the browser, nothing is
   uploaded): Custom, with **Draco**, **Weld**, **Prune** and **Deduplicate** on and **Flatten**, **Join** and
   **Instance** off (Simplify only if it is still very large); shrink a moved export the same way. The MK5n drive base
   goes from 14.4 MB to 6.2 MB with every sub-assembly kept. Flatten and Join merge the named parts that clicks,
   automatic mechanisms and moved exports rely on (the page warns); Instance (GPU instancing) is not drawn by the sim, so
   such a file is refused. Draco and meshopt compressed files load.
2. **Size.** The page finds the floor, the four wheels, the bumpers and the frame. Turn the front until the gold arrow
   points out of the intake side (single GLB only; an AdvantageScope folder brings its own orientation). Fix any
   measurement that is wrong.
3. **Mechanisms.** A list of the robot's moving parts, each with a type: **turret**, **hood**, **slapdown intake**,
   **linear intake**, **hopper slide** (these play the game: every turret aims and shoots, and the first of each other
   type drives the intake and the shot), or **elevator**, **arm**, **climber**, **other: slides**, **other: turns**
   (these move with the intake, the shooting hood or not at all, and do not change the game). Add as many as the robot
   has, e.g. two turrets.

   **Fastest: let the page find them.** Export the robot a second time from the same assembly with its mechanisms
   moved (in Onshape: drag or set each mate to its other end, e.g. intake out, turret turned, hood up; move each one a
   different amount), then **Pick the moved export…** (or pick both files at once in step 1; the one named like
   `…_moved.glb` / `…_deployed.glb` is the moved one). The page matches the two files point for point, groups the
   parts that moved the same way and makes one mechanism per group with its type (turns about vertical: turret; a
   level hinge riding on a turret: hood; a big swing low at the front: slapdown; slides forward low: linear intake,
   otherwise hopper slide; slides up: elevator), its hinge or slide direction and its travel, taken from how far it
   moved. Parts that changed shape are left with the robot and reported. Check each one with its slider.

   Otherwise named sub-assemblies are found automatically ("Turret Left", "Hood"…), an AdvantageScope folder gives
   one per component, or pick parts by hand. For each one:
   - **Select parts**, then click its parts in the view. A click takes the named part under the cursor; **Bigger** /
     **Smaller** walk up and down the CAD tree (a plate → its sub-assembly → the whole turret); click a coloured part again (or turn on **Take out**) to take it
     out, and **Undo** steps back. To take many parts at once, drag a box over them: with the **Box** tool, or anytime
     with the right mouse button or Ctrl + drag. Every part at least half inside lights up while you drag and is taken
     whole (shift or **Take out** removes them instead, shown in red). The 3D view stays on screen while the list
     scrolls. A CAD merged into one mesh per colour is picked by its separate pieces instead.
   - Or **Part file…**: a separately exported GLB of just that mechanism, exported from the full robot assembly with
     everything else hidden (so it keeps its place). Its copy inside the full-robot file is left out automatically; a
     part exported from its own sub-assembly is flagged because it will not line up.
   - **Hinge**: click where it turns (the red dot and line), or type it. Check **Direction**, **Travel** and **Try it**.
   The robot type follows: a turret makes it a turret shooter, otherwise pick chassis-aimed.
4. **Values.** Name, team number, mass, inertia, intake rate, hopper capacity and belt speed, fire rate (per turret),
   flywheel spin-up and idle, hood speed and travel, shot range, turret speed. Check the estimated shooter exit height,
   hopper interior and roof opening; net span/height and intake agitation are editable. Transparency changes preview live.
5. **Save draft.** The page builds the sim model (the CAD's own swerve modules cut out so the sim's MK5n modules show,
   bumpers tagged for the alliance colour, simplified toward 150k triangles with protected plate edges and cutouts,
   then locally Draco-compressed) and keeps it in this browser.
6. **Test robot** drops you into free drive with it, hopper loaded (bar: Load fuel, Reset robot, Back to editor; Esc goes
   back too). The bar shows the fuel on board and, while shoot is held, why it is not firing (spinning up, aiming, out of
   range, hopper empty…).
   Change values and test again as often as you like.
7. **Submit for approval** sends the model and values to the site owner. The editor shows the answer (waiting,
   approved, or not approved with the owner's reason).

Drafts and community robots are singleplayer only (online and splitscreen switch back to a built-in robot).
Drafts are not ranked; approved community robots have their own leaderboards. Their hopper interior is estimated
from the CAD and editable; intake and feed mechanisms
start with the built-in robot of their type. A
"drive base only" robot is not offered yet (the sim always draws those as its MK5n base).

**For the owner:** `/admin` → **Robots** lists submissions (waiting first) with **Test in sim** (opens the site with
`?robotReview=<id>&t=<token>`, which loads the robot, even unapproved, straight into a test drive), **Approve**,
**Reject** (with a reason the submitter sees) and, once approved, **Remove**. Approved robots appear on every
browser's Robots screen within a minute; their models are kept in each browser after the first load.

## 7. Testing

For the current local UI work, build with `node tools/local-build.mjs` and keep `node tools/preview.mjs` running.
Run browser suites **one at a time** because software WebGL runs are expensive. Relevant focused checks are:

```bash
node tests/api/rooms-private.test.cjs  # Vercel room metadata and authorization, memory fixtures
node tests/rooms-private-api.mjs      # actual Worker with SQLite, including schema migration
node tests/local-rooms.mjs            # ephemeral local room-directory adapter
node tests/singleplayer-labels.mjs    # terminology, protected data and bounded observer work
node tests/broadcast-hud.mjs          # phase labels without timing changes
node tests/match-controls.mjs         # match-only controls-hint lifecycle and bounded DOM work
node tests/match-crowd.mjs            # match-only people visibility and renderer callback preservation
node tests/multiplayer-review.mjs     # combined Online/LAN/setup browser review
node tests/rooms-ui.mjs               # directory and real host-admission path, transport fixtures
node tests/broadcast-review.mjs        # built scoreboard and terminology, simulator data unchanged
node tests/field-only-home.mjs         # isolated capture scene without venue or robots
```

[UI-MAIN-INTEGRATION.md](UI-MAIN-INTEGRATION.md) records combined release verification. Physical controllers and live
remote peers remain outside fixture certification.

`tests/run_all.sh` runs every test file; `tests/support/outside-suite.txt` lists the ones it leaves out (shared code,
measurements, pictures to look at, one-time comparisons) with the reason, and `tests/runner.test.mjs` fails when a file is on
neither list.

The broader gameplay/API suite remains available:

```bash
python3 build.py
npx playwright install chromium     # once (or export CHROME_PATH=/path/to/chrome)
bash tests/run_all.sh               # or run any single script: node tests/intk.mjs dist 5829
```

The tests drive the real page headless (SwiftShader WebGL) through `window.__sim` and a `window.__ap` autopilot hook:

| Script | Checks |
|---|---|
| `full.mjs <dist> <robot> <field>` | every drill mode loads and steps with no page errors (screenshots into dist/) |
| `intk.mjs` | fuel picked up per second driving through the neutral zone |
| `shoot.mjs <dist> <robot> '<cases json>'` | shots fired, scored, fuel/s, from given poses (optionally strafing) |
| `hopret.mjs`, `hopshoot.mjs` | 5829 hopper comes back in on retract and after shooting |
| `appcol.mjs` | deployed intake collides with walls and pushes fuel |
| `wt.mjs` | mass, weight transfer, robot-robot shove, wall contact |
| `defender.mjs <dist> <robot>` | defender breaks off pins in time (no fouls), referee fouls a robot that holds a pin, paths around the hub, stays on its side in AUTO, keeps off a driver on its tower |
| `menu.mjs`, `start.mjs` | main menu flows (incl. a fake gamepad) and the starting-position picker / G303 |
| `hopvis.mjs` | renders 5829 before/after shooting to eyeball the hopper |
| `loader.mjs` | loading screen fills, waits for field + robots + previews, then fades out |
| `split.mjs <dist> <p2 robot> <p2 alliance>` | splitscreen: each driver moves only their robot, both intake, a match starts both |
| `netfill.mjs <dist> <robot> [off]` | fills the hopper; capacity with/without the net, bulge height, trench rule; renders it |
| `tower.mjs <dist> <robot> [net]` | driving behind a tower from 30 imperfect starts (off centre up to 8 cm, turned up to 6 degrees, drifting sideways), both towers, both directions: through every time |
| `rooms.mjs` | open rooms list, two browsers with real PeerJS: hosting lists the room, another driver sees it and joins with one click, drivers count updates, unlisting and closing remove it |
| `netcheck.mjs` | Check this network lists server / local address / STUN / relay and offers Allow LAN links while the address is hidden; links named LAN / direct / relay with the reason (blocked, hidden, still checking); two browsers with LAN links allowed show LAN in the room |
| `netice.mjs` | relay logins from `/api/turn` reach the PeerJS config for host and joiner, are cached for an hour, and a slow or broken `/api/turn` falls back to the built-in servers |
| `autopick.mjs` | AUTO pickers: single player drives or runs your PathPlanner auto (offered once there is one); in splitscreen and online every driver drives, whatever was saved before |
| `onlineauto.mjs` | online AUTO with *My PathPlanner auto* picked and the list cleared: the room falls back to I drive (no PathPlanner run, robots move only when driven, the joiner's prediction stays on the host's pose); single player falls back to I drive and the driver can drive during AUTO |
| `netjitter.mjs` | joiner gets snapshots in bursts (120-260 ms) on both channels: the host's robot keeps moving every frame without big jumps, and so does the joiner's own robot |
| `netloss.mjs` | joiner loses 15% of the fast lane: the host's robot keeps moving smoothly, drawn at most 150 ms behind, every snapshot's fuel matches the host's exactly, and controls arrive on the fast lane |
| `replay.mjs` | replays: a match recorded and listed, watched (robot where the recording has it), seek, keys, file round trip (identical), video, splitscreen, clean exit |
| `lbreplay.mjs` | a top-10 practice match posts its recording with its upload key and keeps it locally; the leaderboard Replay link plays it and works as a shared ?replay= link |
| `lbsettings.mjs` | every locked setting (both directions) keeps a run off the board, free ones do not; mass / inertia follow the robot; a mid-match change put back is still refused and nothing posts; one put back in the menu just before a match does not count against it; Reset robot, a drill, the other alliance or another robot mid-match stops it counting, and the driver is told; the reset button restores all; a fresh profile and an old saved robot-AUTO both end on "I drive"; the CAD-height option is gone; each score and replay carries its settings |
| `update.mjs` | a newer deployed build: banner during a match, then the reload screen (also in menus and online rooms); it waits while a score or recording is saving and takes the keyboard and controller (A reloads) |
| `admin.mjs` | the owner page draws the activity log, replay views and boards; a hostile driver name stays text; no sideways scroll on a phone |
| `api/lb.test.cjs` | node only: `deploy/api/lb.js` ranks, upload keys (only the top 10), wrong key / not a replay refused, replay ids in the list, fetching one, pruning when a run leaves the top 10; the activity log (new bests, refusals and why, recording uploads) only on owner addresses; 10 board views cost at most one listing of scores and one of recordings |
| `api/admin.test.cjs` | node only: `deploy/api/admin.js` answers only on the owner's protected addresses (deployment and team address), 404 on the public site |
| `cf.test.mjs` | node + local Worker (wrangler dev, fresh D1/KV): seeded scores and recordings, ranks and upload keys, old-page refusal, recordings (wrong key, not a replay, upload, fetch, view, pruning), owner key for logs and views, settings cleaned into the log, open rooms, TURN |
| `cfedge.test.mjs` | Node 22.13+ / SQLite: overlapping score posts keep the better result on match and drill boards; streamed JSON and replay uploads stop at their byte limits |
| `runner.test.mjs` | shell runner: nonzero exits, timeout status, inline failures and page errors fail the run; later passes cannot clear a failure |
| `robotsubmit.test.mjs` | editor submission handlers: keys saved before upload, retry after a lost request or response and a page reload, storage failure, expiry and failed withdrawal |
| `robotsubmit.mjs <dist>` | browser submission UI and IndexedDB: interrupt a model request or its response, reload, retry the same submission and show the pending status |
| `cfsite.mjs` | the whole site on a local Worker in a browser: a match posts its score and recording, the leaderboard's Replay link plays it, rooms answer, the owner page takes the owner key and lists the run |
| `robotedit.mjs <dist> [cad folder]` | robot editor end to end: imports the 5829 CAD folder through the file input, checks the measurements and parts, saves, test-drives (drive, intake, shoot, hood and slapdown collisions), Esc, submits to a stubbed API, reloads |
| `robotmulti.mjs <dist>` | two-turret robot built in the page and imported: both turrets and their hoods found by name, `tur_1` / `tur_1_hood` in the model, both turrets aim and fire from their own muzzles, the fuel scores |
| `robotshootkey.mjs <dist>` | turret picked by hand on a robot with plain part names; the test drive starts loaded, the real shoot key (Space) fires every fuel from the turret, and the test bar shows the fuel, why it is not firing and an empty hopper |
| `robotoptimized.mjs <dist>` | exports shrunk by OptimizeGLB / glTF Transform (`tests/fixtures/optimizeglb`): the safe settings read like the original (same triangles, size, mechanisms by name), Flatten is read with a warning, Instance is refused; the CAD step links OptimizeGLB with its settings |
| `robotglb.mjs <dist>` | a raw Onshape GLB (the MK5n): up axis, floor and wheel centring, front turned; picking parts by click, Bigger / Smaller through the CAD tree, shift-click back, Box, Hinge |
| `cfrobots.test.mjs` | the Worker's `/api/robots` on a local Worker: submit, upload, every refusal, owner list, review token, approve, reject, withdraw, remove, limits |
| `robotpublish.mjs` | community robots on a local Worker in a browser: import 9995 (turret), test, submit, owner review link, approve, a fresh browser drives it and starts on it after a reload |
| `api/turn.test.cjs` | node only: `deploy/api/turn.js` against stand-in provider APIs (not configured, Cloudflare request shape, port-53 URLs dropped, caching, API error, Metered, fixed login) |
| `api/rooms.test.cjs` | node only: `deploy/api/rooms.js` against an in-memory Blob store (register, refresh, code in use, wrong key, 150 s expiry, bad input, 10 list views = 1 store listing) |
| `corral.mjs` | outpost: floor fuel rolls through the opening at its base into the corral and stays there until the human player puts it in the chute (both ends); beside the opening and at its centre pipe it bounces back; a robot driven at the opening is stopped by the wall |
| `outpost.mjs` | outpost human player: chute fuel drawn in the chute; throws all 24 into an active hub, 76-87% of 1,500 flights go in, none while the hub is inactive; dumps onto the floor for a robot waiting nearby; feeds a lined-up robot straight into its hopper |
| `pause.mjs` | Esc / Menu button open the pause menu and stop the game; keyboard and controller pick; Settings over it; Restart; Quit to main menu; right stick press flips the chase camera |
| `riding.mjs` | fuel resting on top of a robot (net or frame) is carried without spinning (drawn spin from its speed over the robot: 0.03 rad/s at 1.16 m/s, was 14.7); a ball rolling on the carpet still spins; turning in place it keeps its spot; it lies on the net where the net is drawn, on a heaped hopper on the fuel under the net, and neither from the net nor from 5829's hood does it get into the hopper |
| `airfuel.mjs` | fuel in the air, both robots: bounces off the side, lands on the deployed intake and on the frame, never through them |
| `netbar.mjs` | under the trench at full speed, both robots: fuel stacked above the rim is pressed down and kept, a full net squeezes some fuel out; no jolt or turn |
| `match.mjs` | auto → delay → shifts, Shift 1 goes to the alliance with less auto fuel, hub lights, 3 s grace |
| `realistic.mjs` | realistic graphics on/off renders (post-processing served from `tests/vendor/pp/`) |
| `ui.mjs` | screenshots of every menu screen, the match HUD and phone width |
| `matchflow.mjs` | full match: audio order, 5829 hopper stays out while shooting, driver takeover in auto, Start restart |
| `results.mjs` | results screen for a blue win, red win and tie at two window sizes; reset clears it |
| `rtdrift.mjs <dist> <robot> [cases]` | holding shoot with a drifting stick does not move the robot |
| `robotswap.mjs` | changing robot from the menu swaps it in place (no reload) and it drives and intakes; Settings sound / volume / game pieces / defender |
| `autostart.mjs <dist> <robot>` | practice-match AUTO from every starting spot, both alliances: no impacts on the way, preload fired |
| `onlinealign.mjs` | online: a joiner's 5829 holding shoot shows on the joiner's screen at the heading the host simulates |
| `lbview.mjs` | leaderboard rules with a faked server: Driver station only for the whole attempt; Chase/Overhead disqualify even after switching back; direct/cached guards, per-robot boards and podium rows |
| `trenchrt.mjs` | 5829 pressing shoot under / half under the trench: the roof blocks the hood and the robot does not move |
| `under9995.mjs` | 9995 (22.2 in) drives under both trenches empty and with a full hopper bulging the net, even with the removed CAD-height option saved as on |
| `trench9995.mjs` | 9995 driving beside, along, into and out of the trench with RT held: no shot while the hood is tucked or moving, and the shots it fires score |
| `hovercontrast.mjs` | every button on every menu screen and in the settings: its text stands out at least 3:1 from what is behind it, plain and with the pointer on it |
| `netfill.mjs` | 5829's and 9995's hopper filled to the brim, with and without the net: the number on the robot card is what goes in (within 6), and the net rises no further than a net held at its rim can (half its gap; 9995: 36 % of it), and no part of the hood is ever under it, at any hood angle or turret heading |
| `jam9995.mjs` | 9995 jamming: a full hopper shot standing, spinning, turning slowly, driving and over bumps, twice each: every load empties and the feed never stalls over 2.5 s with 5+ fuel inside |
| `hopagit.mjs` | 5829 agitation: the slapdown comes in as far as the fuel lets it while shooting, with the intake rollers spinning; a full hopper empties with nothing left between the net and the folded slapdown |
| `feed9995.mjs` | 9995 hopper flow: fuel runs back on the floor rollers, then along the back wall to the turret feed; none passes through the blue plate, the turret only takes fuel from the back-wall corner, 12 fuel/s shot from a full hopper (`RP.cap`: 49 with its net; 6 loads pooled: 11.4 to 13.0) |
| `aimhold.mjs` | 5829 holding RT against a shove: wheels tangential, aim kept inside the shot tolerance, the stick lets go |
| `pplib.mjs` | the PathPlannerLib port against the real Java library (points, trajectories, samples, both alliances) and its Python build (event timing); no browser |
| `ppauto.mjs` | PathPlanner autos end to end: import, path tracking, event markers, never-ending commands, missing files, 5829's auto shot |
| `shotmode.mjs <dist> <robot>` | hub or ferry by position, both alliances: ferry only past the bump's neutral-zone edge |
| `pin.mjs` | G418 pin count both ways (driver and defender), HUD count, no count for an open-field shove |
| `refsync.mjs` | online: a foul on the joiner's robot shows its red flag over that robot on the joiner's page, the host's pin count arrives over the pinning robot, the host's own blue flag over the host's robot |
| `fouls.mjs` | referee in every mode (flags and pin counts over the right robots; G408 per instance; G418 C; the shooter holds at the hub outside the zone): G403 in AUTO (and not outside it), G407 from outside the zone, G408 hub fuel carried, splitscreen G418 pin and G420 tower contact between the drivers; points only in matches |
| `fuelhit.mjs <dist> <robot>` | how far a fuel ball rolls after a full-speed and a half-speed bumper hit (under 5 m / 3 m) |
| `robotcheck.mjs <dist> <robot> [old dist]` | not a pass/fail test: six-angle render of a robot, old build next to new, after a model rebuild |
| `import.mjs [outDir]` | robot importer, no browser: code parsers (Java / C++ / Python, YAGSL, CTRE, PathPlanner, lookup tables), CAD measurement, and 5829 / 9995 re-imported from their code + CAD match the hand-made profiles |
| `imported.mjs <dist> [keys]` | a dist built with `ROBOTS_DIR` lists the imported robots on the robot screen and buttons, and loads one with its profile and components (`run_all.sh` also drives, shoots and intakes with them) |
| `autobuilder.mjs` | the auto builder keeps every auto whole, and built and imported autos pick up and score with robots whose code is not in the sim; a tank drive is refused |
| `touchpad.mjs` | touch controls with real touches: both thumbs at once, Intake on and off, Shoot held, the way to the menu and back, buttons clear of the scoreboard at six window sizes, 2023's buttons, keys and help card |
| `keyboards.mjs` | keyboards with other letters: names as printed on a French one, every shortcut with Hebrew, Cyrillic and French letters typed, a layout switched while the page was in the background |
| `backbutton.mjs` | the browser's Back on a phone and a computer: the pause menu in a match, one screen back in the menus, closing what is open, after a reload; it leaves from the home screen or when pressed twice in a row |
| `keepawake.mjs` | the screen lock (Screen Wake Lock): held while someone plays or hosts, dropped in the menus, in a pause and five minutes after the last control, taken again after the browser dropped it, refused without errors |
| `splitkeys.mjs` | the keys of splitscreen and the driver's own: 22 keys on one keyboard, each lets go whatever else is held; one owner per key with and without a controller; H, 1, 2 and 3 bound to an action |
| `blockedstorage.mjs` | a browser that blocks storage (every use throws): the game loads, plays a match, takes settings and opens every screen without an error |
| `frameerror.mjs` | one frame that hits an error does not end the game: it goes on, says so, and the error is still reported |
| `uifuzz.mjs <dist> [seed] [seconds] [robot] [field] [WxH]` | random clicks, sliders, fields and keys all over the interface: no errors, no impossible numbers or texts, and what is shown is what the game does; prints the actions before a fault. Try new seeds after a change to the interface |
| `roomfuzz.mjs <dist> [seed] [seconds] [--server]` | three pages use a room at random (join, watch, seats, robots, matches, settings, reloads); every page must agree with the host. `--server`: a room of the room server, no internet needed |
| `fieldmesh.test.mjs`, `fieldcoverage.test.mjs`, `fieldshape.test.mjs` | the 2026 field model against FIRST's CAD: surfaces, triangle budget, every part over 30 cm there, every flat plate with its outline and openings (another game's by hand, with its raw CAD) |
| `apriltags.mjs` | every AprilTag of both games read back from a picture taken where FIRST's position table puts it: the right ID, upright, real size, white margin |
| `gameswitch.mjs`, `practicefield.mjs` | changing the field keeps each game's robot and its mass; what the practice field has and lacks; invite and replay links open 2026 from any field |
| `roomguard.mjs`, `watchroom.mjs` | two pages in a real room (needs the internet for the connection server): seats, sides and the match stay the room's, the match ends with it; watching a room from the menus and taking a station; Cancel while hosting |
| `trenchside.mjs` | a low robot (17 cm) turning beside the trenches is never held fast, and fuel that falls onto their sides never disappears inside: closed hollows are solid in the maps, and a step that goes too deep loses only the part that does |
| `seethrough.mjs <dist> [seed]` | 2,400 fuel thrown round the field against the triangles of the drawn field: none goes through anything that can be seen, none counts that came down beside a hub's funnel, and the height map is solid nowhere that nothing is drawn |
| `cupieces.mjs <dist> [seed]` | the same for 2023's cones and cubes, thrown, pushed against walls, dropped on a robot, beside a pole and into a filled node |
| `robotsolid.mjs <dist> [robot] [seed]` | a robot driven at random into everything: no drawn part of the field ever stands inside its bumpers or body |
| `closeshot.mjs` | every robot's nearest hub shot goes in, at rest: 5829 and 9995 from six sides of the hub and never from nearer, the imported ones from straight in front; nothing invisible stands before the hub's wall |
| `hubnet.mjs` | the hubs' nets stop fuel where they are drawn, on every side; of 6,728 fuel let go over the hubs every one comes down or goes in |
| `netreturn.mjs`, `netrejoin.mjs` | a driver whose link drops in the middle of a match: the robot waits, the others play on, and the driver gets it back, in rollback and snapshot rooms, public and private, through a room server; a dead link the browser still calls open; a host whose page stands still; seats of pages that left without a word. No internet needed (`support/fakepeer.mjs` stands in for PeerJS) |

This table is not every script: `tests/run_all.sh` lists them all, and each says in its first lines what it checks and why.

Expected (Oct 2026): intake fills the hopper in about a second (5829 ≈ 28–42 fuel/s, 9995 ≈ 30–48 fuel/s by drive
speed); hub shots 24/24 for both; 5829 ≈ 8–10 fuel/s, 9995 ≈ 12 fuel/s from a full hopper (fuel shot, first to last shot).

---

## 8. Deploying

Pushing to `main` is fine when it deploys a tested change (owner, 2026-12-23): Cloudflare deploys every push to `main`
by itself, and the Vercel copy follows with the command in [CLAUDE.md](CLAUDE.md). Anything that is not ready stays on a
branch.

Private credentials belong in server-side environment variables or platform secret bindings. Never put private API
tokens, signing keys or relay credentials in source, client bundles, generated `dist/`, Git, screenshots or logs.
Local `.env` files must stay ignored; examples must contain placeholders. Public service URLs and explicitly public
client configuration are not secret credentials. Audit findings must be redacted; an unaudited build is not proven
secret-free.

- **Cloudflare (free plan; replaces Vercel, whose free Blob store allows only 2,000 writes/listings a month):**
  `cf/worker.js` is one Worker that serves the site (`dist/cf`, written by `build.py`) and the APIs: `/api/lb`
  (leaderboard and top-10 recordings), `/api/rooms`, `/api/turn` and the owner page `/admin`. Scores, rooms, replay
  views and the activity log are in D1 (binding `DB`), recordings in KV (binding `REPLAYS`); tables are created on first
  use, and the scores and recordings saved from the Vercel store (`cf/seed`) load once. Setup (once):
  1. Cloudflare dashboard → Workers & Pages → Create → Import a repository → this repo; **root directory `cf`**. The
     Worker name must match `name` in `cf/wrangler.jsonc` (`frc-drive-trainer`); build command `npm run build` (runs build.py), deploy `npx wrangler deploy`, and
     the first deploy creates the D1 database and the KV namespace. Put their IDs into `cf/wrangler.jsonc`
     (`database_id`, `id`) so every later deploy uses the same ones.
  2. Worker → Settings → Variables and Secrets: `ADMIN_KEY` (any long secret; the owner page asks for it) and the TURN
     variables from `deploy/api/turn.js` (`TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`, or the Cloudflare / Metered
     ones) so online play works on school Wi-Fi.
     Relay near Houston (free): a Turnix account (turnix.io, free plan: 10 GB a month, regions US West and EU Central)
     and its API token as the secret `TURNIX_API_TOKEN` (optional `TURNIX_REGION`, default `us-west`). The Worker asks
     Turnix for 4 h logins and lists its relay before the static one (ExpressTURN's free relay is in Paris: about
     300 ms from Houston, against about 120 ms through Portland); if Turnix fails or its port is blocked, the static
     relay still works. A joiner uses about 110 MB an hour through a relay. The owner page shows this month's Turnix use
     (GB of the plan's limit and the reset date; the Worker asks Turnix's `GET /usage/current` with the token, owner key
     only, kept 5 minutes). `tests/cfturn.test.mjs` checks both against a stand-in Turnix.
  3. Set `SITE_HOME` in `src/sim_src.html` to the Worker's address (used by the single-file copy and invite links).
  After that every push to `main` deploys. Locally: `cd cf && npm install && npx wrangler dev` (simulated D1 and KV);
  `tests/cf.test.mjs` and `tests/cfsite.mjs` run the API and the whole site on a local Worker.
  - **Community robots (`/api/robots`, 6.7):** submissions live in D1 (`robots` table) and their models in KV
    (`robot:<id>`, at most 7 MB each; 3 submissions a minute and 3 waiting per player, 40 a day in total). The owner
    approves them on `/admin` → Robots. No setup beyond the existing bindings.
  - **Owner page:** `/admin` on the Worker's address, with the `ADMIN_KEY` secret (6+ characters; it is kept only until
    the tab closes). Owner reads only work from the site's own pages, and 10 wrong keys lock owner reads from that
    connection for an hour. The log and replay views from the old Vercel site load once with **Import old logs** (the
    file is private, so it is not in this repository).
  - **Short address (`5829-sim.pages.dev`, free):** `pages/public/_worker.js` (a Cloudflare Pages site) hands every
    request to the Worker through a service binding (`SITE`, in the root `wrangler.jsonc`), so both addresses are the same
    site and data. Setup (once): Workers & Pages → Create → Pages → Connect to Git → this repo; project name
    `5829-sim`, framework preset None, build command empty, **root directory empty (the repo root: `wrangler.jsonc` there points the build at `pages/public`)**. Every push then deploys it too.
    Locally: run `npx wrangler dev` in `cf`, then `npx wrangler pages dev --service SITE=frc-drive-trainer` at the
    repo root.
- **Vercel (for school networks that block `workers.dev`):** `dist/vercel-cf/` (written by `build.py`) is the same page
  as static files, and its `vercel.json` (from `deploy/vercel-cf.json`) forwards `/api/*` and `/admin` to the Worker with
  Vercel's caching off, so the browser only talks to `vercel.app` and Vercel stores nothing (no functions, no Blob).
  For a separately authorized release, deploy to the `drive-trainer-5829` project: `python3 build.py && cd dist/vercel-cf && npx vercel
  deploy --prod`. The Worker counts limits and owner-key lockouts per player from Vercel's `X-Vercel-Forwarded-For`
  (and per connection with a higher cap). `deploy/redirect/` is the plain redirect used before this. The full
  Vercel version is still buildable: `python3 build.py && cd dist/vercel && npx vercel deploy --prod`. The first time,
  `vercel link` it to the `drive-trainer-5829` project (or a new one). Models are separate cached files there.
  `dist/vercel/` also carries `api/lb.js` + `package.json` (the leaderboard function and its `@vercel/blob` dependency);
  the Blob store must be connected to the project (`vercel storage connect drive-trainer-leaderboard --auth token
  --add-rw-token`).
- **Single file:** share `dist/index.html` directly; it works offline after the first load of three.js.
- **claude.ai artifact:** publish `dist/index.html` (or `dist/standalone.html`).
- Realistic graphics fetch the three r128 post-processing scripts from jsdelivr the first time they are switched on.
- GitHub Pages also works: serve `dist/vercel/`.

---

## 9. Next year: porting to a new game

The perimeter, carpet, driver stations, arena, drivetrain physics, input, cameras, HUD, menu, drills framework, tests
and the whole pipeline carry over. The field elements, game piece, scoring and robot mechanisms change.

### Keep as-is (if still true)

- `cad/field/andymark_perimeter.glb`: the AndyMark perimeter (walls, driver stations, guardrails). Check the new
  field drawings for changes in driver-station or perimeter dimensions; FIELD is 16.54 × 8.07 m in `FIELD`.
- Drivetrain: if the robot is still on MK5n with the same TunerConstants, nothing changes. Otherwise update `K`
  and `DEFAULTS` from the new TunerConstants and re-fit with section 10.
- Everything in `venue`, `cameras`, `audio`, `HUD`, `input`, `simulation loop`, `main menu`.

### Step by step

Every game is a plug-in: one file in `src/games/` (2026 REBUILT is `src/games/rebuilt.js`, 2023 CHARGED UP is
`src/games/cu23.js`). A new season adds a file and never edits the core. **docs/GAME_MODES.md** is the full guide.

1. **Field from the official CAD.** Download FIRST's field STEP (or the Onshape GLB) and note where it came from in
   `cad/field/<id>/SOURCE.md`. `pipeline/step_to_glb.mjs` turns a STEP into a GLB; a profile `pipeline/fields/<id>.mjs`
   says what each part is (drawn, solid, drivable terrain, moving, AprilTag, game-piece spot);
   `pipeline/build_game_field.mjs` writes the field model, its tags and the collision grids, and `make_fieldmap.py`
   packs the maps. Nothing on the field is drawn or measured by hand.
2. **The game file:** copy `src/games/_template.js`, declare the field files (`field:{...}`), the layout, the starting
   rule, the match timeline, scoring and the human player through the hooks in docs/GAME_MODES.md. A ball game turns on
   the core's fuel engine with `fuel:true`; another piece (cone, note, coral) gets its own code in the game file.
3. **Robots:** export each robot from AdvantageScope (config.json + model*.glb), run `build_robot.mjs`, add the files to
   `FILES` in `build.py` and the profiles to the game's `robots` (mass/MOI/CG from PathPlanner settings, footprint from
   `pipeline/inspect/foot.mjs`). Read the team's `RobotContainer` bindings, setpoints and lookup tables and mirror them.
4. **Test and release:** `tests/<id>.mjs` and a `run` line in `tests/run_all.sh`; `python3 build.py && bash
   tests/run_all.sh`; changelog line; commit, push, deploy (CLAUDE.md).

To make the new game the one the site opens on, move `main:true` to it; the old game stays in the Game switch.

Tips learned this year: measure from CAD instead of guessing (intake reach, hopper sides, slapdown angle, footprint);
the AdvantageScope export is the easiest source because it already separates moving parts; check hood/angle
conventions in the team code (from horizontal vs vertical); bump/terrain artefacts usually come from a degenerate support
plane, so test driving over them slowly and fast.

---

## 10. Drivetrain calibration from SysId logs

`tools/calibration/` holds the scripts and the three logs (`*.wpilog`, converted from CTRE `.hoot` with the Phoenix
Tuner / owlet tool) that produced the drive and steer constants:

```bash
cd tools/calibration
python3 -I list_entries.py logs/rio_2026-10-22_22-29-31_sysid_translation.wpilog   # what is in a log
python3 -I extract.py  logs/rio_2026-10-22_22-29-31_sysid_translation.wpilog        # -> data.pkl (all numeric series)
python3 -I extract2.py logs/rio_2026-10-22_22-44-46_steer.wpilog    steer.pkl
python3 -I extract2.py logs/rio_2026-10-22_22-48-01_rotation.wpilog rot.pkl
python3 -I states.py   logs/rio_2026-10-22_22-29-31_sysid_translation.wpilog        # SysId test windows (quasistatic/dynamic, fwd/rev)
python3 -I fit.py        # drive kS / kV / kA per module from voltage vs velocity
python3 -I rise.py       # dynamic-test rise times / overshoot, a check on kA
python3 -I steerfit.py   # steer motor model (rotor inertia, current limit) against logged moves
python3 -I steerfit2.py  # steer motion profile (accel, cruise, delay) against the same moves
python3 -I steerturns.py logs/rio_2026-10-22_22-48-01_rotation.wpilog ../../tests/fixtures/steerturns.json   # the logged turns, for the test; the steer gains from the voltages at standstill
node ../../tests/steerturns.test.mjs --scan      # the encoder's delay, with the sim's own steering code
```

`steerfit.py` and `steerfit2.py` assume a motion profile. The robot has none (`steerturns.py` says why), so 5829's steering
no longer uses their results; the profile that CTRE modules without a log still get (`dtBuild`) started from them.

`fit.py`, `curve.py`, `dyn.py`, `rise.py`, `steer.py` and `steer2.py` have the SysId test windows hard-coded
(`tests = {'QF': (t0, t1), ...}`); update them from `states.py` output for new logs. The results go into `K` and the
header comment in `sim_src.html`.

---

## 11. Troubleshooting and known limits

- **Blank or slow page:** use Chrome/Edge with hardware acceleration. Settings → Graphics *Low*, or turn off the arena.
- **No controller:** press a button after the page loads; browsers hide gamepads until then. Rumble needs Chrome/Edge.
- **Settings look stuck:** they persist in localStorage (`drivetrainer5829`). Settings → *Reset to TunerConstants*.
- The 9995 CG height is an estimate (not in its code). Fuel is a rigid sphere (no
  squish except in the hopper squeeze). The defender is one robot (no alliance partners), so G419 (two robots shutting down play) never applies.

## 12. History of the interface

The present interface was designed on `codex/ui-redesign` and merged into `main` in November 2026 (UI-MAIN-INTEGRATION.md). How each part was
reviewed: BROADCAST-HOME-REVIEW.md, PRIVATE-ROOM-REVIEW.md and UX-FLOW-REVIEW.md. Those files describe the branch builds of that time.
