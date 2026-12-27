// SPDX-License-Identifier: MIT
// Action poses in the existing swept lanes. The game owns each motion
// path, duration, cancellation and landing. Never move a collision proxy.
import {MathUtils as M,Vector3} from 'three'
import {hold} from './contact.js'
const {abs,min,max,cos,sin,PI,hypot}=Math
const {lerp:mix,smoothstep:fade}=M
const wrist=new Vector3()
function shift(p,u,v,w){
 p.nwPose=true
 p.body.position.x+=u
 p.body.position.y+=v
 p.body.position.z+=w
}
export function ledge(p,f){
 const {t,top,rise,base}=f
 const climb=!!f.target,high=climb&&rise>.91,arc=sin(PI*t)
 const push=fade(t,0,.139)*(1-fade(t,.139,.29))
 const cushion=fade(t,.73,.886)*(1-fade(t,.886,1))
 const tuck=fade(t,.1,.44)*(1-fade(t,.58,.907))
 const torso=fade(t,0,.27)*(1-fade(t,.71,.99))
 const support=high?fade(t,.21,.356)*(1-fade(t,.57,.749)):
   !climb&&top>.73?fade(t,.08,.23)*(1-fade(t,.29,.45)):0
 const span=hypot(f.dx,f.dz)||1
 const x=f.dx/span,z=f.dz/span
 const lip=climb?min(.48,span*.52):min(.57,span*.43)
 const elevation=climb?base+rise:top
 if(!climb)p.g.position.y+=arc*(top+.106)
 shift(p,(high?.04:-.088)*tuck,-.086*push-.101*cushion,(high?.124:.041)*torso)
 p.trunk.rotation.x+=torso*(high?.31+.44*t:.49)+.23*cushion+.16*push
 p.trunk.rotation.y+=tuck*(high?.109:-.32)
 p.trunk.rotation.z+=tuck*(high?.14:-.35)
 for(const l of p.limbs){
    const first=l.s>0,phase=cos(PI*t)*l.s
    const knee=fade(t,first?.09:.18,first?.36:.49)*(1-fade(t,first?.51:.65,first?.84:.936))
    l.arm.rotation.x+=arc*((high?-1.77:-.94)+phase*.76)
    l.arm.rotation.z+=l.s*arc*.78
    l.elbow.rotation.x-=.63*arc
    l.hip.rotation.x-=knee*(high?1.86:1.55)+.51*phase*arc+.41*(push+cushion)
    l.hip.rotation.z+=l.s*.13*knee
    l.knee.rotation.x+=knee*1.76+.81*(push+cushion)
    if(l.foot)l.foot.rotation.x-=.44*arc+.4*(push+cushion)
    if(support&&(high||!first)){
      wrist.set(f.x+x*lip+z*l.s*.191,elevation+.038,f.z+z*lip-x*l.s*.191)
      hold(l,wrist,support,1.3,-.88)
    }
 }
}
export function climbPipe(p,x,z,weight){
 if(weight<=0)return
 // Alternate planted and reaching hands as a function of actual elevation.
 // Descending moves through the same contact heights in reverse.
 const cycle=p.level/.684,phase=sin(cycle*PI*2)
 shift(p,.054*phase*weight,-.036*abs(phase)*weight,.143*weight)
 p.trunk.rotation.x=mix(p.trunk.rotation.x,.224,weight)
 p.trunk.rotation.y+=weight*.177*phase
 p.trunk.rotation.z-=.105*weight*phase
 for(const l of p.limbs){
   const f=cycle+(l.s>0?.5:0),u=f-Math.floor(f)
   const travel=fade(u,.44,1),reach=p.level+1.546+.684*(travel-u+.15)
   const out=.086*sin(PI*travel),a=p.angle
   wrist.set(x+.024*l.s*cos(a)-out*sin(a),reach,z-.024*l.s*sin(a)-out*cos(a))
   hold(l,wrist,weight,.52,-1.19)
   l.grip?.(weight*(.88-.54*sin(travel*PI)))
   const pull=weight*(.91+l.s*.64*phase)
   l.hip.rotation.x=mix(l.hip.rotation.x,-1,weight)-pull*.19-l.s*.56*phase*weight
   l.hip.rotation.z+=l.s*.264*weight
   l.knee.rotation.x=mix(l.knee.rotation.x,1.34+.57*l.s*phase,weight)
   if(l.foot)l.foot.rotation.x=-.37*weight
 }
}
export function ascend(p,t,down,anchor){
 const load=fade(t,0,.16)*(1-fade(t,.8,1)),a=p.angle
 const stride=sin(t*PI*4.4)*(down?-1:1),target=sin(t*PI)
 shift(p,.017*stride*load,-.067*target,0)
 p.trunk.rotation.x-=(down?.28:.187)*load
 p.trunk.rotation.y+=.13*load*stride
 p.trunk.rotation.z+=.083*stride*load
 for(const l of p.limbs){
   // The cable originates in the upper palm.
   const upper=l.s>0
   const grab=(upper?.312:.267)+.062*target
   wrist.set(p.x+sin(a)*grab+cos(a)*.045,
    p.level+(upper?1.755:1.49)+(upper?.056:-.059)*stride,p.z+cos(a)*grab-sin(a)*.045)
   hold(l,wrist,load,.95,-.75)
   l.grip?.(.85*load)
   l.hip.rotation.x+=(-.73-.32*stride*l.s)*load
   l.knee.rotation.x+=(1.1-.27*stride*l.s)*load
   if(l.foot)l.foot.rotation.x-=.41*load
   if(upper)l.elbow.localToWorld(anchor.set(0,-.309,.025))
 }
}
