# Islandfall: Undead Shores — Game Direction

## Core concept
A third-person zombie-survival MMO across a chain of explorable islands. The world contrasts clean, optimistic futuristic civilization with a decaying infected wilderness.

## Art direction
- **City/interiors:** Frutiger Aero-inspired design: bright white architectural shells, large glass panels, aqua/cyan water accents, soft daylight, reflective surfaces, indoor plants and calm civic spaces. Interiors should be fully furnished and navigable, not empty white boxes.
- **Main island exterior:** dusty yellow-green / sun-bleached olive atmosphere with restrained sickly warmth, evoking a harsh outbreak zone.
- **Suburban island:** lower-density homes, roads, gardens, utility structures and quiet residential streets.
- **Marsh island:** dark shallow pools, reeds, muddy ground, fog pockets, dead trees, raised walkways and limited visibility.
- **NPCs:** survivors with schedules, idle/wander behaviors, dialogue, needs, factions and later quest/trading systems. Current prototype NPCs are ambient wanderers, not full simulation.

## Mobile rendering
- Realistic PBR materials, environmental lighting, atmospheric depth and authored silhouettes.
- Device-tier quality: baked/static lighting, selective dynamic shadows, reflection probes, mesh LOD/HLOD, occlusion culling, instancing, texture atlases and streamed sectors.
- Hardware ray tracing is not the baseline mobile renderer; use rasterized lighting and reflection probes.
- 60 FPS baseline target; 90–100 FPS depends on phone hardware. Profile physical devices before making guarantees.

## World layout
- Main island: futuristic city hub and outbreak district.
- Suburban island: residential streets and detached homes.
- Marsh island: swamp, pools, reeds and hazardous traversal.
- Additional islands stream as separate zones.

## NPC and MMO architecture
- Current prototype: local NPC wandering and zombie pursuit.
- Planned: server-authoritative state, inventory, combat, loot, persistence, anti-cheat, proximity replication, zone servers and island handoff.
- Real online MMO infrastructure is not implemented yet.

## Performance rules
- Frame budgets: 16.67 ms at 60 FPS, 11.11 ms at 90 FPS, 10 ms at 100 FPS.
- Stream island sectors/interiors; sleep distant AI and unload unseen interiors.
- Cap active AI, pool effects and scale crowd density.
- Test minimum-tier Android devices before promising frame rates.
