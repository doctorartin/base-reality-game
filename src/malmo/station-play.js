// The station remains part of the street scene. The hall uses its actual
// street portals. Each train uses a single measured rail line, with no
// permission to walk on the track, switch tracks or leave the platform.
import {Group} from 'three'
import {Batch} from '../stockholm/geometry.js'
import {action,choice} from '../interaction.js'
import {bearing,scale,es,xz} from './places.js'
import {coach,coachProfile,cars,deck,outline} from './trains.js'

const {sin,cos,hypot,abs,min,max,PI,atan2,floor}=Math
const clamp=(v,l,h)=>max(l,min(v,h))
const ease=t=>t*t*(3-2*t)
const lerp=(a,b,t)=>a+(b-a)*t
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)

function slidingGlass(parent,mats,box){
  const across=box.d<box.w
  const w=max(box.w,box.d)*.5
  const leaves=[]
  for(const s of [-1,1]){
    const b=new Batch(mats),leaf=new Group()
    const c=w*.5*s
    b.panel(c,.084,0,w,2.733,0,0x829da1,'glass')
    for(const x of [0,w])b.box(x*s,1.437,0,.057,2.805,.092,0x344950)
    for(const y of [.11,1.121,2.793])b.box(c,y,0,w,.091,.077,0xc0caca)
    b.box(.094*s,1.216,0,.053,.663,.173,0xe2e1d4)
    for(let i=0;i<6;i++)b.box((i+.5)*w/6*s,1.368,0,.069,.049,.035,0xeee7d2)
    b.finish(leaf,'Glashallen · skjutdörr',false)
    leaf.rotation.y=across?0:-PI/2
    leaves.push(leaf)
    parent.add(leaf)
  }
  let f=0,hold=false
  function move(t){
    f=t
    box.broken=t>.71
    for(const [i,leaf] of leaves.entries()){
      const shift=(i?1:-1)*ease(f)*(w+.038)
      leaf.position.set(box.x+(across?shift:0),0,box.z+(across?0:shift))
    }
  }
  move(0)
  return {
    box,
    matches:d=>!!d&&distance(box,d)<.35,
    open(){hold=true},
    reset(){hold=false;move(0)},
    update(p,dt){
      const dx=p.x-box.x,dz=p.z-box.z
      const inside=-dx*box.walkThrough.nx-dz*box.walkThrough.nz
      if(abs(across?dx:dz)<w+.31&&inside>=0&&inside<2.6)hold=true
      if(dx*dx+dz*dz>25)hold=false
      if(hold?f<1:f>0)move(clamp(f+(hold?dt:-dt)*2.77,0,1))
    }
  }
}

// Track geometry and tactile strips share the original station frame (x,
// m = -z). Interpolate the actual rail points, including the eastern bend.
function consist(parent,data,model,homeX,homeM,side,end){
  const {length,n,nose}=outline(model,0),total=length*n
  const rail=data.rails.find(line=>[line[0],line.at(-1)].some(point=>{
    const [x,z]=xz(...point)
    return hypot(x-homeX,-z-(homeM>210?210.36:89))<.8
  }))
  if(!rail)return null
  const points=rail.map(p=>xz(...p)).map(([x,z])=>[x,-z]).sort((a,b)=>a[1]-b[1])
  const first=points[0][1]+2.95,last=min(end,points.at(-1)[1])-total
  function axis(m){
    for(let j=1;j<points.length;j++){
      const [x,u]=points[j-1],[a,b]=points[j]
      if(m<=b)return lerp(x,a,(m-u)/(b-u))
    }
    return points.at(-1)[0]
  }
  const cars=[],doors=[]
  for(let j=0;j<n;j++){
    const car={j,root:new Group()}
    parent.add(car.root)
    cars.push(car)
    for(const station of outline(model,j).doors)doors.push({s:j*length+station,car})
  }
  let m
  function layout(start){
    m=start
    for(const car of cars){
      const q=m+car.j*length,x=axis(q),dx=axis(q+length)-x
      car.x=x;car.z=-q;car.yaw=-atan2(dx,length)
      car.c=cos(car.yaw);car.s=sin(car.yaw)
      car.root.position.set(x,0,-q)
      car.root.rotation.y=car.yaw
      car.root.scale.z=1/car.c
    }
    for(const d of doors){
      Object.assign(d,at(d.s,side*1.531))
      d.nx=side*d.car.c;d.nz=-side*d.car.s
      d.sill=deck;d.height=2.57;d.width=1.56
    }
  }
  function at(s,u=0){
    const car=cars[clamp(floor(s/length),0,n-1)],delta=s-length*car.j
    return {x:car.x-delta*car.s/car.c+u*car.c,z:car.z-delta-u*car.s,yaw:car.yaw}
  }
  layout(homeM)
  function show(p,mats,driving){
    for(const car of cars){
      const dist=hypot(car.x-p.x,car.z-p.z-length*.5)
      car.root.visible=dist<315
      if(!car.root.visible)continue
      const close=dist<(car.model?.root.visible?88:78)
      if(!close&&!car.profile){
        car.profile=coachProfile(mats,model,car.j)
        car.root.add(car.profile)
      }
      if(close&&!car.model){
        car.model=coach(mats,model,car.j,side)
        car.root.add(car.model.root)
      }
      if(car.profile)car.profile.visible=!close
      if(!car.model)continue
      const {root,shutters,stairs}=car.model
      root.visible=close
      stairs.visible=!driving
      shutters.visible=driving
    }
  }
  return {model,side,first,last,total,at,layout,doors,cars,show,homeM,
    get start(){return m},lo:nose+1.16,hi:total-nose-1.16}
}

