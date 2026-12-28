import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const world=read('scripts/phlegethon_world.gd'),main=read('src/main.js'),kingdom=read('src/kingdom-opening.js'),opening=read('src/phlegethon-opening.js'),map=read('src/MapRenderer.js'),sync=read('src/game-sync.js'),store=read('src/store.js'),worker=read('public/sw.js'),html=read('index.html');
const checks=[
 ['Godot runtime creates only the Phlegethon prologue',()=>{assert.match(world,/PhlegethonPrologueWorld/);assert.match(world,/func _build_phlegethon_prologue/);assert.match(world,/ObsidianDemonRuins/);assert.match(world,/hostile_npcs=0/);assert.match(world,/player.position = PHLEGETHON_SPAWN \+ Vector3.UP \* 2.0/);assert.doesNotMatch(world,/PHLEGETHON_SPAWN \* WORLD_SCALE/);assert.match(world,/PhlegethonStarterGeometry/);assert.match(world,/starter_geometry\.free\(\)/);}],
 ['legacy island and zombie generation is absent',()=>{for(const token of ['func archipelago(','func farm_town(','func future_city(','func crash_marsh(','MarshHorde','ZOMBIE_SCRIPT','CrashMarshIsland','FarmTownIsland','FutureCityIsland','DragonIsland'])assert.ok(!world.includes(token),token+' must not return');}],
 ['Creator starts in the fully dressed Kingdom throne room',()=>{assert.match(main,/buildKingdomOpeningScene/);assert.match(main,/kingdom-throne-room-floor-one-v1/);assert.match(kingdom,/Great doorway/);assert.match(kingdom,/Royal crimson runner/);assert.match(kingdom,/Throne high carved back/);assert.match(kingdom,/Gothic window/);assert.match(kingdom,/Chandelier/);assert.match(opening,/Black-tourmaline spire/);assert.match(opening,/Obsidian ruin platform/);}],
 ['World Map base and minimap render Phlegethon rather than the old archipelago',()=>{assert.match(map,/drawPhlegethon/);assert.match(map,/PHLEGETHON · OBSIDIAN RUINS/);assert.doesNotMatch(map,/drawArchipelago|drawIsland|drawBridge|CENTRAL CITY|CRASH MARSH|FARM \/ SUBURBAN/);}],
 ['scene storage and service-worker routes are isolated',()=>{assert.match(store,/apotheosis-creator-local/);assert.match(worker,/apotheosis-creator-local/);assert.match(worker,/__apotheosis_scene/);assert.match(worker,/__apotheosis_asset/);assert.match(sync,/ApotheosisCreatorScene/);assert.match(world,/ApotheosisCreatorScene/);}],
 ['no retired prototype storage keys are used by the active app',()=>{for(const source of [main,map,world,worker,store])assert.doesNotMatch(source,/gore_island_|GoreIsland|islandfall-creator-local|__gore_scene/);}],
 ['map editor uses volcanic and ruin region vocabulary',()=>{assert.match(html,/Demon ruins/);assert.match(html,/Lava basin/);assert.match(html,/Volcanic wasteland/);assert.match(html,/Obsidian spires/);}],
 ['no automatic mobs are instantiated',()=>{assert.doesNotMatch(world,/zombie_count|MarshHorde|ZOMBIE_SCRIPT/);}],
 ['mobile scene handoff remains wired',()=>{assert.match(html,/playableIslandFrame/);assert.match(main,/syncToGame\(true\)/);assert.match(world,/JavaScriptBridge\.create_callback\(_on_creator_scene_fetch_completed\)/);}],
 ['Godot render readiness is measured after an actual frame',()=>{assert.match(world,/RenderingServer\.frame_post_draw\.connect\(_on_first_frame_post_draw, CONNECT_ONE_SHOT\)/);assert.match(world,/godotFirstFrameDrawn = 'true'/);}]
];
for(const [name,run] of checks){run();console.log('PASS '+name);}
console.log(checks.length+' Kingdom/Hell transition checks passed.');
