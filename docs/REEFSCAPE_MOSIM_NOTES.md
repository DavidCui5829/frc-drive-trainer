# REEFSCAPE: values taken from MoSimulator

The REEFSCAPE mode is our own code. Where the 2025 game manual gives no number, a few tuning values come from
MoSimulator V25.3.1, studied with its developers' permission (stated by luq, 2026-11-23). The full study notes stay
private (outside git) until that permission is confirmed in writing for publication.

Values the shipped code uses (`src/games/reefscape/`):

| Value | Used for |
|---|---|
| CORAL bounce 0.2, linear drag 1.25 /s (mass 0.65 kg from luq, not MoSim) | coral physics |
| ALGAE radius 0.203 m, bounce 0.8, linear drag 0.5 /s (mass 1.09 kg from luq, not MoSim) | algae physics |
| a CORAL every 3 s while fewer than 3 wait; trigger 2.03 × 1.60 m | coral stations |
| 2910 wrist never crosses −30° (no-wrap turn) | 2910 wrist |
| coral intake 84.6 in/s, captured within 0.53 in, lost beyond 2.76 in; aligns at up to 32 rad/s | 2910 coral pickup |
| algae intake 39.4 in/s, capture box 5 × 3 × 3 in, lost beyond 3 × the box | 2910 algae pickup |
| coral moves inside the effector at 25 in/s (10 in/s to the L1 state) and is released only once it gets there | release timing |
| release impulses 5 N·s at L2 to L4, 2 N·s at L1, 1 N·s in trough mode, 4 N·s for algae (on MoSim's 1.5 kg pieces), shipped as the exit speeds they give: 3.33 / 1.33 / 0.67 / 2.67 m/s | placing |
| rollers stop 0.5 s after a place | placing |
| station mode: within 1.35 m, a coral every 2 s, 5 ± 1 N·s, chute exit slides up to 0.8 m toward the robot, coral upright | coral station feed |
| climb: the hook on a cage for 0.1 s latches | deep climb |
| branch trigger lengths 0.194 m (L4) and 0.277 m (L2, L3); BARGE ZONE 1.17 × 3.72 m | scoring volumes |
| the setpoint state machine and the default keys (U I O P levels, K place, Z stow, C climb, ; ' V modes) | REEFSCAPE controls |
| 9128 (4414 V2): arm kP 0.2, top speed 5.25 rad/s; elevator 2.85 m/s a stage | 9128 joints |
| 9128 (4414 V2): algae stow arm 180° / 1.6 in, algae on a mark 75° / 7 in, processor 75° / 2 in (block-CAD angles) | 9128 poses the CAD lacks |
| 9128 (4414 V2): coral intake 80 in/s, algae intake 40 in/s, × 0.6 drive at the net, release only at the place pose | 9128 pickup, driving, placing |

Replaced on 2026-11-26 by Team 2910's own robot code (MIT, numbers only; `docs/REEFSCAPE_DECISIONS.md` "Robot accuracy"):
2910's setpoints (where they agree with the CAD kinematics), its joint tuning (now the code's Motion Magic profiles,
motor-limited), the net wait (0 s: the code releases at the setpoint), the L4-back place pose (none in the code), the
drive multipliers (net × 0.4, none while climbing, 0 once climbed) and the climb extension timing (the code waits for the
shoulder to pass 0°). 2910's reef scoring and reef algae setpoints are solved through its CAD kinematics.

Match timing and points follow the official 2025 game manual (`docs/REEFSCAPE_RULES_2025.md`).
