// Input contacts use the actual rendered skin. Walkable walls own their
// existing collision. Everything else can still lose its outer surface.
// No builder, location or specific weapon needs to provide a mesh list.
import {Group,Vector3,Raycaster} from 'three'
import {hardImpactSpeed} from '../impact.js'
import {blastRadius,roofHeight,struckStoreys} from './slab-breaks.js'
import {viewPlan,shellView} from './shell-view.js'
import {contains,edges,facade} from './facade.js'
import {fitsGap,measuredPane} from './fracture.js'
import {throughPane} from './surfaces.js'

const {abs,min,max,hypot,floor}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const local=(p,v)=>(v.x-p.x)*p.nz-(v.z-p.z)*p.nx
const depth=(p,v)=>(v.x-p.x)*p.nx+(v.z-p.z)*p.nz
const near=(p,v)=>hypot(p.x-v.x,p.z-v.z)
const visible=o=>!o||o.visible&&visible(o.parent)
function touches(p,v,t=.018){
  return abs(local(p,v))<=p.width*.5+t&&v.y>=p.bottom-t&&v.y<=p.bottom+p.height+t
}
function paneAt(p,v){
  const q=p.pane
  return !!q&&abs(local(p,v)-(q.u||0))<q.w*.5&&v.y>p.bottom+q.sill&&v.y<p.bottom+q.sill+q.h
}
function owned(draw,shell){
  for(let m=draw;m;m=m.parent)if(m===shell)return true
  return false
}

// A bay becomes a visible pane where the player actually found one.
// Remember even a partial mark so opening a door or streaming a floor
// cannot silently change the material between taps.
function exteriorSkin(p,h,wide,parts){
  if(p.kind==='door'||!p.exterior)return
  // Repeated strikes meet the true recess. Keep their cutting frame on
  // the original surface so the new cut still joins its outside edge.
  const s=h.face.section
  const front=s?.dent&&p.nx*s.nx+p.nz*s.nz>.999?
    s.plane-p.x*s.nx-p.z*s.nz:depth(p,h.point)
  if(!h.face.glass||wide){
    const skin={kind:'wall',front,depth:front}
    if(wide&&h.face.glass)skin.shards=true
    return skin
  }
  if(p.pane&&(p.glazed||p.backed||p.measured))return {kind:'window',pane:p.pane,front,depth:front,measured:!!p.backed||p.measured||p.skin?.measured}
  const g=h.face.bounds
  const measured=g&&measuredPane(p,g,parts)
  if(measured)return {kind:'window',pane:measured,measured:true,front,depth:front}
  const w=min(p.width*.82,1.63),height=min(p.height*.65,1.81)
  const u=clamp(local(p,h.point),(-p.width+w)/2,(p.width-w)/2)
  const sill=clamp(h.point.y-p.bottom-height*.5,.025,p.height-height-.025)
  return {kind:'window',pane:{u,w,h:height,sill},front,depth:front}
}

