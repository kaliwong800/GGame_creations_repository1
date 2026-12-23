# Build Log — gore_island

## Canonical baseline
- **Build #26**
- Commit: `a1bde5abaae433509aa097be63e96b0424fc8c95`
- Web export: [Actions run #51069720416](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720416) — success.
- Godot validation: [Actions run #51069720793](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720793) — success.
- This is the sole canonical starting point for future gore_island work. Later builds are historical and must not replace this baseline.

## Build #26 improvement branch
- Branch: `build-26-improvements`, created directly from the canonical Build #26 commit.
- Added bounded two-character tag simulation, mascot SVGs and styling in the Creator Studio.
- Added automated tests for mascot boundaries, tag handoff, small arenas and chase behaviour.
- Increased farm woodland density, branch variation, canopy layering, canopy mesh resolution, shrubs and ground cover.
- Updated CI to test/build the Creator Studio and Godot game, then publish both in one Pages artifact.
- Status: implementation written; CI and deployment still require successful verification.


## Dark Emerald Aero / mobile shell pass — 2026-12-23
- Added a dark obsidian-emerald palette, translucent jade surfaces, specular highlights, tactile buttons, Y2K star/micro-label accents and reduced-motion support.
- Added mobile Outliner and Inspector drawer toggles and a bottom Content / Blueprints shelf. The shelf explicitly labels the asset catalog and node graph as not connected / not implemented; existing GLB import remains available from the Outliner.
- Preserved the PlayCanvas viewport, scene document, transforms, hierarchy, local save/load, map, first-person inspection and mascot tag animation.
- Architecture reality check: Creator Studio is PlayCanvas + Vite; the separate playable island is Godot 4.4.1. There is no Unreal/Lumen renderer, Blueprint compiler, connected ECS runtime or working APK packager in this pass.
- Final web build/deploy: [run #51271556848](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51271556848) — success on code commit `82d1a1cc62a50700fb499b3459c12ac50fc08bef`. JavaScript syntax checks passed; all 16 Node tests passed; Vite production build passed; Godot import/startup and Web export passed; Pages artifact uploaded and deployment reported success.
- Final Godot validation: [run #51271454550](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51271454550) — success on `e490a634f439aa755850a1eb22883720193a54df`.
- Published Creator Studio: https://kaliwong800.github.io/GGame_creations_repository1/
- Published playable Godot world: https://kaliwong800.github.io/GGame_creations_repository1/game/
- Build warning retained for follow-up: Vite reports the existing PlayCanvas JS bundle is about 1.25 MB minified (333.78 kB gzip), above its 500 kB chunk warning threshold. The build still succeeds; code-splitting/performance work is a separate optimization.
