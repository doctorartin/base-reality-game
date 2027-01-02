import {lend} from '../human/identity.js'
import {fleetMesh,streetFleet} from '../play/garage.js'
import {strideCache,stepDistant} from '../malmo/steps.js'
import {localTraffic} from '../malmo/flow.js'
import * as T from 'three'
import {actor,resetActor} from '../people.js'
import {S,stops} from './places.js'
import {level,low,along,inside,roadY,goldPoint,gold,span} from './streets.js'
import {random} from './surfaces.js'

const {sin,cos,hypot,PI,abs,min,max,atan2}=Math
const promenades=[
  [-119,2,-119,-17],[-120,27,-120,6],[-105,8,-114,8,low],[-114,17,-104.5,17],
  [-102,-2,-68,-2,low],[-63,1,-101,1,low],[-51,8,-99,8,low],
  [-92,12,-52,12,low],[-56,18,-98,18,low],[-48,4,-47,16,low],
  [-103,21.5,-59,21.5,low],[-57,29,-91,29,low],[-95,-9,-69,-9,low],
  [-123,68,-123,32],[-127,25,-126,62],[-125,-81,-125,-38],[-122,-42,-122,-86],
  [-66,31,-89,31],[-76,-20,-98,-20],[-37,31,9,33],[12,35,-28,35],
  [21,33,12,33],[-51,-38,-116,-38],[-28,-36,-46,-37],[2,-43,-15,-40],
  [39,19,51,25],[62,29,40,22],[38,-14,38,-33],[-53,-331,-53,-291],
  [-57,-292,-57,-321],[259,331,259,386],[-411,60,-410,88],
]
const parking=[
  [-120.1,-3,PI/2,true],[-115,28.5,-PI/2,true],
  [-119.2,44,PI/2,true],[-118.6,-14,PI/2,true],[-116.3,-9,PI/2,true],
  [-30,31,0,true],[37,2,PI/2,true],[-54,-35,0,true],[-119,-58,PI/2,true],
  [108,52,-.367],[143,68,-.367],[66,42.3,-.367],[8,-35,-.67,true],
  [41.5,-77,1.42],[33.5,-53,1.38],[51,-145,1.42],[-68,-152,-PI/2],[-190,47,-PI/2],
  [-194,101,PI/2],[-166,-101,PI],[-249,-98,PI],[-267,-92,0],
  [-414,65,PI/2,true],[-409,35,-PI/2,true],[-62,-283,0,true],[-116,452,0,true],
  [251,312,0,true],[30,456,0,true],[-599,279,0,true],[-39,651,0,true],
]
export function trafficSpace(city){
  const {nav}=city
  function tram(x,z,r){return !!city.tram?.blocks(x,z,r)}
  function street(x,z,r=.32,impact){
    const y=roadY(x,z)
    return nav.clear(x,z,y,r,impact)&&Math.abs(level(x,z)-y)<.04&&!tram(x,z,r)
  }
  function blockedCar(m,x,z,c,s,impact){
    // Trim the footprint into five overlapping discs. Stay on the street
    // level, never roll off the lip of the sunken square or into water.
    const r=m.kind?Math.max(.31,m.width*.5):m.bike?.31:1
    for(let i=-2;i<=2;i++){
      const d=(m.length/2-r)*i*.5
      if(!street(x+c*d-S,z-s*d-S,r,impact))return true
      if(m.height>1.8){
        const u=x+c*d-S,v=z-s*d-S,h=roadY(u,v)
        if(nav.solid(u,v,h+m.height,h+1.79,r,null,impact))return true
      }
    }
    return false
  }
  return {street,blockedCar}
}

