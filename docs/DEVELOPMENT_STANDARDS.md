# FRC Simulation Development Standards

These guidelines apply to every development task, feature, bug fix, refactor, and UI/UX improvement in this project.
Follow them throughout the project's lifetime.

## 1. Core Principles

- Preserve existing functionality unless a change is explicitly requested or necessary to fix a confirmed issue.
- Prioritize correctness, stability, realistic FRC gameplay, and maintainability over quick workarounds.
- Understand the existing implementation before modifying it.
- Fix root causes rather than masking symptoms.
- Prefer small, targeted, verifiable changes over unnecessary rewrites.
- Keep the simulation coherent as a complete product. Every new feature should integrate naturally with existing systems.
- Never claim a feature works unless it has been tested to a reasonable extent.
- Do not silently ignore requirements or replace requested functionality with a simplified alternative.

## 2. Before Every Update

Before writing code:

1. Read the relevant project documentation and existing implementation.
2. Identify the components, systems, dependencies, and files affected by the request.
3. Understand how the proposed change interacts with robot controls, physics, scoring, match timing, audio, UI, and other
   relevant systems.
4. Identify potential regressions and edge cases.
5. Establish how the change will be tested.
6. If requirements conflict, important information is missing, or an implementation decision could substantially change
   existing behavior, clarify the ambiguity before proceeding.

Do not assume that a feature is missing simply because it is not immediately visible. Investigate the existing code first.

## 3. Code Quality and Architecture

- Follow the existing architecture and established coding conventions unless there is a concrete reason to improve them.
- Keep components and modules focused on clearly defined responsibilities.
- Avoid duplicated logic, unnecessary global state, magic numbers, and tightly coupled systems.
- Use shared utilities and reusable components when they improve consistency.
- Keep robot control logic, physics, game rules, scoring, input handling, and presentation appropriately separated.
- Use descriptive names and straightforward implementations.
- Remove obsolete code and dependencies only when their removal is safe.
- Do not introduce unnecessary frameworks, packages, abstractions, or complexity.
- Avoid leaving temporary debugging code, dead code, or unfinished implementations in the final result.

In this repository specifically:

- A new game (any FRC season other than 2026 REBUILT) is a game mode: one file in `src/games/`, registered with
  `registerGame()`, with its own test. The core reaches it only through its hooks. See `docs/GAME_MODES.md`;
  `tests/gamemodes.test.mjs` enforces it.
- A comment on the same line as code is a block comment (`/* ... */`). `//` comments go on lines of their own: a
  trailing `//` comment silently swallows any code later added after it on that line, which happened four times.
- Each module or game keeps one name prefix (`cu*`, `CU_*`) and exposes a single `window.<NAME>` object for tests.
- Constants taken from a game manual, a datasheet or the team's robot code say where they come from.

Do not refactor unrelated systems just because they could be rewritten differently.

## 4. Physics and FRC Game Accuracy

- Treat realistic and internally consistent physics as a core requirement.
- Preserve valid collision geometry, robot dimensions, projectile trajectories, gravity, friction, and mechanical
  constraints.
- Use the applicable FRC game rules and official field specifications when accuracy depends on them.
- Keep units and coordinate systems consistent.
- Avoid teleportation, arbitrary forces, fake scoring, or collision bypasses as substitutes for proper physics.
- Separate visual effects from actual simulation state.
- Ensure scoring events are based on valid game conditions.
- When physical behavior is uncertain, investigate the implementation and validate against available references rather
  than guessing.
- Do not change established game rules or physics parameters without understanding the consequences.

Every physics change must be evaluated for its effect on existing robot movement, shooting, collisions, and scoring.

## 5. Robot Controls and Input Handling

- Keep keyboard and controller mappings explicit and consistent.
- Ensure each player controls only their assigned robot and intended mechanisms.
- Prevent unrelated controls from activating drivetrain or mechanism commands.
- Handle input release, command interruption, resets, and controller disconnection appropriately where supported.
- Avoid conflicting commands from multiple control systems.
- Preserve valid simultaneous actions, such as moving while shooting, when the robot's controls and mechanisms permit them.
- Test changes using the relevant keyboard and controller configurations.

Never fix an input bug by disabling an otherwise valid robot function.

