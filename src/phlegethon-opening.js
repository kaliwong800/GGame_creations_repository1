const C={obsidian:'#29232f',dark:'#17131f',rock:'#403641',lava:'#e64a08',ember:'#ff6a12',metal:'#51404a',ash:'#6b5960'};
let serial=0;
const entity=(name,kind,position,scale,color,rotation=[0,0,0],surfaceType='stone')=>({
 id:'phlegethon-'+(++serial),name,kind,position,scale,color,rotation,visible:true,static:true,floorId:'hell',
 materialData:{roughness:surfaceType==='lava'?.38:.94,metallic:surfaceType==='metal'?.24:.04,emission:surfaceType==='lava'?.85:0,surfaceType}
});
export function buildPhlegethonOpeningScene(){
 serial=0;
 const out=[];
 const add=(name,kind,p,s,c,r=[0,0,0],surface='stone')=>out.push(entity(name,kind,p,s,c,r,surface));
 const box=(name,x,y,z,sx,sy,sz,color=C.obsidian)=>add(name,'box',[x,y,z],[sx,sy,sz],color);
 const column=(name,x,y,z,radius,height,color=C.rock)=>add(name,'cylinder',[x,y,z],[radius*2,height,radius*2],color);
 // Lava abyss and the single playable demon-ruin platform.
 add('Phlegethon · lava abyss','plane',[0,-12,0],[900,1,900],C.lava,[0,0,0],'lava');
 box('Obsidian ruin platform',0,-4,0,112,8,112,C.dark);
 box('Raised fractured causeway',0,.18,0,74,.42,72,C.obsidian);
 box('Ember-lit approach',0,.46,17,12,.12,38,C.ash);
 // Towering black-tourmaline volcanic mountain.
 add('Black-tourmaline spire','cone',[0,44,-43],[50,92,50],C.dark,[0,0,3.5]);
 // Broken demon architecture around the starting plaza.
 for(let i=0;i<7;i++){
  const a=Math.PI*2*i/7,h=8+(i%3)*2.4,x=Math.cos(a)*30,z=Math.sin(a)*27;
  column('Broken demon pillar '+(i+1),x,h/2,z,1.1,h,C.rock);
  if(i%2===0)box('Fallen lintel '+(i+1),x,6,z,8,1.1,1.4,C.metal);
 }
 box('Ruined west wall',-20,3,-15,2.2,6,18,C.dark);
 box('Ruined west arch lintel',-11,5.8,-15,18,1.8,2.2,C.dark);
 box('Ruined east wall',19,2,-10,2,4,15,C.dark);
 // Jagged basalt teeth and glowing fissures at the edge.
 for(let i=0;i<12;i++){
  const a=Math.PI*2*i/12,h=5+(i%4)*2,r=2.1+(i%3)*.45;
  add('Basalt tooth '+(i+1),'cone',[Math.cos(a)*48,h/2-1,Math.sin(a)*48],[r*2,h,r*2],C.rock);
 }
 for(let i=0;i<5;i++)add('Ember fissure '+(i+1),'box',[-27+i*13,.42,29],[5.5,.08,.22],C.ember,[0,0,0],'lava');
 // A broken stair approaches the ruined threshold from the starting platform.
 for(let i=0;i<5;i++)box('Ashen stair '+(i+1),0,.25+i*.34,-23-i*2,12,0.5,2.2,C.ash);
 return out;
}
