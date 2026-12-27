# Apotheosis of the Phlegethon — Game Direction

## Premise

A witch curses the protagonist. The player awakens in Hell on the remains of demon architecture above a vast lava basin. A towering, black-tourmaline-like volcanic formation dominates the horizon. The game is a Souls-type action RPG focused on deliberate exploration, dangerous encounters, weighty combat, environmental storytelling and discovery.

The protagonist is stitched together and visibly unnatural, with a head facing backward and blue-flame eyes. The opening tutorial includes a brief fourth-wall moment in which the eyes turn toward the third-person camera. The player later discovers a rusty sword and cheap armor; these are not equipped at the start.

## Opening environment

- One continuous volcanic ruin platform above lava; no archipelago or separate zombie-survival islands.
- Black basalt and obsidian masonry, broken demon pillars, collapsed lintels and fractured stairs.
- A tall, near-black volcanic spire resembling black tourmaline.
- Lava glow, ember fissures, deep red-black atmosphere and restrained distance haze.
- The opening should feel ancient, hostile and monumental rather than modern, suburban or urban.

## Current implementation

The Godot runtime now generates the Phlegethon prologue platform, lava basin, spire, broken pillars, ruin walls, basalt teeth and ember fissures. The player and camera spawn on the platform. No enemies or mobs are currently spawned. The Creator Studio opening scene contains a corresponding editable ruin layout.

The world is a foundation pass, not a finished level. The witch, stitched protagonist model, backward head, blue-flame eye effects, fourth-wall cutscene, sword, armor, detailed traversal route, boss encounters, combat, stamina, checkpoints, inventory and progression remain to be built and tested.

## Production constraints

- Mobile-first performance with scalable geometry, materials, shadows, visibility ranges and texture budgets.
- Avoid unnecessary enemy simulation until the environment and player controller are stable.
- Keep Creator Studio and Godot runtime synchronized through the versioned Apotheosis scene payload.
- Isolate current game data from retired Islandfall/Gore Island IndexedDB and localStorage keys.
- Verify browser rendering and target Android hardware rather than treating successful compilation as visual or performance proof.

## Retired direction

The former zombie-survival concept (farm-town origin, five-island archipelago, futuristic city, crash marsh, plane wreck, infection outbreak and zombie hordes) is cancelled. It is historical repository material only and must not be restored to the active scene.
