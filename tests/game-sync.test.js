import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildCreatorScenePayload } from '../src/game-sync.js';
import { buildKingdomOpeningScene } from '../src/kingdom-opening.js';
import { buildPhlegethonOpeningScene } from '../src/phlegethon-opening.js';

test('sync preserves primitive transforms, hierarchy and visibility', () => {
  const result = buildCreatorScenePayload([
    {id:'ground',name:'Ground',kind:'plane',parentId:null,position:[0,0,0],rotation:[0,0,0],scale:[12,1,12],color:'#344d3d',visible:true},
    {id:'wall',name:'Wall',kind:'box',parentId:'ground',position:[1,2,3],rotation:[0,45,0],scale:[2,3,1],color:'#ffffff',visible:false}
  ]);
  assert.equal(result.syncedCount,2); assert.equal(result.unsupportedCount,0);
  assert.equal(result.payload.format,'ApotheosisCreatorScene');
  assert.equal(result.payload.entities[1].parentId,'ground');
  assert.deepEqual(result.payload.entities[1].position,[1,2,3]);
  assert.equal(result.payload.entities[1].visible,false);
});

test('sync accepts the shared flame primitive', () => {
  const result = buildCreatorScenePayload([{id:'flame',name:'Flame',kind:'flame',position:[0,1,0],rotation:[0,0,0],scale:[0.4,0.8,0.4],color:'#ff7a24',visible:true}]);
  assert.equal(result.syncedCount,1);
  assert.equal(result.unsupportedCount,0);
  assert.equal(result.payload.entities[0].kind,'flame');
});

test('sync carries complete terrain heightfield data', () => {
  const terrainData={width:128,depth:128,segments:16,revision:3,heights:Array(289).fill(1.25)};
  const result=buildCreatorScenePayload([{id:'terrain',kind:'terrain',terrainData}]);
  assert.equal(result.syncedCount,1); assert.equal(result.unsupportedCount,0);
  assert.deepEqual(result.payload.entities[0].terrainData,terrainData);
});

test('sync carries foliage instances for instanced runtime rendering', () => {
  const foliageData={type:'tree',revision:2,instances:[{position:[1,0,2],scale:1.5,rotation:0.7,normal:[0,1,0]}]};
  const result=buildCreatorScenePayload([{id:'trees',kind:'foliage',foliageData}]);
  assert.equal(result.syncedCount,1); assert.deepEqual(result.payload.entities[0].foliageData,foliageData);
});

test('sync carries IndexedDB asset references without embedding binary data', () => {
  const result=buildCreatorScenePayload([{id:'large',kind:'model',modelAssetId:'asset-123',modelFileName:'forest.glb',modelAssetSize:64*1024*1024}]);
  assert.equal(result.syncedCount,1);
  assert.equal(result.unsupportedCount,0);
  assert.equal(result.payload.entities[0].modelAssetId,'asset-123');
  assert.equal(result.payload.entities[0].modelAssetSize,64*1024*1024);
  assert.equal(Object.hasOwn(result.payload.entities[0],'modelData'),false);
});

test('sync carries valid compact GLB data and reports oversized or missing models', () => {
  const modelData='data:model/gltf-binary;base64,AAAA';
  const valid=buildCreatorScenePayload([{id:'m',kind:'model',modelData}]);
  assert.equal(valid.syncedCount,1); assert.equal(valid.payload.entities[0].modelData,modelData);
  const invalid=buildCreatorScenePayload([{id:'big',kind:'model',modelData:'data:model/gltf-binary;base64,'+'A'.repeat(2_500_001)}]);
  assert.equal(invalid.syncedCount,0); assert.equal(invalid.unsupportedCount,1);
  assert.match(invalid.unsupportedKinds[0],/model/);
});

test('sync rejects non-array input', () => { assert.throws(()=>buildCreatorScenePayload(null),TypeError); });

test('sync includes PBR material values for mesh entities',()=>{const result=buildCreatorScenePayload([{id:'wall',kind:'box',color:'#ffffff',materialData:{roughness:.2,metallic:.8,emission:.1}}]);assert.deepEqual(result.payload.entities[0].materialData,{roughness:.2,metallic:.8,emission:.1});});


test('Godot web export is single-threaded and enables mobile VRAM compression', async () => {
  const preset = await readFile(new URL('../export_presets.cfg', import.meta.url), 'utf8');
  assert.match(preset, /^variant\/thread_support=false$/m);
  assert.match(preset, /^vram_texture_compression\/for_mobile=true$/m);
});

