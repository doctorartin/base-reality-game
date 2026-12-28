// Occupied cars use the same pilots, yielding, collision slices and
// boarding behaviour as Central. Only move a free driver to another real
// stretch of road when both ends are out of view. Never move a taken car.
import {bearing,xz} from './places.js'
import {intersects} from '../layout.js'

const {sin,cos,hypot,min,max,abs,PI}=Math
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export function cityRuns(city){
  const paths=[]
  for(const s of city.roads.segs){
    if(!s.drive||s.kind==='lane'||s.w<4.8||s.L<23)continue
    for(const dir of s.w>=6.3?[1,-1]:[1]){
      const angle=s.angle+bearing+(dir<0?PI:0),c=cos(angle),v=sin(angle)
      const [x,z]=xz(...(dir>0?s.a:s.b))
      const shift=min(2.42,max(.48,s.w*.49-1.42))
      paths.push({x:x+c*3+v*shift,z:z-v*3+c*shift,angle,length:s.L-6,segment:s,city:true})
    }
  }
  return paths
}
export function localTraffic(city,outside,vehicle,barriers,stock){
  const runs=stock?.runs??cityRuns(city),pool=stock?.pool??[],probe={length:4.5}
  const blocked=stock?.blocked??city.nav.car
  const known=new WeakMap()
  function legal(q){
    if(known.has(q))return known.get(q)
    const c=cos(q.angle),s=sin(q.angle)
    let start=0,end=-1,a=0
    // A turn in the source line, street furniture or the playable edge
    // may shorten a run. Keep its longest continuously legal interval.
    for(let i=0;i<q.length;i+=1.34){
      const x=q.x+c*i,z=q.z-s*i
      if(!stock&&abs(x)<103&&abs(z-20)<11||blocked(probe,x,z,c,s))a=i+1.34
      else if(i-a>end-start){start=a;end=i}
    }
    const route=end-start<14?null:{...q,x:q.x+c*start,z:q.z-s*start,length:end-start}
    known.set(q,route)
    return route
  }
  function options(p){
    return runs.filter(q=>(q.x-p.x)**2+(q.z-p.z)**2<225**2).sort((a,b)=>rank(a)-rank(b))
    function rank(q){return distance(q,p)-min(42,q.length*.48)-(q.segment.kind==='main'?7:0)}
  }
  const hub={x:0,z:0}
  if(!stock)for(const q of options(hub)){
    if(pool.some(m=>m.lane.route.segment===q.segment||distance(m,q)<19))continue
    const route=legal(q)
    if(!route||distance(route,hub)<24)continue
    const m=vehicle.addTraffic(barriers,route)
    if(m)pool.push(m)
    if(pool.length>=6)break
  }
  let cooldown=0
  function update(p,dt,unseen,place,selected){
    cooldown-=dt
    if(cooldown>0||!city.group.visible||p.level>6)return
    const hot=outside.trafficPressure>=2
    cooldown=hot?1.38:.64
    let budget=hot?1:2
    if(pool.filter(m=>m.pilot&&!m.lane.parked&&distance(p,m)<145).length>=(hot?3:6))return
    let list
    for(const m of pool){
      const l=m.lane
      if(m===selected||!m.pilot||l.parked||m.wrecked||m.airTime||m.tumble||m.shell||m.tyres?.size||
        m.vx||m.vz||m.yawRate||distance(p,m)<130)continue
      if(!unseen(m))continue
      list??=options(p)
      for(const q of list){
        if(!unseen(q)||distance(q,p)<28||pool.some(o=>o!==m&&(distance(q,o)<20||o.lane.route.segment===q.segment)))continue
        const r=legal(q)
        if(!r||distance(r,p)>142||distance(r,p)<28||!unseen(r))continue
        const c=cos(r.angle),s=sin(r.angle)
        // A parking bay can become occupied after the road was surveyed.
        // Avoid assigning a lane that would strand a driver behind it.
        if(outside.fleet.some(o=>{
          if(o===m||o.pilot&&o.lane&&!o.lane.parked||o.boat)return false
          const dx=o.x-r.x,dz=o.z-r.z,t=dx*c-dz*s
          return t>-5&&t<r.length+5&&abs(dx*s+dz*c)<2.57
        }))continue
        const box={x:r.x,z:r.z,w:abs(c)*5+abs(s)*2.3,d:abs(c)*2.3+abs(s)*5}
        if(outside.boxes.some(b=>!b.broken&&b.vehicle!==m&&intersects(box,b))||
          outside.people.some(o=>distance(o,r)<3.6)||blocked(m,r.x,r.z,c,s))continue
        Object.assign(l,{route:r,x:r.x,z:r.z,dir:{x:c,z:-s},length:r.length,progress:0,velocity:0})
        Object.assign(m,{x:r.x,z:r.z,angle:r.angle});place(m)
        if(!--budget)return
        break
      }
    }
  }
  function reset(){
    cooldown=0
    for(const m of pool){
      const l=m.lane,r=m.originalRun
      Object.assign(l,{route:r,x:r.x,z:r.z,dir:{x:cos(r.angle),z:-sin(r.angle)},length:r.length})
    }
  }
  for(const m of pool)m.originalRun=m.lane.route
  return {pool,update,reset}
}
