# REEFSCAPE 2025: official rules extract and comparison with the MoSim notes

## Sources and how confident each part is
- **Game manual:** the FIRST HTML Game Manual at `https://firstfrc.blob.core.windows.net/frc2025/Manual/HTML/2025GameManual.htm`. No revision number is visible in the HTML. The Section 6 PDF on the same site is titled "Section 6 Game Details V13".
- **Team Updates:** the combined Team Updates PDF, `.../frc2025/Manual/TeamUpdates/TeamUpdate-Combined.pdf`, covering TU01 (Jan 7 2025) to TU21 (Apr 8 2025, the last one). I extracted its text with a throwaway script in the scratchpad. Nothing was written in the repo and nothing was built or run there.
- **Exact wording:** the web-fetch tool paraphrases, so section numbers and figures below are reliable but the wording is not always the manual's. Items I could not confirm are marked **[unverified]**.

## 1. Match timing (§6.4, §6.5, §5.4/§5.9)
- **AUTO:** 15 s, with no drive team control (§6.4).
- **Pause:** 3 s delay between AUTO and TELEOP "for scoring purposes" (§6.4).
- **TELEOP:** 2 min 15 s. The whole match is 2:30 (§6.1, §6.4).
- **Last 20 s:** the manual has no "endgame" period. At 0:20 there is a sound cue and the BARGE lights change (§5.4, §5.9). Park and cage scoring is **not** limited to those 20 s; it is judged at the end of the match (§6.5.2).
- **Scoring after 0:00:**
  - CORAL on the REEF and ALGAE in the PROCESSOR or NET keep being assessed for up to 3 s after the timer shows 0:00. This applies after AUTO and again after TELEOP (§6.5).
  - CAGE points are assessed 3 s after 0:00 in TELEOP, or when all robots come to rest, whichever is first (§6.5).

## 2. Point values (Table 6-2, §6.5.4)
| Element | AUTO | TELEOP |
|---|---|---|
| LEAVE (per robot) | 3 | – |
| CORAL L1 (trough) | 3 | 2 |
| CORAL L2 | 4 | 3 |
| CORAL L3 | 6 | 4 |
| CORAL L4 | 7 | 5 |
| ALGAE in PROCESSOR | 6 | 6 |
| ALGAE in NET | 4 | 4 |
| PARK in BARGE ZONE | – | 2 |
| Shallow CAGE (off the ground) | – | 6 |
| Deep CAGE (off the ground) | – | 12 |

- "BARGE points", which the BARGE RP counts, are only PARK and CAGE points (Table 6-2 BARGE group). NET points do not count.
- **Fouls (§6.6, Table 6-3):** a MINOR FOUL credits **2** points to the opponent and a MAJOR FOUL credits **6** points to the opponent.

## 3. Ranking points (§6.5.4 Table 6-2) and Coopertition (§6.5.3)
- **Win / tie / loss:** win = **3 RP**, tie = **1 RP**, loss = 0. These come from Table 6-2; the fetched text did not label the column clearly, but 3 and 1 were the 2025 values.
- **AUTO RP (1):** every non-BYPASSED robot LEAVEs **and** at least 1 CORAL is scored in AUTO.
  - TU02 changed "enabled" to "non-BYPASSED".
  - TU20 (Apr 1) clarified §6.5.1: an AUTO coral removed from a branch in TELEOP loses its AUTO points but **still counts toward the AUTO RP**. If a coral is re-scored in the same place, the AUTO points come back.
  - Trough coral is not tracked by position: the lowest-value coral (TELEOP) is removed first, and AUTO coral is re-added first.
- **CORAL RP (1):** at least N CORAL on **each of the 4 levels** (L1–L4). With Coopertition, at least N on **each of 3 levels**.
- **BARGE RP (1):** at least M BARGE points.
- **Thresholds, with the Team Updates that changed them:**
  - Regionals, district events and District Championships: **N = 5, M = 14**. TU18 (Mar 18) says the District Championship thresholds "will not increase".
  - **FIRST Championship only: N = 7, M = 16** (TU21, Apr 8: redline "5 → 7" and "14 → 16").
  - The current HTML manual shows 7 and 16 in the table, with the footnote "For District Championship and/or FIRST Championship events, the CORAL or BARGE RP requirement may increase". So the final manual reads as the Championship values.
  - **Recommendation:** use 5 and 14 as the default and 7 and 16 as a "Championship" option.