function parked(city,outside,vehicle){
  const vehicles=[],{street,blockedCar}=city
  if(!vehicle)return
  const models=[false,true].map(bike=>outside.fleet.filter(m=>!m.kind&&!m.bus&&!m.lane&&!m.pilot&&!!m.bike===bike)
    .map(m=>m.mesh.children.filter(c=>c.isMesh&&!c.isInstancedMesh&&c.visible)).filter(a=>a.length))
  const places=[...parking,[...goldPoint(-4.3,14.73),gold[2],true]]
  // Keep a cycle near the outlying arrival squares too, on the same
  // level and set off to one side rather than across the starting view.
  for(const stop of stops.slice(13)){
    if(stop.y)continue
    const [u,v]=stop.spawn
    const a=stop.yaw
    for(const side of [-1,1]){
      const x=u-S+cos(a)*side*5.31-sin(a)*1.6,z=v-S-sin(a)*side*5.31-cos(a)*1.6
      if(!street(x,z,1.3)||city.data.roads.some(([r,...holes])=>inside(r,x,z)&&!holes.some(h=>inside(h,x,z))))continue
      places.push([x,z,a,true]);break
    }
  }
  // Distribute cars along long, straight traffic lanes. No vehicles on the
  // pedestrian streets, the tram reservation or at the end of a crossing.
  const rand=random(196110)
  for(const [w,one,p] of city.data.lines){
    if(w<6.45||rand()>.69)continue
    for(let j=1;j<p.length;j++){
      const [x,z]=p[j-1],[u,v]=p[j],d=hypot(u-x,v-z)
      if(d<48||hypot(x,z)<130)continue
      const a=-atan2(v-z,u-x),n=one?1:rand()<.5?1:-1
      const t=.21+rand()*.58,k=n*(w*.5-.79)
      places.push([x+(u-x)*t+sin(a)*k,z+(v-z)*t+cos(a)*k,a+(n<0?PI:0)])
    }
  }
  const route=city.data.rails.filter(([tram])=>tram)
  for(const [x,z,a,bike=false] of places){
    const available=models[+bike],i=vehicles.length
    if(!available.length||!street(x,z)||stops.some(p=>hypot(p.spawn[0]-x-S,p.spawn[1]-z-S)<3.8))continue
    if(!bike&&roadY(x,z)>.01)continue
    if(!bike&&route.some(([,p])=>p.some((q,j)=>j>0&&along(x,z,p[j-1],q)<3.05**2)))continue
    if(city.objects.some(q=>abs(q.x-x-S)<q.w*.5+(bike?1.13:2.37)&&abs(q.z-z-S)<q.d*.5+(bike?1.13:2.37)))continue
    if(blockedCar({bike,length:bike?1.79:4.5},x+S,z+S,cos(a),sin(a)))continue
    if(vehicles.some(v=>hypot(v.x-x-S,v.z-z-S)<(bike&&v.bike?1.86:5.1)))continue
    const model=available[Math.floor(rand()*available.length)]
    const kind=!bike&&i%3===0?streetFleet[i%streetFleet.length]:null
    const mesh=kind?fleetMesh(kind,i):new T.Group()
    mesh.position.set(x+S,0,z+S);mesh.rotation.set(bike?-.095:0,a,0)
    if(!kind)for(const src of model){
      const o=new T.Mesh(src.userData.undamaged||src.geometry,src.material)
      o.position.copy(src.position);o.quaternion.copy(src.quaternion);o.scale.copy(src.scale)
      o.receiveShadow=true
      mesh.add(o)
    }
    const wall={x:x+S,z:z+S,w:bike?.52:4.5,d:bike?1.79:1.93,h:bike?1.08:1.54}
    mesh.name='STO-'+(bike?'cycle':'parking')+'-'+i
    mesh.userData.vehicle={bike,proxy:wall}
    outside.scene.add(mesh)
    if(kind==='police')wall.h=1.76
    const m={id:mesh.name,kind,x:wall.x,z:wall.z,angle:a,bike,mesh,wall,seat:bike?.85:.91,stock:true}
    if(bike)m.dock={x:sin(a)*1.21,z:cos(a)*1.21,angle:a}
    vehicles.push(m)
    if(i===49)break
  }
  vehicle.attachFleet({vehicles},city.objects)
  city.fleet=vehicles
}

