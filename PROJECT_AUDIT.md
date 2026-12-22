# GoreCreations AppBuilder One — full product audit

## Preservation and release
- Build 46 remains untouched as the starting-point branch. AppBuilder One is built on a separate review branch.
- No product source has been merged into `main`; only the deployment workflow and project state records are changed there.
- Build 41 and old numbered preview outputs are not part of the review deployment.
- Review links use three distinct paths and independent browser-storage namespaces.

## Existing capabilities verified in source
- PlayCanvas scene editor with textured procedural sky/ground backdrop.
- Editable hierarchy, grouping, parent changes with cycle protection, transforms and gizmos.
- Scene save/load, JSON import/export, undo/redo and IndexedDB/localStorage migration.
- GLB model import with file-size/type validation.
- PBR roughness/metalness and visibility controls.
- Persistent heightfield terrain, local-space ray/triangle hit tests, RAISE/LOWER brush and undoable strokes.
- Foliage painting using reusable pine prefabs.
- Reusable farm/city/marsh prefabs and starter-world generator.
- World overview map and first-person scene inspection with touch movement.
- Mobile outliner/properties drawers and persistent bottom toolbar.

## Improvements in this review pass
- Three distinct review entry points: archipelago, farm-island and creator-shell camera compositions.
- Vite emits relative asset URLs so the same verified bundle can be served under separate review paths.
- Starter-world density reduced to a target below 240 renderable actors, including fewer tree, tower, corn and marsh props.
- Service-worker cache version advanced to v4 to prevent stale mobile bundles.
- Added automated assertions for review routing, relative asset paths, cache version and mobile actor budget.

## Remaining concerns / honest limitations
- Renderable-actor budget is a source-level count, not measured device performance. GPU timings, memory and sustained FPS still require Android testing.
- World Map remains schematic rather than generated from the live terrain mesh.
- First-person is a visual inspection mode; collision, survival mechanics and full game runtime are incomplete.
- No MMO server, authoritative networking or persistence backend exists.
- Imported GLB assets need a searchable asset browser and better lifecycle management.
- Terrain currently has height sculpting but no texture/biome painting, erosion or road/river authoring.
- CI success does not substitute for visual QA on the target Android device.
