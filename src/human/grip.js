// SPDX-License-Identifier: MIT
// Curl only the near hand built by relaxedHand(). The first vertex comes
// from the assembler, never a face/colour guess. No per-finger draw calls.
import {MathUtils} from 'three'
const {min,max,sin,cos}=Math
export function handShape(j,start){
 const mesh=j.elbow.children.find(c=>c.isMesh),geo=mesh.geometry
 const p=geo.attributes.position
 if(start>=p.count)return
 const base=p.array.slice(start*3),closed=base.slice(),s=j.s
 // The thumb lies over the curled first two fingers. The remaining three
 // knuckles close progressively, from the little finger toward the index.
 for(let i=0;i<base.length;i+=3){
   const x=base[i],y=base[i+1],z=base[i+2]
   const thumb=i>=base.length-7*10*3
   if(thumb){
     const u=MathUtils.smoothstep(-y,.284,.345)
     closed[i]-=s*.013*u
     closed[i+1]+=.019*u
     closed[i+2]-=.027*u
     continue
   }
   const u=MathUtils.clamp((-y-.305)/.078,0,1)
   const arc=3.82*u
   const ref=.306+max(0,min(.003,z*.13))
   const blend=MathUtils.smoothstep(u,0,.26)
   const palm=x+s*.028*u*u
   closed[i]=x+blend*(palm-x-s*.026*(1-cos(arc)))
   closed[i+1]=y+blend*(-ref-.032*sin(arc)-.018*u-y)
   closed[i+2]=z*(1-.12*u)
 }
 let previous=0
 j.rebindHand=next=>{j.gripGeometry=next;previous=-1}
 j.grip=k=>{
   const active=j.gripGeometry||geo
   if(active!==mesh.geometry||Math.abs(k-previous)<.003&&k!==0||k===previous)return
   const position=active.attributes.position
   const a=position.array,offset=start*3
   for(let i=0;i<base.length;i++)a[offset+i]=base[i]+k*(closed[i]-base[i])
   position.needsUpdate=true
   previous=k
 }
}
