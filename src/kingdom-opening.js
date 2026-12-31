const C={stone:'#56545a',light:'#8a8176',dark:'#292b33',floor:'#625c56',gold:'#b58a3f',goldLight:'#e2c27b',red:'#681b27',redDark:'#35121b',purple:'#39205f',purpleDark:'#211333',glass:'#8293a0',iron:'#292a2d',fire:'#ff9b3d'};
let serial=0;
const hasCollision=(name,kind)=>{
 if(kind==='box')return /^(Kingdom foundation|(?:North|South|West|East) wall ashlar block|(?:West|East|North|South) upper wall infill|Front gate upper masonry header|Front gate (?:left|right) upper return|Great doorway (?:left|right) pier|Portal arch spring (?:left|right)|Portal crown|Recessed oak double door|Throne dais stone step|Upper throne platform|Royal throne seat|Royal side bench)/.test(name);
 if(kind==='cylinder')return name==='Full-height royal column shaft';
 return false;
};
const make=(name,kind,position,scale,color,rotation=[0,0,0],surfaceType='masonry')=>{
 const collision=hasCollision(name,kind);
 return {
  id:'kingdom-'+(++serial),name,kind,position,scale,color,rotation,visible:true,static:true,floorId:'kingdom',
  physicsData:{bodyType:collision?'static':'none',collision},
  materialData:{roughness:surfaceType==='metal'?.34:surfaceType==='fabric'?.88:surfaceType==='glass'?.18:.86,metallic:surfaceType==='metal'?.72:surfaceType==='gold'?.78:.08,emission:surfaceType==='emissive'?.38:0,surfaceType}
 };
};
export function buildKingdomOpeningScene(){
 serial=0;const out=[];
 const add=(n,k,p,s,c,r=[0,0,0],t='masonry')=>out.push(make(n,k,p,s,c,r,t));
 const box=(n,x,y,z,sx,sy,sz,c=C.stone,r=[0,0,0],t='masonry')=>add(n,'box',[x,y,z],[sx,sy,sz],c,r,t);
 const cyl=(n,x,y,z,diam,height,c=C.stone,t='masonry')=>add(n,'cylinder',[x,y,z],[diam,height,diam],c,[0,0,0],t);
 const W=42,D=72;
 // One anchored mesh per limestone color plus one flat gold-inlay mesh.
 // Keep tile seams and shallow side walls, but discard hidden bottoms and box interiors.
 box('Kingdom foundation',0,-.65,9.5,W,.9,D,C.dark);
 add('Limestone floor tiles light','floorTiles',[0,0,0],[1,1,1],'#77716a',[0,0,0],'masonry');
 add('Limestone floor tiles dark','floorTiles',[0,0,0],[1,1,1],'#625e59',[0,0,0],'masonry');
 add('Tile edge inlay field','floorInlays',[0,0,0],[1,1,1],C.gold,[0,0,0],'gold');
 // Deep perimeter plinth and block-built walls; each masonry course is articulated.
 for(let x=-18;x<=18;x+=6){
  box('North wall ashlar block',x,4,-25,5.9,8,1.2,C.stone);
  // Leave the full central bay open for the actual arched entrance and doors.
  if(Math.abs(x)>=6)box('South wall ashlar block',x,4,43,5.9,8,1.2,C.stone);
 }
 for(let z=-22;z<=40;z+=6){box('West wall ashlar block',-17,4,z,1.2,8,5.9,C.stone);box('East wall ashlar block',17,4,z,1.2,8,5.9,C.stone);}
 // Continuous upper wall infill closes the visible gaps above the ashlar courses.
 for(let z=-22;z<=40;z+=6){box('West upper wall infill',-17,10.6,z,1.2,5.2,5.9,C.stone);box('East upper wall infill',17,10.6,z,1.2,5.2,5.9,C.stone);}
 for(let x=-18;x<=18;x+=6){box('North upper wall infill',x,10.6,-25,5.9,5.2,1.2,C.stone);if(Math.abs(x)>=6)box('South upper wall infill',x,10.6,43,5.9,5.2,1.2,C.stone);}
 // Gate crown and side returns seal the upper reveal without closing the doorway.
 box('Front gate upper masonry header',0,11.1,42.1,10.8,1.35,2.1,C.light);
 box('Front gate left upper return',-6.2,10.1,42.1,1.2,3.1,2.1,C.stone);
 box('Front gate right upper return',6.2,10.1,42.1,1.2,3.1,2.1,C.stone);
 // Lower plinth, string courses, upper clerestory and deep ceiling ribs.
 for(let y of [0.7,8.2,11.8]){box('North carved string course',0,y,-24.15,41,.34,.7,C.light);box('South carved string course',0,y,42.15,41,.34,.7,C.light);box('West carved string course',-16.15,y,9.5,.7,.34,69,C.light);box('East carved string course',16.15,y,9.5,.7,.34,69,C.light);}
 for(let x of [-16,-8,0,8,16]){box('Vault ceiling transverse rib',x,12.7,9.5,.55,.55,69,C.light);cyl('Vault rib boss',x,12.3,9.5,.95,.4,C.light);}
 box('Vaulted ceiling shadow',0,13.3,9.5,42,.65,68,C.dark);
 // Massive entrance portal at south end, deep arched reveal, double oak doors and ironwork.
 box('Great doorway left pier',-5.2,5,42.1,2.2,10,2.1,C.light);
 box('Great doorway right pier',5.2,5,42.1,2.2,10,2.1,C.light);
 box('Portal arch spring left',-3.5,10.3,42.1,3.5,1.0,2.1,C.light,[0,0,-28]);
 box('Portal arch spring right',3.5,10.3,42.1,3.5,1.0,2.1,C.light,[0,0,28]);
 box('Portal crown',0,11.4,42.1,3.8,1.2,2.1,C.light);
 box('South central upper wall infill',0,12.375,43,10.8,1.2,1.25,C.stone);
  // Smooth half-oval masonry spandrel: one continuous curved mesh, flush to the wall face.
  add('Half-oval doorway masonry arch','arch',[0,9.9625,42.1],[8.4,0.925,2.1],C.stone,[0,0,0],'masonry');
 box('Recessed oak double door',0,4.8,42.75,8.4,9.4,.42,'#38251d',[0,0,0],'wood');
 for(let x of [-3.1,-1.55,1.55,3.1]){box('Door raised oak panel',x,4.8,42.48,1.2,7.8,.16,'#593b2b');box('Door iron strap',x,4.8,42.35,.16,8,.12,C.iron,[0,0,0],'metal');}
 for(let x of [-.8,.8]){cyl('Forged door handle backplate',x,5.2,42.25,.62,.12,C.gold,'gold');cyl('Forged door pull',x,5.2,42.12,.24,.5,C.gold,'gold');}
 for(let z of [41.9,42.9])box('Door threshold brass strip',0,.12,z,9,.12,.28,C.gold,[0,0,0],'gold');
 // Long royal carpet from entrance to throne; woven border and repeating gold motifs.
 box('Royal carpet underlay',0,.06,11,8,.08,57,C.redDark,[0,0,0],'fabric');
 box('Royal crimson runner',0,.12,11,7.2,.08,56,C.red,[0,0,0],'fabric');
 for(let x of [-3.35,3.35])box('Carpet gold woven border',x,.18,11,.12,.06,56,C.gold,[0,0,0],'gold');
 for(let z=-15;z<=37;z+=3){box('Carpet repeating gold lozenge',0,.2,z,.62,.035,.62,C.gold,[0,45,0],'gold');}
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
 for(let x of [-2.35,2.35]){cyl('Throne back pillar',x,7.4,-22.55,.48,6.4,C.light);cyl('Throne pillar capital',x,10.55,-22.55,.9,.5,C.light);}
 // One continuous, evenly spaced colonnade on each side of the central aisle.
 // Each bay is a single pillar (not a doubled pair), with a clear two-person passage between rows.
 // Shafts run from the floor to the ceiling and capitals physically meet the roof underside.
 for(const x of [-13,13])for(const z of [-17,-8,1,10,19,28,37]){
  cyl('Continuous colonnade pillar base',x,.65,z,1.55,.9,C.stone);
  cyl('Full-height royal column shaft',x,7.0,z,1.22,12.4,C.stone);
  cyl('Ceiling-connected stone column capital',x,12.85,z,1.55,.9,C.light);
 }
 // Red and gold heraldic banners, gold lion-like heraldic reliefs.
 for(let x of [-15,-7.5,7.5,15]){box('Royal purple hanging banner',x,8.6,-23.4,2.4,7,.18,C.purple,[0,0,0],'fabric');box('Banner gold lower hem',x,5.05,-23.28,2.35,.16,.12,C.gold,[0,0,0],'gold');box('Banner heraldic gold sigil',x,9,-23.2,.85,1.2,.1,C.gold,[0,0,0],'gold');}
 // Tall gothic windows on side walls with mullions and deep stone surrounds.
 for(let side of [-1,1])for(let z of [-14,-2,10]){
  box('Gothic window stone recess',side*16.1,7,z,.42,7,4.2,C.dark);
  box('Gothic window pale glass',side*14.32,7,z,.12,5.9,3.1,C.glass,[0,0,0],'glass');
  for(let zz of [-1.2,0,1.2])box('Window vertical mullion',side*14.2,7,z+zz,.18,6,.16,C.light);
  box('Window cross mullion',side*18.7,7,z,.18,.18,3.2,C.light);
  box('Window pointed arch cap',side*14.5,10.6,z,.5,.55,3.9,C.light,[0,0,0]);
 }
 // Wall sconces, torch flames, chandeliers, and warm pools of light.
 for(let side of [-1,1])for(let z of [-20,-8,5,18]){
  box('Forged wall sconce bracket',side*15.6,5.8,z,.55,.18,.25,C.gold,[0,0,0],'gold');
  cyl('Sconce iron cup',side*14,6.3,z,.38,.7,C.iron,'metal');
  add('Sconce flame glow','flame',[side*13.7,7,z],[.42,.75,.42],C.fire,[0,0,0],'emissive');
 }
 for(let x of [-8,0,8]){cyl('Chandelier gilded stem',x,11.3,2,.3,2.2,C.gold,'gold');for(let a=0;a<6;a++){const ang=a*Math.PI/3;cyl('Chandelier candle arm',x+Math.cos(ang)*1.5,11,2+Math.sin(ang)*1.5,.18,1.4,C.gold,'gold');add('Chandelier flame','flame',[x+Math.cos(ang)*1.5,11.9,2+Math.sin(ang)*1.5],[.22,.5,.22],C.fire,[0,0,0],'emissive');}}
 // Stone buttresses, carved panels, pilasters and corner guards.
 for(let side of [-1,1])for(let z of [-22,-12,0,12,22]){
  box('Wall recessed carved panel',side*16.38,5.5,z,.14,4.2,2.7,C.dark);
 }
 // Decorative floor medallion, side benches, royal braziers and guards' stands.
 cyl('Royal floor medallion',0,.04,12,3.4,.12,C.gold,'gold');
 cyl('Medallion enamel center',0,.12,12,2.4,.08,C.red,'fabric');
 for(let side of [-1,1]){box('Royal side bench',side*11,.65,5,3.5,1.1,9,'#49382f',[0,0,0],'wood');for(let z of [2,8])box('Bench carved foot',side*11,.25,z,.5,.7,.5,C.gold,[0,0,0],'gold');}
 for(let x of [-13,13]){cyl('Royal brazier foot',x,.8,0,1.2,.5,C.gold,'gold');cyl('Royal brazier stem',x,2.2,0,.55,2.5,C.iron,'metal');cyl('Royal brazier bowl',x,3.6,0,1.8,.6,C.gold,'gold');add('Brazier flame','flame',[x,4.3,0],[.8,1.4,.8],C.fire,[0,0,0],'emissive');}
 // Former extra entrance and doubled approach pillars removed; the continuous colonnade above replaces them.
 return out;
}
