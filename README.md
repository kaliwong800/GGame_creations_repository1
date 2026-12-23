# gore_island

A mobile-first 3D survival-island Creator Studio and Godot web prototype.

## Canonical save point
**Build #26** — commit `a1bde5abaae433509aa097be63e96b0424fc8c95`. Build #26 is a protected fallback save point only. Continue normal improvements from the current improvement branch; use Build #26 only if later changes break the project. The improvement branch is `build-26-improvements`; do not switch to unrelated later builds or branches.

Baseline verification:
- [Build #26 web export](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720416) — successful.
- [Build #26 Godot validation](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720793) — successful.

## Current architecture
- Creator Studio: PlayCanvas-based mobile-first 3D editor with hierarchy, transforms, local save/load, undo/redo, GLB import, map view and first-person inspection.
- Playable world: Godot 4.4.1 five-island zombie-survival prototype with organic coastlines, broad land bridges, farm town, cities, crash marsh, fog, procedural forest and mobile controls.
- The Creator Studio's editable PlayCanvas scene is not yet integrated with the Godot runtime scene.
- MMO networking, full combat/inventory, interactive barn doors, weapon selection and target-device performance validation remain future work.

## Build #26 improvements
The current improvement branch adds two green mascots that play tag inside a clipped, bounded footer arena, with automated simulation tests. It also improves farm-forest density, branch structure, canopy layering, shrubs and ground cover while preserving chunked LOD. The deployment workflow validates both applications and publishes Creator Studio at the root and the playable Godot world at `/game/`.

## Live preview
- Creator Studio: https://kaliwong800.github.io/GGame_creations_repository1/
- Playable world: https://kaliwong800.github.io/GGame_creations_repository1/game/

Only treat these URLs as updated after the exact Build #26 improvement workflow completes successfully and the live content is verified.


## 2026-12-23 editor UI update
The Creator Studio now has a Dark Emerald Frutiger Aero / Y2K visual layer and mobile Outliner/Inspector drawers with a bottom Content / Blueprints shelf. The shelf accurately marks its asset catalog and visual scripting graph as not yet implemented. The PlayCanvas editor and Godot runtime remain separate; this does not add Unreal 5 rendering, a Blueprint compiler or an APK build pipeline.

Verified web build/deploy: [Actions run #51271556848](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51271556848) — passed syntax checks, all 16 tests, Vite build, Godot import/startup and Web export, then published Pages successfully. [Godot validation #51271454550](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51271454550) — passed.

- Creator Studio: https://kaliwong800.github.io/GGame_creations_repository1/
- Playable Godot world: https://kaliwong800.github.io/GGame_creations_repository1/game/
