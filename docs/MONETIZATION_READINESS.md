# Monetization readiness (audit of 2026-11-22)

Goal from the owner: "perfect my sim so I can monetize it one day." This file records what stands between the current
site and charging money (or earning from it in any way), in the order it matters. It is a checklist from reading the
repository, not legal advice: before charging, have the permissions below in writing and have someone qualified review
the plan. Nothing here was removed or changed in the game; the decisions are the owner's.

**Bottom line:** the code is not the blocker. The simulator is a simulation of FIRST's 2026 game on FIRST's official field
CAD, with FIRST's field sounds, other teams' robots and real people and sponsors in it. Each of those needs permission (or
replacing with original work) before it can be part of something sold. Two free hosting choices also forbid or discourage
commercial/production use.

## 0. Do now, whatever the plan: the repository is public

**Update 2026-12-21: the repository is private now.** When this was written: `github.com/DavidCui5829/frc-drive-trainer` is public (checked 2026-11-22). Anyone can download everything in it, including:

- **Teammates' portrait photos**: `assets/IMG_4280.jpg`, `assets/IMG_9002.JPG`, `assets/dd18fac6-…JPG`,
  `assets/cachedMedia.jpg` (the source photos for the in-game faces; the build only uses the combined `faces.jpg`).
  These are personal photos of students and should not be public.
- Other teams' CAD (`assets/2910 …glb`, `Mirage …glb`, `FRC V6.2 …glb`), FIRST's game manual PDF and field CAD.
- All of the code: with no license nobody may legally reuse it, but anyone can copy it, which matters if you ever charge.

Making the repository private is free on GitHub (Settings → General → Danger Zone → Change visibility). Deleting the files
in a new commit does not remove them from history; that needs a history rewrite and a force push, and copies or forks made
while it was public cannot be recalled. Decide with the teammates in the photos. After a visibility change, confirm the next
push still deploys (Cloudflare builds `main` through its GitHub app, which must keep access to the repository; the Vercel
copy is deployed by command and is unaffected).

## 1. Rights you need before charging (blockers)

