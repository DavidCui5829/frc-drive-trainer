---
name: FRC Drive Trainer
description: Quiet centered home launcher, team-colored controls, Elastic setup and a data-preserving broadcast HUD.
colors:
  menu-canvas: "#111917"
  home-canvas: "#111917"
  surface: "#1b2522"
  control: "#25332d"
  hover: "#30473b"
  stroke: "#43564c"
  stroke-strong: "#878a92"
  text: "#f5f5f2"
  secondary: "#bdc7d6"
  accent: "#c6a648"
  elastic-header: "#075f31"
typography:
  display:
    fontFamily: Poppins
    fontWeight: 700
    fontSize: clamp(44px,5.2vw,78px)
    lineHeight: 1.05
    letterSpacing: -.04em
  menu:
    fontFamily: Poppins
    fontWeight: 600
    fontSize: clamp(24px,2vw,29px)
  body:
    fontFamily: Poppins
    fontWeight: 400
    fontSize: 13px
    lineHeight: 1.5
  caption:
    fontFamily: Poppins
    fontWeight: 400
    fontSize: 12px
    lineHeight: 1.5
  setup:
    fontFamily: Inter
    fontWeight: 500
    fontSize: 13px
---

# Design system

## Latest three-action home and HUD sizing

Singleplayer, Multiplayer and Robots are the three equal primary choices. Keep the original640px launcher with20px
labels/16px card padding, then three quieter utilities. Portrait stacks the primary choices; keyboard/D-pad follows
the same geometry. Desktop art:5829 left, authentic9128 right; phone retains one compact5829 image. Robots uses muted
gold beside green and navy. HUD cap1000×80CSSpx; container-relative typography, actual size rather than transform scale.
Keep hanging arena composition and live-data ownership. See HOME-THREE-ACTIONS-REVIEW.md and SCOREBOARD-SIZE-REVIEW.md.
This supersedes older two-main-actions/9995-artwork or1500px HUD sizing descriptions below.

## Latest match scoreboard reference

Owner confirmed both HUD and arena should use a single red-left / white central clock / blue-right strip. Real alliance
teams and fuel occupy dark side panels, scores use bright alliance blocks, active-hub arrows are yellow, phase icon and
clock sit on white. Preserve original values and show explicit scoring/final/free-drive states. Narrow team rows stack
at12px instead of shrinking to unreadable type; red #e51623 retains4.697:1 white-text contrast. No fictional240 target.
Review evidence and refinements are in IMPECCABLE-DESIGN-REVIEW.md. Original simulator ownership is untouched.

## Latest graphics follow-up

The owner wants more life on the simple home. Add static renders of the original stock robot assemblies flanking the
wide-screen launcher, with one compact render above the title on narrower screens. Restrained green/gold/blue linework
and light pools tie artwork to the supplied palette. Preserve the text hierarchy, original modes and input behavior.
No stats, scene labels, live WebGL, extra animation or arena background. See HOME-GRAPHICS-REVIEW.md.

## Latest correction — centered launcher

Owner feedback rejects the cinematic home and its resemblance to another game. Home now uses an opaque forest-charcoal
canvas, centered identity/title, two equal play tiles and one secondary tools row. No arena backdrop, left rail, slogan,
robot stats/card, driver-name chip, field measurements or ranking instructions on home. Keep the six real actions plus
conditional Resume. Robot selection is inside Robot; name editing stays in Settings; ranked rules remain at setup/results.
Green and navy identify the two play choices, gold anchors focus/identity. What's new bottom right: AwtyBots · ITKAN.
This section supersedes the earlier cinematic home direction below. See QUIET-HOME-REVIEW.md for checks and limits.

## Latest home direction — cinematic broadcast

The owner now requests a cinematic competition-broadcast main menu, primarily for laptops. Keep the authentic team
palette and a still of the real field. Large REBUILT identity, a framed field stage, two emphasized play actions and
smaller preparation/review actions replace the earlier uniform narrow home list. Keep original navigation nodes and
Resume. Show the actual selected robot and editable name, with contextual chooser return and first-visit welcome after
loading. A restrained static readability gradient is now authorized; no new background renderer or perpetual animation.
Use the full process/role/rule/error review in UX-FLOW-REVIEW.md. Private rooms are unlisted, DS-only ranking remains,
and no availability/success state may be invented. Older home-card/no-scrim directions below are historical.