## 6. UI/UX and Visual Consistency

- Maintain one coherent design system throughout the application.
- Reuse established typography, colors, spacing, component styles, and interaction patterns.
- Prioritize readability, clear visual hierarchy, and intuitive interactions.
- Keep gameplay information visible without obstructing the field.
- Ensure menus, setup screens, split-screen views, HUDs, and results screens feel like parts of the same product.
- Avoid unnecessary visual clutter, inconsistent styling, and excessive animations.
- Ensure interactive elements provide appropriate feedback.
- Test supported resolutions and layouts.
- Preserve accessibility and input usability wherever supported.

Before creating a new UI component, check whether an existing component can be reused or extended.

## 7. Performance and Stability

- Avoid unnecessary work on every frame, especially in physics updates, rendering, input processing, and game-state
  calculations.
- Avoid avoidable memory allocations, repeated expensive calculations, excessive logging, and unnecessary rerenders in
  performance-sensitive code.
- Keep frame timing stable and simulation behavior deterministic where practical.
- Prevent memory leaks, duplicate event listeners, stale references, and unbounded accumulation of game objects.
- Clean up timers, audio playback, subscriptions, and other resources when appropriate.
- Handle invalid states and unexpected inputs safely.
- Profile actual bottlenecks before making major performance optimizations.
- Do not sacrifice simulation accuracy for performance without measuring the trade-off.

## 8. State Management and Match Lifecycle

Maintain a clear distinction between setup, autonomous, teleoperated, endgame, match completion, and reset states.

- Ensure state transitions happen correctly and only when intended.
- Prevent events from firing repeatedly due to per-frame updates.
- Ensure scoring, audio, and match timers remain synchronized.
- Reset all relevant state when a new match begins.
- Avoid stale data, lingering commands, leftover game pieces, and previous-match UI information.
- Ensure post-match results reflect the finalized match state.
- Test restarting the match and immediately playing another one.

## 9. Testing and Regression Prevention

After every meaningful change:

1. Run relevant automated tests.
2. Run the available build, type-checking, and linting commands.
3. Test the affected feature in the actual application whenever possible.
4. Test important interactions with existing systems.
5. Check for regressions in previously working functionality.
6. Review logs and error output for new problems.

For high-impact changes, test both normal operation and edge cases.

If a test cannot be run because of missing tools, unavailable hardware, or environment limitations, state that
explicitly. Do not fabricate test results.

Do not weaken or delete existing tests merely to make a change pass. Update tests only when the intended behavior has
legitimately changed.

## 10. Dependencies, Assets, and External References

- Inspect existing dependencies and assets before introducing replacements.
- Avoid unnecessary package installations and dependency upgrades.
- Use authentic audio, graphics, field specifications, and game rules when available and appropriate.
- Do not fabricate assets, data, URLs, or external references.
- Verify that required assets exist and load correctly.
- Handle missing or failed asset loading gracefully.
- Keep licensing and attribution requirements in mind when adding external assets.

## 11. Change Management

- Keep changes focused on the requested task.
- Preserve unrelated user changes and existing work.
- Do not overwrite, reset, or discard user modifications without authorization.
- Review the final diff before finishing.
- Remove accidental changes and unrelated formatting churn.
- Maintain backward compatibility where practical.
- Use the existing version-control workflow and avoid destructive Git operations unless explicitly authorized.

When a request involves multiple independent changes, implement them in a logical order and verify each stage before
proceeding.

## 12. Completion Criteria

A task is not complete merely because code has been written. Before declaring completion, verify that:

- The requested behavior is implemented.
- Relevant tests and build checks pass, or limitations are documented.
- Existing functionality remains intact to the extent tested.
- No obvious regressions or unintended side effects remain.
- The implementation is consistent with the project's architecture and design system.
- The code and UI are reasonably clean and maintainable.
- Documentation is updated where necessary.

At the end of every task, provide a concise report containing:

1. What changed.
2. Why the change was necessary and the root cause, if fixing a bug.
3. Which files and systems were modified.
4. What tests were performed and their actual results.
5. Any known limitations, unverified behavior, or remaining issues.

**Final rule:** Optimize for a reliable, accurate, maintainable, and polished simulation over simply completing the
requested code as quickly as possible.
