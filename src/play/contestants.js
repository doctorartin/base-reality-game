import {actor,resetActor} from '../people.js'
import {dressOfficer} from '../polis.js'
import {separation} from './rules.js'

const {cos,sin,atan2,min,max,hypot}=Math
export const heading=(a,b)=>atan2(a.z-b.z,b.x-a.x)
export function laneAt(p,angle,side){
  return {x:p.x+side*sin(angle),z:p.z+side*cos(angle),angle}
}

// A local driver shares the fleet, solid vehicle sections and contact
// handling. Advance no farther than the first blocked substep. Delay at a
// blockage costs the driver time, never an instant jump back to schedule.
export function raceDriver(route,vehicle,car){
  const line=route.points,ends=[0]
  for(let i=1;i<line.length;i++)ends.push(ends[i-1]+separation(line[i],line[i-1]))
  const total=ends.at(-1),pace=total/(route.rival/1000-1.6)
  let distance=0,speed=0,index=1
  car.rider=true
  function move(dt){
    if(car.wrecked||car.tumble||car.airTime||car.totaled||car.inverted||car.contactTime>0||car.vx||car.vz){
      speed=0;return
    }
    const a=line[index-1],b=line[index]
    const path=heading(a,b),d=ends[index]-ends[index-1]
    const bend=index<line.length-1?heading(b,line[index+1])-path:0
    const to=ends[index]-distance,curve=1-Math.cos(bend)
    const target=to<12?pace*(1-.63*curve):pace
    speed=max(0,min(speed+dt*4.3,max(speed-dt*7,target)))
    car.braking=speed>target
    let time=dt
    while(time>0){
      const step=min(.32/max(1,speed),time)
      time-=step
      const next=min(ends[index],distance+speed*step)
      const t=(next-ends[index-1])/d,turn=min(1,max(0,(6-to)/6))
      const q=laneAt({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},
        path+turn*.5*atan2(sin(bend),cos(bend)),-1.42)
      const gap=hypot(q.x-car.x,q.z-car.z)
      const f=min(1,max(.02,speed*step)/(gap||1))
      const angle=car.angle+max(-step*2.7,min(step*2.7,atan2(sin(q.angle-car.angle),cos(q.angle-car.angle))))
      if(!vehicle.position(car,car.x+f*(q.x-car.x),car.z+f*(q.z-car.z),angle)){
        speed=0;car.braking=true;return
      }
      distance=next
      if(distance>=ends[index]){
        if(index<line.length-1)index++
        return
      }
    }
  }
  return {car,move,get finished(){return distance>=total},lead(run,p){
    return Math.round(ends[run.index]-separation(p,line[run.index])-distance)
  }}
}

// At most two uniformed responders OR one invented character. Reuse these
// three ordinary rigs across retries instead of allocating new actors or
// borrowing somebody's named character from an existing street.
export function contestants({outside,player,reactions,clear,releaseActor,warn,sight}){
  const {scene,people}=outside,pool=[]
  let chase=null,subject=null,linger=0
  function place(slot,point,angle){
    let p=pool[slot]
    if(!p){
      p=pool[slot]=actor(scene,[6,7,9][slot],point.x,point.z,angle,null,slot+21)
      if(slot<2)dressOfficer(p,!!slot)
      p.additional=true
      p.streetClear=(x,z)=>clear(x,z)
    }
    p.home=[point.x,point.z,angle]
    resetActor(p)
    p.g.visible=true
    if(!people.includes(p)){
      people.push(p);scene.add(p.g)
      if(p.distant)scene.add(p.distant)
    }
    return p
  }
  function remove(p){
    if(!p)return
    const i=people.indexOf(p)
    if(i===-1)return
    p.angry=false
    people.splice(i,1)
    releaseActor(p)
    p.g.removeFromParent()
    p.distant?.removeFromParent()
  }
  function reset(){
    if(chase)chase.active=false
    chase=subject=null
    linger=0
    for(const p of pool)remove(p)
  }
  function target(route){
    const q=route.points.at(-1),a=route.points.at(-2)
    if(!clear(q.x,q.z)||people.some(p=>separation(p,q)<.75))return false
    subject=place(2,q,atan2(a.x-q.x,a.z-q.z))
    return true
  }
  function pursuers(route,index){
    const a=route.points[index-1],b=route.points[index]
    for(let i=0;i<2;i++){
      const prior=pool[i]
      // Give a nearby pursuing character priority over respawning. Reuse a
      // trailing officer out of sight on a checked portion of the last leg.
      if(index>1&&prior&&separation(prior,player)<18)continue
      const last=index===1?b:route.points[index-2]
      const angle=heading(a,last)
      let found
      for(const [d,side] of [[i?6.6:4.5,i?-1.31:1.31],[4.5,0],[6.6,0],[8.5,0],[2.4,0],[1.4,0]]){
        if(d>separation(a,last)-.5)continue
        const x=a.x+cos(angle)*d+sin(angle)*side,z=a.z-sin(angle)*d+cos(angle)*side
        if(clear(x,z)&&hypot(player.x-x,player.z-z)>1.5&&
           !people.some(p=>p!==prior&&hypot(p.x-x,p.z-z)<.91)){
          place(i,{x,z},angle-Math.PI/2)
          found=true;break
        }
      }
      if(!found&&!prior)return false
    }
    const [close,far]=pool
    if(!people.includes(close)||!people.includes(far))return false
    if(chase)chase.active=false
    const turn=chase={close,far,active:true,clear:sight,step(){
      if(!turn.active)return true
      warn()
      return false
    }}
    reactions.rehearse(chase)
    return true
  }
  function stop(){
    if(chase)chase.active=false
    chase=null
    // Keep an active paired action and the existing game reaction intact.
    linger=subject?4.6:1.6
  }
  function age(dt){
    if(linger&&(!reactions.partner||!pool.includes(reactions.partner))&&(linger-=dt)<=0)reset()
  }
  return {pursuers,target,age,reset,stop,get subject(){return subject}}
}