## Latest palette direction — 2026-11-05

The owner supersedes neutral-only styling with authentic AwtyBots green `#075F31` and gold `#C6A648`, supported by
ITKAN navy `#023375` and blue `#1AA7F7`. Keep dark charcoal/forest surfaces. Green marks primary selection, gold marks
launch/progress/category emphasis, and navy/blue identify connection cards and focus. Keep official alliance, referee
and match-state colors intact. Leaderboard medals remain distinct gold/silver/bronze with readable dark fills. Restore
the authentic colored AwtyBots logo and color ITKAN's existing mark blue. Team credits show names/numbers only, with no
developer/partner role labels. No new background animation or gameplay rendering changes. Layout and motion guidance
below remain; older neutral-only color values are superseded by src/team-theme.css. Preview/UI branch only.

## Current authority — 2026-11-05

UI spacing follows an 8px grid: 8, 16, 24, 32, 40, 48, 56, 64px and higher multiples. Reserve 4px for compact layouts. Apply this to padding, margins, gaps and layout insets; type sizes, icon strokes and concentric corner radii are separate visual metrics.

UI motion follows [MOTION.md](MOTION.md): calm trigger-based entrances and returns, exits 20% shorter, overlapping state changes, immediate input feedback and instant reduced-motion navigation. The static field remains still.

The MoSim reference supplies the field/menu arrangement. Use the existing neutral Poppins/Inter system; do not copy
FRS fonts, colors or seasonal artwork. Earlier robot-carousels, transparent navigation, left-side scrims and tilted
workspaces are historical directions, not current requirements.

## Static home field

Production displays one 1920×1080 still of the actual simulator field, carpet and both lit alliance hubs. No robots,
robot captions, spectators, officials, stands, curtains or venue rigging. It creates no menu WebGL renderer or animation.
The authoring scene remains available to regenerate the image from original metre-scale assets.

Cleanup is isolated to the presentation clone. Remove black net cloth; retain the original metal net frames and
mounting brackets. Keep repaired trench sideplates and blank closed tag-holder infills. Do not change gameplay CAD,
collision maps or physics. The latest structural-frame capture and geometry checks passed: 1,720 metal triangles retained,
247 black net triangles removed, 0 holder removals and unchanged source-geometry hash. The normal static build was restored.

## Home navigation and connection cards

Anchor at bottom left, 40px desktop / 20px compact gutters. The primary home card remains 260–304px wide. Opaque
#242528,8px inset,14px outer radius and6px highlights are concentric. Unselected text is#bfc2c8; the active row is
white on#393b3f with one white marker. Poppins 24–29px carries navigation. No scene-covering scrim or home control hints.

Singleplayer/Multiplayer/Robot replace the same list in place, sizing to their contents. Back reverses the transition
and restores the category. Pointer, keyboard and controller own one highlight at a time. H/Y and empty-focus Enter
must not open a gameplay/controls overlay from home; explicit Settings Controls remains available.

Multiplayer includes Splitscreen, Online and LAN. Online and LAN continue the same opaque home-menu treatment:
muted parent title, generous action rows, no panel-style header/footer borders, maximum440px width and natural height
bounded by min(70dvh, 640px) and at least16px clearance below the home header. Expand/shrink transitions are short,
interruptible and reversible, including asynchronous directory changes. Reduced motion changes the layout immediately.

Both connection cards have an inline 20-character driver-name textbox using the existing sanitizer and persistence.
Online shows the real public/private directory above connection options in that same card. Show one room from each
group per page, with pagination only when needed. Bound the list around 220px while keeping name, host, code and Back
controls visible. Loading, empty and unavailable states are compact; never invent available rooms. Private rows say
host approval is required and do not display room codes. The compatibility Rooms route opens this Online card.

Private-room requests require actual host approval before seats, snapshots or robot transfers. Review requests in a
matching compact card; preserve focus across roster/queue updates. Deny, expiry, disconnect, full-room and active-match
states must be explicit. LAN keeps its real WebRTC/signaling behavior and explains microphone permission before asking;
no permission is requested merely by opening the card.

