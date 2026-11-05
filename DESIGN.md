---
name: FRC Drive Trainer
description: Neutral simulator menus with a 3D robot showcase and Elastic pre-match workspaces.
colors:
  menu-canvas: "#191a1d"
  home-canvas: "#17191c"
  surface: "#25262a"
  control: "#303135"
  hover: "#3b3d42"
  stroke: "#484a50"
  stroke-strong: "#878a92"
  text: "#f5f5f2"
  secondary: "#bdc7d6"
  accent: "#eeeeef"
  elastic-header: "#1c4b8f"
typography:
  display:
    fontFamily: Poppins
    fontWeight: 700
    fontSize: clamp(44px,5.2vw,78px)
    lineHeight: 1.05
    letterSpacing: -.04em
  menu:
    fontFamily: Poppins
    fontWeight: 650
    fontSize: clamp(28px,2.9vw,40px)
  setup:
    fontFamily: Inter
    fontWeight: 500
    fontSize: 13px
---

# Design system

## Current direction
The user-approved reference is a MoSim-style field view with a compact opaque navigation card and Settings-family popup workspaces. Earlier Monopo, transparent-menu, neutral-zone and 2D robot-sprite directions are superseded.

## Home and showcase
Use the original metre-scale robot and field in a separate live WebGL scene. Camera framing provides an alliance-zone closeup; never enlarge the robot relative to the field. Render the field and robot together so normal depth occlusion works. The robot enters calmly from upper right, holds a fixed heading for eight seconds, and exits lower right before the next complete model. Entry/exit each last4.5seconds. There is no spin, pitch, roll or bounce. Movement is presentation-only: use the front trench lane at y=.6425, grounded at height0, without bump lift or collision/physics queries. Camera framing is fixed independently of model bounds; only viewport/anchor changes reframe it. Reduced motion shows a still robot. Skip the bare practice chassis in the home cycle but keep it in gameplay.

Use at most30presentation frames per second and pixel ratio1, with resolution capped at1600px width. Reuse prepared models/materials, stop hidden presentation draws and skip gameplay GPU draws only when a ready opaque full-screen menu covers them. Keep loader warmup, physics/input updates and in-match rendering unchanged. These are implementation limits, not measured gameplay FPS guarantees.

The preview field has charcoal woven carpet, eight clean closed trench sideplates, no black hub net/funnel panels or dangling net supports, and32plain closed tag-holder infills without markings. Source assets and collision maps are untouched.

## Navigation card
Anchor at bottom left,40px desktop/20px compact gutters. Width260–304px. Opaque #242528 card,8px inset,14px outside radius and6px highlight radius are concentric. Unselected text #bfc2c8; selected/hover/focus white on #393b3f, with a white left marker. No field-covering left scrim. Poppins menu24–29px, weight600.

Singleplayer/Multiplayer/Robot transform the same home list in place. The category moves to the first row and its children and Back replace the remaining rows. Keep the card bottom anchored and animate its height to the natural list height; reverse the row motion on Back. Small menu transitions flatten when reduced motion is enabled. No controller hints or carousel buttons on home.

## Popup workspaces
Settings is canonical: opaque #191a1d shell, #24262a grouped body surfaces, neutral border #4d5056, left-aligned Poppins34px heading, consistent44px controls and6px action radii, anchored footer. Replays, Leaderboard, Autos, Import robot and update notification share this vocabulary. Keep their original data, handlers and inputs; do not fabricate scores or replay content.

All panels remain flat to the screen at every viewport size, with generous desktop margins. Content-heavy workspaces scroll internally while header/footer remain visible; Settings and import retain their real forms.

## Pre-match workspaces
Elastic remains a deliberate exception: Inter, blue widget headers, charcoal content and white selected controls. Fit Singleplayer, Splitscreen and Online without page scrolling. Smaller/shorter screens switch explicit sections rather than shrinking controls or hiding actions. Singleplayer: Robot & match / Field & position. Splitscreen: Players / Field & position / Inputs. Online: Room & robot / Field / Rooms / Network. Room lists paginate three per page.

Drills and Training plan share the Elastic vocabulary. Drills groups its existing actions into Precision & control and Match skills widgets. Training plan shows one level at a time with five level selectors, original goals and completion marks, and the full Session guide behind its accessible disclosure button. Use Inter13–15px text,24–25px page headings and40px desktop/44px compact action targets. Keep all real task launch settings and scoring unchanged.

