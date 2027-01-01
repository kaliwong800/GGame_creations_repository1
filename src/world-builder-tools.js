import * as pc from 'playcanvas';

export const TERRAIN_DEFAULTS = Object.freeze({ width:128, depth:128, segments:64, chunkCells:16 });

export function createTerrainData(options={}) {
  const width=Math.max(16,Math.min(1024,Number(options.width)||TERRAIN_DEFAULTS.width));
  const depth=Math.max(16,Math.min(1024,Number(options.depth)||TERRAIN_DEFAULTS.depth));
  const segments=Math.max(16,Math.min(256,Math.floor(Number(options.segments)||TERRAIN_DEFAULTS.segments)));
  return {width,depth,segments,chunkCells:16,revision:0,dirtyChunks:[],heights:Array((segments+1)*(segments+1)).fill(0)};
}

export function brushWeight(distance,radius,curve='smooth') {
  if(!(radius>0)||distance>=radius)return 0;
  const t=Math.max(0,Math.min(1,1-distance/radius));
  if(curve==='linear')return t;
  if(curve==='sharp')return t*t;
  return t*t*(3-2*t);
}

function calculateNormals(positions,indices) {
  const normals=new Float32Array(positions.length);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const abx=positions[b]-positions[a],aby=positions[b+1]-positions[a+1],abz=positions[b+2]-positions[a+2];
    const acx=positions[c]-positions[a],acy=positions[c+1]-positions[a+1],acz=positions[c+2]-positions[a+2];
    const nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx;
    for(const k of [a,b,c]){normals[k]+=nx;normals[k+1]+=ny;normals[k+2]+=nz;}
  }
  for(let i=0;i<normals.length;i+=3){const n=Math.hypot(normals[i],normals[i+1],normals[i+2])||1;normals[i]/=n;normals[i+1]/=n;normals[i+2]/=n;}
  return normals;
}

function rayAabb(origin,direction,min,max) {
  let near=0,far=Infinity;
  for(const axis of ['x','y','z']){
    const d=direction[axis],o=origin[axis];
    if(Math.abs(d)<1e-9){if(o<min[axis]||o>max[axis])return false;continue;}
    let a=(min[axis]-o)/d,b=(max[axis]-o)/d;if(a>b){const t=a;a=b;b=t;}
    near=Math.max(near,a);far=Math.min(far,b);if(near>far)return false;
  }
  return far>1e-5;
}

function rayTriangle(origin,direction,a,b,c) {
  const e1x=b[0]-a[0],e1y=b[1]-a[1],e1z=b[2]-a[2];
  const e2x=c[0]-a[0],e2y=c[1]-a[1],e2z=c[2]-a[2];
  const px=direction.y*e2z-direction.z*e2y,py=direction.z*e2x-direction.x*e2z,pz=direction.x*e2y-direction.y*e2x;
  const det=e1x*px+e1y*py+e1z*pz;
  if(Math.abs(det)<1e-8)return Infinity;
  const inv=1/det,tx=origin.x-a[0],ty=origin.y-a[1],tz=origin.z-a[2];
  const u=(tx*px+ty*py+tz*pz)*inv;if(u<0||u>1)return Infinity;
  const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x;
  const v=(direction.x*qx+direction.y*qy+direction.z*qz)*inv;if(v<0||u+v>1)return Infinity;
  const t=(e2x*qx+e2y*qy+e2z*qz)*inv;
  return t>1e-5?t:Infinity;
}

export class WorldBuilderTools {
  constructor(viewport) {
    this.viewport=viewport;this.model=viewport.model;this.app=viewport.app;this.camera=viewport.camera;
    this.terrainRecords=new Map();this.foliageRecords=new Map();this.foliageMaterialCache=new Map();this.foliageGeometryCache=new Map();
    this.tool='select';this.brush={mode:'raise',radius:6,strength:1.5,falloff:'smooth'};
    this.scatter={type:'grass',density:.18,slopeLimit:48,scaleMin:.75,scaleMax:1.25};
    this.gridSize=1;this.gridSnap=false;this.strokeActive=false;this.strokeChanged=false;
    this.flattenHeight=0;this.lastPaintPoint=null;this.paintBuffer=[];this.paintTerrainId=null;
    this.status=message=>{const el=document.querySelector('#worldToolStatus');if(el)el.textContent=message;};
  }

  createTerrain() {
    const existing=this.model.entities.find(e=>e.kind==='terrain');
    if(existing){this.model.select(existing.id);this.setTool('sculpt');return existing;}
    const terrain=this.model.add({name:'Sculptable Terrain',kind:'terrain',position:[0,0,0],scale:[1,1,1],color:'#536d42',terrainData:createTerrainData()});
    this.setTool('sculpt');this.status('TERRAIN READY · DRAG TO SCULPT');return terrain;
  }

