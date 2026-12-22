# GoreCreations release state

- Sole product baseline: Build 46, source branch `preview/build46-isolated`.
- Build 41 and all other numbered builds are retired; only Build 46 is published at the site root.
- Only `main` (deployment infrastructure) and `preview/build46-isolated` (product source) remain.
- Creator identity: GoreCreations. Authored game/world label: Islandfall.
- Build 46 includes the procedural editor backdrop, scene hierarchy/transforms, GLB import, isolated local storage, editable 33×33 terrain meshes with touch RAISE/LOWER sculpting, brush radius/strength, accurate local-space picking, persistence and undo/redo.
- Undo/redo remains visible in the mobile bottom toolbar. The service-worker cache is v3 to invalidate stale editor assets.
- Release gate: syntax checks, automated tests and production build must pass. Product source remains isolated from `main` pending user review.
