// SPDX-License-Identifier: MIT
// Solve in the actual shoulder's frame. This keeps the pose compatible
// with different heights, widths, coat cuts and stair contacts.
import {Vector3,Quaternion,MathUtils} from 'three'
const down=new Vector3(0,-1,0),point=new Vector3(),shoulder=new Vector3(),fore=new Vector3()
const q=new Quaternion(),lower=new Quaternion(),inverse=new Quaternion()
const {min,max,sqrt,sin}=Math
const {smoothstep:fade,clamp}=MathUtils
function reach(l,w,splay,low){
 const {arm,elbow,s}=l
 const a=-elbow.position.y,b=.311
 point.sub(arm.position)
 const d=clamp(point.length(),.082,a+b-.001)
 point.normalize()
 const along=(a*a-b*b+d*d)/(2*d)
 shoulder.set(s*splay,low,-.13)
 shoulder.addScaledVector(point,-point.dot(shoulder)).normalize()
 shoulder.multiplyScalar(sqrt(max(0,a*a-along*along))).addScaledVector(point,along)
 fore.copy(point).multiplyScalar(d).sub(shoulder).normalize()
 q.setFromUnitVectors(down,shoulder.normalize())
 lower.setFromUnitVectors(down,fore.applyQuaternion(inverse.copy(q).invert()))
 arm.quaternion.slerp(q,w)
 elbow.quaternion.slerp(lower,w)
}
export function hold(l,target,w,splay,low){
 l.arm.parent.worldToLocal(point.copy(target))
 reach(l,w,splay,low)
}
function toTrunk(a,b,x,y,z){
 point.set(x,y,z).applyMatrix4(b.trunk.matrixWorld)
 a.trunk.worldToLocal(point)
}
function shoulders(a,b,w,t){
 // Offset the cheeks, shift weight onto the leading foot and keep wrists
 // at different heights on opposing sides of the embrace.
 a.trunk.rotation.z+=.123*w
 a.trunk.rotation.x+=a.head?.114*w:.031*w
 if(a.head){
   a.head.rotation.y+=.31*w
   a.head.rotation.z+=.08*w
 }
 a.body.position.x-=.024*w
 a.nwPose=true
 for(const l of a.limbs){
   l.hip.rotation.z+=.042*w
   l.hip.rotation.x+=.073*l.s*w
   if(l.foot)l.foot.rotation.x-=.073*l.s*w
 }
 a.trunk.updateWorldMatrix(true,false)
}
function wrap(a,b,w,t){
 for(const l of a.limbs){
   const high=l.s>0,back=b.festival?-.207:-.125
   const pat=high?.025*max(0,sin((t-.53)*14)):0
   toTrunk(a,b,-l.s*.086,high?.372:.193,back-pat)
   reach(l,w,1.3,high?-.07:-.49)
 }
}
export function punchPose(a,b,t){
 if(!a?.limbs||!b?.trunk||a.guest||b.guest)return
 const w=fade(t,.085,.254)*(1-fade(t,.279,.48))
 if(!w)return
 const loaded=fade(t,0,.117)*(1-fade(t,.118,.213))
 a.trunk.rotation.y+=.12*w-.26*loaded
 a.trunk.rotation.x+=.047*w
 a.body.position.z+=.046*w
 a.nwPose=true
 for(const l of a.limbs){
   l.hip.rotation.x+=l.s*.137*w
   l.knee.rotation.x+=.126*w
   if(l.foot)l.foot.rotation.x-=.126*w
 }
 b.trunk.updateWorldMatrix(true,false)
 a.trunk.updateWorldMatrix(true,false)
 toTrunk(a,b,.044,.58,.128)
 reach(a.limbs[0],w,.72,-.74)
}
export function pairedPose(a,b,clock,refused){
 if(!b||a.guest||b.guest||!a.limbs||!b.trunk)return
 if(a.action==='hug'&&b.action==='hug'){
   const w=fade(clock,.116,.488)*(1-fade(clock,1.48,2.035))
   shoulders(a,b,w,clock)
   shoulders(b,a,w,clock)
   wrap(a,b,w,clock)
   wrap(b,a,w,clock)
 }else if(a.action==='strike'&&!a.heldArcade&&!a.combo){
   punchPose(a,b,clock)
 }else if(refused){
   const w=fade(clock,0,.24)*(1-fade(clock,.33,.74))
   for(const l of a.limbs){
     l.arm.rotation.z+=l.s*.39*w
     l.elbow.rotation.x-=.44*w
   }
   a.trunk.rotation.z-=.067*w
 }
}