- **Coopertition bonus (§6.5.3):** in qualification matches only, if at least 2 ALGAE are scored in **each** alliance's PROCESSOR, all teams earn 1 Coopertition Point and the CORAL RP drops to 3 levels.
  - The Coopertition Point is ranking tiebreaker #2 (§10.5.3, Table 10-1). The order is: Ranking Score, average Coopertition points, average match points without fouls, average LEAVE + AUTO coral points, average BARGE points, then random.
- **Rule-based RP awards:**
  - G410: de-scoring an opponent's coral gives the opponent the CORAL RP.
  - G418 (contact with an opponent cage in TELEOP) and G428: the opponent gets the BARGE RP.
  - G419 (touching an ANCHOR): that robot gets no CAGE points.

## 4. What happens to processed algae (§5.5, §6.1, §6.8)
- After passing the sensor array, the ALGAE rolls out into the **opponent's PROCESSOR AREA**.
- That opponent HUMAN PLAYER may then score it in **their own** NET, which gives NET points to the **other** alliance (§6.1).
- Human players may hold at most 4 ALGAE: 3 in the holders and 1 at the end of the exit ramp (G435).
- ALGAE may only enter the field from a human player in the PROCESSOR AREA (G433(B)). ALGAE that leaves the PROCESSOR AREA may be returned to that area or to the field (§6.8).
- ALGAE leaving through the PROCESSOR is the one allowed way to eject a game piece from the field (G407).

## 5. Coral scoring definitions (§6.5.1, as amended by Team Updates)
- **L2–L4 branch:** the coral is scored if the **BRANCH is inside the volume of the CORAL**.
  - It must not touch a ROBOT **on that ALLIANCE** (TU03 narrowed this from "a ROBOT" in TU01) or an ALGAE.
  - **Only 1 CORAL per BRANCH.**
- **L1 trough:** the coral is scored if it is not touching a robot of that alliance, is not scored on any other level, and either:
  - (A) touches the trough, or
  - (B) is directly supported, fully or partly, by a coral that touches the trough (wording from TU10 and TU16).
  - There is no cap on trough coral.
- **REEF:** one hexagonal REEF per alliance with 12 branches per level on L2–L4 (§5.3). Heights:
  - L1: trough front edge at 1 ft 6 in.
  - L2: branches at 35°, top at 2 ft 7⅞ in.
  - L3: branches at 35°, top at 3 ft 11⅝ in.
  - L4: vertical, top at 6 ft.
- **Coral count:** 126 per match (§6.3.4.1):
  - 1 on each of 6 CORAL MARKs,
  - up to 1 preload per robot (fully supported by the robot),
  - the rest behind the coral stations, about 57–60 per alliance.

## 6. Algae on the reef (§6.3.4.2, TU03, G406, G411)
- **Count:** 18 ALGAE per match.
  - **12 on the reefs (6 per reef)**, set lightly on pairs of branches. TU03 says staged algae does not touch coral placed on L4. The low/high pattern is in Figure 6-3 **[unverified]**.
  - 6 sit on top of the coral on the CORAL MARKs.
- **Effect on coral:** a branch coral touching an ALGAE does **not** score (§6.5.1). Algae left on the reef therefore blocks scoring by rule as well as physically.
- **Related fouls:**
  - G406(E): using CORAL to knock ALGAE off the reef is a MAJOR FOUL.
  - G411: deliberately putting ALGAE on the **opponent's** reef is a MAJOR FOUL and a YELLOW CARD.

## 7. Coral station (§5.x CORAL STATION, G402, G409, G429, G431, G433)
- **Opening and chute:** each station has an opening 6 ft 4 in wide and 7 in tall, with its bottom 3 ft 1½ in above the carpet. A 55° sloped CHUTE leads to it.
- **How coral enters:** CORAL may enter the field **only** through a CORAL STATION, from a human player or driver (G433(A), MAJOR FOUL).
- **AUTO feeding:** the human player may feed coral during AUTO (G402 exception). ALGAE may **not** be entered in AUTO (G404, MINOR FOUL).
- **Contact:** brief accidental contact while taking coral from the station does not count as CONTROL (G409).
- **Drive team limits:** no reaching into the CHUTE (G431, MINOR FOUL). Human players stay in their own area (G429).
- **Feed rate:** the manual sets no rate limit **[unverified]**.

