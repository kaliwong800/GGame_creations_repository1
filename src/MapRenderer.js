const WAYPOINT_KEY='apotheosis_waypoints_v1';
const ZONES_KEY='apotheosis_map_zones_v1';
const BIOMES_KEY='apotheosis_map_biomes_v1';
const LAST_KEY='apotheosis_last_waypoint_v1';
const COLORS={ruins:'#332832',lava:'#7d2b13',obsidian:'#17151d',ashlands:'#55464a',custom:'#30252d};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const read=(key,fallback)=>{try{const value=JSON.parse(localStorage.getItem(key)||'null');return value??fallback;}catch{return fallback;}};
const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value));

export class MapRenderer{
 constructor(canvas,viewport,model,callbacks={}){
  this.canvas=canvas;this.viewport=viewport;this.model=model;this.callbacks=callbacks;
  this.active=false;this.lastDraw=0;this.zoom=2000;this.zoomTarget=2000;this.hasInitialFit=false;this.worldLimit=1080;this.panVelocity={x:0,z:0};this.tool='waypoint';this.layerState={grid:false,contours:true,heatmap:true,structures:true,foliage:true,water:true,navmesh:false,waypoints:true,zones:true,biomes:true};
  this.pins=read(WAYPOINT_KEY,[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)).slice(-100);
  this.zones=read(ZONES_KEY,[]).map(s=>({...s,color:COLORS[s.type]||COLORS.custom}));this.biomes=read(BIOMES_KEY,[]).map(s=>({...s,color:({volcanic:'#572b20',obsidian:'#211b27',ruins:'#3a303d',lava:'#8b2e10',ash:'#51464a'}[s.type]||'#342833')}));this.draft=[];this.hovered=null;this.selected=null;
  this.regionName='New region';this.regionType='ruins';this.biomeType='volcanic';
  this.ctx=canvas.getContext('2d');this.viewport.setMapZoom(this.zoom);
  this.resize=()=>{const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));const aspect=r.width/Math.max(1,r.height),fit=clamp(1900/Math.max(.42,aspect),1800,4200);if(!this.hasInitialFit){this.zoom=this.zoomTarget=fit;this.hasInitialFit=true;}this.viewport.setMapZoom(this.zoom);this.clampMapCenter();this.draw();};
  this.observer=new ResizeObserver(this.resize);this.observer.observe(canvas);this.resize();
  this.minimapTimer=setInterval(()=>this.drawMiniMap(),250);
  this.activePointers=new Map();this.pinch=null;this.suppressTap=false;
  canvas.addEventListener('pointerdown',e=>this.down(e));canvas.addEventListener('pointermove',e=>this.move(e));canvas.addEventListener('pointerup',e=>this.up(e));canvas.addEventListener('pointercancel',e=>this.up(e));
  canvas.addEventListener('wheel',e=>{e.preventDefault();this.setZoomTarget(this.zoomTarget*Math.exp(e.deltaY*.001));},{passive:false});
  this.unsubscribe=model.subscribe(()=>this.draw());this.onMutated=()=>this.draw();window.addEventListener('scene:mutated',this.onMutated);
  this.bindTools();this.bindEntityCard();this.applyLayerState();this.bindZoomControls();this.setTool('waypoint');
 }
 bindZoomControls(){
  document.querySelector('#mapZoomIn')?.addEventListener('click',()=>this.setZoomTarget(this.zoomTarget/1.25));
  document.querySelector('#mapZoomOut')?.addEventListener('click',()=>this.setZoomTarget(this.zoomTarget*1.25));
 }
 setZoomTarget(value){this.zoomTarget=clamp(value,650,4200);}
 clampCenter(x,z){const aspect=this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight),halfZ=Math.max(0,this.worldLimit-this.zoom/2),halfX=Math.max(0,this.worldLimit-this.zoom*aspect/2);return{x:clamp(x,-halfX,halfX),z:clamp(z,-halfZ,halfZ)};}
 clampMapCenter(){const p=this.viewport.mapCamera?.getPosition();if(!p)return;const bounded=this.clampCenter(p.x,p.z);this.viewport.setMapCenter(bounded.x,bounded.z);}
 setMapCenter(x,z){const bounded=this.clampCenter(x,z);this.viewport.setMapCenter(bounded.x,bounded.z);return bounded;}
 bindTools(){
  document.querySelectorAll('[data-map-layer]').forEach(input=>{input.checked=this.layerState[input.dataset.mapLayer]!==false;input.addEventListener('change',()=>{this.layerState[input.dataset.mapLayer]=input.checked;this.draw();});});
  document.querySelectorAll('[data-map-tool]').forEach(button=>button.addEventListener('click',()=>this.setTool(button.dataset.mapTool)));
  document.querySelector('#mapRegionType')?.addEventListener('change',e=>{this.regionType=e.target.value;});
  document.querySelector('#mapRegionName')?.addEventListener('change',e=>{this.regionName=e.target.value.trim()||'New region';});
  document.querySelector('#mapBiomeType')?.addEventListener('change',e=>{this.biomeType=e.target.value;});
  document.querySelector('#mapFinishShape')?.addEventListener('click',()=>this.finishShape());
  document.querySelector('#mapCancelShape')?.addEventListener('click',()=>{this.draft=[];this.draw();});
  document.querySelector('#mapClearPins')?.addEventListener('click',()=>{this.pins=[];write(WAYPOINT_KEY,this.pins);localStorage.removeItem(LAST_KEY);this.draw();const label=document.querySelector('#mapToolStatus');if(label)label.textContent='WAYPOINTS CLEARED · PLAYER DROP RESET';});
  document.querySelector('#mapResetLayers')?.addEventListener('click',()=>{for(const key of Object.keys(this.layerState))this.layerState[key]=true;this.applyLayerState();this.draw();});
 }
 applyLayerState(){document.querySelectorAll('[data-map-layer]').forEach(input=>{input.checked=this.layerState[input.dataset.mapLayer]!==false;});}
 setTool(tool){
  if(!['waypoint','select','zone','biome'].includes(tool))return;
  this.tool=tool;this.draft=[];
  document.querySelectorAll('[data-map-tool]').forEach(b=>b.classList.toggle('active',b.dataset.mapTool===tool));
  const shapePanel=document.querySelector('.map-shape-panel');if(shapePanel)shapePanel.hidden=!['zone','biome'].includes(tool);document.querySelectorAll('[data-map-zone-fields]').forEach(el=>el.hidden=tool!=='zone');document.querySelectorAll('[data-map-biome-fields]').forEach(el=>el.hidden=tool!=='biome');
  const label=document.querySelector('#mapToolStatus');
  if(label)label.textContent=({waypoint:'WAYPOINT MODE · TAP MAP TO DROP A PIN',select:'INSPECT MODE · TAP A LANDMARK',zone:'REGION ZONING · TAP POINTS, THEN FINISH SHAPE',biome:'BIOME BOUNDARY · TAP POINTS, THEN FINISH SHAPE'})[tool];
  this.draw();
 }
 setActive(value){if(this.active===value)return;this.active=value;if(value)this.loop();else cancelAnimationFrame(this.frame);}
 loop(now=0){if(!this.active)return;if(Math.abs(this.zoomTarget-this.zoom)>.05){this.zoom+=(this.zoomTarget-this.zoom)*.22;this.viewport.setMapZoom(this.zoom);this.clampMapCenter();}if(!this.drag&&(Math.abs(this.panVelocity.x)+Math.abs(this.panVelocity.z)>.002)){const p=this.viewport.mapCamera.getPosition();const bounded=this.setMapCenter(p.x+this.panVelocity.x,p.z+this.panVelocity.z);if(Math.abs(bounded.x-(p.x+this.panVelocity.x))>.001)this.panVelocity.x=0;else this.panVelocity.x*=.88;if(Math.abs(bounded.z-(p.z+this.panVelocity.z))>.001)this.panVelocity.z=0;else this.panVelocity.z*=.88;}if(now-this.lastDraw>66){this.draw();this.lastDraw=now;}this.frame=requestAnimationFrame(t=>this.loop(t));}
 dpr(){return Math.min(devicePixelRatio||1,1.5);}
 worldAt(clientX,clientY){
  const r=this.canvas.getBoundingClientRect(),d=this.dpr(),camera=this.viewport.mapCamera;
  if(!camera?.camera)return null;
  const p=camera.camera.screenToWorld((clientX-r.left)*d,(clientY-r.top)*d,1000),o=camera.getPosition(),dir=p.sub(o).normalize();
  if(Math.abs(dir.y)<1e-6)return null;
  const t=-o.y/dir.y;
  return {x:o.x+dir.x*t,y:0,z:o.z+dir.z*t};
 }
 project(point){const p=this.viewport.mapCamera.camera.worldToScreen(point),d=this.dpr();return{x:p.x/d,y:p.y/d};}
 hitEntity(x,y){
  const camera=this.viewport.mapCamera?.camera;if(!camera)return null;
  let best=null,distance=22;
  for(const entity of this.model.entities){
   if(!entity.visible)continue;const node=this.viewport.nodes.get(entity.id);if(!node)continue;
   const p=this.project(node.getPosition()),dist=Math.hypot(p.x-x,p.y-y);
   if(dist<distance){distance=dist;best=entity;}
  }
  return best;
 }
 down(e){
  this.canvas.setPointerCapture(e.pointerId);this.activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  this.panVelocity={x:0,z:0};
  if(this.activePointers.size===2){
   const points=[...this.activePointers.values()],mid={x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2};
   this.pinch={distance:Math.max(1,Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y)),zoom:this.zoomTarget,mid,lastMid:mid};
   this.drag=null;this.suppressTap=true;return;
  }
  this.drag={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,moved:false};
 }
 move(e){
  if(this.activePointers.has(e.pointerId))this.activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(this.activePointers.size>=2){
   const points=[...this.activePointers.values()].slice(0,2),distance=Math.max(1,Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y)),mid={x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2};
   if(!this.pinch)this.pinch={distance,zoom:this.zoomTarget,mid,lastMid:mid};
   this.setZoomTarget(this.pinch.zoom*this.pinch.distance/distance);
   const dx=mid.x-this.pinch.lastMid.x,dy=mid.y-this.pinch.lastMid.y,p=this.viewport.mapCamera.getPosition(),scale=this.zoom/Math.max(1,this.canvas.clientHeight);
   this.setMapCenter(p.x-dx*scale,p.z-dy*scale);this.pinch.lastMid=mid;this.draw();this.suppressTap=true;return;
  }
  if(this.drag){
   const dx=e.clientX-this.drag.lx,dy=e.clientY-this.drag.ly;
   if(Math.hypot(e.clientX-this.drag.x,e.clientY-this.drag.y)>4)this.drag.moved=true;
   if(this.drag.moved){const p=this.viewport.mapCamera.getPosition(),s=this.zoom/Math.max(1,this.canvas.clientHeight);const bounded=this.setMapCenter(p.x-dx*s,p.z-dy*s);this.panVelocity={x:Math.abs(bounded.x-(p.x-dx*s))>.001?0:-dx*s*.8,z:Math.abs(bounded.z-(p.z-dy*s))>.001?0:-dy*s*.8};this.draw();}
   this.drag.lx=e.clientX;this.drag.ly=e.clientY;return;
  }
  if(this.activePointers.size)return;
  const r=this.canvas.getBoundingClientRect(),entity=this.hitEntity(e.clientX-r.left,e.clientY-r.top);
  if(entity?.id!==this.hovered?.id){this.hovered=entity;if(entity)this.selected=entity;this.renderEntityCard(entity);}
 }
 up(e){
  const wasPinching=!!this.pinch||this.activePointers.size>1;
  this.activePointers.delete(e.pointerId);
  if(wasPinching){this.pinch=null;this.drag=null;this.suppressTap=true;return;}
  if(this.activePointers.size===0&&this.suppressTap){this.suppressTap=false;this.drag=null;return;}
  if(!this.drag)return;const moved=this.drag.moved;this.drag=null;if(moved)return;this.panVelocity={x:0,z:0};
  const r=this.canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,entity=this.hitEntity(x,y),point=this.worldAt(e.clientX,e.clientY);
  if(entity&&this.tool==='select'){this.selected=entity;this.model.select(entity.id);this.renderEntityCard(entity);this.draw();return;}
  if(!point)return;
  if(this.tool==='zone'||this.tool==='biome'){this.draft.push(point);this.draw();return;}
  if(this.tool==='select')return;
  this.addWaypoint(point);
 }
 addWaypoint(point){
  const y=this.groundHeight(point.x,point.z);const pin={x:point.x,y,z:point.z,id:'wp-'+Date.now()};
  this.pins.push(pin);this.pins=this.pins.slice(-100);write(WAYPOINT_KEY,this.pins);write(LAST_KEY,pin);
  this.setMapCenter(point.x,point.z);window.dispatchEvent(new CustomEvent('map:waypoint',{detail:pin}));this.draw();
 }
 groundHeight(x,z){
  const terrain=this.model.entities.find(e=>e.kind==='terrain'&&e.visible&&e.terrainData);
  if(!terrain)return 0;const td=terrain.terrainData,scale=terrain.scale||[1,1,1],pos=terrain.position||[0,0,0];
  const gx=clamp(Math.round(((x-pos[0])/scale[0]+td.width/2)/td.width*td.segments),0,td.segments);
  const gz=clamp(Math.round(((z-pos[2])/scale[2]+td.depth/2)/td.depth*td.segments),0,td.segments);
  return pos[1]+(td.heights[gz*(td.segments+1)+gx]||0)*scale[1];
 }
 finishShape(){
  if(this.draft.length<3){const label=document.querySelector('#mapToolStatus');if(label)label.textContent='ADD AT LEAST THREE POINTS TO FINISH THE SHAPE';return;}
  const isZone=this.tool==='zone',target=isZone?this.zones:this.biomes,key=isZone?ZONES_KEY:BIOMES_KEY;
  const shape={id:'shape-'+Date.now(),name:isZone?this.regionName:(this.biomeType.toUpperCase()+' BIOME'),type:isZone?this.regionType:this.biomeType,color:isZone?(COLORS[this.regionType]||COLORS.custom):({volcanic:'#572b20',obsidian:'#211b27',ruins:'#3a303d',lava:'#8b2e10',ash:'#51464a'}[this.biomeType]||'#342833'),points:this.draft.map(p=>({x:p.x,z:p.z}))};
  target.push(shape);while(target.length>60)target.shift();write(key,target);this.draft=[];this.draw();
  const label=document.querySelector('#mapToolStatus');if(label)label.textContent=(isZone?'REGION SAVED · ':'BIOME BOUNDARY SAVED · ')+shape.name;
 }
 bindEntityCard(){
  this.card=document.querySelector('#mapEntityCard');
  this.card?.addEventListener('click',e=>{if(e.target.closest('[data-map-card-close]')){this.card.hidden=true;return;}const button=e.target.closest('[data-map-action]');if(!button||!this.selected)return;const action=button.dataset.mapAction,position=this.selectedPosition||this.selected.position||[0,0,0];if(action==='focus'){window.dispatchEvent(new CustomEvent('map:focus',{detail:{x:position[0],z:position[2]}}));}else if(action==='drop'){const terrainY=this.groundHeight(position[0],position[2]),entityY=this.selected.kind==='terrain'||this.selected.kind==='foliage'||this.selected.kind==='light'||this.selected.kind==='camera'?terrainY:position[1]+Math.abs(this.selected.scale?.[1]||0)/2,y=Math.max(terrainY,entityY);write(LAST_KEY,{x:position[0],y,z:position[2]});window.dispatchEvent(new CustomEvent('map:drop',{detail:{x:position[0],y,z:position[2]}}));}});
 }
 triangleCount(entity){
  if(entity.kind==='terrain')return Math.max(0,(entity.terrainData?.segments||0)**2*2);
  const root=this.viewport.nodes.get(entity.id);let triangles=0;
  const visit=node=>{
   const instances=[...(node.render?.meshInstances||[]),...(node.model?.model?.meshInstances||[])];
   for(const instance of instances)for(const primitive of instance.mesh?.primitive||[])triangles+=(primitive.count||0)/3;
   for(const child of node.children||[])visit(child);
  };
  if(root)visit(root);
  if(entity.kind==='foliage'&&triangles)triangles*=entity.foliageData?.instances?.length||1;
  return Math.round(triangles)||({box:12,sphere:224,cylinder:64,capsule:128,cone:32,plane:2})[entity.kind]||0;
 }
 renderEntityCard(entity){
  if(!this.card)return;
  this.card.hidden=!entity;if(!entity)return;
  const node=this.viewport.nodes.get(entity.id),wp=node?.getPosition(),p=wp?[wp.x,wp.y,wp.z]:(entity.position||[0,0,0]),tri=this.triangleCount(entity);this.selectedPosition=p;
  this.card.querySelector('[data-map-name]').textContent=entity.name;
  this.card.querySelector('[data-map-coords]').textContent='X '+p[0].toFixed(2)+' · Y '+p[1].toFixed(2)+' · Z '+p[2].toFixed(2);
  this.card.querySelector('[data-map-elevation]').textContent='ELEVATION '+this.groundHeight(p[0],p[2]).toFixed(2)+' M';
  this.card.querySelector('[data-map-triangles]').textContent=tri.toLocaleString()+' TRIANGLES';
 }

  const length=Math.hypot(to.x-from.x,to.z-from.z),ux=(to.x-from.x)/length,uz=(to.z-from.z)/length,nx=-uz,nz=ux,left=[],right=[];
  for(let i=0;i<=32;i++){const t=i/32,curve=Math.sin(t*Math.PI*2+seed)*18*Math.sin(t*Math.PI),width=(50+18*Math.sin(t*Math.PI))*(.88+.12*Math.sin(t*7+seed));const x=from.x+(to.x-from.x)*t+nx*curve,z=from.z+(to.z-from.z)*t+nz*curve;left.push(this.project({x:x+nx*width,y:0,z:z+nz*width}));right.push(this.project({x:x-nx*width,y:0,z:z-nz*width}));}
  c.beginPath();c.moveTo(left[0].x,left[0].y);for(let i=1;i<left.length;i++)c.lineTo(left[i].x,left[i].y);for(let i=right.length-1;i>=0;i--)c.lineTo(right[i].x,right[i].y);c.closePath();c.fillStyle='#1b2919';c.fill();c.strokeStyle='rgba(112,119,70,.38)';c.lineWidth=2;c.stroke();
  c.beginPath();for(let i=0;i<left.length;i++){if(i===0)c.moveTo(left[i].x,left[i].y);else c.lineTo(left[i].x,left[i].y);}for(let i=right.length-1;i>=0;i--)c.lineTo(right[i].x,right[i].y);c.closePath();c.fillStyle='#34462b';c.globalAlpha=.78;c.fill();c.globalAlpha=1;
 }
  const {x,z,rx,rz,seed,label,type}=island,center=this.project({x,y:0,z});
  const radius=(a,m=1)=>m*(1+.13*Math.sin(a*3+seed*.37)+.075*Math.sin(a*5+1.4)+.038*Math.cos(a*7+seed)+.022*Math.sin(a*11-seed*.3));
  const path=(scale)=>{c.beginPath();for(let i=0;i<=160;i++){const a=i/160*Math.PI*2,r=radius(a,scale),p=this.project({x:x+Math.cos(a)*rx*r,y:0,z:z+Math.sin(a)*rz*r});if(i===0)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);}c.closePath();};
  path(1.09);c.fillStyle='rgba(0,0,0,.42)';c.fill();
  path(1.035);c.fillStyle='#172316';c.fill();
  path(.985);c.fillStyle=type==='marsh'?'#393a25':'#51432b';c.fill();
  path(.935);const grad=c.createRadialGradient(center.x-center.x*.025,center.y-center.y*.025,4,center.x,center.y,Math.max(rx,rz)*h/Math.max(1,this.zoom));grad.addColorStop(0,type==='city'?'#59614b':type==='marsh'?'#333d28':type==='farm'?'#51532d':'#3f5031');grad.addColorStop(.72,type==='marsh'?'#2b3823':'#35452a');grad.addColorStop(1,'#202e1b');c.fillStyle=grad;c.fill();
  if(this.layerState.contours){for(const scale of [.82,.68,.53]){path(scale);c.strokeStyle='rgba(173,163,112,.22)';c.lineWidth=1;c.setLineDash([4,7]);c.stroke();}c.setLineDash([]);}
  const inside=(a,t)=>t<radius(a,.91);
  if((type==='city'||type==='future')&&this.layerState.structures){
   for(let k=-4;k<=4;k++){const p1=this.project({x:x+k*39,y:0,z:z-170}),p2=this.project({x:x+k*39,y:0,z:z+170}),p3=this.project({x:x-170,y:0,z:z+k*39}),p4=this.project({x:x+170,y:0,z:z+k*39});c.strokeStyle='rgba(24,37,35,.48)';c.lineWidth=type==='city'?4:3;c.beginPath();c.moveTo(p1.x,p1.y);c.lineTo(p2.x,p2.y);c.moveTo(p3.x,p3.y);c.lineTo(p4.x,p4.y);c.stroke();}
   for(let gx=-3;gx<=3;gx++)for(let gz=-3;gz<=3;gz++){const px=gx*39+Math.sin(gx*7+gz)*5,pz=gz*39+Math.cos(gz*4+gx)*5,a=Math.atan2(pz,px),t=Math.hypot(px/rx,pz/rz);if(!inside(a,t))continue;const p=this.project({x:x+px,y:0,z:z+pz}),size=type==='city'?7:5;c.fillStyle=(gx+gz)%3===0?'#8a8a69':'#6d7454';c.fillRect(p.x-size/2,p.y-size/2,size,size);c.fillStyle='rgba(20,29,17,.78)';c.fillRect(p.x-size/2,p.y-size/2,size,1);}
  }else if(this.layerState.foliage){
   for(let i=0;i<150;i++){const a=i*2.399963+seed,t=.18+((i*37)%83)/100*.68;if(!inside(a,t))continue;const p=this.project({x:x+Math.cos(a)*rx*t,y:0,z:z+Math.sin(a)*rz*t}),r=1.1+(i%4)*.55;c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.fillStyle=type==='marsh'?'rgba(24,34,19,.82)':'rgba(28,38,20,.76)';c.fill();}
   if(type==='farm'){for(let row=-3;row<=3;row++){const a=this.project({x:x-60+row*18,y:0,z:z-100}),b=this.project({x:x-60+row*18,y:0,z:z+100});c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle='rgba(140,116,52,.58)';c.lineWidth=2;c.stroke();}}
   if(type==='marsh'){for(let i=0;i<6;i++){const p=this.project({x:x-95+i*34,y:0,z:z+Math.sin(i)*40});c.beginPath();c.ellipse(p.x,p.y,11,5,-.2,0,Math.PI*2);c.fillStyle='rgba(27,43,25,.72)';c.fill();}}
  }
  c.font='700 10px Inter,system-ui,sans-serif';c.textAlign='center';c.fillStyle='rgba(230,224,199,.96)';c.shadowColor='#050905';c.shadowBlur=8;c.fillText(label,center.x,center.y+4);c.shadowBlur=0;
 }
 drawPhlegethon(c,w,h){
  const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#190b0b');bg.addColorStop(.48,'#08070c');bg.addColorStop(1,'#220d08');c.fillStyle=bg;c.fillRect(0,0,w,h);
  if(this.layerState.water){
   for(let i=0;i<18;i++){const y=h*(.08+i*.052),phase=i*1.7;c.beginPath();for(let x=0;x<=w;x+=12){const yy=y+Math.sin(x*.018+phase)*5+Math.sin(x*.006-phase)*7;if(x===0)c.moveTo(x,yy);else c.lineTo(x,yy);}c.strokeStyle=i%3===0?'rgba(255,93,24,.22)':'rgba(150,39,15,.13)';c.lineWidth=i%3===0?2:1;c.stroke();}
  }
  const point=(x,z)=>this.project({x,y:0,z});
  const polygon=(points,fill,stroke)=>{c.beginPath();points.forEach((p,i)=>{const q=point(p[0],p[1]);if(i===0)c.moveTo(q.x,q.y);else c.lineTo(q.x,q.y);});c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}};
  polygon([[-66,-66],[66,-66],[66,66],[-66,66]],'rgba(0,0,0,.65)','rgba(255,91,24,.35)');
  polygon([[-56,-56],[56,-56],[56,56],[-56,56]],'#211b25','#5a4141');
  polygon([[-37,-36],[37,-36],[37,36],[-37,36]],'#302a31','#8a6250');
  // Spire silhouette and broken demon architecture.
  const spireBase=point(0,-43),spireTip=point(0,-105),spireLeft=point(-23,-49),spireRight=point(21,-50);
  c.beginPath();c.moveTo(spireBase.x,spireBase.y);c.lineTo(spireTip.x,spireTip.y);c.lineTo(spireRight.x,spireRight.y);c.lineTo(spireLeft.x,spireLeft.y);c.closePath();c.fillStyle='#09080e';c.fill();c.strokeStyle='rgba(116,92,110,.5)';c.stroke();
  for(let i=0;i<7;i++){const a=Math.PI*2*i/7,x=Math.cos(a)*30,z=Math.sin(a)*27,p=point(x,z);c.beginPath();c.ellipse(p.x,p.y,5,8,a,0,Math.PI*2);c.fillStyle='#0e0c14';c.fill();c.strokeStyle='rgba(157,112,91,.55)';c.stroke();}
  for(let i=0;i<5;i++){const p=point(-27+i*13,29);c.beginPath();c.ellipse(p.x,p.y,10,2,0,0,Math.PI*2);c.fillStyle='rgba(255,82,10,.9)';c.shadowColor='#ff4b08';c.shadowBlur=9;c.fill();c.shadowBlur=0;}
  c.font='700 11px Inter,system-ui,sans-serif';c.textAlign='center';c.fillStyle='rgba(244,211,192,.96)';c.shadowColor='#08050a';c.shadowBlur=7;const title=point(0,0);c.fillText('PHLEGETHON · OBSIDIAN RUINS',title.x,title.y+4);c.shadowBlur=0;
  c.font='700 9px Inter,system-ui,sans-serif';c.fillStyle='rgba(255,139,76,.92)';const lavaLabel=point(0,84);c.fillText('LAVA ABYSS',lavaLabel.x,lavaLabel.y);
 }
 drawTerrain(c,entity,cam,d,w,h){
  const td=entity.terrainData;if(!td?.heights?.length)return;
  const pos=entity.position||[0,0,0],scale=entity.scale||[1,1,1],step=Math.max(1,Math.ceil(td.segments/36));
  const world=(gx,gz)=>({x:pos[0]+(-td.width/2+gx*td.width/td.segments)*scale[0],y:pos[1]+(td.heights[gz*(td.segments+1)+gx]||0)*scale[1],z:pos[2]+(-td.depth/2+gz*td.depth/td.segments)*scale[2]});
  if(this.layerState.heatmap){
   for(let z=0;z<td.segments;z+=step)for(let x=0;x<td.segments;x+=step){
    const a=world(x,z),b=world(Math.min(td.segments,x+step),z),cc=world(Math.min(td.segments,x+step),Math.min(td.segments,z+step)),dd=world(x,Math.min(td.segments,z+step));
    const avg=(a.y+b.y+cc.y+dd.y)/4,t=clamp((avg+10)/30,0,1),rgb=t<.5?[80+Math.round(t*80),145+Math.round(t*70),115]:[120+Math.round((t-.5)*90),180-Math.round((t-.5)*90),115-Math.round((t-.5)*70)];
    const pts=[a,b,cc,dd].map(p=>this.project(p));c.beginPath();c.moveTo(pts[0].x,pts[0].y);for(let i=1;i<4;i++)c.lineTo(pts[i].x,pts[i].y);c.closePath();c.fillStyle='rgba('+rgb.join(',')+',.20)';c.fill();
   }
  }
  if(this.layerState.contours){
   let min=Infinity,max=-Infinity;for(const height of td.heights){if(height<min)min=height;if(height>max)max=height;}const interval=5,first=Math.ceil((min+1e-4)/interval)*interval;
   const edge=(a,b,ha,hb,level)=>{if((ha<level&&hb>=level)||(hb<level&&ha>=level)){const t=(level-ha)/(hb-ha);return{x:a.x+(b.x-a.x)*t,y: a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t};}return null;};
   for(let level=first;level<=max;level+=interval){
    for(let z=0;z<td.segments;z+=step)for(let x=0;x<td.segments;x+=step){
     const x1=Math.min(td.segments,x+step),z1=Math.min(td.segments,z+step),p=[world(x,z),world(x1,z),world(x1,z1),world(x,z1)],v=p.map(q=>q.y),hits=[];
     for(let e=0;e<4;e++){const q=edge(p[e],p[(e+1)%4],v[e],v[(e+1)%4],pos[1]+level*scale[1]);if(q)hits.push(q);}
     if(hits.length>=2){const a=this.project(hits[0]),b=this.project(hits[1]);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle='rgba(247,255,235,.82)';c.lineWidth=1.1;c.stroke();}
    }
   }
  }
  if(this.layerState.navmesh){
   for(let z=0;z<td.segments;z+=step*2)for(let x=0;x<td.segments;x+=step*2){
    const a=this.project(world(x,z)),b=this.project(world(Math.min(td.segments,x+step*2),z)),cc=this.project(world(Math.min(td.segments,x+step*2),Math.min(td.segments,z+step*2))),dd=this.project(world(x,Math.min(td.segments,z+step*2)));
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(cc.x,cc.y);c.lineTo(dd.x,dd.y);c.closePath();c.strokeStyle='rgba(155,135,62,.42)';c.lineWidth=.7;c.stroke();
   }
  }
 }
 drawFootprint(c,entity,node,isWater=false){
  const wp=node?.getPosition(),ws=node?.getLocalScale(),wr=node?.getEulerAngles(),p=wp?[wp.x,wp.y,wp.z]:(entity.position||[0,0,0]),s=ws?[ws.x,ws.y,ws.z]:(entity.scale||[1,1,1]),angle=(wr?.y??entity.rotation?.[1]??0)*Math.PI/180,hw=Math.max(.35,Math.abs(s[0]))/2,hd=Math.max(.35,Math.abs(s[2]))/2;
  const pts=[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([x,z])=>({x:p[0]+x*Math.cos(angle)-z*Math.sin(angle),y:p[1],z:p[2]+x*Math.sin(angle)+z*Math.cos(angle)})).map(q=>this.project(q));
  c.beginPath();c.moveTo(pts[0].x,pts[0].y);for(let i=1;i<4;i++)c.lineTo(pts[i].x,pts[i].y);c.closePath();c.fillStyle=isWater?'rgba(85,102,49,.32)':entity.id===this.selected?.id?'rgba(255,255,255,.34)':'rgba(64,120,84,.28)';c.fill();c.strokeStyle=isWater?'rgba(160,145,88,.85)':'rgba(245,255,238,.9)';c.lineWidth=1;c.stroke();
 }
 drawShape(c,shape,alpha=.28){
  if(!shape.points?.length)return;const pts=shape.points.map(p=>this.project({x:p.x,y:0,z:p.z}));
  c.beginPath();c.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)c.lineTo(pts[i].x,pts[i].y);if(pts.length>2)c.closePath();
  c.fillStyle=shape.color;c.globalAlpha=alpha;c.fill();c.globalAlpha=1;c.strokeStyle=shape.color;c.lineWidth=2;c.setLineDash([7,4]);c.stroke();c.setLineDash([]);
  if(pts.length>2){c.fillStyle='#203b2a';c.font='bold 10px Segoe UI, sans-serif';c.fillText(shape.name,pts[0].x+6,pts[0].y-6);}
 }
 draw(){
  const c=this.ctx;if(!c||!this.canvas.width)return;const d=this.dpr(),w=this.canvas.clientWidth,h=this.canvas.clientHeight;
  c.clearRect(0,0,this.canvas.width,this.canvas.height);c.save();c.scale(d,d);
  this.drawPhlegethon(c,w,h);if(this.layerState.grid){c.fillStyle='rgba(226,244,224,.11)';for(let x=12;x<w;x+=42)for(let y=12;y<h;y+=42){c.beginPath();c.arc(x,y,.7,0,Math.PI*2);c.fill();}}
  const cam=this.viewport.mapCamera?.camera;
  if(cam){
   for(const entity of this.model.entities){
    if(!entity.visible)continue;if((entity.name==='Ground'&&entity.kind==='plane')||(entity.name==='Starter Cube'&&entity.kind==='box'))continue;
    const color=String(entity.color||'').toLowerCase(),isWater=/water|ocean|river|sea|lake/i.test(entity.name||'')||/^#[0-9a-f]{6}$/.test(color)&&parseInt(color.slice(5,7),16)>parseInt(color.slice(1,3),16)*1.25&&parseInt(color.slice(5,7),16)>parseInt(color.slice(3,5),16)*.9;
    if(isWater&&!this.layerState.water)continue;
    if(entity.kind==='terrain'){this.drawTerrain(c,entity,cam,d,w,h);continue;}
    const node=this.viewport.nodes.get(entity.id);if(!node)continue;
    if(entity.kind==='foliage'){
     if(!this.layerState.foliage)continue;
     const instances=entity.foliageData?.instances||[];for(let i=0;i<instances.length;i+=Math.max(1,Math.ceil(instances.length/700))){const item=instances[i],root=node.getPosition(),p={x:root.x+(item.position?.[0]||0),y:root.y+(item.position?.[1]||0),z:root.z+(item.position?.[2]||0)},q=this.project(p);c.beginPath();c.arc(q.x,q.y,1.6,0,Math.PI*2);c.fillStyle='#5b9a58';c.fill();}continue;
    }
    if(entity.kind!=='group'&&(isWater?this.layerState.water:this.layerState.structures))this.drawFootprint(c,entity,node,isWater);
    const p=this.project(node.getPosition());if(p.x<0||p.y<0||p.x>w||p.y>h)continue;
    if(entity.kind==='light'){c.beginPath();c.arc(p.x,p.y,7,0,Math.PI*2);c.fillStyle='#ffe58b';c.fill();}
    else if(entity.kind==='camera'){c.fillStyle='#b8ddff';c.fillRect(p.x-4,p.y-4,8,8);}
    else if(this.layerState.structures){const yaw=(node.getEulerAngles?.().y??entity.rotation?.[1]??0)*Math.PI/180,wp=node.getPosition(),tip=this.project({x:wp.x+Math.sin(yaw)*3,y:wp.y,z:wp.z+Math.cos(yaw)*3});c.beginPath();c.moveTo(p.x,p.y);c.lineTo(tip.x-3,tip.y-3);c.lineTo(tip.x+3,tip.y+3);c.closePath();c.fillStyle=entity.id===this.selected?.id?'#ffffff':'#39885d';c.fill();c.strokeStyle='#fff';c.stroke();}
    if(this.layerState.navmesh&&['terrain','plane'].includes(entity.kind)){c.beginPath();c.arc(p.x,p.y,Math.max(8,(entity.scale?.[0]||1)*2),0,Math.PI*2);c.strokeStyle='rgba(87,255,173,.8)';c.setLineDash([4,3]);c.stroke();c.setLineDash([]);}
   }
   if(this.layerState.zones)for(const zone of this.zones)this.drawShape(c,zone,.22);
   if(this.layerState.biomes)for(const biome of this.biomes)this.drawShape(c,biome,.16);
   if(this.draft.length){const temp={name:'DRAFT',color:this.tool==='zone'?'#b89b4f':'#657246',points:this.draft};this.drawShape(c,temp,.22);const last=this.project({x:this.draft.at(-1).x,y:0,z:this.draft.at(-1).z});c.beginPath();c.arc(last.x,last.y,5,0,Math.PI*2);c.fillStyle='#fff';c.fill();}
   if(this.layerState.waypoints)for(const pin of this.pins){const p=this.project({x:pin.x,y:pin.y||0,z:pin.z});c.save();c.translate(p.x,p.y);c.shadowColor='#c7a65a';c.shadowBlur=12;c.fillStyle='#d5b96b';c.beginPath();c.moveTo(0,-10);c.bezierCurveTo(10,-8,9,5,0,11);c.bezierCurveTo(-9,5,-10,-8,0,-10);c.fill();c.restore();c.beginPath();c.arc(p.x,p.y-3,2,0,Math.PI*2);c.fillStyle='#2c2c16';c.fill();}
  }
  c.restore();
  const count=this.model.entities.length,terrain=this.model.entities.filter(e=>e.kind==='terrain').reduce((sum,e)=>sum+((e.terrainData?.segments||0)+1)**2,0);
  const objectCount=document.querySelector('#mapObjectCount'),vertexCount=document.querySelector('#mapVertexCount'),waypointCount=document.querySelector('#mapWaypointCount'),toolReadout=document.querySelector('#mapToolReadout');
  if(objectCount)objectCount.textContent=String(count);if(vertexCount)vertexCount.textContent=terrain.toLocaleString();if(waypointCount)waypointCount.textContent=String(this.pins.length);if(toolReadout)toolReadout.textContent=this.tool.toUpperCase();
  this.drawMiniMap();
 }
 drawMiniMap(){
  const mini=document.querySelector('#inspectMiniMap');if(!mini)return;
  const ctx=mini.getContext('2d');if(!ctx)return;
  const w=mini.width,h=mini.height,cx=w/2,cy=h/2;
  ctx.clearRect(0,0,w,h);
  const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#142014');bg.addColorStop(1,'#050c08');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  // Geographic base is the same archipelago used by the world map; live Creator
  // entities are then projected over it from the current scene model every draw.
  const scale=Math.min(w,h)/2500, mapPoint=(x,z)=>({x:cx+x*scale,y:cy+z*scale});
  const islands=[{x:0,z:0,rx:294,rz:294,color:'#536044',seed:1},{x:-720,z:-660,rx:228,rz:228,color:'#625b35',seed:2},{x:720,z:-660,rx:228,rz:228,color:'#53614a',seed:3},{x:-720,z:660,rx:228,rz:228,color:'#536044',seed:4},{x:720,z:660,rx:228,rz:228,color:'#48543a',seed:5}];
  ctx.strokeStyle='#34442d';ctx.lineWidth=Math.max(3,8*scale);for(const island of islands.slice(1)){const a=mapPoint(0,0),b=mapPoint(island.x,island.z);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
  for(const island of islands){ctx.beginPath();for(let i=0;i<=72;i++){const a=i/72*Math.PI*2,r=1+.12*Math.sin(a*3+island.seed)+.06*Math.sin(a*5+1.4)+.03*Math.cos(a*7+island.seed),p=mapPoint(island.x+Math.cos(a)*island.rx*r,island.z+Math.sin(a)*island.rz*r);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}ctx.closePath();ctx.fillStyle=island.color;ctx.fill();ctx.strokeStyle='#a99b67';ctx.lineWidth=1;ctx.stroke();}
  // Draw the current Creator scene, not a baked five-island thumbnail.
  for(const entity of this.model.entities){
   if(!entity.visible||['group','camera','light'].includes(entity.kind))continue;
   const pos=entity.position||[0,0,0],sc=entity.scale||[1,1,1],p=mapPoint(pos[0],pos[2]);
   if(entity.kind==='terrain'){
    const td=entity.terrainData||{},rw=Math.max(2,(td.width||128)*Math.abs(sc[0])*scale),rh=Math.max(2,(td.depth||128)*Math.abs(sc[2])*scale);
    ctx.fillStyle='rgba(105,145,77,.52)';ctx.strokeStyle='#b7c68a';ctx.lineWidth=1;ctx.fillRect(p.x-rw/2,p.y-rh/2,rw,rh);ctx.strokeRect(p.x-rw/2,p.y-rh/2,rw,rh);
   }else if(entity.kind==='foliage'){
    const instances=entity.foliageData?.instances||[];const stride=Math.max(1,Math.ceil(instances.length/120));ctx.fillStyle='#8b9d59';
    for(let i=0;i<instances.length;i+=stride){const q=instances[i].position||[0,0,0],v=mapPoint(pos[0]+q[0]*sc[0],pos[2]+q[2]*sc[2]);ctx.fillRect(v.x-1,v.y-1,2,2);}
   }else{
    const rw=Math.max(2,Math.abs(sc[0])*scale*8),rh=Math.max(2,Math.abs(sc[2])*scale*8),angle=(entity.rotation?.[1]||0)*Math.PI/180;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);ctx.fillStyle=entity.kind==='model'?'#d2b87a':(entity.color||'#a7b98a');ctx.globalAlpha=.9;ctx.fillRect(-rw/2,-rh/2,rw,rh);ctx.restore();
   }
  }
  if(this.layerState.zones)for(const zone of this.zones){if(!zone.points?.length)continue;ctx.beginPath();zone.points.forEach((pt,i)=>{const p=mapPoint(pt.x,pt.z);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);});ctx.closePath();ctx.fillStyle=zone.color||'#8b7b4b';ctx.globalAlpha=.22;ctx.fill();ctx.globalAlpha=1;}
  if(this.layerState.waypoints)for(const pin of this.pins){const p=mapPoint(pin.x,pin.z);ctx.beginPath();ctx.arc(p.x,p.y,2.5,0,Math.PI*2);ctx.fillStyle='#e0c875';ctx.fill();}
  try{const raw=localStorage.getItem('apotheosis_player_position_v1'),player=raw?JSON.parse(raw):null;if(player&&Number.isFinite(player.x)&&Number.isFinite(player.z)){const p=mapPoint(player.x,player.z);ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fillStyle='#7fffc1';ctx.shadowColor='#7fffc1';ctx.shadowBlur=8;ctx.fill();ctx.shadowBlur=0;}}catch{}
  ctx.fillStyle='#eafff1';ctx.font='900 12px sans-serif';ctx.textAlign='center';ctx.fillText('N',w/2,13);ctx.beginPath();ctx.moveTo(w/2,17);ctx.lineTo(w/2,23);ctx.strokeStyle='#d6ffe8';ctx.lineWidth=1.5;ctx.stroke();
 }

 dispose(){cancelAnimationFrame(this.frame);clearInterval(this.minimapTimer);this.observer?.disconnect();this.unsubscribe?.();window.removeEventListener('scene:mutated',this.onMutated);}
}
