import {startMotion,clamp} from '../chassis.js'
import {sound} from '../soundscape.js'
const {cos,sin,abs,min,max,hypot,exp}=Math

// Surface thrust is slow to reverse. Preserve a little of the old lateral
// velocity as the hull swings round. A short waterjet carves more tightly.
export function steerBoat(m,steer,power,h,clear,strike){
  const jet=m.kind==='jetski',p=m.spec
  const old=m.speed,target=power*(power<0?p.reverse:p.top)*(1-(m.wear?.power||0))
  const rate=abs(target)<abs(old)||old*target<0?p.brake:p.launch*(1-.66*(old/p.top)**2)
  const speed=m.speed+=clamp((target-old)/(rate*h))*rate*h
  m.load+=(abs(power)-m.load)*(1-exp(-h*4))
  m.steering+=(steer-m.steering)*(1-exp(-h*p.rack))
  const yaw=-(jet?1.77:.84)*m.steering*clamp(speed/(jet?3.9:5.7))*(1-(m.wear?.steer||0))
  m.turn+=(yaw-m.turn)*(1-exp(-h*(jet?7.2:4.7)))
  const a=m.angle+h*(m.turn+m.hitYaw),c=cos(a),s=sin(a)
  m.hitYaw*=exp(-h*3.35)
  const drift=(m.vx*s+m.vz*c)*exp(-h*(jet?6.7:3.74)*(1-(m.wear?.grip||0)))
  m.vx=c*speed+s*drift;m.vz=-s*speed+c*drift
  const x=m.x+h*m.vx,z=m.z+h*m.vz
  m.time+=h
  m.pitch+=(.009*sin(m.time*3.1)+.063*abs(speed)/p.top+.0059*(speed-old)/h-m.pitch)*(1-exp(-h*6))
  m.roll+=(-clamp(m.turn*speed/13)*(jet?.325:.135)-m.roll)*(1-exp(-h*4.5))
  m.lift=.023*sin(m.time*2.7)+.035*abs(speed)/p.top
  if(clear(m,x,z,a)){
    m.x=x;m.z=z;m.angle=a
    return true
  }
  if(hypot(m.vx,m.vz)>.87&&strike?.(m,x,z,a))return false
  // Bank or another boat. A glancing pass along the bank is allowed,
  // provided the entire hull still fits, including both ends in a turn.
  if(clear(m,x,z,m.angle)){
    m.x=x;m.z=z;m.turn=0
  }else if(abs(m.vx)>.12&&clear(m,x,m.z,a)){
    m.x=x;m.angle=a;m.vz=0;m.speed=m.vx*c
  }else if(abs(m.vz)>.12&&clear(m,m.x,z,a)){
    m.z=z;m.angle=a;m.vx=0;m.speed=-m.vz*s
  }else{
    m.vx=m.vz=m.speed=m.turn=0
    return false
  }
  return true
}

// An unoccupied craft coasts only on its own water. Never use the
// street solver or a wheel-over-roof rotation for a displaced hull.
export function driftBoat(m,h,clear,strike){
  const x=m.x+h*m.vx,z=m.z+h*m.vz,a=m.angle+h*m.yawRate
  if(clear(m,x,z,a)){m.x=x;m.z=z;m.angle=a}
  else if(clear(m,x,z,m.angle)){m.x=x;m.z=z;m.yawRate=0}
  else if(hypot(m.vx,m.vz)<.87||!strike(m,x,z,a))m.vx=m.vz=m.yawRate=0
  const drag=exp(-h*1.72)
  m.vx*=drag;m.vz*=drag;m.yawRate*=drag
  m.roll*=exp(-h*4);m.pitch*=exp(-h*5)
  if(hypot(m.vx,m.vz)+abs(m.yawRate)<.076)m.vx=m.vz=m.yawRate=m.roll=m.pitch=0
  m.speed=m.vx*cos(m.angle)-m.vz*sin(m.angle)
}