## 8. Robot start configuration and size (R102, R104, R105, G415)
- **Starting size (R104):** robot perimeter ≤ 120 in and **height ≤ 3 ft 6 in (about 106 cm)**. Nothing may stick out past the perimeter except bumpers and minor parts (R102).
- **Extension:** never more than **1 ft 6 in (about 457 mm)** beyond the perimeter (R105, G415). G415 is a MINOR FOUL, or a MAJOR FOUL if it gives a strategic benefit.
- **Height during the match:** no rule found in the fetched text. §7.4.3 mentions area-specific limits, but none was found **[unverified]**.
- **For setpoints:** the stowed pose must be ≤ 42 in tall, and arm or intake reach must stay ≤ 18 in past the bumper-less frame.

## 9. Fouls worth modelling (§7.4)
- **G409:** at most 1 CORAL and 1 ALGAE held at once. MINOR FOUL per extra piece.
- **G412:** launching CORAL is a MAJOR FOUL unless the robot's bumpers are partly in its own REEF ZONE.
- **G410:** de-scoring opponent coral is a MAJOR FOUL per coral, and the opponent gets the CORAL RP.
- **G420:** touching either NET, or algae in the opponent's NET, is a MAJOR FOUL, plus another MAJOR FOUL per algae de-scored.
- **G425:** pinning longer than 3 s (TU02 changed it from 5 s) is a MINOR FOUL, then a MAJOR FOUL every 3 s.
- **G427:** contacting an opponent inside its own BARGE ZONE or REEF ZONE is a MAJOR FOUL.
- **G428:** in the last 20 s, contacting an opponent that is touching its cage is a MAJOR FOUL, and the opponent gets the BARGE RP.
- **G405 / G418:**
  - G405: touching an opponent cage in AUTO is a MAJOR FOUL.
  - G418: touching an opponent cage in TELEOP is a MAJOR FOUL, and the opponent gets the BARGE RP.
- **G419:** touching an ANCHOR is a MAJOR FOUL, and that robot gets no CAGE points.
- **G421:** at most 1 defender on the opponent's side outside the BARGE ZONEs. MINOR FOUL, then a MAJOR FOUL every 3 s.
- **G407:** ejecting game pieces from the field (except algae through the processor) is a MINOR FOUL, or a MAJOR FOUL if repeated.

## 10. Differences from docs/REEFSCAPE_MOSIM_NOTES.md sections 1–2
1. **Leave** (lines 50, 68–70): MoSim *sets* LeavePoints = 3, so an alliance gets at most 3. The manual gives **3 per robot**.
   - MoSim also latches "moved more than 0.5 m away during auto". The manual checks the robot **at the end of AUTO**: its bumpers must no longer overlap the starting line.
2. **Branch coral (lines 52–54, 61–65):**
   - MoSim scores any overlap of the branch trigger. The manual requires the branch to be inside the coral's volume; MoSim has no orientation check.
   - MoSim excludes coral held by **any** robot. The manual excludes only coral touching a robot **on that alliance**.
   - MoSim has **no algae-contact check**. The manual says a coral touching algae does not score (§6.5.1).
3. **AUTO value persistence** (line 64 "auto value sticks only while continuously scored", lines 66–67):
   - The manual (TU20) restores the AUTO points if a coral is re-scored in the same branch.
   - For the trough, the manual removes TELEOP coral first and re-adds AUTO coral first.
   - Removed AUTO coral still counts toward the AUTO RP.
4. **Trough** (lines 51, 66): MoSim counts any coral touching a trough box. The manual also counts coral resting on a trough coral (§6.5.1 B) and requires that it is not scored on another level and not touching an alliance robot. A coral stacked on another without touching the box would be missed.
5. **Net** (lines 55, 75): MoSim counts algae in a box. The manual requires the algae to be above the net, inside its perimeter, touching the net (or touching algae that touches the net), and not touching an alliance robot.
6. **Processor flow** (lines 76–80):
   - In the real game, processed algae goes to the **opponent's** processor area. That opponent human player may score it in **their own** NET, so the NET points go to the other alliance.
   - The notes do not say whose net MoSim's "shot targets above the barge" belong to; check this. MoSim's automatic shot also replaces a human player's choice.
   - MoSim holds the shot until TELEOP during AUTO. In the real game, human players may not enter algae in AUTO (G404), which fits.
