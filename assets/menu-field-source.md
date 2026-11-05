# Home field background

`menu-field.png` is a1920x1080 still rendered from this repository's actual `FIELD3D`, carpet and venue, with no robot meshes. It uses the lower elevated camera in `src/showcase-camera.js`, facing the blue alliance in the foreground and red alliance in the distance. Both hub diffuser sets are lit with their alliance colors.

The normal build shows this image through `src/static-home.js`. It creates no second WebGL renderer and runs no background animation. Gameplay field, arena and robot sources are unchanged.

To regenerate locally, build with the environment variable `MENU_FIELD_CAPTURE=1`, serve `dist/` at port8000, and run `node tools/capture-menu-field.mjs`. The tool routes Three.js dependencies to the repository's local test vendors, captures only the field canvas, and replaces this PNG. Clear that environment variable and rebuild afterward to return to the static image runtime. Source scene preparation is preserved in `src/home-showcase.js` for this authoring step only.