export function paths(city){
  const out=[],rand=random(3291)
  function add(x,z,u,v,y=0){
    // Longest clear segment, inset at both ends. Test the actual geometry,
    // arcade supports, railings, furniture and grade at footstep spacing.
    const n=Math.ceil(hypot(u-x,v-z)/.23)
    let start=0,from=0,to=0
    for(let j=0;j<=n;j++){
      const a=x+(u-x)*j/n,b=z+(v-z)*j/n
      const h=level(a,b,y)
      if(!city.nav.clear(a,b,h,.4)||city.objects.some(q=>abs((q.floor||0)-h)<.73&&abs(q.x-a-S)<q.w*.5+.42&&abs(q.z-b-S)<q.d*.5+.42)||
        stops.some(s=>(s.spawn[0]-a-S)**2+(s.spawn[1]-b-S)**2<1.6**2)){
        start=j+1;continue
      }
      if(j-start>to-from){from=start;to=j}
    }
    if(to-from<24)return
    const pt=t=>({x:x+S+(u-x)*t/n,z:z+S+(v-z)*t/n})
    const t=from+(.08+.84*rand())*(to-from),p=pt(t)
    out.push({p,track:[pt(from+1),pt(to-1)],y,speed:.91+rand()*.51,az:atan2(u-x,v-z)})
  }
  for(const row of promenades)add(...row)
  for(const v of [-20.9,-19.2,19.5,20.86])add(...goldPoint(v>0?1:139,v),...goldPoint(v>0?139:1,v))
  for(const dest of stops.slice(4)){
    if(dest.y)continue
    for(const side of [-1,1]){
      const x=dest.spawn[0]-S,z=dest.spawn[1]-S,a=dest.yaw
      const f=side*3.2,d=(s,k)=>s*sin(a)+k*cos(a),e=(s,k)=>s*cos(a)-k*sin(a)
      add(x+d(-20,f),z+e(-20,f),x+d(13,f),z+e(13,f))
    }
  }
  for(const [width,,road] of city.data.lines){
    if(width<6.5||rand()>.44)continue
    for(let j=1;j<road.length;j++){
      const [x,z]=road[j-1],[u,v]=road[j]
      const len=hypot(u-x,v-z)
      if(len<32||hypot(x,z)<90)continue
      const k=(rand()>.5?1:-1)*(width*.5+1.62)/len,dx=-(v-z)*k,dz=(u-x)*k
      if(city.data.rails.some(([tram,p])=>tram&&p.some((q,i)=>i>0&&along((x+u)/2+dx,(z+v)/2+dz,p[i-1],q)<2.05**2)))continue
      add(x+dx,z+dz,u+dx,v+dz)
    }
  }
  return out
}
export function activity(city,outside,vehicle){
  Object.assign(city,trafficSpace(city))
  parked(city,outside,vehicle)
  if(vehicle?.addTraffic)lanes(city,outside,vehicle)
  const {people,scene}=outside
  const routes=paths(city),pool=[],dress=strideCache()
  let lastSlot=-1
  // Reuse a bounded set of full game rigs. Release only idle pedestrians
  // outside the silhouette range. Interactions always keep their owner.
  function use(p,r){
    p.home=[r.p.x,r.p.z,r.az]
    lend(p,r,p.stockRoute,pool.indexOf(p),resetActor)
    p.track=r.track;p.dest=1;p.walkSpeed=r.speed;p.level=level(p.x-S,p.z-S,r.y)
    p.stockRoute=r
    p.g.visible=p.distant.visible=false
    p.warm=false
  }
  function add(i){
    const p=actor(scene,[6,9,12,10,8,4,7,3,1,11,2,14,13,15][i%14],0,0,0,null,(i+8)%28)
    dress(p,i)
    p.additional=true
    p.shoeFloor=(x,z,h)=>level(x-S,z-S,h)
    p.streetFloor=()=>level(p.x-S,p.z-S,p.level??p.stockRoute.y)
    p.streetClear=(x,z)=>city.roomStep?.(x,z,p.x,p.z,p.level)??(city.nav.clear(x-S,z-S,p.level)&&
      !(abs(p.level)<1&&city.tram?.blocks(x-S,z-S,.39)))
    people.push(p);pool.push(p)
    return p
  }
  let cx=Infinity,cz=Infinity,queue=[]
  function walk(x,z,dt){
    if((x-cx)**2+(z-cz)**2>8**2){
      cx=x;cz=z
      const range=p=>(x+S-p.x)**2+(z+S-p.z)**2
      queue=routes.filter(r=>!r.actor&&range(r.p)<156**2).sort((a,b)=>range(b.p)-range(a.p))
    }
    // Consume nearest first. Don't construct an entire district of rigs when
    // changing city, and don't retire somebody in the middle of a reaction.
    const idle=p=>!p.angry&&!p.action&&!p.bump&&!p.guided&&!p.flee&&!p.chat&&!p.ragdoll&&
      (x+S-p.x)**2+(z+S-p.z)**2>164**2
    while(queue.length){
      const r=queue.pop()
      if(r.actor)continue
      // Rotate free actors between neighbourhoods. Route ownership
      // still wins on a return to a familiar street.
      let p
      if(r.slot!=null)p=pool[r.slot]
      else{
        for(let i=1;i<=pool.length;i++){
          const q=pool[(lastSlot+i)%pool.length]
          if(!idle(q))continue
          // At a map jump, borrow somebody who was already out of
          // sight before reusing a person the player just walked past.
          p??=q
          if(!q.g.visible){p=q;break}
        }
        if(!p&&pool.length<18)p=add(pool.length)
      }
      if(!p||r.slot!=null&&!idle(p))continue
      lastSlot=pool.indexOf(p)
      use(p,r)
      break
    }
    // Distant single-draw bodies follow the same routes. No skeleton or
    // navigation tick beyond their visibility horizon.
    for(const p of pool){
      if(p.g.visible||!p.distant?.visible||p.action||p.flee||p.angry||p.bump)continue
      const q=p.track[p.dest],dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz)
      if(d<.14){p.dest=1-p.dest;continue}
      const step=min(1,p.walkSpeed*dt/d)
      const u=p.x+dx*step,v=p.z+dz*step
      if(!p.streetClear(u,v)||city.objects.some(b=>abs((b.floor||0)-p.level)<.73&&abs(b.x-u)<b.w*.5+.31&&abs(b.z-v)<b.d*.5+.31)){
        p.dest=1-p.dest;continue
      }
      const turn=atan2(dx,dz)-p.angle
      p.angle+=atan2(sin(turn),cos(turn))*min(1,dt*9)
      p.x=u;p.z=v
      stepDistant(p,d*step,dt)
    }
  }
  return {walk,pool,routes}
}

