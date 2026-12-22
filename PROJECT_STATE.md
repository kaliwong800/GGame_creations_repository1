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

## Terrain authoring milestone — Build 46
- Added a persistent heightfield terrain entity with a 33×33 editable grid.
- Terrain is rendered as a real PlayCanvas mesh with generated normals and UVs, not a flat editor backdrop.
- Added touch/mouse RAISE and LOWER brush modes with adjustable radius and strength.
- Brush hits use local-space ray/triangle intersection, so sculpting follows the actual terrain surface; screen coordinates are scaled to the drawing buffer for high-DPI mobile accuracy.
- Height edits are stored in project data, auto-saved, and grouped into one undo step per brush stroke.
- Automated tests cover sculpt behavior, undo/redo, project round-trip, brush controls and mesh generation.

- Moved Undo/Redo into the persistent bottom toolbar so they remain reachable on phone layouts; terrain brush controls span the mobile inspector grid.

- Bumped the service-worker cache to `gorecreations-shell-v3` so phones discard stale pre-terrain JavaScript and CSS on activation.
