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
- Pre-change verification at commit `fd9f577e18b97a909143e85ea5769d3b28bfa5a8`: Godot validation run [#51094648428](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51094648428) and combined web build/deploy run [#51094648407](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51094648407) both passed.
- Post-change verification: pending two branch workflows on this commit; live preview is not updated until deploy and URL checks complete.