## Setup and utility workspaces

Elastic setup uses Inter, functional blue #1c4b8f widget headers, charcoal content and white selected controls.
Singleplayer's training family retains its sibling navigation. Multiplayer setup has no sibling/section tab strips:
robot, alliance, station, input assignment, field, lobby and launch controls stay available with bounded internal
scrolling where needed. Do not hide functionality merely to avoid scrolling.

Drills groups Precision & control and Match skills; Training plan shows one of five levels with original goals and
completion marks. Its Session guide is an accessible disclosure. Keep real launch settings and scoring unchanged.
The field supports direct dragging and a small J/L turn hint; keyboard/controller placement remains reachable.
Original starting-line rules remain. No autonomous fuel-feeding behavior is added by a placement preset.

Settings remains canonical for flat utility windows: opaque #191a1d shell,#24262a grouped surfaces,#4d5056 borders,
left-aligned Poppins headings and neutral6px actions. Replays, Leaderboard, Autos, Robot Builder, What's new and update
notices share the vocabulary. Reading/forms scroll internally while their header/footer remain available.

Robot Builder requires team number, robot name, stowed GLB and a successfully parsed/compared fully extended GLB before
Next or later editing. Keep the stowed source. Comparison detects movement, not physical extension limits. Detailed
export guidance and drafts use their existing accessible dialogs; later editing retains every original field.

## Broadcast and terminology

Restyle existing broadcast nodes toward the supplied2026 reference: Inter, white central clock, alliance/team panels,
outer fuel counters and active-hub arrows. Preserve simulator-owned scores, clocks, teams and phase data. AUTO has no
Teleop shift strip. Teleop index 1 reads Transition, 2–5 their numbered shifts, and 6 Endgame. This changes labels only,
not durations, activation, scoring or protocol values.

Current visible Practice match terminology becomes Singleplayer. Keep internal`match`/leaderboard/network keys and
saved data intact. Preserve user names, input values and script/code text. The arena canvas rename is scoped to its
existing context, never the global Canvas prototype. Clarify the Settings rule hint as the first alternating shift;
that official-rule reference is different from the Transition display phase.

## Accessibility, branding and evidence

Self-host Poppins 400/500/600/700 and Inter with their OFL notices. Functional text stays at least 12px, with readable
contrast, visible focus, comfortable hit targets and native inputs. Tab containment, D-pad/stick/bumper/face-button
navigation and reduced motion remain supported. Physical hardware certification needs separate evidence.

AwtyBots and ITKAN monochrome marks sit together in the header; matching plain-text footer credits name FRC 5829 and
FRC 9128. Team accents follow the current palette above; no source-project marketing reference is added. Update notices wait until an active match
ends. The loading composition uses actual progress and compact neutral typography.

The local preview's room list uses the real Worker handler with memory-only SQLite, reset at restart. Other local APIs
return 503; no deployment or remote connectivity is implied. Browser fixtures do not certify physical controllers,
live remote peers or arbitrary CAD exports. See CLAUDE.md and MULTIPLAYER-PLAN.md for actual verification status.

Final normal build `dfb55857ce5b` passed the current room/admission, Multiplayer, broadcast, local-directory and
protected-source checks. Complete room rows and connection actions were verified at all three review sizes; delayed
robot loading cannot bypass match/session revalidation. This update remains local and undeployed.

## Historical milestones

Earlier iterations tried Monopo styling, a live alliance-zone robot showcase, entry/exit animations, rotations and
slight panel perspective. They explain older source/capture helpers and acceptance ledgers only. The approved current
home is a field-only still and all foreground workspaces are flat. Do not restore those discarded directions based on
an older screenshot, helper name or test oracle.
## Connection forms

Online and LAN share four square code cells across the card content width. One original native input preserves paste, selection and correction. The fourth user-entered letter submits through the original Join handler; programmatic prefill does not submit. There is no separate visible Join button or Driver name caption. Accessible input labels remain, and the name placeholder reads “Driver name”. Pending attempts reject duplicate Enter/A; errors allow retry. The Online card follows content up to 640px and the actual header/bottom viewport clearance; compact room-list spacing keeps both complete rows and paging actions visible beside the larger code cells.
