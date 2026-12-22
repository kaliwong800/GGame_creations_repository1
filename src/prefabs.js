const makeId=()=>globalThis.crypto?.randomUUID?.()??'gc-'+Math.random().toString(36).slice(2);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=v=>{const t=clamp(v,0,1);return t*t*(3-2*t);};
function entity(name,kind,parentId,position=[0,0,0],scale=[1,1,1],color='#91ad82',rotation=[0,0,0]){
 return{id:makeId(),name,kind,parentId,position,rotation,scale,color,visible:true};
}
function group(name,parentId,position=[0,0,0]){
 return entity(name,'group',parentId,position);
}
function child(list,parent,name,kind,position,scale,color,rotation){
 const item=entity(name,kind,parent.id,position,scale,color,rotation);list.push(item);return item;
}
function islandHeights(resolution,seed=1){
 const heights=[];
 for(let row=0;row<resolution;row++)for(let col=0;col<resolution;col++){
  const x=col/(resolution-1)*2-1,z=row/(resolution-1)*2-1,angle=Math.atan2(z,x);
  const coast=.82+.075*Math.sin(angle*3+seed)+.045*Math.sin(angle*5+seed*1.7)+.025*Math.sin(angle*9+seed*.4);
  const radius=Math.hypot(x,z),land=smooth((coast-radius)/.24);
  const hills=(Math.sin(x*7+seed)*Math.cos(z*6-seed)*.38+Math.sin(x*12+z*9)*.12)*land;
  heights.push(clamp(-5.6+land*6.8+hills,-8,4));
 }
 return heights;
}
function bridgeHeights(resolution){
 const heights=[];
 for(let row=0;row<resolution;row++)for(let col=0;col<resolution;col++){
  const x=col/(resolution-1)*2-1,z=Math.abs(row/(resolution-1)*2-1);
  const shoulder=smooth((.95-z)/.34),endDrop=smooth((1-Math.abs(x))/.22);
  heights.push(clamp(-5.4+shoulder*5.9+endDrop*.35,-7,1));
 }
 return heights;
}
export function createPrefab(kind,position=[0,0,0],parentId=null){
 const definitions={
  farmhouse:'White Farmhouse',barn:'Red Barn',silo:'Grain Silo',pine:'Pine Tree',cornfield:'Cornfield',windmill:'Windmill',tower:'Aero Tower',wreck:'Aircraft Wreck'
 };
 if(!definitions[kind])throw new Error('Unknown prefab: '+kind);
 const root=group(definitions[kind],parentId,position),items=[root];
 if(kind==='farmhouse'){
  child(items,root,'Stone foundation','box',[0,.45,0],[18.8,.9,14.8],'#797d72');
  child(items,root,'Interior floor','box',[0,.98,0],[17.4,.22,13.4],'#78684e');
  child(items,root,'White farmhouse back wall','box',[0,4.5,-6.85],[18,7.2,.35],'#e7e6d8');
  child(items,root,'White farmhouse left wall','box',[-8.85,4.5,0],[.35,7.2,14],'#e7e6d8');
  child(items,root,'White farmhouse right wall','box',[8.85,4.5,0],[.35,7.2,14],'#e7e6d8');
  child(items,root,'Front wall left','box',[-6.1,4.5,6.85],[5.8,7.2,.35],'#e7e6d8');
  child(items,root,'Front wall right','box',[6.1,4.5,6.85],[5.8,7.2,.35],'#e7e6d8');
  child(items,root,'Front roof left','box',[-4.35,8.7,0],[9.8,.7,15.5],'#3a403e',[0,0,-.48]);
  child(items,root,'Front roof right','box',[4.35,8.7,0],[9.8,.7,15.5],'#3a403e',[0,0,.48]);
  child(items,root,'Front porch deck','box',[0,1.1,8.1],[12,.35,4.5],'#8b7757');
  for(const x of [-5.1,-1.7,1.7,5.1])child(items,root,'Porch column','cylinder',[x,2.7,9.8],[.22,3.2,.22],'#f2f0df');
  child(items,root,'Front door','box',[0,3.05,7.12],[2.1,4.1,.22],'#5b402a');
  for(const x of [-5.5,5.5])child(items,root,'Front window','box',[x,4.5,7.13],[3,2.5,.18],'#75b8bd');
  child(items,root,'Chimney','box',[6.1,10.2,-3.8],[1.8,4,1.8],'#9b978a');
  child(items,root,'Antique rifle wooden stock','box',[-8.55,3.2,-1.5],[.13,.16,2.2],'#60452e');
  child(items,root,'Antique rifle metal barrel','box',[-8.45,3.25,-1.5],[.08,.07,2.35],'#59615e');
  child(items,root,'Antique rifle wall rack','box',[-8.52,2.85,-1.5],[.2,.12,2.65],'#a18a61');
  child(items,root,'Triangular flag pole','cylinder',[4.5,4.9,-6.52],[.08,2.6,.08],'#9c8a5b');
  child(items,root,'Triangular American flag','cone',[5.25,5.35,-6.45],[1.35,.9,.08],'#b33b32',[0,0,Math.PI/2]);
  child(items,root,'Flag blue canton','box',[4.85,5.72,-6.36],[.42,.34,.06],'#213c6c');
  child(items,root,'Antique side table','box',[4.2,1.75,-1.7],[2.2,.18,1.4],'#60452e');
  child(items,root,'Antique radio','box',[4.2,2.25,-1.7],[.85,.75,.65],'#463a2c');
  child(items,root,'Antique armchair seat','box',[2.1,1.7,1.8],[2.1,.45,1.8],'#68533d');
  child(items,root,'Antique armchair back','box',[2.1,2.8,2.55],[2.1,1.8,.35],'#594632');
 }
 if(kind==='barn'){
  child(items,root,'Barn timber body','box',[0,4.2,0],[16,8.4,12],'#8b3028');
  child(items,root,'Barn roof','box',[0,9,0],[17,.7,13],'#292f30');
  child(items,root,'Sliding barn doors','box',[0,3.4,6.1],[6.8,6.6,.25],'#5a3028');
  child(items,root,'Door cross brace','box',[0,3.5,6.28],[7,.22,.12],'#d4b68a');
  child(items,root,'Loft window','box',[0,7.2,6.15],[2,1.2,.16],'#a9d4d0');
 }
 if(kind==='silo'){
  child(items,root,'Galvanized silo','cylinder',[0,6,0],[4.8,12,4.8],'#aeb7b1');
  child(items,root,'Silo roof','cone',[0,12.5,0],[5.4,2.2,5.4],'#65746f');
  child(items,root,'Silo base ring','cylinder',[0,.5,0],[5.1,.5,5.1],'#727f7b');
  for(let y=2;y<10;y+=1.5)child(items,root,'Silo ladder rung','box',[2.42,y,0],[.18,.12,.12],'#414f4c');
 }
 if(kind==='pine'){
  child(items,root,'Pine trunk','cylinder',[0,2.4,0],[.72,4.8,.72],'#59452e');
  child(items,root,'Lower pine crown','cone',[0,6.1,0],[5.8,6.6,5.8],'#164a35');
  child(items,root,'Upper pine crown','cone',[0,9.3,0],[4.2,6.4,4.2],'#236443');
 }
 if(kind==='cornfield'){
  for(let row=0;row<3;row++)for(let i=0;i<6;i++){
   const x=(row-1)*2.5,z=(i-3.5)*2.5;
   child(items,root,'Corn stalk','cylinder',[x,1.1,z],[.16,2.2,.16],i%3?'#657c2e':'#7e8b39');
   if(i%2===0)child(items,root,'Corn leaf','box',[x+.45,1.2,z],[1.1,.09,.18],'#829647',[0,.25,.3]);
  }
 }
 if(kind==='windmill'){
  child(items,root,'Windmill tower','cylinder',[0,5,0],[1.5,10,1.5],'#d8d8ca');
  child(items,root,'Windmill hub','sphere',[0,9.2,0],[.8,.8,.8],'#e9e7d8');
  for(let i=0;i<4;i++)child(items,root,'Windmill blade','box',[0,9.2,0],[.42,5.6,.16],'#e7e5d7',[0,0,i*Math.PI/2]);
 }
 if(kind==='tower'){
  child(items,root,'Aqua glass tower','box',[0,12,0],[7,24,7],'#e6f2ee');
  child(items,root,'Vertical cyan glass strip','box',[0,12,3.56],[.22,22,.12],'#42c4ca');
  child(items,root,'Roof crown','box',[0,24.5,0],[7.8,.9,7.8],'#c8f4ed');
 }
 if(kind==='wreck'){
  child(items,root,'Aircraft fuselage','cylinder',[0,1.5,0],[2.8,18,2.8],'#77847c',[Math.PI/2,0,.2]);
  child(items,root,'Broken left wing','box',[-1,1.5,0],[20,.55,4.4],'#64736d',[0,0,-.16]);
  child(items,root,'Tail section','box',[0,3,-8],[6,.45,5],'#596760',[0,0,.3]);
 }
 return items;
}
export function createStarterWorld(){
 const items=[],root=group('gore_island Archipelago',null,[0,0,0]);items.push(root);
 const water=entity('Aqua ocean','plane',root.id,[0,-2.2,0],[680,1,680],'#0c7180');items.push(water);
 const islands=[
  {name:'Central City Island',at:[0,0,0],width:176,depth:150,color:'#6d9275',seed:4},
  {name:'Farm Town Island',at:[-145,0,-125],width:264,depth:224,color:'#87915a',seed:2},
  {name:'Future City Island',at:[145,0,-125],width:124,depth:106,color:'#5e9991',seed:3},
  {name:'Dragon Island · Reserved',at:[-145,0,135],width:118,depth:102,color:'#657e67',seed:6},
  {name:'Crash Marsh Island',at:[145,0,135],width:138,depth:116,color:'#536e59',seed:5}
 ];
 const parents={};
 for(const island of islands){
  const g=group(island.name,root.id,island.at);items.push(g);parents[island.name]=g;
  const terrain=entity(island.name+' sculptable terrain','terrain',g.id,[0,-.15,0],[1,1,1],island.color);
  terrain.terrainData={resolution:33,width:island.width,depth:island.depth,heights:islandHeights(33,island.seed),revision:0};items.push(terrain);
 }
 const bridgeDefs=[
  ['NW land bridge',[-91,0,-78],108,36,Math.atan2(78,-91)],
  ['NE land bridge',[91,0,-78],108,36,Math.atan2(78,91)],
  ['SW land bridge',[-91,0,78],108,36,Math.atan2(-78,-91)],
  ['SE land bridge',[91,0,78],108,36,Math.atan2(-78,91)]
 ];
 for(const [name,at,width,depth,angle] of bridgeDefs){
  const bridge=entity(name,'terrain',root.id,at,[1,1,1],'#718b62',[0,angle,0]);
  bridge.terrainData={resolution:33,width,depth,heights:bridgeHeights(33),revision:0};items.push(bridge);
 }
 const farm=parents['Farm Town Island'],city=parents['Central City Island'],future=parents['Future City Island'],marsh=parents['Crash Marsh Island'];
 items.push(...createPrefab('farmhouse',[-12,0,-10],farm.id));
 items.push(...createPrefab('barn',[22,0,-12],farm.id));
 items.push(...createPrefab('barn',[48,0,-8],farm.id));
 items.push(...createPrefab('silo',[-34,0,-29],farm.id));
 items.push(...createPrefab('windmill',[34,0,23],farm.id));
 items.push(...createPrefab('cornfield',[-9,0,28],farm.id));
 items.push(...createPrefab('cornfield',[-27,0,28],farm.id));
 const forestPositions=[];
 for(let i=0;i<18;i++){
  const a=i/18*Math.PI*2,r=43+(i%4)*5;
  const x=Math.cos(a)*r,z=Math.sin(a)*r;
  if(x>-34&&x<20&&z>-18&&z<49)continue;
  forestPositions.push([x,0,z]);
 }
 for(const p of forestPositions)items.push(...createPrefab('pine',p,farm.id));
 for(let i=0;i<7;i++){
  const a=i*2.399,r=20+(i%4)*11;
  items.push(...createPrefab('tower',[Math.cos(a)*r,0,Math.sin(a)*r],city.id));
 }
 for(let i=0;i<4;i++){
  const a=i*2.4,r=18+(i%3)*9;
  items.push(...createPrefab('tower',[Math.cos(a)*r,0,Math.sin(a)*r],future.id));
 }
 items.push(...createPrefab('wreck',[8,0,-8],marsh.id));
 for(let i=0;i<8;i++){
  const a=i*2.4,r=24+(i%4)*7;
  const reed=entity('Marsh reed','cylinder',marsh.id,[Math.cos(a)*r,1.4,Math.sin(a)*r],[.16,2.8,.16],'#6b7950');items.push(reed);
  const pool=entity('Dark marsh pool','cylinder',marsh.id,[Math.cos(a+1)*r*.75,-.9,Math.sin(a+1)*r*.75],[5,.12,3],'#173d36');items.push(pool);
 }
 return items;
}