// Retain only edited pieces outside loaded interiors. A distant shot or
// collision must never instantiate a stack of levels or start an elevator.
function remnants(outside,active,cuts){
  const history=new Map(),shown=new Map()
  function park(b,point){
    let r=history.get(b.id)
    if(!r){
      r={b,x:point.x,z:point.z}
      history.set(b.id,r)
    }
    r.x=point.x;r.z=point.z
    return r
  }
  function put(b,point){
    let item=shown.get(b.id)
    if(!item){
      const root=new Group()
      root.name='Street · damaged surfaces'
      outside.scene.add(root)
      const panels=cuts.mount(b,root,outside.people)
      for(const saved of cuts.saved(b.id))panels.add(saved)
      item={b,panels,root}
      if(b.interiorCuts)panels.roofCuts(b.interiorCuts)
      shown.set(b.id,item)
    }
    if(point)park(b,point)
    return item.panels
  }
  function hide(id,next){
    const item=shown.get(id)
    if(!item)return
    if(next)item.panels.transfer(next)
    item.view?.dispose()
    item.panels.dispose();item.root.removeFromParent()
    shown.delete(id)
  }
  function depart(a){
    const spec=cuts.saved(a.b.id)
    if(spec.length||a.panels.slabs.length)park(a.b,spec[0]||a.panels.slabs.at(-1))
  }
  function forget(asset){
    for(const [id,r] of history)if(r.b.asset===asset){
      hide(id);history.delete(id)
    }
  }
  function update(dt,player){
    for(const [id,r] of history){
      if(active.has(id)||!r.b.active()||near(r,player)>(shown.has(id)?780:735)){
        hide(id);continue
      }
      const panels=put(r.b),item=shown.get(id)
      if(r.b.ring&&r.b.lines&&near(r,player)<88){
        item.view??=shellView(item)
        item.view.update()
      }else if(item.view){
        item.view.dispose()
        item.view=null
      }
      panels.update(dt,player)
    }
  }
  function blocked(x,z,y,r){
    for(const {panels} of shown.values())if(panels.blocked(x,z,y,r))return true
    return false
  }
  function reset(){
    for(const id of shown.keys())hide(id)
    history.clear()
  }
  return {put,depart,hide,forget,update,blocked,reset,shown}
}

// Find the edge underneath a hit even from the far side of the street.
// The index also supplies a stable identity for unmapped and unloaded LODs.
function match(raw,h){
  const v=h.point,up=h.face.normal
  if(v.y<raw.base-.085||v.y>raw.top+.035||!owned(h.draw,raw.shell))return null
  const step=(raw.top-raw.base)/raw.floors
  const k=clamp(floor((v.y-raw.base)/step),0,raw.floors-1)
  const section=raw.section?.(k)||raw
  let best
  for(const e of edges(section)){
    if(abs(up.x*e.nx+up.z*e.nz)<.62)continue
    const x=v.x-e.a[0],z=v.z-e.a[1],u=x*e.dx+z*e.dz
    if(u<-.04||u>e.w+.04)continue
    const d=abs(x*e.nx+z*e.nz)
    if(d>(raw.recess||.76)||d>=(best?.d??Infinity))continue
    best={k,d,edge:e.key,raw,section}
  }
  return best
}
function looseId(v,asset){
  const scope=asset?'place.'+(asset.site.key||asset.site.mark.join(',')):'city'
  return 'skin.'+scope+'.'+floor(v.x/18)+'.'+floor(v.z/18)
}
function looseSpec(v,face,id,wide){
  const {normal,glass,bounds:fit}=face
  const len=hypot(normal.x,normal.z),nx=normal.x/len,nz=normal.z/len
  // A standalone sheet may have no registered footprint. Cut the
  // actual sheet without manufacturing a deep solid behind the glass.
  if(wide)return {x:v.x,z:v.z,id,backed:true,exterior:true,kind:'wall',
    material:glass?'office':'stone',nx,nz,width:5,height:14.6,bottom:max(.055,v.y-7.3),cutDepth:.51,pileY:.06}
  const h=fit?.h??(glass?1.67:1.38),w=fit?.w??(glass?1.46:1.05)
  const bottom=max(.055,fit?.bottom??v.y-h*.51)
  return {x:fit?.x??v.x,z:fit?.z??v.z,id,backed:true,exterior:true,kind:glass?'window':'wall',
    material:glass?'office':'stone',nx,nz,width:w,height:h,bottom,cutDepth:.51,
    pane:glass?{w,h,sill:0}:null,pileY:.06}
}

