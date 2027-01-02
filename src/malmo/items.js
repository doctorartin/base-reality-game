// Keep furniture in the streamed street batches. Each fixture owns only
// index spans while resident. No extra meshes or colliders in the idle city.
import * as T from 'three'
import {Batch,quad} from '../stockholm/geometry.js'
import {clipContours,bounds2,apart} from '../creator/contours.js'
import {drawItem} from './furniture.js'
import {es,xz,bearing} from './places.js'
import {carveGeometry} from '../rooms/solid-cut.js'
import {spanGeometry,propRadius} from '../prop-cuts.js'

const {min,max,sin,cos,hypot}=Math
const light=new Set(['bicycle_parking','bench','tree','waste_basket','lamp','crossing','parking','flagpole','post_box','planter','awning','table','chair','chalkboard','flowerbox','produce','bus_stop','fence'])
const posts=new Set(['lamp','crossing','parking','flagpole'])
const clear=g=>{
  g.removeFromParent()
  g.traverse(o=>o.geometry?.dispose())
}
// Both streamed levels use the same metre frame. The stored centres live
// in that frame, so reloading a tile never needs another world raycast.
const spansByMesh=new WeakMap(),localMatrix=new T.Matrix4()
function hide(span){
  const {index,offset,end}=span
  index.array.fill(index.array[offset],offset,end)
  index.addUpdateRange?.(offset,end-offset)
  index.needsUpdate=true
}
function trim(span,cuts){
  const {draw,k,piece}=span
  if(k!=='ink'&&k!=='label')return false
  let source=piece?.geometry
  if(!source){
    const idx=span.index.array.subarray(span.offset,span.end)
    let low=Infinity,high=0
    for(const i of idx){low=min(i,low);high=max(i,high)}
    if(low>=high||high-low>=8192)return false
    source=spanGeometry(draw.geometry,low,high-low+1,idx.map(i=>i-low))
  }
  if(!source)return false
  const next=carveGeometry(source,localMatrix,k==='label'?cuts.map(c=>({...c,through:true})):cuts)
  if(!next)return false
  if(piece){
    piece.geometry.dispose();piece.geometry=next
  }else{
    const child=span.piece=new T.Mesh(next,draw.material)
    child.castShadow=draw.castShadow;child.receiveShadow=draw.receiveShadow
    child.name='Cut '+span.p.kind;child.renderOrder=draw.renderOrder
    hide(span);draw.add(child);child.updateWorldMatrix(true,false)
    spansByMesh.set(child,[span])
  }
  return true
}
export function batchItems(b,tile,near){
  const spans=[],cursor=new Map()
  for(const [k,v] of b.bins)cursor.set(k,v.idx.length)
  // Furniture shares the draw, never the building cut or damage target.
  const buildings=new Map(cursor)
  for(const p of tile.props){
    if(p.covered||p.broken||(!near&&!p.far&&p.kind!=='tree'))continue
    drawItem(b,p,near)
    for(const [k,v] of b.bins){
      const offset=cursor.get(k)||0,end=v.idx.length
      if(end>offset&&light.has(p.kind))spans.push({p,k,offset,end})
      cursor.set(k,end)
    }
  }
  const modes=[...b.bins].filter(([,v])=>v.idx.length).map(([k])=>k)
  return g=>{
    for(const [i,key] of modes.entries())g.children[i].userData.shellSpan=[0,buildings.get(key)||0]
    const slot=near?'resident':'distant'
    for(const span of spans){
      const draw=span.draw=g.children[modes.indexOf(span.k)]
      span.index=draw.geometry.index
      if(span.k==='ink'||span.k==='label')spansByMesh.set(draw,spans)
      if(span.p.cuts)trim(span,span.p.cuts)
      const list=span.p[slot]??=[]
      list.push(span)
    }
    g.userData.detach=()=>{for(const {p,piece} of spans){
      if(piece)clear(piece)
      p[slot]=null
    }}
  }
}

