# gore_island — Game Direction

## Premise and campaign
The player is a local from a quiet suburban/farm town. Reports of strange tech-zombie attacks begin reaching the town. A plane has crashed in the swamp region; the wreck is tied to the infection. The swamp becomes the overloaded zombie spawn zone, and the outbreak spreads outward toward the central futuristic city. The campaign starts in the player's hometown, follows clues and missing locals to the crash site, then pushes back against the infected areas as the city comes under threat. Reveal the mystery gradually rather than explaining everything immediately.

## World map: five-island archipelago
One large central island is surrounded by four outer islands placed in the diagonal corners. Coastlines are organic, irregular, lobed and splat-like—not circles, squares or rectangles. Broad water channels and inlets separate the landmasses, while their silhouettes read as one connected archipelago.

- **Middle — Central City:** largest island; futuristic skyline, civic districts and the main campaign destination.
- **Top-left — Farm Town:** player's hometown; modest homes, farm plots, roads and rural landmarks. Campaign starting point.
- **Top-right — Future City:** a separate, highly futuristic urban island with its own skyline and identity.
- **Bottom-right — Crash Marsh:** dark pools, reeds, muddy channels, fog and the crashed aircraft. Outbreak origin and highest zombie density.
- **Bottom-left — Dragon Island (locked):** reserve its position only. Theme, inhabitants and even whether it involves a dragon remain undecided.

## Art direction
- **Cities/interiors:** Frutiger Aero-inspired bright white architecture, large glass panels, aqua/cyan water accents, soft daylight, reflective surfaces, indoor plants and furnished navigable interiors.
- **Farm Town:** dusty yellow-green / sun-bleached olive palette, quiet rural roads, homes and agricultural plots.
- **Crash Marsh:** dark water, reeds, mud, haze and wreckage; strongest visual contamination.
- **NPCs:** survivors eventually need schedules, dialogue, needs, factions, quests and trading; current prototype behavior is limited.

## Mobile rendering
Use realistic PBR materials and atmospheric depth with mobile-friendly rasterized rendering. The current browser/mobile build uses Godot's Compatibility renderer. Hardware ray tracing is not the mobile baseline. Prefer baked/static lighting, selective shadows, reflection probes, mesh LOD/HLOD, occlusion culling, instancing, texture atlases and streamed sectors. Target 60 FPS baseline; 90–100 FPS depends on device and requires real-device profiling.

## MMO architecture and status
The intended game is an online persistent-world survival MMO with server-authoritative combat, inventory, loot, persistence, anti-cheat, proximity replication, zone servers and island handoff. Online infrastructure is not implemented yet. The current repository remains an early Godot prototype with a published Godot Web preview; online MMO infrastructure is not implemented.

## Performance rules
- Frame budgets: 16.67 ms at 60 FPS, 11.11 ms at 90 FPS, 10 ms at 100 FPS.
- Stream island sectors/interiors; sleep distant AI and unload unseen interiors.
- The swamp horde must eventually use distance-based spawning, pooling and AI caps rather than keeping every zombie active.
- Test minimum-tier Android devices before promising frame rates.


## Current procedural world geometry pass
- The four corner islands now use a consistent footprint of approximately 75% of the central island's footprint, while preserving their diagonal positions and the reserved Dragon Island theme.
- Island landforms use layered polar terrain rings, irregular lobed shorelines, rolling elevation, tapered coastal cliffs and instanced shoreline rocks rather than flat polygon plates.
- Main city structures and farm/marsh props use chamfered beveled meshes; crop leaves use soft instanced geometry to reduce the primitive-block appearance.
- City facades receive chunked MultiMesh batches of tinted glass windows with distance-based visibility. Building silhouettes now include podiums, roof setbacks, facade piers and roof rails with shorter visibility ranges for secondary detail.
- Farm foliage is grouped into 36m spatial chunks with separate instanced trunks, branches, layered canopy, distant silhouettes, shrubs and ground cover. Near foliage fades out by distance and simplified distant silhouettes extend the forest edge without keeping every close-up mesh visible.
- The existing editor overlay is intentionally unchanged by this game-world pass.
- This is still procedural placeholder geometry, not a replacement for final licensed AAA environment and character assets. The Godot headless import/startup workflow must pass before this pass is considered validated.


## gore_island implementation audit
- The main scene loads `scripts/archipelago.gd`; the five-island archipelago is the active world. The unused single-island scaffold was removed.
- Island terrain and land bridges have concave mesh collision. Buildings, farmhouse roof sections, silo and solid box props have matching collision.
- First-person input supports desktop mouse/keyboard and mobile virtual joystick, drag-look, sprint and jump. Holding Space no longer causes automatic repeated jumps after landing.
- The invalid pine mesh class was replaced with a valid cylinder-based tree mesh. Strict CI checks now fail on GDScript parse/load errors.
- Latest deployed web build source: `77644afa507ee11a3f26de7a650f3be56c0568f3`; build/deploy run #22 passed, and Godot validation run #30 passed.
- Live preview: https://kaliwong800.github.io/GGame_creations_repository1/
- Still requiring physical-device verification: actual Android touch feel, bridge-to-shore traversal, terrain walkability and frame time. Chunk visibility ranges and the 650m camera far plane are code-level performance controls, not proof of a specific FPS. First-person weapon arms, combat and online MMO services remain future work. Bluetooth controller input now maps both sticks, jump and sprint.


## Visual quality and rendering revision — 2026-12-22
- Added procedural world-surface, foliage and animated water shaders. They introduce multi-scale color/weathering variation, roughness variation, subtle leaf movement and animated water shading without external texture downloads.
- Replaced perfect sphere tree crowns and shrub clumps with irregular lobed meshes; replaced grass blobs with crossed blade geometry. Existing 36 m foliage batches remain independently distance-culled. Close canopy is visible to 115 m, distant canopy impostors to 260 m, undergrowth to 95 m and ground cover to 42 m.
- City shells now use tapered, offset, chamfered architectural profiles; facades gain floor bands, corner piers, setbacks, balconies and rooftop mechanical details. Window batches are generated on all four sides and grouped into 42 m spatial chunks.
- Farmhouse models gain porch supports, framed windows, exposed timber, foundation, chimney and steps. Decorative details no longer each create a separate physics collider.
- Marsh pools use irregular animated water surfaces, reeds use instanced blade meshes, and the plane wreck now has a cylindrical fuselage, separated wing fragments and engine nacelles.
- The first-person camera far plane is 360 m. Foliage detail tiers are shorter, building detail ranges are capped, and the sun shadow distance is limited to 105 m. This is a visibility/performance budget, not a measured FPS guarantee.
- Zombie placeholders now use separate torso, chest, head, jaw, arms, legs and eyes; distant zombies stop active pursuit beyond 90 m.
- Reference research: Godot's official mesh-LOD/occlusion demo and performance guidance, Foliage3D's quad-tree chunk/LOD approach, and the MIT-licensed Godot Building Generator. These were used as design references; incompatible GDExtensions/editor plugins were not blindly copied into the Godot 4.4.1 Web project.
- Still not AAA-complete: there are no production-quality scanned/hand-authored GLB tree, house, vehicle, character or prop packs, no authored PBR texture sets, no detailed character rigs/animations, and no on-device Android profiling in this pass. The current work removes the worst primitive silhouettes using procedural geometry and shaders while keeping the web/mobile export dependency-free.