export function stationPlay(city,outside,p,clear,face,notify){
  // Cancel the district transform once. Moving parts now share the units
  // used by the legacy façade, camera and the player's street coordinates.
  const scene=new Group(),[e,s]=es(0,0)
  scene.position.set(e,0,s)
  scene.scale.set(1/scale,1,1/scale)
  scene.rotation.y=-bearing
  city.group.add(scene)
  const glass=outside.boxes.filter(b=>b.walkThrough).map(b=>slidingGlass(scene,city.mats,b))
  const trains=[
    consist(scene,city.data,cars.skane,-19.665,104.64,-1,356),
    consist(scene,city.data,cars.silver,5.344,122.34,1,480),
    consist(scene,city.data,cars.skane,15.021,217.2,-1,480)
  ].filter(Boolean)
  const hall=d=>d?glass.find(g=>g.matches(d)):null
  let train=null,saloon=0,side=0,crossing=null,cab=0,speed=0,braking=false
  function reset(){
    train=crossing=null;cab=speed=side=saloon=0;braking=false
    for(const g of glass)g.reset()
    for(const t of trains)t.layout(t.homeM)
  }
  function update(dt){
    for(const g of glass)g.update(p,dt)
    for(const t of trains)t.show(p,city.mats,!!cab&&t===train)
  }
  function start(route){
    const d=trains[0]?.doors.at(-2)
    if(route==='train'&&!d)return
    const yaw=route==='hall'?-PI/2:atan2(d.nx,d.nz)
    const at=route==='hall'?{x:-99.43,z:-66.7}:{x:d.x+d.nx*1.74,z:d.z+d.nz*1.74}
    return {...at,yaw,angle:yaw+PI,pitch:.091}
  }
  function doorAt(yaw){
    if(p.z> -84||p.z< -484||abs(p.x)>46||p.level>.41)return
    for(const t of trains)for(const d of t.doors){
      const dx=p.x-d.x,dz=p.z-d.z
      const normal=d.nx*dx+d.nz*dz,lateral=d.nz*dx-d.nx*dz
      if(normal<.045||normal>2.66||abs(lateral)>1.21)continue
      if(normal>1.17&&d.nx*sin(yaw)+d.nz*cos(yaw)<.07)continue
      return d
    }
  }
  const closest=()=>train.doors.find(d=>abs(d.s-saloon)<1.17)
  const cabEnd=()=>saloon<train.lo+1.02?-1:saloon>train.hi-1.02?1:0
  function focus(yaw){
    if(crossing||cab)return
    if(train){
      if(cabEnd())return choice(train,action('rail:drive','Drive train'))
      const d=closest()
      if(d)return choice(d,action('rail:exit','Leave train'))
    }else{
      const d=doorAt(yaw)
      if(d)return choice(d,action('rail:board','Board train'))
    }
  }
  function landing(d){
    for(const out of [1.315,1.61,1.067,1.968])for(const offset of [0,.38,-.38]){
      const x=d.x+out*d.nx+offset*d.nz,z=d.z+out*d.nz-offset*d.nx
      if(clear(x,z))return {x,z,level:0}
    }
  }
  function act(id,target,yaw){
    const selected=focus(yaw)
    if(!selected||selected.target!==target||selected.primary.id!==id)return false
    if(id==='rail:drive'){
      cab=cabEnd()
      saloon=cab===1?train.hi:train.lo
      side=0
      place()
      return true
    }
    const entering=id==='rail:board'
    const t=entering?trains.find(row=>row.doors.includes(target)):train
    const to=entering?{...t.at(target.s),level:deck}:landing(target)
    if(!to){
      notify('Platform obstructed · Try another door',1900)
      return false
    }
    train=t
    saloon=target.s;side=0
    // Step out facing the concourse along the platform, with the
    // parked coach beside the camera.
    const onto=atan2(-target.nx,-target.nz)
    crossing={entering,from:{x:p.x,z:p.z,level:p.level},to,age:0,
      yaw:entering?atan2(target.nx,target.nz):onto,finish:entering?to.yaw:target.yaw+PI}
    p.pace=0
    return true
  }
  function place(){
    const at=train.at(saloon,side)
    p.x=at.x;p.z=at.z;p.level=deck
    if(cab){
      p.angle=at.yaw+(cab>0?PI:0)
      p.pace=0
      face(at.yaw+(cab<0?PI:0),.137)
    }
  }
  function cross(dt){
    const c=crossing,t=min(1,c.age+=dt*1.27),f=ease(t)
    for(const key of ['x','z','level'])p[key]=lerp(c.from[key],c.to[key],f)
    const turn=c.finish-c.yaw
    face(c.yaw+atan2(sin(turn),cos(turn))*ease(max(0,(t-.48)/.52)),.11)
    if(t===1){
      if(!c.entering)train=null
      crossing=null
    }
  }
  function walk(dx,dz,dt){
    const a=train.at(saloon),x=p.x,z=p.z
    // Each car has the same unobstructed central aisle. Resolve travel in
    // its local frame so sliding along a seat won't stall a held stick.
    saloon=clamp(saloon-dx*sin(a.yaw)-dz*cos(a.yaw),train.lo,train.hi)
    side=clamp(side+dx*cos(a.yaw)-dz*sin(a.yaw),-.21,.21)
    place()
    const len=hypot(x-p.x,z-p.z)
    if(len>.0001)p.angle=atan2(p.x-x,p.z-z)
    p.stride+=min(len*3.25,dt*11.3)
    p.pace+= (min(1,len/(dt*3.5||1))-p.pace)*min(1,dt*16)
  }
  function leaveCab(){
    if(!cab)return
    if(abs(speed)>.01){braking=true;return}
    const yaw=train.at(saloon).yaw+(cab>0?PI:0)
    face(yaw,.076)
    p.angle=yaw+PI
    cab=0;braking=false;speed=0
  }
  function run(dt,power){
    const t=braking?0:clamp(power,-1,1)*cab*13
    const force=t*speed<=0?6.9:4.08
    speed+=clamp(t-speed,-force*dt,force*dt)
    const next=train.start+speed*dt
    train.layout(clamp(next,train.first,train.last))
    if(next>=train.last||next<=train.first)speed=0
    place()
    if(braking&&speed===0)leaveCab()
  }
  function hint(touch,yaw){
    if(!train||crossing)return ''
    if(cab){
      if(braking)return 'Braking…'
      const end=train.start>=train.last?1:train.start<=train.first?-1:0
      if(end)return 'End of track · '+(cab===end?(touch?'Pull back':'S')+' to reverse':(touch?'Push forward':'W')+' to depart')
      return touch?'Left drag ↑ / ↓ · Release to brake':'W / S · Release to brake'
    }
    if(cabEnd())return ''
    const forward=cos(yaw-train.at(saloon).yaw)>=0
    return 'Cab · '+Math.ceil(forward?train.hi-saloon:saloon-train.lo)+' m ahead'
  }
  // The navigation mesh excludes the rails at floor height. Also keep
  // the platform orbit on this side of parked cars, wherever they stop.
  function protect(cam){
    if(p.z>-79||p.z< -491||abs(p.x)>55||p.level>.41)return
    const dx=cam.x-p.x,dy=cam.y-1.41,dz=cam.z-p.z
    const n=Math.ceil(hypot(dx,dy,dz)/.21)
    for(let i=1;i<=n;i++){
      const u=i/n,y=1.41+dy*u
      if(y<.48||y>4.31)continue
      const x=p.x+u*dx,z=p.z+u*dz
      for(const t of trains){
        const m=-z-t.start
        if(m<-.1||m>t.total+.1||abs(x-t.at(m).x)>1.65)continue
        const k=(i-1)/n
        cam.set(p.x+k*dx,1.41+k*dy,p.z+k*dz)
        return true
      }
    }
  }
  // Eye-level travel keeps the lens inside the narrow coach. Reverse
  // uses the opposite windscreen while the driver remains at the controls.
  function view(camera,yaw,pitch){
    if(!train)return false
    p.g.visible=false
    if(cab){
      const dir=cab*speed<-.08?-cab:cab
      const at=train.at(dir>0?train.hi+1.15:train.lo-1.15)
      camera.position.set(at.x,3.013,at.z)
      camera.rotation.set(-.123,at.yaw+(dir<0?PI:0),0,'YXZ')
    }else{
      camera.position.set(p.x,p.level+1.62,p.z)
      camera.rotation.set(-pitch,yaw,0,'YXZ')
    }
    return true
  }
  return {hall,trains,reset,update,start,focus,act,walk,run,cross,view,hint,leaveCab,landing,protect,
    get active(){return !!train},get driving(){return !!cab},get crossing(){return !!crossing},
    get speed(){return abs(speed)},get braking(){return braking}}
}
