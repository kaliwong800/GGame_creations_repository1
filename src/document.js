const clone = value => JSON.parse(JSON.stringify(value));
const normalizeAssetId = value => typeof value==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(value)?value:null;
const makeId = () => globalThis.crypto?.randomUUID?.() ?? 'entity-' + Date.now() + '-' + Math.random().toString(16).slice(2);
const kinds = ['box','sphere','cylinder','capsule','cone','plane','arch','floorTiles','floorInlays','flame','light','camera','group','model','terrain','foliage'];
const vector = (value,fallback) => Array.isArray(value)&&value.length===3&&value.every(Number.isFinite)?value.map(Number):fallback;
const normalizePhysicsData = value => {const data=value&&typeof value==='object'&&!Array.isArray(value)?value:{};const bodyType=['none','static','rigid','area'].includes(data.bodyType)?data.bodyType:'static';const bit=value=>{const n=Math.floor(Number(value));return Number.isFinite(n)&&n>=1&&n<=128&&(n&(n-1))===0?n:1;};return {bodyType,mass:Math.max(.05,Math.min(1000,Number.isFinite(Number(data.mass))?Number(data.mass):1)),collision:data.collision!==false,layer:bit(data.layer),mask:bit(data.mask)};};
const normalizeMaterialData = value => {const data=value&&typeof value==='object'&&!Array.isArray(value)?value:{};const surfaceTypes=['masonry','stone','wood','fabric','metal','gold','glass','emissive'];return {roughness:Math.max(0,Math.min(1,Number.isFinite(Number(data.roughness))?Number(data.roughness):.72)),metallic:Math.max(0,Math.min(1,Number.isFinite(Number(data.metallic))?Number(data.metallic):0)),emission:Math.max(0,Math.min(2,Number.isFinite(Number(data.emission))?Number(data.emission):0)),...(surfaceTypes.includes(data.surfaceType)?{surfaceType:data.surfaceType}:{})};};
const normalizeMaterialGraph = (value,color='#91ad82',materialData={}) => {
 const data=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 const source=Array.isArray(data.nodes)?data.nodes:[];
 const get=(id,fallback)=>source.find(node=>node?.id===id)?.value??fallback;
 const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:color;
 const number=(v,fallback,min,max)=>Math.max(min,Math.min(max,Number.isFinite(Number(v))?Number(v):fallback));
 return {version:1,nodes:[
  {id:'base_color',type:'color',value:hex(get('base_color',color))},
  {id:'roughness',type:'scalar',value:number(get('roughness',materialData.roughness??.72),.72,0,1)},
  {id:'metallic',type:'scalar',value:number(get('metallic',materialData.metallic??0),0,0,1)},
  {id:'emission',type:'scalar',value:number(get('emission',materialData.emission??0),0,0,2)},
  {id:'surface_output',type:'output',value:'surface'}
 ],links:[
  {from:'base_color',to:'surface_output',input:'albedo'},
  {from:'roughness',to:'surface_output',input:'roughness'},
  {from:'metallic',to:'surface_output',input:'metallic'},
  {from:'emission',to:'surface_output',input:'emission'}
 ]};
};

