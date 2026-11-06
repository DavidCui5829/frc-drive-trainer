# UI motion rules

Use motion to explain navigation and state changes, following the owner's supplied 20-rule reference and the motion-craft skill. These rules apply to interface motion, not robot physics, simulation timing or the static field background. Choose the matching pattern rather than adding decorative effects to every control.

| Rule | Application |
| --- | --- |
| Ease out for entrances | Arrivals respond promptly and settle without overshoot. |
| Dropdowns take 150–250ms | Use a short reveal when a dropdown actually needs custom motion; preserve native select behavior. |
| Stagger initial rows by about 30ms | Sequence related rows only when this improves orientation; keep every action usable immediately. |
| Press feedback may scale to 0.97 | Keep feedback subtle and the hit area stable. |
| Moving knobs may stretch about 12% | Optional only for suitable animated knobs, never for a held or actively dragged value. |
| Let details settle in sequence | Present the main surface first; avoid delaying essential text or controls. |
| Objects follow arcs | Use natural paths for suitable UI objects; do not invent a robot showcase or alter simulation movement. |
| Pulse to confirm success | A brief one-shot acknowledgment can confirm an action; selection remains clear afterward. |
| Ease in and out for moves | Related peer surfaces move smoothly between stable endpoints. |
| Popovers may start at 0.95 scale | Anchor the reveal to its actual trigger; preserve legibility. |
| Enter from the trigger | Expand menus and panels from the actual visible source card. |
| Exit toward the trigger | Reverse the spatial relationship when returning. |
| No bounce in everyday UI | Navigation and routine controls stay calm. |
| Do not tween while held | Dragged, pressed and continuously edited controls follow input directly. |
| Exits are 20% shorter | Pair a 280ms entry with a 224ms exit, or a 240ms entry with a 192ms exit. |
| Overlap old and new states | Crossfade related surfaces without a blank flash or duplicate interactive controls. |
| Masks reveal content and color | Use clipping where it explains a reveal, without layering unnecessary effects. |
| Crossfade changing icons; blur only when useful | Keep labels and focus sharp; honor reduced motion. |
| Rubber-band beyond bounds only where appropriate | Optional for a suitable gesture surface; never interfere with native scrolling or keyboard navigation. |
| Reuse the same layout identity | Treat the source card and destination panel as one navigation surface; no new framework is required. |

Implementation requirements: cancel interrupted/reversed transitions safely; animate only the changed detail; avoid per-frame JavaScript, background loops and physics queries; preserve real focus and hit targets. Reduced motion makes nonessential navigation movement immediate. Forced-colors focus remains explicit. UI spacing uses the 8px scale, with 4px reserved for compact areas.
