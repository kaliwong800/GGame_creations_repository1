# gore_island

A mobile-first first-person zombie-survival island game with an integrated Creator Studio.

## Current build
- The Creator Studio is the main application entry point; its **PLAY GAME** view embeds the current playable Godot Web export in the builder.
- The five-island world has expanded central and outer landmasses, longer/wider natural land connections, irregular coastlines, and taller, more varied city skylines.
- Farm starter island includes the farmhouse, crops, silo, layered woodland and suburban structures; the crash marsh remains the infection-origin biome.
- The playable game includes keyboard/mouse, mobile touch and gamepad movement. The in-game HUD includes a top-right archipelago minimap with a live player marker and a visible desktop control guide.
- The builder includes a scene editor, outliner, transform tools, map overview, first-person scene inspection and embedded game view.

## Controls
Desktop: click inside the game, WASD/arrow keys move, mouse looks, Shift sprints, Space jumps, Escape releases the mouse; click to recapture. Mobile: left virtual joystick moves, drag on the right side looks, and on-screen RUN/JUMP controls are provided. Gamepad: left stick moves, right stick looks, A/Cross jumps, and left shoulder or left-stick click sprints.

## Verification and limitations
Godot headless import and startup checks, Creator Studio syntax/tests, and production bundling are run in GitHub Actions. These checks do not replace visual inspection on a physical Android device or measured frame-rate profiling. This remains a procedural prototype, not a finished AAA MMO; authored scanned assets, first-person weapon arms, combat and online multiplayer remain outstanding.

## Deployment layout
GitHub Pages serves Creator Studio at the site root and the playable Godot build under `/game/`. The builder's PLAY GAME tab loads that local game build in an embedded frame. The separate GoreCreations AppBuilder review workflow remains a separate project and is not the gore_island Creator Studio.
