# Apotheosis of the Phlegethon — Game Direction

## Premise and opening sequence

The game is a Souls-type action RPG focused on deliberate exploration, dangerous encounters, weighty combat, environmental storytelling and discovery. The player begins on Floor One: the Kingdom, a separate castle interior. The witch's curse has not happened at the start of the current build. A later story cutscene will trigger the curse and unlock Floor Two: Hell, where the player awakens among demon ruins above a vast lava basin beneath a towering black-tourmaline-like volcanic formation. Floor One and Floor Two are separate rooms; only the active floor should load.

The protagonist is stitched together and visibly unnatural, with a head facing backward and blue-flame eyes. The opening tutorial includes a brief fourth-wall moment in which the eyes turn toward the third-person camera. The player later discovers a rusty sword and cheap armor; these are not equipped at the start.

## Floor One — The Kingdom (current starting room)

- The opening load must remain in the Kingdom castle interior.
- The player must not be redirected to Hell by URL parameters, saved state or Creator hydration.
- The Witch's curse cutscene is a future progression gate, not part of the current start sequence.
- The castle room and Hell room must remain separate and must never overlap.

## Floor Two — Hell (locked until the Witch's curse)

- One continuous volcanic ruin platform above lava; no archipelago or separate zombie-survival islands.
- Black basalt and obsidian masonry, broken demon pillars, collapsed lintels and fractured stairs.
- A tall, near-black volcanic spire resembling black tourmaline.
- Lava glow, ember fissures, deep red-black atmosphere and restrained distance haze.
- The opening should feel ancient, hostile and monumental rather than modern, suburban or urban.

## Current implementation

The current Godot startup is story-gated to Floor One: Kingdom. Floor Two: Hell remains locked until a future Witch-curse cutscene explicitly unlocks it. The two floors are separate rooms and only one may load at a time. No enemies or mobs are currently spawned. The Creator Studio opening scene must reflect the current Kingdom start room.

The world is a foundation pass, not a finished level. The witch, stitched protagonist model, backward head, blue-flame eye effects, fourth-wall cutscene, sword, armor, detailed traversal route, boss encounters, combat, stamina, checkpoints, inventory and progression remain to be built and tested.

## Production constraints

- Mobile-first performance with scalable geometry, materials, shadows, visibility ranges and texture budgets.
- Avoid unnecessary enemy simulation until the environment and player controller are stable.
- Keep Creator Studio and Godot runtime synchronized through the versioned Apotheosis scene payload.
- Isolate current game data from retired prototype IndexedDB and localStorage keys.
- Keep the Kingdom-to-Hell transition behind the Witch's curse cutscene.
- Verify browser rendering and target Android hardware rather than treating successful compilation as visual or performance proof.

## Retired direction

The former zombie-survival concept (farm-town origin, five-island archipelago, futuristic city, crash marsh, plane wreck, infection outbreak and zombie hordes) is cancelled. It is historical repository material only and must not be restored to the active scene.
