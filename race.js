// 100 Hz simulation. The same code runs in the game and verifies submitted runs.
export const levels=[
 {name:'Skyline Run',difficulty:'Easy',par:28,gaps:[3.2,4,4.5,4.8,5],centers:[0,0,1,-1,0,0],widths:[14,13,13,12,12,14],
 tasks:[['jump'],['slide'],['drone','jump'],['slide','jump'],['jump','drone'],['slide']]},
 {name:'Grid Shift',difficulty:'Medium',par:34,gaps:[4,5,4.8,5.4,5.2,5.8,5.3],centers:[0,1.8,4,-1.4,-3,1,3,0],widths:[13,9,7,8,9,8,7,12],
 tasks:[['jump','slide'],['drone','sweep'],['slide','jump'],['sweep','drone'],['jump','sweep'],['drone','slide'],['sweep','jump'],['drone']]},
 {name:'Blackout',difficulty:'Hard',par:42,gaps:[5.1,5.8,5.4,11.8,5.8,6,5.4,6.1,5.8],centers:[0,-2,1,1,1,4,0,-3,1,0],widths:[11,8,7,7,8,6,7,6,7,11],
 tasks:[['sweep','slide'],['drone','jump'],['slide','sweep'],['jump'],['drone','slide'],['sweep','jump'],['slide','drone'],['jump','sweep'],['sweep','drone'],['jump','slide']]}
];

