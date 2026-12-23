import { mergeGeometries } from "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/utils/BufferGeometryUtils.js";
export class PerformanceOptimizer {
  constructor({ THREE, scene, world, camera, renderer, trees = [], chunkSize = 64, maxPixelRatio = 1.5, stats = true }) {
    if (!THREE || !scene || !world || !camera || !renderer) throw new TypeError("PerformanceOptimizer requires THREE, scene, world, camera and renderer.");
    Object.assign(this, { THREE, scene, world, camera, renderer, trees, chunkSize, maxPixelRatio });
    this.chunks = new Map(); this.lods = []; this.frustum = new THREE.Frustum(); this.projection = new THREE.Matrix4();
    this.cameraPosition = new THREE.Vector3(); this.frames = 0; this.fps = 0; this.lastSample = performance.now(); this.lastRatio = 0;
    this.overlay = stats ? this.createOverlay() : null; this.configureRenderer();
  }
  configureRenderer() {
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, this.maxPixelRatio));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = this.THREE.PCFSoftShadowMap;
  }
  createOverlay() {
    const el = document.createElement("div"); el.id = "worldPerformanceStats";
    Object.assign(el.style, { position:"fixed",left:"8px",top:"8px",zIndex:"10000",padding:"7px 10px",borderRadius:"8px",color:"#b9efbd",background:"rgba(3,17,12,.82)",border:"1px solid rgba(150,220,160,.35)",font:"11px/1.5 ui-monospace,monospace",pointerEvents:"none",whiteSpace:"pre" });
    el.textContent = "WORLD PERFORMANCE\nCollecting frame data…"; document.body.appendChild(el); return el;
  }
  makeTreeLOD(tree) {
    const T = this.THREE, position = tree.getWorldPosition(new T.Vector3()), leaf = tree.children.find(c => c.isMesh && c.geometry?.type?.includes("Cone")) || tree.children.find(c => c.isMesh);
    const color = leaf?.material?.color?.clone() || new T.Color(0x344d2c);
    const makeCard = cross => {
      const group = new T.Group(), material = new T.MeshBasicMaterial({ color, side:T.DoubleSide, fog:true });
      const planes = cross ? 2 : 1;
      for (let i=0;i<planes;i++) { const card = new T.Mesh(new T.PlaneGeometry(6.2,13),material); card.position.y=6.5; card.rotation.y=i*Math.PI/2; group.add(card); }
      group.position.copy(position); group.rotation.y=tree.rotation.y; group.scale.copy(tree.scale).multiplyScalar(tree.userData.treeScale || 1); return group;
    };
    const medium=makeCard(true), low=makeCard(false); medium.name="Tree LOD · Cross Cards"; low.name="Tree LOD · Billboard";
    this.world.add(medium,low); tree.userData.lodSource = true;
    const entry={high:tree,medium,low,position:position.clone(),thresholds:[60,150],level:-1,isTree:true};
    medium.visible=false; low.visible=false; this.lods.push(entry); return entry;
  }
  makePropLOD(object, near=70, far=170) {
    if (!object || object.userData.lodSource || object.userData.foliageBatch) return null;
    object.updateMatrixWorld(true); const box=new this.THREE.Box3().setFromObject(object); if(box.isEmpty())return null;
    let material = object.material;
    if (!material) object.traverse?.(child => { if (!material && child.isMesh) material = child.material; });
    const T=this.THREE,size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
    if(!material || Array.isArray(material))return null;
    const medium=new T.Mesh(new T.BoxGeometry(Math.max(.1,size.x),Math.max(.1,size.y),Math.max(.1,size.z)),material); medium.position.copy(center);
    const low=new T.Mesh(new T.PlaneGeometry(Math.max(1,size.x),Math.max(1,size.y)),new T.MeshBasicMaterial({color:material.color?.clone()||0x888888,side:T.DoubleSide}));
    low.position.copy(center); this.world.add(medium,low);
    object.userData.lodSource = true;
    const entry={high:object,medium,low,position:center.clone(),thresholds:[near,far],level:-1,isTree:false}; medium.visible=false;low.visible=false;this.lods.push(entry);return entry;
  }
  buildChunks() {
    this.chunks.clear();
    const originals = [...this.world.children].filter(o =>
      !o.userData.worldChunk && !o.userData.dynamic &&
      !(o.userData.behavior && o.userData.behavior !== "none")
    );
    for (const object of originals) this.registerObject(object);
    for (const chunk of this.chunks.values()) this.updateBounds(chunk);
    return this.chunks.size;
  }
  registerObject(object) {
    if (!object || object.userData.optimizationChunk) return false;
    const p = object.getWorldPosition(new this.THREE.Vector3());
    const key = Math.floor(p.x / this.chunkSize) + "," + Math.floor(p.z / this.chunkSize);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      const group = new this.THREE.Group();
      group.name = "World Chunk " + key;
      group.userData.worldChunk = true;
      this.world.add(group);
      chunk = { key, group, bounds: new this.THREE.Box3(), objects: [], visible: true };
      this.chunks.set(key, chunk);
    }
    chunk.objects.push(object);
    chunk.group.add(object);
    object.userData.optimizationChunk = key;
    this.updateBounds(chunk);
    return true;
  }
  unregisterObject(object) {
    const lodIndex = this.lods.findIndex(entry => entry.high === object);
    if (lodIndex >= 0) {
      const entry = this.lods.splice(lodIndex, 1)[0];
      this.unregisterObject(entry.medium);
      this.unregisterObject(entry.low);
    }
    const key = object?.userData?.optimizationChunk;
    if (!key) return false;
    const chunk = this.chunks.get(key);
    if (!chunk) return false;
    chunk.objects = chunk.objects.filter(item => item !== object);
    object.parent?.remove(object);
    delete object.userData.optimizationChunk;
    if (!chunk.objects.length) {
      this.world.remove(chunk.group);
      this.chunks.delete(key);
    } else this.updateBounds(chunk);
    return true;
  }
  refreshObject(object) {
    const key = object?.userData?.optimizationChunk;
    const chunk = key ? this.chunks.get(key) : null;
    if (!object || !chunk) return;
    const p = object.getWorldPosition(new this.THREE.Vector3());
    const nextKey = Math.floor(p.x / this.chunkSize) + "," + Math.floor(p.z / this.chunkSize);
    if (nextKey !== key) {
      chunk.objects = chunk.objects.filter(item => item !== object);
      chunk.group.remove(object);
      delete object.userData.optimizationChunk;
      if (!chunk.objects.length) {
        this.world.remove(chunk.group);
        this.chunks.delete(key);
      } else this.updateBounds(chunk);
      this.registerObject(object);
    } else this.updateBounds(chunk);
    const lod = this.lods.find(entry => entry.high === object);
    if (lod) {
      if (lod.isTree) lod.high.getWorldPosition(lod.position);
      else new this.THREE.Box3().setFromObject(lod.high).getCenter(lod.position);
      lod.medium.position.copy(lod.position);
      lod.low.position.copy(lod.position);
      this.refreshObject(lod.medium);
      this.refreshObject(lod.low);
    }
  }
  updateBounds(chunk) {
    chunk.bounds.makeEmpty(); chunk.group.updateMatrixWorld(true);
    for(const object of chunk.objects){const box=new this.THREE.Box3().setFromObject(object);if(!box.isEmpty())chunk.bounds.union(box);}
  }
  updateChunks() {
    this.camera.updateMatrixWorld(true); this.projection.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projection);
    for(const chunk of this.chunks.values()){const visible=!chunk.bounds.isEmpty()&&this.frustum.intersectsBox(chunk.bounds);if(visible!==chunk.visible){chunk.visible=visible;chunk.group.visible=visible;}}
  }
  updateLOD() {
    this.camera.getWorldPosition(this.cameraPosition);
    for(const e of this.lods){
      if(e.isTree){
        e.high.getWorldPosition(e.position);
        e.medium.position.copy(e.position); e.low.position.copy(e.position);
        e.high.getWorldQuaternion(e.medium.quaternion); e.low.quaternion.copy(e.medium.quaternion);
      }else{
        const bounds=new this.THREE.Box3().setFromObject(e.high);
        bounds.getCenter(e.position);
        e.medium.position.copy(e.position); e.low.position.copy(e.position);
        e.medium.quaternion.identity(); e.low.quaternion.identity();
      }
      const d=this.cameraPosition.distanceTo(e.position),level=d<e.thresholds[0]?0:d<e.thresholds[1]?1:2;
      if(level!==e.level){e.high.visible=level===0;e.medium.visible=level===1;e.low.visible=level===2;e.level=level;}
      if(level===2)e.low.lookAt(this.cameraPosition);
    }
  }
  mergeStaticGeometry(objects) {
    const groups=new Map();
    for(const object of objects){
      if(!object?.isMesh||object.isSkinnedMesh||object.userData.dynamic||object.userData.foliageBatch||object.userData.isSculptTerrain)continue;
      const material=object.material;if(!material||Array.isArray(material)||material.transparent)continue;
      object.updateWorldMatrix(true,false);const geometry=object.geometry.clone();geometry.applyMatrix4(object.matrixWorld);
      const signature=Object.keys(geometry.attributes).sort().join(",")+":"+Boolean(geometry.index);
      const center=new this.THREE.Box3().setFromObject(object).getCenter(new this.THREE.Vector3());
      const spatialKey=Math.floor(center.x/this.chunkSize)+","+Math.floor(center.z/this.chunkSize);
      const materialKey=[material.type,material.color?.getHexString?.()||"",material.roughness,material.metalness,material.emissive?.getHexString?.()||"",material.opacity,material.side,material.map?.uuid||"",material.vertexColors].join(":");
      const key=spatialKey+":"+materialKey+":"+signature;
      if(!groups.has(key))groups.set(key,{material,geometries:[],sources:[]});
      groups.get(key).geometries.push(geometry);groups.get(key).sources.push(object);
    }
    const output=[];
    for(const {material,geometries,sources} of groups.values()){
      if(geometries.length<2){geometries.forEach(g=>g.dispose());continue;}
      let merged=null;try{merged=mergeGeometries(geometries,false)}catch(error){console.warn("Static geometry merge skipped:",error)}geometries.forEach(g=>g.dispose());if(!merged)continue;
      merged.computeBoundingSphere();const mesh=new this.THREE.Mesh(merged,material);mesh.name="Merged Static Geometry";
      mesh.castShadow=sources.some(s=>s.castShadow);mesh.receiveShadow=sources.some(s=>s.receiveShadow);this.world.add(mesh);
      sources.forEach(s=>{s.visible=false;s.userData.mergedInto=mesh.uuid;s.geometry.dispose();s.geometry=new this.THREE.BufferGeometry();});output.push(mesh);
    }
    return output;
  }
  update() {
    const ratio=Math.min(globalThis.devicePixelRatio||1,this.maxPixelRatio);
    if(ratio!==this.lastRatio){this.lastRatio=ratio;this.renderer.setPixelRatio(ratio);this.renderer.setSize(globalThis.innerWidth,globalThis.innerHeight,false);}
    this.updateChunks();this.updateLOD();this.frames++;
    const now=performance.now();
    if(now-this.lastSample>=500){
      this.fps=Math.round(this.frames*1000/(now-this.lastSample));this.frames=0;this.lastSample=now;
      const info=this.renderer.info;
      if(this.overlay){const visible=[...this.chunks.values()].filter(c=>c.visible).length;this.overlay.textContent=["FPS "+this.fps,"DRAW CALLS "+info.render.calls,"TRIANGLES "+info.render.triangles.toLocaleString(),"CHUNKS "+visible+"/"+this.chunks.size,"LOD "+this.lods.length,"DPR "+this.renderer.getPixelRatio().toFixed(2)].join("\n");}
    }
  }
  dispose(){this.overlay?.remove();this.overlay=null;this.chunks.clear();this.lods.length=0;}
}
