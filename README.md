# gore_island: Undead Shores

A mobile-first 3D zombie-survival island MMO prototype built with Godot 4.

## Current status
The repository now contains the first Godot project and a basic offline vertical-slice scaffold:
- Mobile renderer configuration.
- Procedurally generated starter island and ocean.
- Futuristic skyline with varied-height towers.
- Third-person keyboard/mouse movement and camera.
- Basic pursuing infected.
- Performance and multiplayer direction in [GAME_DESIGN.md](GAME_DESIGN.md).

This is an early prototype scaffold, not a finished game or an online MMO. It has not yet been run or profiled on a physical Android device. The 60 FPS baseline and 90–100 FPS high-refresh goal must be measured on named target phones before they can be promised.

## Open the project
Open this repository in Godot 4.4 or newer and import the folder containing `project.godot`. The main scene is `scenes/world.tscn`.

Desktop prototype controls: WASD/arrow keys to move, mouse to look, Space to jump, Escape to release the mouse.

## Visual and performance approach
The mobile renderer is selected by default. The project is designed around PBR materials, selective shadows, LOD/HLOD, sector streaming, instancing and limited active AI. Hardware ray tracing is not enabled as a default mobile feature; use rasterized lighting and reflection probes for a more reliable frame budget.

## Free reference assets
- [Poly Haven](https://polyhaven.com/) — CC0 HDRIs, PBR textures and models.
- [Quaternius](https://quaternius.com/) — free game-ready packs; check each pack's included license.
- [Godot 3D performance guide](https://docs.godotengine.org/en/stable/tutorials/performance/optimizing_3d_performance.html).
- [Android Game Development Kit](https://developer.android.com/games/agdk/get-agdk) — profiling and frame-pacing tools.

## Important next milestones
1. Validate/import the project in Godot and fix any engine-version issues.
2. Add mobile touch controls and a proper HUD.
3. Replace placeholder geometry with optimized, licensed environment/character assets.
4. Add combat, loot, crafting, survival needs and persistence.
5. Build island streaming and a server-authoritative multiplayer backend.
6. Profile on real Android devices and tune per-device graphics tiers.
