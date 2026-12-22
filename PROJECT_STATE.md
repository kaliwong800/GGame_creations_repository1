# GoreCreations — Build 46 project state

**Only product baseline:** Build 46 on `preview/build46-isolated`. Build 41 and all other numbered builds are retired and must not be republished.

## Working editor systems
- PlayCanvas WebGPU/WebGL2 viewport with mobile orbit, pinch zoom, tap selection and transform gizmos.
- Creator, World Map and First-Person inspection views.
- Primitive, light, camera and group creation; nested outliner, drag-to-parent, parent selector, cycle prevention and recursive group deletion.
- Inspector transforms, visibility, duplicate/delete, undo/redo, JSON project import/export and local save.
- GLB import and model payload persistence.
- Procedural editor-only sky, cloud/sun glow, distant island ridges, textured ground grid and tree silhouettes. These are viewport scenery, not editable terrain.

## Data safety
- Build 46 uses its own IndexedDB/localStorage namespace.
- On first load, it migrates data from the prior Build 46 store or legacy shared store.
- Build 46 source remains isolated from the deployment/infrastructure branch until the user approves a reviewed preview.

## Verified limits
- Automated checks and a successful Vite build do not prove Android rendering, touch ergonomics, FPS, or actual gameplay.
- First-Person is currently a scene-inspection mode, not a complete playable game.
- The world map is a designed overview, not generated from editable terrain.

## Next engineering priorities
1. Implement real editable terrain and foliage placement; do not confuse the editor backdrop with world geometry.
2. Add reusable prefabs, asset browsing and editable materials.
3. Add Play mode with physics/collision and mobile controls.

## Latest UI corrections — Build 46
- Rebranded the creator shell and installable app as GoreCreations; Islandfall remains the game/world label.
- Fixed mascot CSS/runtime mismatches: limb selectors now target the SVG classes, direction uses the actual facing variable, running/resting states differ, and tag handoffs flash visibly.
- Added source-contract tests for the procedural environment, GoreCreations identity and mascot behavior hooks.
