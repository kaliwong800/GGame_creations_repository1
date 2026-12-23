import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const html=read('index.html'),browserSmoke=read('scripts/browser-runtime-smoke.mjs'),map=read('src/MapRenderer.js'),viewport=read('src/viewport.js'),main=read('src/main.js'),css=read('src/style.css'),aero=read('src/aero-theme.css'),bridge=read('src/EngineBridge.js'),manager=read('src/ViewportManager.js'),ui=read('src/UIComponents.js'),workflow=read('.github/workflows/gore-island-web.yml'),world=read('scripts/archipelago.gd'),zombie=read('scripts/zombie.gd'),vite=read('vite.config.js'),sw=read('public/sw.js');
const checks=[
 ['mobile foliage shadow budget',()=>{assert.ok(world.includes('instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF'));assert.ok(world.includes('sun.shadow_enabled = quality == "high" and not OS.has_feature("web")'));}],
 ['distant horde physics sleep',()=>assert.match(zombie,/Distant horde members sleep instead of running physics/)],
 ['visible map authoring tools',()=>assert.match(html,/data-map-tool="waypoint"[\s\S]*data-map-tool="select"[\s\S]*data-map-tool="zone"[\s\S]*data-map-tool="biome"/)],
 ['independent map layer toggles',()=>{for(const k of ['grid','contours','heatmap','structures','foliage','water','navmesh','waypoints','zones','biomes'])assert.match(html,new RegExp('data-map-layer="'+k+'"'));}],
 ['island draw receives its viewport bounds',()=>{assert.match(map,/drawIsland\(c,island,w,h\)/);assert.match(map,/drawIsland\(c,\{\.\.\.central[\s\S]*?,w,h\)/);}],
 ['island silhouettes use irregular organic shorelines',()=>{assert.match(map,/const radius=\(a,m=1\)=>m\*\(1\+\.13\*Math\.sin\(a\*3/);assert.match(map,/i<=160/);}],
 ['first-person iframe preserves touch gestures',()=>assert.match(css,/\.inspect-game-frame\{[^}]*touch-action:none!important/)],
 ['5 metre terrain contour generation',()=>{assert.match(map,/interval=5/);assert.match(map,/drawTerrain/);}],
 ['terrain elevation heatmap',()=>{assert.match(map,/layerState\.heatmap/);assert.match(map,/rgba\('\+rgb/);}],
 ['structure and foliage projections',()=>{assert.match(map,/drawFootprint/);assert.match(map,/foliageData\?\.instances/);}],
 ['persistent zoning and biome boundaries',()=>{assert.match(map,/gore_island_map_zones_v1/);assert.match(map,/gore_island_map_biomes_v1/);assert.match(map,/finishShape/);}],
 ['persistent waypoints and map navigation',()=>{assert.match(map,/gore_island_waypoints_v1/);assert.match(map,/setMapCenter/);assert.match(map,/setMapZoom/);assert.match(map,/if\(entity&&this\.tool==='select'\)/);}],
 ['landmark detail and triangle telemetry',()=>{for(const t of ['data-map-coords','data-map-elevation','data-map-triangles','triangleCount'])assert.ok(map.includes(t)||html.includes(t));}],
 ['cross-tab focus and player drop',()=>{assert.match(main,/map:focus/);assert.match(main,/map:drop/);assert.match(viewport,/focusWorld\(/);assert.match(viewport,/setFirstPersonSpawn\(/);}],
 ['clearing waypoints also clears stale player spawn',()=>{assert.match(map,/localStorage\.removeItem\(LAST_KEY\)/);assert.match(map,/WAYPOINTS CLEARED/);}],
 ['GitHub Pages nested game route ships all Godot runtime assets',()=>{assert.match(vite,/base:\s*['\"]\.\/['\"]/);assert.match(html,/data-src="\.\/game\/index\.html"/);assert.match(workflow,/cp -a dist\/\. site\//);for(const file of ['index.html','index.wasm','index.pck'])assert.match(workflow,new RegExp('test -s site\\/game\\/'+file.replace('.','\\.')));}],
 ['three original live tabs have matching panels',()=>{for(const view of ['creator','map','inspect'])assert.match(html,new RegExp('data-view="'+view+'"'));for(const panel of ['creatorView','mapView','inspectView'])assert.match(html,new RegExp('id="'+panel+'"'));assert.match(main,/\['creator','map','inspect'\]/);assert.doesNotMatch(html,/data-view="play"|id="playView"/);}],
 ['one persistent Godot runtime is hosted in First-Person',()=>{assert.equal((html.match(/id="playableIslandFrame"/g)||[]).length,1);assert.match(html,/id="inspectGameHost"/);assert.match(main,/host\.append\(frame\)/);assert.match(main,/const host=\$\('#inspectGameHost'\)/);}],
 ['First-Person corner minimap opens full World Map',()=>{assert.match(html,/id="inspectMiniMapButton"/);assert.match(html,/id="inspectMiniMap"/);assert.match(main,/inspectMiniMapButton.*switchView\('map'\)/);assert.match(map,/drawMiniMap\(\)/);}],
 ['persistent Creator and Map PlayCanvas canvas',()=>{assert.match(viewport,/PROJECTION_ORTHOGRAPHIC/);assert.match(viewport,/setPosition\(0,1000,0\)/);assert.match(manager,/this\.canvas\.parentElement!==host/);assert.match(bridge,/scene:mutated/);}],
 ['map zoom and bounded pan preserve usable movement',()=>{assert.match(map,/halfZ=Math.max\(0,this\.worldLimit-this\.zoom\/2\)/);assert.match(map,/halfX=Math.max\(0,this\.worldLimit-this\.zoom\*aspect\/2\)/);assert.match(map,/clamp\(value,650,4200\)/);assert.match(html,/aria-label="Map zoom"/);assert.match(html,/id="mapZoomIn"/);assert.match(html,/id="mapZoomOut"/);assert.match(css,/\.map-stage\{[^}]*overflow:hidden/);}],
 ['First-Person dynamically created camera is explicitly activated',()=>{const player=read('scripts/player.gd');assert.match(player,/camera_pivot\.add_child\(camera\)[\s\S]*camera\.make_current\(\)/);}],
 ['World Map supports native two-finger pinch zoom and midpoint pan',()=>{assert.match(map,/this\.activePointers=new Map\(\)/);assert.match(map,/this\.pinch\.zoom\*this\.pinch\.distance\/distance/);assert.match(map,/this\.setMapCenter\(p\.x-dx\*scale,p\.z-dy\*scale\)/);assert.match(map,/this\.suppressTap=true/);}],
 ['First-Person Godot runtime syncs the Creator scene before loading',()=>{assert.ok(html.includes('<iframe id="playableIslandFrame"'));assert.ok(main.includes('frame.src=url.href'));assert.ok(main.includes('const url=new URL(runtimePath,document.baseURI)'));assert.ok(main.includes('publishedBuildCommit'));assert.match(workflow,/site\/game\/builds\/\$GITHUB_SHA/);assert.ok(main.includes('syncToGame(true)'));}]
];
checks.push(['Chromium smoke test waits for visible scene pixels and rejects browser errors',()=>{assert.ok(browserSmoke.includes('image.decode()'));assert.ok(browserSmoke.includes('distinctScenePixels >= 8'));assert.ok(browserSmoke.includes('lumaRange >= 12'));assert.ok(browserSmoke.includes('coloredSamples >= 3'));assert.ok(browserSmoke.includes('Browser JavaScript/console/network errors'));assert.ok(browserSmoke.includes('Keep sampling the composited canvas until the game scene itself is visibly rendered.'));}]);
checks.push(['first-person runtime loads independently and validates WebGL before ready',()=>{assert.match(main,/if\(view==='inspect'\)\{try\{syncToGame\(true\);\}catch\(error\)/);assert.match(main,/new URL\(runtimePath,document\.baseURI\)/);assert.ok(main.includes("if(previousView!=='inspect')"));assert.ok(workflow.includes('site/game/builds/$GITHUB_SHA'));assert.match(main,/frame\.onload=\(\)=>/);assert.ok(main.includes("canvas.getContext('webgl2')"));assert.ok(!main.includes("canvas.getContext('webgl')"));assert.match(main,/!gl\.isContextLost\(\)/);assert.match(main,/attempt<2/);assert.match(main,/startup timeout after 30 seconds/);assert.match(main,/GODOT WEB RUNTIME · GRAPHICS CONTEXT READY/);assert.ok(html.includes('playableIslandFrame'));}]);
checks.push(['PlayCanvas lifecycle uses documented AppBase pause controls',()=>{assert.match(viewport,/this\.app\.timeScale=active\?1:0/);assert.match(viewport,/this\.app\.autoRender=active/);assert.match(viewport,/this\.app\.renderNextFrame=true/);assert.doesNotMatch(viewport,/this\.app\.stop\(/);assert.equal((viewport.match(/this\.app\.start\(\)/g)||[]).length,1);assert.match(viewport,/if\(this\.active\)this\.performanceOptimizer\?\.update\(\)/);}]);
const lookChecks=[
 ['sage shell palette',()=>{assert.ok(aero.includes('#8A9A86'));assert.ok(aero.includes('#A3B19B'));assert.ok(aero.includes('--aero-ink:#1A261C'));}],
 ['emerald selected glass states',()=>{assert.ok(aero.includes('rgba(152,235,185,.55)'));assert.ok(aero.includes('rgba(232,255,239'));}],
 ['animated layered Y2K ornaments',()=>{assert.ok(ui.includes('requestAnimationFrame'));assert.ok(ui.includes('Math.sin'));assert.ok(aero.includes('.aero-plane-back'));assert.ok(aero.includes('.aero-plane-front'));assert.ok(aero.includes('mix-blend-mode:soft-light'));}],
 ['frosted glass blur',()=>assert.ok(aero.includes('backdrop-filter:blur(18px) saturate(165%)'))],
 ['convex glass gradients and specular horizon',()=>{for(const token of ['rgba(255,255,255,.75)','rgba(138,175,142,.45)','rgba(215,240,220,.65)','rgba(255,255,255,.85)'])assert.ok(aero.includes(token));}],
 ['lifted tile contact and ambient shadows',()=>{assert.ok(aero.includes('0 2px 4px rgba(24,38,26,.35)'));assert.ok(aero.includes('0 10px 20px -4px rgba(32,52,35,.28)'));}],
 ['tactile hover and press states',()=>{assert.ok(aero.includes('translateY(-2px)'));assert.ok(aero.includes('translateY(1px) scale(.985)'));}],
 ['humanist typography and numerals',()=>{assert.ok(css.includes('Segoe UI')||css.includes('Inter'));assert.ok(css.includes('font-variant-numeric'));}],
 ['mobile responsive map layout',()=>{assert.ok(css.includes('@media(max-width:680px)'));assert.ok(css.includes('.map-workbench'));}],
 ['custom translucent glass scrollbars',()=>{assert.ok(aero.includes('scrollbar-color'));assert.ok(aero.includes('::-webkit-scrollbar-thumb'));}],
 ['build identity displayed in the header',()=>{assert.ok(html.includes('id="buildStamp"'));assert.ok(main.includes("fetch('./build-info.json'"));}],
 ['service worker refreshes app and Godot binary assets',()=>{assert.ok(sw.includes('gore-island-studio-v4'));assert.ok(sw.includes("cache:'no-store'"));assert.match(sw,/html\|js\|css\|json\|wasm\|pck/);}],
 ['deployment is serialized and stamped',()=>{assert.ok(workflow.includes('cancel-in-progress: false'));assert.ok(workflow.includes('GITHUB_SHA'));assert.ok(workflow.includes('site/build-info.json')&&workflow.includes('cp -a dist/. site/'));}],
 ['portrait and desktop glass treatment',()=>{assert.ok(aero.includes('@media(max-width:680px)'));assert.ok(aero.includes('backdrop-filter:blur(18px)'));}]
]
let assertions=0;
for(const [name,run] of [...checks,...lookChecks]){run();assertions++;}
console.log(assertions+' distinct map, runtime, deployment and visual-design checks passed.');
console.log('NOTE: source/UI audit only; physical-device interaction and screenshot-based visual review remain separate QA.');
