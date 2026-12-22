const clone = value => JSON.parse(JSON.stringify(value));
const makeId = () => globalThis.crypto?.randomUUID?.() ?? `entity-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const kinds = ['box','sphere','cylinder','capsule','cone','plane','terrain','light','camera','group','model'];
const makeTerrainData=(input={})=>{
 const resolution=Number.isInteger(input?.resolution)?Math.max(9,Math.min(65,input.resolution)):33;
 const width=Number.isFinite(input?.width)?Math.max(4,Math.min(128,input.width)):32;
 const depth=Number.isFinite(input?.depth)?Math.max(4,Math.min(128,input.depth)):32;
 const source=Array.isArray(input?.heights)?input.heights:[];
 const heights=Array.from({length:resolution*resolution},(_,i)=>Number.isFinite(source[i])?Math.max(-10,Math.min(10,source[i])):0);
 return {resolution,width,depth,heights,revision:Number.isInteger(input?.revision)?Math.max(0,input.revision):0};
};
export class SceneDocument {
 constructor(initial=[]){this.entities=clone(initial);this.selectedId=null;this.listeners=new Set();this.history=[];this.historyIndex=-1;this.record();}
 subscribe(listener){this.listeners.add(listener);return()=>this.listeners.delete(listener);}
 emit(){for(const listener of this.listeners)listener(this);}
 record(){const snapshot=JSON.stringify(this.entities);if(this.history[this.historyIndex]===snapshot)return;this.history=this.history.slice(0,this.historyIndex+1);this.history.push(snapshot);if(this.history.length>100)this.history.shift();this.historyIndex=this.history.length-1;}
 add(data,{record=true,emit=true}={}){
  const kind=data.kind||'box';
  if(!kinds.includes(kind))throw new Error('Unsupported entity type.');
  const id=String(data.id||makeId());
  if(this.entities.some(x=>x.id===id))throw new Error('Entity IDs must be unique.');
  const vector=(key,fallback)=>Array.isArray(data[key])&&data[key].length===3&&data[key].every(Number.isFinite)?data[key].map(Number):fallback;
  const color=/^#[0-9a-f]{6}$/i.test(data.color||'')?data.color:'#91ad82';
  const parentId=data.parentId&&this.entities.some(x=>x.id===data.parentId)?data.parentId:null;
  const entity={id,name:String(data.name||'Entity').slice(0,64),kind,parentId,position:vector('position',[0,.5,0]),rotation:vector('rotation',[0,0,0]),scale:vector('scale',[1,1,1]).map(v=>Math.max(.01,Math.abs(v))),color,roughness:Number.isFinite(data.roughness)?Math.max(0,Math.min(1,data.roughness)):.72,metalness:Number.isFinite(data.metalness)?Math.max(0,Math.min(1,data.metalness)):0,visible:data.visible!==false,...(kind==='model'?{modelData:typeof data.modelData==='string'&&data.modelData.startsWith('data:model/gltf-binary;base64,')?data.modelData:null,modelFileName:String(data.modelFileName||'Imported model').slice(0,120)}:{}),...(kind==='terrain'?{terrainData:makeTerrainData(data.terrainData)}:{})};
  this.entities.push(entity);this.selectedId=entity.id;if(record)this.record();if(emit)this.emit();return entity;
 }
 addMany(items,{record=true,emit=true}={}){if(!Array.isArray(items)||!items.length)return[];const before=clone(this.entities),selected=this.selectedId;try{const added=[];for(const item of items)added.push(this.add(item,{record:false,emit:false}));if(record)this.record();if(emit)this.emit();return added;}catch(error){this.entities=before;this.selectedId=selected;throw error;}}
 update(id,patch){return this.applyPatch(id,patch,true);}
 updateTransient(id,patch){return this.applyPatch(id,patch,false);}
 applyPatch(id,patch,record=true){
  const entity=this.entities.find(x=>x.id===id);if(!entity)return false;
  const allowed=new Set(['name','position','rotation','scale','color','roughness','metalness','visible']);for(const key of Object.keys(patch))if(!allowed.has(key))throw new Error('Unsupported entity property: '+key);
  const clean={};
  if(Object.hasOwn(patch,'name'))clean.name=String(patch.name||'Entity').trim().slice(0,64)||'Entity';
  for(const key of ['position','rotation','scale'])if(Object.hasOwn(patch,key)){const v=patch[key];if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw new Error('Transform values must contain three finite numbers.');clean[key]=key==='scale'?v.map(n=>Math.max(.01,Math.abs(n))):v.map(Number);}
  if(Object.hasOwn(patch,'color')){if(!/^#[0-9a-f]{6}$/i.test(patch.color))throw new Error('Invalid color value.');clean.color=patch.color;}
  for(const key of ['roughness','metalness'])if(Object.hasOwn(patch,key)){if(!Number.isFinite(patch[key]))throw new Error('Material values must be finite.');clean[key]=Math.max(0,Math.min(1,patch[key]));}
  if(Object.hasOwn(patch,'visible')){if(typeof patch.visible!=='boolean')throw new Error('Visibility must be boolean.');clean.visible=patch.visible;}
  Object.assign(entity,clean);if(record)this.record();this.emit();return true;
 }
 sculptTerrain(id,x,z,radius=3.5,strength=.35,{record=true}={}){
  const entity=this.entities.find(item=>item.id===id);
  if(!entity||entity.kind!=='terrain'||![x,z,radius,strength].every(Number.isFinite)||radius<=0)return false;
  const data=entity.terrainData,res=data.resolution;let changed=false;
  for(let row=0;row<res;row++)for(let col=0;col<res;col++){
   const px=(col/(res-1)-.5)*data.width,pz=(.5-row/(res-1))*data.depth,distance=Math.hypot(px-x,pz-z);
   if(distance>radius)continue;
   const index=row*res+col,falloff=Math.pow(1-distance/radius,2),next=Math.max(-10,Math.min(10,data.heights[index]+strength*falloff));
   if(Math.abs(next-data.heights[index])>.0001){data.heights[index]=next;changed=true;}
  }
  if(!changed)return false;
  data.revision=(data.revision||0)+1;
  if(record)this.record();this.emit();return true;
 }
 commit(){this.record();this.emit();return true;}
 setParent(id,parentId=null,{record=true}={}){const entity=this.entities.find(x=>x.id===id);if(!entity||id===parentId)return false;if(parentId&&!this.entities.some(x=>x.id===parentId))return false;let cursor=parentId;while(cursor){if(cursor===id)return false;cursor=this.entities.find(x=>x.id===cursor)?.parentId||null;}if((entity.parentId||null)===(parentId||null))return true;entity.parentId=parentId||null;if(record)this.record();this.emit();return true;}
 remove(id){if(!this.entities.some(x=>x.id===id))return false;const ids=new Set([id]);let changed=true;while(changed){changed=false;for(const x of this.entities)if(x.parentId&&ids.has(x.parentId)&&!ids.has(x.id)){ids.add(x.id);changed=true;}}this.entities=this.entities.filter(x=>!ids.has(x.id));if(ids.has(this.selectedId))this.selectedId=null;this.record();this.emit();return true;}
 duplicate(id){const source=this.entities.find(x=>x.id===id);if(!source)return null;const copy=clone(source);copy.id=makeId();copy.name=source.name+' Copy';copy.position=[source.position[0]+1.5,source.position[1],source.position[2]];this.entities.push(copy);this.selectedId=copy.id;this.record();this.emit();return copy;}
 select(id){this.selectedId=this.entities.some(x=>x.id===id)?id:null;this.emit();}
 undo(){if(this.historyIndex<=0)return false;this.historyIndex--;this.entities=JSON.parse(this.history[this.historyIndex]);if(!this.entities.some(x=>x.id===this.selectedId))this.selectedId=null;this.emit();return true;}
 redo(){if(this.historyIndex>=this.history.length-1)return false;this.historyIndex++;this.entities=JSON.parse(this.history[this.historyIndex]);if(!this.entities.some(x=>x.id===this.selectedId))this.selectedId=null;this.emit();return true;}
 replace(entities){if(!Array.isArray(entities))throw new Error('Project entities must be an array.');const clean=entities.map(item=>{if(!item||typeof item!=='object'||!kinds.includes(item.kind))throw new Error('Project contains an unsupported entity.');const vector=k=>Array.isArray(item[k])&&item[k].length===3&&item[k].every(Number.isFinite)?item[k]:[0,0,0];return{id:String(item.id||makeId()),name:String(item.name||'Entity').slice(0,64),kind:item.kind,parentId:item.parentId==null?null:String(item.parentId),position:vector('position'),rotation:vector('rotation'),scale:vector('scale').map(v=>Math.max(.01,Math.abs(v))),color:/^#[0-9a-f]{6}$/i.test(item.color||'')?item.color:'#91ad82',roughness:Number.isFinite(item.roughness)?Math.max(0,Math.min(1,item.roughness)):.72,metalness:Number.isFinite(item.metalness)?Math.max(0,Math.min(1,item.metalness)):0,visible:item.visible!==false,...(item.kind==='model'?{modelData:typeof item.modelData==='string'&&item.modelData.startsWith('data:model/gltf-binary;base64,')?item.modelData:null,modelFileName:String(item.modelFileName||'Imported model').slice(0,120)}:{}),...(item.kind==='terrain'?{terrainData:makeTerrainData(item.terrainData)}:{})};});const ids=new Set(clean.map(x=>x.id));if(ids.size!==clean.length)throw new Error('Project contains duplicate entity IDs.');for(const item of clean){if(!ids.has(item.parentId)||item.parentId===item.id)item.parentId=null;let cursor=item.parentId,seen=new Set([item.id]);while(cursor){if(seen.has(cursor)){item.parentId=null;break;}seen.add(cursor);cursor=clean.find(x=>x.id===cursor)?.parentId||null;}}this.entities=clean;this.selectedId=null;this.history=[];this.historyIndex=-1;this.record();this.emit();}
 serialize(){return{format:'GoreCreationsAppBuilderOneProject',version:2,savedAt:new Date().toISOString(),entities:clone(this.entities)};}
}