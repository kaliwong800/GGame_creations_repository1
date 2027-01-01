import * as pc from 'playcanvas';

export class PerformanceOptimizer {
  constructor(viewport,{chunkSize=64,batchSize=256,maxPixelRatio=1.5,lodDistances=[70,180],stats=true}={}) {
    this.viewport=viewport;this.app=viewport.app;this.model=viewport.model;this.camera=viewport.camera;this.worldTools=viewport.worldBuilderTools;
    this.chunkSize=chunkSize;this.batchSize=batchSize;this.maxPixelRatio=maxPixelRatio;this.lodDistances=lodDistances;
    this.rootChunks=new Map();this.rootBoundsCache=new Map();this.propLods=new Map();this.staticMembers=new Map();this.staticGroup=null;this.lastBillboardPosition=null;this.lastSyncSignature=null;
    this.overlay=stats?this.createOverlay():null;this.lastStats=0;this.lastTriangleAudit=0;this.cachedTriangles=0;this.visibleChunkCount=0;
    this.configureDevice();this.createStaticBatchGroup();
  }
  configureDevice() {
    const device=this.app.graphicsDevice;
    device.maxPixelRatio=Math.min(window.devicePixelRatio||1,this.maxPixelRatio);
    if(this.camera?.camera)this.camera.camera.frustumCulling=true;
  }
  createOverlay() {
    const host=this.viewport.canvas.parentElement||document.body,el=document.createElement('div');
    el.id='worldPerformanceOverlay';
    Object.assign(el.style,{position:'absolute',top:'10px',right:'10px',zIndex:'30',padding:'8px 10px',borderRadius:'8px',background:'rgba(5,17,13,.86)',border:'1px solid rgba(135,220,155,.38)',color:'#c9f4d0',font:'11px/1.5 ui-monospace,monospace',pointerEvents:'none',whiteSpace:'pre'});
    el.textContent='WORLD PERFORMANCE\nStarting…';host.appendChild(el);return el;
  }
  createStaticBatchGroup() {
    if(!this.app.batcher?.addGroup)return;
    this.staticGroup=this.app.batcher.addGroup('World Builder Static Props',false,this.batchSize);
  }
  getRenderComponents(node) { const result=[]; node.forEach(current=>{if(current.render)result.push(current.render);}); return result; }
  collectMeshInstances(node) { return this.getRenderComponents(node).flatMap(component=>component.meshInstances); }
  boundsForNode(node) {
    const instances=this.collectMeshInstances(node);if(!instances.length)return null;
    const min=new pc.Vec3(Infinity,Infinity,Infinity),max=new pc.Vec3(-Infinity,-Infinity,-Infinity);
    for(const mi of instances){const b=mi.aabb,c=b.center,h=b.halfExtents;min.x=Math.min(min.x,c.x-h.x);min.y=Math.min(min.y,c.y-h.y);min.z=Math.min(min.z,c.z-h.z);max.x=Math.max(max.x,c.x+h.x);max.y=Math.max(max.y,c.y+h.y);max.z=Math.max(max.z,c.z+h.z);}
    if(!Number.isFinite(min.x))return null;
    return new pc.BoundingBox(min.clone().add(max).mulScalar(.5),max.clone().sub(min).mulScalar(.5));
  }
  sync(force=false) {
    const signature=this.model.entities.map(data=>[data.id,data.parentId||'',data.kind,data.visible!==false,data.static===true,data.lodEligible===true,data.color||'',...data.position,...data.rotation,...data.scale].join(',')).join(';');
    if(!force&&signature===this.lastSyncSignature)return;
    this.lastSyncSignature=signature;
    this.syncStaticBatches();this.syncPropLods();this.buildRootChunks();
  }
  syncStaticBatches() {
    if(!this.staticGroup||!this.app.batcher)return;
    const next=new Map();
    for(const data of this.model.entities){
      if(!data.static||['terrain','foliage','group','light','camera'].includes(data.kind))continue;
      const node=this.viewport.nodes.get(data.id);if(!node)continue;
      const components=this.getRenderComponents(node);
      if(!components.length)continue;
      const signature=[...data.position,...data.rotation,...data.scale,data.color||''].join('|');
      next.set(data.id,{components,signature});
    }
    let changed=next.size!==this.staticMembers.size;
    for(const [id,entry] of next){
      const previous=this.staticMembers.get(id);
      if(!previous||previous.signature!==entry.signature)changed=true;
      for(const component of entry.components)component.batchGroupId=this.staticGroup.id;
    }
    for(const [id,entry] of this.staticMembers){
      if(!next.has(id)){changed=true;for(const component of entry.components)component.batchGroupId=0;}
    }
    this.staticMembers=next;
    if(changed)this.app.batcher.generate([this.staticGroup.id]);
  }
  lodSourceSignature(data) {
    return [data.kind,data.visible!==false,data.color||'',...data.position,...data.rotation,...data.scale].join('|');
  }
  syncPropLods() {
    const alive=new Set();
    for(const data of this.model.entities){
      if(!data.lodEligible)continue;
      const node=this.viewport.nodes.get(data.id);if(!node)continue;
      alive.add(data.id);
      const sourceSignature=this.lodSourceSignature(data),existing=this.propLods.get(data.id);
      if(!existing)this.createPropLod(data,node);
      else if(existing.node!==node||existing.sourceSignature!==sourceSignature){
        existing.node=node;existing.data=data;existing.bounds=this.boundsForNode(node);existing.renderComponents=this.getRenderComponents(node);existing.sourceSignature=sourceSignature;
      } else {
        existing.data=data;
      }
    }
    for(const [id,entry] of this.propLods){if(!alive.has(id)){entry.medium.destroy();entry.low.destroy();entry.material.destroy();this.propLods.delete(id);}}
  }
  createProxy(name,type,material) {
    const entity=new pc.Entity(name);entity.addComponent('render',{type,material});this.app.root.addChild(entity);entity.enabled=false;return entity;
  }
  createPropLod(data,node) {
    const bounds=this.boundsForNode(node);if(!bounds)return;
    const material=new pc.StandardMaterial();material.diffuse.fromString(data.color||'#8b938b');material.roughness=.95;material.update();
    const medium=this.createProxy('Prop LOD · Simplified','box',material);
    const low=this.createProxy('Prop LOD · Billboard','plane',material);
    this.propLods.set(data.id,{node,medium,low,material,bounds,renderComponents:this.getRenderComponents(node),sourceSignature:this.lodSourceSignature(data),level:-1,data});
  }
  isNodeEnabledInHierarchy(node) { for(let current=node;current;current=current.parent)if(!current.enabled)return false;return true; }
  updatePropLods(cameraPosition) {
    for(const [id,entry] of this.propLods){
      const bounds=entry.bounds;if(!bounds)continue;
      const center=bounds.center,size=bounds.halfExtents.clone().mulScalar(2);
      const proxySignature=[center.x,center.y,center.z,size.x,size.y,size.z].join('|');
      if(entry.proxySignature!==proxySignature){
        entry.medium.setPosition(center);entry.medium.setLocalScale(Math.max(.1,size.x),Math.max(.1,size.y),Math.max(.1,size.z));
        entry.low.setPosition(center);entry.low.setLocalScale(Math.max(1,size.x),Math.max(1,size.y),1);
        entry.proxySignature=proxySignature;
      }
      const dx=cameraPosition.x-center.x,dz=cameraPosition.z-center.z;
      const distance=center.distance(cameraPosition),selected=this.model.selectedId===id;
      const level=selected||distance<this.lodDistances[0]?0:distance<this.lodDistances[1]?1:2;
      const visible=this.isNodeEnabledInHierarchy(entry.node);
      if(entry.level!==level||entry.visible!==visible){
        entry.low.setEulerAngles(90,Math.atan2(dx,dz)*180/Math.PI,0);
        for(const component of entry.renderComponents)component.enabled=visible&&level===0;
        entry.medium.enabled=visible&&level===1;entry.low.enabled=visible&&level===2;
        entry.level=level;entry.visible=visible;
      }
    }
  }
  cachedRootBounds(id,node) {
    const instances=this.collectMeshInstances(node);
    if(!instances.length){this.rootBoundsCache.delete(id);return null;}
    const snapshot=[];
    for(const mi of instances){
      const b=mi.aabb,c=b.center,h=b.halfExtents;
      snapshot.push([mi,c.x,c.y,c.z,h.x,h.y,h.z]);
    }
    const cached=this.rootBoundsCache.get(id);
    if(cached&&cached.node===node&&cached.snapshot.length===snapshot.length&&snapshot.every((entry,index)=>{
      const previous=cached.snapshot[index];
      return previous[0]===entry[0]&&previous.slice(1).every((value,axis)=>value===entry[axis+1]);
    }))return cached.bounds;
    const min=new pc.Vec3(Infinity,Infinity,Infinity),max=new pc.Vec3(-Infinity,-Infinity,-Infinity);
    for(const [,cx,cy,cz,hx,hy,hz] of snapshot){
      min.x=Math.min(min.x,cx-hx);min.y=Math.min(min.y,cy-hy);min.z=Math.min(min.z,cz-hz);
      max.x=Math.max(max.x,cx+hx);max.y=Math.max(max.y,cy+hy);max.z=Math.max(max.z,cz+hz);
    }
    if(!Number.isFinite(min.x)){this.rootBoundsCache.delete(id);return null;}
    const bounds=new pc.BoundingBox(min.clone().add(max).mulScalar(.5),max.clone().sub(min).mulScalar(.5));
    this.rootBoundsCache.set(id,{node,snapshot,bounds});
    return bounds;
  }
  buildRootChunks() {
    this.rootChunks.clear();
    const aliveBounds=new Set();
    for(const data of this.model.entities){
      if(data.parentId||['terrain','foliage','light','camera'].includes(data.kind))continue;
      const node=this.viewport.nodes.get(data.id);if(!node)continue;
      const bounds=this.cachedRootBounds(data.id,node);if(!bounds)continue;
      aliveBounds.add(data.id);
      const center=bounds.center,key=Math.floor(center.x/this.chunkSize)+','+Math.floor(center.z/this.chunkSize);
      if(!this.rootChunks.has(key))this.rootChunks.set(key,{bounds:new pc.BoundingBox(bounds.center.clone(),bounds.halfExtents.clone()),items:[]});
      const chunk=this.rootChunks.get(key);chunk.items.push({data,node});
      const minA=chunk.bounds.center.clone().sub(chunk.bounds.halfExtents),maxA=chunk.bounds.center.clone().add(chunk.bounds.halfExtents);
      const minB=bounds.center.clone().sub(bounds.halfExtents),maxB=bounds.center.clone().add(bounds.halfExtents);
      minA.x=Math.min(minA.x,minB.x);minA.y=Math.min(minA.y,minB.y);minA.z=Math.min(minA.z,minB.z);
      maxA.x=Math.max(maxA.x,maxB.x);maxA.y=Math.max(maxA.y,maxB.y);maxA.z=Math.max(maxA.z,maxB.z);
      chunk.bounds.center.copy(minA).add(maxA).mulScalar(.5);chunk.bounds.halfExtents.copy(maxA).sub(minA).mulScalar(.5);
    }
    for(const id of this.rootBoundsCache.keys())if(!aliveBounds.has(id))this.rootBoundsCache.delete(id);
  }
  updateChunkCulling() {
    const frustum=this.camera.camera.frustum;let visible=0;
    for(const chunk of this.rootChunks.values()){
      const show=frustum.containsAabb(chunk.bounds);if(show)visible++;
      for(const item of chunk.items)item.node.enabled=item.data.visible!==false&&show;
    }
    for(const record of this.worldTools.terrainRecords.values())for(const chunk of record.chunks.values()){
      const bounds=chunk.meshInstances[0].aabb;chunk.node.enabled=frustum.containsAabb(bounds);if(chunk.node.enabled)visible++;
    }
    for(const record of this.worldTools.foliageRecords.values())for(const chunk of record.chunks.values()){
      const bounds=chunk.sets.high.meshes[0].aabb;chunk.node.enabled=frustum.containsAabb(bounds);if(chunk.node.enabled)visible++;
    }
    this.visibleChunkCount=visible;
  }
  updateFoliageLod(cameraPosition) {
    for(const record of this.worldTools.foliageRecords.values()){
      const worldTransform=record.root.getWorldTransform();
      for(const chunk of record.chunks.values()){
        const center=worldTransform.transformPoint(chunk.center.clone()),distance=center.distance(cameraPosition);
        const level=distance<this.lodDistances[0]?'high':distance<this.lodDistances[1]?'medium':'low';
        for(const name of ['high','medium','low'])for(const mi of chunk.sets[name].meshes)mi.visible=name===level;
      }
    }
    const last=this.lastBillboardPosition;if(!last||last.distance(cameraPosition)>2){this.worldTools.updateBillboards(cameraPosition);this.lastBillboardPosition=cameraPosition.clone();}
  }
  estimateTriangles() {
    let total=0;
    this.app.root.forEach(node=>{
      if(!node.render||!node.enabled)return;
      for(const mi of node.render.meshInstances){if(!mi.visible||!mi.mesh)continue;
        for(const primitive of mi.mesh.primitive||[]){if(primitive.type===pc.PRIMITIVE_TRIANGLES)total+=Math.floor(primitive.count/3)*Math.max(1,mi.instancingCount||1);}
      }
    });
    return total;
  }
  removeEntity(id) {
    const entry=this.propLods.get(id);if(entry){entry.medium.destroy();entry.low.destroy();entry.material.destroy();this.propLods.delete(id);}
    const staticEntry=this.staticMembers.get(id);if(staticEntry){for(const component of staticEntry.components){try{component.batchGroupId=0;}catch{}}this.staticMembers.delete(id);}
  }
  update() {
    const cameraPosition=this.camera.getPosition().clone();
    this.updateChunkCulling();this.updateFoliageLod(cameraPosition);this.updatePropLods(cameraPosition);
    const now=performance.now();
    if(this.overlay&&now-this.lastStats>400){
      this.lastStats=now;const stats=this.app.stats;
      if(now-this.lastTriangleAudit>2000){this.cachedTriangles=this.estimateTriangles();this.lastTriangleAudit=now;}
      const triangles=this.cachedTriangles;
      this.overlay.textContent=[
        'FPS '+Math.round(stats.fps||0),
        'DRAW CALLS '+Math.round(stats.drawCallCount||0),
        'TRIANGLES ~'+Math.round(triangles).toLocaleString(),
        'VISIBLE CHUNKS '+this.visibleChunkCount,
        'PROP LOD '+this.propLods.size,
        'GPU MEMORY '+((stats.vramTotalBytes||0)/1048576).toFixed(1)+' MB',
        'PIXEL RATIO '+Math.min(window.devicePixelRatio||1,this.maxPixelRatio).toFixed(2)
      ].join('\n');
    }
  }
  setActive(active) {if(this.overlay)this.overlay.style.display=active?'block':'none';}
  dispose({releaseGpuResources=true}={}) {
    this.overlay?.remove();
    if(releaseGpuResources){
      const destroyed=new Set();
      for(const entry of this.propLods.values()){
        entry.medium?.destroy();
        entry.low?.destroy();
        if(entry.material&&!destroyed.has(entry.material)){destroyed.add(entry.material);entry.material.destroy?.();}
      }
      if(this.staticGroup&&this.app?.batcher)this.app.batcher.removeGroup(this.staticGroup.id);
    }
    this.propLods.clear();
    this.staticMembers.clear();
    this.rootChunks.clear();
    this.rootBoundsCache.clear();
    this.overlay=null;
  }
}