// Use the shared traffic controller for short through lanes on ordinary
// mapped streets. It can stop for people, brake, be taken over and only
// recycle with both ends out of view. Trams keep their own right of way.
export function throughLanes(city,runs){
  const anchors=[[-234,-95],[-389,-58],[41,-136],[183,-50],[309,199],
    [-411,106],[-66,-167],[-257,-339],[458,142],[606,-90],[-355,398],[-203,140]]
  const lines=[]
  for(const [w,one,p] of city.data.lines){
    if(w<6.45)continue
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[u,v]=p[i],d=hypot(u-x,v-z)
      if(d<38||d>355)continue
      const r=hypot((x+u)/2,(z+v)/2),k=one?0:w*.235
      const line={x,z,u,v,d,k}
      // The authored approaches remain the starting positions. Lend
      // those same drivers to the outer districts on ordinary streets.
      if(runs&&r>145)for(const dir of one?[1]:[1,-1]){
        const c=dir*(u-x)/d,s=dir*(v-z)/d
        runs.push({x:S+(dir>0?x:u)+c*7-s*k,z:S+(dir>0?z:v)+s*7+c*k,
          angle:-atan2(s,c),length:min(135,d-14),segment:line,stock:true})
      }
      if(d>=70&&r<=746)lines.push(line)
    }
  }
  const route=city.data.rails.filter(([n])=>n===1).map(([,p])=>p)
  const rows=[]
  for(const [cx,cz] of anchors){
    const dist=l=>hypot((l.x+l.u)/2-cx,(l.z+l.v)/2-cz)
    lines.sort((a,b)=>dist(a)-dist(b))
    for(const line of lines){
      if(dist(line)>94)break
      if(line.used)continue
      const {x,z,u,v,d,k}=line,c=(u-x)/d,s=(v-z)/d
      const coords=t=>[x+t*c-s*k,z+t*s+c*k]
      let start=4,from=4,to=4
      for(let j=4;j<d-4;j+=.91){
        const [a,b]=coords(j)
        if(!city.street(a,b,1.18)||
          city.objects.some(q=>abs(q.x-a-S)<q.w*.5+1.23&&abs(q.z-b-S)<q.d*.5+1.23)||
          stops.some(p=>(p.spawn[0]-a-S)**2+(p.spawn[1]-b-S)**2<4.2**2)||
          route.some(p=>p.some((q,i)=>i>0&&along(a,b,p[i-1],q)<3.16**2))){
          start=j+.91;continue
        }
        if(j-start>to-from){from=start;to=j}
      }
      if(to-from<48)continue
      const [X,Z]=coords(from+3)
      rows.push({x:S+X,z:S+Z,angle:-atan2(s,c),length:min(130,to-from-6),segment:line,stock:true})
      line.used=true
      break
    }
  }
  for(const s of [-1,1]){
    const [x,z]=goldPoint(s>0?5:span-5,s*7.82)
    rows.push({x:S+x,z:S+z,angle:gold[2]+(s>0?0:PI),length:span-10,stock:true,bridge:true})
  }
  return rows
}
function lanes(city,outside,vehicle){
  const runs=[],pool=[]
  for(const row of throughLanes(city,runs)){
    const n=outside.fleet.length
    vehicle.addTraffic(city.objects,row)
    if(outside.fleet.length===n)continue
    const car=outside.fleet[n]
    car.stock=true
    city.fleet.push(car)
    if(!row.bridge)pool.push(car)
  }
  const tracks=city.data.rails.filter(([n])=>n===1).map(([,p])=>p)
  function blocked(m,x,z,c,s){
    return roadY(x-S,z-S)>.01||city.blockedCar(m,x,z,c,s)||
      stops.some(p=>(p.spawn[0]-x)**2+(p.spawn[1]-z)**2<4.2**2)||
      tracks.some(p=>p.some((q,i)=>i>0&&along(x-S,z-S,p[i-1],q)<3.16**2))
  }
  city.traffic=localTraffic(city,outside,vehicle,city.objects,{runs,pool,blocked})
}
