# gore_island — Build #26 Full Audit

**Audit baseline:** Build #26, commit `a1bde5abaae433509aa097be63e96b0424fc8c95`.
**Baseline evidence:** web build run [#51069720416](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720416) and Godot validation run [#51069720793](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720793), both successful.
**Audit scope:** repository tree, root Creator Studio, Godot runtime, export workflow, design specification and prior project-state notes.

## Baseline findings

### Creator Studio
- Root `index.html` loads the PlayCanvas creator shell.
- `src/main.js`, `src/document.js`, `src/store.js`, `src/viewport.js` and `src/map.js` implement scene entities, local save/load, hierarchy, parent validation, transform editing, undo/redo, GLB import, map view and first-person inspection.
- The editor's local PlayCanvas scene is not connected to the Godot runtime scene. This is a major integration gap.
- The baseline had no functioning mascot tag simulation. The requested mascots are being added as two bounded characters behind the footer label, with explicit chase/flee state and tag handoffs.

### Godot playable world
- The active Godot scene creates a five-island archipelago: central city, NW farm starter area, NE future city, SW reserved island, and SE crash marsh.
- Organic landforms, broad land bridges, terrain collision, city structures, farmhouse, crops, silo, crash wreck, water and atmospheric fog are procedural.
- Farm forest already uses spatial chunks and MultiMesh LOD tiers; the improvement pass increases density and canopy variation while retaining chunked visibility ranges.
- First-person keyboard/mouse, touch joystick/look, sprint and jump exist. Basic zombie AI and visual placeholders exist.
- The current prototype does not yet contain complete combat, starter pistol/knife selection, interactive sliding barn doors, full survivor systems or online MMO services.

### Build and deployment
- Build #26's web export and Godot headless validation passed in their recorded Actions runs.
- The improvement branch is based directly on Build #26, not the later repository `main` head.
- The combined preview workflow is being updated to run Node syntax checks, automated tests, Vite production build, Godot import/startup and Godot web export, then publish Creator Studio at the Pages root and the playable game under `/game/`.

## Improvement implementation status

| Feature | Status |
|---|---|
| Canonical Build #26 lineage | Branch created directly from the exact commit |
| Two mascots in Creator Studio | Added to footer markup and styling |
| Mascots playing tag | Added deterministic chase/flee and role-swap simulation |
| Mascot boundary protection | Hard-clamped positions plus clipped arena |
| Mascot automated tests | Added; 16/16 tests pass in run #51272602625 |
| More natural/dense farm trees | Source updated with more trees, radial branches and layered canopy |
| More shrubs and ground cover | Source counts increased |
| Combined Creator + Godot live preview | Published successfully in run #51272602625 |
| MMO, combat, inventory, doors, weapon selection | Not implemented |
| Android FPS and touch validation | Not verified on physical device |

## Verification gate
No improvement is considered complete until the branch CI passes, both published URLs resolve to the new deployment, and the actual preview is visually checked. CI success alone does not establish mobile FPS or final AAA visual quality.


## 2026-12-23 audit update — Dark Emerald UI pass
- Confirmed source stack: Vite 7 + PlayCanvas 2.25.0 for Creator Studio; Godot 4.4.1 for the separate game runtime.
- Build #26 lineage is preserved. UI changes were committed on `build-26-improvements`; canonical baseline `a1bde5abaae433509aa097be63e96b0424fc8c95` remains unchanged.
- Existing creator features were retained. Mobile Outliner/Inspector drawers and Content/Blueprints bottom shelf are functional navigation only; the content catalog and visual scripting graph are explicitly unimplemented.
- Dark Emerald Frutiger Aero/Y2K styling is an additive stylesheet layer. The existing PlayCanvas scene/selection/transform code is not replaced.
- No Unreal 5, Lumen, mobile Vulkan renderer, executable Blueprint graph compiler, connected Godot/PlayCanvas scene bridge, or Android APK packager is delivered by this UI pass. These require separately designed and tested runtime/export work.
- Web build/deploy run #51271556848 passed on code commit `82d1a1cc62a50700fb499b3459c12ac50fc08bef`: JS syntax check passed, 16/16 tests passed, Vite production build passed, Godot project import/startup passed, Godot Web export passed, Pages artifact upload passed and deployment reported success.
- Godot validation run #51271454550 passed on `e490a634f439aa755850a1eb22883720193a54df`.
- Live Creator Studio URL: https://kaliwong800.github.io/GGame_creations_repository1/
- Live playable game URL: https://kaliwong800.github.io/GGame_creations_repository1/game/
- Remaining warning: Vite bundle size warning (about 1.25 MB minified / 333.78 kB gzip). Build is successful, but mobile loading and runtime performance still need device testing.


## 2026-12-23 follow-up audit — deployed and CI-verified
- Build #26 remains a protected fallback save point only. Normal work continues from the current `build-26-improvements` branch; do not roll back unless a later change breaks the project.
- Fixed the duplicated browser title from `gore_island Studio Studio` to `gore_island Studio`.
- Strengthened `.github/workflows/gore-island-web.yml` to assert the built output contains the corrected title, mobile shelf JS/CSS, and mascot markup before deployment.
- Successful build/deploy: [Actions run #51272602625](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51272602625), commit `5ccc69da07cca1862ecb43035c5664da976d6a39`. Godot import/startup and web export passed; all 16 Node tests passed; Vite production build passed; built-output assertions passed; Pages artifact uploaded; deployment reported success.
- Deployment output confirmed the Pages URL: https://kaliwong800.github.io/GGame_creations_repository1/ . Playable Godot build is published under /game/.
- The preview was deployed successfully, but this session's browser viewer could not render the external GitHub Pages URLs; visual appearance on the live page is therefore not independently confirmed in-browser here.
- Remaining known warning: PlayCanvas JS bundle is about 1.25 MB minified (333.78 kB gzip); physical Android performance and visual QA remain unverified.


## First-person tab defect and correction — 2026-12-23
Finding: FIRST-PERSON displayed the separate PlayCanvas editor starter scene instead of the playable Godot island. This was a wiring defect, not a world-generation issue. Correction: replace the editor canvas in the inspection panel with an iframe targeting the same relative `./game/index.html` Godot export used by the public playable link. Retain the editor canvas for Creator view only. Add production-output assertions for iframe target and title. Runtime visual QA still requires checking the deployed browser page; CI validates the Godot project and export plus the built iframe wiring.


First-person integration verification: Actions run #51273223824 succeeded and published the Creator Studio with the iframe target `./game/index.html`. The direct playable game export is deployed at `/game/`. Browser-viewer visual inspection of the external Pages URL remains unavailable; deployment and built-output assertions are confirmed.


## 2026-12-23 — On-demand tabs and mobile render optimization
- FIRST-PERSON game iframe has no initial `src`; it loads the Godot export only while selected and removes `src` on exit.
- Creator PlayCanvas app stops while Map/First-Person tabs are open and while the browser document is hidden; it resumes only when Creator is active.
- World camera far plane reduced from 360m to 150m; fog blends from 52m to 145m. City shells, windows, foliage, shrubs, grass and street batches have shorter visibility ranges; camera frustum culling avoids drawing geometry outside the viewing direction.
- Distant zombies stop moving beyond 60m.
- 60 FPS is a target, not a guarantee across unknown mobile devices. These changes reduce rendering/simulation work but require device profiling for measured FPS claims.
- The world remains instantiated at startup; visibility/frustum culling reduces what is drawn, but this is not yet asynchronous asset streaming.
