const PALETTE={island:'#526b45',shore:'#b7a477',stone:'#777d78',dark:'#424a49',pale:'#c8c2aa',roof:'#394c57',gold:'#c5a45d',wood:'#694b32',water:'#294f58',grass:'#4d6841',window:'#263b3a'};
let serial=0;
const id=()=>`royal-${++serial}`;
const item=(name,kind,position,scale,color,rotation=[0,0,0],surfaceType='stone')=>({id:id(),name,kind,position,scale,color,rotation,visible:true,static:true,materialData:{roughness:.9,metallic:color===PALETTE.gold?.35:.02,emission:0,surfaceType}});
const out=[];
function add(name,kind,p,s,c,r,surface='stone'){out.push(item(name,kind,p,s,c,r,surface));}
function masonry(name,kind,p,s,c=PALETTE.stone,r=[0,0,0]){add(name,kind,p,s,c,r,'masonry');}
function tower(name,x,z,radius,height,rotation=0){
 masonry(name+' · round stone shaft','cylinder',[x,height/2,z],[radius*2,height,radius*2]);
 masonry(name+' · carved capital','cylinder',[x,height-.2,z],[radius*2.25,1.15,radius*2.25],PALETTE.pale);
 add(name+' · circular gallery','cylinder',[x,height*.72,z],[radius*2.5,1.4,radius*2.5],PALETTE.gold);
 add(name+' · conical slate roof','cone',[x,height+3,z],[radius*2.35,6,radius*2.35],PALETTE.roof,[0,rotation,0]);
}
function ringWall(label,radius,height,thickness,segments=64){
 const arc=2*Math.PI*radius/segments;
 for(let i=0;i<segments;i++){
  const a=i*2*Math.PI/segments,x=Math.cos(a)*radius,z=Math.sin(a)*radius,yaw=270-a*180/Math.PI;
  masonry(label+' · curved curtain '+String(i+1).padStart(2,'0'),'box',[x,height/2,z],[arc*1.08,height,thickness],i%5===0?PALETTE.pale:PALETTE.stone,[0,yaw,0]);
  if(i%2===0){
   for(const side of [-1,1]){
    const ca=a+Math.PI/2,px=x+Math.cos(ca)*arc*.31*side,pz=z+Math.sin(ca)*arc*.31*side;
    masonry(label+' · rounded merlon','cylinder',[px,height+.75,pz],[1.05,1.5,1.05],PALETTE.pale);
   }
  }
 }
 for(let i=0;i<12;i++){const a=i*Math.PI/6;tower(label+' · bastion '+(i+1),Math.cos(a)*radius,Math.sin(a)*radius,thickness*1.05,height+3,a);}
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,x=Math.cos(a)*radius,z=Math.sin(a)*radius,yaw=270-a*180/Math.PI;
  masonry(label+' · circular gatehouse','cylinder',[x,height*.53,z],[thickness*2.25,height*1.12,thickness*2.25],PALETTE.pale);
  add(label+' · gate recess','box',[x,height*.35,z],[thickness*.75,height*.68,thickness*2.3],PALETTE.dark,[0,yaw,0]);
  add(label+' · timber portcullis','box',[x,height*.34,z],[thickness*.55,height*.58,thickness*2.34],PALETTE.wood,[0,yaw,0]);
  for(let side of [-1,1])masonry(label+' · gate flanking column','cylinder',[x+Math.cos(a+Math.PI/2)*thickness*1.2,height*.48,z+Math.sin(a+Math.PI/2)*thickness*1.2],[thickness*.38,height*.95,thickness*.38],PALETTE.pale);
 }
}
function roundedDistrict(label,radius,count){
 for(let i=0;i<count;i++){
  const a=i*2*Math.PI/count,ring=radius+(i%2?8:-8),x=Math.cos(a)*ring,z=Math.sin(a)*ring;
  const h=18+(i%4)*7,w=10+(i%3)*3;
  masonry(label+' · rounded townhouse '+(i+1),'cylinder',[x,h/2,z],[w*2,h,w*2],i%3?PALETTE.pale:PALETTE.stone);
  add(label+' · domed roof '+(i+1),'sphere',[x,h+2,z],[w*1.75,5,w*1.75],PALETTE.roof);
  add(label+' · upper cupola '+(i+1),'cylinder',[x,h+7,z],[w*.65,5,w*.65],PALETTE.gold);
 }
}
export function buildRoyalCastleScene(){
 serial=0;out.length=0;
 masonry('Kingdom · sculpted bedrock plinth','cylinder',[0,-9,0],[1040,18,1040],PALETTE.island);
 add('Kingdom · natural pale shoreline','cylinder',[0,-1,0],[1010,2,1010],PALETTE.shore);
 add('Kingdom · central green','cylinder',[0,.2,0],[970,1.2,970],PALETTE.grass);
 // Four continuous concentric defensive rings: curved short masonry courses, not square blocks.
 ringWall('First royal circuit · inner wall',178,22,9,72);
 ringWall('Second circuit · noble ward',268,19,8,72);
 ringWall('Third circuit · guild ward',358,16,8,72);
 ringWall('Fourth circuit · outer kingdom',448,14,8,72);
 // Densify the inhabited rings with rounded towers and compact circular rooflines.
 roundedDistrict('Inner royal ward',125,18);
 roundedDistrict('Noble residential ward',225,24);
 roundedDistrict('Guild and market ward',315,32);
 roundedDistrict('Outer artisan ward',405,40);
 // Citadel: circular moat, concentric curtain, cylindrical towers and domed keep.
 add('Citadel · moat','cylinder',[0,.65,0],[250,1.3,250],PALETTE.water);
 add('Citadel · causeway','capsule',[0,1.5,104],[20,2.5,112],PALETTE.pale,[0,0,0]);
 add('Citadel · lower bailey','cylinder',[0,2,0],[205,2,205],PALETTE.grass);
 masonry('Citadel · inner circular curtain','cylinder',[0,13,0],[154,22,154],PALETTE.stone);
 add('Citadel · courtyard','cylinder',[0,24,0],[140,1,140],PALETTE.pale);
 for(let i=0;i<16;i++){const a=i*Math.PI/8;tower('Citadel · round curtain tower '+(i+1),Math.cos(a)*74,Math.sin(a)*74,8,31,a);}
 masonry('Royal keep · circular foundation','cylinder',[0,31,0],[88,12,88],PALETTE.dark);
 masonry('Royal keep · lower drum','cylinder',[0,51,0],[74,32,74],PALETTE.pale);
 masonry('Royal keep · upper drum','cylinder',[0,76,0],[56,20,56],PALETTE.stone);
 add('Royal keep · domed roof','sphere',[0,91,0],[62,15,62],PALETTE.roof);
 add('Royal keep · lantern','cylinder',[0,108,0],[12,18,12],PALETTE.gold);
 add('Royal keep · spire','cone',[0,121,0],[15,14,15],PALETTE.roof);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;tower('Royal keep · attached turret '+(i+1),Math.cos(a)*35,Math.sin(a)*35,7,88,a);}
 // Rounded civic buildings, chapels and domed halls replace boxy palace wings.
 masonry('Great hall · circular nave','cylinder',[0,31,-72],[56,34,56],PALETTE.pale);
 add('Great hall · ribbed dome','sphere',[0,52,-72],[58,17,58],PALETTE.roof);
 masonry('Chapel · round sanctuary','cylinder',[-68,22,0],[30,26,30],PALETTE.pale);
 add('Chapel · bell cupola','sphere',[-68,40,0],[20,12,20],PALETTE.roof);
 masonry('Treasury · round tower','cylinder',[68,19,0],[34,22,34],PALETTE.dark);
 add('Royal residence · oval hall','capsule',[0,20,66],[62,22,30],PALETTE.pale);
 add('Royal garden · fountain basin','cylinder',[0,3,38],[16,2,16],PALETTE.water);
 masonry('Royal garden · fountain column','cylinder',[0,7,38],[3,7,3],PALETTE.pale);
 add('Royal garden · fountain crown','sphere',[0,11,38],[5,5,5],PALETTE.gold);
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,x=Math.cos(a)*118,z=Math.sin(a)*118;
  masonry('Royal standard · stone plinth '+(i+1),'cylinder',[x,3,z],[5,6,5],PALETTE.pale);
  add('Royal standard · pole '+(i+1),'cylinder',[x,12,z],[.8,18,.8],PALETTE.dark);
  add('Royal standard · finial '+(i+1),'sphere',[x,22,z],[2,2,2],PALETTE.gold);
 }
 // Radial paved avenues are narrow capsules, not long rectangular slabs.
 for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*105,z=Math.sin(a)*105;add('Citadel · radial avenue '+(i+1),'capsule',[x,1.3,z],[8,1.1,86],PALETTE.pale,[0,-a,0]);}
 return out;
}
