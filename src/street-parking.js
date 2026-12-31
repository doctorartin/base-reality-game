import {streetApproach} from './malmo/region-boundary.js'
import {xz,stops as southStops,walks} from './malmo/places.js'
import {S,inStockholm,stops as northStops} from './stockholm/places.js'
import {along,roadY,zebras} from './stockholm/streets.js'
import {routes} from './play/routes.js'
import {installedStreet} from './areas.js'
import {intersects} from './layout.js'

const {abs,atan2,cos,floor,hypot,max,min,PI,sin}=Math
const networks=new WeakMap()
const cell=x=>floor(x/64)
const key=(x,z)=>x+z*1024

// Keep one small world-space index for both curb searches and dispatch.
// The surveyed coordinates, signed routes and package geometry stay intact.
function network(city,stock){
  if(networks.has(city))return networks.get(city)
  const cells=new Map(),roads=[]
  function add(x,z,u,v,width,one,source){
    const length=hypot(u-x,v-z)
    if(length<.2||width<3.2)return
    const road={x,z,width,length,one,source,angle:-atan2(v-z,u-x),dx:(u-x)/length,dz:(v-z)/length}
    roads.push(road)
    for(let i=cell(min(x,u)-24);i<=cell(max(x,u)+24);i++)
      for(let j=cell(min(z,v)-24);j<=cell(max(z,v)+24);j++){
        const k=key(i,j)
        if(!cells.has(k))cells.set(k,[])
        cells.get(k).push(road)
      }
  }
  if(stock){
    for(const [w,one,p] of city.data.lines)for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[u,v]=p[i]
      add(x+S,z+S,u+S,v+S,w,one)
    }
  }else{
    for(const s of city.roads.segs)if(s.drive)add(...xz(...s.a),...xz(...s.b),s.w,false,s)
  }
  const rows={roads,near:(x,z)=>cells.get(key(cell(x),cell(z)))||[]}
  networks.set(city,rows)
  return rows
}

export function streetAt(outside,x,z){
  const stock=inStockholm(x,z),city=stock?outside.stockholm:outside.malmo
  if(!(stock?city?.data?.lines:city?.roads?.segs))return null
  let best=null,range=24**2
  for(const s of network(city,stock).near(x,z)){
    const d=max(0,min(s.length,(x-s.x)*s.dx+(z-s.z)*s.dz))
    const u=s.x+s.dx*d,v=s.z+s.dz*d,r=(x-u)**2+(z-v)**2
    if(r>range||r===range&&best&&best.width>=s.width)continue
    range=r
    best={x:u,z:v,angle:s.angle,width:s.width}
  }
  return best
}

const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const model={kind:'compact',length:4.5,width:1.93,height:1.61}
const models=['compact','estate','ev','petrol']

// Keep both bodies and the boarding side clear of active travel paths.
// The signed routes include the approaches to the gates, not just pins.
function reserved(city,stock){
  const paths=routes(stock?'stockholm':'malmo').map(r=>r.points.map(p=>[p.x,p.z]))
  if(!stock)for(const path of Object.values(walks))paths.push(path.map(p=>xz(...p)))
  else for(const [tram,path] of city.data.rails)if(tram)paths.push(path.map(([x,z])=>[x+S,z+S]))
  const crossings=stock?zebras.map(([x,z,,w])=>[x+S,z+S,w]):
    city.data.crossings.map(({x,z,w})=>[...xz(x,z),w])
  const stops=stock?northStops:southStops
  return ({x,z})=>!stock&&streetApproach(x,z)||stops.some(({spawn:[u,v]})=>(u-x)**2+(v-z)**2<8**2)||
    crossings.some(([u,v,w])=>(u-x)**2+(v-z)**2<(w*.5+5)**2)||
    paths.some(p=>p.some((b,i)=>i&&along(x,z,p[i-1],b)<6.4**2))
}

function baysNear(city,stock,p){
  const {roads}=network(city,stock),list=[]
  for(const r of roads){
    if(r.length<26||r.width<5.7||r.source?.span!=null||r.source?.kind==='lane'||
      abs(p.x-r.x)>r.length+146||abs(p.z-r.z)>r.length+146)continue
    // Both bumpers stay well back from the mouth of a junction. Parallel
    // parking leaves over 3.5 m of through space on the narrowest roads.
    const n=max(1,floor(r.length/36))
    for(let i=0;i<n;i++){
      const t=r.length*(i+.5)/n,u=r.x+t*r.dx,v=r.z+t*r.dz
      if(stock?hypot(u-S,v-S)<145||roadY(u-S,v-S)>.01:
        abs(u)<145&&abs(v)<125||abs(u-452)<75&&abs(v+291)<75)continue
      for(const side of r.one?[1]:[1,-1]){
        const k=side*(r.width*.5-1.18),x=u-r.dz*k,z=v+r.dx*k
        const d=hypot(x-p.x,z-p.z)
        if(d>20&&d<142)list.push({x,z,angle:r.angle+(side<0?PI:0),d})
      }
    }
  }
  return list.sort((a,b)=>b.d-a.d)
}

