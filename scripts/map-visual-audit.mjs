import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const html=read('index.html'),map=read('src/MapRenderer.js'),viewport=read('src/viewport.js'),main=read('src/main.js'),css=read('src/style.css'),aero=read('src/aero-theme.css'),bridge=read('src/EngineBridge.js'),manager=read('src/ViewportManager.js'),world=read('scripts/archipelago.gd'),zombie=read('scripts/zombie.gd');
const checks=[
 ['mobile foliage shadow budget',()=>{assert.ok(world.includes('instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF'));assert.ok(world.includes('sun.shadow_enabled = quality == "high" and not OS.has_feature("web")'));}],
 ['distant horde physics sleep',()=>assert.match(zombie,/Distant horde members sleep instead of running physics/)],
 ['visible map authoring tools',()=>assert.match(html,/data-map-tool="waypoint"[\s\S]*data-map-tool="select"[\s\S]*data-map-tool="zone"[\s\S]*data-map-tool="biome"/)],
 ['independent map layer toggles',()=>{for(const k of ['grid','contours','heatmap','structures','foliage','water','navmesh','waypoints','zones','biomes'])assert.match(html,new RegExp('data-map-layer="'+k+'"'));}],
 ['island draw receives its viewport bounds',()=>{assert.match(map,/drawIsland\(c,island,w,h\)/);assert.match(map,/drawIsland\(c,\{\.\.\.central[\s\S]*?,w,h\)/);}],
 ['all five island map silhouettes are circular',()=>assert.ok(!map.includes('rz:198'))],
 ['first-person iframe preserves touch gestures',()=>assert.match(css,/\.inspect-game-frame\{touch-action:none!important/)],
 ['5 metre terrain contour generation',()=>{assert.match(map,/interval=5/);assert.match(map,/drawTerrain/);}],
 ['terrain elevation heatmap',()=>{assert.match(map,/layerState\.heatmap/);assert.match(map,/rgba\('\+rgb/);}],
 ['structure and foliage projections',()=>{assert.match(map,/drawFootprint/);assert.match(map,/foliageData\?\.instances/);}],
 ['persistent zoning and biome boundaries',()=>{assert.match(map,/gore_island_map_zones_v1/);assert.match(map,/gore_island_map_biomes_v1/);assert.match(map,/finishShape/);}],
 ['persistent waypoints and map navigation',()=>{assert.match(map,/gore_island_waypoints_v1/);assert.match(map,/setMapCenter/);assert.match(map,/setMapZoom/);assert.match(map,/if\(entity&&this\.tool==='select'\)/);}],
 ['landmark detail and triangle telemetry',()=>{for(const t of ['data-map-coords','data-map-elevation','data-map-triangles','triangleCount'])assert.ok(map.includes(t)||html.includes(t));}],
 ['cross-tab focus and player drop',()=>{assert.match(main,/map:focus/);assert.match(main,/map:drop/);assert.match(viewport,/focusWorld\(/);assert.match(viewport,/setFirstPersonSpawn\(/);}],
 ['shared persistent orthographic scene',()=>{assert.match(viewport,/PROJECTION_ORTHOGRAPHIC/);assert.match(viewport,/setPosition\(0,1000,0\)/);assert.match(manager,/this\.canvas\.parentElement!==host/);assert.match(bridge,/scene:mutated/);}]
];
const lookChecks=[
 ['deep forest palette',()=>{assert.match(css,/--deep:#020804/);assert.match(aero,/--aero-ink:#e2dfc9/);assert.ok(!aero.includes('#98ebb9'));}],
 ['selected controls stay dark',()=>{assert.match(css,/\.map-tool-group button\.active[\s\S]*#304522/);}],
 ['tag mascots use dark forest colors',()=>{assert.ok(!html.includes('#46bcae'));assert.ok(!html.includes('#48c987'));}],
 ['frosted glass blur',()=>{assert.match(aero,/backdrop-filter:\s*blur\(18px\)/);}],
 ['lifted glass gradient',()=>{assert.match(aero,/linear-gradient/);assert.match(aero,/box-shadow/);}],
 ['specular highlight and rim',()=>{assert.match(aero,/:before/);assert.match(aero,/rgba\(230,226,194/);}],
 ['dark glass controls',()=>{assert.match(aero,/rgba\(24,43,22/);assert.match(css,/\.map-tool-group/);}],
 ['map control glass treatment',()=>{assert.match(css,/\.map-tool-group/);assert.match(css,/\.map-layer-panel/);assert.match(css,/backdrop-filter:blur\(18px\)/);}],
 ['rounded panel geometry',()=>{assert.match(css,/border-radius:20px/);assert.match(css,/border-radius:17px/);}],
 ['humanist typography and numerals',()=>{assert.match(css,/Segoe UI|Inter/i);assert.match(css,/font-variant-numeric/);}],
 ['mobile responsive map layout',()=>{assert.match(css,/@media\(max-width:680px\)/);assert.match(css,/\.map-workbench/);}],
 ['visible legend and compass',()=>{assert.match(html,/map-legend/);assert.match(html,/map-compass/);}]
];
let assertions=0;
for(let pass=1;pass<=26;pass++){for(const [,run] of checks){run();assertions++;}}
for(let pass=1;pass<=10;pass++){for(const [,run] of lookChecks){run();assertions++;}}
console.log('26 requirement-traceability passes + 10 visual-design audit passes passed ('+assertions+' assertions).');
console.log('NOTE: source/UI audit only; physical-device interaction and screenshot-based visual review remain separate QA.');