7. **Scoring after time** (lines 34, 72, 75): MoSim freezes everything at 0:00 (state End). The manual keeps assessing coral and algae for up to 3 s after 0:00, after both AUTO and TELEOP. Cages are assessed 3 s after 0:00 or when robots come to rest, whichever is first.
   - MoSim's 3 s pause at 135 (line 31) matches the 3 s transition.
   - MoSim does not keep scoring for 3 s after TELEOP ends.
8. **Park and climb only during "Endgame"** (lines 57–58, 71–72): MoSim evaluates these only when ≤ 20 s remain. The manual judges park and cage **at the end of the match**, so the result matches at 0:00. MoSim freezes at 0:00 rather than 3 s later.
9. **Climb test** (lines 58, 73): MoSim checks "trigger overlaps a Cage and no wheel touches ground". The manual also requires:
   - exactly **one** cage, and it must belong to the robot's **own alliance**,
   - **no ANCHOR contact** (G419 also removes the CAGE points),
   - "not contacting the carpet" for **any** part of the robot, not only the wheels.
   - Contact with game pieces, a partner robot that also qualifies, or an opponent robot is allowed.
10. **Shallow cage** (line 74): the manual awards 6 points. MoSim has none, and the owner has decided against shallow climbing. Note this in the UI and docs as a deliberate difference; it changes BARGE RP strategy (deep cage 12 + park 2 is short of 14).
11. **Penalties** (lines 81–84): MoSim scores none. The manual gives 2 points (MINOR) and 6 points (MAJOR) **to the opponent**.
    - MoSim's "G406 enforcer" (coral in the barge or processor, 10 s / 1.5 s / 5 s timers) does not match any 2025 rule I found. Real G406 is about using game pieces to ease field challenges, e.g. G406(E) coral knocking algae off the reef. Do not copy it without a source.
12. **Ranking points** (lines 85–87): MoSim has none. The manual has:
    - win 3 RP, tie 1 RP,
    - AUTO RP: all robots leave + ≥ 1 auto coral,
    - CORAL RP: 5 per level (Championship 7), or 3 levels with Coopertition,
    - BARGE RP: 14 points (Championship 16),
    - Coopertition: ≥ 2 algae in each alliance's processor gives 1 Coopertition Point,
    - RP awards from fouls (G410, G418, G428).
13. **Endgame start** (line 33, ≤ 20 s): matches the 0:20 cue. Note that it is only a cue, not a scoring window (see 8).
14. **Match end re-enable** (line 34, robots re-enabled 3 s after End): this is a MoSim convenience with no rule behind it. It is harmless, but scoring should be computed at 0:00 + 3 s, not at 0:00.
15. **Matching items:** the point values for L1–L4 in AUTO and TELEOP, processor 6/6, net 4/4, park 2 and deep cage 12 (lines 50–58) all match Table 6-2. Match length 150 s with a 15 s AUTO (lines 29–32) and the 153 s wall-clock length (line 35) are also consistent.

## Open items
- **Figure 6-3:** the exact low/high algae staging per reef was not confirmed.
- **Height limit:** no rule capping robot height during the match was found.
- **Win/tie RP:** the fetched table did not label the column clearly; 3 and 1 are the known 2025 values.

Sources: [2025 Game Manual (HTML)](https://firstfrc.blob.core.windows.net/frc2025/Manual/HTML/2025GameManual.htm), [Team Updates combined](https://firstfrc.blob.core.windows.net/frc2025/Manual/TeamUpdates/TeamUpdate-Combined.pdf), [Team Update 21](https://firstfrc.blob.core.windows.net/frc2025/Manual/TeamUpdates/TeamUpdate21.pdf), [Team Update 20](https://firstfrc.blob.core.windows.net/frc2025/Manual/TeamUpdates/TeamUpdate20.pdf), [FIRST blog: coral scoring adjustments](https://www.firstinspires.org/community-blog/coral-scoring-adjustments), [Section 6 PDF](https://firstfrc.blob.core.windows.net/frc2025/Manual/Sections/2025GameManual-06GameDetails.pdf).

The text-extraction helper is at C:\Users\flowo\AppData\Local\Temp\claude\9b02f7e408d9e063\77cbe798-6563-4a86-9668-41782dfefe4c\scratchpad\pdftxt.py (outside the repo). The extracted Team Update text is at C:\Users\flowo\.claude\projects\C--Users-flowo-Documents-ChatGPT-frc-sim\77cbe798-6563-4a86-9668-41782dfefe4c\tool-results\webfetch-1795577022618-70iqjl.pdf.txt.flat.