function clear(city,stock,outside,bay){
  const {x,z,angle}=bay,c=cos(angle),s=sin(angle)
  const box={x,z,w:abs(c)*5.1+abs(s)*4.3,d:abs(s)*5.1+abs(c)*4.3}
  if(outside.boxes.some(b=>!b.broken&&intersects(box,b))||outside.people.some(p=>distance(p,bay)<4))return false
  if(stock?city.blockedCar(model,x,z,c,s):city.nav.car(model,x,z,c,s)||installedStreet(x,z))return false
  for(const side of [-1.83,1.83]){
    const u=x+side*s,v=z+side*c
    if(stock?!city.street(u-S,v-S,.47):!city.nav.safe(u,v,0,.47)||city.nav.ground(u,v)!=null)return false
  }
  for(const m of outside.fleet){
    if(!m.bike&&!m.boat&&distance(m,bay)<(m.bus?16:21))return false
    if(!m.lane||!m.pilot||m.lane.parked)continue
    const l=m.lane,t=(x-l.x)*l.dir.x+(z-l.z)*l.dir.z
    if(t>-5&&t<l.length+5&&abs((z-l.z)*l.dir.x-(x-l.x)*l.dir.z)<2.64)return false
  }
  return true
}

export function curbParking(city,stock,install){
  const pool=[],avoid=reserved(city,stock)
  // The station-side stretch has two unobstructed spaces between the
  // exchange frontage and the last zebra. Keep cars off the bridge.
  if(!stock)for(const [kind,x,z,angle] of [
    ['compact',46.6,31.55,0],['ev',55.2,31.55,0],['estate',127.82,54.2,1.62]
  ])install(kind,{x,z,angle,id:'MMA-curb-'+kind})
  let cx=Infinity,cz=Infinity,cooldown=0,queue=[]
  function update(outside,p,dt,unseen,place,occupied,selected){
    // Taking a car, even for one moment, reserves it until Reset. A
    // displaced body or any visible damage also stays where it was left.
    if(occupied)for(const q of pool)if(q.car===occupied)q.taken=true
    if(!city.group.visible||p.level>3||p.swimming||(cooldown-=dt)>0)return
    const hot=outside.trafficPressure>=2
    cooldown=hot?.71:.26
    if(hypot(p.x-cx,p.z-cz)>15){
      cx=p.x;cz=p.z
      queue=baysNear(city,stock,p)
    }
    if(!queue.length||pool.filter(({car})=>distance(car,p)<145).length>=(hot?4:7))return
    const slot=pool.find(({car:m,taken,at})=>!taken&&m!==selected&&m!==occupied&&
      !m.wrecked&&!m.shell&&!m.tyres?.size&&!m.rider&&!m.hitTime&&!m.vx&&!m.vz&&!m.yawRate&&
      m.x===at.x&&m.z===at.z&&m.angle===at.angle&&distance(m,p)>169&&unseen(m))
    if(!slot&&pool.length>=10)return
    // Amortize clearance checks and place at most one car per tick.
    for(let i=0;i<8&&queue.length;i++){
      const q=queue.pop()
      if(distance(p,q)<20||!unseen(q)||avoid(q)||!clear(city,stock,outside,q))continue
      const at={x:q.x,z:q.z,angle:q.angle}
      if(slot){
        slot.at=at
        Object.assign(slot.car,at)
        place(slot.car)
      }else{
        if(pool.some(m=>distance(m.car.home,at)<6))continue
        const id=(stock?'STO':'MMA')+'-curb-'+pool.length
        const car=install(models[pool.length%models.length],{...at,id})
        if(!car)continue
        city.fleet.push(car)
        pool.push({car,at})
      }
      break
    }
  }
  function reset(){
    cx=Infinity;cooldown=0
    for(const q of pool){q.taken=false;q.at=q.car.home}
  }
  return {pool,update,reset}
}