Neutral menus and headings use authentic self-hosted Poppins400/500/600/700. The main menu card uses24–29px labels with unchanged comfortable button height. AwtyBots marks are grayscale, including the favicon; ITKAN's monochrome mark sits beside AwtyBots in the header. Both teams have matching plain-text footer credits. The import workflow is labeled Robot Builder.

ITKAN's logo is beside AwtyBots at top left, not in the footer. Both footer credits share the same plain text styling without a card or contribution-role label. Robot Builder's first step explicitly requests fully retracted CAD; mechanism fields and picking stay disabled until a declared fully extended GLB successfully parses and compares. Keep the upload action available outside the locked group, show clear status/error text, and preserve the retracted source geometry.

Position robot exposes keyboard/mouse/controller guidance. D-pad/left stick moves, bumpers/right stick turns, A/B finishes. Keyboard arrows move, J/L turns, Enter/Esc finishes. Popcorn presets configure opposite-side trench starting poses only. Existing launch/spawn functions and practice-match line rules remain; no autonomous fuel feeding is added.

## Accessibility and state
Self-host Poppins variable and Inter variable with their OFL notices. Keep functional instructions at12px. Preserve keyboard Tab containment, native inputs, visible focus and disabled exclusion. Name prompt opens once on first Singleplayer/Multiplayer entry; Skip and Continue persist dismissal. Explicit rename remains available. Controller navigation supports D-pad, sticks, bumpers, face buttons and Start; physical hardware certification is outside the current test evidence.

## Scope and evidence
UI/presentation only. Original simulation, robot modules, scoring, match timing and in-match HUD source are protected by tests/ui-scope.mjs; its sole original-script exception removes the startup name-prompt timer. Use actual field/robot models and authentic AwtyBots mark. MoSim screenshot is the layout reference; FRS reference supplies only intended robot screen size. No FRS theme is copied.

Build: node tools/local-build.mjs. Browser: node tests/redesign.mjs dist. Geometry: node tests/menu-field.mjs. Credentials: node tests/secrets.mjs. Current evidence in dist/ui-review and CONSISTENCY-GATES.md / SHOWCASE-GATES.md. Local-only unless the documented quota checkpoint is explicitly triggered; never deploy without authorization.

## Latest refinement

No spin: robots hold still for8seconds between restrained4.5-second entry/exit. Fixed heading, no pitch/roll/bounce. Stationary holds skip WebGL redraws. All panels remain flat to the screen; earlier perspective descriptions are superseded. Loading uses a compact640px composition,64–96px medium-weight heading, real5px progress bar and quieter neutral captions.

## Current cleanup — whole-field home and focused setup

The latest user direction supersedes the earlier robot-carousel description: home presents a 1920×1080 still image rendered from the actual simulator field, carpet and venue, without robots or robot captions, and with both alliance hubs lit. The lower elevated angle follows the MoSim reference. Production uses an image element with no menu WebGL renderer or animation. Capture scene code remains available for regenerating the asset.

Home navigation displays one input-owned highlight. Pointer hover clears on leave; keyboard/controller movement takes over the highlight. Setup sibling tabs replace their route instead of adding history. Back from a setup workspace returns home once; detail pages retain their normal return path. Short interruptible transitions respect reduced motion.

Pre-match screens retain Elastic blue widget headers and Inter, but omit driving-control tables, input-type displays, repeated status strips and selected-state suffixes. Practice, Drills and Training plan share one tab family; Splitscreen and Online share another. Compact Splitscreen has Players / Field, without an Inputs section. Online uses a bounded room/robot column and the remaining width for the field, with more room for active six-seat lobbies.

The field exposes direct dragging plus one small J/L turning hint. Starting-position preset buttons, duplicate placement prose and visible legality paragraphs are removed; original legality feedback remains available to assistive technology. Keyboard/controller users can focus the field itself to position. Free drive permits direct free placement; practice launch still enforces the existing starting-line rules. No simulation, scoring or in-match HUD source is changed.

What's new uses an internally scrolling, inset reading column with unchanged release text, a stable header and footer, and clearer entry/date spacing.

Robot Builder starts with four requirements: team number, robot name, stowed GLB and fully extended GLB. The initial intake fits without scrolling at the verified desktop, short-desktop and compact sizes; its window and card follow the content height. Export instructions and saved drafts have separate accessible dialogs. Next and later steps stay disabled until identity is valid and the two exports parse and compare. Replacing the source invalidates the previous comparison. Later detailed editing steps preserve their original controls and bounded internal scrolling.
