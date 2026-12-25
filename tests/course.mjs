import {createRun,replay} from '../race.js'
import assert from 'node:assert/strict'
export function pilot(n,onTick=()=>{}){
 const game=createRun(n),trace=[];
 let prev='',jump=-100
 for(let i=0;i<6000;i++){
  const {P,roofs,tasks,finished,deathTime}=game.snapshot()
  if(finished)break
  const r=roofs.find(o=>P.s>=o.a&&P.s<=o.b),to=roofs.find(o=>P.s<o.b-6)||roofs.at(-1)
  let x=Math.round(Math.max(-.94,Math.min(.94,(to.x-P.x)*.67))*100)
  const o=tasks.find(t=>!t.done&&t.s>=P.s-.9),d=o?.s-P.s
  let b=o?.type==='slide'&&d<3.15?1:0
  if(o?.type==='drone'&&d<7&&!P.cool)b|=8
  if(P.ground&&((r&&r.b-P.s<1.55)||(o&&['jump','sweep'].includes(o.type)&&d<3.6&&d>0))){b|=4;jump=P.s}
  if(P.s-jump<16&&n===2&&P.s>117&&P.s<145)b|=2
  if(deathTime)throw Error(JSON.stringify({n,i,P,o}))
  const input=[x,100,0,b]
  if(input.join()!==prev){trace.push([i,...input]);prev=input.join()}
  game.tick(...input)
  onTick(game,i)
 }
 const result=game.snapshot()
 assert(result.finished)
 assert.deepEqual(replay(n,trace,result.ticks),{ticks:result.ticks,points:result.score})
 assert.equal(replay(n,trace,result.ticks-1),null)
 assert.equal(replay(n,trace,result.ticks+1),null)
 console.log(n,result.ticks,result.score,result.wallRide,trace.length)
 return {course:n,frames:trace,total:result.ticks}
}
if(import.meta.main){
 for(let i=0;i<3;i++)pilot(i)
 const g=createRun(0)
 g.tick(0,0,0,8)
 assert.equal(g.snapshot().shardCount,1)
 for(let i=0;i<200;i++)g.tick(0,100,0,0)
 assert.equal(g.snapshot().retries,1)
 assert.equal(replay(0,[[0,0,500,0,0]],2200),null)
 assert.equal(replay(0,[[0,0,100,0,0]],2200),null)
}
