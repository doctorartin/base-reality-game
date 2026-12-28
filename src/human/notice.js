// SPDX-License-Identifier: MIT
// One hop. Only the original event reaches this function. An observer's
// reaction is never published again. No events in interiors/on other decks.
import {remember,react} from './state.js'
const {abs,hypot,sin,cos,min,atan2}=Math
export function neighbours(player,people,sees,random,act){
 const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
 const seesEvent=(p,at,d,loud)=>{
   if(!p.g.visible||p.armsDealer||p.guided||p.guest||p.action||p.flee||p.angry||p.bump||p.pacified||
      p.ragdoll||abs((p.level||0)-(at.level||0))>1.55)return false
   const front=(at.x-p.x)*sin(p.angle)+(at.z-p.z)*cos(p.angle)
   // Someone very close or a loud impact attracts attention from behind.
   if(d>(loud?6.8:1.75)&&front<-.24*d)return false
   return sees(p,at)
 }
 function respond(p,at,mood,how,time){
   if(!p.mind)return
   react(p,mood,time,at.x,at.z)
   p.mind.response=how
 }
 function leave(p,at){
   p.leaveDaily?.()
   p.flee=2.2+random()*2.9
   p.escape=atan2(p.x-at.x,p.z-at.z)+(random()-.5)*1.25
   respond(p,at,'fear','flee',p.flee+.9)
 }
 function incident(target,owner){
   const at=target||player
   const pool=[]
   let n=0
   for(const p of people){
     if(p.responseGuard)continue
     if(p.angry){n++;continue}
     if(p===target||!p.mind)continue
     const d=distance(p,at)
     if(d>(p.armed?21:15)||!seesEvent(p,at,d,true))continue
     const m=p.mind
     const r=distance(p,player)
     const source=r<=21&&abs((p.level||0)-(player.level||0))<1.6&&
       (player===at||seesEvent(p,player,r,true))
     remember(p,source?'saw-offence':'heard-impact',at.x,at.z)
     const knows=m.encounter?.event==='hurt'||m.encounter?.event==='hit'
     const nerve=m.traits.nerve+(random()-.5)*.24-(knows?.22:0)
     // A bystander can't identify a player on a hidden balcony just because
     // the person they hit was visible. Officers and owners keep priority.
     const canFollow=source&&(p.armed||r<12)&&(!p.dog||p===owner)
     const priority=(p.armed?8:p===owner?4:0)+nerve-r*.021
     pool.push({p,canFollow,priority,nerve})
   }
   pool.sort((a,b)=>b.priority-a.priority)
   for(const {p,canFollow,nerve} of pool){
     if(canFollow&&n<2&&(p.armed||p===owner||!n||nerve>.57)){
       p.leaveDaily?.()
       p.angry=true
       if(p.armed)p.armed.wait=.85
       act(p,'alert')
       respond(p,at,'stern',p.armed?'respond':'defend',6)
       n++
     }else if(p.armed||p.dog||nerve>.58){
       respond(p,at,'startled','watch',1.72)
     }else if(nerve>.33&&p.mind.traits.warmth>.5){
       // The existing shout is audible locally. Dispatch remains limited
       // to officers who perceived the original offence through this loop.
       p.scream++
       respond(p,at,'startled','alert',2.24)
     }else{
       if(nerve<.29)p.scream++
       leave(p,at)
     }
   }
 }
 function notice(at,kind){
   const crash=kind==='impact'
   for(const p of people){
     const m=p.mind
     if(p===at||!m||m.clock<(m.quietUntil||0))continue
     const d=distance(p,at)
     if(d>(crash?10:4.7)||!seesEvent(p,at,d,crash))continue
     if(!crash&&(p.armed||p.cycle||m.mood!=='rest'||m.traits.warmth<.52))continue
     remember(p,crash?'saw-impact':'saw-hug',at.x,at.z)
     m.quietUntil=m.clock+(crash?2:4)
     if(!crash)respond(p,at,'pleased','smile',1.76)
     else if(d<5.7&&m.traits.nerve<.4&&!p.dog&&!p.armed)leave(p,at)
     else respond(p,at,'startled','watch',1.18+min(1,m.traits.nerve))
   }
 }
 return {incident,notice}
}
