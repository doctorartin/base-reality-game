import {Frustum,Matrix4,Sphere} from 'three'
import {streetAt} from '../street-parking.js'
import {unobstructed} from '../motion.js'

const {sin,cos,hypot,PI,abs,min,max,atan2,ceil}=Math
export const turn=a=>atan2(sin(a),cos(a))
const clamp=(x,y)=>min(max(-y,x),y)
const step=PI/4

// Ground truth comes from the current city's collision map. A road centre
// is a preference, never permission to cross a canal, a facade or a car.
export function responseRoad({outside,camera,player,clear,sight,street=streetAt}){
  const frustum=new Frustum(),matrix=new Matrix4(),bounds=new Sphere()
  const solids=[],moving=[],walls=[]
  let bx=Infinity,bz=Infinity,checked=0,look=0
  function refresh(dt=0){
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    if((checked-=dt)>0&&abs(bx-player.x)+abs(bz-player.z)<25)return
    checked=.45;bx=player.x;bz=player.z
    moving.length=solids.length=0
    for(const b of outside.boxes){
      if(b.responseUnit)continue
      if(b.vehicle){moving.push(b);continue}
      if(!b.broken&&abs(b.x-bx)<145+b.w*.5&&abs(b.z-bz)<145+b.d*.5)solids.push(b)
    }
  }
  function visible(q,r){
    bounds.center.set(q.x,(q.level||0)+(q.height||1.8)*.5,q.z)
    // Keep an extra margin round the whole silhouette, including barrels.
    bounds.radius=r??(q.kind==='tank'?8:q.length?hypot(q.length,q.width)*.58+1.6:2.25)
    return frustum.intersectsSphere(bounds)
  }
  function sees(a,b,from,to,ignore){
    const eye={x:a.x,y:(a.level||0)+from,z:a.z}
    const y=(b.level||0)+to
    if(!sight(eye,b,y))return false
    walls.length=0
    for(const p of outside.boxes)if(!p.broken&&p.responseUnit!==a&&p.responseUnit!==b&&
      (!ignore||p.vehicle!==ignore)&&abs(p.x-eye.x)<abs(eye.x-b.x)+p.w*.5&&abs(p.z-eye.z)<abs(eye.z-b.z)+p.d*.5)walls.push(p)
    return unobstructed(eye,b,walls,null,y)
  }
  function space(u,x,z,r,h,avoid=true){
    if(!clear(x,z,r,h))return false
    for(const boxes of [solids,moving,outside.responseVehicles])for(const b of boxes){
      if(b===u||b.broken||b.wall&&b.wall.broken||b.h<.16||(b.floor||0)>h+.05)continue
      if(b.response){
        if(!avoid)continue
        const dx=x-b.x,dz=z-b.z
        if(abs(dx)>6||abs(dz)>6)continue
        const s=sin(b.angle),c=cos(b.angle)
        if(abs(c*dx-s*dz)<b.length*.5+r&&abs(s*dx+c*dz)<b.width*.5+r)return false
      }else if(abs(x-b.x)<b.w*.5+r&&abs(z-b.z)<b.d*.5+r)return false
    }
    return true
  }
  function fits(u,x,z,angle){
    const r=u.width*.5,barrier=u.kind==='barrier'
    const limit=(barrier?u.width:u.length)*.5-(barrier?u.length*.5:r)
    const n=max(1,ceil(limit/r)),a=angle+(barrier?PI/2:0)
    const dx=cos(a)*limit/n,dz=-sin(a)*limit/n
    for(let i=-n;i<=n;i++)if(!space(u,x+i*dx,z+i*dz,barrier?u.length*.5:r,u.height))return false
    return true
  }
  function entry(kind,body,at,dir){
    const foot=!body,barrier=kind==='barrier',heavy=kind==='tank'||kind==='truck'
    const low=foot?21:heavy?40:32
    let best=null,rank=-Infinity
    // A rotating set of candidates around last contact. Never relax the
    // visibility test, even if a narrow street leaves no immediate option.
    look=(look+2.4)%(2*PI)
    for(let i=0;i<32;i++){
      const a=i===0&&barrier?dir:look+i*2.39996
      const d=low+((i*13)%31)*(foot?.56:1.04)
      let x=at.x+d*cos(a),z=at.z-d*sin(a),angle=atan2(z-at.z,at.x-x)
      const road=foot?null:street(outside,x,z)
      if(road){
        if(road.width<body.width+.22)continue
        angle=road.angle
        if((at.x-road.x)*cos(angle)-(at.z-road.z)*sin(angle)<0)angle+=PI
        const lane=barrier?0:max(0,min(1.7,(road.width-body.width)*.36))
        x=road.x+sin(angle)*lane;z=road.z+cos(angle)*lane
      }
      const range=hypot(player.x-x,player.z-z)
      if(range<low||range>100||visible({x,z,kind,height:body?.height,width:body?.width,length:body?.length}))continue
      if(outside.people.some(p=>abs(x-p.x)<(body?.length||1)*.52+.8&&abs(z-p.z)<(body?.length||1)*.52+.8))continue
      if(foot?!space(null,x,z,.34,1.8):!fits(body,x,z,angle))continue
      const open=sees({x,z},at,1.65,1.26)
      const heading=cos(dir)*(x-at.x)-sin(dir)*(z-at.z)
      const cost=(open?40:0)+(road?20:0)+(barrier?heading*.58:0)-range*.42
      if(cost>rank){rank=cost;best={x,z,angle}}
      if(i>8&&open&&(foot||road)&&(!barrier||heading>0))break
    }
    return best
  }

  // Bounded local detour, only scheduled when a direct run is obstructed.
  // Choose the closest reachable node if the goal itself lies inside cover.
  function detour(u,goal,foot){
    const scale=foot?1.52:3.72
    const frontier=[{x:u.x,z:u.z,i:0,j:0,cost:0,key:0,rank:0}],seen=new Set([0])
    let best=null,score=hypot(goal.x-u.x,goal.z-u.z)
    for(let visit=0;frontier.length&&visit<30;visit++){
      let m=0
      for(let j=1;j<frontier.length;j++)if(frontier[j].rank<frontier[m].rank)m=j
      const root=frontier.splice(m,1)[0]
      for(let k=0;k<8;k++){
        const i=root.i+Math.round(cos(k*step)),j=root.j+Math.round(sin(k*step)),key=i+j*128
        if(seen.has(key))continue
        const x=u.x+scale*i,z=u.z+scale*j,dx=x-root.x,dz=z-root.z
        const radius=foot?.34:u.width*.53
        if(!space(u,x,z,radius,u.height||1.8)){seen.add(key);continue}
        if(!space(u,x-dx*.5,z-dz*.5,radius,u.height||1.8))continue
        seen.add(key)
        const cost=root.cost+hypot(dx,dz),left=hypot(goal.x-x,goal.z-z)
        const node={x,z,key,i,j,cost,rank:cost+left*1.38,parent:root}
        frontier.push(node)
        if(left+cost*.12<score){score=left+cost*.12;best=node}
      }
      if(score<scale*1.6)break
    }
    while(best?.parent?.parent)best=best.parent
    return best
  }
  function drive(u,goal,dt,speed,hold){
    const dx=goal.x-u.x,dz=goal.z-u.z,d=hypot(dx,dz),tank=u.kind==='tank'
    u.pathTime-=dt
    if(u.path&&(u.pathTime<=0||hypot(u.x-u.path.x,u.z-u.path.z)<1.9))u.path=null
    if(u.stuck>.34&&u.pathTime<=0){
      u.path=detour(u,goal,false);u.pathTime=1.5
      if(!u.path){u.reverse=.77;u.side*=-1}
    }
    const next=u.path||goal
    let delta=turn(atan2(u.z-next.z,next.x-u.x)-u.angle)
    if(u.reverse>0){u.reverse-=dt;delta*=-1}
    const backing=u.reverse>0
    const target=d<=hold?0:backing?-3.4:min(speed,(d-hold)*1.3+1.4)*max(tank?0:.18,cos(delta))
    u.speed+=clamp(target-u.speed,dt*(target>u.speed?(tank?4.7:7.6):15))
    const turnRate=tank?1.24:min(1.62,.55+abs(u.speed)*.26)
    const steps=max(1,ceil(dt*abs(u.speed)/.75)),s=dt*u.speed/steps
    const steering=clamp(delta,dt*turnRate)/steps
    const oldX=u.x,oldZ=u.z
    for(let i=0;i<steps;i++){
      let moved=false
      for(const da of [steering,0,u.side*dt*turnRate/steps,-u.side*dt*turnRate/steps]){
        const a=u.angle+da,x=u.x+cos(a)*s,z=u.z-sin(a)*s
        if(!fits(u,x,z,a))continue
        u.x=x;u.z=z;u.angle=a;moved=true;break
      }
      if(!moved){u.speed=0;break}
    }
    u.vx=(u.x-oldX)/dt;u.vz=(u.z-oldZ)/dt
    u.stuck=d>hold+1&&hypot(u.vx,u.vz)<.5?u.stuck+dt:0
    if(d<=hold&&abs(u.speed)<.35)u.speed=0
  }
  return {space,fits,drive,detour,entry,visible,sees,refresh}
}
