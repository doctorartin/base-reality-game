import {MathUtils as M} from 'three'
import {intersects} from './layout.js'
const {sin,cos,hypot,PI,min,max}=Math
export function descent(p,surface){
 let job,impact=0
 function start(dx,dz,roof,boxes,allowed){
  const n=hypot(dx,dz)
  if(n<.001||p.level<.225||job)return false
  const ux=dx/n,uz=dz/n,at=k=>[p.x+ux*k,p.z+uz*k]
  const height=(x,z)=>roof?surface.roofAt(x,z,p.level+.22):surface.height(x,z,p.level+.21)
  const [u,v]=at(n+.035),edge=height(u,v)
  if(p.level-edge<(roof?.46:.224))return false
  // The heel must clear the old face before the capsule drops. Keep
  // searching past thin nosings, never through an intervening wall.
  for(let k=n+.35;k<n+1.31;k+=.065){
   const [x,z]=at(k),h=height(x,z)
   const level=h+(roof&&h>1.7?.055:0),drop=p.level-level
   if(drop<.2||drop>3.06||h<=1.7&&!allowed(x,z))return false
   if(surface.solid(x,z,p.level,.13))return false
   if(surface.solid(x,z,level,.31)||roof&&h>1.7&&!surface.room(x,z,level))continue
   if(h<=1.7&&boxes.some(b=>!b.broken&&(b.h==null||b.h>level+.08)&&intersects(b,{x,z,w:.63,d:.63})))continue
   const high=drop>.73,heading=Math.atan2(dx,dz)
   job={x:p.x,z:p.z,level:p.level,dx:x-p.x,dz:z-p.z,drop,high,heading,t:0,from:p.angle,duration:high?.56+.23*drop:.23+.22*drop}
   return true
  }
  return false
 }
 function move(dt){
  if(impact){impact=max(0,impact-dt);p.pace=0;return}
  const j=job,t=j.t=min(1,j.t+dt/j.duration)
  const ease=(a,b)=>M.smoothstep(t,a,b)
  const k=j.high?ease(.13,.59):ease(0,1)
  p.x=j.x+j.dx*k;p.z=j.z+j.dz*k
  p.level=j.level-j.drop*ease(j.high?.43:.21,.95)
  const turn=j.heading-j.from
  p.angle=j.from+Math.atan2(sin(turn),cos(turn))*ease(0,.29)+(j.high?PI*(ease(0,.31)-ease(.75,1)):0)
  p.pace=0
  if(t===1)job=null
 }
 function pose(fall){
  if(!fall&&!job&&!impact)return
  const t=job?.t||0,w=sin(PI*t),a=fall?.t||0,hit=impact/.94
  const brace=Math.sin(hit*PI)
  p.trunk.rotation.x+=fall?-.21+.15*sin(a*8):.68*brace+w*(job?.high?.5:.23)
  p.body.position.y-=.53*brace+.15*w
  p.body.rotation.z+=fall?.21*sin(a*6):-.69*brace
  for(const l of p.limbs){
    const s=l.s
    if(fall){
      l.arm.rotation.z=s*(1.71+.73*sin(a*12+s))
      l.arm.rotation.x=-1.24+.92*cos(a*11+s)
      l.elbow.rotation.x=-.8+.51*sin(a*7)
      l.hip.rotation.x=-.45+s*.56*sin(a*10)
      l.knee.rotation.x=.74+s*.62*cos(a*10)
    }else{
      l.hip.rotation.x-=brace*(1+s*.4)+w*(.48+s*.58)
      l.knee.rotation.x+=brace*1.6+w*(.87+s*.55)
      l.arm.rotation.x-=brace*.95+w*(job?.high?1.57-.92*cos(PI*t):.45)
      l.arm.rotation.z+=s*(.55*brace+.45*w)
      l.elbow.rotation.x-=w*.82
    }
  }
 }
 return {start,move,pose,get landing(){return impact?1-impact/.94:null},get active(){return !!(job||impact)},land(){impact=.94},reset(){impact=0;job=null}}
}
