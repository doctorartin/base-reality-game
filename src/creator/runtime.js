import {citySite,cityPoint,cityBounds,privateCity,nextPart} from './city-stream.js'
import {listPlaces,readBuild,buildId,draftId,requested,pack,drafts} from './store.js'
import {project,siteFor,intersectsPlace} from './site.js'
import {attach,mountEntrance} from './scene.js'
import {world} from '../shared.js'
import {extractReference,regionAt} from './reference.js'
import {cityExtracts} from './chart.js'
import {installWalkers} from './living.js'
import {creatorRooms} from './occupancy.js'
import {bindStreetInteriors} from './buildings.js'

export function sharedMap(outside,player,onChange,onMount,occupied=()=>null){
  const installed=new Map(),waiting=new Set(),failed=new Map(),rooms=new Map()
  let directory=[],neighbours=[],previous,current=null,chamber,primary=null
  // Street rooms are local to the mounted package. Catalog refreshes and
  // individual city room updates must never overwrite those slot bindings.
  const inline=new Map()
  let roomRevision=0
  const roomKey=slot=>rooms.get(slot)||inline.get(slot)?.place
  const facades=new Map(),entrances=[]
  function register(site,place){
    rooms.set(site.key,place)
    if(site.key.startsWith('facade.')&&!facades.has(site.key))
      facades.set(site.key,{door:{...site.entry,generated:true},mesh:null})
  }
  function nearbyDoors(x,z){
    entrances.length=0
    for(const f of facades.values()){
      const d=(x-f.door.x)**2+(z-f.door.z)**2
      if(d<100**2&&!f.mesh)f.mesh=mountEntrance(outside.scene,f.door)
      if(f.mesh)f.mesh.visible=d<110**2
      if(d<36**2)entrances.push(f.door)
    }
  }
  // Start network deadlines only once the synchronous scene setup has yielded.
  // Expiring a request while the browser is still compiling shaders used to
  // send some signed-out links to the default Malmö start.
  async function source(){
    if(!requested)return null
    for(let i=0;i<2;++i){
      try{
        let res=await readBuild(draftId||buildId,!!draftId)
        if(res.draft&&(res.draft.cityRoot||res.place.batch))
          res=await privateCity(res,await pack('registry'),id=>drafts('get',id))
        if(res.pkg.street&&!regionAt(res.site.mark)){
          const data=await cityExtracts().catch(()=>null)
          if(data)res.surround=extractReference(res.site,data,res.pkg.street.version===3?475:174)
        }
        return res
      }
      catch(error){
        if(!i&&(error.name==='TimeoutError'||error.name==='AbortError'))continue
        return {error}
      }
    }
  }
  async function refresh(){
    if(primary?.area){
      // Private areas do not depend on the public catalog. Warm the first
      // approach (and any immediate junction) before the opening frame.
      const m=primary.asset
      while(installed.size<4){
        const part=nextPart(primary.area,installed,m,m,null,m.startX,m.startZ,failed,installed.size===1?155:70)
        if(!part)break
        await new Promise(resolve=>setTimeout(resolve,0))
        prepare(part)
      }
      return
    }
    try{
      const listings=await listPlaces()
      if(primary?.place.batch)return
      // This world instance is isolated from the two city directories.
      neighbours=listings.places
      for(const [id,m] of installed)m.street?.context?.(neighbours.filter(q=>q.id!==id))
      if(primary?.site.kind==='area')return
      const playable=listings.places.filter(p=>!p.legacy)
      const atlas=await pack('registry')
      directory=[]
      rooms.clear();roomRevision++
      if(primary?.site.entry)register(primary.site,primary.place)
      for(const meta of playable){
        if(primary&&(primary.place.id===meta.id||primary.place.draft&&intersectsPlace(primary.site,meta)))continue
        if(meta.kind==='interior'){register(siteFor(atlas,meta.selection),meta);continue}
        if(meta.kind==='area')continue
        const site=siteFor(atlas,meta.selection)
        const [l,t,r,b]=site.bounds,[x,z]=project(site.game,[(l+r)/2,(t+b)/2])
        // A long block's centre may be hundreds of metres from the
        // approved mouth. Load at the approach and retain the whole lot.
        directory.push({meta,x,z,reach:site.outline?Math.hypot(r,(b-t)/2):0})
      }
      for(const [key,f] of facades)if(!rooms.has(key)){
        if(f.mesh){
          f.mesh.removeFromParent()
          f.mesh.geometry.dispose()
          f.mesh.material.dispose()
        }
        facades.delete(key)
      }
    }catch{primary?.asset?.street?.context?.([])} // A standalone scene never mounts another claim in the same world instance.
  }
  let bounds,dirty=false
  function mount(res,defer=false){
    const area=primary?.area
    const preview=area&&{defer,atlases:area.atlases,adjacent:[...area.parts.values()].filter(p=>p.site!==res.site).map(p=>p.site)}
    const asset=attach(res.site,res.pkg,outside.scene,res.place,outside.sky.material.map,res.surround,preview)
    if(asset.street){
      if(neighbours.length)asset.street.context?.(neighbours.filter(q=>q.id!==res.place.id))
      asset.walkers=installWalkers(asset,outside)
      const local=creatorRooms(asset)
      const unbind=bindStreetInteriors(asset,res.draft?.trial)
      for(const [slot,room] of local)inline.set(slot,room)
      const detach=onMount?.(asset)
      asset.detach=()=>{
        unbind?.()
        for(const [slot,room] of local)if(inline.get(slot)===room)inline.delete(slot)
        detach?.()
      }
    }
    installed.set(res.place.id,asset)
    if(res.place.batch)dirty=true
    return asset
  }
  async function nearby(x,z){
    for(const {meta,x:u,z:v,reach} of directory){
      if((u-x)**2+(v-z)**2>(155+reach)**2||installed.has(meta.id)||waiting.has(meta.id)||performance.now()<(failed.get(meta.id)||0))continue
      if(waiting.size>=2)return
      waiting.add(meta.id)
      try{
        const res=await readBuild(meta.id)
        if((u-player.x)**2+(v-player.z)**2<=(185+reach)**2&&!installed.has(meta.id))mount(res)
      }catch{failed.set(meta.id,performance.now()+15000)}
      finally{waiting.delete(meta.id)}
    }
  }
  function remove(m){
    m.detach?.();m.dispose();installed.delete(m.place.id)
    if(m.place.batch)dirty=true
  }
  function idle(run,timeout){
    if(globalThis.requestIdleCallback)requestIdleCallback(run,{timeout})
    else setTimeout(run,0)
  }
  const warming=new Set()
  function warm(){
    const [m]=warming
    if(!m.group.parent||m.street.warmContext(6))warming.delete(m)
    if(warming.size)idle(warm,40)
  }
  function prepare({target,victim},defer=false){
    const asset=mount(target,defer)
    asset.street.showContext(false)
    if(victim)remove(victim)
    updateBounds()
    if(defer){
      warming.add(asset)
      if(warming.size===1)idle(warm,40)
    }
  }
  let scheduled=false
  function streamArea(m,x,z){
    if(!m)return
    // At a tight intersection the arrival and the occupied vehicle may
    // both be pinned far away. Release any extra slots once safely clear.
    if(installed.size>4){
      const distant=[...installed.values()].filter(a=>a!==m&&a!==occupied()&&a!==primary.asset&&!a.contains(x,z,-60))
      while(installed.size>4&&distant.length)remove(distant.pop())
    }
    const next=()=>current&&installed.get(current.place.id)===current&&
      nextPart(primary.area,installed,current,primary.asset,occupied(),player.x,player.z,failed)
    const part=next()
    if(!part)return
    const install=part=>{
      try{prepare(part,true)}
      catch{failed.set(part.target.place.id,performance.now()+8000)}
    }
    // Busy mobile browsers can delay idle callbacks. Never wait for one
    // when the approaching street is close to the vehicle warning range.
    if(part.nearest<36)return install(part)
    if(scheduled)return
    // One task at a time. Re-rank after a turn, reset or room transition,
    // so stale work never replaces the scene the player is now using.
    scheduled=true
    const run=()=>{
      scheduled=false
      const part=next()
      if(part)install(part)
    }
    idle(run,160)
  }
  // Public visits still read only directly connected places on approach.
  async function streamCity(m,x,z){
    if(!m||waiting.size>=1)return
    const toLoad=m.place.links.map(link=>{
      const [u,v]=cityPoint(primary.site,link.ll)
      return {...link,d:Math.hypot(u-x,v-z)}
    }).sort((a,b)=>a.d-b.d)
    for(const {id,d} of toLoad){
      if(installed.has(id)||waiting.has(id)||performance.now()<(failed.get(id)||0))continue
      if(d>155&&(!m.contains(x,z,0)||m.contains(x,z,68)))continue
      // Three local chunks plus a pinned arrival or occupied vehicle.
      // Evict only distant neighbours, never the active crossing.
      const pinned=occupied()
      if(installed.size>=4){
        const distance=a=>Math.hypot(x-a.cx,z-a.cz)
        const victim=[...installed.values()].filter(a=>a!==m&&a!==pinned&&a!==primary.asset&&!a.contains(x,z,-28))
          .sort((a,b)=>distance(b)-distance(a))[0]
        if(!victim||distance(victim)<d+48)continue
        remove(victim)
      }
      waiting.add(id)
      try{
        const res=await readBuild(id,!!primary.draft)
        if(res.place.batch!==primary.place.batch||!res.place.links.some(l=>l.id===m.place.id))throw Error('Missing return link')
        if(!installed.has(id)&&installed.has(m.place.id))mount({...res,site:citySite(primary.site,res.site)})
      }catch{failed.set(id,performance.now()+8000)}
      finally{waiting.delete(id)}
      return
    }
  }
  function updateBounds(){
    const assets=[...installed.values()]
    bounds=cityBounds(assets)
    dirty=false
    if(!primary?.area)for(const m of assets)m.street?.context?.(assets.filter(a=>a!==m).map(a=>a.site))
  }
  let age=2
  function tick(dt,inside){
    age+=dt
    current=null
    if(inside)current=chamber
    else {
      const {x,z}=player
      const city=!!primary?.place.batch
      const refresh=age>(primary?.area ? .18 : city ? .36 : .75)
      if(refresh){
        age=0
        if(directory.length)nearby(x,z)
        if(facades.size)nearbyDoors(x,z)
      }
      for(const m of installed.values()){
        const d=(m.cx-x)**2+(m.cz-z)**2
        if(!primary?.area&&d>((city?130:208)+(m.site.outline?m.radius:0))**2&&m!==primary?.asset&&(!city||occupied()!==m)){
          remove(m);continue
        }
        if(!primary?.area)m.group.visible=d<(m.radius+135)**2
        else if(refresh)m.group.visible=m.contains(x,z,m.group.visible?-210:-175)
        if(m.contains(x,z,m.site.kind==='infill'?-1.8:0))current=m
      }
      if(city){
        if(!current)current=Array.from(installed.values()).find(m=>m.contains(x,z,-.2))
        if(primary.area){
          if(current)current.group.visible=true
          if(refresh||current!==previous)streamArea(current,x,z)
        }else if(refresh)streamCity(current,x,z)
        const changed=dirty
        if(dirty)updateBounds()
        if(current!==previous||!primary.area&&(changed||refresh))
          for(const m of installed.values())m.street?.showContext?.(m===current)
      }
    }
    if(current)current.tick(dt)
    if(current!==previous){
      previous=current
      world.currentBuild=current?.place.draft?null:current?.place
      onChange(current?.place,primary?.draft)
    }
  }
  // The private map can inspect every validated outline without rendering
  // the city or consulting the public registry. Mount only a confirmed
  // destination. No coordinate or part ID ever needs to travel in a URL.
  function previewPlan(){
    if(!primary?.draft)return
    const {area,site}=primary
    const parts=area?[...area.parts.values()]:[primary]
    const asset=part=>site.entry?chamber:installed.get(part.place.id)
    function destination(part,x,z){
      if(!parts.includes(part))return
      if(!asset(part)&&area){
        let victim
        if(installed.size>=4){
          // Do not tear down the current location if a pick fails.
          const options=[...installed.values()].filter(m=>m!==primary.asset&&m!==current&&m!==occupied())
          const distance=m=>Math.hypot(m.cx-x,m.cz-z)
          victim=options.sort((a,b)=>distance(b)-distance(a))[0]
          if(!victim)return
        }
        try{prepare({target:part,victim},true)}catch{return}
      }
      return asset(part)
    }
    return {parts,asset,destination,perimeter:area?.perimeter,room:!!site.entry}
  }
  return {source,refresh,tick,roomKey,entrances,previewPlan,
    get roomRevision(){return roomRevision},
    get current(){return current},
    get primary(){return primary},
    get remote(){return current?.site.kind==='area'},
    get added(){return current?.site.kind==='area'||current?.site.kind==='extension'},
    load(res){
      primary=res
      if(res.site.entry){
        register(res.site,res.place)
        nearbyDoors(res.site.entry.x,res.site.entry.z)
        return null
      }
      primary.asset=mount(res)
      if(dirty)updateBounds()
      return primary.asset
    },
    async room(slot){
      if(!rooms.has(slot)&&inline.has(slot))return inline.get(slot)
      const r=roomKey(slot)
      return r?(primary?.place===r?primary:await readBuild(r.id)):null
    },
    furnish(res,room){
      chamber?.dispose()
      chamber=res?attach(res.site,res.pkg,room.scene,res.place):null
      return chamber
    },
    clear(x,z){
      if(bounds)return bounds.clear(x,z)
      for(const m of installed.values()){
        if(Math.abs(x-m.cx)>m.radius+1||Math.abs(z-m.cz)>m.radius+1)continue
        const clear=m.clear(x,z)
        if(clear!==null)return clear
      }
      return null
    },
    nearMouth(x,z){
      for(const m of installed.values())if(m.site.kind==='extension'&&m.contains(x,z,-11)){
        const [u,v]=m.here(x,z)
        if(v>=0&&v<11&&m.site.joins.some(j=>Math.abs(u-j.x-v*j.dx/j.dz)*Math.abs(j.dz)<j.width*.5))return true
      }
      return false
    },
    draw(ctx,k,x,z){
      const area=primary?.area
      if(area){
        ctx.save();ctx.beginPath()
        for(const ring of area.perimeter||[...area.parts.values()].map(m=>m.ring)){
          ctx.moveTo(...ring[0]);for(const p of ring)ctx.lineTo(...p)
          ctx.closePath()
        }
        ctx.fillStyle='#78d7b4';ctx.fill('evenodd')
        if(area.perimeter){ctx.strokeStyle='#275450';ctx.lineWidth=1.5/k;ctx.stroke()}
        ctx.restore()
      }
      for(const part of (area?.parts||installed).values()){
        const {site,pkg}=part,m=installed.get(part.place.id)
        const [cx,cz]=site.game[0],[l,t,r,b]=site.bounds
        if(site.entry||(area?(cx-x)**2+(cz-z)**2>(320/k+Math.hypot(r,b))**2:
          (m.cx-x)**2+(m.cz-z)**2>(200+(site.outline?m.radius:0))**2))continue
        ctx.save();ctx.translate(...site.game[0]);ctx.rotate(-(m?.angle||0))
        ctx.fillStyle='#78d7b4';ctx.strokeStyle='#275450';ctx.lineWidth=1.5/k
        if(site.outline){
          ctx.beginPath();for(const p of site.outline)ctx.lineTo(...p)
          ctx.closePath()
          if(!area){ctx.fill();ctx.stroke()}
          ctx.clip()
        }else{ctx.fillRect(l,t,r-l,b-t);ctx.strokeRect(l,t,r-l,b-t)}
        ctx.fillStyle='#377873'
        for(const [x,z,u,v,w] of pkg.street?.lanes||[]){
          ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(u,v);ctx.lineWidth=w;ctx.strokeStyle='#f0eedd';ctx.stroke()
        }
        for(const a of m?.blocks||pkg.street.houses)if(!a.broken){
          if(!a.ring)ctx.fillRect(a.x-a.w/2,a.z-a.d/2,a.w,a.d)
          else{
            ctx.beginPath()
            for(const ring of [a.ring,...a.holes||[]]){
              ctx.moveTo(...ring[0]);for(const p of ring)ctx.lineTo(...p)
              ctx.closePath()
            }
            ctx.fill('evenodd')
          }
        }
        ctx.fillStyle='#fff9cc'
        for(const a of m?.actors||[])if(!a.broken){ctx.beginPath();ctx.arc(a.a.x,a.a.z,3/k,0,Math.PI*2);ctx.fill()}
        ctx.restore()
      }
    }
  }
}
