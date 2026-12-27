import {lend} from '../human/identity.js'
// Pedestrian routes are defined in the same east/south frame as the street
// mesh. Only test the few blocks being visited, and test the registered
// fixtures too. Reuse the game's people, encounters and distance policy.
import {actor,resetActor} from '../people.js'
import {strideCache,stepDistant} from './steps.js'
import {random} from '../stockholm/surfaces.js'
import {along} from '../stockholm/streets.js'
import {xz,es,stops,walks,edge} from './places.js'
import {inclined} from './stair-profile.js'
const {abs,hypot,floor,max,min,ceil}=Math
const promenades=[
  // Stortorget and the mouth of Södergatan
  [144,255,140,302],[88,242,135,235],[60,262,68,295],
  [100,251,141,268],[84,302,119,311],[130,244,77,265],
  [75,307,74,332],[90,333,129,328],
  // Lilla Torg, the promenade between the terraces
  [-18,427,5,390],[-20,405,1,421],[-25,419,-6,441],[4,425,-16,423],
  // Gustav Adolfs torg, Södergatan and the central pedestrian promenade
  [100,636,141,629],[139,695,110,728],[142,663,136,685],[159,676,167,717],
  [148.6,554,149.5,591],[147.3,482,151.6,558],[147,456,143,411],
  // Triangeln forecourt, north entrances and the approaches from the church
  [89,1573,120,1584],[102,1574,78,1574],[79,1596,81,1611],
  [92,1635,125,1628],[122,1606,121,1581],[115,1584,81,1585],
  [109,1316,140,1320],[115,1338,153,1334],[141,1350,119,1331],
  // The promenade, the real side streets and each end of Friisgatan.
  [344,1559,371,1552],[385,1551,431,1558],[417,1559,453,1564],
  [569,1586,585,1590],[511,1571,542,1579],[495,1574,530,1584],
  // Turning Torso plaza
  [-1455,-445,-1415,-451],[-1412,-444,-1384,-471],
  [-1437,-451,-1460,-469],[-1402,-463,-1385,-482],
]
const types=[9,2,7,10,3,11,6,8,1,4,12,13,14,15]
const bin=(x,z)=>floor(x/68)+floor(z/68)*256
function lines(roads){
  const grid=new Map(),rand=random(10857)
  function add(x,z,u,v,priority){
    if(hypot(u-x,v-z)<8.7)return
    const l=ceil(hypot(u-x,v-z)/38)
    const dx=(u-x)/l,dz=(v-z)/l
    for(let i=0;i<l;i++){
      const e=x+dx*(i+.5),s=z+dz*(i+.5)
      const [a,b]=xz(e,s)
      // The Push 3 opening, dog, street routes, and museum residents keep
      // their original space. No new arrivals are generated in their lane.
      if(abs(a)<132&&abs(b)<117||abs(e-425)<43&&abs(s-380)<29)continue
      const k=bin(e,s)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push({e,s,x:e-.5*dx,z:s-.5*dz,dx,dz,bias:priority+rand()*12,
        speed:.91+rand()*.52,t:.12+rand()*.76,back:rand()>.5})
    }
  }
  for(const row of promenades)add(...row,-5)
  for(const {a:[x,z],b:[u,v],L,w,drive,kind} of roads.segs){
    if(L<11||kind==='cycle'||kind==='lane'&&L<19)continue
    for(const sign of !drive&&w<=3?[0]:[-1,1]){
      const push=sign*(drive?w*.5+1.12+rand()*.42:min(w*.28,2.4))/L
      const e=-(v-z)*push,s=(u-x)*push
      const dx=(u-x)*1.12/L,dz=(v-z)*1.12/L
      add(x+e+dx,z+s+dz,u+e-dx,v+s-dz,kind==='walk'?0:kind==='foot'?5:drive?11:16)
    }
  }
  return grid
}