export const chargeTime=1.6;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
export function createRun(level,emit=()=>{}){
 const l=levels[level],roofs=[],tasks=[],shards=[],walls=[],P={},keys={};
 let a=-6;
 l.centers.forEach((x,i)=>{
  const b=a+30,w=l.widths[i];
  roofs.push({x,a,b,w,i,check:i%3===0&&i<l.centers.length-1});
  l.tasks[i].forEach((type,j)=>tasks.push({type,x,s:a+(!i&&!j&&!level?16:!j?11:21),w,i,done:false}));
  shards.push({x:x+(i%2?1:-1)*Math.min(1.85,w*.2),s:a+(!i&&!level?10:16),i,got:false});
  if(l.gaps[i]>8||i===1){
   const long=l.gaps[i]>8;
   walls.push({x:x+(long?1.6:w/2-.2),start:b-6,end:b+l.gaps[i]+4,long,i});
  }
  a=b+(l.gaps[i]||0)
 });
 const finishLine=roofs.at(-1).b-3,toast=m=>emit('toast',m);
 let finished=false,wallRide=false,ticks=0,elapsed=0,score=0,combo=1,cp=0,retries=0,shardCount=0,killCount=0,scoreAtCp=0,deathTime=0,shot=null,moveX=0,moveY=0;
function award(base,msg){let amount=Math.round(base*combo);score+=amount;combo=Math.min(5,combo+.25);toast(msg+' +'+amount)}
function spawn(){
 let r=roofs[cp];Object.assign(P,{x:r.x,s:r.a+(cp?3:6),y:0,vx:0,vy:0,vs:0,yaw:0,pitch:-.105,ground:true,slide:false,wall:false,wallUsed:0,coyote:.1,buffer:0,cool:0,lean:0,eye:1.62,impact:0});
 deathTime=0;shot=null;
}
function fail(why){
 if(deathTime)return;retries++;combo=1;score=scoreAtCp;deathTime=.64;toast(why);
 for(let w of walls)if(w.i>=cp)w.scored=false;
 for(let t of tasks)if(t.i>=cp){t.done=t.blasted=false;t.disabled=0};
 for(let s of shards)if(s.i>=cp)s.got=false;
 shardCount=shards.filter(s=>s.got).length;killCount=tasks.filter(t=>t.blasted).length;
}
function pulse(){
 if(deathTime||P.cool>0)return;
 P.cool=chargeTime;emit('blast');
 const cs=Math.cos(P.yaw),sn=Math.sin(P.yaw);
 function within(x,s){
  const dx=x-P.x,ds=s-P.s,along=dx*sn+ds*cs;
  return along>-.5&&along<=15&&Math.abs(dx*cs-ds*sn)<4.25+.13*along
 }
 const candidates=tasks.filter(t=>!t.done&&['sweep','drone'].includes(t.type)&&!(t.disabled>elapsed)&&within(obstacleX(t),t.s));
 const target=candidates.sort((a,b)=>Math.abs(a.s-P.s)-Math.abs(b.s-P.s))[0];
 const shard=shards.find(o=>!o.got&&within(o.x,o.s));
 shot={age:0,x:P.x+sn*12,y:P.y+P.eye+12*Math.sin(P.pitch),s:P.s+cs*12,hit:!!(target||shard)};
 if(target){
  shot.x=obstacleX(target);shot.s=target.s;shot.y=target.type==='drone'?1.2:.58;
  if(target.type==='drone'){target.blasted=target.done=true;killCount++;award(350,'Drone down')}
  else{target.disabled=elapsed+2;toast('Laser offline')}
 }else if(shard){
  shot.x=shard.x;shot.y=1.2;shot.s=shard.s;shard.got=true;shardCount++;award(175,'Shard pulled')
 }
}
function obstacleX(t){return t.x+Math.sin(elapsed*(level===2?2.3:1.7)+t.i)*t.w*.28}
function step(dt){
 elapsed=++ticks/100;
 if(deathTime){deathTime-=dt;if(deathTime<=0){spawn();toast('Checkpoint')}return}
 const mx=moveX+(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),mz=moveY+(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);
 const norm=Math.max(1,Math.hypot(mx,mz)),cs=Math.cos(P.yaw),sn=Math.sin(P.yaw);
 P.impact*=.91;P.slide=P.ground&&!!(keys.ShiftLeft||keys.ShiftRight);
 const target=P.slide?12.1:10.8,blend=1-Math.exp(-(P.ground?14:5.2)*dt);
 P.vx+=((cs*mx+sn*mz)/norm*target-P.vx)*blend;
 P.vs+=((cs*mz-sn*mx)/norm*target-P.vs)*blend;
 P.cool=Math.max(0,P.cool-dt);if(shot&&(shot.age+=dt)>.5)shot=null;P.buffer=Math.max(0,P.buffer-dt);
 if(P.ground)P.coyote=.14;else P.coyote=Math.max(0,P.coyote-dt);
 if(P.buffer&&P.coyote){P.vy=9.12;P.buffer=0;P.coyote=0;P.ground=P.slide=false}
 let old=P.s;P.s+=P.vs*dt;P.x+=P.vx*dt;
 let wall=walls.find(w=>P.s>=w.start&&P.s<=w.end&&P.x<w.x+.45&&P.x>w.x-(w.long?3.75:1.45));
 if(wall&&P.y>-1){P.x=Math.min(wall.x-.34,P.x)}
 const run=!!(wall&&keys.Space&&!P.ground&&P.vs>4&&P.y>-.3&&P.wallUsed<1.85);
 if(run){if(!P.wall&&P.wallUsed===0&&!wall.scored){wall.scored=true;award(100,'Wall run')}P.wallUsed+=dt;P.vy=clamp(P.vy,-.45,3.2);P.x+=(wall.x-.69-P.x)*dt*3.3}
 P.wall=run;P.lean+=((run?-.175:-.009*P.vx)-P.lean)*dt*8;
 let prevY=P.y;P.vy-=(run?5:22)*dt;P.y+=P.vy*dt;
 const r=roofs.find(o=>P.s>=o.a-.24&&P.s<=o.b+.12&&Math.abs(P.x-o.x)<o.w/2+.13);
 if(r&&prevY>=-.16&&P.y<=0&&P.vy<=0){
  if(!P.ground){P.impact=clamp(-P.vy/10,.1,1);if(P.wallUsed>.1){wallRide=true;toast('Wall landing')}}
  P.slide=!!keys.ShiftLeft;P.ground=true;P.y=P.vy=P.wallUsed=0;
  if(r.check&&r.i>cp&&P.s>=r.a+3){cp=r.i;award(200,'Checkpoint');scoreAtCp=score}
 }else P.ground=false;
 P.eye+=((P.slide?.72:1.62)-P.eye)*Math.min(1,dt*17);
 if(P.y<-4.2)return fail('Missed roof');
 for(let t of tasks){
  if(t.done||Math.abs(P.s-t.s)>5||Math.abs(P.x-t.x)>t.w/2+.08)continue;
  let dx=Math.abs(P.x-obstacleX(t)),ds=t.s-P.s;

  if(Math.abs(ds)<.52){
   if(t.type==='jump'&&P.y<.75)return fail('Jump the orange rail');
   if(t.type==='slide'&&!P.slide)return fail('Slide under violet');
   if(t.type==='sweep'&&!(t.disabled>elapsed)&&P.y<.67&&dx<t.w*.23+.24)return fail('Laser hit');
   if(t.type==='drone'&&dx<1.18&&P.y<1.68)return fail('Drone hit');
  }
  if(ds<-.56&&old<t.s+.57&&P.y>=-.12){t.done=true;award(t.type==='drone'?60:125,{jump:'Hurdle',slide:'Slide',sweep:'Laser clear',drone:'Dodge'}[t.type])}
 }
 for(let s of shards)if(!s.got&&Math.abs(P.s-s.s)<1&&Math.abs(P.x-s.x)<.96&&P.y>-.1){s.got=true;shardCount++;award(175,'Shard')}
 if(P.s>=finishLine&&r===roofs.at(-1)&&P.y>=0)finished=true
}


 function tick(x,y,yaw,buttons){
  if(finished)return;
  moveX=x/100;moveY=y/100;P.yaw=yaw/10000;
  keys.ShiftLeft=!!(buttons&1);keys.Space=!!(buttons&2);
  if(buttons&4)P.buffer=.175;
  if(buttons&8)pulse();
  step(.01);
 }
 function snapshot(){return {P,roofs,tasks,shards,walls,finishLine,elapsed,ticks,score,combo,cp,retries,shardCount,killCount,deathTime,shot,finished,wallRide}}
 spawn();
 return {tick,snapshot,obstacleX}
}
// Inputs are delta encoded by tick. No scores or times from the UI are trusted.
export function replay(level,frames,total){
 if(![0,1,2].includes(level)||!Number.isInteger(total)||total<1500||total>18000||!Array.isArray(frames)||!frames.length||frames.length>total)return null;
 let prev=-1;
 for(const row of frames){
  if(!Array.isArray(row)||row.length!==5||!row.every(Number.isSafeInteger))return null;
  let [n,x,y,yaw,b]=row;
  if(n<=prev||n>=total||Math.abs(x)>100||Math.abs(y)>100||Math.abs(yaw)>31416||b<0||b>15)return null;
  prev=n;
 }
 const run=createRun(level);
 let k=0,x=0,y=0,yaw=0,b=0;
 for(let t=0;t<total;t++){
  if(frames[k]?.[0]===t)[,x,y,yaw,b]=frames[k++];
  run.tick(x,y,yaw,b)
 }
 const result=run.snapshot();
 return result.finished&&result.ticks===total?{ticks:total,points:result.score}:null
}
