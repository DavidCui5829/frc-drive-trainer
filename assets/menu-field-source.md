# Home field background

`menu-field.png` is a1920x1080 still rendered from this repository's actual `FIELD3D` and photographic carpet, with no robot meshes or surrounding venue. No spectators, officials, stands, curtains or overhead rigging are included. The space outside the field is neutral charcoal. The elevated camera faces blue in the foreground and red in the distance; an authoring-only geometry fit keeps the entire prepared field inside the image with a small margin. Both actual hub diffuser sets are lit with their alliance colors.

The authoring scene applies the existing presentation clone cleanup: repaired trench sideplates, removed black hub net panels and transparent projecting funnels, and blank tag-holder infills. Both hubs retain their complete original metal net-support frames and lower mounting brackets from the source CAD; no replacement frame geometry is invented. Gameplay field geometry, materials, collision maps and arena remain unchanged. The capture tool checks source geometry hashes before and after exporting the PNG.

The normal build shows this image through `src/static-home.js`. It creates no second WebGL renderer and runs no background animation. Gameplay field, arena and robot sources are unchanged.

To regenerate locally, build with the environment variable `MENU_FIELD_CAPTURE=1`, serve `dist/vercel` using `node tools/preview.mjs` at port5829, and run `node tools/capture-menu-field.mjs`. Set `BASE_URL` to use another local preview address. The tool routes Three.js dependencies to repository-local test vendors, blocks other remote requests, captures only the field canvas, and replaces this PNG. Clear `MENU_FIELD_CAPTURE` and rebuild afterward to return to the static image runtime. Source scene preparation is preserved in `src/home-showcase.js` for this authoring step only.

Checks: `node tests/field-only-home.mjs`, `node tests/menu-field.mjs`, and `node tests/showcase-camera.mjs`. The authoring-only field scene performs no physics, and the normal runtime does not include its renderer or framing scan.
