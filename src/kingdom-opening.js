const C={stone:'#56545a',light:'#8a8176',dark:'#292b33',floor:'#625c56',gold:'#b58a3f',goldLight:'#e2c27b',red:'#681b27',redDark:'#35121b',purple:'#39205f',purpleDark:'#211333',glass:'#8293a0',iron:'#292a2d',fire:'#ff9b3d'};
let serial=0;
const make=(name,kind,position,scale,color,rotation=[0,0,0],surfaceType='masonry')=>({
 id:'kingdom-'+(++serial),name,kind,position,scale,color,rotation,visible:true,static:true,floorId:'kingdom',
 materialData:{roughness:surfaceType==='metal'?.34:surfaceType==='fabric'?.88:surfaceType==='glass'?.18:.86,metallic:surfaceType==='metal'?.72:surfaceType==='gold'?.78:.08,emission:surfaceType==='emissive'?.38:0,surfaceType}
});
export function buildKingdomOpeningScene(){
 serial=0;const out=[];
 const add=(n,k,p,s,c,r=[0,0,0],t='masonry')=>out.push(make(n,k,p,s,c,r,t));
 const box=(n,x,y,z,sx,sy,sz,c=C.stone,r=[0,0,0],t='masonry')=>add(n,'box',[x,y,z],[sx,sy,sz],c,r,t);
 const cyl=(n,x,y,z,diam,height,c=C.stone,t='masonry')=>add(n,'cylinder',[x,y,z],[diam,height,diam],c,[0,0,0],t);
 const W=42,D=52;
 // Foundation, stone slab floor, and individual inset tiles with alternating worn limestone.
 box('Kingdom foundation',0,-.65,0,W,.9,D,C.dark);
 for(let x=-19;x<=19;x+=4)for(let z=-24;z<=24;z+=4){
  box('Cut limestone floor tile',x,-.12,z,3.92,.22,3.92,((x/4+z/4)%2===0)?'#77716a':'#625e59');
  if(Math.abs(x)<18&&Math.abs(z)<23){
   box('Tile edge inlay',x,-.005,z,3.78,.025,.035,C.gold,[0,0,0],'gold');
   box('Tile edge inlay',x,-.005,z, .035,.025,3.78,C.gold,[0,0,0],'gold');
  }
 }
 // Deep perimeter plinth and block-built walls; each masonry course is articulated.
 for(let x=-18;x<=18;x+=6){
  box('North wall ashlar block',x,4,-25,5.9,8,1.2,C.stone);
  // Leave the full central bay open for the actual arched entrance and doors.
  if(Math.abs(x)>=6)box('South wall ashlar block',x,4,25,5.9,8,1.2,C.stone);
 }
 for(let z=-22;z<=22;z+=6){box('West wall ashlar block',-20,4,z,1.2,8,5.9,C.stone);box('East wall ashlar block',20,4,z,1.2,8,5.9,C.stone);}
 // Continuous upper wall infill closes the visible gaps above the ashlar courses.
 for(let z=-22;z<=22;z+=6){box('West upper wall infill',-20,9.9,z,1.2,3.8,5.9,C.stone);box('East upper wall infill',20,9.9,z,1.2,3.8,5.9,C.stone);}
 for(let x=-18;x<=18;x+=6){box('North upper wall infill',x,9.9,-25,5.9,3.8,1.2,C.stone);if(Math.abs(x)>=6)box('South upper wall infill',x,9.9,25,5.9,3.8,1.2,C.stone);}
 // Gate crown and side returns seal the upper reveal without closing the doorway.
 box('Front gate upper masonry header',0,11.1,24.1,10.8,1.35,2.1,C.light);
 box('Front gate left upper return',-6.2,10.1,24.1,1.2,3.1,2.1,C.stone);
 box('Front gate right upper return',6.2,10.1,24.1,1.2,3.1,2.1,C.stone);
 // Lower plinth, string courses, upper clerestory and deep ceiling ribs.
 for(let y of [0.7,8.2,11.8]){box('North carved string course',0,y,-24.15,41,.34,.7,C.light);box('South carved string course',0,y,24.15,41,.34,.7,C.light);box('West carved string course',-19.15,y,0,.7,.34,53,C.light);box('East carved string course',19.15,y,0,.7,.34,53,C.light);}
 for(let x of [-16,-8,0,8,16]){box('Vault ceiling transverse rib',x,12.7,0,.55,.55,49,C.light);cyl('Vault rib boss',x,12.3,0,.95,.4,C.gold,'gold');}
 box('Vaulted ceiling shadow',0,13.3,0,36,.65,50,C.dark);
 // Massive entrance portal at south end, deep arched reveal, double oak doors and ironwork.
 box('Great doorway left pier',-5.2,5,24.1,2.2,10,2.1,C.light);
 box('Great doorway right pier',5.2,5,24.1,2.2,10,2.1,C.light);
 box('Portal arch spring left',-3.5,10.3,24.1,3.5,1.0,2.1,C.light,[0,0,-28]);
 box('Portal arch spring right',3.5,10.3,24.1,3.5,1.0,2.1,C.light,[0,0,28]);
 box('Portal crown',0,11.4,24.1,3.8,1.2,2.1,C.light);
 box('Recessed oak double door',0,4.8,24.75,8.4,9.4,.42,'#38251d',[0,0,0],'wood');
 for(let x of [-3.1,-1.55,1.55,3.1]){box('Door raised oak panel',x,4.8,24.48,1.2,7.8,.16,'#593b2b');box('Door iron strap',x,4.8,24.35,.16,8,.12,C.iron,[0,0,0],'metal');}
 for(let x of [-.8,.8]){cyl('Forged door handle backplate',x,5.2,24.25,.62,.12,C.gold,'gold');cyl('Forged door pull',x,5.2,24.12,.24,.5,C.gold,'gold');}
 for(let z of [23.9,24.9])box('Door threshold brass strip',0,.12,z,9,.12,.28,C.gold,[0,0,0],'gold');
 // Long royal carpet from entrance to throne; woven border and repeating gold motifs.
 box('Royal carpet underlay',0,.06,2,8,.08,39,C.redDark,[0,0,0],'fabric');
 box('Royal crimson runner',0,.12,2,7.2,.08,38,C.red,[0,0,0],'fabric');
 for(let x of [-3.35,3.35])box('Carpet gold woven border',x,.18,2,.12,.06,38,C.gold,[0,0,0],'gold');
 for(let z=-15;z<=19;z+=3){box('Carpet repeating gold lozenge',0,.2,z,.62,.035,.62,C.gold,[0,45,0],'gold');}
 // Raised throne dais with layered steps, red stair runner, gold nosings.
 for(let i=0;i<5;i++){
  const w=20-i*2.2,z=-8-i*2,y=.4+i*.52;
  box('Throne dais stone step '+i,0,y,z,w,.75,2.2,C.light);
  box('Step polished gold nosing '+i,0,y+.39,z+1.02,w,.08,.16,C.gold,[0,0,0],'gold');
 }
 box('Upper throne platform',0,2.65,-20,16,.8,9,C.dark);
 box('Throne platform crimson carpet',0,3.1,-20,13,.08,7,C.red,[0,0,0],'fabric');
 // Throne carcass, tall back, red velvet upholstery, carved arms and gilded structure.
 box('Royal throne seat',0,4.1,-21,5.8,.65,4,C.gold,[0,0,0],'gold');
 box('Throne seat velvet cushion',0,4.52,-21,4.9,.38,3.2,C.red,[0,0,0],'fabric');
 box('Throne high carved back',0,7.1,-22.5,5.8,6.1,.75,C.gold,[0,0,0],'gold');
 box('Throne crimson velvet backrest',0,7.15,-22.05,4.55,5.05,.18,C.red,[0,0,0],'fabric');
 box('Throne crown crest',0,10.4,-22.5,3.3,.8,.8,C.gold,[0,0,0],'gold');
 for(let x of [-2.9,2.9]){box('Throne carved arm',x,4.95,-21, .65,1.3,3.8,C.gold,[0,0,0],'gold');cyl('Throne lion finial',x,5.8,-19.5,.75,1.1,C.gold,'gold');}
 for(let x of [-2.35,2.35]){cyl('Throne back pillar',x,7.4,-22.55,.48,6.4,C.gold,'gold');cyl('Throne pillar capital',x,10.55,-22.55,.9,.5,C.gold,'gold');}
 // Paired columns with fluted shafts, bases and capitals, framing the dais.
 for(let x of [-12,-8,8,12]){cyl('Fluted royal column base',x, .9,-19,2.3,1.1,C.light);cyl('Royal column shaft',x,5.5,-19,1.45,8.4,C.stone);cyl('Royal column capital',x,10,-19,2.3,1.1,C.gold,'gold');}
 // Red and gold heraldic banners, gold lion-like heraldic reliefs.
 for(let x of [-15,-7.5,7.5,15]){box('Royal purple hanging banner',x,8.6,-23.4,2.4,7,.18,C.purple,[0,0,0],'fabric');box('Banner gold lower hem',x,5.05,-23.28,2.35,.16,.12,C.gold,[0,0,0],'gold');box('Banner heraldic gold sigil',x,9,-23.2,.85,1.2,.1,C.gold,[0,0,0],'gold');}
 // Tall gothic windows on side walls with mullions and deep stone surrounds.
 for(let side of [-1,1])for(let z of [-14,-2,10]){
  box('Gothic window stone recess',side*19.1,7,z,.42,7,4.2,C.dark);
  box('Gothic window pale glass',side*18.82,7,z,.12,5.9,3.1,C.glass,[0,0,0],'glass');
  for(let zz of [-1.2,0,1.2])box('Window vertical mullion',side*18.7,7,z+zz,.18,6,.16,C.light);
  box('Window cross mullion',side*18.7,7,z,.18,.18,3.2,C.light);
  box('Window pointed arch cap',side*19.0,10.6,z,.5,.55,3.9,C.light,[0,0,0]);
 }
 // Wall sconces, torch flames, chandeliers, and warm pools of light.
 for(let side of [-1,1])for(let z of [-20,-8,5,18]){
  box('Forged wall sconce bracket',side*18.1,5.8,z,.55,.18,.25,C.gold,[0,0,0],'gold');
  cyl('Sconce iron cup',side*18,6.3,z,.38,.7,C.iron,'metal');
  add('Sconce flame glow','sphere',[side*15.7,7,z],[.42,.75,.42],C.fire,[0,0,0],'emissive');
 }
 for(let x of [-8,0,8]){cyl('Chandelier gilded stem',x,11.3,2,.3,2.2,C.gold,'gold');for(let a=0;a<6;a++){const ang=a*Math.PI/3;cyl('Chandelier candle arm',x+Math.cos(ang)*1.5,11,2+Math.sin(ang)*1.5,.18,1.4,C.gold,'gold');add('Chandelier flame','sphere',[x+Math.cos(ang)*1.5,11.9,2+Math.sin(ang)*1.5],[.22,.5,.22],C.fire,[0,0,0],'emissive');}}
 // Stone buttresses, carved panels, pilasters and corner guards.
 for(let side of [-1,1])for(let z of [-22,-12,0,12,22]){
  box('Wall pilaster',side*18.7,5.6,z,.95,11,.95,C.light);
  box('Pilaster capital',side*16.4,10.8,z,1.6,.6,1.6,C.gold,[0,0,0],'gold');
  box('Wall recessed carved panel',side*19.15,5.5,z, .14,4.2,2.7,C.dark);
 }
 // Decorative floor medallion, side benches, royal braziers and guards' stands.
 cyl('Royal floor medallion',0,.04,12,3.4,.12,C.gold,'gold');
 cyl('Medallion enamel center',0,.12,12,2.4,.08,C.red,'fabric');
 for(let side of [-1,1]){box('Royal side bench',side*11,.65,5,3.5,1.1,9,'#49382f',[0,0,0],'wood');for(let z of [2,8])box('Bench carved foot',side*11,.25,z,.5,.7,.5,C.gold,[0,0,0],'gold');}
 for(let x of [-13,13]){cyl('Royal brazier foot',x,.8,0,1.2,.5,C.gold,'gold');cyl('Royal brazier stem',x,2.2,0,.55,2.5,C.iron,'metal');cyl('Royal brazier bowl',x,3.6,0,1.8,.6,C.gold,'gold');add('Brazier flame','sphere',[x,4.3,0],[.8,1.4,.8],C.fire,[0,0,0],'emissive');}
 // Entrance side guards and a long approach perspective frame.
 for(let x of [-7,7]){cyl('Entry guard column base',x,.5,17,1.6,.8,C.light);cyl('Entry guard column',x,4,17,1.05,6.5,C.stone);cyl('Entry guard capital',x,7.5,17,1.7,.8,C.gold,'gold');}
 // Two additional paired column bays extend the ceremonial approach to the gate.
 for(let z of [10,3])for(let x of [-11,11]){cyl('Approach colonnade base',x,.5,z,1.65,.8,C.light);cyl('Approach colonnade shaft',x,4.2,z,1.08,6.8,C.stone);cyl('Approach colonnade capital',x,8,z,1.8,.85,C.gold,'gold');}
 return out;
}
