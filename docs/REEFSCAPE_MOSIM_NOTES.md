# REEFSCAPE: values taken from MoSimulator

The REEFSCAPE mode is our own code. Where the 2025 game manual gives no number, a few tuning values come from
MoSimulator V25.3.1, studied with its developers' permission (stated by luq, 2026-11-23). The full study notes stay
private (outside git) until that permission is confirmed in writing for publication.

Values the shipped code uses (`src/games/reefscape/pieces.js`):

| Value | Used for |
|---|---|
| CORAL 1.5 kg, bounce 0.2, linear drag 1.25 /s | coral physics |
| ALGAE 1.5 kg, radius 0.203 m, bounce 0.8, linear drag 0.5 /s | algae physics |
| a CORAL every 3 s while fewer than 3 wait; trigger 2.03 × 1.60 m | coral stations |

Match timing and points follow the official 2025 game manual (`docs/REEFSCAPE_RULES_2025.md`).
