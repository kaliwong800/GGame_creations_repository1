# gore_island — Canonical Project State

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
- These changes remain pending CI and live visual verification until the branch workflow completes successfully.

## Project structure
- Root `index.html` + `src/`: mobile-first gore_island Creator Studio using PlayCanvas, local project storage, hierarchy, transform tools, GLB import, undo/redo, world map and first-person inspection.
- `project.godot` + `scripts/` + `shaders/`: Godot 4.4.1 playable five-island survival-world prototype.
- `preview/index.html`: older standalone browser prototype; not the canonical Creator Studio entry point.
- Public live URLs after a successful combined Pages deployment:
  - Creator Studio: https://kaliwong800.github.io/GGame_creations_repository1/
  - Playable Godot world: https://kaliwong800.github.io/GGame_creations_repository1/game/

## Known limitations — do not mark complete without implementation and verification
- The Creator Studio scene editor is not yet wired to author the Godot runtime world directly; its local PlayCanvas scene and Godot game are separate.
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
