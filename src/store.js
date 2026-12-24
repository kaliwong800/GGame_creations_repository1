import {getDeviceProfile,TARGET_ASSET_MIN_BYTES,TARGET_ASSET_MAX_BYTES} from './device-profile.js';
// Project metadata and binary assets live in separate IndexedDB stores.
// Asset metadata reads never retrieve multi-gigabyte Blob payloads.
const DB_NAME='islandfall-creator-local',PROJECTS='projects',ASSETS='assets',ASSET_BLOBS='assetBlobs',KEY='current';
export const MAX_MODEL_BYTES=128*1024*1024;
export const TARGET_ASSET_BUDGET_BYTES=TARGET_ASSET_MAX_BYTES;
const GB=1024**3;
export function getStorageCapacity(estimate={}) {
 const usage=Math.max(0,Number(estimate.usage)||0),quota=Math.max(0,Number(estimate.quota)||0);
 const profile=getDeviceProfile({...estimate,coarsePointer:estimate.coarsePointer});
 return {usage,quota,available:Math.max(0,quota-usage),assetAvailable:profile.localAssetBudgetBytes,baseline:TARGET_ASSET_MIN_BYTES,target:TARGET_ASSET_BUDGET_BYTES,baselineMet:profile.canStore8GB,targetMet:profile.canStore12GB,reported:quota>0,...profile};
}
export class ProjectStore {
 async saveScene(encoded) {if(typeof encoded!=='string'||!encoded.length)throw new Error('Scene data is empty.');const db=await this.open();try{await new Promise((resolve,reject)=>{const tx=db.transaction(PROJECTS,'readwrite');tx.objectStore(PROJECTS).put(encoded,'gameScene');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Game scene save was aborted.'));});}finally{db.close();}}
 async save(project) {const db=await this.open();try{await new Promise((resolve,reject)=>{const tx=db.transaction(PROJECTS,'readwrite');tx.objectStore(PROJECTS).put(project,KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Project save was aborted.'));});return'indexeddb';}finally{db.close();}}
 async load() {try{const db=await this.open();try{return await new Promise((resolve,reject)=>{const req=db.transaction(PROJECTS).objectStore(PROJECTS).get(KEY);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});}finally{db.close();}}catch{try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;}}}
 async saveAsset(file) {
  if(!file||!Number.isSafeInteger(file.size)||file.size<=0)throw new Error('The selected asset is empty or too large for this browser.');
  const profile=this.deviceProfile();
  if(file.size>profile.maxSingleModelBytes)throw new Error('This device profile allows individual GLB imports up to '+(profile.maxSingleModelBytes/1024/1024).toFixed(0)+' MB. Larger worlds should be split into smaller anchored assets; the complete game asset target remains 8–12 GB.');
  await this.requestPersistentStorage();
  const capacity=getStorageCapacity(await this.storageEstimate());
  if(!capacity.reported)throw new Error('This browser did not report available storage. A multi-gigabyte import cannot be safely accepted.');
  if(file.size>capacity.assetAvailable)throw new Error('Not enough safe browser storage after the device reserve. Available for game assets: '+(capacity.assetAvailable/GB).toFixed(2)+' GB.');
  const existing=await this.listAssets();
  const storedBytes=existing.reduce((sum,item)=>sum+(Number(item.size)||0),0);
  if(storedBytes+file.size>TARGET_ASSET_BUDGET_BYTES)throw new Error('The 12 GB builder asset budget is full. Remove unused assets before importing more.');
  const id=globalThis.crypto?.randomUUID?.()||'asset-'+Date.now()+'-'+Math.random().toString(16).slice(2);
  const meta={id,name:String(file.name||'Imported model').slice(0,120),type:file.type||'model/gltf-binary',size:file.size,createdAt:new Date().toISOString()};
  const db=await this.open();
  try{await new Promise((resolve,reject)=>{const tx=db.transaction([ASSETS,ASSET_BLOBS],'readwrite');tx.objectStore(ASSETS).put(meta,id);tx.objectStore(ASSET_BLOBS).put(file,id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Binary asset storage transaction was aborted.'));});}
  catch(error){if(error?.name==='QuotaExceededError')throw new Error('The browser storage quota was reached. Free device storage or remove unused assets, then retry.');throw error;}
  finally{db.close();}
  return meta;
 }
 async getAsset(id) {const db=await this.open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction([ASSETS,ASSET_BLOBS]);const metaReq=tx.objectStore(ASSETS).get(id),blobReq=tx.objectStore(ASSET_BLOBS).get(id);let meta,blob,remaining=2;const done=()=>{if(--remaining===0)resolve(meta&&blob?{...meta,blob}:null);};metaReq.onsuccess=()=>{meta=metaReq.result;done();};blobReq.onsuccess=()=>{blob=blobReq.result;done();};metaReq.onerror=blobReq.onerror=()=>reject(tx.error);});}finally{db.close();}}
 async deleteAsset(id) {const db=await this.open();try{await new Promise((resolve,reject)=>{const tx=db.transaction([ASSETS,ASSET_BLOBS],'readwrite');tx.objectStore(ASSETS).delete(id);tx.objectStore(ASSET_BLOBS).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
 async listAssets() {const db=await this.open();try{return await new Promise((resolve,reject)=>{const req=db.transaction(ASSETS).objectStore(ASSETS).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);});}finally{db.close();}}
 async assetSummary() {const assets=await this.listAssets();const estimate=await this.storageEstimate();const capacity=getStorageCapacity({...estimate,coarsePointer:globalThis.matchMedia?.('(pointer:coarse)')?.matches});const persistentStorage=await this.isPersistentStorage();return {count:assets.length,bytes:assets.reduce((sum,item)=>sum+(Number(item.size)||0),0),persistentStorage,...capacity};}
 deviceProfile(){return getDeviceProfile({coarsePointer:globalThis.matchMedia?.('(pointer:coarse)')?.matches,devicePixelRatio:globalThis.devicePixelRatio});}
 async storageEstimate() {try{const value=await navigator.storage?.estimate?.();return {usage:Number(value?.usage)||0,quota:Number(value?.quota)||0};}catch{return {usage:0,quota:0};}}
 async requestPersistentStorage() {try{return await navigator.storage?.persist?.()||false;}catch{return false;}}
 async isPersistentStorage() {try{return await navigator.storage?.persisted?.()||false;}catch{return false;}}
 open() {return new Promise((resolve,reject)=>{if(!('indexedDB'in globalThis))return reject(new Error('IndexedDB unavailable'));const req=indexedDB.open(DB_NAME,3);req.onupgradeneeded=event=>{const db=req.result,tx=req.transaction,hadAssets=db.objectStoreNames.contains(ASSETS);if(!db.objectStoreNames.contains(PROJECTS))db.createObjectStore(PROJECTS);const assets=hadAssets?tx.objectStore(ASSETS):db.createObjectStore(ASSETS);if(!db.objectStoreNames.contains(ASSET_BLOBS))db.createObjectStore(ASSET_BLOBS);if(hadAssets&&event.oldVersion<3){const cursor=assets.openCursor();cursor.onsuccess=()=>{const item=cursor.result;if(!item)return;const record=item.value;if(record&&record.blob){tx.objectStore(ASSET_BLOBS).put(record.blob,item.primaryKey);const meta={...record};delete meta.blob;item.update(meta);}item.continue();};}};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
}
