import * as pc from 'playcanvas';
import { WorldBuilderTools } from './world-builder-tools.js';
import { PerformanceOptimizer } from './performance-optimizer.js';
import { getDeviceProfile } from './device-profile.js';
import { getTextureTargetSize } from './texture-budget.js';
export class EngineViewport {
 constructor(canvas,model,assetStore=null){this.canvas=canvas;this.model=model;this.assetStore=assetStore;this.assetUrls=new Map();this.nodes=new Map();this.yaw=35;this.pitch=-28;this.distance=17;this.target=new pc.Vec3(0,0,0);this.mode='translate';this.originalParent=canvas.parentElement;this.gizmo=canvas.parentElement.querySelector('#transformGizmo');this.firstPerson=false;this.fpPosition=new pc.Vec3(0,1.7,8);this.moveInputs=new Set();this.moveFrame=0;this.modelLoads=new Set();this.loadedModelBytes=0;this.modelAssetBytes=new Map();this.modelAssets=new Map();this.modelLoadTokens=new Map();this.modelSources=new Map();this.materialCache=new Map();this.primitiveMeshCache=new Map();this.entitySignatures=new Map();this.syncRevision=0;this.syncedRevision=0;this.syncPromise=null;this._graphicsReleaseInProgress=false;this._graphicsReleased=false;this.gizmo?.addEventListener('pointerdown',e=>this.beginGizmoDrag(e));this.model.subscribe(()=>this.drawGizmo());}
 async start(){
  const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<768;
  const profile=getDeviceProfile({coarsePointer:mobile,mobile});
  this.deviceProfile=profile;
  let device;
  // Use WebGL2 consistently across mobile and desktop. WebGPU adapter discovery can
  // stall headless/low-end browsers before Creator boot completes, leaving the studio blank.
  const deviceTypes=[pc.DEVICETYPE_WEBGL2];
  try{device=await pc.createGraphicsDevice(this.canvas,{deviceTypes,antialias:profile.antialias,alpha:false});}
  catch{device=await pc.createGraphicsDevice(this.canvas,{deviceTypes:[pc.DEVICETYPE_WEBGL2],antialias:false,alpha:false});}
  device.maxPixelRatio=Math.min(globalThis.devicePixelRatio||1,profile.maxPixelRatio);
  const options=new pc.AppOptions();options.graphicsDevice=device;options.batchManager=pc.BatchManager;
  options.componentSystems=[pc.RenderComponentSystem,pc.CameraComponentSystem,pc.LightComponentSystem];
  this.app=new pc.AppBase(this.canvas);this.app.init(options);this._graphicsReleaseInProgress=false;this._graphicsReleased=false;
  this.app.loader.addHandler('container',new pc.ContainerHandler(this.app));
  this.app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);this.app.setCanvasResolution(pc.RESOLUTION_AUTO);
  this.app.scene.ambientLight=new pc.Color(.42,.48,.43);
  const camera=new pc.Entity('Editor Camera');
  camera.addComponent('camera',{clearColor:new pc.Color(.055,.105,.08),fov:52,nearClip:.1,farClip:1200});
  this.app.root.addChild(camera);this.camera=camera;const mapCamera=new pc.Entity('Live Map Orthographic Camera');mapCamera.addComponent('camera',{projection:pc.PROJECTION_ORTHOGRAPHIC,orthoHeight:80,nearClip:.1,farClip:2000,clearColor:new pc.Color(.55,.62,.53)});mapCamera.camera.enabled=false;mapCamera.setPosition(0,1000,0);mapCamera.setEulerAngles(-90,0,0);this.app.root.addChild(mapCamera);this.mapCamera=mapCamera;
  const sun=new pc.Entity('Studio Light');sun.addComponent('light',{type:'directional',color:new pc.Color(1,.94,.82),intensity:1.8});sun.setEulerAngles(48,28,0);this.app.root.addChild(sun);
  this.app.start();this.active=true;this.updateCamera();
  this.worldBuilderTools=new WorldBuilderTools(this);
  this.performanceOptimizer=new PerformanceOptimizer(this,{maxPixelRatio:profile.maxPixelRatio,chunkSize:profile.chunkSize,lodDistances:[70,180],stats:true});
  this.app.on('update',()=>{if(this.active)this.performanceOptimizer?.update();});
  if(!this.modelSyncBound){this.model.subscribe(()=>this.sync());this.modelSyncBound=true;}
  if(!this.cameraBound){this.bindCamera();this.cameraBound=true;}
  if(!this.lifecycleBound){addEventListener('resize',()=>this.resize());addEventListener('pagehide',()=>this.destroy(),{once:true});this.lifecycleBound=true;}
  if(!this.contextRecoveryBound){this.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.contextLost=true;this.setActive(false);console.warn('[Creator] WebGL context lost; waiting for browser restoration.');});this.canvas.addEventListener('webglcontextrestored',()=>{if(!this.contextLost)return;this.releaseGraphicsContext();this.contextLost=false;this.start().catch(error=>{console.error('[Creator] WebGL recovery failed',error);const label=document.querySelector('#engineStatus');if(label)label.textContent='GRAPHICS RECOVERY FAILED';});});this.contextRecoveryBound=true;}
  await this.sync();return device.type;
}
 getSharedMaterial(data){
  const surface=data.materialData||{},color=data.color||'#91ad82';
  const key=[color,surface.roughness??.72,surface.metallic??0,surface.emission??0,surface.surfaceType||'stone'].join('|');
  let material=this.materialCache.get(key);
  if(material)return material;
  material=new pc.StandardMaterial();material.diffuse.fromString(color);material.diffuseTint=true;
  material.glossiness=1-(surface.roughness??.72);material.metalness=surface.metallic??0;
  material.emissive=new pc.Color().fromString(color).mulScalar(surface.emission??0);
  if(surface.surfaceType==='masonry'){material.diffuseMap=this.createMasonryTexture();material.diffuseMapTiling=new pc.Vec2(1.8,1.8);material.normalMap=this.createMasonryNormalTexture();material.normalMapTiling=new pc.Vec2(1.8,1.8);material.bumpiness=.38;}
  material.update();this.materialCache.set(key,material);return material;
 }
 createMasonryTexture(){
  if(this.masonryTexture)return this.masonryTexture;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#4d4b43';ctx.fillRect(0,0,512,512);
  let seed=9137;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const rows=10,cols=6,cellH=512/rows,cellW=512/cols;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const ox=x*cellW+(y%2? -cellW*.5:0),oy=y*cellH;
   const inset=3+rand()*4,shade=55+Math.floor(rand()*40);
   ctx.fillStyle='rgb('+shade+','+(shade+2)+','+(shade+5)+')';
   ctx.beginPath();ctx.roundRect(ox+inset,oy+inset,cellW-inset*2,cellH-inset*2,5+rand()*5);ctx.fill();
   ctx.strokeStyle='rgba(12,13,12,.5)';ctx.lineWidth=3;ctx.stroke();
   for(let n=0;n<70;n++){const px=ox+inset+rand()*(cellW-inset*2),py=oy+inset+rand()*(cellH-inset*2);ctx.fillStyle=rand()>.5?'rgba(220,211,190,.10)':'rgba(0,0,0,.13)';ctx.fillRect(px,py,1+rand()*4,1+rand()*3);}
  }
  const texture=new pc.Texture(this.app.graphicsDevice,{width:512,height:512,format:pc.PIXELFORMAT_R8_G8_B8_A8,mipmaps:true});
  texture.setSource(canvas);texture.addressU=pc.ADDRESS_REPEAT;texture.addressV=pc.ADDRESS_REPEAT;
  texture.minFilter=pc.FILTER_LINEAR_MIPMAP_LINEAR;texture.magFilter=pc.FILTER_LINEAR;
  texture.anisotropy=Math.min(8,this.app.graphicsDevice.maxAnisotropy||1);
  this.masonryCanvas=canvas;this.masonryTexture=texture;return texture;
 }
 createMasonryNormalTexture(){
  if(this.masonryNormalTexture)return this.masonryNormalTexture;
  this.createMasonryTexture();
  const canvas=this.masonryCanvas;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  const input=context.getImageData(0,0,canvas.width,canvas.height).data;
  const output=document.createElement('canvas');output.width=canvas.width;output.height=canvas.height;
  const outContext=output.getContext('2d');
  const image=outContext.createImageData(output.width,output.height);
  const heightAt=(x,y)=>{const index=(Math.max(0,Math.min(canvas.height-1,y))*canvas.width+Math.max(0,Math.min(canvas.width-1,x)))*4;return(input[index]*.2126+input[index+1]*.7152+input[index+2]*.0722)/255;};
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
   const dx=(heightAt(x+1,y)-heightAt(x-1,y))*2.4,dy=(heightAt(x,y+1)-heightAt(x,y-1))*2.4;
   let nx=-dx,ny=-dy,nz=1,length=Math.hypot(nx,ny,nz)||1;nx/=length;ny/=length;nz/=length;
   const index=(y*canvas.width+x)*4;
   image.data[index]=Math.round((nx*.5+.5)*255);image.data[index+1]=Math.round((ny*.5+.5)*255);image.data[index+2]=Math.round((nz*.5+.5)*255);image.data[index+3]=255;
  }
  outContext.putImageData(image,0,0);
  const texture=new pc.Texture(this.app.graphicsDevice,{width:output.width,height:output.height,format:pc.PIXELFORMAT_R8_G8_B8_A8,mipmaps:true});
  texture.setSource(output);texture.addressU=pc.ADDRESS_REPEAT;texture.addressV=pc.ADDRESS_REPEAT;
  texture.minFilter=pc.FILTER_LINEAR_MIPMAP_LINEAR;texture.magFilter=pc.FILTER_LINEAR;
  texture.anisotropy=Math.min(8,this.app.graphicsDevice.maxAnisotropy||1);
  this.masonryNormalTexture=texture;return texture;
 }
 createPrimitiveMesh(kind,data={}){
  if(!['sphere','cylinder','arch','floorTiles','floorInlays','flame'].includes(kind))return null;
  const variant=kind==='floorTiles'?String(data.color||'#77716a').toLowerCase():'';
  const key=kind==='sphere'?'sphere:16x12':kind==='cylinder'?'cylinder:16':kind==='arch'?'arch:48x2':kind==='floorTiles'?'floorTiles:'+variant:kind==='flame'?'flame:16x3':'floorInlays:198';
  let mesh=this.primitiveMeshCache.get(key);
  if(mesh)return mesh;
  const positions=[],normals=[],indices=[],uvs=[];
  const quad=(a,b,c,d,n)=>{
   const base=positions.length/3;
   for(const [p,uv] of [[a,[0,0]],[b,[0,1]],[c,[1,0]],[d,[1,1]]]){
    positions.push(p[0],p[1],p[2]);normals.push(n[0],n[1],n[2]);uvs.push(uv[0],uv[1]);
   }
   indices.push(base,base+1,base+2,base+2,base+1,base+3);
  };
  if(kind==='floorTiles'){
   const lightVariant=variant==='#77716a';
   for(let x=-19;x<=19;x+=4)for(let z=-24;z<=44;z+=4){
    const isLight=(Math.round((x+19)/4)+Math.round((z+24)/4))%2===0;
    if(isLight!==lightVariant)continue;
    const x0=x-1.96,x1=x+1.96,z0=z-1.96,z1=z+1.96,top=-.01,bottom=-.2;
    // Top and four shallow sides; the foundation below replaces every hidden bottom face.
    quad([x0,top,z0],[x0,top,z1],[x1,top,z0],[x1,top,z1],[0,1,0]);
    quad([x0,bottom,z0],[x0,top,z0],[x1,bottom,z0],[x1,top,z0],[0,0,-1]);
    quad([x0,bottom,z1],[x1,bottom,z1],[x0,top,z1],[x1,top,z1],[0,0,1]);
    quad([x0,bottom,z0],[x0,bottom,z1],[x0,top,z0],[x0,top,z1],[-1,0,0]);
    quad([x1,bottom,z0],[x1,top,z0],[x1,bottom,z1],[x1,top,z1],[1,0,0]);
   }
  }else if(kind==='floorInlays'){
   // Thin gold strips become top-facing quads instead of 198 pairs of closed boxes.
   for(let x=-19;x<=19;x+=4)for(let z=-24;z<=44;z+=4){
    if(!(Math.abs(x)<18&&Math.abs(z)<23))continue;
    const y=.0075;
    quad([x-1.89,y,z-.0175],[x-1.89,y,z+.0175],[x+1.89,y,z-.0175],[x+1.89,y,z+.0175],[0,1,0]);
    quad([x-.0175,y,z-1.89],[x-.0175,y,z+1.89],[x+.0175,y,z-1.89],[x+.0175,y,z+1.89],[0,1,0]);
   }
  }else if(kind==='arch'){
   // Solid half-oval infill: flat spring line sits on the header; the curved crown
   // rises to the ceiling. Its depth matches the surrounding wall thickness.
   const segments=48,tri=(a,b,c,n)=>{const base=positions.length/3;for(const p of [a,b,c]){positions.push(p[0],p[1],p[2]);normals.push(n[0],n[1],n[2]);}indices.push(base,base+1,base+2);};
   for(let i=0;i<segments;i++){
    const x0=-.5+i/segments,x1=-.5+(i+1)/segments;
    const y0=-.5+Math.sqrt(Math.max(0,1-Math.pow(x0*2,2)));
    const y1=-.5+Math.sqrt(Math.max(0,1-Math.pow(x1*2,2)));
    const a=[x0,-.5,.5],b=[x1,-.5,.5],c=[x0,y0,.5],d=[x1,y1,.5];
    tri(a,b,c,[0,0,1]);tri(b,d,c,[0,0,1]);
    const ab=[x0,-.5,-.5],bb=[x1,-.5,-.5],cb=[x0,y0,-.5],db=[x1,y1,-.5];
    tri(ab,cb,bb,[0,0,-1]);tri(bb,cb,db,[0,0,-1]);
    const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy),capNormal=[-dy/len,dx/len,0];
    tri(c,d,cb,capNormal);tri(d,db,cb,capNormal);
    tri(a,ab,b,[0,-1,0]);tri(b,ab,bb,[0,-1,0]);
   }
  }else if(kind==='flame'){
   // Shared tapered teardrop flame: 16 radial segments, three rings and a pointed crown.
   const segments=16;
   const ring=(i,y,r,cx=0,cz=0)=>{const a=i/segments*Math.PI*2;return [cx+Math.cos(a)*r,y,cz+Math.sin(a)*r];};
   const tri=(a,b,c)=>{
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const length=Math.hypot(nx,ny,nz)||1;
    const base=positions.length/3;for(const p of [a,b,c]){positions.push(p[0],p[1],p[2]);normals.push(nx/length,ny/length,nz/length);}indices.push(base,base+1,base+2);
   };
   const tip=[.2,.5,.04],baseCenter=[0,-.5,0];
   for(let i=0;i<segments;i++){
    const b0=ring(i,-.5,.28),b1=ring(i+1,-.5,.28);
    const m0=ring(i,-.05,.48),m1=ring(i+1,-.05,.48);
    const t0=ring(i,.32,.22,.1,.02),t1=ring(i+1,.32,.22,.1,.02);
    tri(baseCenter,b0,b1);
    tri(b0,m0,b1);tri(b1,m0,m1);
    tri(m0,t0,m1);tri(m1,t0,t1);
    tri(t0,tip,t1);
   }
  }else if(kind==='flame'){
   // Shared tapered teardrop flame: 16 radial segments, three rings and a pointed crown.
   const segments=16;
   const ring=(i,y,r,cx=0,cz=0)=>{const a=i/segments*Math.PI*2;return [cx+Math.cos(a)*r,y,cz+Math.sin(a)*r];};
   const tri=(a,b,c)=>{
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const length=Math.hypot(nx,ny,nz)||1;
    const base=positions.length/3;for(const p of [a,b,c]){positions.push(p[0],p[1],p[2]);normals.push(nx/length,ny/length,nz/length);}indices.push(base,base+1,base+2);
   };
   const tip=[.2,.5,.04],baseCenter=[0,-.5,0];
   for(let i=0;i<segments;i++){
    const b0=ring(i,-.5,.28),b1=ring(i+1,-.5,.28);
    const m0=ring(i,-.05,.48),m1=ring(i+1,-.05,.48);
    const t0=ring(i,.32,.22,.1,.02),t1=ring(i+1,.32,.22,.1,.02);
    tri(baseCenter,b0,b1);
    tri(b0,m0,b1);tri(b1,m0,m1);
    tri(m0,t0,m1);tri(m1,t0,t1);
    tri(t0,tip,t1);
   }
  }else if(kind==='sphere'){
   // Smooth 16-by-12 sphere: rounded silhouettes with far fewer redundant facets.
   const longitude=16,latitude=12;
   for(let y=0;y<=latitude;y++){
    const phi=y/latitude*Math.PI,sinPhi=Math.sin(phi),cosPhi=Math.cos(phi);
    for(let x=0;x<=longitude;x++){
     const theta=x/longitude*Math.PI*2,nx=-sinPhi*Math.cos(theta),ny=cosPhi,nz=sinPhi*Math.sin(theta);
     positions.push(nx*.5,ny*.5,nz*.5);normals.push(nx,ny,nz);
    }
   }
   for(let y=0;y<latitude;y++)for(let x=0;x<longitude;x++){
    const a=y*(longitude+1)+x,b=a+longitude+1;
    indices.push(a,b,a+1,a+1,b,b+1);
   }
  }else{
   // Cylinders retain smooth radial side normals and separate flat cap normals.
   const segments=16;
   for(let i=0;i<=segments;i++){
    const angle=i/segments*Math.PI*2,x=Math.cos(angle)*.5,z=Math.sin(angle)*.5;
    positions.push(x,-.5,z,x,.5,z);normals.push(Math.cos(angle),0,Math.sin(angle),Math.cos(angle),0,Math.sin(angle));
   }
   for(let i=0;i<segments;i++){
    const a=i*2,b=a+2;indices.push(a,a+1,b,a+1,b+1,b);
   }
   const bottomCenter=positions.length/3;
   positions.push(0,-.5,0);normals.push(0,-1,0);
   const bottomRing=positions.length/3;
   for(let i=0;i<segments;i++){const angle=i/segments*Math.PI*2;positions.push(Math.cos(angle)*.5,-.5,Math.sin(angle)*.5);normals.push(0,-1,0);}
   const topCenter=positions.length/3;
   positions.push(0,.5,0);normals.push(0,1,0);
   const topRing=positions.length/3;
   for(let i=0;i<segments;i++){const angle=i/segments*Math.PI*2;positions.push(Math.cos(angle)*.5,.5,Math.sin(angle)*.5);normals.push(0,1,0);}
   for(let i=0;i<segments;i++){
    const next=(i+1)%segments;
    indices.push(bottomCenter,bottomRing+next,bottomRing+i);
    indices.push(topCenter,topRing+i,topRing+next);
   }
  }
  mesh=new pc.Mesh(this.app.graphicsDevice);mesh.setPositions(positions);mesh.setNormals(normals);mesh.setIndices(indices);
  if(uvs.length)mesh.setUvs(0,uvs);
  mesh.update();this.primitiveMeshCache.set(key,mesh);return mesh;
 }
 makeNode(data){
  let node;
  if(data.kind==='terrain')node=this.worldBuilderTools.createTerrainNode(data);
  else if(data.kind==='foliage')node=this.worldBuilderTools.createFoliageNode(data);
  else{
    node=new pc.Entity(data.name);
    if(data.kind==='group'||data.kind==='model'){}
    else if(data.kind==='light')node.addComponent('light',{type:'omni',color:new pc.Color(1,.84,.62),intensity:2,range:12});
    else if(data.kind==='camera'){node.addComponent('camera',{fov:60,nearClip:.1,farClip:1000});node.camera.enabled=false;}
    else{const material=this.getSharedMaterial(data),mesh=this.createPrimitiveMesh(data.kind,data);if(mesh)node.addComponent('render',{meshInstances:[new pc.MeshInstance(mesh,material)]});else node.addComponent('render',{type:data.kind,material});}
  }
  this.app.root.addChild(node);this.nodes.set(data.id,node);
  if(data.kind==='model'&&(data.modelData||data.modelAssetId))this.loadModel(data,node);
  return node;
}
 releaseModelAsset(id,ownerApp=this.app){
  const asset=this.modelAssets.get(id);
  if(!asset)return;
  this.modelAssets.delete(id);
  try{asset.unload?.();}catch(error){console.warn('[Creator] Model asset unload failed.',error);}
  try{ownerApp?.assets?.remove?.(asset);}catch(error){console.warn('[Creator] Model asset registry cleanup failed.',error);}
 }
 releaseModelBudget(id,token=null){if(token&&this.modelLoadTokens.get(id)!==token)return;const bytes=this.modelAssetBytes.get(id)||0;if(bytes){this.loadedModelBytes=Math.max(0,this.loadedModelBytes-bytes);this.modelAssetBytes.delete(id);}}
 entitySignature(data){
  const {modelData,terrainData,foliageData,...compact}=data;
  return JSON.stringify({ ...compact, modelDataBytes:modelData?.length||0,
   terrainRevision:terrainData?.revision??null,foliageRevision:foliageData?.revision??null });
 }
 limitImportedTextures(containerResource){
  const textures=containerResource?.textures;
  if(!Array.isArray(textures)||!textures.length)return 0;
  const maxSize=this.deviceProfile?.textureMaxSize||1024;
  let resized=0;
  for(const texture of textures){
   let source;
   try{source=texture?.getSource?.();}catch{source=null;}
   if(!source)continue;
   const sourceWidth=Number(source.width||source.naturalWidth||0),sourceHeight=Number(source.height||source.naturalHeight||0);
   const target=getTextureTargetSize(sourceWidth,sourceHeight,maxSize);
   if(!target||target.width===sourceWidth&&target.height===sourceHeight)continue;
   const canvas=document.createElement('canvas');canvas.width=target.width;canvas.height=target.height;
   const context=canvas.getContext('2d');
   if(!context)continue;
   try{
    context.drawImage(source,0,0,target.width,target.height);
    texture.setSource(canvas);
    texture.mipmaps=true;
    texture.minFilter=pc.FILTER_LINEAR_MIPMAP_LINEAR;
    texture.magFilter=pc.FILTER_LINEAR;
    texture.anisotropy=Math.min(4,this.app?.graphicsDevice?.maxAnisotropy||1);
    resized++;
   }catch(error){console.warn('[Creator] Imported texture downscale skipped.',error);}
  }
  if(resized)console.info('[Creator] Imported textures capped at '+maxSize+' px · '+resized+' resized.');
  return resized;
 }
 async loadModel(data,node){
  if(this.modelLoads.has(data.id))return;
  const ownerApp=this.app,token=Symbol(data.id);this.modelLoads.add(data.id);this.modelLoadTokens.set(data.id,token);
  this.modelSources.set(data.id,{assetId:data.modelAssetId||null,modelData:data.modelData||null,fileName:data.modelFileName||''});
  let url=null;
  const finish=()=>{if(this.modelLoadTokens.get(data.id)===token){this.modelLoadTokens.delete(data.id);this.modelLoads.delete(data.id);}};
  try{
   let blob=null;
   if(data.modelAssetId){
    const record=await this.assetStore?.getAsset(data.modelAssetId);
    if(!record?.blob)throw new Error('Stored model asset is missing.');
    blob=record.blob;
   }else{
    const encoded=data.modelData?.split(',')[1];
    if(!encoded)throw new Error('Imported GLB data is empty or invalid.');
    const binary=Uint8Array.from(atob(encoded),value=>value.charCodeAt(0));
    blob=new Blob([binary],{type:'model/gltf-binary'});
   }
   const allocatedBytes=blob.size*3;
   if(this.loadedModelBytes+allocatedBytes>this.deviceProfile.assetCacheBytes)throw new Error('Phone memory limit reached while loading this model. Reduce the active scene asset group.');
   this.loadedModelBytes+=allocatedBytes;this.modelAssetBytes.set(data.id,allocatedBytes);
   url=URL.createObjectURL(blob);this.assetUrls.set(data.id,url);
   if(this.app!==ownerApp||this.nodes.get(data.id)!==node||this.modelLoadTokens.get(data.id)!==token){
    URL.revokeObjectURL(url);if(this.assetUrls.get(data.id)===url)this.assetUrls.delete(data.id);this.releaseModelBudget(data.id,token);finish();return;
   }
   ownerApp.assets.loadFromUrl(url,'container',(error,asset)=>{
    if(url){URL.revokeObjectURL(url);if(this.assetUrls.get(data.id)===url)this.assetUrls.delete(data.id);url=null;}
    if(this.modelLoadTokens.get(data.id)!==token){try{asset?.unload?.();ownerApp.assets.remove(asset);}catch(error){console.warn('[Creator] Stale model asset cleanup failed.',error);}return;}
    if(error||!asset?.resource){this.releaseModelBudget(data.id,token);finish();console.error('GLB import failed',error||'Container resource missing');return;}
    this.limitImportedTextures(asset.resource);
    if(this.app!==ownerApp||this.nodes.get(data.id)!==node){
     try{asset.unload?.();ownerApp.assets.remove(asset);}catch(error){console.warn('[Creator] Stale model asset cleanup failed.',error);}
     this.releaseModelBudget(data.id,token);finish();return;
    }
    try{
     const imported=asset.resource.instantiateRenderEntity();imported.name=data.modelFileName||data.name;
     imported._creatorImportedModel=true;node.addChild(imported);node.modelEntity=imported;node.modelAsset=asset;
     this.modelAssets.set(data.id,asset);finish();this.performanceOptimizer?.sync(true);
    }catch(error){
     try{asset.unload?.();ownerApp.assets.remove(asset);}catch{}
     this.releaseModelBudget(data.id,token);finish();console.error('[Creator] Imported model instantiation failed.',error);
    }
   });
  }catch(error){
   if(url){URL.revokeObjectURL(url);if(this.assetUrls.get(data.id)===url)this.assetUrls.delete(data.id);}
   this.releaseModelBudget(data.id,token);finish();console.error('GLB import failed',error);
  }
 }
 sync(){
  if(!this.app)return Promise.resolve();
  this.syncError=null;
  this.syncRevision+=1;
  if(!this.syncPromise){
   this.syncPromise=this.flushSync().catch(error=>{this.syncError=error;this.syncedRevision=this.syncRevision;console.error('[Creator] incremental scene sync failed',error);}).finally(()=>{
    this.syncPromise=null;
    if(this.app&&this.syncedRevision!==this.syncRevision)this.sync();
   });
  }
  return this.syncPromise;
 }
 async flushSync(){
  const yieldFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  while(this.app&&this.syncedRevision!==this.syncRevision){
   const revision=this.syncRevision,entities=this.model.entities.slice(),live=new Set(entities.map(item=>item.id));
   let changed=false;
   for(const[id,node]of this.nodes){
    if(live.has(id))continue;
    this.worldBuilderTools?.destroyNode(id);this.performanceOptimizer?.removeEntity(id);node.destroy();this.releaseModelAsset(id);
    const assetUrl=this.assetUrls.get(id);if(assetUrl){URL.revokeObjectURL(assetUrl);this.assetUrls.delete(id);}
    this.modelLoadTokens.delete(id);this.modelLoads.delete(id);this.releaseModelBudget(id);this.modelSources.delete(id);this.nodes.delete(id);this.entitySignatures.delete(id);changed=true;
   }
   for(let index=0;index<entities.length;index++){
    if(!this.app||revision!==this.syncRevision)break;
    const data=entities[index];
    if(!this.nodes.has(data.id)){this.makeNode(data);changed=true;}
    if(index>0&&index%32===31)await yieldFrame();
   }
   if(!this.app)break;
   if(revision!==this.syncRevision)continue;
   for(let index=0;index<entities.length;index++){
    if(!this.app||revision!==this.syncRevision)break;
    const data=entities[index],node=this.nodes.get(data.id);
    if(!node)continue;
    const signature=this.entitySignature(data);
    const previousSource=this.modelSources.get(data.id);
    const nextSource={assetId:data.modelAssetId||null,modelData:data.modelData||null,fileName:data.modelFileName||''};
    const modelSourceChanged=data.kind==='model'&&previousSource&&(
     previousSource.assetId!==nextSource.assetId||previousSource.modelData!==nextSource.modelData||previousSource.fileName!==nextSource.fileName
    );
    if(modelSourceChanged){
     this.modelLoadTokens.delete(data.id);this.modelLoads.delete(data.id);this.releaseModelBudget(data.id);
     if(node.modelEntity){node.modelEntity.destroy();node.modelEntity=null;}
     this.releaseModelAsset(data.id);this.modelSources.delete(data.id);
     if(data.modelAssetId||data.modelData)this.loadModel(data,node);
    }else if(data.kind==='model'&&!previousSource&&(data.modelAssetId||data.modelData)){
     this.loadModel(data,node);
    }
    if(this.entitySignatures.get(data.id)!==signature){
     const parent=data.parentId?this.nodes.get(data.parentId):null;
     node.name=data.name;node.enabled=data.visible;
     if(node.parent!==(parent||this.app.root))node.reparent(parent||this.app.root);
     node.setLocalPosition(...data.position);node.setLocalEulerAngles(...data.rotation);node.setLocalScale(...data.scale);
     if(node.render?.meshInstances?.length){
      const material=this.getSharedMaterial(data);
      for(const instance of node.render.meshInstances)if(instance.material!==material)instance.material=material;
     }
     this.worldBuilderTools?.syncEntity(data,node);
     this.entitySignatures.set(data.id,signature);changed=true;
    }
    if(index>0&&index%64===63)await yieldFrame();
   }
   if(!this.app)break;
   if(revision!==this.syncRevision)continue;
   if(changed)this.performanceOptimizer?.sync();
   this.drawGizmo();
   this.syncedRevision=revision;
  }
 }
 setParent(id,parentId=null){
  const node=this.nodes.get(id);
  if(!node)return this.model.setParent(id,parentId);
  if((this.model.entities.find(x=>x.id===id)?.parentId||null)===(parentId||null))return true;
  const world=node.getWorldTransform().clone();
  if(!this.model.setParent(id,parentId,{record:false}))return false;
  const nextParent=parentId?this.nodes.get(parentId):this.app.root;
  if(parentId&&!nextParent)return false;
  const inverse=nextParent.getWorldTransform().clone().invert();
  const local=new pc.Mat4().mul2(inverse,world),p=local.getTranslation(),r=local.getEulerAngles(),s=local.getScale();
  this.model.updateTransient(id,{position:[p.x,p.y,p.z],rotation:[r.x,r.y,r.z],scale:[s.x,s.y,s.z]});
  this.model.commit();
  return true;
 }
 bindCamera(){const pointers=new Map();let gesture=null,pinchDistance=0;const distance=()=>{const p=[...pointers.values()];return Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);};document.addEventListener('mousemove',e=>{if(this.firstPerson&&document.pointerLockElement===this.canvas){this.yaw-=e.movementX*.12;this.pitch=Math.max(-78,Math.min(78,this.pitch+e.movementY*.12));this.updateCamera();}});this.canvas.addEventListener('pointerdown',e=>{if(this.firstPerson&&this.canvas.requestPointerLock&&matchMedia('(pointer:fine)').matches&&document.pointerLockElement!==this.canvas)this.canvas.requestPointerLock();if(this.worldBuilderTools?.pointerDown(e)){this.canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});gesture={type:'worldTool',id:e.pointerId};return;}this.canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1)gesture={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};else{if(gesture)gesture.moved=true;pinchDistance=distance();gesture={type:'pinch',moved:true};}});this.canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(gesture?.type==='worldTool'&&gesture.id===e.pointerId){this.worldBuilderTools.pointerMove(e);return;}if(this.firstPerson&&pointers.size===1){const p=pointers.get(e.pointerId),last=gesture;if(last?.id===e.pointerId){this.yaw-=(p.x-last.x)*.28;this.pitch=Math.max(-78,Math.min(78,this.pitch+(p.y-last.y)*.24));last.x=p.x;last.y=p.y;this.updateCamera();}return;}if(pointers.size>=2){if(!this.firstPerson){const next=distance();if(pinchDistance>0&&next>0)this.distance=Math.max(3,Math.min(90,this.distance*pinchDistance/next));pinchDistance=next;this.updateCamera();}return;}if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.hypot(e.clientX-gesture.startX,e.clientY-gesture.startY)>5)gesture.moved=true;this.yaw-=dx*.35;this.pitch=Math.max(-82,Math.min(-8,this.pitch+dy*.25));gesture.x=e.clientX;gesture.y=e.clientY;if(gesture.moved)this.updateCamera();});const finish=e=>{if(gesture?.type==='worldTool'&&gesture.id===e.pointerId){this.worldBuilderTools.pointerUp();pointers.delete(e.pointerId);gesture=null;pinchDistance=0;return;}const tap=!this.firstPerson&&pointers.size===1&&gesture?.id===e.pointerId&&!gesture.moved;pointers.delete(e.pointerId);if(tap){const r=this.canvas.getBoundingClientRect();this.pick(e.clientX-r.left,e.clientY-r.top);}if(pointers.size===1){const[id,p]=[...pointers.entries()][0];gesture={id,x:p.x,y:p.y,startX:p.x,startY:p.y,moved:true};}else gesture=null;pinchDistance=pointers.size===2?distance():0;};this.canvas.addEventListener('pointerup',finish);this.canvas.addEventListener('pointercancel',e=>{if(gesture?.type==='worldTool'&&gesture.id===e.pointerId)this.worldBuilderTools.pointerUp();pointers.delete(e.pointerId);gesture=null;pinchDistance=pointers.size===2?distance():0;});this.canvas.addEventListener('wheel',e=>{if(!this.firstPerson)this.distance=Math.max(3,Math.min(90,this.distance+e.deltaY*.018));this.updateCamera();},{passive:true});addEventListener('keydown',e=>{const key={w:'forward',ArrowUp:'forward',s:'back',ArrowDown:'back',a:'left',ArrowLeft:'left',d:'right',ArrowRight:'right',Shift:'sprint'}[e.key];if(this.firstPerson&&e.code==='Space'){e.preventDefault();this.jump();}else if(this.firstPerson&&key){e.preventDefault();this.setMoveInput(key,true);}});addEventListener('keyup',e=>{const key={w:'forward',ArrowUp:'forward',s:'back',ArrowDown:'back',a:'left',ArrowLeft:'left',d:'right',ArrowRight:'right',Shift:'sprint'}[e.key];if(key)this.setMoveInput(key,false);});}
 pick(x,y){const origin=this.camera.getPosition().clone(),end=this.camera.camera.screenToWorld(x,y,this.camera.camera.farClip),ray=new pc.Ray(origin,end.sub(origin).normalize()),point=new pc.Vec3();let best=null,bestD=Infinity;for(const[id,node]of this.nodes){if(!node.enabled)continue;const visit=current=>{if(current.render)for(const mesh of current.render.meshInstances)if(mesh.aabb.intersectsRay(ray,point)){const d=point.distance(origin);if(d<bestD){bestD=d;best=id;}}for(const child of current.children)visit(child);};visit(node);}this.model.select(best);}
 setMode(mode){if(['translate','rotate','scale'].includes(mode)){this.mode=mode;this.drawGizmo();}}
 drawGizmo(){if(!this.gizmo||!this.camera?.camera)return;const item=this.model.entities.find(x=>x.id===this.model.selectedId);this.gizmo.replaceChildren();if(!item||!item.visible||item.kind==='group')return;const w=this.canvas.clientWidth,h=this.canvas.clientHeight;this.gizmo.setAttribute('viewBox',`0 0 ${w} ${h}`);this.gizmo.setAttribute('width',w);this.gizmo.setAttribute('height',h);const sx=w/(this.canvas.width||w),sy=h/(this.canvas.height||h);const center=this.nodes.get(item.id)?.getPosition()||new pc.Vec3(...item.position),origin=this.camera.camera.worldToScreen(center),cx=origin.x*sx,cy=origin.y*sy;if(!Number.isFinite(cx)||!Number.isFinite(cy))return;for(const a of [{name:'x',v:new pc.Vec3(2.5,0,0),color:'#ff5c57',i:0},{name:'y',v:new pc.Vec3(0,2.5,0),color:'#78e58b',i:1},{name:'z',v:new pc.Vec3(0,0,2.5),color:'#5ba8ff',i:2}]){const end=this.camera.camera.worldToScreen(center.clone().add(a.v)),ex=end.x*sx,ey=end.y*sy;if(!Number.isFinite(ex)||!Number.isFinite(ey))continue;const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.dataset.axis=a.name;g.setAttribute('class','gizmo-handle');const line=document.createElementNS('http://www.w3.org/2000/svg','line');line.setAttribute('x1',cx);line.setAttribute('y1',cy);line.setAttribute('x2',ex);line.setAttribute('y2',ey);line.setAttribute('stroke',a.color);line.setAttribute('stroke-width',7);line.setAttribute('stroke-linecap','round');const tip=document.createElementNS('http://www.w3.org/2000/svg','circle');tip.setAttribute('cx',ex);tip.setAttribute('cy',ey);tip.setAttribute('r',7);tip.setAttribute('fill',a.color);tip.setAttribute('stroke','#fff');tip.setAttribute('stroke-width',1.5);g.append(line,tip);this.gizmo.append(g);}}
 beginGizmoDrag(e){const handle=e.target.closest('[data-axis]');if(!handle)return;e.preventDefault();e.stopPropagation();const axis='xyz'.indexOf(handle.dataset.axis),item=this.model.entities.find(x=>x.id===this.model.selectedId);if(axis<0||!item)return;const line=handle.querySelector('line'),x1=+line.getAttribute('x1'),y1=+line.getAttribute('y1'),x2=+line.getAttribute('x2'),y2=+line.getAttribute('y2'),length=Math.max(1,Math.hypot(x2-x1,y2-y1)),dir=[(x2-x1)/length,(y2-y1)/length],start={x:e.clientX,y:e.clientY,position:[...item.position],rotation:[...item.rotation],scale:[...item.scale],dir,axis,id:item.id};this.gizmo.setPointerCapture(e.pointerId);let changed=false;const move=ev=>{const current=this.model.entities.find(x=>x.id===start.id);if(!current)return;const dx=ev.clientX-start.x,dy=ev.clientY-start.y,amount=(dx*dir[0]+dy*dir[1])/length*2.5;let patch;if(this.mode==='translate'){const v=[...start.position];v[axis]=start.position[axis]+amount;if(this.worldBuilderTools?.gridSnap){const snapped=this.worldBuilderTools.snapPosition(v);v[axis]=snapped[axis];}patch={position:v};}else if(this.mode==='rotate'){const v=[...start.rotation];v[axis]=start.rotation[axis]+(dx-dy)*.65;patch={rotation:v};}else{const v=[...start.scale];v[axis]=Math.max(.01,start.scale[axis]*Math.exp((dx-dy)*.012));patch={scale:v};}this.model.updateTransient(start.id,patch);changed=true;};const finish=()=>{if(changed)this.model.commit();this.gizmo.removeEventListener('pointermove',move);this.gizmo.removeEventListener('pointerup',finish);this.gizmo.removeEventListener('pointercancel',finish);};this.gizmo.addEventListener('pointermove',move);this.gizmo.addEventListener('pointerup',finish);this.gizmo.addEventListener('pointercancel',finish);}
 updateCamera(){if(!this.camera)return;const yaw=this.yaw*Math.PI/180,pitch=this.pitch*Math.PI/180;if(this.firstPerson){const look=new pc.Vec3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));this.camera.setPosition(this.fpPosition);this.camera.lookAt(this.fpPosition.clone().add(look));}else{this.camera.setPosition(this.target.x+Math.sin(yaw)*Math.cos(pitch)*this.distance,this.target.y-Math.sin(pitch)*this.distance,this.target.z+Math.cos(yaw)*Math.cos(pitch)*this.distance);this.camera.lookAt(this.target);}this.drawGizmo();this.onCameraChange?.();}
 enterFirstPerson(stage){if(this.firstPerson)return;this.firstPerson=true;this.originalParent=this.canvas.parentElement;stage.insertBefore(this.canvas,stage.querySelector('.inspect-hud'));this.gizmo&&(this.gizmo.style.display='none');this.fpPosition.set(0,1.7,20);this.yaw=180;this.pitch=0;this.canvas.style.touchAction='none';this.updateCamera();this.resize();}
 exitFirstPerson(){if(!this.firstPerson)return;this.firstPerson=false;this.originalParent.querySelector('.viewport-toolbar')?.after(this.canvas);if(this.gizmo)this.gizmo.style.display='';this.moveInputs.clear();cancelAnimationFrame(this.moveFrame);this.updateCamera();this.resize();}
 setViewMode(view){this.viewMode=view;if(!this.app)return;const map=view==='map',fp=view==='inspect';this.firstPerson=fp;if(fp){this.fpVelocity=new pc.Vec3();this.fpVelocityY=0;this.camera.camera.fov=75;}this.camera.camera.enabled=!map;this.mapCamera.camera.enabled=map;if(map){const p=this.mapCamera.getPosition();this.mapCamera.setPosition(this.mapCenter?.x??p.x,1000,this.mapCenter?.z??p.z);this.mapCamera.setEulerAngles(-90,0,0);}else if(fp){try{const spawn=JSON.parse(localStorage.getItem('apotheosis_last_waypoint_v1')||'null');if(Number.isFinite(spawn?.x)&&Number.isFinite(spawn?.z))this.fpPosition.set(spawn.x,(Number.isFinite(spawn?.y)?spawn.y:0)+1.7,spawn.z);else this.fpPosition.set(0,1.7,8);}catch{this.fpPosition.set(0,1.7,8);}this.yaw=180;this.pitch=0;this.updateCamera();}else this.updateCamera();if(this.gizmo)this.gizmo.style.display=view==='creator'?'':'none';this.app.renderNextFrame=true;this.app.resizeCanvas();this.drawGizmo();}
 setMapCenter(x,z){this.mapCenter={x,z};if(this.mapCamera)this.mapCamera.setPosition(x,1000,z);}
 setMapZoom(height){if(this.mapCamera?.camera)this.mapCamera.camera.orthoHeight=Math.max(650,Math.min(4200,height));}
 focusWorld(x,z){this.target.set(x,0,z);this.updateCamera();}
 setFirstPersonSpawn(x,y,z){const ground=Number.isFinite(y)?y:0;localStorage.setItem('apotheosis_last_waypoint_v1',JSON.stringify({x,y:ground,z}));this.fpPosition.set(x,ground+1.7,z);}
 jump(){if(this.firstPerson&&this.fpGrounded!==false){this.fpVelocityY=7.2;this.setMoveInput('jump',true);}}
 setActive(active){if(!this.app||this.active===active)return;this.active=active;this.performanceOptimizer?.setActive(active);this.app.timeScale=active?1:0;this.app.autoRender=active;if(active){this.app.renderNextFrame=true;this.app.resizeCanvas();this.drawGizmo();}else{this.worldBuilderTools?.pointerUp();this.moveInputs.clear();cancelAnimationFrame(this.moveFrame);this.moveFrame=0;}}
 resize(){if(this.app){this.app.graphicsDevice.maxPixelRatio=Math.min(globalThis.devicePixelRatio||1,this.deviceProfile?.maxPixelRatio||1);this.app.resizeCanvas();this.drawGizmo();}}
 setMoveInput(direction,active){if(active)this.moveInputs.add(direction);else this.moveInputs.delete(direction);if(this.moveInputs.size&&!this.moveFrame){let previous=performance.now();const tick=now=>{const dt=Math.min(.05,(now-previous)/1000);previous=now;if(!this.firstPerson||!this.moveInputs.size){this.moveFrame=0;return;}const yaw=this.yaw*Math.PI/180,f=new pc.Vec3(Math.sin(yaw),0,Math.cos(yaw)),r=new pc.Vec3(Math.cos(yaw),0,-Math.sin(yaw)),w=new pc.Vec3();if(this.moveInputs.has('forward'))w.add(f);if(this.moveInputs.has('back'))w.sub(f);if(this.moveInputs.has('right'))w.add(r);if(this.moveInputs.has('left'))w.sub(r);const sprint=this.moveInputs.has('sprint'),speed=sprint?10:5.5;if(w.lengthSq())w.normalize().mulScalar(speed);this.fpVelocity=this.fpVelocity||new pc.Vec3();this.fpVelocity.x+=(w.x-this.fpVelocity.x)*Math.min(1,dt*9);this.fpVelocity.z+=(w.z-this.fpVelocity.z)*Math.min(1,dt*9);this.fpPosition.x+=this.fpVelocity.x*dt;this.fpPosition.z+=this.fpVelocity.z*dt;this.fpVelocityY=(this.fpVelocityY||0)-19*dt;this.fpPosition.y+=this.fpVelocityY*dt;if(this.fpPosition.y<1.7){this.fpPosition.y=1.7;this.fpVelocityY=0;this.fpGrounded=true;this.moveInputs.delete('jump');}else this.fpGrounded=false;const moving=Math.hypot(this.fpVelocity.x,this.fpVelocity.z);this.fpBob=Math.sin(now*.012)*Math.min(.045,moving*.007);this.camera.camera.fov+=((sprint?84:75)-this.camera.camera.fov)*Math.min(1,dt*4);this.updateCamera();this.camera.setPosition(this.fpPosition.x,this.fpPosition.y+this.fpBob,this.fpPosition.z);const c=document.querySelector('#inspectCoords');if(c)c.textContent=`X ${this.fpPosition.x.toFixed(1)} · Y ${this.fpPosition.y.toFixed(1)} · Z ${this.fpPosition.z.toFixed(1)}`;this.moveFrame=requestAnimationFrame(tick);};this.moveFrame=requestAnimationFrame(tick);}}
 resetCamera(){this.yaw=35;this.pitch=-28;this.distance=17;this.target.set(0,0,0);this.updateCamera();}
 releaseGraphicsContext(){
  if(this._graphicsReleaseInProgress||this._graphicsReleased)return;
  this._graphicsReleaseInProgress=true;
  if(this.moveFrame){cancelAnimationFrame(this.moveFrame);this.moveFrame=0;}
  this.moveInputs.clear();
  const app=this.app,device=app?.graphicsDevice,gl=device?.gl;
  const contextLost=!!this.contextLost||!!device?.contextLost||!!device?._destroyed||!gl||(typeof gl.isContextLost==='function'&&gl.isContextLost());
  this.app=null;
  try{app?.stop?.();}catch(error){console.warn('[Creator] Could not stop the render loop cleanly.',error);}
  try{this.worldBuilderTools?.pointerUp();}catch(error){console.warn('[Creator] World-tool pointer release failed.',error);}
  // During a full AppBase shutdown, the graphics device owns the GPU-resource
  // lifecycle. Managers only release their CPU-side registries and overlays.
  try{this.worldBuilderTools?.dispose({releaseGpuResources:false});}catch(error){console.warn('[Creator] World-tool CPU cleanup failed.',error);}
  try{this.performanceOptimizer?.dispose({releaseGpuResources:false});}catch(error){console.warn('[Creator] Performance overlay cleanup failed.',error);}
  if(contextLost){
   console.warn('[Creator] WebGL context is lost; skipping AppBase and GPU resource destruction.');
  }else if(app){
   const stillUsable=()=>!!device&&!device.contextLost&&!device._destroyed&&!!device.gl&&!(typeof device.gl.isContextLost==='function'&&device.gl.isContextLost());
   if(stillUsable()){
    try{app.destroy();}catch(error){console.warn('[Creator] PlayCanvas shutdown was interrupted by graphics-device loss.',error);}
    // AppBase.destroy() disposes PlayCanvas resources but does not guarantee that
    // the browser releases the canvas' WebGL context. First-Person starts a second
    // WebGL renderer (Godot) immediately afterward; explicitly relinquish this
    // context so it cannot consume a browser GPU-context slot or retain the canvas.
    try{
     if(gl&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();
    }catch(error){console.warn('[Creator] Could not explicitly release the editor WebGL context.',error);}
   }else{
    console.warn('[Creator] Graphics device became unavailable during shutdown; browser recovery owns remaining GPU cleanup.');
   }
  }
  for(const url of this.assetUrls.values())URL.revokeObjectURL(url);
  this.assetUrls.clear();this.nodes.clear();this.entitySignatures.clear();
  // Do not manually destroy Mesh, VertexBuffer, Texture or Material objects here:
  // their graphics-device lifetime ends with AppBase.destroy(), and a lost context
  // cannot safely accept deleteBuffer calls.
  this.materialCache.clear();this.primitiveMeshCache.clear();this.masonryTexture=null;this.masonryNormalTexture=null;this.masonryCanvas=null;
  this.modelLoads.clear();this.modelLoadTokens.clear();this.modelSources.clear();this.modelAssetBytes.clear();this.loadedModelBytes=0;this.modelAssets.clear();this.camera=null;this.mapCamera=null;this.worldBuilderTools=null;this.performanceOptimizer=null;this.active=false;
  this._graphicsReleased=true;this._graphicsReleaseInProgress=false;
 }
 destroy(){if(this.destroyed)return;this.destroyed=true;this.releaseGraphicsContext();}
}