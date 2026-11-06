# Connection cards and panel transitions — 2026-11-05

Starting point: clean `codex/ui-redesign` at pushed commit `1711763`. This follow-up stays local; that push authorization is fulfilled.

Acceptance:

- Use 8px spacing increments (including 48 and 64px); allow 4px only in compact layouts. Spacing applies to gaps, padding, margins and layout insets, not typography, strokes or corner radii.
- Online/LAN use the actual main-menu Poppins typography and single-owner highlight: gray rounded fill, white text and slim left bar; no extra underlines or focus borders in the normal palette.
- Driver identity and room information precede code entry. Four visible code slots retain the existing four-letter protocol, original IDs, keyboard/controller focus and Join handlers. Paste, correction, selection and programmatic prefill work without auto-joining or clipboard permission.
- Code entry is above the bottom host/action cluster. Online refresh is an accessible icon button with the existing fetch/loading behavior. Both full room rows, pagination and connection actions fit desktop, short laptop and phone views.
- Leaderboard, Replays and Settings expand from the main card and reverse on return. Rapid navigation cancels old transitions; reduced motion is immediate. Actual destination controls remain usable and focus returns correctly.
- Neutral panels/Settings use contrasting surface shades instead of outline borders, including focus and selection. Forced-colors accessibility remains explicit.
- Loader contains AwtyBots FRC 5829 and ITKAN FRC 9128 credits with the same positions and typography as the home footer at desktop/mobile widths; loading progress remains real.
- Build and relevant input/layout/motion checks pass; original simulation, robot/editor and room admission behavior remain unchanged. Capture and inspect the final results. Physical controllers and remote peers require separate evidence.

Delegation: Online layout/refresh; LAN layout then loader credits; shared connection inputs/highlights; panel morph and neutral surfaces in a later bounded wave. Parent integrates and verifies sequential browser runs.

## Verified result

All acceptance items are complete in normal static build `dfbdae400a33`. Native connection-control fixture, panel-motion VM and utility-motion VM checks passed. Built-app menu-polish passed six connection layouts, three captured initialized-loader layout fixtures, input correction/paste/prefill, exact main highlight, Enter dispatch, shade-based Settings and real forward/reverse/interrupted/reduced-motion animations. Navigation averaged 6.43ms CPU in that run, not an FPS measurement.

Final room and Multiplayer regressions passed after correcting paginated directory spacing: complete Public/Private rows and actions at desktop, laptop and phone sizes; actual approval and delayed-model/session guards; keyboard/controller routing, Back and original setup/Join paths. Final credential scan: 445 text files / 32 generated, zero heuristic candidates. Protected simulation/editor sources remain unchanged.

The quota tool confirmed 12% remaining, triggering the owner's standing checkpoint authorization. Checkpoint `519395e` is on `codex/ui-redesign`; its final layout/verification follow-up is authorized by that same checkpoint. No deployment. Physical controllers, live remote peers and cross-PC network reachability remain unverified.
