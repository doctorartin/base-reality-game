// A building uses the existing world, actor and camera. Each anchor still
// has its own legacy/creator slot. Only the common shell owns simulation.
import {Group,Vector3} from 'three'
import {shoulderRig} from './shoulder-camera.js'
import {fits} from './level-plan.js'
import {floorPlan,streamLevels} from './levels.js'
import {surfaces} from './surfaces.js'
import {protectProps} from './strike-ray.js'
import {contacts} from './contacts.js'
import {buildings} from './city.js'
import {buildingSchedule} from '../creator/construction.js'
import {along} from '../stockholm/streets.js'
import {mountEntrance} from '../creator/scene.js'
import {creatorBuildings} from '../creator/occupancy.js'
import {fitsGap} from './fracture.js'
import {besideCar} from '../traversal.js'
import {assignPortals,contains,facade,passage,planWithDoors} from './facade.js'

const {abs,min,max,hypot,sin,cos,round,ceil}=Math
const close=(p,q,r)=>abs(p.x-q.x)<r&&abs(p.z-q.z)<r&&(p.x-q.x)**2+(p.z-q.z)**2<=r*r
const clamp=(v,l,h)=>max(l,min(h,v))

function shell(b,plan,scene,cuts,parked,people){
  const group=new Group()
  group.name='Game layout · '+b.label
  scene.add(group)
  const panels=cuts.mount(b,group,people)
  const live=streamLevels(b,plan,group,panels),faces=new Map()
  if(live.car&&parked){
    live.car.at=live.car.goal=parked
    live.car.y=plan.floor(parked)
  }
  // Keep only the edited exterior bays when a floor streams out. This
  // lets a player see an upstairs change from the street without keeping
  // that floor, its lights, or its interior collision objects alive.
  const spare=new Map()
  function keep(k,spec){
    let parts=spare.get(k)
    if(!parts)spare.set(k,parts=[])
    let p=parts.find(part=>part.id===spec.id)
    if(!p)parts.push(p=panels.add(spec))
    return p
  }
  for(const spec of cuts.saved(b.id)){
    const k=Math.floor((spec.bottom-b.base+.05)/plan.h)
    if(!live.floors.has(k))keep(k,spec)
  }
  let revision=-1
  function sync(){
    if(revision===live.revision)return
    for(const [k,f] of faces)if(k!==0&&!live.floors.has(k)){
      for(const p of f.parts)if(!p.damage)panels.remove(p)
      if(f.parts.some(p=>p.damage))spare.set(k,f.parts.filter(p=>p.damage))
      faces.delete(k)
    }
    for(const {view} of live.floors.values())panels.track(view.slabs)
    for(const [k,{section}] of live.floors)if(!faces.has(k)){
      for(const p of spare.get(k)||[])panels.remove(p)
      spare.delete(k)
      faces.set(k,{...facade(b,plan,k,panels,section),section})
    }
    // Remove old internal box faces while this hollow shell is visible.
    panels.roofCuts([...(b.interiorCuts||[]),...live.cutouts.filter(q=>q.roof?live.floors.has(b.floors):
      [...live.floors.keys()].some(k=>abs(plan.floor(k)-q.y)<plan.h))])
    revision=live.revision
  }
  sync()
  const at=y=>clamp(round((y-b.base)/plan.h),0,plan.last)
  const entry=faces.get(0)
  const index=new Map(entry.portals.filter(p=>p.slot).map(p=>[p.slot,p]))
  for(const d of b.doors)for(const slot of d.aliases||[])if(index.has(d.slot))index.set(slot,index.get(d.slot))
  const bounds=[Infinity,Infinity,-Infinity,-Infinity]
  for(const [x,z] of entry.section.ring){
    bounds[0]=min(bounds[0],x);bounds[1]=min(bounds[1],z)
    bounds[2]=max(bounds[2],x);bounds[3]=max(bounds[3],z)
  }
  const near=(x,z,r=0)=>x>=bounds[0]-r&&x<=bounds[2]+r&&z>=bounds[1]-r&&z<=bounds[3]+r
  function within(x,z,y){
    return y>=b.base-.45&&y<b.top+(b.rise||0)+.65&&contains(faces.get(at(y))?.section||entry.section,x,z)
  }
  function step(x,z,y,r,fromX,fromZ,aboard,height=1.77,lift=0){
    // Sweep each input, including a fast swipe, through the same solids.
    // null delegates to the original streets. false is a positive refusal.
    if(!aboard&&(!near(x,z,r+(b.recess||1.6)+.5)||abs(y-b.base)>.48))return null
    const dx=x-fromX,dz=z-fromZ,n=max(1,ceil(hypot(dx,dz)/.14))
    if(n>128)return aboard?false:null
    let feet=y,controlled=aboard
    for(let i=1;i<=n;i++){
      const u=fromX+dx*i/n,v=fromZ+dz*i/n,k=at(feet)
      const f=faces.get(k)||entry
      const inner=contains(f.section,u,v)
      // Outside an opening the original solid retains authority. Include
      // the rim on both sides to cover nav's inflated shell and the sill.
      if(!inner&&!controlled){
        if(!passage(entry,u,v,feet+lift,r+.047,height)||panels.blocked(u,v,feet+lift,r,height,height<1.77))return false
        if(!entry.portals.some(p=>abs((u-p.x)*p.nx+(v-p.z)*p.nz)<(p.cutDepth||.68)&&
          (p.gaps?fitsGap(p,u,feet+lift,v,r+.047,height):p.open&&abs((u-p.x)*p.nz-(v-p.z)*p.nx)<p.width*.5-r)))continue
      }
      // A joined ramp can continue a floor outside this single polygon.
      // Use its own swept edge clearance and incline, without committing
      // the new deck on a speculative diagonal or a rejected movement.
      if(b.route&&plan.roof&&k===plan.last&&!fits(b,u,v,r+.085)){
        const y=b.route.tread(u,v,feet,.23,false)
        if(y==null||panels.hole(k,u,v,r)||panels.blocked(u,v,y,r,height))return false
        feet=y;controlled=true
        continue
      }
      if(!inner&&k>0)return false
      if(!passage(f,u,v,feet+lift,r+.047,height))return false
      if(inner&&k===0&&b.counter?.solid(u,v,r))return false
      const h=inner?live.step(u,v,feet,r):b.base
      if(h===null||panels.blocked(u,v,h+lift,r,height,height<1.77)||!b.clear(u,v,h,r,h+height+lift))return false
      controlled=true
      feet=h
    }
    return controlled?feet:null
  }
  // Camera and pointer queries see remaining solids. Never use a cheap
  // whole-building rectangle for a ray inside an edited building.
  function opaque(x,z,y,r){
    if(y<b.base-.2||y>b.top+(b.rise||0)+2.72)return false
    const i=clamp(Math.floor((y-b.base)/plan.h),0,plan.last)
    const f=faces.get(i)
    if(f&&i<b.floors&&y<b.top&&!passage(f,x,z,y,r,.01))return true
    if(live.occludes(x,z,y,r)||panels.blocked(x,z,y-r,r,2*r))return true
    return false
  }
  let descent=0,landing=null
  function support(dt,player){
    const {x,z,level:y}=player
    if(live.car?.riding){landing=null;return}
    if(landing==null){
      const {level:k,zone}=plan.locate(x,z,y)
      if(!k||zone!=='hall'&&zone!=='roof'||!panels.hole(k,x,z,.185)){
        player.level=live.step(x,z,y,.29)??y
        return
      }
      // A stepped fall follows the floor opening. Avoid teleporting
      // between stories and keep movement on the intact stair and cab.
      let j=k-1
      while(j>0&&panels.hole(j,x,z,.185))j--
      landing=plan.floor(j)
      descent=0
    }
    descent=min(18,descent+dt*15.3)
    player.level=max(landing,y-descent*dt)
    if(player.level<=landing+.0001){landing=null;descent=0}
  }
  function load(k){
    live.loadExtra(k);sync()
    return faces.get(k)
  }
  function update(dt,player,inBuilding){
    live.update(dt,player,inBuilding)
    sync()
    panels.update(dt,player,inBuilding)
  }
  function dispose(){
    live.dispose()
    panels.dispose()
    group.removeFromParent()
  }
  return {b,plan,live,panels,group,faces,near,within,step,update,opaque,index,dispose,keep,load,support,
    get falling(){return landing!=null}}
}

