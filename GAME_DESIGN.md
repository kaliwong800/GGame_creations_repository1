# Islandfall: Undead Shores — Game Direction

## Core concept
A persistent-feeling, third-person zombie-survival MMO set across a chain of explorable islands. The first playable slice is one compact island with a dense futuristic city, shoreline, hostile infected, and a player controller. Additional islands become streamed zones rather than one enormous always-loaded scene.

## Visual target
- Realistic PBR materials, strong environmental lighting, atmospheric depth, detailed silhouettes and authored set dressing.
- Futuristic city skyline with towers of varied heights, districts, roof access, and readable landmarks.
- Visual quality scales by device tier. Use baked/static lighting where possible, selective real-time shadows, reflection probes, material reuse, mesh LOD and HLOD.
- Ray tracing is not a baseline mobile feature. Use rasterized lighting and screen-space/probe-based reflections; reserve hardware ray tracing for a future optional high-end path if the target device supports it.

## Mobile performance rules
- Initial target: stable 60 FPS on the defined minimum supported device; 90/100 FPS is a device-dependent high-refresh target, never a universal guarantee.
- Frame-time budgets: 16.67 ms at 60 FPS, 11.11 ms at 90 FPS, 10 ms at 100 FPS.
- Stream island sectors and interiors; do not keep every island, building interior, NPC, and zombie active.
- Use automatic mesh LOD, HLOD visibility ranges, frustum culling, occlusion culling in dense districts, instancing, texture atlases, pooled effects, and capped active AI.
- Profile on physical Android devices at the lowest supported tier before claiming performance.

## Multiplayer architecture (planned)
- Server-authoritative movement, inventory, combat, loot, persistence, and anti-cheat validation.
- Interest management: replicate only nearby players, infected, and relevant world events.
- Zone/island servers with handoff at docks/transport points; database-backed character and world state.
- The current repository does not yet contain backend services or real online multiplayer. Those are later milestones after the offline vertical slice is validated.

## First playable slice
- Third-person movement and camera.
- A small island with ocean, terrain, and a skyline of varied-height towers.
- Basic infected that pursue the player.
- Mobile renderer defaults and a low-cost material/geometry baseline.
- Next: touch controls, interaction/combat, inventory, resource gathering, streamed zones, art assets, and server architecture.
