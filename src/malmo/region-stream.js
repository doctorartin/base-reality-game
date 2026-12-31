// Sparse regional layer. The district owns the road, hardscape and physical
// footprints at all times. A streamed card can only replace matching visuals.
// Failing closed never installs a speculative portal, city, door or spawn.
import release from './region-route.json' with {type:'json'}
const {min,max,hypot}=Math
export const streamLimits=Object.freeze({
  inFlight:2,cache:8,bytes:64*1024,perPacket:24576,deadline:3800,
  mounted:8,requests:20,retry:12000,approach:105,retire:153,horizon:380,
  speed:40,coldBudget:1.75,margin:22
})
const cap=streamLimits
const endpoint=hash=>'/regions/'+release.region+'/'+hash+'.json'

async function readCell(cell,signal){
  const response=await fetch(endpoint(cell.hash),{signal,cache:'force-cache',redirect:'error',credentials:'same-origin'})
  if(!response.ok||!response.body)throw Error('Regional data unavailable')
  const reader=response.body.getReader(),out=new Uint8Array(cell.bytes)
  let count=0
  for(;;){
    const {value,done}=await reader.read()
    if(done)break
    if(value.length>out.length-count){await reader.cancel();throw Error('Over budget')}
    out.set(value,count);count+=value.length
  }
  if(count!==cell.bytes)throw Error('Incomplete region')
  return out
}
export async function decodeCell(cell,data){
  if(!(data instanceof Uint8Array)||data.length!==cell.bytes||data.length>cap.perPacket)throw Error('Invalid regional payload')
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
  if(Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')!==cell.hash)throw Error('Wrong regional release')
  const value=JSON.parse(new TextDecoder().decode(data))
  if(value.schema!==1||value.kind!==cell.kind||value.buildings?.length!==cell.ids.length||
    value.buildings.some((h,i)=>h[0]!==cell.ids[i]))throw Error('Wrong region')
  return value
}
const dist=([l,t,r,b],x,z)=>hypot(max(0,l-x,x-r),max(0,t-z,z-b))
export function regionStream({data,nav,base,detail,dispose,load=readCell,now=()=>performance.now()}){
  const byId=new Map(data.houses.map(h=>[h.id,h]))
  const ids=new Set(),cache=new Map()
  const cells=release.cells.map((config,i)=>{
    const houses=config.ids.map(id=>{
      const q=byId.get(id)
      if(!q||q.old||q.custom||ids.has(id))throw Error('Regional source mismatch')
      ids.add(id)
      return q
    })
    return {i,config,houses,props:[],shell:null,near:null,dirty:false,
      wait:null,errorUntil:0,ready:null,time:null,stamp:0,distance:Infinity}
  })
  // Only the static references in these original cells are accepted.
  const colliders=new Map(nav.objects.filter(o=>o.type==='house'&&o.house&&ids.has(o.house.id)).map(o=>[o.house,o]))
  const physical=t=>t.houses.every(h=>colliders.get(h)?.poly===h.poly&&colliders.get(h).hit)
  let count=0,bytes=0,inflight=0,cacheBytes=0,peak=0,cold=0,seen=0
  let notify=()=>{},previous=null
  function fail(t){
    t.ready=null
    t.errorUntil=now()+cap.retry
    notify('ghost.failed')
  }
  function stop(t){
    t.stamp++
    t.wait?.abort()
    t.ready=null;t.started=null
    dispose(t.near);t.near=null
    if(t.shell)t.shell.visible=true
  }
  function remember(t,packet){
    if(cache.has(t))return
    const n=t.config.bytes
    while(cache.size&&(cache.size>=cap.cache||cacheBytes+n>cap.bytes)){
      const [old]=cache.keys()
      cache.delete(old);cacheBytes-=old.config.bytes
    }
    cache.set(t,packet);cacheBytes+=n
  }
  function request(t){
    if(t.wait||t.errorUntil>now()||t.near||t.ready)return
    if(cache.has(t)){t.ready=cache.get(t);return}
    if(inflight>=cap.inFlight||count>=cap.requests||bytes+t.config.bytes>cap.bytes)return
    const controller=t.wait=new AbortController(),stamp=++t.stamp
    t.started=now()
    const timer=setTimeout(()=>controller.abort(),cap.deadline)
    inflight++;peak=max(peak,inflight);count++;bytes+=t.config.bytes
    Promise.resolve().then(()=>load(t.config,controller.signal)).then(raw=>decodeCell(t.config,raw)).then(packet=>{
      if(stamp!==t.stamp)return
      if(controller.signal.aborted)throw Error('Late regional data')
      remember(t,packet)
      t.ready=packet
    }).catch(()=>{if(stamp===t.stamp)fail(t)}).finally(()=>{
      clearTimeout(timer)
      if(t.wait===controller)t.wait=null
      inflight--
    })
  }
  function install(t){
    if(!physical(t))return
    const packet=t.ready
    if(!packet)return
    t.ready=null
    const when=now()
    let node
    try{
      node=detail(t,packet)
      if(!node||!physical(t))throw Error('Waiting for original colliders')
      // All of this runs within one render tick, with no simulation update
      // between the new and old display sets. There is only one solid set.
      node.visible=true
      if(t.shell)t.shell.visible=false
      t.near=node
      const end=now()
      t.time={mount:end-when,cold:t.started==null?null:end-t.started}
      if(t.time.cold!=null){cold=max(cold,t.time.cold);seen++}
      t.started=null
      notify(t.config.kind==='landing'?'authored.ready':'ghost.ready')
    }catch{if(node)dispose(node);fail(t)}
  }
  function update(x,z,dt=0){
    const prev=previous
    previous=[x,z]
    const vx=prev&&dt>0?(x-prev[0])/dt:0,vz=prev&&dt>0?(z-prev[1])/dt:0
    const speed=hypot(vx,vz),seconds=min(2.4,max(cap.coldBudget,cold/1000+.25))
    const ahead=speed>0?min(1,cap.speed/speed)*seconds:0
    const near=[]
    for(const t of cells){
      const d=t.distance=dist(t.config.bounds,x,z)
      const forward=dist(t.config.bounds,x+vx*ahead,z+vz*ahead)
      if(t.dirty){
        stop(t);dispose(t.shell);t.shell=null
        t.dirty=false
      }
      if(d>cap.retire&&forward>cap.approach){
        if(t.near||t.ready||t.wait&&!t.wait.signal.aborted)stop(t)
      }
      if(d>cap.horizon){
        if(t.shell){dispose(t.shell);t.shell=null}
        continue
      }
      if(!t.shell&&!t.near)t.shell=base(t)
      if(!t.near&&(t.ready||d<=cap.approach||forward<cap.approach)){
        t.priority=min(d,forward+8)
        near.push(t)
      }
    }
    near.sort((a,b)=>a.priority-b.priority)
    let installed=false
    let population=cells.filter(t=>t.near).length
    for(const t of near){
      if(population>=cap.mounted)break
      request(t)
      if(!installed&&t.ready&&physical(t)){install(t);installed=true;if(t.near)population++}
    }
  }
  function clear(){
    for(const t of cells){stop(t);dispose(t.shell);t.shell=null}
    previous=null
  }
  return {ids,cells,update,clear,observe:f=>{notify=f},
    stats:()=>({count,bytes,inflight,peak,cacheBytes,cold,seen,mounted:cells.filter(t=>t.near).length,
      fallback:cells.filter(t=>t.shell?.visible).length})}
}
