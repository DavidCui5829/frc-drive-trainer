# 2026 REBUILT Game Manual review (TU22)

Source: the official manual, `assets/2026GameManual (1).pdf` on main (identical to FIRST's
`2026GameManual.pdf`, Version TU22). Reviewed 2026-11-02 against `src/sim_src.html` on `codex/intake-plane-preview`.
Status: **OK** = matches the manual; **FIXED** = changed in this review; **N/A** = not part of a simulator (people,
inspection, damage); **NOT SIMULATED** = a real part of the game the sim does not model yet.

## Match structure and scoring (section 6)

| Item | Manual | Sim | Status |
|---|---|---|---|
| AUTO | 20 s, both hubs active | 20 s, both active | OK |
| AUTO → TELEOP | 3 s scoring delay | `delay` phase, 3 s | OK |
| TRANSITION SHIFT | 2:20–2:10, both active | same | OK |
| SHIFTS 1–4 | 25 s each, alternating; the alliance that scored more AUTO fuel is inactive in SHIFT 1; a tie is a random pick | same (`SHIFT.first`, random on a tie) | OK |
| END GAME | 0:30–0:00, both active | same | OK |
| Hub grace | fuel still counts up to 3 s after a hub deactivates and after 0:00 | `hubLive`: 3 s after deactivation | OK |
| Fuel points | 1 per fuel in an active hub, 0 in an inactive one | same | OK |
| Tower points | LEVEL 1 15 (AUTO) / 10, LEVEL 2 20, LEVEL 3 30 | no climbing; the results screen says so | NOT SIMULATED |
| Ranking points | ENERGIZED / SUPERCHARGED / TRAVERSAL, win 3, tie 1 | not shown (practice matches) | NOT SIMULATED |
| Foul values | MINOR 5, MAJOR 15 to the opponent | same (`FOUL_PTS`) | OK |
| Cards, DISABLED, DISQUALIFIED | Head REFEREE decisions | none | N/A |

## Match start (G303)

| Item | Manual | Sim | Status |
|---|---|---|---|
| Bumpers overlap the ROBOT STARTING LINE, not on the BUMP | required | start picker marks spots MATCH LEGAL / not | OK |
| Preload | at most 8 fuel | `preloadFuel(8)` | OK |
| Starting size | 30 in (76.2 cm) tall, 110 in perimeter (R104) | the robot editor checks imported robots from the CAD and shows the owner (2026-11-26; see CAD_IMPORT.md "Game size rules"); a robot over it still drives | CHECKED, NOT ENFORCED |

## Robot rules called in the sim (section 7.4)

| Rule | Manual | Sim before | Sim now |
|---|---|---|---|
| G403 | AUTO: bumpers completely across the CENTER LINE → MAJOR, plus a MAJOR per contact with an opponent while across | same | OK |
| G407 | may not launch into its own hub unless its bumpers are partly or fully in its ALLIANCE ZONE → MAJOR | foul when such fuel scored, but the auto-aim kept firing at the hub with the bumpers fully outside (between the zone line and the hub/ferry switch on the bump), so it could draw a MAJOR per ball | **FIXED**: the shooter holds fire at the hub there and says "outside the alliance zone (G407)"; turning so a corner is back in the zone is legal and fires. The ferry switch point is unchanged |
| G408 | no more than MOMENTARY (< ~3 s) CONTROL of hub-released fuel before it touches anything else → MINOR **per instance, not per FUEL**; "any time flow of FUEL into the robot has stopped would be considered a separate instance" | MINOR per fuel | **FIXED**: one call per instance; a new instance after the flow has stopped for 2 s |
| G418 | PIN past 3 s → MINOR, then a MAJOR for every further 3 s. Count ends: (A) 1.83 m apart for > 3 s, (B) either robot moved 1.83 m from where the pin started for > 3 s, (C) the PINNING robot gets PINNED; the count pauses while A or B holds | A, B and the pause; not C | **FIXED**: C added |
| G420 | last 30 s: contact with an opponent touching its own TOWER, whoever starts it → MAJOR, and LEVEL 3 points to the opponent if it is off the ground | MAJOR | OK (the LEVEL 3 award needs climbing: NOT SIMULATED) |

Where fouls are called: splitscreen and online. Single player has none, as the owner asked; its pin count still shows.

## Referee signals (owner request, not in the manual)

The manual does not describe how referees signal fouls on the field, so these are a design choice made to read the
way a referee works, by colour rather than text:

- **PIN count**: a yellow badge counting 1, 2, 3 (again for every further 3 s) over the PINNING robot, ringed in its
  alliance colour. Single player, splitscreen and online.
- **Foul flag**: a flag in the colour of the alliance that committed the foul, with MINOR/MAJOR and the rule, over that
  robot for 2.5 s. Replaces the text pop-up. Splitscreen and online.
- Online, the host (which runs the referee) sends both to the joiners. Settings → Display → *Referee flags and pin
  count* turns them off.

## Rules not judged, and why

| Rule | Why |
|---|---|
| G404 / G424 (using fuel to ease or amplify a challenge), G416 (reckless or intentional damage), G417 (tipping, entangling), G419 (collusion) | need a referee's read of intent |
| G415 (damaging contact outside the alliance zone), G406, G411 (damaging fuel or the field) | the sim has no robot or field damage |
| G405 (fuel out of the field) | cannot happen: the field walls keep fuel in |
| G408 part B ("push or redirect" hub fuel) | needs a read of intent; part A (CONTROL) is called |
| G409–G412 (safety, bumpers in the BUMPER ZONE, field grabbing) | not modelled |
| G413 (expansion limits R105: 12 in beyond the perimeter; R106: one side at a time; R107: 30 in tall) | built-in robots are within them; the robot editor measures imported robots from the CAD (each mechanism the sim moves along its travel, against the frame measured from the bumpers) and shows the results on its Size, Values and Test steps and in the owner's review list (2026-11-26). Not called during matches |
| G414 (climbing on partners), tower scoring | no climbing |
| G401, G402, G421–G427 (drive team and human player conduct) | people, not robots; the outpost human player follows G425/G427 by design (fuel through the chute or over the wall, chute and corral storage) |

## Remaining differences worth building next

1. Tower climbing (LEVEL 1–3) with its points, which also makes the G420 LEVEL 3 award and G414 meaningful.
2. ~~G413 checks for imported robots in the editor~~: done 2026-11-26 (R102, R104-R107 in the robot editor, CAD_IMPORT.md "Game size rules").
3. Ranking points on the results screen (bonus RP thresholds from Table 6-5) for practice matches.
