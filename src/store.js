// Local project metadata and binary assets use separate IndexedDB stores.
// Binary GLBs are kept as Blob records: never expanded into base64 strings.
const DB_NAME='islandfall-creator-local',PROJECTS='projects',ASSETS='assets',KEY='current';
export const MAX_MODEL_BYTES=4*1024*1024*1024;
export const TARGET_ASSET_BUDGET_BYTES=12*1024*1024*1024;
export class ProjectStore {
  async save(project) { const db=await this.open();try{await new Promise((resolve,reject)=>{const tx=db.transaction(PROJECTS,'readwrite');tx.objectStore(PROJECTS).put(project,KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});return'indexeddb';}finally{db.close();} }
  async load() { try{const db=await this.open();try{return await new Promise((resolve,reject)=>{const req=db.transaction(PROJECTS).objectStore(PROJECTS).get(KEY);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});}finally{db.close();}}catch{try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;}} }
  async saveAsset(file) {
    if(!file||!Number.isSafeInteger(file.size)||file.size<=0)throw new Error('The selected asset is empty or too large for this browser.');
    if(file.size>MAX_MODEL_BYTES)throw new Error('A single imported model can be at most 4 GB.');
    const estimate=await this.storageEstimate();
    if(estimate.quota&&estimate.usage+file.size>estimate.quota)throw new Error('Not enough browser storage is available for this asset. Free device storage or remove unused assets.');
    const id=globalThis.crypto?.randomUUID?.()||'asset-'+Date.now()+'-'+Math.random().toString(16).slice(2);
    const record={id,name:String(file.name||'Imported model').slice(0,120),type:file.type||'model/gltf-binary',size:file.size,blob:file,createdAt:new Date().toISOString()};
    const db=await this.open();try{await new Promise((resolve,reject)=>{const tx=db.transaction(ASSETS,'readwrite');tx.objectStore(ASSETS).put(record,id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Asset storage transaction aborted.'));});}finally{db.close();}
    return {id,name:record.name,size:record.size};
  }
  async getAsset(id) {const db=await this.open();try{return await new Promise((resolve,reject)=>{const req=db.transaction(ASSETS).objectStore(ASSETS).get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});}finally{db.close();}}
  async deleteAsset(id) {const db=await this.open();try{await new Promise((resolve,reject)=>{const tx=db.transaction(ASSETS,'readwrite');tx.objectStore(ASSETS).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
  async listAssets() {const db=await this.open();try{return await new Promise((resolve,reject)=>{const req=db.transaction(ASSETS).objectStore(ASSETS).getAll();req.onsuccess=()=>resolve((req.result||[]).map(({blob,...meta})=>meta));req.onerror=()=>reject(req.error);});}finally{db.close();}}
  async assetSummary() {const assets=await this.listAssets();const estimate=await this.storageEstimate();return {count:assets.length,bytes:assets.reduce((sum,item)=>sum+(Number(item.size)||0),0),quota:estimate.quota,usage:estimate.usage};}
  async storageEstimate() {try{const value=await navigator.storage?.estimate?.();return {usage:Number(value?.usage)||0,quota:Number(value?.quota)||0};}catch{return {usage:0,quota:0};}}
  async requestPersistentStorage() {try{return await navigator.storage?.persist?.()||false;}catch{return false;}}
  open() {return new Promise((resolve,reject)=>{if(!('indexedDB'in globalThis))return reject(new Error('IndexedDB unavailable'));const req=indexedDB.open(DB_NAME,2);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(PROJECTS))db.createObjectStore(PROJECTS);if(!db.objectStoreNames.contains(ASSETS))db.createObjectStore(ASSETS);};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
}
