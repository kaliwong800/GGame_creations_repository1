export function stepMascotTag(state,width,dt){
 const size=28,maxX=Math.max(0,width-size),step=Math.min(Math.max(dt,0),.05);
 const next={x:state.x.map(v=>Math.max(0,Math.min(maxX,v))),vx:[...state.vx],facing:[...state.facing],it:state.it,cooldown:Math.max(0,state.cooldown-step),phase:state.phase+step};
 if(width<=size)return {...next,x:[0,0],vx:[0,0]};
 const chaser=next.it,runner=1-chaser,gap=next.x[runner]-next.x[chaser],direction=gap===0?next.facing[chaser]:Math.sign(gap);
 const desired=[0,0];desired[chaser]=direction*23;desired[runner]=-direction*15+Math.sin(next.phase*2.1)*2.5;
 for(let i=0;i<2;i++){next.vx[i]+=(desired[i]-next.vx[i])*Math.min(1,step*4);next.x[i]+=next.vx[i]*step;if(next.x[i]<=0){next.x[i]=0;next.vx[i]=Math.abs(next.vx[i]);}else if(next.x[i]>=maxX){next.x[i]=maxX;next.vx[i]=-Math.abs(next.vx[i]);}if(Math.abs(next.vx[i])>.4)next.facing[i]=Math.sign(next.vx[i]);}
 if(next.cooldown<=0&&Math.abs(next.x[0]-next.x[1])<25){next.it=1-next.it;next.cooldown=1.05;}
 return next;
}
export function mountMascotTag(arena){
 if(!arena)return()=>{};
 const actors=[...arena.querySelectorAll('.mascot')];if(actors.length!==2)return()=>{};
 let state={x:[12,Math.max(12,arena.clientWidth-42)],vx:[17,-12],facing:[1,-1],it:0,cooldown:0,phase:0},last=0,frame=0,stopped=false;
 const render=()=>actors.forEach((actor,i)=>{actor.style.transform=`translate3d(${state.x[i]}px,0,0) scaleX(${state.facing[i]})`;actor.classList.toggle('is-it',state.it===i);actor.classList.add('is-running');});
 const tick=now=>{if(stopped)return;const dt=last?Math.min((now-last)/1000,.05):0;last=now;state=stepMascotTag(state,arena.clientWidth,dt);render();frame=requestAnimationFrame(tick);};
 const resize=()=>{const maxX=Math.max(0,arena.clientWidth-28);state.x=state.x.map(x=>Math.min(maxX,x));render();};
 window.addEventListener('resize',resize,{passive:true});render();frame=requestAnimationFrame(tick);
 return()=>{stopped=true;cancelAnimationFrame(frame);window.removeEventListener('resize',resize);};
}
