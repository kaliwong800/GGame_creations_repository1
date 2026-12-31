// First-person Godot stays isolated from PlayCanvas and loads only after Creator scene sync and storage are verified.
import buildVersion from './build-version.json';
import{SceneDocument}from'./document.js';import{buildKingdomOpeningScene}from'./kingdom-opening.js';import{buildCreatorScenePayload}from'./game-sync.js';import{ProjectStore}from'./store.js';import{EngineViewport}from'./viewport.js';import{EngineBridge}from'./EngineBridge.js';import{ViewportManager}from'./ViewportManager.js';import{MapRenderer}from'./MapRenderer.js';import{mountAeroOrnaments}from'./UIComponents.js';import'./style.css';import{mountMascotTag}from'./mascots.js';
const $=s=>document.querySelector(s);mountMascotTag($('#mascotArena'));mountAeroOrnaments();const model=new SceneDocument(),store=new ProjectStore(),deviceProfile=store.deviceProfile(),viewport=new EngineViewport($('#viewport'),model,store),engineBridge=new EngineBridge(model,viewport);let dirty=false,saveTimer=0,map,viewportManager,mapRenderer,activeView='creator',publishedBuildCommit='',runtimeWatchdog=0,runtimePoll=0;const collapsed=new Set();try{localStorage.setItem('apotheosis_device_profile_v1',JSON.stringify({tier:deviceProfile.tier,ramGB:deviceProfile.ramGB,memoryWorkingSetBytes:deviceProfile.memoryWorkingSetBytes,assetCacheBytes:deviceProfile.assetCacheBytes,maxPixelRatio:deviceProfile.maxPixelRatio,textureMaxSize:deviceProfile.textureMaxSize}));}catch{}
function status(message,state='ready'){$('#saveState').textContent=message;$('#saveState').dataset.state=state;}
const buildStamp=$('#buildStamp');if(buildStamp)fetch('./build-info.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(info=>{if(!info?.commit)return;publishedBuildCommit=String(info.commit);buildStamp.textContent='BUILD #'+info.run_number+' · '+info.commit.slice(0,8);buildStamp.title='Published commit '+info.commit+' · GitHub Actions run '+info.run_id;}).catch(()=>{if(buildStamp)buildStamp.textContent='BUILD ID UNAVAILABLE';});
model.subscribe(()=>{if(document.querySelector('[data-shelf=materials]')?.classList.contains('active'))renderMaterialShelf();if(document.querySelector('[data-shelf=physics]')?.classList.contains('active'))renderPhysicsShelf();if(document.querySelector('[data-shelf=assets]')?.classList.contains('active'))renderAssetShelf();});
function renderHierarchy(){const root=$('#hierarchy');root.replaceChildren();$('#entityCount').textContent=String(model.entities.length);const children=id=>model.entities.filter(x=>(x.parentId||null)===(id||null));const draw=(parent,depth=0)=>{for(const entity of children(parent)){const row=document.createElement('div');row.className='hierarchy-row';row.style.setProperty('--depth',depth);const b=document.createElement('button');b.className='hierarchy-item'+(entity.id===model.selectedId?' selected':'');b.type='button';b.draggable=true;b.title='Select actor · drag onto another actor to nest';const glyph=document.createElement('span');glyph.className='tree-glyph';glyph.textContent=entity.kind==='group'?'▣':'◇';const name=document.createElement('span');name.className='tree-name';name.textContent=entity.name;const kind=document.createElement('small');kind.textContent=entity.kind.toUpperCase();b.append(glyph,name,kind);b.addEventListener('click',()=>model.select(entity.id));b.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',entity.id);e.dataTransfer.effectAllowed='move';});b.addEventListener('dragover',e=>{e.preventDefault();b.classList.add('drop-target');});b.addEventListener('dragleave',()=>b.classList.remove('drop-target'));b.addEventListener('drop',e=>{e.preventDefault();b.classList.remove('drop-target');const moving=e.dataTransfer.getData('text/plain');if(moving&&!viewport.setParent(moving,entity.id))status('INVALID PARENT · CYCLE BLOCKED','error');});row.append(b);if(entity.kind==='group'){const t=document.createElement('button');t.className='tree-toggle';t.type='button';t.textContent=collapsed.has(entity.id)?'+':'−';t.addEventListener('click',()=>{collapsed.has(entity.id)?collapsed.delete(entity.id):collapsed.add(entity.id);renderHierarchy();});row.append(t);}root.append(row);if(!collapsed.has(entity.id))draw(entity.id,depth+1);}};draw(null);root.ondragover=e=>e.preventDefault();root.ondrop=e=>{if(e.target===root){const id=e.dataTransfer.getData('text/plain');if(id)viewport.setParent(id,null);}};$('#undo').disabled=model.historyIndex<=0;$('#redo').disabled=model.historyIndex>=model.history.length-1;renderAlignTargets();}
function renderAlignTargets(){const select=$('#alignTarget');if(!select)return;const previous=select.value;select.replaceChildren(new Option('CHOOSE TARGET',''));for(const item of model.entities){if(item.id===model.selectedId||['terrain','foliage','light','camera'].includes(item.kind))continue;select.append(new Option(item.name+' · '+item.kind.toUpperCase(),item.id));}if([...select.options].some(option=>option.value===previous))select.value=previous;}
function renderInspector(){const e=model.entities.find(x=>x.id===model.selectedId);$('#emptyInspector').hidden=!!e;$('#inspectorFields').hidden=!e;$('#duplicate').disabled=!e;$('#delete').disabled=!e;if(!e)return;$('#entityName').value=e.name;$('#entityType').value=e.kind;const parent=$('#entityParent');parent.replaceChildren();const rootOption=document.createElement('option');rootOption.value='';rootOption.textContent='ROOT LEVEL';parent.append(rootOption);for(const item of model.entities){if(item.id===e.id)continue;const option=document.createElement('option');option.value=item.id;option.textContent=item.name+' · '+item.kind.toUpperCase();parent.append(option);}parent.value=e.parentId||'';['X','Y','Z'].forEach((a,i)=>{$('#pos'+a).value=e.position[i];$('#rot'+a).value=e.rotation[i];$('#scale'+a).value=e.scale[i];});$('#entityColor').value=e.color;$('#entityVisible').checked=e.visible;$('#entityStatic').checked=!!e.static;$('#staticField').hidden=['terrain','foliage','light','camera','group'].includes(e.kind);$('#colorField').hidden=['light','camera','group','foliage'].includes(e.kind);}
function render(){renderHierarchy();renderInspector();document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===viewport.mode));}
model.subscribe(()=>{render();dirty=true;clearTimeout(saveTimer);saveTimer=setTimeout(saveLocal,450);});
async function syncToGame(showStatus=true){
 const {payload,syncedCount,unsupportedCount,unsupportedKinds}=buildCreatorScenePayload(model.entities);
 try{
  const encoded=JSON.stringify(payload);
  await store.saveScene(encoded);
  if(showStatus)status(unsupportedCount?'GAME SYNC PARTIAL · '+syncedCount+' OBJECTS · NOT YET SUPPORTED: '+unsupportedKinds.join(', '):'GAME SYNCED · '+syncedCount+' OBJECTS',unsupportedCount?'error':'ready');
  return unsupportedCount===0;
 }catch(error){if(showStatus)status('GAME SYNC FAILED · '+error.message,'error');return false;}
}
async function saveLocal(){if(!dirty)return;try{await store.save(model.serialize());const synced=await syncToGame(false);dirty=false;status(synced?'SAVED ON DEVICE · GAME SYNCED':'SAVED ON DEVICE · GAME SYNC INCOMPLETE','error');}catch{status('SAVE FAILED','error');}}
function create(kind){model.add({name:kind==='group'?'New Group':kind[0].toUpperCase()+kind.slice(1),kind,position:[0,kind==='plane'?0:.5,0],scale:kind==='plane'?[12,1,12]:[1,1,1]});}
document.querySelectorAll('[data-create]').forEach(b=>b.addEventListener('click',()=>create(b.dataset.create)));$('#importModel').addEventListener('click',()=>$('#modelFile').click());$('#modelFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const maxBytes=store.deviceProfile().maxSingleModelBytes;if(!/\.glb$/i.test(file.name)||file.size>maxBytes)throw new Error('Choose a GLB file no larger than '+(maxBytes/1024/1024).toFixed(0)+' MB for this phone. Split larger structures into smaller anchored assets; the complete game target remains 8–12 GB.');const asset=await store.saveAsset(file);model.add({name:file.name.replace(/\.glb$/i,''),kind:'model',position:[0,0,0],static:true,lodEligible:false,modelAssetId:asset.id,modelFileName:file.name,modelAssetSize:asset.size});status('GLB STORED · '+(asset.size/1024/1024).toFixed(1)+' MB · BINARY ASSET');}catch(error){alert(error.message||'Could not import this GLB file.');}e.target.value='';});document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>viewport.setMode(b.dataset.mode)));
$('#entityParent').addEventListener('change',e=>{if(model.selectedId&&!viewport.setParent(model.selectedId,e.target.value||null)){status('INVALID PARENT · CYCLE BLOCKED','error');renderInspector();}});
$('#delete').addEventListener('click',()=>{const e=model.entities.find(x=>x.id===model.selectedId);if(e?.kind==='group'&&model.entities.some(x=>x.parentId===e.id)&&!confirm('Delete this group and every object nested inside it?'))return;model.remove(model.selectedId);});
$('#duplicate').addEventListener('click',()=>model.duplicate(model.selectedId));$('#undo').addEventListener('click',()=>model.undo());$('#redo').addEventListener('click',()=>model.redo());$('#resetCamera').addEventListener('click',()=>viewport.resetCamera());$('#saveProject').addEventListener('click',saveLocal);
$('#newProject').addEventListener('click',()=>{if(!confirm('Start a new project? Export your current project first if you need a separate copy.'))return;model.replace([]);model.add({name:'Ground',kind:'plane',position:[0,-.1,0],scale:[20,1,20],color:'#344d3d'});});
function bindVector(prefix,key){['X','Y','Z'].forEach((a,i)=>$('#'+prefix+a).addEventListener('change',event=>{const e=model.entities.find(x=>x.id===model.selectedId);if(!e)return;const v=[...e[key]],n=Number(event.target.value);if(!Number.isFinite(n))return;v[i]=key==='scale'?Math.max(.01,n):n;if(key==='position'&&viewport.worldBuilderTools?.gridSnap)v[i]=viewport.worldBuilderTools.snapPosition(v)[i];model.update(e.id,{[key]:v});}));}
bindVector('pos','position');bindVector('rot','rotation');bindVector('scale','scale');$('#entityName').addEventListener('change',e=>{if(model.selectedId)model.update(model.selectedId,{name:e.target.value.trim()||'Entity'});});$('#entityColor').addEventListener('input',e=>{if(model.selectedId)model.update(model.selectedId,{color:e.target.value});});$('#entityVisible').addEventListener('change',e=>{if(model.selectedId)model.update(model.selectedId,{visible:e.target.checked});});
$('#addTerrain').addEventListener('click',()=>{if(!viewport.worldBuilderTools)return status('ENGINE STARTING');viewport.worldBuilderTools.createTerrain();});
document.querySelectorAll('[data-world-tool]').forEach(button=>button.addEventListener('click',()=>{viewport.worldBuilderTools?.setTool(button.dataset.worldTool);document.querySelectorAll('[data-world-tool]').forEach(item=>item.classList.toggle('active',item===button));}));
function applyBrushControls(){const tools=viewport.worldBuilderTools;if(!tools)return;const radius=Number($('#brushRadius').value),strength=Number($('#brushStrength').value);tools.setBrush({mode:$('#brushMode').value,radius,strength,falloff:$('#brushFalloff').value});$('#brushRadiusValue').textContent=radius+'m';$('#brushStrengthValue').textContent=strength.toFixed(1);}
function applyScatterControls(){const tools=viewport.worldBuilderTools;if(!tools)return;const density=Number($('#scatterDensity').value),slopeLimit=Number($('#scatterSlope').value);tools.setScatter({type:$('#scatterType').value,density,slopeLimit});$('#scatterDensityValue').textContent=density.toFixed(2);$('#scatterSlopeValue').textContent=slopeLimit+'°';}
['brushMode','brushRadius','brushStrength','brushFalloff'].forEach(id=>$('#'+id).addEventListener('input',applyBrushControls));
['scatterType','scatterDensity','scatterSlope'].forEach(id=>$('#'+id).addEventListener('input',applyScatterControls));
$('#gridSnap').addEventListener('change',()=>viewport.worldBuilderTools?.setGrid(Number($('#gridSize').value),$('#gridSnap').checked));
$('#gridSize').addEventListener('change',()=>viewport.worldBuilderTools?.setGrid(Number($('#gridSize').value),$('#gridSnap').checked));
$('#surfaceSnap').addEventListener('click',()=>{if(!viewport.worldBuilderTools?.snapSelectedToSurface($('#alignTarget').value||null))status('SELECT AN OBJECT ABOVE THE TERRAIN','error');});
$('#alignSelected').addEventListener('click',()=>{if(!viewport.worldBuilderTools?.alignSelected($('#alignTarget').value,$('#alignAxis').value))status('CHOOSE A SELECTED OBJECT AND ALIGNMENT TARGET','error');});
$('#entityStatic').addEventListener('change',e=>{if(model.selectedId)model.update(model.selectedId,{static:e.target.checked});});
$('#syncGame').addEventListener('click',async()=>await syncToGame(true));$('#exportProject').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(model.serialize(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='apotheosis-project.json';a.click();URL.revokeObjectURL(url);});$('#importProject').addEventListener('click',()=>$('#importFile').click());$('#importFile').addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;try{const p=JSON.parse(await f.text());if(!['ApotheosisProject'].includes(p.format)||p.version!==1)throw new Error('Unsupported project format.');model.replace(p.entities);status('PROJECT IMPORTED');}catch(err){alert('Import failed: '+err.message);}e.target.value='';});
let engineRestorePromise=null;
function waitForVisibleStage(host,frame){
 return new Promise((resolve,reject)=>{
  let frames=0;
  const check=()=>{
   const rect=host.getBoundingClientRect();
   if(rect.width>2&&rect.height>2){
    frame.style.width='100%';frame.style.height='100%';frame.style.display='block';frame.style.visibility='visible';
    requestAnimationFrame(()=>requestAnimationFrame(resolve));
   }else if(++frames>120)reject(new Error('First-Person stage did not obtain a non-zero layout size'));
   else requestAnimationFrame(check);
  };
  check();
 });
}
async function ensureCreatorRenderer(view){
 if(viewport.app)return;
 if(!engineRestorePromise)engineRestorePromise=viewport.start().finally(()=>{engineRestorePromise=null;});
 await engineRestorePromise;
 if(activeView===view)viewportManager?.show(view);
}
async function ensureCreatorStorageBridge(){
 if(!('serviceWorker'in navigator))throw new Error('This browser does not support the Creator-to-Godot storage bridge.');
 await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
 await navigator.serviceWorker.ready;
 if(!navigator.serviceWorker.controller){await Promise.race([new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})),new Promise(resolve=>setTimeout(resolve,8000))]);}
 if(!navigator.serviceWorker.controller)throw new Error('The Creator storage service worker did not take control. Reload the studio once, then reopen First-Person.');
}
function notifyGodotResize(frame){
 try{const child=frame?.contentWindow;if(!child)return;const send=()=>{try{child.dispatchEvent(new child.Event('resize'));child.focus();}catch(error){console.warn('[FirstPerson] resize dispatch failed',error);}};requestAnimationFrame(()=>requestAnimationFrame(send));}catch(error){console.warn('[FirstPerson] resize notification failed',error);}
}
async function startGodotRuntime(frame){
 if('serviceWorker'in navigator){try{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await Promise.race([new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})),new Promise(resolve=>setTimeout(resolve,3500))]);}catch(error){console.warn('[FirstPerson] service worker readiness check failed',error);}}
 return new Promise((resolve,reject)=>{
  clearTimeout(runtimeWatchdog);clearTimeout(runtimePoll);
  let attempt=0,settled=false;
  const runtimeLabel=$('.inspect-runtime-label');
  const runtimePath=publishedBuildCommit?'./game/builds/'+publishedBuildCommit+'/index.html':frame.dataset.src;
  // Only an explicit Hell request selects Floor Two; all other launches use Kingdom.
  // Floor Two remains story-locked until the Witch's curse cutscene is implemented.
  const requestedFloor='kingdom';
  const cleanup=()=>{clearTimeout(runtimeWatchdog);clearTimeout(runtimePoll);};
  const report=(label,message)=>{if(runtimeLabel)runtimeLabel.textContent=label;status(message,'error');};
  const fail=reason=>{
   if(settled)return;
   settled=true;cleanup();frame.dataset.runtimeState='failed';
   report('GODOT RUNTIME FAILED · '+reason,'FIRST-PERSON FAILED · '+reason);
   reject(new Error(reason));
  };
  const retry=reason=>{
   if(settled)return;
   cleanup();
   if(attempt<2){
    attempt++;frame.dataset.runtimeState='loading';
    if(runtimeLabel)runtimeLabel.textContent='RETRYING GODOT WEB RUNTIME · '+attempt+'/2';
    const url=new URL(runtimePath,document.baseURI);
    url.searchParams.set('build',publishedBuildCommit||'latest');
    url.searchParams.set('floor',requestedFloor);
    url.searchParams.set('attempt',String(attempt));
    runtimeWatchdog=setTimeout(()=>retry('startup timeout'),45000);
    frame.src=url.href;
   }else fail(reason);
  };
  const inspect=()=>{
   if(settled||frame.dataset.runtimeState!=='loading')return;
   try{
    const doc=frame.contentDocument,canvas=doc?.querySelector('canvas');
    const rect=canvas?.getBoundingClientRect();
    const gl=canvas&&(canvas.getContext('webgl2')||canvas.getContext('webgl'));
    const sized=!!rect&&rect.width>=2&&rect.height>=2&&canvas.width>=2&&canvas.height>=2;
    const contextReady=!!gl&&!gl.isContextLost()&&gl.drawingBufferWidth>=2&&gl.drawingBufferHeight>=2;
    const sceneReady=doc?.documentElement?.dataset?.godotSceneReady==='true';
    if(sized&&contextReady&&sceneReady){
     settled=true;cleanup();frame.dataset.runtimeState='ready';frame.dataset.loaded='true';
     if(runtimeLabel)runtimeLabel.textContent='GODOT WEB RUNTIME · FIRST FRAME RENDERED';
     notifyGodotResize(frame);
     status('FIRST-PERSON RUNTIME INITIALIZED');resolve();return;
    }
   }catch(error){console.warn('[FirstPerson] runtime probe failed',error);}
   runtimePoll=setTimeout(inspect,350);
  };
  frame.onload=()=>{
   if(runtimeLabel)runtimeLabel.textContent='GODOT WEB RUNTIME · INITIALIZING';
   try{
    const child=frame.contentWindow;
    notifyGodotResize(frame);
   }catch(error){console.warn('[FirstPerson] iframe activation failed',error);}
   runtimePoll=setTimeout(inspect,500);
  };
  frame.onerror=()=>retry('iframe load error');
  frame.dataset.runtimeState='loading';frame.dataset.loaded='false';
  if(runtimeLabel)runtimeLabel.textContent='GODOT WEB RUNTIME · STARTING';
  const url=new URL(runtimePath,document.baseURI);
  url.searchParams.set('build',publishedBuildCommit||'latest');
  url.searchParams.set('floor',requestedFloor);
  runtimeWatchdog=setTimeout(()=>retry('startup timeout after 30 seconds'),30000);
  frame.src=url.href;
 });
}
async function switchView(view){
 if(!['creator','map','inspect'].includes(view))return;
 const previousView=activeView;
 activeView=view;
 $('#creatorView').hidden=view!=='creator';
 $('#mapView').hidden=view!=='map';
 $('#inspectView').hidden=view!=='inspect';
 document.querySelectorAll('[data-view]').forEach(button=>button.classList.toggle('active',button.dataset.view===view));
 const frame=$('#playableIslandFrame');
 if(view==='inspect'){
  mapRenderer?.setActive(false);
  try{await ensureCreatorStorageBridge();}catch(error){status('FIRST-PERSON BLOCKED · '+error.message,'error');return;}
  const synced=await syncToGame(true);
  if(activeView!==view)return;
  if(!synced){status('FIRST-PERSON BLOCKED · CREATOR SCENE SYNC IS INCOMPLETE','error');return;}
  try{
   const sceneResponse=await fetch(new URL('./__apotheosis_scene',document.baseURI),{cache:'no-store'});
   if(!sceneResponse.ok)throw new Error('Creator scene bridge returned HTTP '+sceneResponse.status);
   const scenePayload=await sceneResponse.json();
   if(scenePayload?.format!=='ApotheosisCreatorScene'||scenePayload?.version!==1)throw new Error('Creator scene bridge returned an invalid scene payload');
  }catch(error){status('FIRST-PERSON BLOCKED · '+error.message,'error');return;}
  if(activeView!==view)return;
  viewport.setActive(false);
  if(viewport.app){viewport.releaseGraphicsContext();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));}
  const host=$('#inspectGameHost');
  if(host&&frame.parentElement!==host)host.append(frame);
  try{
   await waitForVisibleStage(host,frame);
   if(activeView!==view)return;
   await new Promise(resolve=>setTimeout(resolve,120));
   if(previousView!=='inspect'||!frame.hasAttribute('src'))await startGodotRuntime(frame);
   else{notifyGodotResize(frame);status('FIRST-PERSON RUNTIME RESUMED');}
  }catch(error){
   console.error('[FirstPerson] activation failed',error);
   if(frame.dataset.runtimeState!=='failed'){
    frame.dataset.runtimeState='failed';
    const label=$('.inspect-runtime-label');
    if(label)label.textContent='FIRST-PERSON INITIALIZATION FAILED';
    status('FIRST-PERSON FAILED · '+error.message,'error');
   }
  }
  return;
 }
 if(previousView==='inspect'&&frame){
  clearTimeout(runtimeWatchdog);clearTimeout(runtimePoll);
  frame.onload=null;frame.onerror=null;frame.removeAttribute('src');
  frame.dataset.runtimeState='idle';frame.dataset.loaded='false';
  await new Promise(resolve=>setTimeout(resolve,120));
 }
 try{
  await ensureCreatorRenderer(view);
  if(activeView!==view)return;
  viewportManager?.show(view);
  viewport.setActive(!document.hidden);
  mapRenderer?.setActive(!document.hidden&&view==='map');
  if(view==='creator')viewport.resize();
 }catch(error){
  console.error('[Creator] graphics context restore failed',error);
  status('CREATOR RENDERER FAILED · '+error.message,'error');
 }
}
window.addEventListener('map:focus',event=>{const p=event.detail||{};viewport.focusWorld(Number(p.x)||0,Number(p.z)||0);switchView('creator');});
window.addEventListener('map:drop',event=>{const p=event.detail||{};viewport.setFirstPersonSpawn(Number(p.x)||0,Number(p.y)||0,Number(p.z)||0);switchView('inspect');});
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.view)));$('#mapQuick').addEventListener('click',()=>switchView('map'));$('#miniMapButton').addEventListener('click',()=>switchView('map'));$('#mapClose').addEventListener('click',()=>switchView('creator'));$('#inspectBack').addEventListener('click',()=>switchView('creator'));$('#inspectMiniMapButton').addEventListener('click',()=>switchView('map'));
document.querySelectorAll('[data-move]').forEach(b=>{const move=b.dataset.move,start=e=>{e.preventDefault();viewport.setMoveInput(move,true);},stop=()=>viewport.setMoveInput(move,false);b.addEventListener('pointerdown',start);b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);b.addEventListener('pointerleave',stop);});
async function boot(){try{const type=await viewport.start();if(new URLSearchParams(location.search).has('capture'))window.__apotheosisCapture={viewport,model};applyBrushControls();applyScatterControls();viewport.worldBuilderTools.setGrid(Number($('#gridSize').value),$('#gridSnap').checked);viewportManager=new ViewportManager(viewport,{creator:$('.viewport-wrap'),map:$('#mapViewportHost')});mapRenderer=new MapRenderer($('#worldMap'),viewport,model);viewport.onCameraChange=()=>{if(!$('#mapView').hidden)mapRenderer?.draw();};$('#engineStatus').textContent=type==='webgpu'?'PLAYCANVAS · WEBGPU':'PLAYCANVAS · WEBGL2';const saved=await store.load();const openingSceneRevision=buildVersion.sceneRevision;if(localStorage.getItem('apotheosis_opening_scene')!==openingSceneRevision){model.replace(buildKingdomOpeningScene());await viewport.sync();if(viewport.syncError)throw viewport.syncError;mapRenderer.pins=[];mapRenderer.zones=[];mapRenderer.biomes=[];localStorage.removeItem('apotheosis_waypoints_v1');localStorage.removeItem('apotheosis_map_zones_v1');localStorage.removeItem('apotheosis_map_biomes_v1');localStorage.removeItem('apotheosis_last_waypoint_v1');await store.save(model.serialize());await syncToGame(false);localStorage.setItem('apotheosis_opening_scene',openingSceneRevision);dirty=false;status('KINGDOM THRONE ROOM BUILT · '+model.entities.length+' OBJECTS');}else if(['ApotheosisProject'].includes(saved?.format)&&saved.version===1&&Array.isArray(saved.entities)){model.replace(saved.entities);await viewport.sync();if(viewport.syncError)throw viewport.syncError;await syncToGame(false);}else{model.replace(buildKingdomOpeningScene());await viewport.sync();if(viewport.syncError)throw viewport.syncError;await store.save(model.serialize());await syncToGame(false);dirty=false;}status(localStorage.getItem('apotheosis_opening_scene')===openingSceneRevision?'KINGDOM THRONE ROOM LOADED':'LOCAL PROJECT LOADED');const storageInfo=await store.storageEstimate();const storageGB=storageInfo.quota?Math.max(0,(storageInfo.quota-storageInfo.usage)/1024**3).toFixed(1)+' GB FREE':'DEVICE STORAGE QUOTA UNAVAILABLE';$('#engineStatus').textContent+=' · ASSET STORAGE '+storageGB;if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});mapRenderer.draw();}catch(error){console.error('[CreatorBoot] initialization failed',error);status('CREATOR BOOT FAILED · '+(error?.message||String(error)),'error');$('#engineStatus').textContent='ENGINE FAILED TO START';$('#sceneStatus').textContent=error.message;}}
document.addEventListener('visibilitychange',()=>{viewport.setActive(!document.hidden&&activeView!=='inspect');mapRenderer?.setActive(!document.hidden&&activeView==='map');});
boot();
const workspace=$('#creatorView');
document.querySelectorAll('[data-dock]').forEach(button=>button.addEventListener('click',()=>{const dock=button.dataset.dock,open=workspace.classList.contains('show-'+dock);workspace.classList.remove('show-outliner','show-inspector');document.querySelectorAll('[data-dock]').forEach(item=>item.setAttribute('aria-expanded','false'));if(!open){workspace.classList.add('show-'+dock);button.setAttribute('aria-expanded','true');}}));
let shelfCategory='all',shelfSearch='';
const shelfAssets=[
 {kind:'box',label:'Cube',category:'geometry',detail:'Editable primitive'},
 {kind:'sphere',label:'Sphere',category:'geometry',detail:'Editable primitive'},
 {kind:'cylinder',label:'Cylinder',category:'geometry',detail:'Editable primitive'},
 {kind:'capsule',label:'Capsule',category:'geometry',detail:'Editable primitive'},
 {kind:'cone',label:'Cone',category:'geometry',detail:'Editable primitive'},
 {kind:'plane',label:'Plane',category:'geometry',detail:'Editable primitive'},
 {kind:'terrain',label:'Terrain',category:'world',detail:'Sculptable heightfield'},
 {kind:'tree',label:'Tree Scatter',category:'nature',detail:'Instanced foliage batch'},
 {kind:'grass',label:'Grass Scatter',category:'nature',detail:'Instanced ground cover'},
 {kind:'rock',label:'Rock Scatter',category:'nature',detail:'Instanced rock batch'},
 {kind:'light',label:'Omni Light',category:'lighting',detail:'Point light actor'},
 {kind:'model',label:'Import GLB',category:'models',detail:'Bring in a 3D model'}
];
function addFoliageAsset(type){
 const count=type==='tree'?120:type==='rock'?70:220,instances=[];
 for(let i=0;i<count;i++){
  const angle=i*2.399963229728653,rad=2.5+Math.sqrt((i+1)/count)*17;
  const scale=type==='tree'?.75+(i%7)*.09:type==='rock'?.35+(i%5)*.13:.55+(i%6)*.12;
  instances.push({position:[Math.cos(angle)*rad,0,Math.sin(angle)*rad],scale,rotation:(i*0.61803398875)%6.28318530718,normal:[0,1,0]});
 }
 model.add({name:type[0].toUpperCase()+type.slice(1)+' Scatter',kind:'foliage',position:[0,0,0],foliageData:{type,revision:1,instances}});
 status(type.toUpperCase()+' SCATTER ADDED · '+count+' INSTANCES');
}
function createShelfAsset(kind){
 if(kind==='model'){$('#importModel').click();return;}
 if(kind==='terrain'){if(!viewport.worldBuilderTools)return status('ENGINE STARTING');viewport.worldBuilderTools.createTerrain();return;}
 if(['tree','grass','rock'].includes(kind)){addFoliageAsset(kind);return;}
 create(kind);
 status(kind.toUpperCase()+' ADDED TO SCENE');
}
function renderAssetShelf(){
 const body=$('#mobileShelfBody');body.replaceChildren();
 const toolbar=document.createElement('div');toolbar.className='asset-shelf-toolbar';
 const search=document.createElement('input');search.type='search';search.placeholder='Search content…';search.value=shelfSearch;search.setAttribute('aria-label','Search content');search.addEventListener('input',()=>{shelfSearch=search.value;renderAssetShelf();const next=body.querySelector('input[type=search]');next?.focus();next?.setSelectionRange(shelfSearch.length,shelfSearch.length);});
 toolbar.append(search);body.append(toolbar);
 const categories=[['all','ALL'],['geometry','GEOMETRY'],['world','WORLD'],['nature','NATURE'],['lighting','LIGHTING'],['models','MODELS']];
 const filters=document.createElement('div');filters.className='asset-category-row';
 for(const [key,label] of categories){const b=document.createElement('button');b.type='button';b.className='asset-category'+(shelfCategory===key?' active':'');b.textContent=label;b.addEventListener('click',()=>{shelfCategory=key;renderAssetShelf();});filters.append(b);}body.append(filters);
 const grid=document.createElement('div');grid.className='asset-card-grid';
 const visible=shelfAssets.filter(item=>(shelfCategory==='all'||item.category===shelfCategory)&&(item.label+' '+item.detail).toLowerCase().includes(shelfSearch.toLowerCase()));
 for(const item of visible){const b=document.createElement('button');b.type='button';b.className='asset-card';const glyph=document.createElement('span');glyph.className='asset-card-glyph';glyph.textContent=({box:'▣',sphere:'◉',cylinder:'▤',capsule:'⬭',cone:'△',plane:'▱',terrain:'⌁',tree:'♣',grass:'⁙',rock:'◆',light:'☼',model:'⬡'})[item.kind]||'◇';const title=document.createElement('strong');title.textContent=item.label;const detail=document.createElement('small');detail.textContent=item.detail;b.append(glyph,title,detail);b.addEventListener('click',()=>createShelfAsset(item.kind));grid.append(b);}
 body.append(grid);
 if(!visible.length){const empty=document.createElement('p');empty.className='asset-empty';empty.textContent='No matching assets.';body.append(empty);}
 const libraryTitle=document.createElement('strong');libraryTitle.className='asset-library-heading';libraryTitle.textContent='IMPORTED MODEL LIBRARY';body.append(libraryTitle);
 const importedGrid=document.createElement('div');importedGrid.className='asset-card-grid';body.append(importedGrid);
 store.listAssets().then(assets=>{
  if(!importedGrid.isConnected)return;
  for(const asset of assets){
   const card=document.createElement('div');card.className='asset-card imported-asset-card';
   const glyph=document.createElement('span');glyph.className='asset-card-glyph';glyph.textContent='⬡';
   const title=document.createElement('strong');title.textContent=asset.name;
   const detail=document.createElement('small');detail.textContent=(asset.size/1024/1024).toFixed(1)+' MB · GLB · STORED';
   const add=document.createElement('button');add.type='button';add.textContent='ADD TO SCENE';add.addEventListener('click',()=>{model.add({name:asset.name.replace(/\.glb$/i,''),kind:'model',position:[0,0,0],static:true,lodEligible:false,modelAssetId:asset.id,modelFileName:asset.name,modelAssetSize:asset.size});status('ANCHORED MODEL ADDED · '+asset.name);});
   const remove=document.createElement('button');remove.type='button';const inScene=model.entities.some(entity=>entity.kind==='model'&&entity.modelAssetId===asset.id);remove.textContent=inScene?'IN SCENE':'DELETE FILE';remove.disabled=inScene;remove.title=inScene?'Remove every instance from the scene before deleting this stored asset.':'Delete this stored asset and free device space.';remove.addEventListener('click',async()=>{if(model.entities.some(entity=>entity.kind==='model'&&entity.modelAssetId===asset.id)){status('REMOVE MODEL INSTANCES FROM SCENE FIRST','error');return;}if(!confirm('Permanently delete '+asset.name+' from local asset storage?'))return;await store.deleteAsset(asset.id);renderAssetShelf();status('ASSET DELETED · DEVICE SPACE RELEASED');});
   card.append(glyph,title,detail,add,remove);importedGrid.append(card);
  }
  if(!assets.length){const empty=document.createElement('p');empty.className='asset-empty';empty.textContent='No imported GLB assets yet.';importedGrid.append(empty);}
 }).catch(error=>{const empty=document.createElement('p');empty.className='asset-empty';empty.textContent='Could not read local assets: '+error.message;importedGrid.append(empty);});
 const footer=document.createElement('div');footer.className='asset-shelf-footer';footer.textContent='PHONE PROFILE · '+deviceProfile.ramGB+' GB RAM · '+(deviceProfile.memoryWorkingSetBytes/1024/1024).toFixed(0)+' MB WORKING SET · 8–12 GB GAME ASSET TARGET';body.append(footer);store.assetSummary().then(info=>{if(!footer.isConnected)return;const gb=value=>(value/1024**3).toFixed(2);footer.textContent='LOCAL ASSETS · '+info.count+' FILES · '+gb(info.bytes)+' / 12 GB MAX · '+gb(info.assetAvailable)+' GB SAFE STORAGE · '+(info.targetMet?'12 GB TARGET AVAILABLE':info.baselineMet?'8 GB TARGET AVAILABLE':'DEVICE STORAGE BELOW 8 GB')+' · '+info.ramGB+' GB RAM PROFILE · '+(info.maxSingleModelBytes/1024/1024).toFixed(0)+' MB MAX GLB · '+(info.memoryWorkingSetBytes/1024/1024).toFixed(0)+' MB WORKING SET · '+(info.persistentStorage?'PERSISTENT STORAGE':'BROWSER MAY EVICT LOCAL ASSETS');}).catch(()=>{});
}
let blueprintNodes=[];
let blueprintLinks=[];
try{const savedGraph=JSON.parse(localStorage.getItem('apotheosis_blueprint_graph_v1')||'null');if(savedGraph?.version===1&&Array.isArray(savedGraph.nodes)&&Array.isArray(savedGraph.links)){blueprintNodes=savedGraph.nodes;blueprintLinks=savedGraph.links;}}catch{}
let selectedBlueprintNode=null;
const blueprintTypes=[['on_start','ON START','Entry event'],['spawn_box','SPAWN CUBE','Create a cube in the world'],['spawn_sphere','SPAWN SPHERE','Create a sphere in the world'],['print','PRINT MESSAGE','Write to the game output'],['wait','WAIT','Pause the execution chain'],['set_variable','SET VARIABLE','Store a text or numeric value'],['increment_variable','INCREMENT VARIABLE','Add to a numeric variable'],['print_variable','PRINT VARIABLE','Write a variable to game output']];
function saveBlueprintGraph(){localStorage.setItem('apotheosis_blueprint_graph_v1',JSON.stringify({version:1,nodes:blueprintNodes,links:blueprintLinks}));}
function addBlueprintNode(type){
 if(type==='on_start'&&blueprintNodes.some(node=>node.type==='on_start'))return;
 const previous=blueprintNodes.at(-1);
 const node={id:'bp-'+Date.now()+'-'+Math.random().toString(16).slice(2,7),type,label:blueprintTypes.find(item=>item[0]===type)?.[1]||type,data:type==='print'?{message:'Hello from Apotheosis of the Phlegethon'}:type==='wait'?{seconds:1}:type==='set_variable'?{key:'score',value:'1',valueType:'number'}:type==='increment_variable'?{key:'score',amount:1}:type==='print_variable'?{key:'score'}:{position:[0,1,0]}};
 blueprintNodes.push(node);
 if(previous)blueprintLinks.push({from:previous.id,to:node.id});
 selectedBlueprintNode=node.id;saveBlueprintGraph();renderBlueprintShelf();
}
function compileBlueprintGraph(){
 const entry=blueprintNodes.find(node=>node.type==='on_start');
 if(!entry){status('BLUEPRINT ERROR · ADD AN ON START NODE','error');return false;}
 const steps=[],visited=new Set();let current=entry;
 while(current){
  if(visited.has(current.id)){status('BLUEPRINT ERROR · LOOP DETECTED','error');return false;}
  visited.add(current.id);
  if(current.type!=='on_start')steps.push({type:current.type,data:current.data||{}});
  const next=blueprintLinks.filter(link=>link.from===current.id);
  if(next.length>1){status('BLUEPRINT ERROR · MULTIPLE FLOW OUTPUTS NOT SUPPORTED YET','error');return false;}
  current=next.length?blueprintNodes.find(node=>node.id===next[0].to):null;
  if(next.length&&!current){status('BLUEPRINT ERROR · BROKEN FLOW LINK','error');return false;}
 }
 if(visited.size!==blueprintNodes.length){status('BLUEPRINT ERROR · UNCONNECTED NODE','error');return false;}
 const program={format:'ApotheosisBlueprintProgram',version:1,steps};
 localStorage.setItem('apotheosis_blueprint_program_v1',JSON.stringify(program));
 status('BLUEPRINT COMPILED · '+steps.length+' RUNTIME STEPS');return true;
}
function renderBlueprintShelf(){
 const body=$('#mobileShelfBody');body.replaceChildren();
 const heading=document.createElement('div');heading.className='blueprint-heading';heading.textContent='MOBILE BLUEPRINTS · EVENT-DRIVEN FLOW';body.append(heading);
 const addRow=document.createElement('div');addRow.className='blueprint-add-row';
 for(const [type,label] of blueprintTypes){const b=document.createElement('button');b.type='button';b.className='asset-category';b.textContent='+ '+label;b.addEventListener('click',()=>addBlueprintNode(type));addRow.append(b);}body.append(addRow);
 const graph=document.createElement('div');graph.className='blueprint-graph';
 if(!blueprintNodes.length){const empty=document.createElement('p');empty.className='blueprint-note';empty.textContent='Start with ON START, then add actions. New nodes link to the previous node automatically.';graph.append(empty);}
 for(const node of blueprintNodes){
  const card=document.createElement('div');card.className='blueprint-node'+(selectedBlueprintNode===node.id?' selected':'');card.addEventListener('click',()=>{selectedBlueprintNode=node.id;renderBlueprintShelf();});
  const head=document.createElement('div');head.className='blueprint-node-head';head.textContent=node.label;card.append(head);
  const desc=document.createElement('small');desc.textContent=blueprintTypes.find(item=>item[0]===node.type)?.[2]||node.type;card.append(desc);
  if(node.type==='print'){const input=document.createElement('input');input.className='blueprint-value';input.value=node.data?.message||'';input.maxLength=160;input.placeholder='Message to print';input.addEventListener('click',event=>event.stopPropagation());input.addEventListener('change',()=>{node.data.message=input.value;saveBlueprintGraph();});card.append(input);}
  if(node.type==='wait'){const input=document.createElement('input');input.className='blueprint-value';input.type='number';input.min='0';input.max='30';input.step='.25';input.value=node.data?.seconds??1;input.setAttribute('aria-label','Wait seconds');input.addEventListener('click',event=>event.stopPropagation());input.addEventListener('change',()=>{node.data.seconds=Math.max(0,Math.min(30,Number(input.value)||0));saveBlueprintGraph();});card.append(input);}
  if(node.type==='set_variable'||node.type==='increment_variable'||node.type==='print_variable'){
   const key=document.createElement('input');key.className='blueprint-value';key.value=node.data?.key||'score';key.maxLength=48;key.placeholder='Variable name';key.setAttribute('aria-label','Variable name');key.addEventListener('click',event=>event.stopPropagation());key.addEventListener('change',()=>{node.data.key=key.value.trim().slice(0,48)||'score';saveBlueprintGraph();});card.append(key);
   if(node.type==='set_variable'){const type=document.createElement('select');type.className='blueprint-value';for(const [value,label] of [['number','NUMBER'],['text','TEXT'],['boolean','BOOLEAN']]){const option=document.createElement('option');option.value=value;option.textContent=label;type.append(option);}type.value=node.data?.valueType||'number';type.addEventListener('click',event=>event.stopPropagation());type.addEventListener('change',()=>{node.data.valueType=type.value;saveBlueprintGraph();});card.append(type);const value=document.createElement('input');value.className='blueprint-value';value.value=String(node.data?.value??'1');value.maxLength=160;value.placeholder='Value';value.setAttribute('aria-label','Variable value');value.addEventListener('click',event=>event.stopPropagation());value.addEventListener('change',()=>{node.data.value=value.value;saveBlueprintGraph();});card.append(value);}
   if(node.type==='increment_variable'){const amount=document.createElement('input');amount.className='blueprint-value';amount.type='number';amount.step='.1';amount.value=String(node.data?.amount??1);amount.setAttribute('aria-label','Increment amount');amount.addEventListener('click',event=>event.stopPropagation());amount.addEventListener('change',()=>{node.data.amount=Number(amount.value)||0;saveBlueprintGraph();});card.append(amount);}
  }
  if(node.type==='spawn_box'||node.type==='spawn_sphere'){const input=document.createElement('input');input.className='blueprint-value';input.value=(node.data?.position||[0,1,0]).join(', ');input.placeholder='X, Y, Z';input.setAttribute('aria-label','Spawn position');input.addEventListener('click',event=>event.stopPropagation());input.addEventListener('change',()=>{const v=input.value.split(',').map(Number);if(v.length===3&&v.every(Number.isFinite)){node.data.position=v;saveBlueprintGraph();}else{input.value=(node.data?.position||[0,1,0]).join(', ');}});card.append(input);}
  const remove=document.createElement('button');remove.type='button';remove.className='blueprint-remove';remove.textContent='REMOVE';remove.addEventListener('click',event=>{event.stopPropagation();blueprintNodes=blueprintNodes.filter(item=>item.id!==node.id);blueprintLinks=blueprintLinks.filter(link=>link.from!==node.id&&link.to!==node.id);if(selectedBlueprintNode===node.id)selectedBlueprintNode=null;saveBlueprintGraph();renderBlueprintShelf();});card.append(remove);
  graph.append(card);
 }
 body.append(graph);
 const actions=document.createElement('div');actions.className='blueprint-actions';
 const compile=document.createElement('button');compile.type='button';compile.className='asset-category active';compile.textContent='COMPILE & SYNC TO GAME';compile.addEventListener('click',async()=>{if(compileBlueprintGraph())await syncToGame(true);});
 const clear=document.createElement('button');clear.type='button';clear.className='asset-category';clear.textContent='CLEAR GRAPH';clear.addEventListener('click',()=>{blueprintNodes=[];blueprintLinks=[];selectedBlueprintNode=null;localStorage.removeItem('apotheosis_blueprint_program_v1');saveBlueprintGraph();renderBlueprintShelf();});
 actions.append(compile,clear);body.append(actions);
 const footer=document.createElement('div');footer.className='blueprint-note';footer.textContent='Runtime nodes: spawn cube, spawn sphere, print message, wait. Execution begins when the playable game loads.';body.append(footer);
}
function renderPhysicsShelf(){
 const body=$('#mobileShelfBody');body.replaceChildren();
 const heading=document.createElement('div');heading.className='blueprint-heading';heading.textContent='ENTITY COMPONENTS · PHYSICS';body.append(heading);
 const entity=model.entities.find(item=>item.id===model.selectedId);
 if(!entity||!['box','sphere','cylinder','capsule','cone','plane'].includes(entity.kind)){
  const note=document.createElement('p');note.className='blueprint-note';note.textContent='Select a primitive mesh in the Outliner to add a physics body and collision shape.';body.append(note);return;
 }
 const data={bodyType:'static',mass:1,collision:true,layer:1,mask:1,...(entity.physicsData||{})};
 const panel=document.createElement('div');panel.className='lighting-controls';
 const field=(caption,control)=>{const label=document.createElement('label');label.className='lighting-field';const title=document.createElement('span');title.textContent=caption;label.append(title,control);panel.append(label);};
 const select=document.createElement('select');for(const [value,label] of [['none','No physics body'],['static','Static body'],['rigid','Rigid body'],['area','Area / trigger']]){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}select.value=data.bodyType;field('BODY TYPE',select);
 const mass=document.createElement('input');mass.type='number';mass.min='.05';mass.max='1000';mass.step='.05';mass.value=String(data.mass);mass.className='blueprint-value';field('MASS · RIGID BODIES',mass);
 const layer=document.createElement('select');for(let i=1;i<=8;i++){const o=document.createElement('option');o.value=String(2**(i-1));o.textContent='Layer '+i;layer.append(o);}layer.value=String(data.layer);field('COLLISION LAYER',layer);
 const mask=document.createElement('select');for(let i=1;i<=8;i++){const o=document.createElement('option');o.value=String(2**(i-1));o.textContent='Mask '+i;mask.append(o);}mask.value=String(data.mask);field('COLLISION MASK',mask);
 const collision=document.createElement('input');collision.type='checkbox';collision.checked=data.collision;field('ENABLE COLLISION SHAPE',collision);
 const apply=document.createElement('button');apply.type='button';apply.className='asset-category active lighting-apply';apply.textContent='APPLY COMPONENTS';apply.addEventListener('click',()=>{model.update(entity.id,{physicsData:{bodyType:select.value,mass:Math.max(.05,Math.min(1000,Number(mass.value)||1)),collision:collision.checked,layer:Number(layer.value),mask:Number(mask.value)}});status('PHYSICS COMPONENTS APPLIED · '+entity.name.toUpperCase());});panel.append(apply);body.append(panel);
 const note=document.createElement('p');note.className='blueprint-note';note.textContent='Physics settings are stored with the scene and applied in the playable Godot world. Rigid bodies simulate; static bodies remain fixed; areas act as triggers.';body.append(note);
}
function renderMaterialShelf(){
 const body=$('#mobileShelfBody');body.replaceChildren();
 const heading=document.createElement('div');heading.className='blueprint-heading';heading.textContent='MATERIAL LAB · VISUAL SHADER GRAPH';body.append(heading);
 const entity=model.entities.find(item=>item.id===model.selectedId);
 if(!entity||!['box','sphere','cylinder','capsule','cone','plane','model'].includes(entity.kind)){
  const note=document.createElement('p');note.className='blueprint-note';note.textContent='Select a mesh or imported model in the Outliner to edit its shader graph.';body.append(note);return;
 }
 const defaults={base_color:entity.color||'#91ad82',roughness:.72,metallic:0,emission:0};
 const saved=entity.materialGraph?.nodes||[];
 const value=id=>saved.find(node=>node.id===id)?.value??(id==='base_color'?defaults.base_color:(entity.materialData||{})[id]??defaults[id]);
 const values={base_color:value('base_color'),roughness:Number(value('roughness')),metallic:Number(value('metallic')),emission:Number(value('emission'))};
 const graph=document.createElement('div');graph.className='shader-graph';
 const inputs=document.createElement('div');inputs.className='shader-input-nodes';
 const makeNode=(id,title,kind,control)=>{
  const card=document.createElement('section');card.className='shader-node shader-node-input';
  const top=document.createElement('div');top.className='shader-node-title';top.textContent=title;card.append(top);
  const socket=document.createElement('div');socket.className='shader-socket-row';const dot=document.createElement('i');dot.className='shader-socket';const caption=document.createElement('span');caption.textContent=kind+' · OUTPUT';socket.append(dot,caption);card.append(socket,control);return card;
 };
 const color=document.createElement('input');color.type='color';color.value=values.base_color;color.setAttribute('aria-label','Shader base color');
 inputs.append(makeNode('base_color','01 / BASE COLOR','COLOR',color));
 const controls={};
 for(const [id,label,max,step] of [['roughness','02 / ROUGHNESS',1,.01],['metallic','03 / METALLIC',1,.01],['emission','04 / EMISSION',2,.01]]){
  const range=document.createElement('input');range.type='range';range.min='0';range.max=String(max);range.step=String(step);range.value=String(values[id]);range.setAttribute('aria-label',label);
  const readout=document.createElement('output');readout.textContent=Number(range.value).toFixed(2);range.addEventListener('input',()=>readout.textContent=Number(range.value).toFixed(2));
  const wrap=document.createElement('div');wrap.className='shader-range';wrap.append(range,readout);controls[id]=range;inputs.append(makeNode(id,label,'FLOAT',wrap));
 }
 graph.append(inputs);
 const wires=document.createElement('div');wires.className='shader-wire-column';wires.innerHTML='<span>COLOR ─────────┐</span><span>ROUGHNESS ─────┤</span><span>METALLIC ──────┤</span><span>EMISSION ──────┘</span>';graph.append(wires);
 const output=document.createElement('section');output.className='shader-node shader-node-output';
 const outTitle=document.createElement('div');outTitle.className='shader-node-title';outTitle.textContent='SURFACE OUTPUT';output.append(outTitle);
 const outputSocket=document.createElement('div');outputSocket.className='shader-socket-row';const outputDot=document.createElement('i');outputDot.className='shader-socket output-socket';const outputLabel=document.createElement('span');outputLabel.textContent='PBR MATERIAL';outputSocket.append(outputDot,outputLabel);output.append(outputSocket);
 const preview=document.createElement('div');preview.className='material-preview shader-preview';preview.textContent='LIVE SURFACE';preview.style.background='radial-gradient(circle at 32% 28%, #ffffff55, transparent 35%),linear-gradient(135deg,'+values.base_color+',#071c15)';
 color.addEventListener('input',()=>preview.style.background='radial-gradient(circle at 32% 28%, #ffffff55, transparent 35%),linear-gradient(135deg,'+color.value+',#071c15)');
 output.append(preview);graph.append(output);body.append(graph);
 const apply=document.createElement('button');apply.type='button';apply.className='asset-category active lighting-apply';apply.textContent='COMPILE GRAPH · APPLY TO SELECTED';
 apply.addEventListener('click',()=>{
  const materialData={roughness:Number(controls.roughness.value),metallic:Number(controls.metallic.value),emission:Number(controls.emission.value)};
  const materialGraph={version:1,nodes:[
   {id:'base_color',type:'color',value:color.value},
   {id:'roughness',type:'scalar',value:materialData.roughness},
   {id:'metallic',type:'scalar',value:materialData.metallic},
   {id:'emission',type:'scalar',value:materialData.emission},
   {id:'surface_output',type:'output',value:'surface'}
  ],links:[
   {from:'base_color',to:'surface_output',input:'albedo'},
   {from:'roughness',to:'surface_output',input:'roughness'},
   {from:'metallic',to:'surface_output',input:'metallic'},
   {from:'emission',to:'surface_output',input:'emission'}
  ]};
  model.update(entity.id,{color:color.value,materialData,materialGraph});status('SHADER GRAPH COMPILED · '+entity.name.toUpperCase());
 });
 body.append(apply);
 const note=document.createElement('p');note.className='blueprint-note';note.textContent='Four editable input nodes feed the Surface Output node. Compile stores the graph with the project and sends its evaluated PBR values to the Godot material runtime.';body.append(note);
}
function renderLightingShelf(){
 const body=$('#mobileShelfBody');body.replaceChildren();
 let saved={};try{saved=JSON.parse(localStorage.getItem('apotheosis_world_lighting_v1')||'{}')||{};}catch{}
 const heading=document.createElement('div');heading.className='blueprint-heading';heading.textContent='LUMEN-LITE · WORLD LIGHTING';body.append(heading);
 const panel=document.createElement('div');panel.className='lighting-controls';
 const makeLabel=(caption,control)=>{const label=document.createElement('label');label.className='lighting-field';const title=document.createElement('span');title.textContent=caption;label.append(title,control);panel.append(label);};
 const time=document.createElement('input');time.type='range';time.min='6';time.max='20';time.step='.5';time.value=String(Math.max(6,Math.min(20,Number(saved.timeOfDay??14))));time.setAttribute('aria-label','Time of day');
 const formatClock=value=>{const hours=Math.floor(value),minutes=Math.round((value-hours)*60);return String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0');};const timeValue=document.createElement('output');timeValue.textContent=formatClock(Number(time.value));time.addEventListener('input',()=>timeValue.textContent=formatClock(Number(time.value)));
 const timeWrap=document.createElement('div');timeWrap.className='lighting-range';timeWrap.append(time,timeValue);makeLabel('TIME OF DAY',timeWrap);
 const weather=document.createElement('select');for(const [value,label] of [['clear','Clear'],['mist','Island mist'],['storm','Storm haze']]){const option=document.createElement('option');option.value=value;option.textContent=label;weather.append(option);}weather.value=['clear','mist','storm'].includes(saved.weather)?saved.weather:'mist';makeLabel('WEATHER PRESET',weather);
 const quality=document.createElement('select');for(const [value,label] of [['low','Low · battery saver'],['balanced','Balanced · recommended'],['high','High · visual quality']]){const option=document.createElement('option');option.value=value;option.textContent=label;quality.append(option);}quality.value=['low','balanced','high'].includes(saved.quality)?saved.quality:'balanced';makeLabel('RENDER QUALITY',quality);
 const apply=document.createElement('button');apply.type='button';apply.className='asset-category active lighting-apply';apply.textContent='APPLY WORLD LIGHTING';apply.addEventListener('click',()=>{const settings={timeOfDay:Number(time.value),weather:weather.value,quality:quality.value,version:1};localStorage.setItem('apotheosis_world_lighting_v1',JSON.stringify(settings));status('WORLD LIGHTING SAVED · RELOAD GAME TO APPLY');/* Shared scene updates live without a separate runtime reload. */});panel.append(apply);body.append(panel);
 const note=document.createElement('p');note.className='blueprint-note';note.textContent='Controls the playable Godot world on its next load. Low quality reduces shadow cost; the balanced preset keeps the mobile-friendly default.';body.append(note);
}
document.querySelectorAll('[data-shelf]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-shelf]').forEach(item=>item.classList.toggle('active',item===button));if(button.dataset.shelf==='assets')renderAssetShelf();else if(button.dataset.shelf==='blueprints')renderBlueprintShelf();else if(button.dataset.shelf==='lighting')renderLightingShelf();else if(button.dataset.shelf==='materials')renderMaterialShelf();else renderPhysicsShelf();}));
renderAssetShelf();
