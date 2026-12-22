# gore_island

A mobile-first 3D zombie-survival island prototype built with Godot 4.

## Current verified project state
- Five procedural islands: a larger central city, expanded farm starter island, expanded future city, reserved/locked south-west island, and crash marsh. The full island world uses a 3× spatial scale with the outer islands repositioned to preserve distinct shorelines and broad natural land bridges.
- Three-times-expanded five-island world, with higher-resolution organic shorelines, sand shelves, rolling terrain, tapered cliff skirts and instanced shoreline rocks.
- Four broad, organic land bridges with generated collision connecting the outer islands to the central island.
- Farm starter area includes homes, crop rows, a silo, chunked instanced woodland, branches, layered canopy, distant tree silhouettes, shrubs and ground cover.
- Central and future cities include rounded/tapered architectural shells, framed glass windows, entrances, roof plant, street grids, lane markings, sidewalks and civic plazas.
- First-person keyboard/mouse controls plus mobile touch joystick, drag-to-look, sprint and jump HUD.
- Jump is edge-triggered; farmhouse roofs, silo, buildings, box props, islands and land bridges have collision.
- Mobile-compatible Godot Web export is deployed and the current browser build is live. The first-person camera uses a 360m far plane; foliage and city detail use chunk-based visibility ranges.

## Current limitations
This remains a procedural prototype, not a finished MMO or AAA-quality world. The live browser build is available below. Physical Android visual/performance testing is still outstanding; first-person weapon arms/models, combat and online multiplayer remain unimplemented. Headless validation cannot prove on-device frame rate or final visual quality.

## Live browser build
[Open the current gore_island island](https://kaliwong800.github.io/GGame_creations_repository1/). The current playable Godot Web export was built and deployed successfully from source commit `77644afa` in [deployment run #22](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51068166627). Godot 4.4.1 import and world startup passed in [validation run #30](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51068166635).

The latest world-scale pass expands the central and four outer islands, their bridges and biome layouts by 3x while preserving human-scale player movement. It adds higher-resolution shore meshes, a sandy coastal shelf, more shoreline rocks, rounded/tapered city buildings, framed four-sided windows, street grids, sidewalks, lane markings, civic plazas, entrances and roof details. Camera far clip remains 360 m; foliage and detail use separate visibility ranges. This is still procedural prototype art—not final scanned AAA asset packs—and Android frame time has not been measured.

## Controls
Desktop: WASD/arrow keys move, mouse looks, Shift sprints, Space jumps, Escape releases the mouse, and clicking recaptures it. Mobile: left virtual joystick moves, drag on the right side looks, and on-screen RUN/JUMP controls are provided. Bluetooth/gamepad: left stick moves, right stick looks, A/Cross jumps, and left shoulder or left-stick click sprints.

## Performance direction
Use the Godot Compatibility renderer for browser/mobile reach, mobile-friendly rasterization, instancing, spatial chunking, foliage LOD, a 360 m camera far clip and selective shadows. The project uses procedural shader detail to avoid texture downloads and keep the Web build self-contained. Hardware ray tracing is not enabled. A 60 FPS baseline must be measured on target Android devices before it can be promised.
