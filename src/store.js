export function projectStorageConfig(pathname=globalThis.location?.pathname||'/'){
 const segments=String(pathname).split('/').filter(Boolean);
 const isBuild46=segments.includes('build46');
 return {databaseName:isBuild46?'islandfall-creator-local-build46':'islandfall-creator-local',storageKey:isBuild46?'current-build46':'current',legacyDatabaseName:isBuild46?'islandfall-creator-local':null,legacyStorageKey:isBuild46?'current':null};
}
export class ProjectStore {
 constructor(config=projectStorageConfig()){this.config=config;}
 async save(project){
  try{const db=await this.open(this.config.databaseName);await new Promise((resolve,reject)=>{const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(project,'current');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();return'indexeddb';}
  catch{localStorage.setItem(this.config.storageKey,JSON.stringify(project));return'localstorage';}
 }
 async readFrom(databaseName,key='current'){
  const db=await this.open(databaseName);const value=await new Promise((resolve,reject)=>{const req=db.transaction('projects').objectStore('projects').get(key);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});db.close();return value;
 }
 async load(){
  try{const value=await this.readFrom(this.config.databaseName);if(value)return value;}catch{}
  if(this.config.legacyDatabaseName){try{const legacy=await this.readFrom(this.config.legacyDatabaseName);if(legacy){await this.save(legacy);return legacy;}}catch{}}
  try{let raw=localStorage.getItem(this.config.storageKey);if(!raw&&this.config.legacyStorageKey)raw=localStorage.getItem(this.config.legacyStorageKey);if(raw){const value=JSON.parse(raw);if(this.config.legacyStorageKey)await this.save(value);return value;}}catch{}
  return null;
 }
 open(databaseName){
  return new Promise((resolve,reject)=>{if(!('indexedDB'in globalThis))return reject(new Error('IndexedDB unavailable'));const req=indexedDB.open(databaseName,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('projects'))req.result.createObjectStore('projects');};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
 }
}