| What | Where it is | Why it matters | What to do |
| --- | --- | --- | --- |
| FIRST's game, names and marks | "REBUILT" appears 33 times in the page, "FRC" 21, "FIRST" 12; the whole game (scoring, hub shifts, field) is FIRST's 2026 game | FIRST is a nonprofit that limits commercial use of its marks and copyrighted materials; teams may use them for team activities without asking, commercial use needs permission ([FIRST brand and IP policy](https://www.firstinspires.org/about/brand), [legal notices](https://firstinspires.org/about/legal-notices), [policy PDF](https://www.firstinspires.org/hubfs/web/about/policy/ip-policy-trademarks-copyrighted-materials-first-lego.pdf?hsLang=en)) | Ask FIRST (marketing@firstinspires.org per their brand guidelines) what a paid or ad-supported training tool may do, before building anything around payments. The free team tool is the use FIRST already allows teams |
| Official FIRST field CAD | `assets/field_m.glb`, `fieldmap.png`, `fieldtop.png` (README: "official FIRST field CAD (REBUILT elements + AndyMark perimeter)") | Provided by FIRST for teams; redistributing it inside a paid product is a different use | Part of the same FIRST request, or model an original field |
| FIRST field sounds | `assets/audio/*.mp3` (build.py: "FRC field sounds supplied by the team") | Copyrighted recordings | Same request, or record/commission original sounds |
| Other teams' robots | Live community robots (`/api/robots` on 2026-11-22: 2910 "ReBlitz", 6995 "TIDE DYE", 9128), the 9128 home artwork `home-robot-9128.png`; the 2910/"Mirage"/"FRC V6.2" GLBs in `assets/` are import sources kept in the repository, not shipped | Team CAD is shared for FRC teams; most published CAD carries no license that allows commercial redistribution | Get each team's written OK, or keep community robots out of any paid tier. Add upload terms (see 3.4) |
| Swerve modules | `mk5n_base.glb`, `mk5n_mods.glb` (Swerve Drive Specialties MK5n CAD) | SDS's CAD terms were not found online | Ask SDS, or model generic modules |
| Real people | `assets/faces.jpg`: four AwtyBots members' faces on the sideline people (added 2026-10-24) | Likeness in a commercial product needs consent, and a parent's when the person is under 18 | Written consent from each person (and parent), or generic faces before selling |
| Teams' names and logos | AwtyBots logo and name; ITKAN (FRC 9128) logo, `assets/itkan-source.md` says no redistribution license came with it | Team brands belong to the teams (often a school or booster organization), not to one member | Written agreement with AwtyBots' organization and with ITKAN |
| Sponsor names | Driver-station sponsor panel (`sponsorMat` in `src/sim_src.html`): EMERSON, Honeywell, NI, molex, optimum | Other companies' marks in a sold product can imply endorsement | Replace with your own sponsors (with their OK) or generic panels before selling |
| FRS material | `docs/FRS_REVIEW.md`: permission to *reference* the rebuilt.frsim.com client; taken were measurements (hub lane centres) and techniques re-implemented here (shadow-only fuel layer, per-view fuel drawing, performance panel) | Facts and ideas are generally free to use, but FRS is a direct competitor and "reference" may not cover a commercial product | Get the permission's scope in writing |
| Who owns the code | Contributions from teammates (Luq: accounts/OAuth branch; Xavier: CAD import work) and from AI agents (Claude, Codex) | Selling needs clear ownership: each human contributor should agree in writing. Purely AI-generated material may have limited copyright protection in the US, so others could copy those parts | Contributor agreements with teammates; keep the human design decisions documented |

## 2. Hosting terms (free tiers)

| Service | Today | Commercial use | Cost-free option |
| --- | --- | --- | --- |
| Vercel (`drive-trainer-5829.vercel.app`, the school-network copy) | Personal Hobby team ("davidcuizhh1-2945's projects") | Hobby is "personal or non-commercial use" only ([Vercel terms](https://vercel.com/legal/terms), [fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines)); once anyone earns money the project needs Pro (paid) | Serve the school copy from Cloudflare on a custom domain instead (schools block `workers.dev`, not usually a normal domain; a domain is a yearly fee) |
| Cloudflare Workers + D1 (`frc-drive-trainer.davidcuizhh1.workers.dev`) | Free plan | Allowed | Keep |
| Server rooms (`server/dedicated.mjs`) | Cloudflare Quick Tunnels (`trycloudflare.com`) | Cloudflare: "Quick Tunnels are for testing and development", no uptime guarantee, 200 in-flight requests ([Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)) | A named Cloudflare Tunnel is free with an account and a domain ([Tunnel](https://developers.cloudflare.com/tunnel/get-started/)) |
| PeerJS public server (`0.peerjs.com`, browser rooms) | Free public signalling server | No service promise for a product | The server-room relay already avoids it; a self-hosted PeerServer is possible later |

## 3. Players' data and safety

What the site stores today (from `cf/auth.mjs`, `cf/worker.js`, `cf/migrations/`): sign-in provider and provider user id,
a display name and a public username, 7-day session hashes, a hashed IP for sign-in rate limiting only; leaderboard names,
robots and scores; replays; room directory entries (expire); community robot uploads (reviewed: they stay `pending` until
an admin approves); event logs with leaderboard names and scores, kept 90 days. No email address or avatar is
stored. (Until 2026-12-22 a raw IP address was stored for anyone who entered a wrong owner key; it is a keyed code now, see `docs/legal/README.md`.) That is a good, small footprint.

Missing before money is involved:

1. **Privacy policy and terms of use.** None exist. Publishing Google sign-in beyond test users requires a privacy policy
   link on its consent screen, and the leaderboard and uploads need terms. Write them from the list above.
2. **Under-13 players.** FRC is high school, but FLL/FTC students may use a public sim. US law (COPPA) applies to knowingly
   collecting data from under-13s; sign-in should either ask age or say it is for 13+.
3. **Account deletion.** Done 2026-11-22: Account → Delete account (asks first) removes the account's sessions, username,
   provider identities and the account itself (`route=delete` in `cf/auth.mjs`: POST, same origin, signed in). Leaderboard
   scores are saved under a typed driver name and were never part of the account, so they stay; a player who wants a
   score removed still needs the owner (see 4).
4. **Moderation.** Usernames, leaderboard names and room names have no filter or report button. Leaderboard entries: done
   2026-11-25. The owner page's Leaderboard tab lists every entry of each board (search by driver or robot), and Remove
   (asks twice) deletes the score and its recording and logs "score removed" (`DELETE /api/lb`, owner key; a driver's newer
   best posted since the page loaded is not removed by mistake). Robots could already be removed there.
5. **Upload terms.** The robot upload has no "I have the right to share this CAD" confirmation. Add one, with what the
   site may do with an upload.

## 4. Done in this pass

- **Open-source notices.** The minified build carried no license notices. Added `assets/THIRD-PARTY-NOTICES.txt`
  (three.js, meshopt decoder, PeerJS, Draco, glTF Transform group, Inter, Poppins, each with its license text and a "not
  affiliated with FIRST" line), shipped with the site and opened from What's new → Licenses.
- **Delete account** for signed-in players (see 3.3), with server and dialog tests (`tests/auth-server.mjs`,
  `tests/account-ui.mjs`).
- **Project license.** There is still no LICENSE file, which means all rights reserved. That keeps selling possible; do not
  add an open-source license without deciding to give those rights away.
- Full regression run in a fresh environment: see `docs/CLAUDE_TEST_RESULTS_2026-11-22.md`.

## 5. Product gaps (not legal)

- Custom PathPlanner autos run offline only (online rooms use manual AUTO).
- No full six-person test on real devices yet.
- A rollback room with 300-900 ms of input lag sometimes failed its shared-frame check. Resolved 2026-11-25: a page in the
  middle of a replay had no settled frames to compare at the moment the test looked (a test artifact; the test now looks
  again). While checking it, a real fault from 2026-11-24 was fixed: a driver whose controls were always 0.3-0.9 s late
  could hold the whole room behind the clock (`NETCODE_REWRITE.md`, November 25).

## Order to work in

1. Ask FIRST what a paid version may include (everything else depends on the answer).
2. Collect written OKs: teammates (code), AwtyBots and ITKAN (names, logos), the four people in `faces.jpg` (and parents),
   FRS (scope), SDS, every team whose robot would be in the paid version.
3. Privacy policy, terms, 13+ notice, account deletion, moderation tools.
4. Move the school-network copy off Vercel Hobby and the server rooms onto a named tunnel before the first dollar.
5. Then choose how to charge.
