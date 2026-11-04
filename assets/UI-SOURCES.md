# UI asset provenance

- `logo.png`: pre-existing repository AwtyBots mark. Supplied high-resolution reference confirmed the dominant gold pixel as RGB 203,169,73 (`#cba949`).
- `dmsans.ttf`: DM Sans variable (optical size/weight), from the official Google Fonts repository, `ofl/dmsans/DMSans[opsz,wght].ttf`. License: `dmsans-OFL.txt`.
- `inter.ttf`: Inter variable (optical size/weight), from the official Google Fonts repository, `ofl/inter/Inter[opsz,wght].ttf`. License: `inter-OFL.txt`.
- Home backdrop: code-authored static WebGL color field in `src/menu-ui.js`, informed by the user-supplied Monopo design reference and observation of its public shader's broad noise-warped color bands. No continuous background render loop; no generated bitmap.
- Glass navigation: `@ybouane/liquidglass` 1.0.3, MIT, source https://github.com/ybouane/liquidglass. CSS fallback covers compact screens, software rendering, reduced motion and reduced transparency. Enhanced glass runs only while home is visible.

Existing simulation assets and their provenance are unchanged.

## Current MoSim revision
User-supplied MoSim screenshots guide the plain bottom-left menu and in-place category transitions. User-supplied Rebuilt reference guides roster presentation only. No reference-site robot/field assets were copied. The stage clones the project's existing field and robot assets into an isolated orthographic presentation scene. Robots sit eight seconds and swap with compositor movement; the field is static.