export function cargoLift(outside,notify,free){
  const carried=1.48
  const half=(o,a)=>(o.w*abs(cos(a))+o.d*abs(sin(a)))*.5
  const placed=(o,a)=>1.98+half(o,a)
  function clear(m,obj,x,z,a,d){
    const c=cos(a),s=sin(a)
    for(let i=carried;i<d;i+=.29)if(!free(m,obj,x+i*c,z-i*s))return false
    return free(m,obj,x+c*d,z-s*d)
  }
  function candidate(m){
    let best,d=Infinity
    for(const obj of outside.cargo||[]){
      if(!obj.liftable||obj.lifted||obj.broken||obj.taken||max(obj.w,obj.d)>1.95||
        abs(m.x-obj.x)>3.38||abs(m.z-obj.z)>3.38)continue
      const x=obj.x-m.x,z=obj.z-m.z,c=cos(m.angle),s=sin(m.angle)
      const u=x*c-z*s,v=x*s+z*c
      const gap=u-half(obj,m.angle)-1.87
      if(abs(v)>.49||gap<-.17||gap>.74||gap+abs(v)>=d)continue
      if(!clear(m,obj,m.x,m.z,m.angle,u))continue
      best=obj;d=gap+abs(v)
    }
    return best
  }
  function allowed(m,x,z,a){
    if(!m.loadItem)return true
    const {obj}=m.loadItem
    return clear(m,obj,x,z,a,placed(obj,a))
  }
  function move(m,h){
    const load=m.loadItem
    if(!load)return
    const {obj}=load
    load.t=min(1,max(0,load.t+(load.dropping?-1:1)*h*1.41))
    const t=load.t*load.t*(3-2*load.t)
    const reach=placed(obj,m.angle)
    const distance=reach+(carried-reach)*min(1,t*3.6)
    const x=m.x+distance*cos(m.angle),z=m.z-distance*sin(m.angle)
    m.forks.position.y=t*1.139
    const y=m.mesh.position.y+m.forks.position.y+.1
    if(load.dropping&&!t){
      if(!allowed(m,m.x,m.z,m.angle)){
        load.dropping=false
        notify('Drop blocked · Find clear ground',1000)
        return
      }
      obj.release(x,m.mesh.position.y,z)
      m.loadItem=null;sound.play('wood',m,.7)
    }else obj.lift(x,y,z)
  }
  function toggle(m){
    if(abs(m.speed)>.72){notify('Slow down to use the forks',950);return}
    const load=m.loadItem
    if(load){
      if(load.dropping)return
      if(!allowed(m,m.x,m.z,m.angle)){
        notify('Find clear space to lower the load',1050)
        return
      }
      load.dropping=true
    }else{
      const obj=candidate(m)
      if(!obj){notify('Line up the forks with the load',1000);return}
      m.loadItem={obj,t:0}
      if(!allowed(m,m.x,m.z,m.angle)){m.loadItem=null;return}
      move(m,1/90)
    }
    sound.play('metal',m,.63,.88)
  }
  function release(m){
    if(!m.loadItem)return
    const {obj}=m.loadItem,d=placed(obj,m.angle)
    m.forks.position.y=0;m.loadItem=null
    if(obj.lifted)obj.release(m.x+d*cos(m.angle),0,m.z-d*sin(m.angle))
  }
  return {toggle,allowed,move,release,candidate}
}

export function restoreVehicle(outside,shell,place,occupied){
  function condition(v){
    if(!v)return 0
    const amount=Object.values(v.wear?.zones||{}).reduce((a,b)=>a+b,0)
    const base=v.wrecked||v.totaled||v.inverted?0:max(.02,1-.49*amount-(v.tyres?.size||0)*.20-(v.wear?.cuts||0)*.025)
    return min(1,base+(v.fixed||0))
  }
  function repair(v,dt){
    if(!v||v===occupied()||v.boat||v.retired||v.tumble||v.airTime||
      hypot(v.vx,v.vz)>.235||!(dt>0)||condition(v)>=1)return false
    v.fixed=(v.fixed||0)+min(.1,dt)*.241
    if(condition(v)<1)return true
    outside.restoreTyres?.(v)
    outside.restoreWreck?.(v)
    shell.restore(v)
    v.tyres?.clear()
    v.fixed=0;v.inverted=v.wrecked=v.totaled=false
    startMotion(v);place(v)
    sound.play('metal',v,.51,1.3)
    return true
  }
  return {condition,repair}
}
