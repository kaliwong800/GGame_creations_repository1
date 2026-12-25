# Apotheosis of the Phlegethon — Canonical Project State

Repository lineage: original internal project lineage / Build #26. The product name is **Apotheosis of the Phlegethon**.

## Immutable starting point
- **Canonical save point:** Build #26.
- **Canonical commit:** `a1bde5abaae433509aa097be63e96b0424fc8c95`.
- **Build #26 web export workflow run:** [#51069720416](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720416) — successful.
- **Build #26 Godot validation run:** [#51069720793](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720793) — successful.
- Build #26 is a protected fallback save point only, not the active working revision. Continue improvements from the current improvement branch and restore Build #26 only if a later change breaks the project. Do not switch the project baseline to Build 41, Build 46, a later main-branch head, or any unrelated branch.
- Improvement work is isolated on `build-26-improvements`, created directly from the exact Build #26 commit. Do not merge unrelated later history into this branch.
- Keep Build #26 unchanged as a fallback save point only; do not roll back to it during normal improvement work.

## Current improvement pass
- Added two original green mascots to the creator footer. Their tag simulation has a defined chaser/fleeing role, swaps roles on contact, and clamps both actors inside a fixed clipped arena.
- Added deterministic mascot simulation tests for arena bounds, tag handoff, small viewports and chase behaviour.
- Increased farm-forest tree placement attempts from 340 to 440, added more radial branches and layered canopy lobes, increased canopy mesh resolution, shrubs from 210 to 300 and ground-cover instances from 520 to 760.
- Updated the web workflow to validate the Godot game and creator studio, run syntax checks and tests, build the creator app, and publish both the creator studio at the Pages root and the playable Godot game at `/game/`.
- These changes passed CI and were deployed in run #51272602625. Live-page visual inspection remains unverified because the browser viewer could not render the external Pages URL.

## Project structure
- Root `index.html` + `src/`: mobile-first Apotheosis of the Phlegethon Creator Studio using PlayCanvas, local project storage, hierarchy, transform tools, GLB import, undo/redo, world map and first-person inspection.
- `project.godot` + `scripts/` + `shaders/`: Godot 4.4.1 playable five-island survival-world prototype.
- `preview/index.html`: older standalone browser prototype; not the canonical Creator Studio entry point.
- Public live URLs after a successful combined Pages deployment:
  - Creator Studio: https://kaliwong800.github.io/GGame_creations_repository1/
  - Playable Godot world: https://kaliwong800.github.io/GGame_creations_repository1/game/

## Known limitations — do not mark complete without implementation and verification
- Creator Studio and the playable game remain separate PlayCanvas and Godot runtimes, but supported Creator objects are serialized through IndexedDB and hydrated by the Godot Web runtime on First-Person entry. Unsupported entity types, native Android scene handoff and live bidirectional editing remain incomplete.
- Online MMO services, server-authoritative multiplayer, persistence, anti-cheat, inventory/loot, full combat, working sliding barn doors, and starter weapon selection remain incomplete.
- Physical Android touch feel, Bluetooth controller compatibility on target devices, bridge/shore walkability and real FPS have not been measured on-device.
- Procedural trees/buildings are still prototype geometry, not final scanned or hand-authored AAA asset packs.
- Never claim 60–100 FPS without target-device profiling.

## Release rules
1. Start all future changes from this Build #26 lineage.
2. Keep changes on `build-26-improvements` until its audit and preview pass.
3. Run Godot headless import/startup, JavaScript syntax checks, automated tests and production builds.
4. Confirm the exact successful Actions run and verify both live URLs before reporting completion.
5. Report each requested feature as implemented, incomplete or unverified; do not blur those states.


## 2026-12-23 UI pass — verified
- Additive Dark Emerald Frutiger Aero / Y2K theme applied to Creator Studio.
- Mobile navigation adds collapsible Outliner and Inspector overlays plus a Content / Blueprints bottom shelf.
- The Content Browser and Blueprint graph are labeled as not connected / not implemented; no fake functionality is exposed.
- PlayCanvas editor core, existing scene state, mascots, map and first-person view are preserved.
- Actual engine stack is PlayCanvas/Vite for the Creator Studio and Godot 4.4.1 for the separate game. Unreal/Lumen/Blueprint/APK features remain future architecture work.
- Web build/deploy #51271556848 succeeded for code commit `82d1a1cc62a50700fb499b3459c12ac50fc08bef`; 16/16 tests passed, syntax checks passed, Vite production build passed, Godot import/startup and web export passed, Pages deployment reported success.
- Godot validation #51271454550 succeeded on `e490a634f439aa755850a1eb22883720193a54df`.
- Published Creator Studio: https://kaliwong800.github.io/GGame_creations_repository1/
- Published playable world: https://kaliwong800.github.io/GGame_creations_repository1/game/
- Vite still warns the PlayCanvas bundle exceeds 500 kB (about 1.25 MB minified); optimization and physical Android performance testing remain open.


