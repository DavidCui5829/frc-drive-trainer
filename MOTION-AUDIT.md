# UI motion audit

Reviewed against the twenty rules in [MOTION.md](MOTION.md) and the motion-craft skill. This covers menu, workspace and utility feedback. Robot movement, physics, match timing and the static field background are outside this motion layer.

The rules describe patterns to choose when relevant; they do not require twenty separate effects. Native selects, sliders and scrolling remain native. There is no new animation framework, background animation, polling loop or simulation query.

| # | Rule | Status and actual evidence |
| --- | --- | --- |
| 1 | Ease out for entrances | Existing: `navigationMotionTokens.enterEase` in `src/menu-ui.js`; used by `src/panel-motion.js`, connection-card navigation and utility reveals. |
| 2 | Dropdowns take 150–250ms | Not applicable to native `<select>` controls in Settings and room privacy. No custom dropdown was introduced. Utility dialogs use a separate 160ms reveal. |
| 3 | Stagger initial rows about 30ms | Existing: `animateHomeMenu` delays only the first three entering nonshared rows by 0/30/60ms. Reversals and peer changes have no stagger. Controls are not disabled while entering. |
| 4 | Press feedback may scale to 0.97 | Existing: scoped `:active` rules in `src/panel-motion.css` give immediate `.97` feedback. Colors, white marker and 6px control radii remain the home-menu pattern. |
| 5 | Moving knobs may stretch about 12% | Not applicable: Settings and Builder use native range inputs. No animated knob was added, and dragged values are not interpolated. |
| 6 | Let details settle in sequence | Existing: panel content overlaps the shape transition from offset `.35`; bounded initial-row stagger supplies orientation without a long wait. |
| 7 | Objects follow arcs | Not applicable: there is no moving decorative UI object. Home remains a static field image; robot and physics paths are untouched. |
| 8 | Pulse to confirm success | Implemented: `src/motion-controls.js` adds one 220ms, 2.5% pulse to actual nonwarning copied/goal-completed utility notices. Neutral loading text, warnings and gameplay notices outside utility UI do not pulse. Messages and original return values are unchanged. |
| 9 | Ease in/out for moves | Existing: `navigationMotionTokens.peerEase` and 240ms peer duration are shared by home, panel and connection-card transitions. |
| 10 | Popovers may start at 0.95 | Implemented: Help, driver-name and Builder utility dialogs reveal from `.95` only when an actual triggering button exists in the same event turn. Shortcut openings without a source use a plain fade. Training plan is not scaled. |
| 11 | Enter from the trigger | Existing: `captureNeutralPanelSurface` captures visible source geometry; `animateNeutralPanelSurfaces` and `animateMultiplayerCard` reuse it. New utility reveals capture the actual clicked button before it is hidden. |
| 12 | Exit toward the trigger | Existing: panel-to-card closing targets the currently visible card; home Back reverses category/row motion and restores category focus. |
| 13 | No bounce in everyday UI | Existing: navigation uses bounded cubic easing with stable endpoints. The single success acknowledgment is limited to confirmed feedback, not navigation or selection loops. |
| 14 | Do not tween while held | Existing: pressed controls explicitly use `transition:none`; native range editing and field placement remain direct. No new drag handler or value tween was added by the utility layer. |
| 15 | Exits are 20% shorter | Existing: shared navigation durations are 280ms entry and 224ms exit. Peer changes use 240ms. Utility dismissal retains the original immediate close behavior. |
| 16 | Overlap old and new states | Existing: the noninteractive, inert `#panelMorph` proxy crossfades with destination content, without duplicating live controls. |
| 17 | Masks reveal content/color | Existing: `src/panel-motion.js` uses an actual-source `clipPath` inset and surface-color interpolation. Utility dialogs do not stack another mask onto their short reveal. |
| 18 | Crossfade changing icons; blur only if useful | Not applicable to the reviewed controls: Refresh uses one stable SVG, and utility actions do not swap meaningful icons. No blur was added to labels or focused inputs. |
| 19 | Rubber-band beyond bounds only when appropriate | Not applicable: there is no custom overscroll gesture. Native internal scroll areas and keyboard navigation remain intact. |
| 20 | Reuse layout identity | Existing: `data-layout-id="navigation-surface"` identifies home/connection/panel transitions. The actual source/destination geometry supplies continuity without a new library. |

## Interruption and accessibility

Navigation animation owners cancel their previous transition before starting another. Utility animations have one record per element, cancel on close, resize, reduced-motion changes and hidden-document transitions, and restore their original transform origin. Temporary compositor hints disappear with the bounded effect. A same-event microtask expires trigger coordinates; later shortcuts cannot reuse a stale button anchor.

Reduced motion keeps real state changes immediate and skips utility movement. The original focus, close, native dialog and toast handlers remain responsible for interaction. Native selects do not receive a replacement menu. No permanent timer or frame callback is added.

## Verification

`node tests/motion-controls.mjs` passes the shipped utility module in a finite VM fixture: exact source anchoring, shortcut fallback, Builder dialog reveal, interruption/style cleanup, unchanged handler returns/messages, warning exclusion, no gameplay pulse, reduced motion and absence of added timers/RAF.

Navigation geometry and press/stagger behavior are covered separately by the panel/home motion checks owned by their modules. Final rendered browser results should be taken from the current build's UI review suite; the VM fixture is not a claim of physical-device animation smoothness.

The built-app `tests/menu-polish.mjs` run also passed actual card/panel expansion, reverse, interrupted navigation and reduced motion, alongside code editing, exact main-menu highlight and loader alignment. Final room and Multiplayer regressions passed after the pagination spacing correction. Screenshots are under `dist/ui-review/polish-*`; physical-device frame smoothness remains outside these checks.
