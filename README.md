# Apotheosis of the Phlegethon

A mobile-first Souls-type action RPG and its PlayCanvas/Godot Creator Studio.

## Current game direction

The previous zombie-survival island prototype has been retired. The active game begins on Floor One: the Kingdom, a separate castle room. Floor Two: Hell is locked until a later Witch's curse cutscene. Only after that story event will the player awaken among demon ruins above lava beneath a towering black-tourmaline-like volcanic formation. The two floors must never overlap, and only one room may load at a time.

The opening is intended to reveal a stitched-together protagonist with a backward-facing head and blue-flame eyes. A short fourth-wall tutorial moment introduces the player before exploration begins. A rusty sword and inexpensive armor are later discoveries, not starting equipment.

## Current playable foundation

- Godot 4.4.1 runtime; PlayCanvas/Vite Creator Studio.
- Floor One: Kingdom is the current start room; the player must remain there through initial load and Creator hydration.
- Floor Two: Hell is story-locked by the Witch's curse; direct URLs or stale saved state must not bypass the gate.
- Kingdom and Hell are independently loaded rooms and must never overlap.
- No mobs or enemies are spawned. NPC/combat systems are intentionally deferred.
- Creator scene synchronization uses an Apotheosis-specific payload, IndexedDB database and service-worker endpoints so old Islandfall/Gore Island saves cannot silently hydrate into the new world.
- The Creator opening scene must match the current Kingdom castle room; Hell's ruin layout is reserved for the later unlocked floor.

## Retired content

The five-island archipelago, farm town, futuristic city, crash marsh, crashed aircraft, land bridges and zombie horde are not part of the current game. Their runtime generation functions and zombie actor script have been removed. The obsolete standalone Islandfall browser prototype and zombie-survival generators have also been retired. The Kingdom castle is part of the current opening.

Build #26 is historical source lineage only. It contains the retired zombie map and must not be restored as a playable rollback. If a rollback is ever required, reapply the Kingdom-first story gate and current floor separation before publishing.

## Build and verification

- Godot import, GDScript validation and Web export are required.
- JavaScript syntax checks, automated tests and Vite production build are required.
- Browser smoke tests must verify godotWorldReady, a completed first frame, visible pixels and the absence of legacy scene objects.
- CI success confirms automated checks only. It does not prove final visual quality, physical Android performance, controller feel or a completed Souls combat loop.
- Do not claim the live preview is fixed until the current Pages deployment and embedded First-Person view are verified.

## Live project

Creator Studio: https://kaliwong800.github.io/GGame_creations_repository1/

Playable Godot runtime: https://kaliwong800.github.io/GGame_creations_repository1/game/
