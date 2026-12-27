import {climbPipe} from './human/traverse.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {intersects} from './layout.js'
const {abs,hypot,sin,PI}=Math

// Downpipes are described by their source facade, including its outward
// normal. Keep them separate from the baked wall so one can be outlined.
export function downpipes(outside,p,terrain){
 const list=[]
 const zinc=new T.MeshStandardMaterial({color:0x646665,roughness:.48,metalness:.37})
 let flight
 function add(root){
  for(const pipe of root.userData.downpipes||[]){
   const {x,z,nx,nz,h}=pipe
   const parts=[new T.CylinderGeometry(.063,.063,h-.17,12).translate(0,h/2+.085,0)]
   for(let y=.4;y<h;y+=1.75){
    parts.push(new T.CylinderGeometry(.082,.082,.052,12).translate(0,y,0),new T.BoxGeometry(.061,.08,.134).translate(0,y,-.066))
   }
   parts.push(new T.CylinderGeometry(.067,.067,.2,12).rotateX(-PI*.27).translate(0,.12,.064))
   const mesh=new T.Mesh(mergeGeometries(parts),zinc)
   mesh.position.set(x+nx*.115,0,z+nz*.115)
   mesh.rotation.y=Math.atan2(nx,nz)
   mesh.name='Rainwater downpipe'
   root.add(mesh)
   list.push({...pipe,mesh,root,label:'Drainpipe · Tap to climb'})
  }
 }
 function landing(d){
  if(d.site)return d.site
  const {x,z,nx,nz,h}=d
  const supports=(u,v)=>abs(terrain.height(u,v,h+.13)-h)<.14
  for(const inset of [.78,1.14,1.62])for(const offset of [0,.49,-.49,1,-1]){
   const u=x-inset*nx+offset*nz,v=z-inset*nz-offset*nx
   if(![-.32,0,.32].every(a=>[-.32,0,.32].every(b=>supports(u+a,v+b)))||terrain.solid(u,v,h))continue
   return d.site={x:u,z:v,level:h+.04,supports,yaw:Math.atan2(nx,nz),drain:d}
  }
  return d.site=null
 }
 function focus(high,museum){
  if(flight)return flight.d
  if(high){
   const d=high.drain
   return d&&hypot(high.x-p.x,high.z-p.z)<1.55?d:null
  }
  for(const d of list){
   const {x,z,nx,nz}=d,dx=p.x-x,dz=p.z-z
   if(!d.root.visible||dx*nx+dz*nz<.23||hypot(dx,dz)>2.05)continue
   if(d.museum){if(museum.focus())return d;continue}
   if(!landing(d))continue
   const foot={x:x+nx*.72,z:z+nz*.72}
   if([.25,.5,.75,1].some(t=>outside.boxes.some(b=>!b.broken&&intersects({x:T.MathUtils.lerp(p.x,foot.x,t),z:T.MathUtils.lerp(p.z,foot.z,t),w:.55,d:.55},b))))continue
   d.foot=foot
   return d
  }
  return null
 }
 function start(d,down){
  const length=1.42+d.h/2.95
  flight={d,t:down?length:0,length,down}
 }
 function move(dt,arrive){
  const {d,length,down}=flight,{foot,site,h,nx,nz}=d
  const t=flight.t=T.MathUtils.clamp(flight.t+(down?-dt:dt),0,length)
  const k=T.MathUtils.smoothstep(t,length-.78,length)
  const approach=T.MathUtils.smoothstep(t,0,.44)
  if(!down&&!flight.start)flight.start={x:p.x,z:p.z}
  const from=flight.start||foot
  for(const a of ['x','z'])p[a]=T.MathUtils.lerp(T.MathUtils.lerp(from[a],foot[a],approach),site[a],k)
  p.angle=Math.atan2(-nx,-nz)
  p.pace=0;p.level=(h+.04)*T.MathUtils.smootherstep(t,.39,length-.54)+.28*sin(k*PI)
  if(down?t===0:t===length){flight=null;arrive(down?null:site)}
 }
 function pose(){
  if(!flight)return
  const {t,length,d}=flight
  const settle=T.MathUtils.smoothstep(t,length-.72,length)
  const weight=T.MathUtils.smoothstep(t,.12,.43)*(1-settle)
  climbPipe(p,d.x,d.z,weight)
  const brace=Math.sin(settle*PI)
  p.trunk.rotation.x+=.68*brace
  for(const l of p.limbs){
    l.hip.rotation.x-=(.92+.48*l.s)*brace
    l.knee.rotation.x+=(1+.31*l.s)*brace
    l.arm.rotation.x-=.57*brace
  }
 }
 return {add,focus,start,move,pose,reset(){flight=null},get moving(){return !!flight},get list(){return list}}
}