export function fittings(group,mats,nav,props,seats,stream){
  const bins=[],targets=new Map(),dirty=new Set(),motion=[]
  const benches=new Map(seats.map(b=>[b.districtProp,b]))
  const cache=new Map()
  const byProp=new Map()
  for(const tile of stream.list)for(const p of tile.props)byProp.set(p,tile)
  function target(p){
    let b=targets.get(p)
    if(b)return b
    const [x,z]=xz(p.x,p.z)
    b=benches.get(p)||{x,z,w:p.w,d:p.d,h:p.h,kind:p.kind,districtProp:p}
    if(p.kind==='bicycle_parking')b.mount=()=>take(p,b)
    if(p.kind==='tree')b.tree=true
    if(p.kind==='produce')b.produce={yaw:p.a+bearing,w:p.w,d:p.d}
    if(p.canopy)b.fold=value=>{
      if(p.broken||p.covered)return
      b.folded=p.folded=value
      discard(p);dirty.add(p);byProp.get(p).dirty=true
      stream.invalidate();api.shadow=true
    }
    if(p.kind==='waste_basket')b.kind='bin'
    if(posts.has(p.kind))b.post=true
    b.knock=(vx,vz)=>scatter(p,vx,vz)
    // Only the surveyed freestanding park chairs can be picked up. Their
    // old batch span and seat collider sleep while the single loose copy lives.
    if(p.kind==='bench'&&p.stool)b.extractChair=()=>scatter(p,0,0,true)
    b.mask=()=>focus(b).searchMask
    targets.set(p,b)
    return b
  }
  for(const p of props)if(p.kind==='waste_basket')bins.push(target(p))
  function focus(b){
    const p=b.districtProp
    if(cache.has(p))return cache.get(p)
    const raw=new Batch(mats),pos=[],index=[]
    drawItem(raw,p,true)
    for(const [mode,buf] of raw.bins){
      if(mode!=='ink')continue
      const n=pos.length/3
      for(const i of buf.idx)index.push(i+n)
      for(let i=0;i<buf.p.length;i+=3){
        const [x,z]=xz(buf.p[i],buf.p[i+2])
        pos.push(x,buf.p[i+1],z)
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setIndex(index)
    const out={object:b,searchMask:{geometry}}
    if(cache.size>=24)discard(cache.keys().next().value)
    cache.set(p,out)
    return out
  }
  function discard(p){
    cache.get(p)?.searchMask.geometry.dispose()
    cache.delete(p)
  }
  function local(player,consider){
    const [x,z]=es(player.x,player.z)
    for(const {prop:p} of nav.fixtures(x,z)){
      if(!p||p.covered||p.broken||hypot(p.x-x,p.z-z)>3.52)continue
      const k=p.kind
      if(!p.canopy&&k!=='produce'&&k!=='tree'&&!posts.has(k)&&k!=='bench'&&!(k==='bicycle_parking'&&p.loaned!==7))continue
      const b=target(p)
      if(!nav.sight(player,b,min(1.2,p.h*.8),p))continue
      if(b.produce){
        const {yaw,w,d}=b.produce,c=cos(yaw),s=sin(yaw)
        const dx=player.x-b.x,dz=player.z-b.z
        const u=max(.15-w/2,min(w/2-.15,dx*c-dz*s))
        const v=max(.08-d/2,min(d/2-.08,dx*s+dz*c))
        consider(b,b.x+c*u+s*v,1.107,b.z-s*u+c*v,-.36)
      }else consider(b,b.x,min(1,p.h*.7),b.z,0)
    }
  }
  function take(p,b){
    if(p.broken||p.covered||p.loaned===7||!api.borrow)return
    const which=!(p.loaned&1)?0:!(p.loaned&4)?2:1
    if(!api.borrow(b,p.a+bearing+Math.PI*.38,which))return
    p.loaned=(p.loaned||0)|(1<<which)
    discard(p);dirty.add(p)
    byProp.get(p).dirty=true
    stream.invalidate()
  }
  // Only test the visible furniture ranges. Buildings have a separate,
  // accelerated ray and share neither ownership nor damage with these.
  const hits=[]
  let edited=0
  function trace(ray){
    if(!group.visible)return
    let best
    const limit=ray.far
    function test(m){
      const spans=spansByMesh.get(m)
      if(!spans)return
      const g=m.geometry,{start,count}=g.drawRange,lo=m.userData.shellSpan?.[1]||0
      hits.length=0
      if(lo)g.setDrawRange(lo,g.index.count-lo)
      try{m.raycast(ray,hits)}finally{if(lo)g.setDrawRange(start,count)}
      for(const h of hits)if(h.distance>.02&&h.distance<ray.far){
        const i=h.faceIndex*3
        const part=spans.find(s=>s.piece===m||s.draw===m&&s.offset<=i&&i<s.end)
        if(!part||part.p.broken||part.p.covered)continue
        h.fixture=part
        best=h;ray.far=h.distance
      }
    }
    for(const tile of group.children)if(tile.visible&&tile.userData.detach){
      for(const draw of tile.children)if(draw.visible&&spansByMesh.has(draw)){
        test(draw)
        for(const child of draw.children)if(child.visible)test(child)
      }
    }
    hits.length=0
    ray.far=limit
    return best
  }
  function strike(hit,id){
    const {p}=hit.fixture
    if(p.broken||p.covered)return ''
    if(id==='vista'&&p.kind==='tree')
      return scatter(p,hit.rayDirection.x*14,hit.rayDirection.z*14)?'broken':''
    if(edited>=32||p.cuts?.length>=4)return ''
    const cut={center:hit.object.worldToLocal(hit.point.clone()),radius:propRadius(id)}
    let changed=false
    for(const spans of [p.resident,p.distant])if(spans)for(const span of spans){
      if(trim(span,[cut]))changed=true
    }
    if(!changed)return ''
    ;(p.cuts??=[]).push(cut);edited++
    dirty.add(p);api.shadow=true
    return 'prop'
  }
  function pulse(point,radius){
    if(!group.visible)return
    const [x,z]=es(point.x,point.z)
    // The local index already pads each fixture by four metres.
    for(const dx of [-radius/2,radius/2])for(const dz of [-radius/2,radius/2]){
      for(const {prop:p} of nav.fixtures(x+dx,z+dz)){
        if(!p||p.broken||p.covered||!p.resident&&!p.distant||
          hypot(p.x-x,p.z-z,max(0,point.y-(p.h||1)))>radius)continue
        const [u,v]=xz(p.x,p.z),k=16/(hypot(u-point.x,v-point.z)||1)
        scatter(p,(u-point.x)*k,(v-point.z)*k)
      }
    }
  }
  function scatter(p,vx,vz,extract=false){
    if(p.broken||p.covered||!light.has(p.kind))return false
    p.broken=true;dirty.add(p);api.shadow=true
    if(targets.has(p))targets.get(p).broken=true
    for(const spans of [p.resident,p.distant])if(spans)for(const span of spans){
      hide(span)
      if(span.piece){clear(span.piece);span.piece=null}
    }
    if(extract||!p.resident&&!p.distant)return true
    if(motion.length>=12)clear(motion.shift().root)
    const root=new T.Group(),body=new T.Group(),batch=new Batch(mats)
    drawItem(batch,p,true)
    batch.finish(body,'Loose furniture',false)
    if(p.cuts)for(const m of body.children)if(m.material===mats.ink||m.material===mats.label){
      const next=carveGeometry(m.geometry,localMatrix,p.cuts)
      if(next){m.geometry.dispose();m.geometry=next}
    }
    body.position.set(-p.x,0,-p.z)
    root.add(body);group.add(root)
    root.position.set(p.x,0,p.z)
    const v=max(.1,hypot(vx,vz)),a=Math.atan2(vx,vz)-bearing+(p.i%2?1:-1)*.86
    const dx=sin(a),dz=cos(a)
    motion.push({root,x:p.x,z:p.z,dx,dz,axis:new T.Vector3(dz,0,-dx),span:min(5,1.55+v*.19),t:0})
    return true
  }
  function update(dt){
    for(let i=motion.length-1;i>=0;i--){
      const m=motion[i],t=m.t+=dt
      if(t>=3){clear(m.root);motion.splice(i,1);continue}
      const u=min(1,t/.72),d=u*(2-u)*m.span
      m.root.position.set(m.x+d*m.dx,3*u*(1-u),m.z+d*m.dz)
      m.root.quaternion.setFromAxisAngle(m.axis,1.56*u)
      if(t>2.65)m.root.scale.setScalar((3-t)/.35)
    }
  }
  function reset(){
    for(const {root} of motion)clear(root)
    motion.length=edited=0
    for(const p of dirty){
      delete p.cuts
      p.broken=false;p.loaned=0
      p.folded=false
      if(targets.has(p))Object.assign(targets.get(p),{broken:false,folded:false,restock:0})
      byProp.get(p).dirty=true
      discard(p)
    }
    if(dirty.size){stream.invalidate();api.shadow=true}
    dirty.clear()
  }
  // Suppress the fallback and its contact together while a regional
  // package is mounted. Two adjacent mounts may share the same object.
  const background=props.filter(p=>p.regional).map(p=>{
    const ring=quad(p.x,p.z,p.w,p.d,p.a)
    return {p,ring,box:bounds2(ring)}
  })
  function replace(cut,conflict){
    const box=bounds2(cut)
    const touched=background.filter(q=>!apart(q.box,box)&&clipContours([q.ring],cut).length&&
      (!q.p.landmark||!conflict||conflict(q.p)))
    function change(delta){
      let changed=false
      for(const {p} of touched){
        p.mounts=(p.mounts||0)+delta
        const hidden=!!(p.mounts||p.excluded)
        if(hidden===!!p.covered)continue
        p.covered=hidden;byProp.get(p).dirty=true;changed=true
      }
      if(changed){stream.invalidate();api.shadow=true}
    }
    change(1)
    return ()=>change(-1)
  }
  const api={bins,local,focus,scatter,trace,strike,pulse,reset,update,replace,light:p=>light.has(p.kind)}
  return api
}
