# GoreCreations release state

- Sole product baseline: Build 46, source branch `preview/build46-isolated`.
- Build 41 and all other numbered builds are retired; only Build 46 is published at the site root.
- Only `main` (deployment infrastructure) and `preview/build46-isolated` (product source) remain.
- Build 46 is branded GoreCreations; Islandfall is the authored game/world.
- The creator includes the procedural editor backdrop, existing scene tools, GLB import, isolated local project storage, and the new editable terrain heightfield with touch RAISE/LOWER sculpting, radius/strength controls, persistence and undo/redo.
- Current release gate: syntax checks, automated tests and production build must pass. No app source is merged into `main` without user review.
