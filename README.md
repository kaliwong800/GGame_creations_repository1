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

The latest successful deployment is Actions run #51272602625. Deployment is confirmed; visual inspection of the external live page remains unverified in this session.


## 2026-12-23 editor UI update
The Creator Studio now has a Dark Emerald Frutiger Aero / Y2K visual layer and mobile Outliner/Inspector drawers with a bottom Content / Blueprints shelf. The shelf accurately marks its asset catalog and visual scripting graph as not yet implemented. The PlayCanvas editor and Godot runtime remain separate; this does not add Unreal 5 rendering, a Blueprint compiler or an APK build pipeline.

Verified web build/deploy: [Actions run #51271556848](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51271556848) — passed syntax checks, all 16 tests, Vite build, Godot import/startup and Web export, then published Pages successfully. [Godot validation #51271454550](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51271454550) — passed.

- Creator Studio: https://kaliwong800.github.io/GGame_creations_repository1/
- Playable Godot world: https://kaliwong800.github.io/GGame_creations_repository1/game/


## 2026-12-23 follow-up audit — deployed and CI-verified
- Build #26 remains a protected fallback save point only. Normal work continues from the current `build-26-improvements` branch; do not roll back unless a later change breaks the project.
- Fixed the duplicated browser title from `gore_island Studio Studio` to `gore_island Studio`.
- Strengthened `.github/workflows/gore-island-web.yml` to assert the built output contains the corrected title, mobile shelf JS/CSS, and mascot markup before deployment.
- Successful build/deploy: [Actions run #51272602625](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51272602625), commit `5ccc69da07cca1862ecb43035c5664da976d6a39`. Godot import/startup and web export passed; all 16 Node tests passed; Vite production build passed; built-output assertions passed; Pages artifact uploaded; deployment reported success.
- Deployment output confirmed the Pages URL: https://kaliwong800.github.io/GGame_creations_repository1/ . Playable Godot build is published under /game/.
- The preview was deployed successfully, but this session's browser viewer could not render the external GitHub Pages URLs; visual appearance on the live page is therefore not independently confirmed in-browser here.
- Remaining known warning: PlayCanvas JS bundle is about 1.25 MB minified (333.78 kB gzip); physical Android performance and visual QA remain unverified.


## First-person runtime connection — 2026-12-23
- The Creator Studio FIRST-PERSON tab now embeds the same Godot Web export published at `/game/`; it no longer moves the isolated PlayCanvas editor canvas into the inspection panel.
- The game iframe uses the project's relative Pages path, so it works under the repository subpath and retains the Godot first-person camera and mobile controls.
- The deployment workflow asserts the runtime iframe and its target are present in the built Creator Studio output before publishing.


## Creator Studio ↔ Godot synchronization audit — 2026-12-23
- Confirmed the builder writes a same-origin localStorage payload and the Godot Web runtime reads it at startup.
- Fixed misleading save reporting: a local save no longer claims the game synchronized when browser storage sync fails or when the scene contains unsupported entity types.
- Added a tested scene-payload serializer. Supported primitives and hierarchy are preserved; terrain, foliage and imported models are explicitly reported as not yet synchronized instead of silently disappearing.
- The Creator Studio and playable Godot world remain separate published web targets. This is an integration repair, not yet full terrain/foliage/model runtime support.


## Creator Studio engine scope and implementation status

The original engine brief is organized around six confirmed requirements. The current branch implements the first working slice of the mobile authoring workflow; it does not yet claim the remaining engine systems are complete.

| Requirement | Current implementation | Remaining work |
|---|---|---|
| Mobile Blueprints | Touch-first node shelf; On Start, Spawn Cube, Spawn Sphere, Print, and Wait nodes; sequential flow compilation; Godot web runtime interpreter | Branching, variables, reusable functions, visual wires, debug stepping, richer events |
| Lumen-Lite PBR / lighting | Existing Godot environment, directional sun, fog, and optimized shadow range | Editor controls for time/weather, PBR presets, reflection probes, quality tiers |
| Material & Shader Graph | Not implemented as an editable graph | PBR property nodes, texture inputs, normal/roughness/metallic controls, shader preview, material assignment |
| ECS & Physics | Existing Godot actor/world runtime | Component inspector, rigid bodies, collision layers, triggers, force and interaction nodes |
| Asset & Content Browser | Searchable mobile shelf with geometry, terrain, foliage, lighting, and GLB import; terrain/foliage/compact GLB scene payloads now reach Godot | Thumbnail generation, collections, reusable prefabs, metadata, drag/drop placement |
| One-Click Android APK Pipeline | Not implemented | Android export templates, export preset validation, signing configuration, APK build job, artifact delivery |

### Creator Studio ↔ Godot integration

- The editor writes a versioned same-origin scene payload and Godot reads it when the playable web runtime starts.
- Primitive objects, sculpted heightfields, instanced foliage batches, and compact GLB data are now represented in the sync payload and have corresponding Godot import paths.
- GLB data is capped for browser-storage safety; oversized models are explicitly reported as not synchronized.
- Compiled Blueprint programs are stored separately and executed by the Godot web runtime on startup.
- The builder and playable game still publish as separate Pages targets. A successful CI export and live deployment are required before calling this branch published.
