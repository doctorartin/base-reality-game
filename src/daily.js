import {errand,approaching} from './human/routines.js'
import {react} from './human/state.js'
import {seating} from './seat.js'
import {intersects} from './layout.js'
const {hypot,cos,sin,atan2,random,min,max}=Math
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const face=(a,b)=>atan2(b.x-a.x,b.z-a.z)
const busy=p=>p.guided||p.action||p.flee>0||p.bump||p.ragdoll||p.angry||p.dog
const smooth=x=>x*x*(3-2*x)

// A route remains the commuter's home. Errands borrow the same seat,
// bicycle, body and controls as the player. No extra crowd models.
export function routines({people,boxes,fleet},vehicle){
 function setup(p){
  p.commute=errand(p,people,boxes,fleet)
  if(!p.track)p.walkSpeed=.98+random()*.42
  p.delay=2+random()*7
  // Determine the standing mark without releasing a reserved seat/bike.
  // Action selection can fail after testing this mark against the crowd.
  function departure(){
    if(p.cycle){
      const {bike,side}=p.cycle
      for(const s of [side,-side]){
        const x=bike.x-sin(bike.angle)*s*1.5,z=bike.z-cos(bike.angle)*s*1.5
        if(clear(x,z,.62,.62,bike))return {x,z}
      }
      return null
    }
    if(!p.resting?.active)return p
    const x=p.x+sin(p.angle)*.88,z=p.z+cos(p.angle)*.88
    return clear(x,z,.62,.62)?{x,z}:null
  }
  p.dailyExit=departure
  function leave(mark=departure()){
    if(p.cycle)p.cycle.bike.rider=null
    if(p.resting)p.resting.reset()
    if(mark&&mark!==p){p.x=mark.x;p.z=mark.z}
    if(p.chat?.with.chat?.with===p)p.chat.with.chat=null
    p.chat=p.resting=p.outing=p.cycle=null
    p.wait=0
  }
  p.leaveDaily=leave
  function clear(x,z,w,d,ignore){
    const area={x,z,w,d}
    return !boxes.some(b=>!b.broken&&(!ignore||b!==ignore&&b.vehicle!==ignore)&&intersects(area,b))&&
      !people.some(q=>q!==p&&!q.hidden&&Math.abs(q.x-x)<w/2+.39&&Math.abs(q.z-z)<d/2+.39)
  }
  function choose(player){
    p.delay=8+random()*11
    if(!p.track)p.walkSpeed=.97+random()*.45
    if(dist(p,player)<2.7)return
    if(!p.track&&!p.armed&&vehicle&&random()<.58){
      for(const bike of fleet){
        if(!vehicle.canBorrow(bike)||dist(p,bike)>8||dist(player,bike)<4)continue
        const dx=cos(bike.angle),dz=-sin(bike.angle)
        // Ride out only through an open end of a rack.
        const x=bike.x+dx*1.52,z=bike.z+dz*1.52
        if(!clear(x,z,.67,.67,bike)||!clear(x+dx*2.7,z+dz*2.7,.67+4.9*Math.abs(dx),.67+4.9*Math.abs(dz),bike))continue
        p.outing={x,z,bike,time:8};return
      }
    }
    if(!p.track&&!p.armed&&random()<.55){
      const b=boxes.find(b=>b.kind==='bench'&&b.seat!=null&&!b.broken&&!b.taken&&dist(p,b)<5&&
        sin(b.seat)*(p.x-b.x)+cos(b.seat)*(p.z-b.z)>.6&&dist(b,player)>3)
      if(b){
        p.outing={x:b.x+.83*sin(b.seat),z:b.z+.83*cos(b.seat),bench:b,time:6}
        return
      }
    }
    const q=!p.armed&&!p.guest&&people.find(q=>q!==p&&q.daily&&!q.armed&&!q.guest&&!q.commute&&q.g.visible&&!busy(q)&&
      Math.abs((p.level||0)-(q.level||0))<.39&&!q.resting&&!q.chat&&!q.cycle&&!q.outing&&
      dist(p,q)>1&&dist(p,q)<2.85&&clear((p.x+q.x)/2,(p.z+q.z)/2,.4,.4,q))
    if(q){
      const time=4+random()*3
      p.chat={with:q,time,lead:true};q.chat={with:p,time,lead:false}
      q.delay=10+random()*10
    }else if(random()<.53){
      p.wait=.65+random()*2.4
      if(p.armed)p.stopFor=p.wait
      else if(p.wait>2.42&&!p.guest&&p.mind?.mood==='rest')react(p,'phone',p.wait-.1)
    }
  }
  p.daily=(dt,player,crowd)=>{
    if(!p.commute&&!p.chat&&!p.resting&&!p.wait&&!p.outing&&!p.cycle&&(p.delay-=dt)<=0)choose(player)
    if(p.stopFor>0)p.stopFor-=dt
    if(p.cycle){
      const c=p.cycle,b=c.bike,dx=cos(b.angle),dz=-sin(b.angle)
      if(b.retired||b.hitTime||b.airTime||b.vx||b.vz||b.rider!==p){leave();return false}
      if(c.pull){
        const a=c.pull,k=smooth(a.t=min(1,a.t+dt*1.35))
        b.x=a.x+1.52*dx*k;b.z=a.z+1.52*dz*k;vehicle.rollBike(b)
        p.angle=atan2(dx,dz);p.x=a.x+1.52*dx+k*c.side*dz;p.z=a.z+1.52*dz-k*c.side*dx
        if(a.t===1)c.pull=null
        return true
      }
      const lead={x:b.x+dx*1.4,z:b.z+dz*1.4}
      if(c.distance>7.5||dist(player,lead)<1.9||
          !clear(lead.x,lead.z,.67,.67,b))c.end=true
      c.mount=min(1,max(0,c.mount+dt*(c.end?-1.7:1.55)))
      c.speed=c.end?0:c.mount<1?0:min(3,c.speed+dt*2)
      const step=c.speed*dt
      c.distance+=step;b.x+=step*dx;b.z+=step*dz
      vehicle.rollBike(b)
      const weight=smooth(c.mount)
      p.angle=atan2(dx,dz)
      p.x=b.x-.146*dx+(1-weight)*c.side*dz
      p.z=b.z-.146*dz-(1-weight)*c.side*dx
      p.stride+=step*1.35;p.pace=0
      if(!c.mount&&c.end)leave()
      return true
    }
    if(p.resting){
      const rise=(p.wait-=dt)<0||dist(p,player)<2.6
      if(!p.resting.update(dt,0,rise?1:0,boxes,[...people,player].filter(q=>q!==p),true))leave()
      return true
    }
    if(p.chat){
      const q=p.chat.with
      if((p.chat.time-=dt)<=0||busy(q)||dist(p,q)>3||!q.g.visible){leave();return false}
      const delta=face(p,q)-p.angle
      p.angle+=atan2(sin(delta),cos(delta))*min(1,dt*6)
      p.pace=0;return true
    }
    if(p.outing){
      const o=p.outing,b=o.bike,d=dist(p,o)
      if((o.time-=dt)<0||dist(player,p)<1.9||b&&!vehicle.canBorrow(b)||o.bench?.taken){leave();return false}
      if(d>.14){
        const scale=min(1,dt*p.walkSpeed/d)
        crowd(p,(o.x-p.x)*scale,(o.z-p.z)*scale,boxes,dt)
        return true
      }
      p.outing=null;p.pace=0
      if(b){
        const dx=cos(b.angle),dz=-sin(b.angle)
        const side=[.55,-.55].find(s=>clear(o.x+s*dz,o.z-s*dx,.65,.65,b))
        if(!side)return false
        p.cycle={bike:b,side,mount:0,speed:0,distance:0}
        b.rider=p
        // Walk the bike out of the rack before swinging a leg over.
        p.cycle.pull={x:b.x,z:b.z,t:0}
      }else{
        const rest=seating(p)
        if(rest.sit(o.bench,boxes,people.filter(q=>q!==p))){
          p.resting=rest;p.wait=5+random()*9
        }
      }
      return true
    }
    if(p.wait>0){p.wait=Math.max(0,p.wait-dt);p.pace=0;return true}
    if(p.commute)return p.commute(player,dt,crowd,clear)
    if(p.track&&(p.routeScan=(p.routeScan||0)-dt)<=0){
      p.routeScan=.22
      const q=p.track[p.dest],k=(p.walkSpeed||1)/Math.max(.5,dist(q,p))
      if(approaching(p,fleet,(q.x-p.x)*k,(q.z-p.z)*k)){p.wait=.24;p.pace=0;return true}
    }
    return false
  }
  p.dailyPose=()=>{
    if(p.resting){
      p.resting.pose()
      if(p.resting.stage==='rest'&&p.mind&&p.mind.mood==='rest'&&p.wait>4.65&&!p.resting.looked){
        p.resting.looked=true
        react(p,'phone',3.76)
      }
    }
    if(p.chat){
      p.trunk.rotation.y+=.124*sin(p.chat.time*2.35)
      p.trunk.rotation.z+=.05*cos(p.chat.time*2.18)
      const t=p.chat.time,turn=(Math.sin(t*1.5)>0)===p.chat.lead
      if(p.head)p.head.rotation.x+=.062*sin(t*5)
      const arm=p.limbs[+p.chat.lead]
      if(turn){
        arm.arm.rotation.x-=.4+.22*cos(t*5)
        arm.elbow.rotation.x-=.96+.19*sin(t*5)
        arm.arm.rotation.z+=arm.s*.19
      }
    }
    if(p.cycle){
      const c=p.cycle,k=smooth(c.mount)
      p.body.position.y+=(c.bike.seat-.821)*k
      p.trunk.rotation.x+=.38*k
      for(const l of p.limbs){
        const phase=l.s*sin(p.stride)
        l.hip.rotation.x-=k*(.79+phase*.32)
        l.hip.rotation.z+=l.s*sin(k*Math.PI)*.82
        l.knee.rotation.x+=k*(1.13+phase*.54)
        l.arm.rotation.x+=(-.35-l.arm.rotation.x)*k
        l.elbow.rotation.x+=(-1.24-l.elbow.rotation.x)*k
      }
    }
  }
 }
 return ()=>{for(const p of people)if((p.walker||p.track)&&p.head&&!p.daily&&!p.dog)setup(p)}
}
