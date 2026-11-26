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
| 2910 setpoints (arm°, wrist°, extension in) except stow, L4 front and climbed (those three are measured from the team's CAD) | superstructure poses (`robots.js`) |
| arm PID kP 0.5, kD 1e-5, top speed 3.9 rad/s, 3.1 rad/s within 15° | 2910 arm |
| wrist PID kP 1.5, kI 1e-5, kD 0.002, top speed 12 rad/s, never crosses −30° | 2910 wrist |
| 2-stage cascade elevator, kP 10, kD 0.1, 1.98 m/s per stage | 2910 elevator |
| coral intake 84.6 in/s, captured within 0.53 in, lost beyond 2.76 in; aligns at up to 32 rad/s | 2910 coral pickup |
| algae intake 39.4 in/s, capture box 5 × 3 × 3 in, lost beyond 3 × the box | 2910 algae pickup |
| coral moves inside the effector at 25 in/s (10 in/s to the L1 state) and is released only once it gets there | release timing |
| release impulses 5 N·s at L2 to L4, 2 N·s at L1, 1 N·s in trough mode, 4 N·s for algae (on MoSim's 1.5 kg pieces), shipped as the exit speeds they give: 3.33 / 1.33 / 0.67 / 2.67 m/s | placing |
| net place waits 0.075 s; L4-back place pose 0.05 s after release; rollers stop after 0.5 s | placing |
| drive speed × 0.5 while climbing, × 0.8 at the net pose | 2910 driving |
| station mode: within 1.35 m, a coral every 2 s, 5 ± 1 N·s, chute exit slides up to 0.8 m toward the robot, coral upright | coral station feed |
| climb: the hook on a cage for 0.1 s latches; the extension follows the arm 0.65 s later | deep climb |
| branch trigger lengths 0.194 m (L4) and 0.277 m (L2, L3); BARGE ZONE 1.17 × 3.72 m | scoring volumes |
| the setpoint state machine and the default keys (U I O P levels, K place, Z stow, C climb, ; ' V modes) | REEFSCAPE controls |
| 9128 (4414 V2): arm kP 0.2, top speed 5.25 rad/s; elevator 2.85 m/s a stage | 9128 joints |
| 9128 (4414 V2): algae stow arm 180° / 1.6 in, algae on a mark 75° / 7 in, processor 75° / 2 in (block-CAD angles) | 9128 poses the CAD lacks |
| 9128 (4414 V2): coral intake 80 in/s, algae intake 40 in/s, × 0.6 drive at the net, release only at the place pose | 9128 pickup, driving, placing |

Match timing and points follow the official 2025 game manual (`docs/REEFSCAPE_RULES_2025.md`).
