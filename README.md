# gore_island

A mobile-first 3D zombie-survival island prototype built with Godot 4.

## Current verified project state
- Five procedural islands: central city, farm starter island, future city, reserved/locked south-west island, and crash marsh.
- Irregular lobed shorelines, rolling terrain, tapered cliff skirts and instanced shoreline rocks.
- Four broad, organic land bridges with generated collision connecting the outer islands to the central island.
- Farm starter area includes homes, crop rows, a silo, dense instanced woodland, shrubs and ground cover.
- Futuristic city includes varied-height buildings and instanced glass facade windows.
- First-person keyboard/mouse controller with body-relative movement, mouse look, sprint and edge-triggered jump.
- Solid box-shaped world props now have matching collision.
- Mobile renderer is selected; performance has not yet been profiled on a physical Android device.

## Current limitations
This remains a procedural prototype, not a finished MMO or AAA-quality world. There is no verified playable web export/live browser preview yet. Touch joystick, drag-to-look, jump and sprint controls are implemented for web/mobile input. Bluetooth controller mapping, weapon arms/models, combat and online multiplayer remain unimplemented. Headless validation does not prove visual quality, collision feel or frame rate on-device.

## Desktop prototype controls
WASD/arrow keys move, mouse looks, Shift sprints, Space jumps, Escape releases the mouse, and clicking recaptures it.

## Performance direction
Use mobile-friendly rasterized rendering, instancing, selective shadows and streamed sectors. Hardware ray tracing is not enabled. A 60 FPS baseline must be measured on target Android devices before it can be promised.