test('Creator scene handoff remains IndexedDB-backed and reports Godot load failures visibly', async () => {
  const worker = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  const godot = await readFile(new URL('../scripts/phlegethon_world.gd', import.meta.url), 'utf8');
  assert.match(worker, /indexedDB\.open\('apotheosis-creator-local',\s*3\)/);
  assert.match(worker, /__apotheosis_scene/);
  assert.match(godot, /JavaScriptBridge\.create_callback\(_on_creator_scene_fetch_completed\)/);
  assert.match(godot, /fetch\(/);
  assert.match(godot, /_creator_show_scene_sync_error\(/);
  assert.match(godot, /CREATOR SCENE SYNC ERROR/);
  assert.doesNotMatch(godot, /get_interface\("localStorage"\)[\s\S]{0,180}gameScene/);
});


test('world surface shader keeps triplanar coordinates and world-space bump normals', async () => {
  const shader = await readFile(new URL('../shaders/world_surface.gdshader', import.meta.url), 'utf8');
  assert.match(shader, /world_position\.zy/);
  assert.match(shader, /world_position\.xz/);
  assert.match(shader, /world_position\.xy/);
  assert.match(shader, /MODEL_NORMAL_MATRIX/);
  assert.match(shader, /dFdx\(world_position\)/);
  assert.match(shader, /NORMAL = normalize\(mat3\(VIEW_MATRIX\)/);
});

test('mobile Web texture compression has the matching project import setting', async () => {
  const project = await readFile(new URL('../project.godot', import.meta.url), 'utf8');
  const preset = await readFile(new URL('../export_presets.cfg', import.meta.url), 'utf8');
  assert.match(project, /^textures\/vram_compression\/import_etc2_astc=true$/m);
  assert.match(preset, /^vram_texture_compression\/for_mobile=true$/m);
  assert.match(preset, /^vram_texture_compression\/for_desktop=false$/m);
});


test('GLB collision shapes are captured before static render meshes are batched', async () => {
  const godot = await readFile(new URL('../scripts/phlegethon_world.gd', import.meta.url), 'utf8');
  const collisionCalls = godot.split('_creator_add_glb_collisions(imported)');
  assert.equal(collisionCalls.length - 1, 2, 'both GLB import paths must create collisions');
  for (const tail of collisionCalls.slice(1)) {
    assert.ok(tail.slice(0, 180).includes('_creator_optimize_static_glb(imported)'), 'collision generation must precede mesh optimization');
  }
});


test('does not publish unsafe external asset identifiers to the Godot runtime',()=>{const result=buildCreatorScenePayload([{id:'unsafe',kind:'model',modelAssetId:"asset');alert(1);//",modelAssetSize:1024}]);assert.equal(result.syncedCount,0);assert.equal(result.unsupportedCount,1);});

test('Kingdom world startup preserves the separate Hell generator and no legacy horde', async () => {
 const godot=await readFile(new URL('../scripts/phlegethon_world.gd',import.meta.url),'utf8');
 assert.match(godot,/func _build_phlegethon_prologue/);assert.match(godot,/KingdomWorldRoot/);assert.match(godot,/ObsidianDemonRuins/);assert.match(godot,/hostile_npcs=0/);
 assert.doesNotMatch(godot,/MarshHorde|ZOMBIE_SCRIPT|CrashMarshIsland|FarmTownIsland/);
 assert.match(godot,/const ACTIVE_FLOOR_ID := "kingdom"/);
 assert.match(godot,/active_floor_id = ACTIVE_FLOOR_ID/);
 assert.ok(godot.includes('func _process(_delta: float)'));
 assert.ok(godot.includes('Rejected runtime floor mutation'));
 assert.ok(godot.includes('_kingdom_environment_setup()'));
 assert.ok(godot.includes('_build_kingdom_fallback()'));
 assert.ok(!godot.includes('if active_floor_id == "hell":'));
 assert.match(godot,/kingdom_castle_preserved=/);
 assert.doesNotMatch(godot,/GodotBrowserRenderProbe/);
});

test('Kingdom floor one opens as a detailed royal throne room and never mixes Hell assets', () => {
  const kingdom=buildKingdomOpeningScene();
  assert.ok(kingdom.length>=100, 'the room must contain detailed architectural dressing');
  assert.ok(kingdom.every(item=>item.floorId==='kingdom'));
  assert.ok(kingdom.some(item=>/Great doorway|double door/.test(item.name)));
  assert.ok(kingdom.some(item=>/Royal crimson runner/.test(item.name)));
  assert.ok(kingdom.some(item=>/Throne high carved back/.test(item.name)));
  assert.ok(kingdom.some(item=>/Gothic window/.test(item.name)));
  assert.ok(kingdom.some(item=>/Chandelier/.test(item.name)));
  const hell=buildPhlegethonOpeningScene();
  assert.ok(hell.length>0 && hell.every(item=>item.floorId==='hell'));
  assert.equal(kingdom.some(item=>hell.some(other=>item.id===other.id)),false);
});

test('Creator-to-Godot payload retains floor ownership for independent room loading', () => {
  const result=buildCreatorScenePayload([
    {id:'royal-floor',kind:'box',floorId:'kingdom'},
    {id:'lava-floor',kind:'plane',floorId:'hell'}
  ]);
  assert.deepEqual(result.payload.entities.map(item=>item.floorId),['kingdom','hell']);
});


test('Godot export assets cannot fall back to stale cached Hell builds', async () => {
 const worker=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
 const launcher=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(worker,/const CACHE='apotheosis-studio-/);
 assert.ok(worker.includes("if(url.pathname.includes('/game/')){"));
 assert.ok(worker.includes("event.respondWith(fetch(request,{cache:'no-store'}));"));
 assert.ok(launcher.includes("navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})"));
});

test('Kingdom first-person camera starts level enough to see the throne room', async () => {
 const world=await readFile(new URL('../scripts/phlegethon_world.gd',import.meta.url),'utf8');
 const startupAngles=[...world.matchAll(/camera_pivot\.rotation\.x\s*=\s*deg_to_rad\((-?[0-9.]+)\)/g)].map(match=>Number(match[1]));
 assert.equal(startupAngles.length,2,'startup and post-hydration camera angles must both be explicit');
 assert.ok(startupAngles.every(angle=>angle>=-5&&angle<=10),'camera must not point down into the floor before the throne is visible');
});

test('Browser world readiness is published only after the first rendered frame', async () => {
 const world=await readFile(new URL('../scripts/phlegethon_world.gd',import.meta.url),'utf8');
 const postDraw=world.slice(world.indexOf('func _on_first_frame_post_draw'),world.indexOf('func _set_runtime_stage'));
 const coreReady=world.slice(world.indexOf('func _ready'),world.indexOf('func _kingdom_environment_setup'));
 assert.match(postDraw,/godotFirstFrameDrawn = 'true'[\s\S]*godotWorldReady = 'true'/);
 assert.doesNotMatch(coreReady,/godotWorldReady = 'true'/);
});

test('Kingdom spawn rejects roofs and settles the bottom-anchored capsule onto ground level', async () => {
 const world=await readFile(new URL('../scripts/phlegethon_world.gd',import.meta.url),'utf8');
 assert.match(world,/waypoint\.y < -1\.5 or waypoint\.y > 1\.25/);
 assert.match(world,/func _raycast_kingdom_walkable_floor/);
 assert.match(world,/hit_position\.y >= -1\.5 and hit_position\.y <= 1\.25 and hit_normal\.y >= 0\.65/);
 assert.match(world,/player\.global_position = hit\.position \+ Vector3\.UP \* 0\.08/);
 assert.doesNotMatch(world,/player\.global_position = hit\.position \+ Vector3\.UP \* 1\.9/);
});

test('Android export uses the Apotheosis app identity and artifact filename', async () => {
 const preset=await readFile(new URL('../export_presets.cfg',import.meta.url),'utf8');
 assert.match(preset,/export_path="build\/android\/apotheosis_of_the_phlegethon\.apk"/);
 assert.match(preset,/package\/unique_name="com\.apotheosis\.phlegethon"/);
 assert.match(preset,/package\/name="Apotheosis of the Phlegethon"/);
 assert.doesNotMatch(preset,/gore_island|com\.goreisland/);
});

test('development container matches the pinned Apotheosis CI toolchain', async () => {
 const config=await readFile(new URL('../.devcontainer/devcontainer.json',import.meta.url),'utf8');
 const setup=await readFile(new URL('../.devcontainer/setup.sh',import.meta.url),'utf8');
 assert.match(config,/"version":\s*"24"/);
 assert.match(setup,/GODOT_VERSION="4\.4\.1-stable"/);
 assert.match(setup,/Godot_v4\.4\.1-stable_linux\.x86_64\.zip/);
 assert.doesNotMatch(config,/Godot 4\.8|version":\s*"22"/);
 assert.doesNotMatch(setup,/antigravity|agy login/i);
});

test('Pages deployment retries a transient artifact metadata lookup failure', async () => {
 const workflow=await readFile(new URL('../.github/workflows/apotheosis-preview.yml',import.meta.url),'utf8');
 assert.match(workflow,/id: deployment\n        if: steps\.freshness\.outputs\.deploy == 'true'\n        continue-on-error: true\n        uses: actions\/deploy-pages@v5/);
 assert.match(workflow,/if: steps\.freshness\.outputs\.deploy == 'true' && steps\.deployment\.outcome == 'failure'\n        run: sleep 20/);
 assert.match(workflow,/id: deployment-retry\n        if: steps\.freshness\.outputs\.deploy == 'true' && steps\.deployment\.outcome == 'failure'\n        uses: actions\/deploy-pages@v5/);
 assert.match(workflow,/deployment-retry\.outputs\.page_url \|\| steps\.deployment\.outputs\.page_url/);
});