  setTool(tool) {
    if(!['select','sculpt','paint'].includes(tool))throw new RangeError('Unknown world tool.');
    this.tool=tool;this.strokeActive=false;this.paintBuffer=[];this.status(tool==='select'?'SELECT / TRANSFORM MODE':tool==='sculpt'?'SCULPT MODE · RAISE / LOWER / FLATTEN / SMOOTH':'FOLIAGE PAINT MODE');
  }
  setBrush(options={}) {
    Object.assign(this.brush,options);
    this.brush.radius=Math.max(.25,Math.min(40,Number(this.brush.radius)||.25));
    this.brush.strength=Math.max(0,Math.min(20,Number(this.brush.strength)||0));
    if(!['raise','lower','flatten','smooth'].includes(this.brush.mode))throw new RangeError('Invalid sculpt mode.');
  }
  setScatter(options={}) {
    Object.assign(this.scatter,options);
    if(!['grass','rock','tree'].includes(this.scatter.type))throw new RangeError('Invalid foliage type.');
    this.scatter.density=Math.max(.01,Math.min(.8,Number(this.scatter.density)||.01));
    this.scatter.slopeLimit=Math.max(0,Math.min(89,Number(this.scatter.slopeLimit)||0));
    this.scatter.scaleMin=Math.max(.05,Number(this.scatter.scaleMin)||.05);
    this.scatter.scaleMax=Math.max(this.scatter.scaleMin,Number(this.scatter.scaleMax)||this.scatter.scaleMin);
  }
  setGrid(size,enabled=this.gridSnap) {
    const n=Number(size);if(![.5,1,5].includes(n))throw new RangeError('Grid increment must be 0.5m, 1m or 5m.');
    this.gridSize=n;this.gridSnap=!!enabled;
  }
  snapPosition(position) {
    if(!this.gridSnap)return [...position];
    return position.map(v=>Math.round(v/this.gridSize)*this.gridSize);
  }

  createMaterial(hex,roughness=1) {
    const material=new pc.StandardMaterial();material.diffuse.fromString(hex||'#536d42');material.roughness=roughness;material.cull=pc.CULLFACE_NONE;material.update();return material;
  }
  createMesh(positions,indices) {
    const mesh=new pc.Mesh(this.app.graphicsDevice);
    mesh.setPositions(positions);mesh.setNormals(calculateNormals(positions,indices));mesh.setIndices(indices);mesh.update();
    return mesh;
  }

  createTerrainNode(data) {
    const root=new pc.Entity(data.name),terrainData=data.terrainData||createTerrainData();
    const record={id:data.id,root,data:terrainData,color:data.color||'#536d42',chunks:new Map(),revision:-1};
    this.terrainRecords.set(data.id,record);
    this.rebuildTerrain(record);
    root._worldBuilderKind='terrain';root._worldBuilderId=data.id;
    return root;
  }

