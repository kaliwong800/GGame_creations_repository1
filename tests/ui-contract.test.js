import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Build 46 editor environment includes sky, ground texture and distant scenery', () => {
 const viewport = read('../src/viewport.js');
 for (const marker of ['this.createEditorEnvironment(device)', 'skyCanvas', 'skyGradient', 'groundCanvas', 'Distant Island Ridge', 'Distant Tree']) {
  assert.ok(viewport.includes(marker), `missing environment feature: ${marker}`);
 }
 assert.match(viewport, /Distant Island Ridge[\s\S]*?setLocalPosition\(Math\.cos\(angle\)\*radius,-7\+/);
});

test('gore_island Creator Studio uses one consistent product identity', () => {
 const html = read('../index.html');
 const manifest = read('../public/manifest.webmanifest');
 assert.match(html, /<title>gore_island Creator Studio<\/title>/);
 assert.match(html, /<strong>GORE_ISLAND<\/strong>/);
 assert.match(html, /GORE_ISLAND \/ WORLD 01/);
 assert.match(manifest, /gore_island Creator Studio/);
});

test('mascot script classes match animated SVG and CSS hooks', () => {
 const main = read('../src/main.js');
 const css = read('../src/style.css');
 for (const name of ['is-it', 'is-running', 'is-resting', 'tag-flash']) assert.ok(main.includes(name));
 assert.ok(css.includes('.aero-mascot .aero-arm'));
 assert.ok(css.includes('.aero-mascot .aero-leg'));
 assert.ok(css.includes('var(--facing'));
 assert.ok(css.includes('@keyframes tag-pop'));
 assert.match(css, /prefers-reduced-motion:reduce[^}]*\.aero-arm[^}]*\.aero-leg/);
});

