const TAG_COOLDOWN_SECONDS=3.0;
export function stepMascotTag(state,width,dt){
 const size=28,maxX=Math.max(0,width-size),step=Math.min(Math.max(dt,0),.05);
 const next={x:state.x.map(v=>Math.max(0,Math.min(maxX,v))),vx:[...state.vx],facing:[...state.facing],it:state.it,cooldown:Math.max(0,state.cooldown-step),phase:state.phase+step};
 if(width<=size)return {...next,x:[0,0],vx:[0,0]};
 const chaser=next.it,runner=1-chaser,gap=next.x[runner]-next.x[chaser],direction=gap===0?next.facing[chaser]:Math.sign(gap);
 const desired=[0,0];desired[chaser]=direction*23;
 // Both actors travel in the same direction: the runner stays ahead while
 // the faster chaser closes the gap, creating an actual chase instead of a collision.
 desired[runner]=direction*15+Math.sin(next.phase*2.1)*2.5;
 for(let i=0;i<2;i++){next.vx[i]+=(desired[i]-next.vx[i])*Math.min(1,step*4);next.x[i]+=next.vx[i]*step;if(next.x[i]<=0){next.x[i]=0;next.vx[i]=Math.abs(next.vx[i]);}else if(next.x[i]>=maxX){next.x[i]=maxX;next.vx[i]=-Math.abs(next.vx[i]);}if(Math.abs(next.vx[i])>.4)next.facing[i]=Math.sign(next.vx[i]);}
 if(next.cooldown<=0&&Math.abs(next.x[0]-next.x[1])<25){next.it=1-next.it;next.cooldown=TAG_COOLDOWN_SECONDS;}
 return next;
}
export function mountMascotTag(arena){
 if(!arena)return()=>{};
 const actors=[...arena.querySelectorAll('.mascot')];if(actors.length!==2)return()=>{};
 // The arena spans the complete footer lane. Measure its actual rendered width
 // after layout, with a safe fallback for the first frame on mobile browsers.
 const measure=()=>Math.max(160,arena.getBoundingClientRect().width||arena.clientWidth||window.innerWidth);
 let arenaWidth=measure();
 let state={x:[14,Math.max(14,arenaWidth-42)],vx:[18,15],facing:[1,1],it:0,cooldown:0,phase:0},last=0,frame=0,stopped=false;
 const render=()=>actors.forEach((actor,i)=>{actor.style.transform=`translate3d(${state.x[i]}px,0,0) scaleX(${state.facing[i]})`;actor.classList.toggle('is-it',state.it===i);actor.classList.add('is-running');});
 const tick=now=>{if(stopped)return;const dt=last?Math.min((now-last)/1000,.05):0;last=now;state=stepMascotTag(state,arenaWidth,dt);render();frame=requestAnimationFrame(tick);};
 const resize=()=>{arenaWidth=measure();const maxX=Math.max(0,arenaWidth-28);state.x=state.x.map(x=>Math.min(maxX,x));render();};
 window.addEventListener('resize',resize,{passive:true});
 const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;
 observer?.observe(arena);
 render();frame=requestAnimationFrame(tick);
 return()=>{stopped=true;cancelAnimationFrame(frame);window.removeEventListener('resize',resize);observer?.disconnect();};
}
