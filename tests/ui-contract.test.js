import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Build 46 presents one four-tab Creator, Map, First-Person and Play Game workspace',()=>{
 const html=read('../index.html'),main=read('../src/main.js');
 for(const view of ['creator','map','inspect','game'])assert.ok(html.includes('data-view="'+view+'"'));
 for(const id of ['creatorView','mapView','inspectView','gameView','worldMap','gameFrame'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(main,/function switchView\(view\)/);
 assert.ok(main.includes("activeView='creator',mapReturnView='creator'"));
 assert.ok(main.includes("const gameScreen=view==='inspect'||view==='game'"));
 assert.ok(main.includes("$('#gameView').hidden=!gameScreen"));
 assert.match(main,/switchView\(mapReturnView\)/);
});

test('the game minimap opens the full live map and preserves the previous tab on return',()=>{
 const html=read('../index.html'),main=read('../src/main.js');
 assert.ok(html.includes('id="gameMiniMapButton"'));
 assert.ok(html.includes('id="gameMiniMap"'));
 assert.ok(main.includes("$('#gameMiniMapButton').addEventListener('click',()=>switchView('map'))"));
 assert.ok(main.includes("$('#mapClose').addEventListener('click',()=>switchView(mapReturnView))"));
 assert.ok(main.includes("new GoreIslandMap($('#worldMap'),$('#miniMap'),viewport,$('#gameMiniMap'))"));
});