// Aiming inside a walk-in uses exactly the hinged leaf and partition
// extents used by the walker. A hole above a sill passes a ray, not feet.
function panelRay(a,eye,dir,far){
  let best
  function test(p,x,z,nx,nz,width){
    const den=nx*dir.x+nz*dir.z
    if(abs(den)<.00001)return
    const t=((x-eye.x)*nx+(z-eye.z)*nz)/den
    if(t<=.023||t>far)return
    const y=eye.y+t*dir.y
    if(y<p.bottom||y>p.bottom+p.height)return
    const X=eye.x+t*dir.x,Z=eye.z+t*dir.z
    if(abs((X-x)*nz-(Z-z)*nx)>width*.5||throughPane(p,X,y,Z))return
    const point=new Vector3(X,y,Z),side=den<0?1:-1
    best={a,p,point,distance:t,face:{normal:new Vector3(side*nx,0,side*nz),glass:p.glazed&&paneAt(p,point)}}
    far=t
  }
  for(const p of a.panels.list){
    if(p.open&&!p.gaps&&p.kind!=='door'||p.locked)continue
    if(p.kind==='door'){
      if(!p.broken)for(const leaf of p.leaves)test(p,leaf.u,leaf.v,leaf.nx,leaf.nz,leaf.w)
    }else if(!p.exterior||p.glazed||p.damage&&!p.broken||depth(p,eye)<0){
      test(p,p.x,p.z,p.nx,p.nz,p.width)
    }
  }
  return best
}
export function contacts(outside,player,cuts,active,bank,compute,assetAt,refresh=()=>{}){
  const pool=remnants(outside,active,cuts),ray=new Raycaster()
  const direction=new Vector3(),origin=new Vector3()
  let serial=0,stale=true,last=null
  function trace(eye,dir,far){
    if(!(far>.025))return null
    let best=cuts.cast(eye,dir,far)
    if(best?.flat&&abs(best.flat.y)>.42){
      const {x,y,z}=best.point
      for(const b of bank.around(x,z,assetAt(best.draw))){
        if(!owned(best.draw,b.shell)||!contains(b,x,z))continue
        let k=b.floors
        if(abs(y-roofHeight(b,x,z))>.43){
          if(!b.plates?.some(h=>abs(h-y)<.23))continue
          k=Math.round((y-b.base)*b.floors/(b.top-b.base))
          if(!k||k>b.floors)continue
        }
        best.slab={b,k}
        best.face={normal:best.flat.clone(),glass:false}
        break
      }
    }
    if(best)far=best.distance
    for(const a of active.values()){
      if(!a.near(eye.x,eye.z,far+2))continue
      const part=panelRay(a,eye,dir,far)
      if(part){best=part;far=part.distance}
      // The stair, landing, cab and floor slabs stop a ray too. Raycast
      // their real meshes instead of filling the bore of an open stair.
      const core=a.group.children.find(g=>g.name==='Shared levels')
      if(!core)continue
      core.updateWorldMatrix(true,true)
      ray.set(eye,dir);ray.far=far;ray.near=.023
      const solid=ray.intersectObject(core).find(h=>visible(h.object))
      if(solid&&solid.distance<far-.002){
        best={point:solid.point,distance:solid.distance};far=solid.distance
        const plate=solid.object.userData.roomSlab||solid.object.parent?.userData.roomSlab
        if(plate&&plate.k>0){
          best.slab={b:a.b,k:plate.k}
          best.face={normal:new Vector3(0,dir.y>0?-1:1,0),glass:false}
        }else best.protected=true
      }
    }
    // A lower-detail view can show intervening floors too.
    for(const item of pool.shown.values())if(item.view){
      item.root.updateWorldMatrix(true,true)
      ray.set(eye,dir);ray.far=far;ray.near=.023
      const hit=ray.intersectObjects(item.root.children.filter(o=>o.userData.roomSlab))[0]
      if(hit&&hit.distance<far-.002){
        best={point:hit.point,distance:hit.distance};far=hit.distance
        const {k}=hit.object.userData.roomSlab||hit.object.parent.userData.roomSlab
        if(k){best.slab={b:item.b,k};best.face={normal:new Vector3(0,dir.y>0?-1:1,0),glass:false}}
        else best.protected=true
      }
    }
    return best
  }
  function lookup(h){
    if(h.p&&active.get(h.a.b.id)===h.a&&h.a.panels.list.includes(h.p))return {panels:h.a.panels,p:h.p,parts:h.a.faces?.get(h.p.storey)?.parts||h.a.panels.list}
    if(!h.draw)return
    const {x,z}=h.point
    let nearest
    for(const raw of bank.around(x,z,assetAt(h.draw))){
      const m=match(raw,h)
      if(m&&m.d<(nearest?.d??Infinity))nearest=m
    }
    if(!nearest)return
    const {k,raw,edge,section}=nearest
    const a=active.get(raw.id)
    const record=a||compute(raw)
    const b=record.b,plan=record.plan||viewPlan(b)
    const resident=a?.faces.get(k)
    const parts=resident?.parts||facade(b,plan,k,{add:s=>s},section).parts
    const spec=parts.find(p=>p.edge===edge&&touches(p,h.point,.077))
    // Do not turn a protected entrance into a walkable generic room.
    if(!spec||spec.locked)return
    if(resident)return {panels:a.panels,p:spec,parts}
    if(a)return {panels:a.panels,p:a.keep(k,spec),parts}
    const panels=pool.put(b,h.point)
    const p=panels.list.find(p=>p.id===spec.id)||panels.add(spec)
    return {panels,p,parts,remote:b.id,visual:plan.visual}
  }
  function closed(h,wide){
    const v=h.point,n=h.face.normal,asset=h.kind==='creator'?assetAt(h.draw):null
    const id=looseId(v,asset)
    const b={id,asset,damage:true,active:()=>!asset||!!asset.group.parent}
    // Check both sides of a cell boundary before creating a new edit.
    for(const [key,{panels,b:prior}] of pool.shown)if(prior.asset===asset&&key.startsWith('skin.')){
      for(const p of panels.list)if(!wide&&!p.broken&&p.nx*n.x+p.nz*n.z>.88&&abs(depth(p,v))<.32&&touches(p,v,.045))
        return {p,panels}
    }
    const panels=pool.put(b,v)
    const p=panels.add(looseSpec(v,h.face,'chip.'+serial++,wide))
    return {p,panels}
  }
  function glazing(h,p){
    const fits=cuts.cast.panes?.(h.point,p)||[]
    if(h.face.bounds)fits.unshift(h.face.bounds)
    return fits.map(q=>({u:local(p,q),v:q.bottom-p.bottom+q.h/2,w:q.w,h:q.h,front:depth(p,q)+.021}))
  }
  function commit(h,source,impact){
    if(!h?.face)return
    const wide=source==='puff'||source==='car'
    let target=lookup(h)
    if(!target)target=closed(h,wide)
    const {panels,p}=target
    if(p.broken&&!p.scars&&p.kind!=='window')return
    const skin=exteriorSkin(p,h,wide,target.parts)
    const panes=wide&&p.exterior&&p.kind!=='door'?glazing(h,p):[]
    // Save the current pane before the larger break turns this bay into
    // masonry. Only subtract lights intersecting the actual profile.
    if(wide&&p.glazed&&p.pane&&!p.broken){
      const g=p.pane
      panes.unshift({u:g.u||0,v:g.sill+g.h/2,w:g.w,h:g.h,front:.02})
    }
    const glass=h.face.glass||p.glazed&&wide
    const power=wide?1:source==='hand'?glass?.59:.36:
      glass?1:source==='vista'?.74:source==='burst'?.56:.38
    const detail={...impact,source,parts:target.parts,panes,color:h.face.color}
    if(!panels.hit(p,power,h.point,skin,detail))return
    // Re-evaluate the ordinary near-room budget immediately. A doorway
    // opened from across the street should reveal the lobby before moving.
    if(target.remote)refresh(target.remote)
    stale=true
    return {p,panels,visual:target.visual,glass:!!(glass||p.fracture?.panes.length)}
  }
  // Evaluate the neighbouring planes of one impact. Only the first
  // surface emits a sound, a label and debris. Secondary cuts never emit
  // new attacks. Any one deck can be seen from both sides.
  function spread(panels,point,r,primary,skipDeck){
    const b=panels.b
    if(!b?.ring||!b.floors)return
    const a=active.get(b.id),plan=a?.plan||viewPlan(b)
    const heights=struckStoreys(b,point,r)
    const decks=new Set(heights.flatMap(k=>[k,k+1]))
    for(const k of decks)if(k>0&&k!==skipDeck)panels.breakSlab(k,point,r,'puff',true)
    let n=0
    for(const k of heights){
      const f=a?.faces.get(k)||a?.load?.(k)
      const parts=f?.parts||facade(b,plan,k,{add:s=>s},b.section?.(k)||b).parts
      const candidates=new Map()
      for(const q of parts){
        if(q.locked||q===primary||q.id===primary?.id)continue
        if(q.kind==='door'){
          // Hinges give out when the volume reaches the leaves. An
          // authored entrance and an open, swung-away leaf stay usable.
          if(q.open||q.opening||b.doorDamage===false)continue
          const d=depth(q,point),u=local(q,point)
          const dz=max(0,abs(u)-q.width/2+.11),dy=max(0,q.bottom-point.y,point.y-q.bottom-q.height)
          if(d*d+dz*dz+dy*dy<r*r)candidates.set(q.id,{q,d,u})
          continue
        }
        if(primary?.exterior&&k===primary.storey&&primary.kind!=='door'&&
          (q.edge===primary.edge||primary.fracture?.solid?.turns?.some(t=>t.edge===q.edge)))continue
        const d=depth(q,point)
        if(abs(d)>=r-.025)continue
        const u=local(q,point),du=max(0,abs(u)-q.width/2)
        const distance=d*d+du*du
        if(distance>=r*r||distance>=(candidates.get(q.edge)?.distance??Infinity))continue
        candidates.set(q.edge,{q,d,u,distance})
      }
      // Interior partitions are already split into short clear spans.
      for(const q of a?.live?.floors.get(k)?.parts||[]){
        if(q===primary)continue
        const u=local(q,point),d=depth(q,point)
        if(d*d+max(0,abs(u)-q.width/2)**2<r*r)candidates.set(q.id,{q,d,u})
      }
      for(const {q,d,u} of candidates.values()){
        if(n>=8)break
        const size=Math.sqrt(max(0,r*r-d*d)),v=point.y-q.bottom
        if(size<.14||v< -size+.03||v>q.height+size-.03)continue
        const p=panels.list.find(p=>p.id===q.id)||(a?.keep?a.keep(k,q):panels.add(q))
        const where={x:point.x-d*p.nx,y:clamp(point.y,p.bottom+.012,p.bottom+p.height-.012),z:point.z-d*p.nz}
        const skin=p.exterior?{kind:'wall',depth:0,front:.035,shards:p.glazed}:null
        if(panels.hit(p,1,where,skin,{parts,source:'puff',quiet:true,center:{u,v},radius:size}))n++
      }
    }
  }
  let revision=0
  function effect(h,source,impact){
    if(h?.slab){
      const {b:raw,k}=h.slab
      if(!k||!raw.active())return
      const a=active.get(raw.id),{b}=a||compute(raw)
      const panels=a?.panels||pool.put(b,h.point)
      const r=source==='puff'?blastRadius*(impact?.splash??1):source==='vista'?.29:source==='burst'||source==='minigun'?.18:.125
      const cut=panels.breakSlab(k,h.point,r,source)
      if(!cut)return
      revision++
      if(source==='puff')spread(panels,h.point,r,null,k)
      if(!a)refresh(b.id)
      panels.flush()
      stale=true
      return {id:b.id+'.slab.'+k,point:h.point,broken:true,open:false,glass:false,
        label:k===b.floors?'Roof broken':'Floor broken'}
    }
    const hit=commit(h,source,impact)
    if(!hit)return
    revision++
    const {p,glass}=hit
    if(source==='puff')spread(hit.panels,h.point,blastRadius*(impact?.splash??1),hit.p)
    hit.panels.flush()
    const broken=p.broken&&!p.extra
    const usable=!hit.visual&&broken&&p.open&&p.ground&&p.exterior&&(!p.gaps||
      fitsGap(p,h.point.x,p.bottom,h.point.z,.34,1.77))
    const label=usable?'Passage open':
      glass?broken?'Glass shattered':'Glass cracked':
      broken?'Wall broken':p.kind==='door'?'Door damaged':'Wall cracked'
    return {label,glass,broken,id:p.id,open:p.open,point:h.point}
  }
  // Pulse contact is deferred to arrival. Use a short radial check for
  // impacts on paving or props beside the wall, never a distant building.
  function pulse(point,direct){
    if(direct?.protected)return
    if(direct?.face)return effect(direct,'puff')
    const eye=new Vector3(point.x,max(.89,point.y),point.z)
    let best
    for(let i=0;i<8;i++){
      const angle=Math.PI*i/4
      const h=trace(eye,direction.set(Math.cos(angle),0,Math.sin(angle)),best?.distance??2.45)
      if(h?.face)best=h
    }
    // An indirect touch at the edge of the effect leaves a smaller mark.
    if(best)return effect(best,'puff',{splash:1-.63*(best.distance/2.45)**2})
  }
  function vehicle({x,y,z,dx,dz,asset,car,closing}){
    if(!(closing>=hardImpactSpeed))return
    direction.set(dx,0,dz).normalize()
    origin.set(x,y,z).addScaledVector(direction,-1.15)
    const h=trace(origin,direction,4.27)
    if(!h?.face||h.slab)return
    if(h.distance>2.42&&!bank.around(x,z,asset||assetAt(h.draw)).some(b=>b.recess&&owned(h.draw,b.shell)))return
    const n=h.face.normal
    const offset=car?((car.x-x)*n.z-(car.z-z)*n.x)*.54:0
    return effect(h,'car',{offset,closing})
  }
  function close(camera,yaw,aim){
    const {x,z,level:y=0}=player
    if(aim){
      origin.copy(camera.position)
      direction.set(aim.x,aim.y,.6).unproject(camera).sub(origin).normalize()
    }else{
      origin.set(x,y+1.18,z)
      direction.set(-Math.sin(yaw),0,-Math.cos(yaw))
    }
    const t=performance.now()
    // Never trace all city geometry each frame while just walking.
    if(stale||!last||last.aim!==!!aim||last.until<t||
      last.o.distanceToSquared(origin)>.36||last.d.dot(direction)<(aim?.99996:.994)){
      const h=trace(origin,direction,aim?origin.distanceTo(player.g.position)+2.5:1.9)
      last={aim:!!aim,h,until:t+(aim?156:115),d:direction.clone(),o:origin.clone()}
      stale=false
    }
    const h=last.h
    if(!h?.face||h.slab||!h.draw||!visible(h.draw)||near(h.point,player)>1.9||abs(h.point.y-y-1.18)>1.05)return null
    let label='Strike wall'
    if(h.face.glass){
      label='Crack glass'
      for(const {panels} of pool.shown.values())if(panels.list.some(p=>p.damage&&!p.broken&&
        p.kind==='window'&&abs(depth(p,h.point))<.32&&touches(p,h.point))){label='Break glass';break}
    }
    return {target:h.draw,point:h.point,strike:true,label,
      run:()=>near(h.point,player)<2.13&&visible(h.draw)&&effect(h,'hand')}
  }
  return {trace,effect,vehicle,pulse,close,pool,get revision(){return revision},reset(){revision++;pool.reset();last=null;stale=true;serial=0}}
}