export function pedestrians(city,outside){
  const {nav,roads}=city,{people,scene}=outside
  const dress=strideCache()
  const grid=lines(roads),pool=[],queue=[],reserve=[]
  for(const line of Object.values(walks))for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i]
    reserve.push([a,b,min(a[0],b[0]),min(a[1],b[1]),max(a[0],b[0]),max(a[1],b[1])])
  }
  function fit(r){
    const {x,z,dx,dz}=r,l=hypot(dx,dz),n=ceil(l/.44)
    const reserved=reserve.filter(([a,b,L,T,R,D])=>r.e>L-22&&r.e<R+22&&r.s>T-22&&r.s<D+22)
    let start=0,from=0,to=0
    for(let i=0;i<=n;i++){
      const e=x+dx*i/n,s=z+dz*i/n
      const [a,b]=xz(e,s)
      if(inclined(e,s)||roads.busy(e,s,.1)||nav.test(e,s,1.8,.11,.44)||edge(a,b)<1.9||
        hypot(e-109.2,s-257.59)<6||stops.some(p=>hypot(a-p.spawn[0],b-p.spawn[1])<2.2)||
        reserved.some(([u,v])=>along(e,s,u,v)<1.05**2)){
        start=i+1;continue
      }
      if(i-start>to-from){from=start;to=i}
    }
    if(to-from<6.45*n/l)return null
    const at=i=>{
      const [u,v]=xz(x+dx*i/n,z+dz*i/n)
      return {x:u,z:v}
    }
    const a=at(from+.18),b=at(to-.18),p=at(from+(to-from)*r.t)
    const track=r.back?[b,a]:[a,b]
    return {p,track,angle:Math.atan2(track[1].x-p.x,track[1].z-p.z)}
  }
  const available=(p,x,z)=>!p.angry&&!p.action&&!p.bump&&!p.guided&&!p.flee&&
    !p.ragdoll&&!p.outing&&!p.resting&&!p.chat&&!p.cycle&&(p.x-x)**2+(p.z-z)**2>155**2
  const maximum=17,wardrobe=[]
  // Building a rig and baking four walking poses can each take a frame
  // on a cold street. Prepare the existing fixed pool behind the loading
  // screen. Detached models cannot render, collide or accept interactions.
  let warming
  function warm(){
    return warming??=(async()=>{
      for(let i=0;i<maximum;i++){
        const a=actor(scene,types[i%types.length],0,0,0,null,i)
        a.g.removeFromParent()
        a.distant.removeFromParent()
        dress(a,i)
        wardrobe.push(a)
        if(i%3===2&&globalThis.scheduler?.yield)await globalThis.scheduler.yield()
      }
    })()
  }
  let lastSlot=-1
  function bind(r,x,z){
    if(r.actor||r.path===null)return
    const path=r.path??=fit(r)
    if(!path)return
    const {p,track,angle}=path
    if(hypot(p.x-x,p.z-z)<6.5||
       pool.some(other=>abs(other.x-p.x)<3&&abs(other.z-p.z)<3)||
       outside.boxes.some(b=>!b.broken&&abs(b.x-p.x)<b.w*.5+.52&&abs(b.z-p.z)<b.d*.5+.52))return
    let a=r.slot==null?null:pool[r.slot]
    if(r.slot==null)for(let i=1;i<=pool.length;i++){
      const test=pool[(lastSlot+i)%pool.length]
      if(!available(test,x,z))continue
      a??=test
      if(!test.g.visible){a=test;break}
    }
    if(a&&!available(a,x,z))return
    if(!a){
      if(pool.length>=maximum)return
      if(!wardrobe.length)return
      a=wardrobe.shift()
      scene.add(a.g,a.distant)
      a.additional=true
      a.streetClear=(u,v)=>city.roomStep?.(u,v,a.x,a.z)??(nav.ground(u,v)==null&&nav.safe(u,v,0,.32))
      people.push(a);pool.push(a)
    }
    a.home=[p.x,p.z,angle]
    lastSlot=pool.indexOf(a)
    lend(a,r,a.southRoute,lastSlot,resetActor)
    a.southRoute=r
    a.track=track;a.dest=1;a.walkSpeed=r.speed
    a.warm=false
    a.g.visible=false
    if(a.distant)a.distant.visible=false
    a.distantFeet?.set(0,0,0,0)
    return true
  }
  let cx=Infinity,cz=Infinity
  function update(player,dt){
    const {x,z}=player
    if((x-cx)**2+(z-cz)**2>10**2){
      cx=x;cz=z
      queue.length=0
      if(abs(x)>=108||abs(z)>=89){
        const [e,s]=es(x,z),k=bin(e,s)
        for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
          for(const r of grid.get(k+i+256*j)||[]){
            if(r.actor||r.path===null)continue
            const d=hypot(e-r.e,s-r.s)
            if(d>112)continue
            r.score=d+r.bias
            queue.push(r)
          }
        }
        queue.sort((a,b)=>b.score-a.score)
      }
    }
    // Never allocate an entire street of articulated rigs in a single frame.
    if(queue.length){
      if(pool.length>=maximum&&!pool.some(p=>available(p,x,z)))queue.length=0
      for(let j=0;j<3&&queue.length;j++)if(bind(queue.pop(),x,z))break
    }
    for(const p of pool){
      if(p.g.visible||!p.distant?.visible||p.angry||p.action||p.flee||p.bump)continue
      // Each track has already passed collision sampling. Close pedestrians
      // use the ordinary crowd/interaction controller instead of this branch.
      if(p.wait>0){p.wait-=dt;stepDistant(p,0,dt);continue}
      const q=p.track[p.dest],dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz)
      if(d<.15){p.dest=1-p.dest;p.wait=1.05;stepDistant(p,0,dt);continue}
      const facing=Math.atan2(dx,dz),da=facing-p.angle
      const turn=Math.atan2(Math.sin(da),Math.cos(da))
      p.angle+=turn*min(1,dt*12)
      const step=min(1,p.walkSpeed*dt/d)*max(0,1-Math.abs(turn)*.52)
      p.x+=dx*step;p.z+=dz*step
      stepDistant(p,d*step,dt)
    }
  }
  return {update,pool,grid,warm}
}