test('terrain authoring controls connect to persistent sculpted mesh data', () => {
 const html = read('../index.html');
 const main = read('../src/main.js');
 const viewport = read('../src/viewport.js');
 const documentModel = read('../src/document.js');
 assert.match(html, /data-create="terrain"/);
 assert.match(html, /data-mode="sculpt"/);
 assert.match(html, /data-mode="lower"/);
 assert.match(html, /terrainBrushRadius/);
 assert.match(main, /viewport\.sculptRadius=Number/);
 assert.match(documentModel, /sculptTerrain\(id,x,z/);
 assert.match(viewport, /new pc\.Mesh\(this\.app\.graphicsDevice\)/);
 assert.match(viewport, /pc\.calculateNormals\(positions,indices\)/);
 assert.match(viewport, /rayTriangleDistance/);
 assert.match(viewport, /screenRay\(x,y\)[\s\S]*?this\.canvas\.width\/width/);
});

test('mobile undo and redo controls remain in the persistent bottom toolbar',()=>{const html=read('../index.html');assert.match(html,/<div class="project-tools">[\s\S]*?id="undo"[\s\S]*?id="redo"[\s\S]*?id="exportProject"/);});

test('service worker invalidates cached pre-terrain editor assets',()=>{const worker=read('../public/sw.js');assert.match(worker,/gore-island-creator-v5/);});

test('gore_island Creator Studio ships a reusable farm prefab shelf and editable PBR controls',()=>{const html=read('../index.html');const main=read('../src/main.js');const prefabs=read('../src/prefabs.js');const doc=read('../src/document.js');for(const name of ['farmhouse','barn','silo','pine','cornfield','windmill','tower','wreck'])assert.match(html,new RegExp('data-prefab="'+name+'"'));assert.match(main,/createPrefab\(b\.dataset\.prefab/);assert.match(doc,/addMany\(items/);assert.match(doc,/roughness/);assert.match(prefabs,/createStarterWorld/);});
test('foliage paint places reusable tree prefabs on ray-hit terrain and commits one stroke',()=>{const viewport=read('../src/viewport.js');assert.match(viewport,/paintFoliageAt\(x,y\)/);assert.match(viewport,/terrainHitAt\(x,y\)/);assert.match(viewport,/createPrefab\('pine'/);assert.match(viewport,/if\(foliage&&this\.foliageChanged\)\{this\.model\.commit\(\)/);});
test('mobile layout uses full-width viewport and collapsible editing drawers',()=>{const html=read('../index.html');const css=read('../src/style.css');assert.match(html,/id="toggleOutliner"/);assert.match(html,/id="toggleInspector"/);assert.match(css,/\.left-panel\.mobile-open/);assert.match(css,/\.inspector\.mobile-open/);assert.match(css,/\.viewport-wrap\{position:absolute;inset:5px/);});
test('preview routes use separate local project namespaces',()=>{const store=read('../src/store.js');assert.match(store,/route\.startsWith\('review-'\)/);assert.match(store,/databaseName=preview\?'gorecreations-'/);});

test('three review builds have distinct camera starts and relative asset paths',()=>{const main=read('../src/main.js');const html=read('../index.html');const pkg=JSON.parse(read('../package.json'));assert.match(main,/reviewMode==='archipelago'\?\[0,0,0\]:reviewMode==='farm-island'\?\[-145,0,-125\]/);assert.match(main,/reviewMode==='creator-shell'\?150/);assert.match(html,/src="\.\/src\/main\.js"/);assert.match(pkg.scripts.build,/--base=\.\//);});
test('new review build invalidates old offline editor shell',()=>{const sw=read('../public/sw.js');assert.match(sw,/gore-island-creator-v5/);});

test('GitHub Pages repository prefix does not break review-mode detection or storage isolation',()=>{const main=read('../src/main.js');const store=read('../src/store.js');assert.match(main,/location\.pathname\.split\('\/'\)\.filter\(Boolean\)\.at\(-1\)/);assert.match(store,/pathname\.split\('\/'\)\.filter\(Boolean\)\.at\(-1\)/);});


test('visual-only Aero overlay keeps mascots visible on mobile and restores layered water/Y2K glass styling',()=>{
 const css=read('../src/style.css');
 assert.match(css,/VISUAL-ONLY RESTORE/);
 assert.match(css,/\.aero-mascot-layer\{display:block!important;z-index:3\}/);
 assert.match(css,/@media\(max-width:850px\)\{\s*\.aero-mascot-layer\{display:block!important\}/);
 assert.match(css,/radial-gradient\(ellipse 2px 12px at 8% 19%/);
 assert.match(css,/linear-gradient\(132deg,transparent 0 23%/);
 assert.match(css,/border-radius:999px/);
});

test('gore_island tag mascots layer over glass but remain behind header text',()=>{
 const html=read('../index.html'),css=read('../src/style.css');
 assert.ok(html.includes('</footer><div id="aeroMascotLayer" class="aero-mascot-layer" aria-hidden="true"></div></div>'));
 assert.ok(css.includes('.aero-mascot-layer{position:absolute;inset:0;z-index:3'));
 assert.ok(css.includes('.topbar>*,.main-menu>*{position:relative;z-index:4'));
});
test('gore_island tag players chase, flee and reverse direction on handoff',()=>{
 const main=read('../src/main.js');
 assert.match(main,/const forwardGap=\(\)=>/);
 assert.match(main,/tagger=runner;runner=oldTagger;direction\*=-1/);
 assert.match(main,/classList\.toggle\('is-chasing',i===tagger\)[\s\S]*?classList\.toggle\('is-fleeing',i===runner\)/);
});

test('gore_island includes the small waving emerald mascot in the lower-right corner',()=>{const main=read('../src/main.js'),css=read('../src/style.css');assert.match(main,/aero-wave-mascot/);assert.match(css,/\.aero-wave-mascot\{position:fixed;right:10px;bottom:43px/);assert.match(css,/@keyframes mascot-wave/);});

test('Build 46 keeps the Creator, World Map, First-Person and Play Game top tabs',()=>{
 const html=read('../index.html'),main=read('../src/main.js');
 for(const view of ['creator','map','inspect','game'])assert.ok(html.includes('data-view="'+view+'"'));
 assert.ok(html.includes('id="worldMap"'));
 assert.ok(html.includes('id="gameFrame"'));
 assert.match(main,/\$\('#gameReload'\)/);
 assert.match(main,/\$\('#gameView'\)\.hidden=view!=='game'/);
});
test('Build 46 keeps first-person knife and pistol controls and controller bindings',()=>{
 const player=read('../scripts/player.gd'),zombie=read('../scripts/zombie.gd'),world=read('../scripts/archipelago.gd');
 assert.match(player,/camera\.current = true/);
 assert.match(player,/set_weapon\("knife"\)/);
 assert.match(player,/set_weapon\("pistol"\)/);
 assert.match(player,/InputEventJoypadMotion/);
 assert.match(player,/InputEventScreenDrag/);
 assert.match(zombie,/func take_damage/);
 assert.ok(!world.includes('ConeMesh.new()'));
});
test('Build 46 exports the playable Godot world into the Creator Studio game tab',()=>{
 const preset=read('../export_presets.cfg'),workflow=read('../.github/workflows/pages.yml');
 assert.match(preset,/name="Web"/);
 assert.match(workflow,/--export-release "Web" build\/site\/game\/index.html/);
 assert.match(workflow,/test -s build\/site\/game\/index\.wasm/);
});

test('Godot farm barns slide open with controller X or the mobile USE button',()=>{
 const arch=read('../scripts/archipelago.gd'),player=read('../scripts/player.gd');
 assert.match(arch,/func barn\(pos: Vector3\)/);
 assert.match(arch,/func _toggle_nearest_barn/);
 assert.match(arch,/left\.position\.x = move_toward/);
 assert.match(player,/interact_button\.button_index = JOY_BUTTON_X/);
 assert.match(player,/USE \/ DOOR/);
});
test('project export and import preserve the gore_island project format',()=>{
 const main=read('../src/main.js');
 assert.match(main,/a\.download='gore_island-project\.json'/);
 assert.match(main,/GoreIslandCreatorProject/);
});

test('farm starter scene includes the white farmhouse, antique props and interactive barns',()=>{
 const prefab=read('../src/prefabs.js'),world=read('../scripts/archipelago.gd');
 assert.match(prefab,/Antique rifle wooden stock/);
 assert.match(prefab,/Triangular American flag/);
 assert.match(world,/func farmhouse\(pos: Vector3\)/);
 assert.match(world,/Antique wall-mounted rifle/);
 assert.match(world,/func barn\(pos: Vector3\)/);
 assert.equal((world.match(/barn\(FARM \+ Vector3/g)||[]).length,2);
});

test('world difficulty progresses from farm walkers to bridge mutants and level-15 tech zombies',()=>{
 const world=read('../scripts/archipelago.gd'),mutant=read('../scripts/mutated_zombie.gd'),tech=read('../scripts/tech_zombie.gd');
 assert.match(world,/FarmWalker_%02d/);
 assert.match(world,/BridgeMutant_%02d/);
 assert.match(world,/TechZombie_Level15_%02d/);
 assert.match(mutant,/@export var max_health := 135/);
 assert.match(tech,/@export var level := 15/);
 assert.match(tech,/emission_enabled = true/);
});

test('playable world connects the central island to all four corner islands',()=>{
 const world=read('../scripts/archipelago.gd');
 assert.match(world,/func land_bridge\(from: Vector3, to: Vector3, width: float\)/);
 assert.equal((world.match(/land_bridge\(Vector3\.ZERO,/g)||[]).length,4);
 assert.match(world,/shape\.size = mesh\.size/);
});
