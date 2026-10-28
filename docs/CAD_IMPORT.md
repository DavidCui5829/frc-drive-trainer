# CAD import, test and publish (design)

Status: in progress on branch `claude/cad-import-editor` (on top of the importer from PR #2 and the latest `main`).

A person imports their robot's CAD in the browser, sets its values, drives it in the sim to test it, and submits it.
The owner approves it on `/admin`, and from then on everyone can pick it on the Robots screen. No robot code is needed.

## Flow

Robots screen → **Import robot** → the editor screen (`#scr-rimport`), in steps on one screen:

1. **CAD.** Pick an AdvantageScope folder (`config.json` + `model.glb` + `model_N.glb`) or one `.glb` of the whole robot
   (Onshape: export the top-level assembly as GLB with "Y axis up"). Draco and meshopt compressed files load.
2. **Orientation and size.** The robot is shown in a preview. The page finds the floor, the four wheel contacts, the
   bumpers (lowest band outside the frame, most-used colour) and the frame, and lists the measurements. Buttons turn
   the front by 90° and flip Z-up exports. Every measurement can be edited.
3. **Moving parts.** Pick the robot type (turret shooter, chassis-aimed shooter, drive base). For each part the type
   moves (turret, hood, intake slide or slapdown, hopper slide), pick a part from the CAD tree (AdvantageScope
   components, or named nodes of the GLB), check the pivot and direction, and drag a slider to see it move.
4. **Values.** Name, team number, mass, inertia, intake rate, hopper capacity and belt speed, fire rate, flywheel
   spin-up, hood and turret speed, shooting range. Defaults come from the CAD and from the built-in robot of the same
   type (9995 for turret shooters, 5829 for chassis-aimed ones).
5. **Save and test.** The robot is processed (CAD swerve modules cut out so the sim's MK5n modules show, bumpers
   tagged so they take the alliance colour, meshes merged and simplified to about 150k triangles) and saved as a
   draft in this browser. **Test robot** swaps it in and drops into free drive with a bar: *Edit values*, *Reset*,
   *Submit*. Esc goes back to the editor.
6. **Submit for approval.** Uploads the draft's profile and model. The editor shows its status (pending, approved,
   rejected with the owner's reason).

Drafts and community robots work in singleplayer. They are not ranked on the leaderboard, and they cannot be used
online or as player 1 in splitscreen yet (other players would not have the model).

## Pieces

| File | What |
|---|---|
| `src/robot_cad.js` | Shared CAD core (browser and Node): triangle lists in the robot frame → measurements, module cut-out, bumper tagging. `pipeline/import/measure.mjs` uses it too, so the import tests cover it. |
| `src/robot_editor.js` | The editor screen, drafts (IndexedDB `drivetrainer5829-robots`), test mode, submit, community robot list. Injected by build.py after the main script. |
| `src/robot_import.js` | Before the sim reads `ROBOTS`: merges build-time, cached community and draft profiles; loads draft models from IndexedDB. |
| `src/sim_src.html` | Small hooks only: draft model loading in `loadGLB`, leaderboard exclusion in `lbWhyNot`, no online with a draft, robot labels from the profile. |
| `cf/worker.js`, `cf/admin.html` | Robots API and the owner's approval tab. |

Profiles are the same shape as a `ROBOTS` entry, plus `_draft` / `_community`. Draft model keys are `draft:<key>`;
community model URLs are `/api/robots?model=<id>`.

## Robots API (Cloudflare Worker, `/api/robots`)

Robot ids are `c` + 8 hex characters (no `_`: replay ids split on it). Bodies are JSON (≤ 16 KB) except the model PUT.

| Call | Who | Does |
|---|---|---|
| `POST /api/robots` `{team, name, by, kind, profile, info, size, tris}` | anyone | Checks and cleans the profile (allow-listed keys, numeric bounds), team 1-5 digits, size ≤ 6 MB. Returns `{id, upKey}`; status `uploading`. |
| `PUT /api/robots?id=&key=` (GLB bytes) | submitter | Checks the GLB (magic, version 2, lengths, no external `uri`, ≤ 300k triangles), stores it in KV `robot:<id>`; status `pending`. |
| `GET /api/robots?status=&key=` | submitter | `{status, why}` |
| `DELETE /api/robots?id=&key=` | submitter | Withdraws a pending or rejected robot. |
| `GET /api/robots` | anyone | Approved robots: `{robots: [{id, team, name, kind, info, profile, size, at}]}` |
| `GET /api/robots?model=` | anyone (approved); `&t=` review token or `&key=` for pending | The GLB. |
| `GET /api/robots?review=&t=` | owner's review link | `{id, team, name, kind, info, profile, status}` of any robot. |
| `GET /api/robots?pending=1` | owner (`X-Admin-Key`) | Every robot that is not removed, with `by`, status and a review token `t`. |
| `POST /api/robots?approve=` / `?reject=` `{why}` / `DELETE ?remove=` | owner | Approve, reject (model deleted), unpublish. |

Limits: 3 submissions a minute per player, at most 3 pending per player, at most 40 a day in total, 6 MB per model.
Owner failures answer 404 like the other owner routes. Events go to the activity log.

The owner's review link opens the site with `?robotReview=<id>&t=<token>`, which loads that robot (even pending) in
test mode.
