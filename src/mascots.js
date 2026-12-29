const TAG_COOLDOWN_SECONDS=3.0;
const RADIUS=17,DIAMETER=RADIUS*2;
export function stepMascotTag(state,width,height,dt){
 const step=Math.min(Math.max(dt,0),.05),w=Math.max(DIAMETER,width),h=Math.max(DIAMETER,height);
 const next={x:[...state.x],y:[...state.y],vx:[...state.vx],vy:[...state.vy],facing:[...(state.facing||[1,1,1])],it:state.it,cooldown:Math.max(0,state.cooldown-step),phase:state.phase+step};
 const count=next.x.length;
 if(count!==3)throw new Error('Mascot tag requires exactly three characters');
 const runner=(next.it+1)%3,third=(next.it+2)%3;
 const dx=next.x[runner]-next.x[next.it],dy=next.y[runner]-next.y[next.it],length=Math.hypot(dx,dy)||1;
 const chaseX=dx/length,chaseY=dy/length;
 const orbit=next.phase*0.72+third*2.094;
 const desiredX=[0,0,0],desiredY=[0,0,0];
 desiredX[next.it]=chaseX*112;desiredY[next.it]=chaseY*112;
 desiredX[runner]=chaseX*78+Math.cos(next.phase*1.9+runner)*34;
 desiredY[runner]=chaseY*78+Math.sin(next.phase*1.9+runner)*34;
 desiredX[third]=Math.cos(orbit)*92;desiredY[third]=Math.sin(orbit)*72;
 for(let i=0;i<3;i++){next.vx[i]+=(desiredX[i]-next.vx[i])*Math.min(1,step*2.8);next.vy[i]+=(desiredY[i]-next.vy[i])*Math.min(1,step*2.8);next.x[i]+=next.vx[i]*step;next.y[i]+=next.vy[i]*step;
  if(next.x[i]<RADIUS){next.x[i]=RADIUS;next.vx[i]=Math.abs(next.vx[i])*.88;}else if(next.x[i]>w-RADIUS){next.x[i]=w-RADIUS;next.vx[i]=-Math.abs(next.vx[i])*.88;}
  if(next.y[i]<RADIUS){next.y[i]=RADIUS;next.vy[i]=Math.abs(next.vy[i])*.88;}else if(next.y[i]>h-RADIUS){next.y[i]=h-RADIUS;next.vy[i]=-Math.abs(next.vy[i])*.88;}
  if(Math.abs(next.vx[i])>2)next.facing[i]=Math.sign(next.vx[i]);
 }
 // Iterative positional constraint solver. Resolve all three body pairs and
 // arena walls together; a single impulse pass is insufficient when three
 // characters arrive in a tight cluster or are pressed against an edge.
 const clampAxis=(value,max)=>Math.max(RADIUS,Math.min(max-RADIUS,value));
 for(let pass=0;pass<24;pass++){
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){
   let dx=next.x[j]-next.x[i],dy=next.y[j]-next.y[i],distance=Math.hypot(dx,dy);
   if(distance>=DIAMETER)continue;
   if(distance<.001){
    const angle=(i*3+j+1)*2.399963229728653;
    dx=Math.cos(angle);dy=Math.sin(angle);distance=1;
   }
   const nx=dx/distance,ny=dy/distance,overlap=DIAMETER-distance;
   // Equal-mass bumper cars: distribute the positional correction evenly.
   next.x[i]-=nx*overlap*.5;next.y[i]-=ny*overlap*.5;
   next.x[j]+=nx*overlap*.5;next.y[j]+=ny*overlap*.5;
   const relative=(next.vx[j]-next.vx[i])*nx+(next.vy[j]-next.vy[i])*ny;
   if(relative<0){
    const impulse=-relative*.9;
    next.vx[i]-=impulse*nx;next.vy[i]-=impulse*ny;
    next.vx[j]+=impulse*nx;next.vy[j]+=impulse*ny;
   }
   // Re-apply arena constraints inside the solver so wall clamping cannot
   // reintroduce an overlap after the final collision pass.
   next.x[i]=clampAxis(next.x[i],w);next.y[i]=clampAxis(next.y[i],h);
   next.x[j]=clampAxis(next.x[j],w);next.y[j]=clampAxis(next.y[j],h);
  }
 }
 for(let i=0;i<3;i++){next.x[i]=clampAxis(next.x[i],w);next.y[i]=clampAxis(next.y[i],h);}
 const tagDistance=Math.hypot(next.x[next.it]-next.x[runner],next.y[next.it]-next.y[runner]);
 if(next.cooldown<=0&&tagDistance<DIAMETER+3){next.it=runner;next.cooldown=TAG_COOLDOWN_SECONDS;}
 return next;
}
export function mountMascotTag(arena){
 if(!arena)return()=>{};
 const actors=[...arena.querySelectorAll('.mascot')];if(actors.length!==3)return()=>{};
 const measure=()=>{const rect=arena.getBoundingClientRect();return {width:Math.max(DIAMETER,rect.width||window.innerWidth),height:Math.max(DIAMETER,rect.height||window.innerHeight)};};
 let size=measure(),state={x:[size.width*.22,size.width*.5,size.width*.78],y:[size.height*.22,size.height*.48,size.height*.74],vx:[84,-72,55],vy:[62,48,-74],facing:[1,-1,1],it:0,cooldown:0,phase:0},last=0,frame=0,stopped=false;
 const render=()=>actors.forEach((actor,i)=>{actor.style.transform=`translate3d(${state.x[i]-RADIUS}px,${state.y[i]-RADIUS}px,0) scaleX(${state.facing[i]})`;actor.classList.toggle('is-it',state.it===i);actor.classList.add('is-running');actor.style.setProperty('--run-phase',`${state.phase*11+i*2}rad`);});
 const tick=now=>{if(stopped)return;const dt=last?Math.min((now-last)/1000,.05):0;last=now;state=stepMascotTag(state,size.width,size.height,dt);render();frame=requestAnimationFrame(tick);};
 const resize=()=>{const next=measure(),sx=next.width/size.width,sy=next.height/size.height;state.x=state.x.map(x=>x*sx);state.y=state.y.map(y=>y*sy);size=next;render();};
 window.addEventListener('resize',resize,{passive:true});const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;observer?.observe(arena);
 render();frame=requestAnimationFrame(tick);
 return()=>{stopped=true;cancelAnimationFrame(frame);window.removeEventListener('resize',resize);observer?.disconnect();};
}
