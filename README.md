# gore_island

A mobile-first 3D zombie-survival island prototype built with Godot 4.

## Current verified project state
- Five procedural islands: central city, farm starter island, future city, reserved/locked south-west island, and crash marsh.
- Irregular lobed shorelines, rolling terrain, tapered cliff skirts and instanced shoreline rocks.
- Four broad, organic land bridges with generated collision connecting the outer islands to the central island.
- Farm starter area includes homes, crop rows, a silo, dense instanced woodland, shrubs and ground cover.
- Futuristic city includes varied-height buildings and instanced glass facade windows.
- First-person keyboard/mouse controls plus mobile touch joystick, drag-to-look, sprint and jump HUD.
- Jump is edge-triggered; farmhouse roofs, silo, buildings, box props, islands and land bridges have collision.
- Mobile-compatible Godot Web export is deployed and the current browser build is live.

## Current limitations
This remains a procedural prototype, not a finished MMO or AAA-quality world. The live browser build is available below. Physical Android visual/performance testing is still outstanding; Bluetooth controller mapping, first-person weapon arms/models, combat and online multiplayer remain unimplemented. Headless validation cannot prove on-device frame rate or final visual quality.

## Live browser build
[Open the current gore_island island](https://kaliwong800.github.io/GGame_creations_repository1/). The deployed Godot Web export includes the five-island world and mobile touch controls. Current deployed source commit: `1cd46ee7`; successful build/deploy run: [#6](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51065580720).

## Controls
Desktop: WASD/arrow keys move, mouse looks, Shift sprints, Space jumps, Escape releases the mouse, and clicking recaptures it. Mobile: left virtual joystick moves, drag on the right side looks, and on-screen RUN/JUMP controls are provided.

## Performance direction
Use mobile-friendly rasterized rendering, instancing, selective shadows and streamed sectors. Hardware ray tracing is not enabled. A 60 FPS baseline must be measured on target Android devices before it can be promised.
