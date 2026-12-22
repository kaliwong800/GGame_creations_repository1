# GoreCreations Build 46 audit

## Baseline decision
Build 46 is the sole product baseline. Build 41 is not a preserved product and must not be built, linked, or deployed. Other numbered builds and non-baseline working branches are retired. Keep only `main` as deployment infrastructure and `preview/build46-isolated` as the product source.

## Verified current capabilities
- Bundled PlayCanvas runtime and mobile-capable 3D viewport.
- Scene document with primitive/light/camera/group entities, hierarchy, parenting validation, transform editing, selection, duplicate/delete and undo/redo.
- JSON project import/export, local persistence and GLB import.
- Creator, map overview and first-person scene inspection.
- Editor-only procedural environment: sky gradient, cloud and sun glow, distant ridges, textured grid floor and tree silhouettes.

## Important defect / scope correction
The procedural environment is only a backdrop. It is not editable terrain, foliage authoring or a generated island. Build 46 must not be represented as having those features until they operate on persistent scene/world data.

## Data protection
Build 46 now has one canonical storage namespace and migrates existing data from both prior Build 46 and legacy shared stores. Saving must always write using the configured storage key.

## Release gate
Every update must pass syntax checks, automated tests and production build. Deployment must publish only Build 46 at the site root. The preview must be checked before any product source is merged into `main`. CI success is not equivalent to visual QA on Android.

## Next priorities
1. Editable terrain sculpting and foliage painting with persistence and undo/redo.
2. Reusable prefab/asset workflow and editable materials.
3. Real play mode with physics, collision and mobile input.

## Follow-up UI audit
- Corrected product identity: GoreCreations is the creator application; Islandfall is the authored game world.
- Found mascot animation selectors did not match generated SVG classes, and the direction CSS variable differed from the JavaScript variable. Corrected both and added source-contract regression coverage.
- Added tests for the procedural sky/ground/ridge backdrop so it cannot silently regress to a flat clear-color-only viewport.

## Terrain authoring implementation
- Build 46 now distinguishes the editor backdrop from editable world geometry.
- A terrain actor owns a bounded 33×33 heightfield, persisted in the scene document.
- The PlayCanvas viewport builds a real mesh with positions, normals, UVs and triangle indices; mesh updates follow heightfield revisions.
- RAISE/LOWER touch brush controls expose radius and strength. Ray/triangle hit testing is performed in terrain-local space, and each stroke is committed as one undo operation.
- Remaining work: terrain texture/material layers, foliage painting, prefabs/assets, and a proper play runtime with physics.

## Mobile editing audit
- Undo and redo were hidden by the narrow-screen inspector layout. Moved both controls into the always-visible bottom toolbar and added a regression test.
- Terrain brush controls now span the inspector grid at tablet widths.

## Release cache audit
- The previous service-worker cache version could continue serving old JavaScript modules after the terrain and UI updates. Bumped the cache namespace to v3 and added a regression test so installed mobile clients refresh the current editor assets.
