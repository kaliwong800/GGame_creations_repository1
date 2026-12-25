const PALETTE={island:'#526b45',shore:'#b7a477',stone:'#777d78',dark:'#424a49',pale:'#c8c2aa',roof:'#394c57',gold:'#c5a45d',wood:'#694b32',water:'#294f58',grass:'#4d6841'};
let serial=0;
const id=()=>`royal-${++serial}`;
const item=(name,kind,position,scale,color,rotation=[0,0,0])=>({id:id(),name,kind,position,scale,color,rotation,visible:true,static:true,materialData:{roughness:.82,metallic:color===PALETTE.gold?.55:.08,emission:0}});
const out=[];
function add(name,kind,p,s,c,r){out.push(item(name,kind,p,s,c,r));}
function tower(name,x,z,radius,height,color=PALETTE.stone,rotation=0){
 add(name+' · masonry shaft','cylinder',[x,height/2,z],[radius*2,height,radius*2],color);
 add(name+' · crown course','cylinder',[x,height+.35,z],[radius*2.18,.8,radius*2.18],PALETTE.pale);
 add(name+' · roof','cone',[x,height+3,z],[radius*2.2,5,radius*2.2],PALETTE.roof,[0,rotation,0]);
 add(name+' · lantern','cylinder',[x,height+6,z],[1.8,2.8,1.8],PALETTE.gold);
}
function ringWall(label,radius,height,thickness,segments){
 const arc=2*Math.PI*radius/segments;
 for(let i=0;i<segments;i++){
  const a=i*2*Math.PI/segments, x=Math.cos(a)*radius,z=Math.sin(a)*radius,yaw=270-(a*180/Math.PI);
  add(label+' · curtain wall '+String(i+1).padStart(2,'0'),'box',[x,height/2,z],[arc*1.04,height,thickness],i%4===0?PALETTE.pale:PALETTE.stone,[0,yaw,0]);
  for(let j of [-.28,.28]){
   const mx=Math.cos(a)*radius+Math.cos(a+Math.PI/2)*arc*j;
   const mz=Math.sin(a)*radius+Math.sin(a+Math.PI/2)*arc*j;
   add(label+' · crenellation','box',[mx,height+.9,mz],[2.4,1.8,thickness*.92],PALETTE.pale,[0,yaw,0]);
  }
 }
 for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*radius,z=Math.sin(a)*radius;tower(label+' · round bastion '+(i+1),x,z,thickness*1.05,height+4,PALETTE.stone,a);}
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,x=Math.cos(a)*radius,z=Math.sin(a)*radius,yaw=270-a*180/Math.PI;
  add(label+' · monumental gatehouse',( 'box'),[x,height*.58,z],[thickness*2.1,height*1.18,thickness*2.5],PALETTE.pale,[0,yaw,0]);
  add(label+' · gate arch shadow','box',[x,height*.38,z],[thickness*.68,height*.66,thickness*2.58],PALETTE.dark,[0,yaw,0]);
  add(label+' · portcullis','box',[x,height*.34,z],[thickness*.48,height*.56,thickness*2.62],PALETTE.wood,[0,yaw,0]);
 }
}
function keepTower(name,x,z,r,height){
 tower(name,x,z,r,height,PALETTE.pale);
 add(name+' · upper gallery','cylinder',[x,r*0+height*.72,z],[r*2.55,2.5,r*2.55],PALETTE.gold);
}
export function buildRoyalCastleScene(){
 serial=0;out.length=0;
 // A true circular island with a broad rocky shore and elevated green interior.
 add('Kingdom island · bedrock','cylinder',[0,-9,0],[1040,18,1040],PALETTE.island);
 add('Kingdom island · pale coastal shelf','cylinder',[0,-1,0],[1010,2,1010],PALETTE.shore);
 add('Kingdom island · inner meadow','cylinder',[0,.2,0],[970,1.2,970],PALETTE.grass);
 // The four defensive circuits are spaced as distinct concentric rings.
 ringWall('First royal circuit · inner great wall',178,19,8,40);
 ringWall('Second circuit · noble ward wall',268,17,7,40);
 ringWall('Third circuit · guild ward wall',358,15,7,40);
 ringWall('Fourth circuit · outer kingdom wall',448,14,7,40);
 // Central royal citadel, moat, bridge and layered curtain walls.
 add('Citadel · outer dry moat','cylinder',[0,.65,0],[250,1.3,250],PALETTE.water);
 add('Citadel · island causeway','box',[0,1.2,105],[34,2.4,125],PALETTE.pale);
 add('Citadel · lower bailey','cylinder',[0,2,0],[205,2,205],PALETTE.grass);
 add('Citadel · inner curtain wall','cylinder',[0,13,0],[154,22,154],PALETTE.stone);
 add('Citadel · inner courtyard','cylinder',[0,24,0],[140,1,140],PALETTE.pale);
 for(let i=0;i<12;i++){const a=i*Math.PI/6,x=Math.cos(a)*74,z=Math.sin(a)*74;tower('Citadel · curtain tower '+(i+1),x,z,8,30,PALETTE.pale,a);}
 // Royal keep: stepped stone plinth, great hall, four corner towers and roofline.
 add('Royal keep · foundation plinth','box',[0,28,0],[86,10,72],PALETTE.dark);
 add('Royal keep · lower palace','box',[0,52,0],[76,42,64],PALETTE.pale);
 add('Royal keep · upper palace','box',[0,79,0],[58,18,50],PALETTE.stone);
 add('Royal keep · crown roof','cone',[0,94,0],[72,16,64],PALETTE.roof);
 for(const [x,z,n] of [[-34,-28,'northwest'],[34,-28,'northeast'],[-34,28,'southwest'],[34,28,'southeast']]){
  keepTower('Royal keep · '+n+' turret',x,z,8,83);
  add('Royal keep · turret roof','cone',[x,99,z],[19,17,19],PALETTE.roof);
 }
 // Gate-facing great hall, chapel, treasury and royal residential wings.
 add('Great hall · stone nave','box',[0,30,-68],[62,34,38],PALETTE.pale);
 add('Great hall · steep roof','cone',[0,51,-68],[68,16,44],PALETTE.roof,[0,0,Math.PI/2]);
 add('Royal chapel · nave','box',[-62,22,0],[25,26,56],PALETTE.pale);
 add('Royal chapel · bell tower','cylinder',[-62,43,0],[13,28,13],PALETTE.stone);
 add('Royal chapel · spire','cone',[-62,60,0],[17,14,17],PALETTE.roof);
 add('Royal treasury','box',[60,19,0],[30,20,42],PALETTE.dark);
 add('Royal residential wing','box',[0,20,62],[54,22,28],PALETTE.pale);
 add('Royal garden · central fountain basin','cylinder',[0,3,38],[16,2,16],PALETTE.water);
 add('Royal garden · fountain column','cylinder',[0,7,38],[3,7,3],PALETTE.pale);
 add('Royal garden · fountain crown','sphere',[0,11,38],[5,5,5],PALETTE.gold);
 // Courtyard paving, formal garden axes and four ceremonial standards.
 for(let i=-3;i<=3;i++){
  add('Royal courtyard · radial paving '+i,'box',[i*12,2,0],[5,.35,112],PALETTE.pale);
  add('Royal courtyard · cross paving '+i,'box',[0,2,i*12],[112,.35,5],PALETTE.pale);
 }
 for(let i=0;i<4;i++){const a=i*Math.PI/2,x=Math.cos(a)*118,z=Math.sin(a)*118;add('Royal standard plinth '+(i+1),'cylinder',[x,3,z],[5,6,5],PALETTE.gold);add('Royal standard pole '+(i+1),'cylinder',[x,12,z],[.8,18,.8],PALETTE.dark);add('Royal standard finial '+(i+1),'sphere',[x,22,z],[2,2,2],PALETTE.gold);}
 // A few prominent gate roads terminate at the royal causeway; no districts are placed yet.
 for(let i=0;i<4;i++){const a=i*Math.PI/2,x=Math.cos(a)*105,z=Math.sin(a)*105,yaw=a*180/Math.PI;add('Citadel · radial approach '+(i+1),'box',[x,1.4,z],[14,1.2,90],PALETTE.pale,[0,yaw,0]);}
 return out;
}
