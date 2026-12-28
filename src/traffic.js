import {roadAxis} from './frontage.js'
import {fleetMesh,streetFleet} from './play/garage.js'
import * as T from 'three'
import {midnight} from './cameos.js'
import {actor,resetActor} from './people.js'
import {intersects} from './layout.js'
import {boxContact,openFrame} from './impact.js'
export {streetAt} from './street-parking.js'
const {cos,sin,abs,hypot,min,max,PI}=Math

// In this frame, right of +X is +Z. Positive lateral offset is to the
// driver's right. Follow the bend as well as the painted straightaways.
const ease=T.MathUtils.smoothstep
function course(l,t){
 const x=l.x+t*l.dir.x
 if(l.route)return {x,z:l.z+t*l.dir.z,angle:l.route.angle}
 if(l.north){
   const z=l.z+t
   const slope=z<-12.6?-1.5/22.4:-2.5/35.2
   return {x:115.3+slope*(z+12.6)-2.15,z,angle:Math.atan2(-1,slope)}
 }
 const side=l.dir.x
 function line(x){
   const bay=l.pullIn?3.5*(1-ease(abs(x-1),.45,7.8)):0
   const gap=side>0?2.54+.62*(1-ease(abs(x+25),1,7))-.68*(1-ease(abs(x+3.3),3.3,9)):2.9+bay
   return roadAxis(x)+side*gap
 }
 const angle=(side>0?0:PI)-Math.atan2(line(x+.55)-line(x-.55),1.1)
 return {x,z:line(x),angle}
}
// Slow, one-way approaches. Traffic yields before pedestrians and other
// vehicles. A stopped car is still occupied until it is taken or wrecked.
export function traffic(outside,player,place,camera,impact){
 const view=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),3)
 function unseen(q){
   if(distance(player,q)<18)return false
   if(distance(player,q)>236)return true
   if(!camera)return distance(player,q)>74
   view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   sphere.center.set(q.x,.8,q.z)
   return !view.intersectsSphere(sphere)
 }
 const {scene,boxes,fleet,people}=outside,cars=[]
 const models=fleet.filter(m=>!m.bus&&!m.bike).slice(0,3)
 const distance=(m,q)=>hypot(m.x-q.x,m.z-q.z)
 function add(attach,barriers,north=false,route=null){
   const lanes=route?[[route.x,route.z,route.angle,route.length,0]]:north?[[115.1,-28,-PI/2,47,0]]:[[-52,0,0,148,3],[96,0,PI,148,46]]
   for(const [x,z,angle,length,start] of lanes){
     const dir={x:cos(angle),z:-sin(angle)}
     const kind=route?streetFleet[cars.length%streetFleet.length]:null
     const mesh=kind?fleetMesh(kind,cars.length):new T.Group(),wall={x,z,h:kind==='police'?1.76:1.55}
     const src=models[cars.length%models.length]
     if(!src)continue
     if(!kind)for(const m of src.mesh.children){
       if(!m.isMesh||!m.visible||m.isInstancedMesh||m===src.dent)continue
       const copy=new T.Mesh(m.userData.undamaged||m.geometry,m.material)
       copy.position.copy(m.position);copy.quaternion.copy(m.quaternion);copy.scale.copy(m.scale)
       mesh.add(copy)
     }
     mesh.name='City traffic '+(cars.length+1)
     const m={id:mesh.name,kind,mesh,wall,seat:.91,angle,x:x+dir.x*start,z:z+dir.z*start}
     const lane={x,z,dir,length,start,progress:start,velocity:0,north,route,pullIn:!north&&!route&&dir.x<0}
     if(!route&&!north)lane.z=course(lane,0).z
     Object.assign(m,course(lane,start))
     m.lane=lane
     const clear={x:m.x,z:m.z,w:abs(dir.x)*4.7+abs(dir.z)*2.16,d:abs(dir.x)*2.16+abs(dir.z)*4.7}
     if(boxes.concat(barriers).some(b=>!b.broken&&intersects(clear,b))||
        people.some(p=>abs(p.x-m.x)<clear.w/2+.5&&abs(p.z-m.z)<clear.d/2+.5))continue
     mesh.userData.vehicle={bike:false,proxy:wall}
     scene.add(mesh)
     const pilot=actor(scene,[3,8,2,6,9,13][cars.length%6],m.x,m.z,angle+PI/2,!north&&!route&&!cars.length?'musk':null)
     if(pilot.guest)midnight(mesh)
     pilot.g.visible=false
     if(pilot.distant)pilot.distant.visible=false
     m.pilot=lane.pilot=pilot
     attach({vehicles:[m]},barriers)
     cars.push(m)
     if(route)return m
   }
 }
 function update(dt,occupied,selected){
   outside.malmo?.curb?.update(outside,player,dt,unseen,place,occupied,selected)
   outside.stockholm?.curb?.update(outside,player,dt,unseen,place,occupied,selected)
   outside.malmo?.traffic?.update(player,dt,unseen,place,selected||occupied)
   outside.stockholm?.traffic?.update(player,dt,unseen,place,selected||occupied)
   for(const m of cars){
     if(!m.pilot||m===occupied)continue
     const l=m.lane,{dir}=l
     if(m.wrecked||m.airTime||m.tumble||m.vx||m.vz||m.yawRate||m.tyres?.size){
       l.velocity=0;l.parked=true
       if(m.wrecked)m.pilot=null
     }
     if(l.parked||l.route&&distance(m,player)>145)continue
     // Keep nearby yielding and collision checks at full rate. On a
     // constrained device, batch distant drivers into smaller updates.
     let step=dt
     if(l.route&&outside.trafficPressure>=2&&distance(m,player)>72){
       l.elapsed=(l.elapsed||0)+dt
       if(l.elapsed<.09)continue
       step=min(.14,l.elapsed)
     }
     l.elapsed=0
     const probe={}
     function free(t,commit=false){
       const q=course(l,t),c=abs(cos(q.angle)),s=abs(sin(q.angle))
       if(l.route?.city&&outside.malmo.nav.car(m,q.x,q.z,dir.x,-dir.z))return false
       if(l.route?.stock&&outside.stockholm.blockedCar(m,q.x,q.z,dir.x,-dir.z))return false
       probe.x=q.x;probe.z=q.z
       probe.w=c*4.52+s*1.95;probe.d=s*4.52+c*1.95
       const blocks=p=>!p.hidden&&(p.level||0)<1.9&&abs(p.x-probe.x)<probe.w/2+.5&&abs(p.z-probe.z)<probe.d/2+.5
       if(blocks(player)||people.some(blocks))return false
       return !boxes.some(b=>{
         if(b.broken||b.vehicle===m||!intersects(probe,b))return false
         // Braking lookahead never delivers an impulse. Only the next
         // real pose may hand a lane driver to free body motion.
         const car=b.vehicle||b.responseUnit
         if(impact&&car&&!openFrame(car)&&(!b.responseUnit||car.kind==='patrol')){
           const hit=boxContact(m,q.x,q.z,q.angle,b)
           if(!hit)return false
           if(commit&&l.velocity>.05)impact(m,b,hit)
           return true
         }
         const x=b.x-q.x,z=b.z-q.z
         return abs(x*cos(q.angle)-z*sin(q.angle))<2.26+(b.w*c+b.d*s)/2&&
                abs(x*sin(q.angle)+z*cos(q.angle))<.975+(b.w*s+b.d*c)/2
       })
     }
     // Skip the bay if someone has already taken it. Never snap from the
     // kerb into traffic. Recheck the merge on every step out of the bay.
     if(l.pullIn&&m.x>9&&m.x<15){
       for(let x=8;x>=-6;x-=.5)if(!free(l.x-x)){l.pullIn=false;break}
     }
     const bay=l.pullIn&&!l.visited
     const limit=bay?l.x-1:l.length
     const gap=limit-l.progress
     if(bay&&gap<.035){
       l.rest=(l.rest||0)+dt
       if(l.rest>4.6)l.visited=true
     }
     const cross=!l.north&&!l.route&&[-17,29,64].find(x=>(x-m.x)*dir.x>0&&(x-m.x)*dir.x<10)
     const waiting=p=>abs(p.x-cross)<2.1&&abs(p.z-roadAxis(cross))<6.4&&(p.level||0)<1.8
     const yieldAt=cross&&(waiting(player)||people.some(waiting))&&(cross-m.x)*dir.x>3.9
     const room=min(gap,yieldAt?(cross-m.x)*dir.x-4:Infinity)
     const braking=l.velocity*l.velocity/12+.35
     const red=l.route?.signals?.some(({point,node})=>{
       const dx=point.x-m.x,dz=point.z-m.z
       const ahead=dx*dir.x+dz*dir.z
       return node.userData.lit&&ahead>2.65&&ahead<3.3+braking&&abs(dx*dir.z-dz*dir.x)<5
     })
     const stop=red||m===selected||distance(m,player)<3.6||room<.03||!free(l.progress+min(braking,gap))
     const speed=stop?0:min(cross?3.25:l.pullIn&&abs(m.x-1)<9?2.1:5.4,Math.sqrt(max(0,8*room)))
     m.braking=speed<l.velocity-.05||bay&&gap<.035
     l.velocity=max(0,l.velocity+max(-7*step,min(1.75*step,speed-l.velocity)))
     const t=min(limit,l.progress+l.velocity*step)
     if(t>l.progress&&free(t,true)){
       l.progress=t
       Object.assign(m,course(l,t));place(m)
     }else l.velocity=0
     if(!bay&&gap<.15&&unseen(m)&&unseen(l)&&free(0)){
       l.progress=0;l.visited=false;l.rest=0;l.pullIn=!l.north&&!l.route&&dir.x<0
       Object.assign(m,course(l,0));place(m)
     }
   }
 }
 function eject(m){
   const p=m.pilot
   if(!p)return
   p.home=[p.x,p.z,p.angle];p.additional=true
   p.action='fall';p.t=.98;p.g.visible=true
   people.push(p);m.pilot=null
 }
 function reset(){
   outside.malmo?.curb?.reset()
   outside.stockholm?.curb?.reset()
   outside.malmo?.traffic?.reset()
   outside.stockholm?.traffic?.reset()
   for(const m of cars){
     const l=m.lane,p=l.pilot,i=people.indexOf(p)
     if(i!==-1)people.splice(i,1)
     resetActor(p)
     p.g.visible=false
     if(p.distant)p.distant.visible=false
     l.parked=false;l.elapsed=0;l.rest=0;l.visited=false;l.pullIn=!l.north&&!l.route&&l.dir.x<0;l.progress=l.start;l.velocity=0;m.pilot=p
   }
 }
 return {add,reset,update,eject}
}