  terrainVertex(terrainData,x,z) {
    const s=terrainData.segments,w=terrainData.width,d=terrainData.depth,idx=z*(s+1)+x;
    return [-w/2+x*w/s,terrainData.heights[idx]||0,-d/2+z*d/s];
  }
  buildTerrainChunk(record,cx,cz) {
    const td=record.data,s=td.segments,cells=td.chunkCells||16,x0=cx*cells,z0=cz*cells,x1=Math.min(s,x0+cells),z1=Math.min(s,z0+cells);
    const positions=[],indices=[],row=x1-x0+1;let minY=Infinity,maxY=-Infinity;
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const vertex=this.terrainVertex(td,x,z);positions.push(...vertex);minY=Math.min(minY,vertex[1]);maxY=Math.max(maxY,vertex[1]);}
    for(let z=0;z<z1-z0;z++)for(let x=0;x<x1-x0;x++){
      const a=z*row+x,b=a+1,c=a+row,d=c+1;
      indices.push(a,c,b,b,c,d);
    }
    const mesh=this.createMesh(positions,indices),node=new pc.Entity('Terrain Chunk '+cx+','+cz);
    const material=this.createMaterial(record.color||'#536d42',1);
    const mi=new pc.MeshInstance(mesh,material,node);mi.castShadows=false;mi.receiveShadows=true;mi.cull=true;
    node.addComponent('render',{meshInstances:[mi]});node._worldChunk={kind:'terrain',key:cx+','+cz};
    record.root.addChild(node);
    record.chunks.set(cx+','+cz,{node,mesh,meshInstances:[mi],cx,cz,minY,maxY});
  }
  rebuildTerrain(record) {
    for(const chunk of record.chunks.values()){const materials=chunk.meshInstances.map(mi=>mi.material);chunk.node.destroy();chunk.mesh.destroy();for(const material of materials)material?.destroy();}
    record.chunks.clear();
    const cells=record.data.chunkCells||16,across=Math.ceil(record.data.segments/cells);
    for(let z=0;z<across;z++)for(let x=0;x<across;x++)this.buildTerrainChunk(record,x,z);
    record.revision=record.data.revision||0;
  }
  updateTerrainChunk(record,chunk) {
    const td=record.data,s=td.segments,cells=td.chunkCells||16,x0=chunk.cx*cells,z0=chunk.cz*cells,x1=Math.min(s,x0+cells),z1=Math.min(s,z0+cells),positions=[],indices=[],row=x1-x0+1;let minY=Infinity,maxY=-Infinity;
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const vertex=this.terrainVertex(td,x,z);positions.push(...vertex);minY=Math.min(minY,vertex[1]);maxY=Math.max(maxY,vertex[1]);}
    for(let z=0;z<z1-z0;z++)for(let x=0;x<x1-x0;x++){const a=z*row+x,b=a+1,c=a+row,d=c+1;indices.push(a,c,b,b,c,d);}
    chunk.mesh.setPositions(positions);chunk.mesh.setNormals(calculateNormals(positions,indices));chunk.mesh.setIndices(indices);chunk.mesh.update();
    chunk.minY=minY;chunk.maxY=maxY;
    for(const mi of chunk.meshInstances)mi.mesh=chunk.mesh;
  }
  syncTerrain(data) {
    let record=this.terrainRecords.get(data.id);
    if(!record)return;
    if(data.color&&data.color!==record.color){record.color=data.color;for(const chunk of record.chunks.values())for(const mi of chunk.meshInstances){mi.material.diffuse.fromString(record.color);mi.material.update();}}
    const td=data.terrainData;
    if((td.revision||0)===record.revision)return;
    const previous=record.data,backwards=(td.revision||0)<record.revision;
    const topologyChanged=td.segments!==previous.segments||td.width!==previous.width||td.depth!==previous.depth||td.chunkCells!==previous.chunkCells;
    record.data=td;
    if(topologyChanged){this.rebuildTerrain(record);return;}
    const keys=!backwards&&Array.isArray(td.dirtyChunks)&&td.dirtyChunks.length?td.dirtyChunks:[...record.chunks.keys()];
    for(const key of new Set(keys)){const chunk=record.chunks.get(key);if(chunk)this.updateTerrainChunk(record,chunk);}
    record.revision=td.revision||0;
  }

  createFoliageNode(data) {
    const root=new pc.Entity(data.name),record={id:data.id,root,data:data.foliageData,chunks:new Map(),revision:-1};
    this.foliageRecords.set(data.id,record);this.rebuildFoliage(record);root._worldBuilderKind='foliage';root._worldBuilderId=data.id;return root;
  }
  makeGrassGeometry() {
    const p=[-.45,0,0,.45,0,0,.45,1,0,-.45,0,0,.45,1,0,-.45,1,0,0,0,-.45,0,0,.45,0,1,.45,0,0,-.45,0,1,.45,0,1,-.45];
    return this.createMesh(p,[0,1,2,3,4,5,6,7,8,9,10,11]);
  }
  makeRockGeometry(low=false) {
    if(low){const p=[0,1,0,1,0,0,0,0,1,-1,0];return this.createMesh(p,[0,1,2,0,2,3,0,3,1,1,3,2]);}
    const p=[0,1,0,1,0,0,0,0,1,-1,0,0,0,0,-1,0,-1,0];
    const ix=[0,1,2,0,2,3,0,3,4,0,4,1,5,2,1,5,3,2,5,4,3,5,1,4];
    return this.createMesh(p,ix);
  }
  makeCylinderGeometry(radiusTop,radiusBottom,height,segments=8) {
    const p=[],ix=[];
    for(let y=0;y<2;y++){const r=y?radiusTop:radiusBottom,py=y?height:0;for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2;p.push(Math.cos(a)*r,py,Math.sin(a)*r);}}
    for(let i=0;i<segments;i++){const n=(i+1)%segments,a=i,b=(i+1)%segments,c=segments+i,d=segments+n;ix.push(a,c,b,b,c,d);}
    return this.createMesh(p,ix);
  }
  makeConeGeometry(segments=8,baseY=0,height=1) {
    const p=[0,baseY+height,0];for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2;p.push(Math.cos(a)*.72,baseY,Math.sin(a)*.72);}
    const ix=[];for(let i=0;i<segments;i++)ix.push(0,1+i,1+(i+1)%segments);
    return this.createMesh(p,ix);
  }
  makeBillboardGeometry() {
    return this.createMesh([-.5,0,0,.5,0,0,.5,1,0,-.5,0,0,.5,1,0,-.5,1,0],[0,1,2,3,4,5]);
  }
  foliageGeometry(type,lod) {
    if(type==='grass')return lod==='low'?this.makeBillboardGeometry():this.makeGrassGeometry();
    if(type==='rock')return this.makeRockGeometry(lod!=='high');
    if(lod==='low')return this.makeBillboardGeometry();
    return null;
  }
  foliageMaterials(type) {
    let materials=this.foliageMaterialCache.get(type);
    if(materials)return materials;
    if(type==='grass')materials=[this.createMaterial('#58763a')];
    else if(type==='rock')materials=[this.createMaterial('#6e7168')];
    else materials=[this.createMaterial('#65472c'),this.createMaterial('#34552d'),this.createMaterial('#456b36')];
    this.foliageMaterialCache.set(type,materials);return materials;
  }
  getFoliageGeometry(type,lod) {
    const key=type+':'+lod;
    if(this.foliageGeometryCache.has(key))return this.foliageGeometryCache.get(key);
    const geometry=type==='tree'&&lod!=='low'?this.makeTreeGeometry(lod):this.foliageGeometry(type,lod);
    this.foliageGeometryCache.set(key,geometry);return geometry;
  }
  makeTreeGeometry(lod) {
    const seg=lod==='high'?10:lod==='medium'?6:4;
    return {trunk:this.makeCylinderGeometry(.13,.2,2.8,seg),canopy:this.makeConeGeometry(seg,2.15,1.8)};
  }
  makeMatrices(points,origin,type,lod,cameraLocal=null) {
    const data=new Float32Array(points.length*16),up=new pc.Vec3(0,1,0),mat=new pc.Mat4(),pos=new pc.Vec3(),scale=new pc.Vec3(),q=new pc.Quat();
    points.forEach((p,i)=>{
      const [x,y,z]=p.position;pos.set(x-origin[0],y-origin[1],z-origin[2]);
      const yaw=type==='tree'&&lod==='low'&&cameraLocal?Math.atan2(cameraLocal.x-x,cameraLocal.z-z)*180/Math.PI:p.rotation||0;
      if(type==='rock'){
        const n=new pc.Vec3(...(p.normal||[0,1,0])).normalize();
        q.setFromDirections(up,n).mul(new pc.Quat().setFromEulerAngles(0,yaw,0));
      }else q.setFromEulerAngles(0,yaw,0);
      const size=p.scale*(type==='tree'?(lod==='low'?12:3):type==='grass'?.9:.8);scale.set(size,size,size);mat.setTRS(pos,q,scale);
      data.set(mat.data,i*16);
    });
    return data;
  }
  makeInstancedSet(node,points,origin,type,lod,cameraLocal=null) {
    const device=this.app.graphicsDevice,format=pc.VertexFormat.getDefaultInstancingFormat(device);
    const matrices=this.makeMatrices(points,origin,type,lod,cameraLocal);
    const vb=new pc.VertexBuffer(device,format,points.length,{data:matrices,usage:pc.BUFFER_DYNAMIC});
    const materials=this.foliageMaterials(type),meshes=[];
    if(type==='tree'&&lod!=='low'){
      const geo=this.getFoliageGeometry(type,lod);
      const trunk=new pc.MeshInstance(geo.trunk,materials[0],node),canopy=new pc.MeshInstance(geo.canopy,materials[1],node);
      for(const mi of [trunk,canopy]){mi.setInstancing(vb,true);mi.castShadows=lod==='high';mi.receiveShadows=true;}
      meshes.push(trunk,canopy);
    }else{
      const geometry=this.getFoliageGeometry(type,lod),material=type==='tree'?materials[2]:materials[0],mi=new pc.MeshInstance(geometry,material,node);
      mi.setInstancing(vb,true);mi.castShadows=type==='rock';mi.receiveShadows=true;meshes.push(mi);
    }
    const xs=points.map(p=>p.position[0]-origin[0]),ys=points.map(p=>p.position[1]-origin[1]),zs=points.map(p=>p.position[2]-origin[2]);
    const min=new pc.Vec3(Math.min(...xs)-2,Math.min(...ys)-1,Math.min(...zs)-2),max=new pc.Vec3(Math.max(...xs)+2,Math.max(...ys)+14,Math.max(...zs)+2);
    const center=min.clone().add(max).mulScalar(.5),half=max.clone().sub(min).mulScalar(.5),bounds=new pc.BoundingBox(center,half);
    const worldTransform=node.getWorldTransform(),worldCenter=worldTransform.transformPoint(center.clone()),worldScale=new pc.Vec3(worldTransform.transformVector(new pc.Vec3(1,0,0)).length(),worldTransform.transformVector(new pc.Vec3(0,1,0)).length(),worldTransform.transformVector(new pc.Vec3(0,0,1)).length());
    const worldHalf=new pc.Vec3(half.x*worldScale.x,half.y*worldScale.y,half.z*worldScale.z);
    const worldBounds=new pc.BoundingBox(worldCenter,worldHalf);
    for(const mi of meshes){mi.aabb=worldBounds;mi.visible=lod==='high';}
    return {meshes,vb,geometry:meshes.map(m=>m.mesh),lod};
  }
  foliageChunkSignature(points) {
    return points.map(point=>[...point.position,point.rotation||0,point.scale||1,...(point.normal||[])].join(',')).join(';');
  }
  buildFoliageChunk(record,key,points) {
    const [cx,cz]=key.split(',').map(Number),size=32,origin=[cx*size,0,cz*size],node=new pc.Entity('Foliage Chunk '+key);
    node.setLocalPosition(origin[0],0,origin[2]);record.root.addChild(node);node._worldChunk={kind:'foliage',key};
    const sets={high:this.makeInstancedSet(node,points,origin,record.data.type,'high'),medium:this.makeInstancedSet(node,points,origin,record.data.type,'medium'),low:this.makeInstancedSet(node,points,origin,record.data.type,'low')};
    const all=[...sets.high.meshes,...sets.medium.meshes,...sets.low.meshes];node.addComponent('render',{meshInstances:all});
    record.chunks.set(key,{key,node,origin,points,sets,signature:this.foliageChunkSignature(points),center:new pc.Vec3(origin[0]+size/2,0,origin[2]+size/2)});
  }
  destroyFoliageChunk(chunk) {
    chunk.node.destroy();
    for(const set of Object.values(chunk.sets))set.vb.destroy();
  }
  rebuildFoliage(record) {
    for(const chunk of record.chunks.values())this.destroyFoliageChunk(chunk);
    record.chunks.clear();
    const groups=new Map(),size=32;
    for(const point of record.data.instances||[]){const key=Math.floor(point.position[0]/size)+','+Math.floor(point.position[2]/size);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(point);}
    for(const [key,points] of groups)this.buildFoliageChunk(record,key,points);
    record.revision=record.data.revision||0;
  }
  syncFoliage(data) {
    const record=this.foliageRecords.get(data.id);if(!record)return;
    const fd=data.foliageData;if((fd.revision||0)===record.revision)return;
    const previousType=record.data.type;record.data=fd;
    const grouped=new Map(),size=32;
    for(const point of fd.instances||[]){const key=Math.floor(point.position[0]/size)+','+Math.floor(point.position[2]/size);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(point);}
    if(fd.type!==previousType){this.rebuildFoliage(record);return;}
    for(const [key,chunk] of record.chunks){
      if(!grouped.has(key)){this.destroyFoliageChunk(chunk);record.chunks.delete(key);}
    }
    for(const [key,points] of grouped){
      let chunk=record.chunks.get(key);
      if(!chunk||chunk.points.length!==points.length){
        if(chunk){this.destroyFoliageChunk(chunk);record.chunks.delete(key);}
        this.buildFoliageChunk(record,key,points);
        continue;
      }
      const signature=this.foliageChunkSignature(points);
      if(chunk.signature===signature)continue;
      chunk.points=points;chunk.signature=signature;
      for(const lod of ['high','medium','low']){
        const set=chunk.sets[lod],matrices=this.makeMatrices(points,chunk.origin,fd.type,lod);
        set.vb.setData(matrices);
        const xs=points.map(p=>p.position[0]-chunk.origin[0]),ys=points.map(p=>p.position[1]),zs=points.map(p=>p.position[2]-chunk.origin[2]);
        const min=new pc.Vec3(Math.min(...xs)-2,Math.min(...ys)-1,Math.min(...zs)-2),max=new pc.Vec3(Math.max(...xs)+2,Math.max(...ys)+14,Math.max(...zs)+2),bounds=new pc.BoundingBox(min.clone().add(max).mulScalar(.5),max.clone().sub(min).mulScalar(.5));
        const worldTransform=chunk.node.getWorldTransform(),worldCenter=worldTransform.transformPoint(bounds.center.clone()),worldScale=new pc.Vec3(worldTransform.transformVector(new pc.Vec3(1,0,0)).length(),worldTransform.transformVector(new pc.Vec3(0,1,0)).length(),worldTransform.transformVector(new pc.Vec3(0,0,1)).length()),worldHalf=new pc.Vec3(bounds.halfExtents.x*worldScale.x,bounds.halfExtents.y*worldScale.y,bounds.halfExtents.z*worldScale.z),worldBounds=new pc.BoundingBox(worldCenter,worldHalf);
        for(const mi of set.meshes)mi.aabb=worldBounds;
      }
    }
    record.revision=fd.revision||0;
  }
  refreshFoliageBounds(record) {
    for(const chunk of record.chunks.values()) {
      const xs=chunk.points.map(p=>p.position[0]-chunk.origin[0]),ys=chunk.points.map(p=>p.position[1]),zs=chunk.points.map(p=>p.position[2]-chunk.origin[2]);
      if(!xs.length)continue;
      const min=new pc.Vec3(Math.min(...xs)-2,Math.min(...ys)-1,Math.min(...zs)-2),max=new pc.Vec3(Math.max(...xs)+2,Math.max(...ys)+14,Math.max(...zs)+2);
      const center=min.clone().add(max).mulScalar(.5),half=max.clone().sub(min).mulScalar(.5),transform=chunk.node.getWorldTransform();
      const worldCenter=transform.transformPoint(center),worldScale=new pc.Vec3(transform.transformVector(new pc.Vec3(1,0,0)).length(),transform.transformVector(new pc.Vec3(0,1,0)).length(),transform.transformVector(new pc.Vec3(0,0,1)).length());
      const bounds=new pc.BoundingBox(worldCenter,new pc.Vec3(half.x*worldScale.x,half.y*worldScale.y,half.z*worldScale.z));
      for(const set of Object.values(chunk.sets))for(const mi of set.meshes)mi.aabb=bounds;
    }
  }
  syncEntity(data,node) {
    if(data.kind==='terrain')this.syncTerrain(data);
    else if(data.kind==='foliage'){this.syncFoliage(data);const record=this.foliageRecords.get(data.id);if(record)this.refreshFoliageBounds(record);}
  }
  getTerrainEntity() {return this.model.entities.find(e=>e.kind==='terrain')||null;}
  getTerrainRecord() {const data=this.getTerrainEntity();return data?this.terrainRecords.get(data.id):null;}
  updateBillboards(cameraWorld) {
    const cameraLocal = new pc.Vec3();
    for (const record of this.foliageRecords.values()) {
      if (record.data.type !== 'tree') continue;
      const inverse = record.root.getWorldTransform().clone().invert();
      inverse.transformPoint(cameraWorld, cameraLocal);
      for (const chunk of record.chunks.values()) {
        if (!chunk.node.enabled || !chunk.sets.low.meshes.some(mesh => mesh.visible)) continue;
        const set = chunk.sets.low;
        set.vb.setData(this.makeMatrices(chunk.points, chunk.origin, 'tree', 'low', cameraLocal));
      }
    }
  }
  getChunkNodes() {
    const nodes=[];for(const r of this.terrainRecords.values())for(const c of r.chunks.values())nodes.push(c.node);
    for(const r of this.foliageRecords.values())for(const c of r.chunks.values())nodes.push(c.node);
    return nodes;
  }

  sampleHeight(td,x,z) {
    const gx=Math.max(0,Math.min(td.segments,(x+td.width/2)/td.width*td.segments)),gz=Math.max(0,Math.min(td.segments,(z+td.depth/2)/td.depth*td.segments));
    const x0=Math.floor(gx),z0=Math.floor(gz),x1=Math.min(td.segments,x0+1),z1=Math.min(td.segments,z0+1),tx=gx-x0,tz=gz-z0,s=td.segments;
    const h=(ix,iz)=>td.heights[iz*(s+1)+ix]||0;
    return (h(x0,z0)*(1-tx)+h(x1,z0)*tx)*(1-tz)+(h(x0,z1)*(1-tx)+h(x1,z1)*tx)*tz;
  }
  sampleNormal(td,x,z) {
    const dx=td.width/td.segments,dz=td.depth/td.segments;
    const nx=-(this.sampleHeight(td,x+dx,z)-this.sampleHeight(td,x-dx,z))/(2*dx);
    const nz=-(this.sampleHeight(td,x,z+dz)-this.sampleHeight(td,x,z-dz))/(2*dz);
    return new pc.Vec3(nx,1,nz).normalize();
  }
  raycastTerrain(event) {
    const terrain=this.getTerrainEntity(),record=terrain?this.terrainRecords.get(terrain.id):null;if(!record)return null;
    const rect=this.viewport.canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
    const far=this.camera.camera.screenToWorld(x,y,this.camera.camera.farClip),origin=this.camera.getPosition().clone(),direction=far.sub(origin).normalize();
    const inverse=record.root.getWorldTransform().clone().invert(),localOrigin=inverse.transformPoint(origin),localDirection=inverse.transformVector(direction).normalize();
    const td=record.data,s=td.segments,cellX=td.width/s,cellZ=td.depth/s;let nearest=Infinity,hit=null;
    const vertex=(ix,iz)=>this.terrainVertex(td,ix,iz);
    for(const chunk of record.chunks.values()){
      const x0=chunk.cx*(td.chunkCells||16),z0=chunk.cz*(td.chunkCells||16),x1=Math.min(s,x0+(td.chunkCells||16)),z1=Math.min(s,z0+(td.chunkCells||16));
      const min={x:-td.width/2+x0*cellX,y:chunk.minY-.01,z:-td.depth/2+z0*cellZ},max={x:-td.width/2+x1*cellX,y:chunk.maxY+.01,z:-td.depth/2+z1*cellZ};
      if(!rayAabb(localOrigin,localDirection,min,max))continue;
      for(let gz=z0;gz<z1;gz++)for(let gx=x0;gx<x1;gx++){
        const a=vertex(gx,gz),b=vertex(gx+1,gz),cc=vertex(gx,gz+1),d=vertex(gx+1,gz+1);
        const t1=rayTriangle(localOrigin,localDirection,a,cc,b),t2=rayTriangle(localOrigin,localDirection,b,cc,d),t=Math.min(t1,t2);
        if(t<nearest){nearest=t;hit={local:new pc.Vec3(localOrigin.x+localDirection.x*t,localOrigin.y+localDirection.y*t,localOrigin.z+localDirection.z*t),terrainId:terrain.id};}
      }
    }
    if(!hit)return null;
    hit.world=record.root.getWorldTransform().transformPoint(hit.local.clone());
    hit.normal=this.sampleNormal(td,hit.local.x,hit.local.z);
    return hit;
  }

  pointerDown(event) {
    if(this.tool==='select')return false;
    event.preventDefault();event.stopPropagation();
    const hit=this.raycastTerrain(event);if(!hit){this.status('ADD OR SELECT SCULPTABLE TERRAIN FIRST');return true;}
    this.strokeActive=true;this.strokeChanged=false;this.lastPaintPoint=null;this.paintBuffer=[];
    if(this.tool==='sculpt'&&this.brush.mode==='flatten')this.flattenHeight=hit.local.y;
    if(this.tool==='sculpt')this.sculptAt(hit);
    else if(this.tool==='paint'){this.paintTerrainId=hit.terrainId;this.paintAt(hit);}
    return true;
  }
  pointerMove(event) {
    if(!this.strokeActive)return false;
    const hit=this.raycastTerrain(event);if(!hit)return true;
    if(this.tool==='sculpt')this.sculptAt(hit);
    else if(this.tool==='paint')this.paintAt(hit);
    return true;
  }
  pointerUp() {
    if(!this.strokeActive)return false;
    this.strokeActive=false;
    if(this.tool==='paint'&&this.paintBuffer.length){
      const previous=this.model.selectedId,terrain=this.model.entities.find(e=>e.id===this.paintTerrainId);
      this.model.add({name:this.scatter.type[0].toUpperCase()+this.scatter.type.slice(1)+' Scatter',kind:'foliage',parentId:terrain?.id||null,position:[0,0,0],color:'#6d8752',foliageData:{type:this.scatter.type,revision:0,instances:this.paintBuffer}});
      if(previous)this.model.select(previous);
      this.paintBuffer=[];
    }else if(this.strokeChanged)this.model.commit();
    return true;
  }

  sculptAt(hit) {
    const terrain=this.model.entities.find(e=>e.id===hit.terrainId),td=terrain?.terrainData;if(!td)return;
    const heights=td.heights.slice(),s=td.segments,stepX=td.width/s,stepZ=td.depth/s,cx=hit.local.x,cz=hit.local.z,r=this.brush.radius,dirty=new Set();
    const minX=Math.max(0,Math.floor((cx-r+td.width/2)/stepX)),maxX=Math.min(s,Math.ceil((cx+r+td.width/2)/stepX));
    const minZ=Math.max(0,Math.floor((cz-r+td.depth/2)/stepZ)),maxZ=Math.min(s,Math.ceil((cz+r+td.depth/2)/stepZ));
    for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
      const wx=-td.width/2+x*stepX,wz=-td.depth/2+z*stepZ,distance=Math.hypot(wx-cx,wz-cz),weight=brushWeight(distance,r,this.brush.falloff);
      if(!weight)continue;
      const index=z*(s+1)+x,old=heights[index],amount=this.brush.strength*.035*weight;let next=old;
      if(this.brush.mode==='raise')next+=amount;
      else if(this.brush.mode==='lower')next-=amount;
      else if(this.brush.mode==='flatten')next+=(this.flattenHeight-old)*Math.min(1,amount);
      else if(this.brush.mode==='smooth'){
        let sum=0,count=0;for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){const nx=x+dx,nz=z+dz;if(nx<0||nx>s||nz<0||nz>s)continue;sum+=td.heights[nz*(s+1)+nx];count++;}
        if(count)next+=(sum/count-old)*Math.min(1,amount);
      }
      if(Math.abs(next-old)>1e-7){heights[index]=next;const cells=td.chunkCells||16,maxChunk=Math.ceil(s/cells)-1,cx=Math.min(maxChunk,Math.floor(x/cells)),cz=Math.min(maxChunk,Math.floor(z/cells));dirty.add(cx+','+cz);if(x>0&&x%cells===0)dirty.add((cx-1)+','+cz);if(z>0&&z%cells===0)dirty.add(cx+','+(cz-1));if(x>0&&x%cells===0&&z>0&&z%cells===0)dirty.add((cx-1)+','+(cz-1));}
    }
    if(!dirty.size)return;
    const nextTerrain={...td,heights,revision:(td.revision||0)+1,dirtyChunks:[...dirty]};
    const patches=[{id:terrain.id,patch:{terrainData:nextTerrain}}];
    for(const foliage of this.model.entities.filter(e=>e.kind==='foliage'&&e.parentId===terrain.id)){
      const instances=foliage.foliageData.instances.map(point=>{
        const dx=point.position[0]-cx,dz=point.position[2]-cz;
        if(Math.hypot(dx,dz)>r+1)return point;
        const p={...point,position:[point.position[0],this.sampleHeight(nextTerrain,point.position[0],point.position[2]),point.position[2]]};
        if(foliage.foliageData.type==='rock')p.normal=this.sampleNormal(nextTerrain,p.position[0],p.position[2]).toArray();
        return p;
      });
      patches.push({id:foliage.id,patch:{foliageData:{...foliage.foliageData,instances,revision:(foliage.foliageData.revision||0)+1}}});
    }
    this.model.updateManyTransient(patches);this.strokeChanged=true;
  }

  paintAt(hit) {
    const terrain=this.model.entities.find(e=>e.id===hit.terrainId),td=terrain?.terrainData;if(!td)return;
    if(this.lastPaintPoint&&Math.hypot(hit.local.x-this.lastPaintPoint.x,hit.local.z-this.lastPaintPoint.z)<this.brush.radius*.4)return;
    this.lastPaintPoint=hit.local.clone();
    const deviceCap=this.viewport.deviceProfile?.maxFoliageInstances||2400;
    const count=Math.min(deviceCap-this.paintBuffer.length,Math.max(1,Math.floor(Math.PI*this.brush.radius*this.brush.radius*this.scatter.density)));
    for(let i=0;i<count;i++){
      const angle=Math.random()*Math.PI*2,distance=Math.sqrt(Math.random())*this.brush.radius,x=hit.local.x+Math.cos(angle)*distance,z=hit.local.z+Math.sin(angle)*distance;
      if(Math.abs(x)>td.width/2||Math.abs(z)>td.depth/2)continue;
      const normal=this.sampleNormal(td,x,z),slope=Math.acos(Math.max(-1,Math.min(1,normal.y)))*180/Math.PI;
      if(slope>this.scatter.slopeLimit)continue;
      const scale=this.scatter.scaleMin+Math.random()*(this.scatter.scaleMax-this.scatter.scaleMin);
      this.paintBuffer.push({position:[x,this.sampleHeight(td,x,z),z],rotation:Math.random()*360,scale,normal:normal.toArray()});
      if(this.paintBuffer.length>=deviceCap)break;
    }
  }

  getNodeBounds(node) {
    const mins=new pc.Vec3(Infinity,Infinity,Infinity),maxs=new pc.Vec3(-Infinity,-Infinity,-Infinity);
    const visit=current=>{if(current.render)for(const mi of current.render.meshInstances){const b=mi.aabb,c=b.center,h=b.halfExtents;mins.x=Math.min(mins.x,c.x-h.x);mins.y=Math.min(mins.y,c.y-h.y);mins.z=Math.min(mins.z,c.z-h.z);maxs.x=Math.max(maxs.x,c.x+h.x);maxs.y=Math.max(maxs.y,c.y+h.y);maxs.z=Math.max(maxs.z,c.z+h.z);}for(const child of current.children)visit(child);};
    visit(node);if(!Number.isFinite(mins.x))return null;
    return {min:mins,max:maxs,center:mins.clone().add(maxs).mulScalar(.5),half: maxs.clone().sub(mins).mulScalar(.5)};
  }
  worldDeltaToParentLocal(node,delta) {
    if(!node.parent||node.parent===this.app.root)return delta.clone();
    return node.parent.getWorldTransform().clone().invert().transformVector(delta.clone());
  }
  snapSelectedToSurface(targetId=null) {
    const id=this.model.selectedId,data=this.model.entities.find(e=>e.id===id),node=this.viewport.nodes.get(id);if(!data||!node)return false;
    const bounds=this.getNodeBounds(node);if(!bounds)return false;
    let surfaceY=null;
    if(targetId){const target=this.viewport.nodes.get(targetId),b=target&&this.getNodeBounds(target);if(b)surfaceY=b.max.y;}
    if(surfaceY===null){
      const terrain=this.getTerrainEntity();if(!terrain)return false;
      const record=this.terrainRecords.get(terrain.id),inverse=record.root.getWorldTransform().clone().invert();
      const local=inverse.transformPoint(new pc.Vec3(bounds.center.x,0,bounds.center.z));
      const localSurface=new pc.Vec3(local.x,this.sampleHeight(record.data,local.x,local.z),local.z);
      surfaceY=record.root.getWorldTransform().transformPoint(localSurface).y;
    }
    const localDelta=this.worldDeltaToParentLocal(node,new pc.Vec3(0,surfaceY-bounds.min.y,0));
    const position=[data.position[0]+localDelta.x,data.position[1]+localDelta.y,data.position[2]+localDelta.z];
    this.model.update(id,{position:this.gridSnap?this.snapPosition(position):position});return true;
  }
  alignSelected(targetId,axis='y') {
    const sourceId=this.model.selectedId,source=this.viewport.nodes.get(sourceId),target=this.viewport.nodes.get(targetId),data=this.model.entities.find(e=>e.id===sourceId);
    if(!source||!target||!data||!['x','y','z'].includes(axis))return false;
    const a=this.getNodeBounds(source),b=this.getNodeBounds(target);if(!a||!b)return false;
    const delta=new pc.Vec3();delta[axis]=b.center[axis]-a.center[axis];
    const localDelta=this.worldDeltaToParentLocal(source,delta),position=data.position.map((value,index)=>value+localDelta[['x','y','z'][index]]);
    this.model.update(sourceId,{position:this.gridSnap?this.snapPosition(position):position});return true;
  }
  destroyNode(id,{releaseGpuResources=true}={}) {
    const terrain=this.terrainRecords.get(id);
    if(terrain){
      if(releaseGpuResources)for(const chunk of terrain.chunks.values()){
        const materials=new Set(chunk.meshInstances.map(mi=>mi.material).filter(Boolean));
        chunk.node.destroy();
        chunk.mesh.destroy();
        for(const material of materials)material.destroy?.();
      }
      this.terrainRecords.delete(id);
    }
    const foliage=this.foliageRecords.get(id);
    if(foliage){
      if(releaseGpuResources)for(const chunk of foliage.chunks.values()){
        const buffers=new Set();
        for(const set of Object.values(chunk.sets))if(set.vb)buffers.add(set.vb);
        chunk.node.destroy();
        for(const buffer of buffers)buffer.destroy?.();
      }
      this.foliageRecords.delete(id);
    }
  }
  dispose({releaseGpuResources=true}={}) {
    if(!releaseGpuResources){this.terrainRecords?.clear();this.foliageRecords?.clear();this.foliageMaterialCache?.clear();this.foliageGeometryCache?.clear();return;}
    for(const id of [...(this.terrainRecords?.keys?.()||[]),...(this.foliageRecords?.keys?.()||[])])this.destroyNode(id,{releaseGpuResources:true});
    for(const materials of this.foliageMaterialCache?.values?.()||[])for(const material of materials)material.destroy?.();
    for(const geometry of this.foliageGeometryCache?.values?.()||[]){
      if(Array.isArray(geometry)){for(const mesh of geometry)mesh?.destroy?.();}
      else if(geometry&&typeof geometry==='object'&&geometry.trunk){geometry.trunk.destroy?.();geometry.canopy.destroy?.();}
      else geometry?.destroy?.();
    }
    this.foliageMaterialCache.clear();this.foliageGeometryCache.clear();
  }
}