function normalizeTerrainData(value={}) {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Terrain data must be an object.');
  const width=Math.max(16,Math.min(1024,Number(value.width)||128));
  const depth=Math.max(16,Math.min(1024,Number(value.depth)||128));
  const segments=Math.max(16,Math.min(256,Math.floor(Number(value.segments)||64)));
  const count=(segments+1)*(segments+1);
  let heights=Array.isArray(value.heights)&&value.heights.length===count?value.heights.map(Number):Array(count).fill(0);
  if(!heights.every(Number.isFinite))throw new Error('Terrain heights must be finite numbers.');
  heights=heights.map(v=>Math.max(-100,Math.min(100,v)));
  return {width,depth,segments,chunkCells:16,revision:Math.max(0,Math.floor(Number(value.revision)||0)),dirtyChunks:Array.isArray(value.dirtyChunks)?value.dirtyChunks.filter(v=>typeof v==='string').slice(0,256):[],heights};
}
function normalizeFoliageData(value={}) {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Foliage data must be an object.');
  const type=['grass','rock','tree'].includes(value.type)?value.type:'grass';
  if(!Array.isArray(value.instances)||value.instances.length>12000)throw new Error('Foliage batches must contain at most 12,000 instances.');
  const instances=value.instances.map(point=>{
    if(!point||!Array.isArray(point.position)||point.position.length!==3||!point.position.every(Number.isFinite))throw new Error('Foliage instance positions must contain three finite numbers.');
    const scale=Number(point.scale);const rotation=Number(point.rotation);
    if(!Number.isFinite(scale)||scale<=0||!Number.isFinite(rotation))throw new Error('Foliage scale and rotation must be finite.');
    const normal=vector(point.normal,[0,1,0]);
    return {position:point.position.map(Number),scale:Math.max(.05,Math.min(20,scale)),rotation,normal};
  });
  return {type,revision:Math.max(0,Math.floor(Number(value.revision)||0)),instances};
}