## 2026-12-23 follow-up audit — deployed and CI-verified
- Build #26 remains a protected fallback save point only. Normal work continues from the current `build-26-improvements` branch; do not roll back unless a later change breaks the project.
- Fixed the duplicated browser title from `gore_island Studio Studio` to `Apotheosis of the Phlegethon Studio`.
- Strengthened `.github/workflows/gore-island-web.yml` to assert the built output contains the corrected title, mobile shelf JS/CSS, and mascot markup before deployment.
- Successful build/deploy: [Actions run #51272602625](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51272602625), commit `5ccc69da07cca1862ecb43035c5664da976d6a39`. Godot import/startup and web export passed; all 16 Node tests passed; Vite production build passed; built-output assertions passed; Pages artifact uploaded; deployment reported success.
- Deployment output confirmed the Pages URL: https://kaliwong800.github.io/GGame_creations_repository1/ . Playable Godot build is published under /game/.
- The preview was deployed successfully, but this session's browser viewer could not render the external GitHub Pages URLs; visual appearance on the live page is therefore not independently confirmed in-browser here.
- Remaining known warning: PlayCanvas JS bundle is about 1.25 MB minified (333.78 kB gzip); physical Android performance and visual QA remain unverified.


## First-person runtime integration — 2026-12-23
The FIRST-PERSON tab is connected to the actual Godot 4.4.1 island web export at `./game/index.html`. The prior tab only moved the PlayCanvas editor canvas (default starter ground/cube) and was not the game runtime. The editor scene and playable game remain separate authoring/runtime systems, but the inspection tab now displays the playable runtime. Deployment assertions verify the iframe markup and target path in the generated Creator Studio HTML.


First-person integration verification: Actions run #51273223824 succeeded and published the Creator Studio with the iframe target `./game/index.html`. The direct playable game export is deployed at `/game/`. Browser-viewer visual inspection of the external Pages URL remains unavailable; deployment and built-output assertions are confirmed.


## 2026-12-23 — On-demand tabs and mobile render optimization
- FIRST-PERSON game iframe has no initial `src`; it loads the Godot export only while selected and removes `src` on exit.
- Creator PlayCanvas app stops while Map/First-Person tabs are open and while the browser document is hidden; it resumes only when Creator is active.
- World camera far plane reduced from 360m to 150m; fog blends from 52m to 145m. City shells, windows, foliage, shrubs, grass and street batches have shorter visibility ranges; camera frustum culling avoids drawing geometry outside the viewing direction.
- Distant zombies stop moving beyond 60m.
- 60 FPS is a target, not a guarantee across unknown mobile devices. These changes reduce rendering/simulation work but require device profiling for measured FPS claims.
- The world remains instantiated at startup; visibility/frustum culling reduces what is drawn, but this is not yet asynchronous asset streaming.


## 2026-12-23 — First-Person runtime pinning and scene refresh
- The embedded First-Person view now loads the genuine Godot 4.4.1 Web export from the same GitHub Pages deployment, using a commit-addressed snapshot at `/game/builds/<commit>/` rather than a stale or separately simulated viewport.
- The Pages workflow publishes the same exact Godot export both at the stable direct-play URL `/game/` and at the immutable build snapshot path; the Creator Studio reads its deployed `build-info.json` commit and embeds that matching snapshot.
- Leaving First-Person and returning to it re-syncs the current supported Creator scene payload and reloads the matching Godot snapshot, so edits made in Creator are applied on the next entry instead of leaving an old runtime scene alive.
- Browser smoke coverage verifies the iframe URL is pinned to the deployed commit and samples the composited Godot canvas for visible world pixels, not merely a non-black WebGL context.
- This update is isolated on `build-26-improvements`; protected Build #26 remains untouched. Awaiting CI and live deployment verification before declaring the replacement complete.