test('the live map reflects the actual five-island world and player location',()=>{
 const map=read('../src/map.js'),main=read('../src/main.js'),world=read('../scripts/archipelago.gd');
 for(const label of ['FARM TOWN','FUTURE CITY','RESERVED ISLAND','CRASH MARSH'])assert.ok(map.includes(label));
 assert.match(map,/setPlayerPosition\(x,z,yaw\)/);
 assert.match(map,/drawPlayer/);
 assert.ok(main.includes("d?.type!=='gore_island_player'"));
 assert.ok(world.includes('land_bridge(Vector3.ZERO, FARM'));
 assert.equal((world.match(/land_bridge\(Vector3\.ZERO,/g)||[]).length,4);
 assert.ok(world.includes('blob("FarmTownIsland", FARM, 122, 94'));
 assert.match(world,/land_bridge\(Vector3\.ZERO, FARM, 68\.0\)/);
 assert.match(world,/segment_count := 6/);
});

test('the embedded game reports its position to the parent minimap',()=>{
 const player=read('../scripts/player.gd');
 assert.match(player,/func _process\(delta: float\)/);
 assert.match(player,/OS\.has_feature\("web"\)/);
 assert.match(player,/JavaScriptBridge\.eval/);
 assert.match(player,/gore_island_player/);
});

test('first-person play includes camera, mobile look, movement pad and weapon actions',()=>{
 const player=read('../scripts/player.gd');
 assert.match(player,/camera\.current = true/);
 assert.match(player,/InputEventScreenDrag/);
 assert.match(player,/var pad := GridContainer\.new\(\)/);
 assert.match(player,/move_forward/);
 assert.match(player,/USE \/ DOOR/);
 assert.match(player,/KNIFE/);
 assert.match(player,/PISTOL/);
 assert.match(player,/JOY_BUTTON_X/);
 assert.match(player,/JOY_BUTTON_A/);
});

test('farm starter contains the white farmhouse, antique dressing, two sliding barns and crop rows',()=>{
 const world=read('../scripts/archipelago.gd'),prefabs=read('../src/prefabs.js');
 assert.match(world,/func farmhouse\(pos: Vector3\)/);
 assert.match(world,/Antique wall-mounted rifle/);
 assert.match(world,/Triangular flag mounted inside/);
 assert.equal((world.match(/barn\(FARM \+ Vector3/g)||[]).length,2);
 assert.match(world,/func _toggle_nearest_barn/);
 assert.match(world,/left\.position\.x = move_toward/);
 assert.match(world,/func cornfield\(/);
 assert.match(prefabs,/Antique rifle wooden stock/);
 assert.match(prefabs,/Triangular American flag/);
});

test('enemy tiers are populated from farm walkers to bridge mutants and level-15 tech zombies',()=>{
 const world=read('../scripts/archipelago.gd'),mutant=read('../scripts/mutated_zombie.gd'),tech=read('../scripts/tech_zombie.gd');
 const marsh=world.slice(world.indexOf('func crash_marsh'),world.indexOf('func house'));
 assert.match(world,/FarmWalker_%02d/);
 assert.match(world,/BridgeMutant_%02d/);
 assert.match(world,/TechZombie_Level15_%02d/);
 assert.match(marsh,/MarshHorde_%02d/);
 assert.match(mutant,/@export var max_health := 135/);
 assert.match(tech,/@export var level := 15/);
});

test('the Creator retains editable prefabs, PBR, terrain and foliage tools',()=>{
 const html=read('../index.html'),main=read('../src/main.js'),viewport=read('../src/viewport.js'),doc=read('../src/document.js');
 for(const item of ['farmhouse','barn','silo','pine','cornfield','windmill','tower','wreck'])assert.ok(html.includes('data-prefab="'+item+'"'));
 assert.ok(html.includes('id="entityRoughness"')&&html.includes('id="entityMetalness"'));
 assert.ok(html.includes('data-mode="sculpt"')&&html.includes('data-mode="foliage"'));
 assert.match(viewport,/paintFoliageAt/);
 assert.match(doc,/sculptTerrain/);
 assert.match(main,/GoreIslandCreatorProject/);
});

test('tag players are smooth, small and constrained to the header safe area behind text',()=>{
 const main=read('../src/main.js'),css=read('../src/style.css');
 assert.match(main,/const forwardGap=\(\)=>/);
 assert.match(main,/tagger=runner;runner=oldTagger;direction\*=-1/);
 assert.match(main,/classList\.toggle\('is-chasing',i===tagger\)/);
 assert.match(main,/classList\.toggle\('is-fleeing',i===runner\)/);
 assert.match(main,/const a=top\.getBoundingClientRect\(\)/);
 assert.match(main,/midY=a\.top\+a\.height\*\.5/);
 assert.ok(css.includes('.aero-mascot-layer{z-index:2}'));
 assert.ok(css.includes('.topbar>*,.main-menu>*{position:relative;z-index:4}'));
 assert.ok(css.includes('width:clamp(22px,2.55vw,31px)'));
 assert.ok(css.includes('shape-rendering:geometricPrecision'));
});

test('the Play Game minimap uses Frutiger Aero glass and remains in the top-right HUD',()=>{
 const css=read('../src/style.css');
 assert.match(css,/\.game-mini-map\{position:absolute;z-index:6;top:12px;right:12px/);
 assert.match(css,/backdrop-filter:blur\(16px\) saturate\(1\.35\)/);
 assert.match(css,/\.game-mini-map canvas/);
 assert.match(css,/@media\(max-width:700px\)\{\.game-mini-map/);
});

test('project import/export and the integrated Godot web build remain wired',()=>{
 const main=read('../src/main.js'),workflow=read('../.github/workflows/pages.yml'),preset=read('../export_presets.cfg');
 assert.match(main,/a\.download='gore_island-project\.json'/);
 assert.match(main,/GoreIslandCreatorProject/);
 assert.match(preset,/name="Web"/);
 assert.match(workflow,/npm run check/);
 assert.match(workflow,/npm test/);
 assert.match(workflow,/npm run build/);
 assert.match(workflow,/--export-release "Web" build\/site\/game\/index\.html/);
});

test('four top tabs have distinct creator, map, first-person and immersive game modes',()=>{
 const html=read('../index.html'),main=read('../src/main.js'),css=read('../src/style.css');
 for(const view of ['creator','map','inspect','game'])assert.match(html,new RegExp('data-view="'+view+'"'));
 assert.match(main,/dataset\.mode=view==='game'\?'play':'first-person'/);
 assert.match(main,/mapReturnView=activeView/);
 assert.match(main,/gameMiniMapButton/);
 assert.match(css,/\.game-view\[data-mode="play"\] \.game-head\{display:none\}/);
});
test('tag players stay in the unused header gap and hide when the gap is too narrow',()=>{
 const main=read('../src/main.js');
 assert.match(main,/brand\.right\+14/);
 assert.match(main,/actions\.left-14/);
 assert.match(main,/R-L<54/);
});
test('playable screen keeps a clickable live minimap above the embedded game',()=>{
 const html=read('../index.html'),main=read('../src/main.js');
 assert.match(html,/id="gameMiniMap"/);
 assert.match(html,/id="gameMiniMapButton"/);
 assert.match(html,/id="gameFrame"/);
 assert.match(main,/map\?\.setPlayerPosition\(d\.x,d\.z,d\.yaw\)/);
});

test('tag mascots fall back to the empty footer lane on narrow mobile headers',()=>{
 const main=read('../src/main.js');
 assert.match(main,/tools\.right\+10/);
 assert.match(main,/status\.left-10/);
 assert.match(main,/resize\.observe\(bottom\)/);
});

test('footer fallback keeps the tag-player lane behind footer controls and labels',()=>{
 const css=read('../src/style.css');
 assert.match(css,/\.bottom-bar\{position:relative;z-index:auto\}/);
 assert.match(css,/\.bottom-bar>\*\{position:relative;z-index:4\}/);
});

test('live map farm footprint matches the expanded playable island',()=>{
 const map=read('../src/map.js'),world=read('../scripts/archipelago.gd');
 assert.match(map,/this\.blob\(c,-145\*s,-125\*s,122\*s,94\*s/);
 assert.match(world,/blob\("FarmTownIsland", FARM, 122, 94, 2\)/);
});