export class SceneDocument {
 constructor(initial=[]){this.entities=clone(initial);this.selectedId=null;this.listeners=new Set();this.history=[];this.historyIndex=-1;this.record();}
 subscribe(listener){this.listeners.add(listener);return()=>this.listeners.delete(listener);}
 emit(){for(const listener of this.listeners)listener(this);}
 record(){const snapshot=JSON.stringify(this.entities);if(this.history[this.historyIndex]===snapshot)return;this.history=this.history.slice(0,this.historyIndex+1);this.history.push(snapshot);if(this.history.length>100)this.history.shift();this.historyIndex=this.history.length-1;}
 add(data){
  const kind=data.kind||'box';if(!kinds.includes(kind))throw new Error('Unsupported entity type.');
  const id=String(data.id||makeId());if(this.entities.some(x=>x.id===id))throw new Error('Entity IDs must be unique.');
  const color=/^#[0-9a-f]{6}$/i.test(data.color||'')?data.color:'#91ad82';
  const parentId=data.parentId&&this.entities.some(x=>x.id===data.parentId)?data.parentId:null;
  const floorId=['kingdom','hell'].includes(data.floorId)?data.floorId:'kingdom';
  const entity={id,name:String(data.name||'Entity').slice(0,64),kind,floorId,parentId,position:vector(data.position,[0,.5,0]),rotation:vector(data.rotation,[0,0,0]),scale:vector(data.scale,[1,1,1]).map(v=>Math.max(.01,Math.abs(v))),color,materialData:normalizeMaterialData(data.materialData),materialGraph:normalizeMaterialGraph(data.materialGraph,color,normalizeMaterialData(data.materialData)),physicsData:normalizePhysicsData(data.physicsData),visible:data.visible!==false,static:data.static===true||kind==='model',lodEligible:data.lodEligible===true&&kind!=='model',
   ...(kind==='model'?{modelData:typeof data.modelData==='string'&&data.modelData.startsWith('data:model/gltf-binary;base64,')?data.modelData:null,modelAssetId:normalizeAssetId(data.modelAssetId),modelFileName:String(data.modelFileName||'Imported model').slice(0,120),modelAssetSize:Math.max(0,Number(data.modelAssetSize)||0)}:{ }),
   ...(kind==='terrain'?{terrainData:normalizeTerrainData(data.terrainData)}:{}),
   ...(kind==='foliage'?{foliageData:normalizeFoliageData(data.foliageData)}:{})};
  this.entities.push(entity);this.selectedId=entity.id;this.record();this.emit();return entity;
 }
 update(id,patch){return this.applyPatch(id,patch,true);}
 updateTransient(id,patch){return this.applyPatch(id,patch,false);}
 updateManyTransient(updates){
  if(!Array.isArray(updates))throw new Error('Transient updates must be an array.');
  let changed=false;
  for(const item of updates){if(!item||typeof item.id!=='string'||!item.patch)continue;changed=this.applyPatch(item.id,item.patch,false,false)||changed;}
  if(changed)this.emit();return changed;
 }
 applyPatch(id,patch,record=true,notify=true){
  const entity=this.entities.find(x=>x.id===id);if(!entity)return false;
  const allowed=new Set(['name','position','rotation','scale','color','visible','static','lodEligible','terrainData','foliageData','materialData','materialGraph','physicsData']);
  for(const key of Object.keys(patch))if(!allowed.has(key))throw new Error('Unsupported entity property: '+key);
  const clean={};
  if(Object.hasOwn(patch,'name'))clean.name=String(patch.name||'Entity').trim().slice(0,64)||'Entity';
  for(const key of ['position','rotation','scale'])if(Object.hasOwn(patch,key)){const v=patch[key];if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw new Error('Transform values must contain three finite numbers.');clean[key]=key==='scale'?v.map(n=>Math.max(.01,Math.abs(n))):v.map(Number);}
  if(Object.hasOwn(patch,'color')){if(!/^#[0-9a-f]{6}$/i.test(patch.color))throw new Error('Invalid color value.');clean.color=patch.color;}
  if(Object.hasOwn(patch,'visible')){if(typeof patch.visible!=='boolean')throw new Error('Visibility must be boolean.');clean.visible=patch.visible;}
  if(Object.hasOwn(patch,'static')){if(typeof patch.static!=='boolean')throw new Error('Static flag must be boolean.');clean.static=entity.kind==='model'?true:patch.static;}
  if(Object.hasOwn(patch,'lodEligible')){if(typeof patch.lodEligible!=='boolean')throw new Error('LOD flag must be boolean.');clean.lodEligible=entity.kind==='model'?false:patch.lodEligible;}
  if(Object.hasOwn(patch,'physicsData')){if(!['box','sphere','cylinder','capsule','cone','plane','flame'].includes(entity.kind))throw new Error('This entity does not support physics components.');clean.physicsData=normalizePhysicsData(patch.physicsData);}
  if(Object.hasOwn(patch,'materialData')){if(!['box','sphere','cylinder','capsule','cone','plane','flame','model'].includes(entity.kind))throw new Error('This entity does not support surface materials.');clean.materialData=normalizeMaterialData(patch.materialData);}
  if(Object.hasOwn(patch,'materialGraph')){if(!['box','sphere','cylinder','capsule','cone','plane','flame','model'].includes(entity.kind))throw new Error('This entity does not support shader graphs.');clean.materialGraph=normalizeMaterialGraph(patch.materialGraph,entity.color,entity.materialData);}
  if(Object.hasOwn(patch,'terrainData')){if(entity.kind!=='terrain')throw new Error('Only terrain entities accept terrain data.');clean.terrainData=normalizeTerrainData(patch.terrainData);}
  if(Object.hasOwn(patch,'foliageData')){if(entity.kind!=='foliage')throw new Error('Only foliage entities accept foliage data.');clean.foliageData=normalizeFoliageData(patch.foliageData);}
  Object.assign(entity,clean);if(record)this.record();if(notify)this.emit();return true;
 }
 commit(){this.record();this.emit();return true;}
 setParent(id,parentId=null,{record=true}={}){const entity=this.entities.find(x=>x.id===id);if(!entity||id===parentId)return false;if(parentId&&!this.entities.some(x=>x.id===parentId))return false;let cursor=parentId;while(cursor){if(cursor===id)return false;cursor=this.entities.find(x=>x.id===cursor)?.parentId||null;}if((entity.parentId||null)===(parentId||null))return true;entity.parentId=parentId||null;if(record)this.record();this.emit();return true;}
 remove(id){if(!this.entities.some(x=>x.id===id))return false;const ids=new Set([id]);let changed=true;while(changed){changed=false;for(const x of this.entities)if(x.parentId&&ids.has(x.parentId)&&!ids.has(x.id)){ids.add(x.id);changed=true;}}this.entities=this.entities.filter(x=>!ids.has(x.id));if(ids.has(this.selectedId))this.selectedId=null;this.record();this.emit();return true;}
 duplicate(id){const source=this.entities.find(x=>x.id===id);if(!source)return null;const copy=clone(source);copy.id=makeId();copy.name=source.name+' Copy';copy.position=[source.position[0]+1.5,source.position[1],source.position[2]];this.entities.push(copy);this.selectedId=copy.id;this.record();this.emit();return copy;}
 select(id){this.selectedId=this.entities.some(x=>x.id===id)?id:null;this.emit();}
 undo(){if(this.historyIndex<=0)return false;this.historyIndex--;this.entities=JSON.parse(this.history[this.historyIndex]);if(!this.entities.some(x=>x.id===this.selectedId))this.selectedId=null;this.emit();return true;}
 redo(){if(this.historyIndex>=this.history.length-1)return false;this.historyIndex++;this.entities=JSON.parse(this.history[this.historyIndex]);if(!this.entities.some(x=>x.id===this.selectedId))this.selectedId=null;this.emit();return true;}
 replace(entities){
  if(!Array.isArray(entities))throw new Error('Project entities must be an array.');
  const clean=entities.map(item=>{
   if(!item||typeof item!=='object'||!kinds.includes(item.kind))throw new Error('Project contains an unsupported entity.');
   const entity={id:String(item.id||makeId()),name:String(item.name||'Entity').slice(0,64),kind:item.kind,floorId:['kingdom','hell'].includes(item.floorId)?item.floorId:'kingdom',parentId:item.parentId==null?null:String(item.parentId),position:vector(item.position,[0,0,0]),rotation:vector(item.rotation,[0,0,0]),scale:vector(item.scale,[1,1,1]).map(v=>Math.max(.01,Math.abs(v))),color:/^#[0-9a-f]{6}$/i.test(item.color||'')?item.color:'#91ad82',materialData:normalizeMaterialData(item.materialData),materialGraph:normalizeMaterialGraph(item.materialGraph,/^#[0-9a-f]{6}$/i.test(item.color||'')?item.color:'#91ad82',normalizeMaterialData(item.materialData)),physicsData:normalizePhysicsData(item.physicsData),visible:item.visible!==false,static:item.static===true||item.kind==='model',lodEligible:item.lodEligible===true&&item.kind!=='model'};
   if(item.kind==='model'){entity.modelData=typeof item.modelData==='string'&&item.modelData.startsWith('data:model/gltf-binary;base64,')?item.modelData:null;entity.modelAssetId=normalizeAssetId(item.modelAssetId);entity.modelFileName=String(item.modelFileName||'Imported model').slice(0,120);entity.modelAssetSize=Math.max(0,Number(item.modelAssetSize)||0);}
   if(item.kind==='terrain')entity.terrainData=normalizeTerrainData(item.terrainData);
   if(item.kind==='foliage')entity.foliageData=normalizeFoliageData(item.foliageData);
   return entity;
  });
  const ids=new Set(clean.map(x=>x.id));if(ids.size!==clean.length)throw new Error('Project contains duplicate entity IDs.');
  for(const item of clean){if(!ids.has(item.parentId)||item.parentId===item.id)item.parentId=null;let cursor=item.parentId,seen=new Set([item.id]);while(cursor){if(seen.has(cursor)){item.parentId=null;break;}seen.add(cursor);cursor=clean.find(x=>x.id===cursor)?.parentId||null;}}
  this.entities=clean;this.selectedId=null;this.history=[];this.historyIndex=-1;this.record();this.emit();
 }
 serialize(){return{format:'ApotheosisProject',version:1,savedAt:new Date().toISOString(),entities:clone(this.entities)};}
}
