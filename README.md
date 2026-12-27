# Apotheosis of the Phlegethon

A mobile-first Souls-type action RPG and its PlayCanvas/Godot Creator Studio.

## Current game direction

The previous zombie-survival island prototype has been retired. The active game is a dark fantasy descent into Phlegethon: the player is cursed by a witch and awakens in Hell among broken demon ruins suspended above lava, beneath a towering black-tourmaline-like volcanic formation.

The opening is intended to reveal a stitched-together protagonist with a backward-facing head and blue-flame eyes. A short fourth-wall tutorial moment introduces the player before exploration begins. A rusty sword and inexpensive armor are later discoveries, not starting equipment.

## Current playable foundation

- Godot 4.4.1 runtime; PlayCanvas/Vite Creator Studio.
- One isolated obsidian ruin platform above an emissive lava basin.
- Black volcanic spire, broken demon pillars, fallen masonry, basalt teeth and ember fissures.
- Player and first-person camera spawn on the new platform.
- No mobs or enemies are spawned. NPC/combat systems are intentionally deferred.
- Creator scene synchronization uses an Apotheosis-specific payload, IndexedDB database and service-worker endpoints so old Islandfall/Gore Island saves cannot silently hydrate into the new world.
- The Creator opening scene is generated from the Phlegethon ruin layout; the map view reflects that same scene rather than a zombie-survival archipelago.

## Retired content

The five-island archipelago, farm town, futuristic city, crash marsh, crashed aircraft, land bridges and zombie horde are not part of the current game. Their runtime generation functions and zombie actor script have been removed. The obsolete standalone Islandfall browser prototype and castle-scene generator have also been retired.

Build #26 is historical source lineage only. It contains the retired zombie map and must not be restored as a playable rollback. If a rollback is ever required, reapply the Phlegethon world transition before publishing.

## Build and verification

- Godot import, GDScript validation and Web export are required.
- JavaScript syntax checks, automated tests and Vite production build are required.
- Browser smoke tests must verify godotWorldReady, a completed first frame, visible pixels and the absence of legacy scene objects.
- CI success confirms automated checks only. It does not prove final visual quality, physical Android performance, controller feel or a completed Souls combat loop.
- Do not claim the live preview is fixed until the current Pages deployment and embedded First-Person view are verified.

## Live project

Creator Studio: https://kaliwong800.github.io/GGame_creations_repository1/

Playable Godot runtime: https://kaliwong800.github.io/GGame_creations_repository1/game/
