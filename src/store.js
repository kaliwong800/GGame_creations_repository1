export function projectStorageConfig(){
 return {
  databaseName:'gorecreations-build46',
  storageKey:'current-build46',
  legacyDatabases:[
   {databaseName:'islandfall-creator-local-build46',storageKey:'current'},
   {databaseName:'islandfall-creator-local',storageKey:'current'},
  ],
  legacyStorageKeys:['current-build46','current'],
 };
}
export class ProjectStore {
 constructor(config=projectStorageConfig()){this.config=config;}
 async save(project){
  try{const db=await this.open(this.config.databaseName);await new Promise((resolve,reject)=>{const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(project,this.config.storageKey);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();return'indexeddb';}
  catch{localStorage.setItem(this.config.storageKey,JSON.stringify(project));return'localstorage';}
 }
 async readFrom(databaseName,key='current'){
  const db=await this.open(databaseName);const value=await new Promise((resolve,reject)=>{const req=db.transaction('projects').objectStore('projects').get(key);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});db.close();return value;
 }
 async load(){
  try{const value=await this.readFrom(this.config.databaseName,this.config.storageKey);if(value)return value;}catch{}
  for(const legacy of this.config.legacyDatabases||[]){try{const value=await this.readFrom(legacy.databaseName,legacy.storageKey);if(value){await this.save(value);return value;}}catch{}}
  for(const key of this.config.legacyStorageKeys||[]){try{const raw=localStorage.getItem(key);if(raw){const value=JSON.parse(raw);await this.save(value);return value;}}catch{}}
  return null;
 }
 open(databaseName){
  return new Promise((resolve,reject)=>{if(!('indexedDB'in globalThis))return reject(new Error('IndexedDB unavailable'));const req=indexedDB.open(databaseName,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('projects'))req.result.createObjectStore('projects');};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
 }
}
