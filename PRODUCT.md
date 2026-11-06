# FRC Drive Trainer

<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
FRC drivers practicing robot operation in a browser, alone or with other drivers.

## Latest home priorities and field visibility — November6

Singleplayer, Multiplayer and Robots are the three dominant home categories. Desktop art pairs5829 left with authentic
9128 right. The HUD uses a compact1000×80px strip to leave more field visible; arena display/data remain unchanged.
All original modes and secondary routes remain. See HOME-THREE-ACTIONS-REVIEW.md for source, tests and preview receipt.

## Latest requested UI follow-up — November 6

Original static robot artwork now adds character around the simple home launcher. The owner also requested the
supplied red-left/white-clock/blue-right competition design on both HUD and arena scoreboards. Use actual match data
and expose scoring/final/free-drive distinctions. Keep gameplay rules/physics and all existing modes unchanged.
Independent review using published Impeccable guidance is in IMPECCABLE-DESIGN-REVIEW.md. Delivery is UI branch and
Vercel preview only; this supersedes historical no-push/no-preview or preserve-HUD wording below for this task.

## Product Purpose

Current main-menu loop: pick a robot → practise/play → see results → improve. The owner rejected the cinematic home
as too similar to another game and too information-heavy. Home is now a quiet centered launcher with two play actions,
four tools and conditional Resume. Setup details are disclosed in Robot, setup and Settings. Keep all modes and the
supplied team palette. What's new credits both AwtyBots and ITKAN at bottom right. See QUIET-HOME-REVIEW.md.

Practice on the 2026 REBUILT field using existing robot profiles, training tools, and multiplayer modes.

## Capabilities and Constraints
Existing vanilla HTML/JavaScript simulator, assembled by build.py. Preserve simulation physics, robot behavior, input mappings, match timing, scoring, graphics options, and the in-match HUD. This task changes UI only and remains local; no push or deployment.

## Brand Commitments

Current owner color direction (November5): Awty green/gold, supporting ITKAN navy/blue, authentic colored logos and
clear leaderboard medals. Names/team numbers only; no role labels. This supersedes older neutral-only color guidance.
Update the UI branch and publish a preview only; no main/production merge.

AwtyBots FRC 5829, authentic logo. Current user direction replaces the earlier Monopo design with a MoSim-style home: white vertical menu over a full-screen 3D arena/robot showcase. Use neutral charcoal and white throughout utility pages and loading; Elastic pre-match screens retain functional blue widget headers. No navy/gold theme. Each showcase robot sits in an isometric view for eight seconds, then drives off and the next drives in. No manual carousel controls and no input hints on home. This presentation does not change the selected gameplay robot.

## Workflows
Singleplayer contains practice setup, drills, and training plan. Multiplayer contains splitscreen and online. Robot contains import robot and autos. Controls belongs inside Settings. User confirmed Elastic styling applies to pre-match setup only.

## Evidence on Hand
Repository source, CLAUDE.md and docs/DEVELOPMENT_STANDARDS.md; supplied Monopo DESIGN.md; supplied AwtyBots logo and menu/setup/Elastic screenshots. No AGENTS.md found in repository or parent project directories.

Menu sections share the same scene: Singleplayer opens Practice / Drills / Training plan; Multiplayer opens Splitscreen / Online; Robot opens Import robot / Autos. Leaderboard, Replays and Settings use readable foreground panels with the arena still visible around them. Elastic remains the detailed pre-match workspace.

Latest interaction: Singleplayer / Multiplayer / Robot transform the existing bottom-left home list in place. The selected category moves to the first row, its options follow, and Back restores the primary list. Header, field and robot remain visible. Reduced motion skips the short menu transitions.

## Current final direction (supersedes earlier motion/style notes)

Opaque narrow home card:260–304px,14px outer radius,8px inset,6px highlights. Real3D alliance-zone closeup; incoming robot from upper right,12-second turn, outgoing lower right. No2Drobot sprite. Settings-family opaque tilted panels across Replays, Leaderboard, Autos, Import and update dialog; compact/reduced-motion panels flatten. Pre-match layouts use sections at smaller sizes and room pagination to avoid page scrolling. Field cleanup/carpet is isolated from gameplay assets. See DESIGN.md for authoritative current tokens and behavior.
