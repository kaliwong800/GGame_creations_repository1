# Historical build log

This file records pre-pivot work on the retired zombie-survival prototype. It is not the active game specification. The active game is Apotheosis of the Phlegethon; see README.md, GAME_DESIGN.md and PROJECT_STATE.md. Do not restore the old archipelago, farm, city, crash marsh or zombie systems from entries below.

# Build Log — Apotheosis of the Phlegethon

## Canonical baseline
- **Build #26**
- Commit: `a1bde5abaae433509aa097be63e96b0424fc8c95`
- Web export: [Actions run #51069720416](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720416) — success.
- Godot validation: [Actions run #51069720793](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720793) — success.
- This is the protected fallback save point. It is not the active working revision; continue from the current improvement branch.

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


## 2026-12-23 follow-up audit — deployed and CI-verified
- Build #26 remains a protected fallback save point only. Normal work continues from the current `build-26-improvements` branch; do not roll back unless a later change breaks the project.
- Fixed the duplicated browser title from `gore_island Studio Studio` to `Apotheosis of the Phlegethon Studio`.
- Strengthened `.github/workflows/gore-island-web.yml` to assert the built output contains the corrected title, mobile shelf JS/CSS, and mascot markup before deployment.
- Successful build/deploy: [Actions run #51272602625](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51272602625), commit `5ccc69da07cca1862ecb43035c5664da976d6a39`. Godot import/startup and web export passed; all 16 Node tests passed; Vite production build passed; built-output assertions passed; Pages artifact uploaded; deployment reported success.
- Deployment output confirmed the Pages URL: https://kaliwong800.github.io/GGame_creations_repository1/ . Playable Godot build is published under /game/.
- The preview was deployed successfully, but this session's browser viewer could not render the external GitHub Pages URLs; visual appearance on the live page is therefore not independently confirmed in-browser here.
- Remaining known warning: PlayCanvas JS bundle is about 1.25 MB minified (333.78 kB gzip); physical Android performance and visual QA remain unverified.


## 2026-12-23 — First-person runtime wiring fix
- Replaced the PlayCanvas editor-canvas inspection in FIRST-PERSON with an embedded iframe loading the published Godot game export at `./game/index.html`.
- Updated view switching to leave the editor canvas in the Creator workspace; Godot now owns first-person movement/look and touch controls in the inspection tab.
- Added a direct-open fallback link and deployment assertions for the iframe source and accessible title.
- Verified: GitHub Actions run [#51273223824](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51273223824) completed successfully. Godot import/startup and Web export passed; Creator Studio syntax/tests/build passed; built HTML assertions confirmed the iframe source `./game/index.html` and title; Pages artifact upload and deployment succeeded. The external Pages site remains inaccessible to this session's browser viewer, so visual rendering inside the live page is not independently confirmed.


First-person integration verification: Actions run #51273223824 succeeded and published the Creator Studio with the iframe target `./game/index.html`. The direct playable game export is deployed at `/game/`. Browser-viewer visual inspection of the external Pages URL remains unavailable; deployment and built-output assertions are confirmed.


## 2026-12-23 — On-demand tabs and mobile render optimization
- FIRST-PERSON game iframe has no initial `src`; it loads the Godot export only while selected and removes `src` on exit.
- Creator PlayCanvas app stops while Map/First-Person tabs are open and while the browser document is hidden; it resumes only when Creator is active.
- World camera far plane reduced from 360m to 150m; fog blends from 52m to 145m. City shells, windows, foliage, shrubs, grass and street batches have shorter visibility ranges; camera frustum culling avoids drawing geometry outside the viewing direction.
- Distant zombies stop moving beyond 60m.
- 60 FPS is a target, not a guarantee across unknown mobile devices. These changes reduce rendering/simulation work but require device profiling for measured FPS claims.
- The world remains instantiated at startup; visibility/frustum culling reduces what is drawn, but this is not yet asynchronous asset streaming.

## 2026-12-25 — Graphics lifecycle, Godot runtime and mobile rendering hardening
- Changed viewport-wide shutdown to use a single GPU-resource owner: WorldBuilderTools and PerformanceOptimizer clear CPU registries during AppBase teardown instead of manually destroying attached meshes, vertex buffers and materials first.
- Made graphics release idempotent and added a Chromium WEBGL_lose_context loss/restore scenario to the browser smoke test. The smoke test also continues to verify that the Godot canvas renders visible scene pixels rather than merely existing.
- Preserved the existing IndexedDB + service-worker + Godot HTTPRequest scene handoff; this already avoids the localStorage scene-size limit. Added visible Godot diagnostics for endpoint, HTTP, empty-payload and schema failures instead of silently returning.
- Explicitly selected Godot's single-threaded Web export for GitHub Pages and enabled mobile VRAM texture compression. The workflow now checks these export settings before building.
- Reduced repeated city-building draw calls by batching facade piers, floor bands and balconies into MultiMesh groups. Imported GLB textures are proportionally downscaled to 512 px on 2 GB profiles and 1024 px on 4–6 GB profiles. Added derivative-based world-space bump detail to the existing triplanar PBR shader; native high-quality builds use two-split directional shadows while Web keeps shadows disabled for mobile frame-time headroom.
- Added regression coverage for resource ownership, context-loss handling, IndexedDB handoff, export settings, city batching, and shader/shadow configuration.
- **Verification status:** source-level checks were inspected in this session. GitHub Actions did not return a workflow run for the new commits, and this environment could not clone the repository or execute Node/Godot/Chromium locally. Therefore the runtime smoke test, Godot export, production build, deployment and real-device FPS remain unverified; do not treat this implementation as a verified release.
- Protected branch good-savepoint-2026-12-23 remains present and untouched.

## Hall colonnade correction
- Restored the hall to its prior footprint; no further length expansion.
- Replaced overlapping/doubled pillar groups with one evenly spaced row on each side of the central aisle.
- Pillars now extend from the floor to the ceiling with capitals meeting the roof underside; the center aisle remains wide enough for two people side by side.


## 2026-12-30 — Kingdom throne-room geometry correction (Creator + playable fallback)
- Tightened the side walls toward the colonnade so the pillar-to-wall gap is reduced; aligned side windows, string courses, and sconces with the revised wall line.
- Removed the extra Godot fallback pillar row (the previous four lateral pillar positions created two rows per side); both Creator and Godot now use one five-pillar row per side from throne approach to gate.
- Removed gold from the colonnade bases/capitals and changed the throne-side pillar details and vault bosses to stone; removed protruding wall pilasters that visually read as duplicate pillar rows.
- Added continuous upper masonry infill to all four Godot fallback walls, overlapping the vault underside; widened the vault slab to cover the revised side-wall line.
- Bumped the Creator opening-scene revision to v5 so existing browser-local saved scenes are rebuilt from the corrected authored layout instead of retaining stale v4 geometry.
- Verification required: Godot import/export, studio tests, browser runtime smoke test, deployment, and visual inspection of both Creator and the playable Kingdom runtime.


## 2026-12-30 — Gate roof closure and player traversal corrections
- Added continuous stone infill above the front gate in both the authored Creator scene and the Godot fallback, closing the exposed gap between the portal crown and the vaulted ceiling.
- Reworked mobile touch ownership: the left half is movement-only, the upper-right region is camera-look-only, and movement joystick input now starts at the user's touch point rather than snapping toward a fixed center.
- Reduced touch-look sensitivity, capped gesture samples, and smoothed camera rotation to prevent accidental jolts while walking.
- Added a bounded automatic step-assist for small floor transitions and ordinary stair risers, with walkable-surface validation and floor snapping; tall walls remain blocking.
- Added regression tests for touch-zone isolation, smoothed look, step traversal, and matching doorway roof infill in both scene sources.
- Verification: GitHub Actions run #115 validates the initial player change; the final combined source revision is queued for a fresh full validation/deployment.

## Doorway roof closure and daylight leak inspection
- Expanded the entrance roof infill across the full doorway pier span and increased its depth/height to overlap the surrounding roof masonry, removing the side and top seams left by the earlier narrow patch.
- Changed the Kingdom exterior to a clear daytime procedural sky and enabled directional sunlight shadows so remaining wall/roof openings are visible as daylight leaks during inspection.
- Bumped the opening-scene revision to v7 so saved local throne-room scenes rebuild with the corrected doorway geometry.


## 2026-12-30 — Blank viewport recovery and visual regression gate
- Rotated the Creator service-worker cache from v2 to v3 so devices discard cached app assets from the previous deployment and install the current shell/runtime together.
- Strengthened the browser smoke test to capture the Creator viewport at its normal camera position and fail if the rendered frame is blank or near-uniform; the prior test only checked scene node counts and draw-call/triangle budgets before moving to a far-away overhead camera.
- Added a regression assertion for service-worker cache rotation and retained the existing Godot visible-frame/runtime checks.
- This specifically closes a validation gap; it does not assume the cache was the only possible cause of a device-specific graphics failure.
