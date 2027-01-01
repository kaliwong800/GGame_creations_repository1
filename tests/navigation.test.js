import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const map=readFileSync(new URL('../src/MapRenderer.js',import.meta.url),'utf8');
const pSource=readFileSync(new URL('../scripts/player.gd',import.meta.url),'utf8');
const worldSource=readFileSync(new URL('../scripts/phlegethon_world.gd',import.meta.url),'utf8');
const browserSmoke=readFileSync(new URL('../scripts/browser-runtime-smoke.mjs',import.meta.url),'utf8');

test('the three primary tabs have matching view panels',()=>{
  for(const view of ['creator','map','inspect']){
    assert.match(html,new RegExp('data-view="'+view+'"'),view+' navigation tab is missing');
    assert.match(html,new RegExp('id="'+({creator:'creatorView',map:'mapView',inspect:'inspectView'}[view])+'"'),view+' view panel is missing');
  }
});

test('Creator and World Map retain the shared editable scene',()=>{
  assert.match(html,/id="viewport"/);
  assert.match(html,/id="mapViewportHost"/);
  assert.match(main,/viewportManager\?\.show\(view\)/);
  assert.match(main,/mapRenderer\?\.setActive\(!document\.hidden&&view==='map'\)/);
});

test('First-Person owns the Godot context while Creator graphics are released',()=>{
  assert.equal((html.match(/id="playableIslandFrame"/g)||[]).length,1);
  assert.match(html,/id="inspectGameHost"/);
  assert.match(main,/host\.append\(frame\)/);
  assert.match(main,/const host=\$\('#inspectGameHost'\)/);
  assert.match(main,/viewport\.releaseGraphicsContext\(\)/);
  assert.match(main,/frame\.removeAttribute\('src'\)/);
  assert.match(readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8'),/releaseGraphicsContext\(\)/);
});

test('First-Person minimap opens the full World Map',()=>{
  assert.match(html,/id="inspectMiniMap"/);
  assert.match(html,/id="inspectMiniMapButton"/);
  assert.match(main,/inspectMiniMapButton.*switchView\('map'\)/);
  assert.match(map,/drawMiniMap\(\)/);
});

test('First-Person syncs the Creator scene before starting Godot',()=>{
  assert.match(main,/if\(view==='inspect'\)\{/);
  assert.match(main,/syncToGame\(true\)/);
  assert.match(main,/frame\.src=url\.href/);
  assert.match(main,/GODOT WEB RUNTIME · FIRST FRAME RENDERED/);
  assert.match(main,/godotSceneReady==='true'/);
  assert.match(main,/frame\.src=url\.href/);
});

test('Godot browser readiness distinguishes first frame from completed world',()=>{
  assert.match(worldSource,/SHADING_MODE_UNSHADED/);
  assert.match(worldSource,/camera_pivot\.rotation\.x = deg_to_rad\(6\.0\)/);
  assert.match(worldSource,/dataset\.godotWorldReady = 'true'/);
  assert.match(browserSmoke,/dataset\?\.godotWorldReady === 'true'/);
});

test('Godot Creator scene handoff uses browser Fetch with a bounded asynchronous callback',()=>{
  assert.match(worldSource,/_creator_scene_request_done/);
  assert.match(worldSource,/Time\.get_ticks_msec\(\) \+ 15000/);
  assert.match(worldSource,/await get_tree\(\)\.process_frame/);
  assert.match(worldSource,/JavaScriptBridge\.create_callback\(_on_creator_scene_fetch_completed\)/);
  assert.match(worldSource,/fetch\(/);
  assert.match(worldSource,/__apotheosisCreatorSceneFetchCallback/);
  assert.match(worldSource,/func _on_creator_scene_fetch_completed\(args: Array\)/);
  assert.match(worldSource,/continuing with the generated starter world/);
  const sceneHandoff = worldSource.match(/func apply_creator_scene\(\) -> void:[\s\S]*?(?=\nfunc )/)?.[0] || '';
  assert.ok(sceneHandoff, 'Creator scene handoff function must exist');
  assert.doesNotMatch(sceneHandoff,/HTTPRequest\.new\(\)/);
});

test('World Map supports two-pointer pinch zoom and midpoint pan',()=>{
  assert.match(map,/this\.activePointers=new Map\(\)/);
  assert.match(map,/this\.pinch\.zoom\*this\.pinch\.distance\/distance/);
  assert.match(map,/this\.pinch\.lastMid/);
  assert.match(map,/this\.setMapCenter\(p\.x-dx\*scale,p\.z-dy\*scale\)/);
  assert.match(map,/this\.suppressTap=true/);
});

test('First-Person explicitly activates its dynamically created camera',()=>{
  assert.match(pSource,/camera_pivot\.add_child\(camera\)[\s\S]*camera\.make_current\(\)/);
});

test('First-Person readiness accepts supported WebGL contexts and retries failed startup',()=>{
  assert.match(main,/canvas\.getContext\('webgl2'\)\|\|canvas\.getContext\('webgl'\)/);
  assert.match(main,/!gl\.isContextLost\(\)/);
  assert.match(main,/frame\.dataset\.runtimeState='ready'/);
  assert.match(main,/attempt<2/);
  assert.match(main,/startup timeout after 30 seconds/);
});

test('PlayCanvas lifecycle pauses and resumes through supported AppBase properties',()=>{assert.match(readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8'),/this\.app\.timeScale=active\?1:0/);assert.match(readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8'),/this\.app\.autoRender=active/);assert.match(readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8'),/this\.app\.renderNextFrame=true/);assert.doesNotMatch(readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8'),/this\.app\.stop\(/);});

test('Creator remains in its PlayCanvas editor; Godot is activated only in Inspect',()=>{
  assert.match(main,/if\(view==='creator'\)viewport\.resize\(\)/);
  assert.match(main,/viewportManager\?\.show\(view\)/);
  assert.match(main,/viewport\.setActive\(!document\.hidden\)/);
  assert.match(main,/ensureCreatorRenderer\(view\)/);
  assert.match(main,/async function ensureCreatorRenderer\(view\)/,'Creator renderer restoration must use the current renderer lifecycle');
  assert.match(main,/async function switchView\(view\)/,'All tab changes must pass through the single view coordinator');
  assert.match(main,/if\(previousView==='inspect'&&frame\)/,'Leaving First-Person must release its runtime before Creator graphics resume');
  assert.match(main,/await ensureCreatorRenderer\(view\)/,'Creator and Map must restore the shared PlayCanvas renderer');
  assert.match(main,/viewport\.setActive\(!document\.hidden\)/,'Creator renderer activity must respect document visibility');
  assert.match(main,/mapRenderer\?\.setActive\(!document\.hidden&&view==='map'\)/,'Map rendering must only run while the Map tab is active');
  assert.match(html,/WORLD BUILDING TOOLS/);
});

test('Godot Web readiness is published only after an actual completed render frame',()=>{
  const ready=worldSource.slice(worldSource.indexOf('func _ready() -> void:'),worldSource.indexOf('func _on_first_frame_post_draw'));
  assert.match(ready,/await get_tree\(\)\.process_frame/);
  assert.doesNotMatch(ready,/await RenderingServer\.frame_post_draw/);
  assert.match(ready,/RenderingServer\.frame_post_draw\.connect\(_on_first_frame_post_draw, CONNECT_ONE_SHOT\)/);
  assert.match(worldSource,/godotFirstFrameDrawn = 'true'/);
  assert.match(worldSource,/FIRST_FRAME_DRAWN/);
  assert.match(browserSmoke,/distinctScenePixels >= 8/);
  assert.match(browserSmoke,/lumaRange >= 12/);
});


test('temporary Godot camera render probe is fully removed', () => {
  assert.doesNotMatch(worldSource, /_render_probe|phlegethon_render_probe|_remove_render_probe_after_diagnostic/);
});

test('Kingdom is floor one and Hell is a separately selected floor two with no simultaneous load',()=>{
 assert.match(worldSource,/active_floor_id/);assert.match(worldSource,/other_floor_loaded=false/);assert.match(worldSource,/func _build_kingdom_fallback/);assert.match(worldSource,/func _build_phlegethon_prologue/);assert.match(worldSource,/floorId/);assert.match(worldSource,/hostile_npcs=0/);
 assert.doesNotMatch(worldSource,/func archipelago\(|func farm_town\(|func crash_marsh\(|MarshHorde|ZOMBIE_SCRIPT|CrashMarshIsland|FarmTownIsland/);
});
test('World Map and minimap show the Kingdom castle floor plan as Floor One',()=>{
 assert.match(map,/drawKingdom/);assert.match(map,/THE KINGDOM · FLOOR ONE/);assert.match(map,/THRONE/);assert.match(map,/GREAT GATE/);
 assert.doesNotMatch(map,/drawPhlegethon|LAVA ABYSS|PHLEGETHON · OBSIDIAN RUINS|drawArchipelago|drawIsland|CENTRAL CITY|CRASH MARSH|FARM \/ SUBURBAN/);
});
test('Creator scene and runtime storage are isolated from retired prototype data',()=>{
 assert.match(main,/buildKingdomOpeningScene/);assert.match(main,/from '\.\/build-version\.json'/);assert.match(worldSource,/ApotheosisCreatorScene/);
 assert.match(worldSource,/__apotheosisCreatorSceneFetchCallback/);assert.match(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),/apotheosis-creator-local/);
 assert.match(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),/__apotheosis_scene/);
});

test('player spawn remains in the same 1:1 coordinates as synchronized Creator geometry',()=>{
 assert.match(worldSource,/player\.position = KINGDOM_SPAWN \+ Vector3\.UP \* 2\.0/);
 assert.doesNotMatch(worldSource,/KINGDOM_SPAWN \* WORLD_SCALE/);
 assert.match(worldSource,/synced_root\.scale = Vector3\.ONE \/ WORLD_SCALE/);
});

test('Kingdom runtime reactivates its gameplay camera after world construction and keeps the viewport drawing',()=>{
  assert.match(worldSource,/var active_viewport: Viewport = player\.camera\.get_viewport\(\)/);
  assert.match(worldSource,/_activate_runtime_camera\(player\)/);
  assert.match(worldSource,/player\.camera\.make_current\(\)/);
  assert.match(worldSource,/active_viewport\.get_camera_3d\(\) == player\.camera/);
});

test('Kingdom runtime explicitly enables Godot rendering before first frame',()=>{
  assert.match(worldSource,/RenderingServer\.render_loop_enabled = true/);
  assert.match(worldSource,/FIRST_FRAME_PRE_DRAW/);
  assert.match(worldSource,/FIRST_FRAME_POST_DRAW/);
});

test('Creator enforces the detected phone pixel-ratio cap after resize',()=>{
  const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
  assert.match(viewport,/Math\.min\(globalThis\.devicePixelRatio\|\|1,this\.deviceProfile\?\.maxPixelRatio\|\|1\)/);
  assert.doesNotMatch(viewport,/Math\.min\(globalThis\.devicePixelRatio\|\|1,1\.5\)/);
});

test('Deleted imported models release their PlayCanvas asset resources and registry entries',()=>{
  const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
  assert.match(viewport,/this\.modelAssets=new Map\(\)/);
  assert.match(viewport,/this\.releaseModelAsset\(id\)/);
  assert.match(viewport,/asset\.unload\?\.\(\)/);
  assert.match(viewport,/ownerApp\?\.assets\?\.remove\?\.\(asset\)/);
});

test('Godot streamed assets obey the phone working-set budget and do not retry oversized files every second',()=>{
  assert.match(worldSource,/_creator_asset_memory_budget_bytes = clampi\(int\(working_set_bytes \* 0\.35\), 128 \* 1024 \* 1024, 768 \* 1024 \* 1024\)/);
  assert.match(worldSource,/record\["state"\] = "oversized"/);
  assert.match(worldSource,/record\["state"\] = "waiting_budget"/);
  assert.match(worldSource,/request\.timeout = 90\.0/);
});

test('World Map canvas respects the phone GPU pixel-ratio cap and skips hidden minimap work',()=>{
  assert.match(map,/dpr\(\)\{return Math\.min\(devicePixelRatio\|\|1,this\.viewport\.deviceProfile\?\.maxPixelRatio\|\|1\);\}/);
  assert.match(map,/if\(!mini\|\|document\.hidden\|\|mini\.getClientRects\(\)\.length===0\)return/);
});

test('Godot browser diagnostics sample the actual WebGL framebuffer after first draw',()=>{
  assert.match(worldSource,/godotPixelCenter/);
  assert.match(worldSource,/g\.readPixels\(/);
  assert.match(browserSmoke,/godotPixelGlError/);
});

test('Black-screen diagnostics compare the current WebGL framebuffer with iframe compositor styles',()=>{
  assert.match(browserSmoke,/framebufferCenterNow/);
  assert.match(browserSmoke,/ancestorStyles/);
  assert.match(browserSmoke,/contextAttributes/);
});

test('Godot visual smoke test reads and saves the live WebGL framebuffer without relying on preserveDrawingBuffer',()=>{
  assert.match(browserSmoke,/gl\.readPixels\(0, 0, width, height, gl\.RGBA, gl\.UNSIGNED_BYTE, rgba\)/);
  assert.match(browserSmoke,/imageCanvas\.toDataURL\('image\/png'\)/);
  assert.match(browserSmoke,/preserveDrawingBuffer=false/);
});

test('Imported model load tokens release on success and stale callbacks cannot clear replacement assets',()=>{
 const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
 assert.match(viewport,/modelLoadTokens=new Map\(\)/);
 assert.match(viewport,/const finish=\(\)=>\{if\(this\.modelLoadTokens\.get\(data\.id\)===token\)/);
 assert.match(viewport,/this\.modelLoads\.delete\(data\.id\)/);
 assert.match(viewport,/this\.assetUrls\.get\(data\.id\)===url/);
});
test('Imported model replacement unloads old nodes and reloads changed sources',()=>{
 const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
 assert.match(viewport,/modelSourceChanged/);
 assert.match(viewport,/node\.modelEntity\.destroy\(\)/);
 assert.match(viewport,/this\.releaseModelAsset\(data\.id\)/);
 assert.match(viewport,/if\(data\.modelAssetId\|\|data\.modelData\)this\.loadModel\(data,node\)/);
});
test('Scene sync does not stringify base64 models or terrain and foliage instance arrays',()=>{
 const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
 assert.match(viewport,/const \{modelData,terrainData,foliageData,\.\.\.compact\}=data/);
 assert.match(viewport,/terrainRevision:terrainData\?\.revision/);
 assert.match(viewport,/foliageRevision:foliageData\?\.revision/);
 assert.match(viewport,/const signature=this\.entitySignature\(data\)/);
});
test('Foliage instance budgets are bounded for each phone memory tier',()=>{
 const profile=readFileSync(new URL('../src/device-profile.js',import.meta.url),'utf8');
 const builder=readFileSync(new URL('../src/world-builder-tools.js',import.meta.url),'utf8');
 assert.match(profile,/maxFoliageInstances=1200/);
 assert.match(profile,/maxFoliageInstances=2400/);
 assert.match(profile,/maxFoliageInstances=3600/);
 assert.match(builder,/deviceCap-this\.paintBuffer\.length/);
 assert.match(builder,/this\.paintBuffer\.length>=deviceCap/);
});
test('Foliage billboard work skips offscreen chunks and triangle diagnostics are throttled',()=>{
 const builder=readFileSync(new URL('../src/world-builder-tools.js',import.meta.url),'utf8');
 const optimizer=readFileSync(new URL('../src/performance-optimizer.js',import.meta.url),'utf8');
 assert.match(builder,/!chunk\.node\.enabled \|\| !chunk\.sets\.low\.meshes\.some\(mesh => mesh\.visible\)/);
 assert.match(optimizer,/last\.distance\(cameraPosition\)>2/);
 assert.match(optimizer,/now-this\.lastTriangleAudit>2000/);
});

test('Foliage chunks share bounded geometry and material resources instead of duplicating GPU assets',()=>{
 const builder=readFileSync(new URL('../src/world-builder-tools.js',import.meta.url),'utf8');
 assert.match(builder,/foliageMaterialCache=new Map\(\)/);
 assert.match(builder,/foliageGeometryCache=new Map\(\)/);
 assert.match(builder,/getFoliageGeometry\(type,lod\)/);
 assert.match(builder,/this\.foliageMaterialCache\?\.clear\(\)/);
 assert.match(builder,/this\.foliageGeometryCache\?\.clear\(\)/);
 assert.doesNotMatch(builder,/for\(const mi of set\.meshes\)\{mi\.mesh\?\.destroy\(\);mi\.material\?\.destroy\(\);\}/);
});
test('Renderer shutdown clears imported model budgets and stale async-load tokens',()=>{
 const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
 assert.match(viewport,/this\.modelLoadTokens\.clear\(\)/);
 assert.match(viewport,/this\.modelSources\.clear\(\)/);
 assert.match(viewport,/this\.modelAssetBytes\.clear\(\)/);
 assert.match(viewport,/this\.loadedModelBytes=0/);
});

test('Godot terrain and foliage generators cap oversized geometry for the web runtime',()=>{
 assert.match(worldSource,/var max_segments := 128 if OS\.has_feature\("web"\) else 192/);
 assert.match(worldSource,/requested_segments \+ 1\) \* \(requested_segments \+ 1\)/);
 assert.match(worldSource,/reduced_heights\.append\(source_heights\[source_z \* \(requested_segments \+ 1\) \+ source_x\]\)/);
 assert.match(worldSource,/var mobile_cap := 3600 if OS\.has_feature\("web"\) else 9000/);
 assert.match(worldSource,/instances\[index \* instance_stride\]/);
});
test('Imported static GLB models preserve source geometry instead of using crude box and plane LOD proxies',()=>{
 assert.match(main,/static:true,lodEligible:false,modelAssetId:asset\.id/);
});

test('Painting foliage rebuilds only affected chunks and releases their instance buffers',()=>{
 const builder=readFileSync(new URL('../src/world-builder-tools.js',import.meta.url),'utf8');
 assert.match(builder,/destroyFoliageChunk\(chunk\)/);
 assert.match(builder,/if\(!chunk\|\|chunk\.points\.length!==points\.length\)/);
 assert.match(builder,/this\.buildFoliageChunk\(record,key,points\)/);
 assert.doesNotMatch(builder,/grouped\.size!==record\.chunks\.size/);
});


test('Kingdom material surface types survive scene normalization and restore textured masonry',async()=>{
  const {SceneDocument}=await import('../src/document.js');
  const {buildKingdomOpeningScene}=await import('../src/kingdom-opening.js');
  const scene=new SceneDocument();
  scene.replace(buildKingdomOpeningScene());
  const masonry=scene.entities.filter(entity=>entity.materialData?.surfaceType==='masonry');
  const columns=masonry.filter(entity=>entity.name.includes('column')||entity.name.includes('Column')||entity.name.includes('pillar')||entity.name.includes('Pillar'));
  assert.ok(masonry.length>100,'masonry surface metadata must survive normalization');
  assert.ok(columns.length>=8,'castle pillars and columns must retain masonry surface type');
  assert.ok(scene.entities.some(entity=>entity.materialData?.surfaceType==='wood'),'wood surface metadata must survive');
  assert.ok(scene.entities.some(entity=>entity.materialData?.surfaceType==='fabric'),'fabric surface metadata must survive');
});

test('Kingdom opening scene revision rebuilds older saves that lost material surface types',()=>{
  assert.match(main,/from '\.\/build-version\.json'/);
  const version=JSON.parse(readFileSync(new URL('../src/build-version.json',import.meta.url),'utf8'));
  assert.match(version.sceneRevision,/^kingdom-throne-room-floor-one-v[0-9]+$/);
  assert.doesNotMatch(main,/kingdom-throne-room-floor-one-v1(?![0-9])/);
});


test('SceneDocument preserves floor identity through add, replace and scene sync',async()=>{
  const {SceneDocument}=await import('../src/document.js');
  const scene=new SceneDocument();
  scene.add({id:'hell-test',name:'Hell test',kind:'box',floorId:'hell',materialData:{surfaceType:'masonry'}});
  assert.equal(scene.entities[0].floorId,'hell');
  assert.equal(scene.entities[0].materialData.surfaceType,'masonry');
  scene.replace([{id:'kingdom-test',name:'Kingdom test',kind:'box',floorId:'kingdom'},{id:'hell-test-2',name:'Hell test 2',kind:'box',floorId:'hell'}]);
  assert.deepEqual(scene.entities.map(entity=>entity.floorId),['kingdom','hell']);
});


test('Mobile touch zones isolate movement from look and smooth camera gestures',()=>{
 const player=readFileSync(new URL('../scripts/player.gd',import.meta.url),'utf8');
 assert.match(player,/event\.position\.x < screen_size\.x \* 0\.50/);
 assert.match(player,/event\.position\.x >= screen_size\.x \* 0\.50 and event\.position\.y < screen_size\.y \* 0\.70/);
 assert.match(player,/pending_touch_look \+= event\.relative\.limit_length\(42\.0\)/);
 assert.match(player,/smoothed_touch_look = smoothed_touch_look\.lerp/);
 assert.match(player,/joystick_origin = event\.position/);
});


test('Touch controls activate only on touch-capable platforms, preserve click-to-capture desktop mouse and reposition after resize',()=>{
 const player=readFileSync(new URL('../scripts/player.gd',import.meta.url),'utf8');
 assert.match(player,/navigator\.maxTouchPoints > 0/);
 assert.match(player,/Input\.mouse_mode = Input\.MOUSE_MODE_VISIBLE\s*$/m);
 assert.match(player,/NOTIFICATION_WM_SIZE_CHANGED/);
 assert.match(player,/_refresh_touch_hud_layout\(\)/);
 assert.match(player,/event is InputEventScreenTouch/);
 assert.match(player,/event is InputEventScreenDrag/);
});

test('Player has bounded automatic step assist for carpet edges and ordinary stairs',()=>{
 const player=readFileSync(new URL('../scripts/player.gd',import.meta.url),'utf8');
 assert.match(player,/@export var max_step_height := 0\.58/);
 assert.match(player,/floor_snap_length = 0\.65/);
 assert.match(player,/_try_step_up\(Vector3\(velocity\.x, 0\.0, velocity\.z\) \* delta\)/);
 assert.match(player,/func _try_step_up\(horizontal_motion: Vector3\)/);
 assert.match(player,/down_hit\.get_normal\(\)\.dot\(Vector3\.UP\) < cos\(floor_max_angle\)/);
});

test('Godot reuses primitive meshes by geometry signature',()=>{
 const world=readFileSync(new URL('../scripts/phlegethon_world.gd',import.meta.url),'utf8');
 assert.match(world,/var _creator_shared_primitive_mesh_cache: Dictionary/);
 assert.match(world,/func _creator_cached_box_mesh/);
 assert.match(world,/func _creator_cached_cylinder_mesh/);
 assert.match(world,/func _creator_cached_sphere_mesh/);
 assert.match(world,/func _creator_cached_capsule_mesh/);
 assert.match(world,/_creator_shared_primitive_mesh_cache\[key\] = mesh/);
 assert.match(world,/func _creator_cached_plane_mesh/);
 assert.match(world,/var cache_key := "rounded-box:/);
 assert.match(world,/shape_mesh := _creator_cached_box_mesh\(size\)/);
 assert.match(world,/shaft\.mesh = _creator_cached_cylinder_mesh/);
 assert.match(world,/candle\.mesh = _creator_cached_cylinder_mesh/);
 assert.match(world,/visual\.mesh = _creator_cached_cylinder_mesh\(0\.5, 0\.5, 2\.0, 32\)/);
 assert.match(world,/visual\.mesh = _creator_cached_cylinder_mesh\(0\.0, 0\.5, 2\.0, 32\)/);
 assert.match(world,/candle\.mesh = _creator_cached_cylinder_mesh\(0\.08, 0\.08, 0\.9, 24\)/);
});
test('Repeated fire effects use one shared tapered flame primitive',()=>{
 const creator=readFileSync(new URL('../src/kingdom-opening.js',import.meta.url),'utf8');
 const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
 const documentSource=readFileSync(new URL('../src/document.js',import.meta.url),'utf8');
 const sync=readFileSync(new URL('../src/game-sync.js',import.meta.url),'utf8');
 const world=readFileSync(new URL('../scripts/phlegethon_world.gd',import.meta.url),'utf8');
 const audit=readFileSync(new URL('../scripts/geometry-budget-audit.mjs',import.meta.url),'utf8');
 assert.match(creator,/add\('Sconce flame glow','flame'/);
 assert.match(creator,/add\('Chandelier flame','flame'/);
 assert.match(creator,/add\('Brazier flame','flame'/);
 assert.match(viewport,/flame:16x3/);
 assert.match(documentSource,/'flame'/);
 assert.match(sync,/'flame'/);
 assert.match(world,/_creator_flame_mesh_cache/);
 assert.match(world,/_creator_flame_mesh\(\)/);
 assert.doesNotMatch(world,/flame_mesh := SphereMesh\.new\(\)/);
 assert.match(audit,/flame: 96/);
 assert.match(audit,/flameEntities\.length !== 28/);
});
test('Doorway uses one solid wall-flush half-oval infill in Creator and Godot',()=>{
 const creator=readFileSync(new URL('../src/kingdom-opening.js',import.meta.url),'utf8');
 const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
 const documentSource=readFileSync(new URL('../src/document.js',import.meta.url),'utf8');
 const sync=readFileSync(new URL('../src/game-sync.js',import.meta.url),'utf8');
 const smoke=readFileSync(new URL('../scripts/browser-runtime-smoke.mjs',import.meta.url),'utf8');
 assert.match(creator,/Half-oval doorway masonry arch/);
 assert.match(creator,/add\('Half-oval doorway masonry arch','arch',\[0,9\.9625,42\.1\],\[8\.4,0\.925,2\.1\]/);
 assert.doesNotMatch(creator,/Doorway upper wall infill/);
 assert.match(viewport,/arch:48x2/);
 assert.match(viewport,/const y0=-\.5\+Math\.sqrt/);
 assert.match(documentSource,/'arch'/);
 assert.match(documentSource,/'floorTiles'/);
 assert.match(documentSource,/'floorInlays'/);
 assert.match(sync,/\'floorTiles\'/);
 assert.match(sync,/\'floorInlays\'/);
 assert.match(worldSource,/"floorTiles"/);
 assert.match(worldSource,/"floorInlays"/);
 assert.match(sync,/\'arch\'/);
 assert.match(worldSource,/_creator_arch_mesh\(\)/);
 assert.match(worldSource,/Half-oval doorway masonry arch/);
 assert.match(worldSource,/Solid half-oval infill/);
 assert.match(worldSource,/_creator_report_doorway_arch/);
 assert.match(worldSource,/call_deferred\("_creator_report_doorway_arch"/);
 assert.match(worldSource,/if not arch\.is_inside_tree\(\).*source_node\.is_inside_tree\(\)/s);
 assert.doesNotMatch(worldSource,/\t_creator_report_doorway_arch\(doorway_arch, doorway_arch\)/);
 assert.doesNotMatch(worldSource,/\t\t\t\t_creator_report_doorway_arch\(arch_visual, node\)/);
 assert.match(smoke,/DOORWAY ARCH DEBUG/);
 assert.match(worldSource,/add_box\.call\(room, "Portal crown", Vector3\(0\.0, 11\.1, 42\.1\), Vector3\(10\.8, 1\.35, 2\.1\)/);
 assert.match(worldSource,/doorway_arch\.position = Vector3\(0\.0, 9\.9625, 42\.1\)/);
 assert.match(worldSource,/doorway_arch\.scale = Vector3\(8\.4, 0\.925, 2\.1\)/);
 const doorTop=4.8+9.4/2;
 const headerBottom=11.1-1.35/2;
 const archBottom=9.9625-0.925/2;
 const archTop=9.9625+0.925/2;
 assert.ok(Math.abs(archBottom-doorTop)<1e-9,'flat arch base must meet the door top');
 assert.ok(Math.abs(archTop-headerBottom)<1e-9,'curved arch crown must meet the header underside');

 assert.match(worldSource,/kind != "arch"/);
 assert.doesNotMatch(worldSource,/Doorway upper wall infill/);
 assert.match(worldSource,/Environment\.BG_SKY/);
 assert.match(worldSource,/daylight_sky\.sky_top_color/);
 const player=readFileSync(new URL('../scripts/player.gd',import.meta.url),'utf8');

 assert.match(player,/doorway_view/);
 assert.match(player,/rotation\.y = PI/);
 assert.match(smoke,/doorway-arch\.png/);
 assert.match(smoke,/DOORWAY-FACING KINGDOM CAMERA READY/);
 assert.match(worldSource,/key_light\.shadow_enabled = true/);
});


test('Kingdom assets stay anchored while decorative physics bodies are removed',async()=>{
 const {SceneDocument}=await import('../src/document.js');
 const {buildKingdomOpeningScene}=await import('../src/kingdom-opening.js');
 const scene=new SceneDocument();
 scene.replace(buildKingdomOpeningScene());
 const unanchored=scene.entities.filter(entity=>!entity.static);
 const renderOnly=scene.entities.filter(entity=>entity.physicsData?.bodyType==='none');
 const colliders=scene.entities.filter(entity=>entity.physicsData?.collision!==false);
 assert.equal(unanchored.length,0,'all fixed castle visuals must remain static for batching');
 assert.ok(renderOnly.length>200,'decorative visuals should not create physics bodies');
 assert.ok(colliders.length<=120,'only structural pieces should keep collision shapes');
 assert.ok(colliders.every(entity=>entity.physicsData.bodyType==='static'),'all retained colliders must be static');
});

test('Kingdom floor tiles and gold inlays use consolidated anchored meshes',async()=>{
 const {SceneDocument}=await import('../src/document.js');
 const {buildKingdomOpeningScene}=await import('../src/kingdom-opening.js');
 const scene=new SceneDocument();
 scene.replace(buildKingdomOpeningScene());
 assert.equal(scene.entities.length,354,'the floor grid and central doorway infill should remain consolidated');
 assert.equal(scene.entities.filter(entity=>entity.kind==='floorTiles').length,2,'alternating stone colors should use two shared meshes');
 assert.equal(scene.entities.filter(entity=>entity.kind==='floorInlays').length,1,'all gold floor inlays should use one shared mesh');
 assert.equal(scene.entities.filter(entity=>entity.name==='Cut limestone floor tile').length,0);
 assert.equal(scene.entities.filter(entity=>entity.name==='Tile edge inlay').length,0);
 const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
 const world=readFileSync(new URL('../scripts/phlegethon_world.gd',import.meta.url),'utf8');
 assert.match(viewport,/floorTiles/);
 assert.match(viewport,/floorInlays/);
 assert.match(world,/_creator_floor_tiles_mesh/);
 assert.match(world,/_creator_floor_inlays_mesh/);
 assert.match(viewport,/Math\.round\(\(x\+19\)\/4\)/);
 assert.match(world,/int\(\(x \+ 19\) \/ 4\)/);
});

test('Service worker rotates the app cache after a renderer/runtime deployment',()=>{
 const worker=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
 assert.match(worker,/const CACHE='apotheosis-studio-/);
 assert.match(worker,/self\.skipWaiting\(\)/);
 assert.match(worker,/self\.clients\.claim\(\)/);
});


test('Souls player controller exposes stamina, recovery, and dodge resources across devices',()=>{
  assert.match(pSource,/@export var max_stamina := 100\.0/);
  assert.match(pSource,/@export var sprint_stamina_cost := 18\.0/);
  assert.match(pSource,/@export var dodge_stamina_cost := 28\.0/);
  assert.match(pSource,/signal stamina_changed\(current: float, maximum: float\)/);
  assert.match(pSource,/func _spend_stamina\(amount: float\)/);
  assert.match(pSource,/func _recover_stamina\(delta: float\)/);
  assert.match(pSource,/stamina_regen_delay_left/);
  assert.match(pSource,/stamina_changed\.emit\(stamina, max_stamina\)/);
  assert.match(pSource,/func _begin_dodge\(desired_direction: Vector3\)/);
  assert.match(pSource,/JOY_BUTTON_B/);
  assert.match(pSource,/event\.keycode == KEY_CTRL/);
  assert.match(pSource,/dodge_touch_id/);
  assert.match(pSource,/dodge_cooldown_left/);
  assert.match(pSource,/dodge_time_left \/ maxf\(0\.05, dodge_duration\)/);
  assert.match(pSource,/if not is_on_floor\(\) or dodge_time_left > 0\.0 or dodge_cooldown_left > 0\.0/);
  assert.match(pSource,/func _try_step_up\(horizontal_motion: Vector3\)/);
  assert.match(pSource,/if dodge_time_left <= 0\.0:[\s\S]*_try_step_up/);
});


test('desktop mouse capture starts only after an explicit user click',()=>{
  assert.match(pSource,/Input\.mouse_mode = Input\.MOUSE_MODE_VISIBLE\s*$/m);
  assert.match(pSource,/event is InputEventMouseButton and event\.pressed and Input\.mouse_mode == Input\.MOUSE_MODE_VISIBLE[\s\S]*Input\.mouse_mode = Input\.MOUSE_MODE_CAPTURED/);
});


test('GLB preflight validates the binary container and reports importable asset structure',async()=>{
 const {validateGlbFile}=await import('../src/store.js');
 const makeGlb=(json,binLength=0)=>{
  const encoded=new TextEncoder().encode(JSON.stringify(json));
  const jsonLength=Math.ceil(encoded.length/4)*4;
  const binaryLength=binLength?Math.ceil(binLength/4)*4:0;
  const total=12+8+jsonLength+(binaryLength?8+binaryLength:0);
  const bytes=new Uint8Array(total),view=new DataView(bytes.buffer);
  view.setUint32(0,0x46546c67,true);view.setUint32(4,2,true);view.setUint32(8,total,true);
  view.setUint32(12,jsonLength,true);view.setUint32(16,0x4e4f534a,true);
  bytes.fill(0x20,20,20+jsonLength);bytes.set(encoded,20);
  if(binaryLength){const at=20+jsonLength;view.setUint32(at,binaryLength,true);view.setUint32(at+4,0x004e4942,true);}
  return new Blob([bytes],{type:'model/gltf-binary'});
 };
 const valid=makeGlb({asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],materials:[{}],textures:[{}],animations:[{}],skins:[{}],buffers:[{byteLength:4}]},4);
 const report=await validateGlbFile(valid);
 assert.deepEqual(report,{version:'2.0',meshCount:1,primitiveCount:1,nodeCount:1,materialCount:1,textureCount:1,animationCount:1,skinCount:1,hasEmbeddedBinary:true});
});

test('GLB preflight rejects invalid headers, truncated lengths, external buffers and external textures',async()=>{
 const {validateGlbFile}=await import('../src/store.js');
 const makeGlb=json=>{
  const encoded=new TextEncoder().encode(JSON.stringify(json)),length=Math.ceil(encoded.length/4)*4,total=20+length;
  const bytes=new Uint8Array(total),view=new DataView(bytes.buffer);
  view.setUint32(0,0x46546c67,true);view.setUint32(4,2,true);view.setUint32(8,total,true);view.setUint32(12,length,true);view.setUint32(16,0x4e4f534a,true);
  bytes.fill(0x20,20);bytes.set(encoded,20);return bytes;
 };
 const base={asset:{version:'2.0'},scenes:[{}],nodes:[],meshes:[]};
 const invalidMagic=makeGlb(base);new DataView(invalidMagic.buffer).setUint32(0,0,true);
 await assert.rejects(()=>validateGlbFile(new Blob([invalidMagic])),/Invalid GLB magic/);
 const wrongVersion=makeGlb({asset:{version:'1.0'}});
 await assert.rejects(()=>validateGlbFile(new Blob([wrongVersion])),/not 2\.0/);
 const badLength=makeGlb(base);new DataView(badLength.buffer).setUint32(8,badLength.length+4,true);
 await assert.rejects(()=>validateGlbFile(new Blob([badLength])),/declared length/);
 const externalBuffer=makeGlb({...base,buffers:[{uri:'mesh.bin',byteLength:4}]});
 await assert.rejects(()=>validateGlbFile(new Blob([externalBuffer])),/external buffer/);
 const externalTexture=makeGlb({...base,images:[{uri:'textures/albedo.png'}]});
 await assert.rejects(()=>validateGlbFile(new Blob([externalTexture])),/external image/);
});