export function walkIns(outside,player,reserved){
  if(outside.block)protectProps(outside.boxes,outside.block)
  const cuts=surfaces(outside.scene,outside.observeDamage)
  const active=new Map(),catalog=new WeakMap(),carStops=new Map()
  const bank=buildings(outside),changed=new Set(),synthetic=[],labels=new Map()
  let current=null,lastX=Infinity,lastZ=Infinity,enabled=false,revision=0,source,bindings,fromVehicle=false
  const hosts=new WeakMap()
  let mounts=0
  const hits=contacts(outside,player,cuts,active,bank,compute,draw=>{
    for(let o=draw;o;o=o.parent)if(hosts.has(o))return hosts.get(o)
    return draw?null:source
  },id=>{changed.add(id);lastX=Infinity})
  function bind(city,north=false){
    bank.bind(city,north)
    city.roomStep=npcStep
  }
  function attach(asset){
    const remove=bank.attach(asset)
    hosts.set(asset.group,asset)
    asset.roomStep=npcStep
    return ()=>{
      for(const a of active.values())if(a.b.asset===asset)drop(a)
      hits.pool.forget(asset)
      hosts.delete(asset.group)
      delete asset.roomStep
      remove()
    }
  }
  function drop(a){
    if(a.live.car)carStops.set(a.b.id,a.live.car.goal)
    if(a.panels.list.some(p=>p.damage||p.opening)||cuts.damage(a.b.id).total)changed.add(a.b.id)
    hits.pool.depart(a)
    a.dispose()
    active.delete(a.b.id)
    mounts++
    if(current===a)current=null
  }
  function compute(raw){
    let record=catalog.get(raw)
    const claims=raw.doors.filter(d=>reserved(d.slot)).map(d=>d.slot).join('|')
    const frame=raw.asset?.clearance
    if(!record||record.claims!==claims||record.frame!==frame){
      let b=assignPortals(raw,reserved)
      // A room claim hides an opening, not the rest of the address.
      // Anchor the core to the original set whenever it was viable. A
      // protected entrance or unsafe projection can never become a cut.
      let plan
      if(b.doors.length){
        if(claims){
          const full=assignPortals(raw,()=>false)
          if(b.doors.every(d=>full.doors.some(o=>o.slot===d.slot)))plan=floorPlan(full)
        }
      }
      plan??=floorPlan(b)
      if(!plan)({b,plan}=planWithDoors(b,floorPlan))
      record={b,plan,claims,frame}
      catalog.set(raw,record)
    }
    return record
  }
  function entrances(visible){
    // Door art at street distance is one cheap instanced-colour mesh.
    // The local hinged leaf takes over at interaction distance. Never draw
    // over a room installed by a builder.
    const retain=new Set()
    synthetic.length=0
    for(const {b} of visible)for(const d of b.doors)if(d.synthetic&&!reserved(d.slot)){
      synthetic.push(d.anchor)
      if(active.has(b.id))continue
      retain.add(d.slot)
      if(!labels.has(d.slot))labels.set(d.slot,mountEntrance(outside.scene,d.anchor))
    }
    for(const [key,model] of labels)if(!retain.has(key)){
      model.removeFromParent()
      model.geometry.dispose();model.material.dispose()
      labels.delete(key)
    }
  }
  function approach(x,z,asset,vehicle,prefer){
    const selected=[],visible=[]
    for(const raw of bank.around(x,z,asset)){
      const range=raw.doors.reduce((v,p)=>min(v,hypot(x-p.x,z-p.z)),Infinity)
      const old=active.get(raw.id),edited=changed.has(raw.id)||cuts.damage(raw.id).total>0
      // Only a nearby edited house needs its interior visible from a car.
      if(vehicle&&!old&&!edited)continue
      const threshold=old||edited?29:raw.recess?7.2:4.7
      let nearest=range
      if(nearest>threshold){
        const shape=raw.section?.(0)||raw
        if(contains(shape,x,z))nearest=0
        else for(const ring of [shape.ring,...shape.holes])for(let i=0;i<ring.length;i++)
          nearest=min(nearest,Math.sqrt(along(x,z,ring[i],ring[(i+1)%ring.length])))
      }
      if(raw.id!==prefer&&nearest>threshold&&(!raw.doors[0]?.synthetic||range>=30))continue
      const record=compute(raw)
      if(!record.plan)continue
      if(range<30)visible.push(record)
      if(raw.id===prefer||nearest<=threshold)selected.push({...record,rank:raw.id===prefer?-100:nearest-(edited?1.1:old?.5:0)})
    }
    selected.sort((a,b)=>a.rank-b.rank)
    // Keep addressed indoor state around turns but never keep a whole
    // neighbourhood's renderable rooms alive.
    const keep=selected.slice(0,3)
    for(const a of active.values())if(!keep.some(q=>q.b===a.b))drop(a)
    for(const {b,plan} of keep)if(!active.has(b.id)){
      const a=shell(b,plan,outside.scene,cuts,carStops.get(b.id),outside.people)
      hits.pool.hide(b.id,a.panels)
      active.set(b.id,a)
      mounts++
    }
    entrances(visible)
  }
  function step(x,z,y,r=.29,fromX=player.x,fromZ=player.z,isPlayer=true,height=1.77){
    if(isPlayer&&!enabled)return null
    if(hits.pool.blocked(x,z,y,r))return false
    if(!active.size)return null
    if(isPlayer&&current?.falling)return false
    if(isPlayer&&current)return current.step(x,z,y,r,fromX,fromZ,true,height)
    for(const a of active.values()){
      const v=a.step(x,z,y,r,fromX,fromZ,isPlayer&&current===a,height)
      if(v!==null)return v
    }
    return null
  }
  function npcStep(x,z,fromX,fromZ,y=0){
    const v=step(x,z,y,.29,fromX,fromZ,false)
    return v===null?null:v!==false&&abs(v-y)<.28
  }
  function update(dt,on,asset,vehicle=false,version=0){
    const {x,z,level}=player
    if(on!==enabled||vehicle!==fromVehicle||bank.revision!==revision||source!==asset||version!==bindings){
      enabled=on;fromVehicle=vehicle;bindings=version
      lastX=Infinity;revision=bank.revision;source=asset
    }
    if(!on||current&&(!current.b.active()||!current.near(x,z,6)&&!current.live.car?.riding))current=null
    if(!current&&(on||vehicle&&changed.size)&&(abs(x-lastX)+abs(z-lastZ)>(vehicle?2:.55))){
      approach(x,z,asset,vehicle)
      lastX=x;lastZ=z
    }
    for(const a of active.values()){
      if(!a.b.active()||a!==current&&!a.near(x,z,45)){drop(a);continue}
      const within=on&&(!current||current===a)&&(current===a&&a.live.car?.riding||a.within(x,z,level))
      if(within){
        current=a
        a.support(dt,player)
      }else if(current===a){current=null;lastX=Infinity}
      if(on||vehicle)a.update(dt,player,within)
    }
    hits.pool.update(dt,player)
  }
  // Retain the survey frame right through an exposed gate, both ways.
  // No elevator or camera reset on a change of supporting surface.
  function roofChange(high){
    const {x,z,level}=player,from=current?.b
    if(!high){
      if(!from?.route||!current.plan.roof||level<from.top-.21||contains(from,x,z))return high
      // Use a fresh route so the home always starts on its own surface.
      const deck=from.route,landing=from.doors[0]?.anchor?.placeRoof?.()
      if(!landing||landing.tread(x,z,level,.23)==null)return high
      landing.routeAsset=deck.routeAsset
      return landing
    }
    const asset=high.routeAsset
    if(!asset||high.house()==null)return high
    for(const raw of bank.around(x,z,asset)){
      if(raw.asset!==asset||raw.houseIndex!==high.house()||!raw.route||
        abs(level-raw.top)>.23||!fits(raw,x,z,.39))continue
      const {b,plan}=compute(raw)
      if(!plan?.roof||plan.locate(x,z,level).zone!=='roof')continue
      approach(x,z,asset,false,b.id)
      const a=active.get(b.id)
      if(!a)continue
      a.load(plan.last)
      if(a.step(x,z,level,.29,x,z,true)===false||a.panels.hole(plan.last,x,z,.29))continue
      current=a
      return null
    }
    return high
  }
  function door(d){
    if(enabled&&d&&!reserved(d.slot))for(const a of active.values()){
      const p=a.index.get(d.slot)
      if(p)return {a,p}
    }
    return null
  }
  function resolve(d){
    const direct=door(d)
    if(direct||!enabled||!d?.slot||current||reserved(d.slot))return direct
    const {x,z}=player
    // A fourth doorway can be closer than an edited neighbour's facade.
    // Resolve it on the actual tap without raising the resident room cap.
    if(hypot(x-d.x,z-d.z)>Math.max(4.5,(d.lip||0)+2.5))return
    for(const raw of bank.around(x,z,source)){
      if(!raw.doors.some(p=>p.slot===d.slot))continue
      const {b,plan}=compute(raw)
      if(!plan||!b.doors.length)continue
      const match=b.doors.some(p=>p.slot===d.slot||p.aliases?.includes(d.slot))
      if(!match){
        const list=b.doors.filter(p=>!reserved(p.slot))
        const nearest=list.sort((a,b)=>hypot(a.x-x,a.z-z)-hypot(b.x-x,b.z-z))[0]
        if(nearest)return {other:nearest}
        continue
      }
      approach(x,z,source,false,b.id)
      return door(d)
    }
  }
  // A floor or closed partition cannot offer an interaction with an
  // actor on the other side. Open bays use the same test as the camera.
  function visible(p){
    if(!current)return true
    if(abs((p.level??0)-player.level)>.79)return false
    const dx=p.x-player.x,dz=p.z-player.z,n=Math.ceil(hypot(dx,dz)/.14)
    for(let i=1;i<n;i++)if(current.opaque(player.x+dx*i/n,player.z+dz*i/n,player.level+1.23,.045))return false
    return true
  }
  const pointer=new Vector3()
  function focus(camera,yaw,aim,doorway,unarmed=true){
    if(!enabled)return null
    if(current){
      const car=current.live.focus(player)
      if(car)return {...car,target:car.target||current.live.car}
    }
    const direct=!current&&door(doorway)
    if(direct&&!direct.p.broken)return describe(direct.a,direct.p,direct.p)
    if(doorway&&!current&&!direct)return null
    const eye=camera.position
    if(aim)pointer.set(aim.x,aim.y,.6).unproject(camera).sub(eye).normalize()
    let pick,score=Infinity
    for(const a of active.values()){
      if(current?current!==a:!a.near(player.x,player.z,2.4))continue
      for(const p of a.panels.list){
        if(p.locked||p.broken||!current&&p.slot&&reserved(p.slot)||
          p.bottom>player.level+.37||p.bottom+p.height<player.level+1.2)continue
        const dx=player.x-p.x,dz=player.z-p.z,perp=dx*p.nx+dz*p.nz
        const tangent=dx*p.nz-dz*p.nx,w=p.width/2
        if(abs(perp)>2.24||abs(tangent)>w+1.45)continue
        const gate=p.kind==='door'
        const vx=aim?pointer.x:-sin(yaw),vz=aim?pointer.z:-cos(yaw)
        const normal=vx*p.nx+vz*p.nz
        let hit=false,t=clamp(tangent,-w+.065,w-.065)
        if(abs(normal)>.04){
          const x=aim?eye.x:player.x,z=aim?eye.z:player.z
          const d=((p.x-x)*p.nx+(p.z-z)*p.nz)/normal
          const u=(x+d*vx-p.x)*p.nz-(z+d*vz-p.z)*p.nx
          const y=aim?eye.y+d*pointer.y:player.level+1.1
          if(d>.012&&abs(u)<=w+.035&&y>=p.bottom&&y<=p.bottom+p.height){hit=true;t=u}
        }
        if(!hit&&(aim||!gate))continue
        const point={x:p.x+t*p.nz,z:p.z-t*p.nx}
        if(p.gaps&&fitsGap(p,point.x,p.bottom+1.12,point.z))continue
        const d=hypot(point.x-player.x,point.z-player.z)
        if(d>(gate?2.54:1.86)||!hit&&d>1.31)continue
        const priority=d+(hit?0:.46)-(gate?.4:0)
        if(priority>=score)continue
        let free=true
        for(let i=.115;i<d-.18;i+=.115)if(a.opaque(player.x+(point.x-player.x)*i/d,
          player.z+(point.z-player.z)*i/d,player.level+1.19,.041)){free=false;break}
        if(free){pick=describe(a,p,point);score=priority}
      }
    }
    return pick||(unarmed&&!current&&!doorway?hits.close(camera,yaw,aim):null)
  }
  function describe(a,p,point){
    const target=p.anchor||p
    const hit=()=>active.get(a.b.id)===a&&!p.locked&&!p.broken&&
      a.panels.hit(p,p.kind==='window'?.59:p.kind==='door'?.52:.36,{...point,y:p.bottom+1.12})
    if(p.kind==='door'){
      const closing=!!(p.open||p.opening)
      const alternate=a.b.doorDamage!==false&&!closing?'Strike door':null
      return {target,point,anchor:p.anchor,label:closing?'Close door':'Open door',alternate,
        other:hit,strikeOther:true,run:()=>active.get(a.b.id)===a&&a.panels.toggle(p,player)}
    }
    return {target,point,strike:true,label:p.kind==='window'?(p.damage?'Break glass':'Crack glass'):'Strike wall',run:hit}
  }
  const shoulder=shoulderRig()
  function protect(camera,dt,yaw,pitch,sight,climb){
    const {x,z}=player
    let a=current
    if(!a&&(enabled||climb))for(const shell of active.values()){
      if(shell.near(x,z,climb?3.5:1.2)&&(climb||
        shell.faces.get(0)?.portals.some(p=>p.open&&close(player,p,1.86))||player.crouch&&shell.panels.breaches.length)){
        a=shell;break
      }
    }
    if(!a){shoulder.reset();return false}
    const opaque=player.crouch?besideCar(outside.fleet,player,a.opaque):a.opaque
    return shoulder.frame(camera,dt,player,yaw,pitch,opaque,sight,climb)
  }
  function reset(){
    for(const a of active.values())drop(a)
    hits.reset();cuts.reset()
    carStops.clear()
    changed.clear();entrances([])
    lastX=Infinity;shoulder.reset()
  }
  // Ordinary draft inspection only, never on a gameplay frame. Read the
  // validated meshes and mounts, so a flag alone can't promise a route.
  function inspect(asset){
    if(!asset?.pkg.street?.houses)return []
    const byIndex=new Map(creatorBuildings(asset).map(raw=>[raw.houseIndex,compute(raw)]))
    return asset.pkg.street.houses.map((h,i)=>{
      const {b,plan}=byIndex.get(i)||{}
      const authored=(h.occupancy?.rooms||[]).map(o=>o.entrance)
      const row={house:i,key:h.id||b?.id||null,authored,damage:true,construction:buildingSchedule(h,i)}
      if(!plan)return {...row,walkIn:false,reason:!h.entry&&!h.doors?.length?'No entry':
        authored.length===(h.doors?.length||1)?'Authored room':'No clear shared layout or existing roof route'}
      return {...row,walkIn:true,approximate:true,storeys:b.floors,roof:plan.roof,
        stairs:plan.topFloor>0,hatch:!!plan.hatch,lift:!!plan.lift,doorDamage:b.doorDamage!==false,entrances:b.doors.map(d=>({
          slot:d.slot,path:plan.approach(d).map(p=>asset.here(p.x,p.z).map(x=>+x.toFixed(3)))
        }))}
    })
  }
  function status(){
    if(!current)return null
    const {b,live,plan,index}=current,{level,zone}=plan.locate(player.x,player.z,player.level)
    return {id:b.id,label:b.label,level,zone,roof:plan.roof,approximate:true,damage:cuts.damage(b.id),
      doors:[...new Set(index.values())].map(({slot,open,broken})=>({slot,open,broken})),
      lift:live.car?{at:live.car.at,phase:live.car.phase}:null}
  }
  function converted(box){
    for(const a of active.values())if(a.b.proxies?.has(box))return true
    return false
  }
  return {active,converted,resolve,roofChange,roofs:bank.around,step,npcStep,door,focus,visible,inspect,protect,update,reset,status,bind,attach,synthetic,hits,register:bank.register,
    // A read-only game total. No world writes or automatic state changes.
    damage:id=>({...cuts.damage(id),state:'standing'}),
    get inside(){return current},get lineRevision(){return mounts+hits.revision},get nearby(){return enabled&&active.size>0}}
}
