import {localPoint} from '../exterior.js'
import {crossings,crossingOf,localBuild,locate,joinStreet,clearArrival} from '../malmo/links.js'
import {citySite,cityPoint,cityBounds,privateCity,nextPart} from './city-stream.js'
import {listPlaces,readBuild,buildId,draftId,requested,pack,drafts} from './store.js'
import {contains,project,siteFor,intersectsPlace} from './site.js'
import {finishStreet} from './streetscape.js'
import {attach,attachSteps,mountEntrance} from './scene.js'
import {world} from '../shared.js'
import {extractReference,regionAt} from './reference.js'
import {cityExtracts} from './chart.js'
import {installWalkers} from './living.js'
import {creatorRooms} from './occupancy.js'
import {bindStreetInteriors} from './buildings.js'

export function sharedMap(outside,player,onChange,onMount,occupied=()=>null,signal=()=>{},driving=()=>null){
  const installed=new Map(),waiting=new Set(),failed=new Map(),rooms=new Map()
  let directory=[],neighbours=[],previous,current=null,chamber,primary=null
  const links=new Map(),retried=new Set()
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
  // A transient failure of the initial catalogue or registry cannot
  // permanently turn a published destination into an empty street.
  // Retry only on an actual approach, at most twice, never in drafts.
  let retryIndex=false,retries=0
  const approaches=crossings.map(({selection:s})=>localPoint([s.lon,s.lat]))
  function recoverIndex(x,z){
    if(!retryIndex||retries>=2||performance.now()<retryIndex||!outside.malmo?.field||
       draftId||globalThis.navigator?.onLine===false)return
    if(approaches.some(([a,b])=>(x-a)**2+(z-b)**2<1050**2)){
      retries++;refresh()
    }
  }
  async function refresh(){
    retryIndex=false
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
      if(primary?.site.kind==='area'&&!primary.asset?.regional)return
      const playable=listings.places.filter(p=>!p.legacy)
      const atlas=await pack('registry')
      directory=[]
      links.clear()
      rooms.clear();roomRevision++
      if(primary?.site.entry)register(primary.site,primary.place)
      for(const meta of playable){
        if(primary&&(primary.place.id===meta.id||primary.place.draft&&intersectsPlace(primary.site,meta)))continue
        if(meta.kind==='interior'){register(siteFor(atlas,meta.selection),meta);continue}
        if(meta.kind==='area'){
          if(!draftId&&crossingOf(meta)&&meta.ring?.length){
            const [x,z]=localPoint(meta.mark)
            const item={meta,x,z,regional:true,reach:meta.selection.size*.71,ring:meta.ring.map(localPoint)}
            directory.push(item)
            links.set(meta.id,item)
          }
          continue
        }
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
    }catch{
      primary?.asset?.street?.context?.([])
      if(!draftId&&(!primary||primary.asset?.regional))retryIndex=performance.now()+(retries?8000:750)
    }
  }
  let bounds,dirty=false
  // Only one neighbour can be under construction. No scene node or
  // collider is registered until generation finishes. Recheck the victim
  // against the current player and occupied car at the point of commit.
  let pending
  function prepareScene(res,defer){
    const area=primary?.area
    if(area&&!area.atlases.parts)area.atlases.parts=Array.from(area.parts.values())
    const preview=area&&{defer,atlases:area.atlases,adjacent:[...area.parts.values()].filter(p=>p.site!==res.site).map(p=>p.site)}
    return attachSteps(res.site,res.pkg,outside.scene,res.place,outside.sky.material.map,res.surround,preview)
  }
  function mount(res,defer=false,prepared){
    const task=pending?.target===res?pending.task:null
    if(task)pending=null
    const asset=prepared||finishStreet(task||prepareScene(res,defer))
    let unplug
    if(asset.site.regional){
      try{
        // A late street can arrive under the wheels. Retain the intact
        // lower layer until a safe commit instead of enclosing the player.
        if(defer&&!clearArrival(asset,player,driving()))throw Error('Approach already in use')
        unplug=joinStreet(asset,outside.malmo)
      }catch(error){asset.dispose();throw error}
    }
    if(asset.street){
      if(neighbours.length)asset.street.context?.(neighbours.filter(q=>q.id!==res.place.id))
      asset.walkers=installWalkers(asset,outside,defer)
      const local=creatorRooms(asset)
      const unbind=bindStreetInteriors(asset,res.draft?.trial)
      for(const [slot,room] of local)inline.set(slot,room)
      let detach
      try{detach=onMount?.(asset)}catch(error){
        unbind?.()
        for(const [slot] of local)inline.delete(slot)
        unplug?.()
        for(const p of asset.walkers){
          const i=outside.people.indexOf(p)
          if(i>=0)outside.people.splice(i,1)
          p.g.removeFromParent();p.distant?.removeFromParent()
        }
        asset.dispose()
        throw error
      }
      asset.detach=()=>{
        unplug?.()
        unbind?.()
        for(const [slot,room] of local)if(inline.get(slot)===room)inline.delete(slot)
        detach?.()
      }
    }
    installed.set(res.place.id,asset)
    if(res.place.batch)dirty=true
    return asset
  }
  // One validated, read-only public package at a time. Start before
  // geometry comes into view. A timeout, mismatch or renderer failure
  // leaves the ordinary drivable street in place.
  async function approach(res,u,v,reach){
    const candidate=locate(res)
    const task=prepareScene(candidate,true)
    for(;;){
      await new Promise(resolve=>idle(resolve,30))
      const until=performance.now()+3
      do{
        const it=task.next()
        if(it.done){
          // While an occupied spot is unsafe the complete lower layer remains
          // authoritative. Hold this prepared group off-screen briefly. The
          // final check and both collision/geometry changes share one task.
          const staged=it.value,expires=performance.now()+5000
          staged.group.visible=false
          while(!clearArrival(staged,player,driving())&&performance.now()<expires){
            await new Promise(resolve=>setTimeout(resolve,100))
          }
          if(installed.has(res.place.id)||Math.hypot(u-player.x,v-player.z)>reach+610){
            it.value.dispose()
            return
          }
          staged.group.visible=true
          mount(candidate,true,staged)
          fillCast()
          signal('authored.ready')
          return
        }
      }while(performance.now()<until)
    }
  }
  // A published block cannot be offered as a fresh build even if the
  // detail request timed out. Use only its public footprint for this hint.
  function pendingStreet(){
    if(current||!links.size)return
    for(const {meta,x,z,reach,ring} of links.values()){
      if(Math.abs(x-player.x)>reach||Math.abs(z-player.z)>reach||installed.has(meta.id))continue
      if(contains(ring,[player.x,player.z]))return {name:meta.name,failed:failed.has(meta.id)&&!waiting.has(meta.id)}
    }
  }
  async function nearby(x,z){
    for(const {meta,x:u,z:v,reach,regional} of directory){
      if(regional&&!outside.malmo?.field)continue
      if((u-x)**2+(v-z)**2>((regional?520:155)+reach)**2||installed.has(meta.id)||waiting.has(meta.id)||performance.now()<(failed.get(meta.id)||0))continue
      if(waiting.size>=2)return
      waiting.add(meta.id)
      try{
        const res=await readBuild(meta.id)
        if(regional){
          if(res.place.id!==meta.id||!localBuild(res))throw Error('Public place changed')
          if(Math.hypot(u-player.x,v-player.z)<=reach+610)await approach(res,u,v,reach)
          retried.delete(meta.id)
          failed.delete(meta.id)
        }else if((u-player.x)**2+(v-player.z)**2<=(185+reach)**2&&!installed.has(meta.id))mount(res)
      }catch{
        // At 40 m/s the 520 m approach is 13 seconds. A single timeout
        // (8 s) should still leave one chance to load before reaching it.
        const quick=regional&&!retried.has(meta.id)
        if(quick)retried.add(meta.id)
        failed.set(meta.id,performance.now()+(quick?1000:15000))
        if(regional)signal('ghost.failed')
      }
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
  let backdrop
  function selectBackdrop(incoming){
    if(incoming&&warming.has(incoming)){
      // A late neighbour must never drain its full reference layer on
      // the crossing frame. The outgoing sky and street stay in view.
      if(backdrop?.group.parent){
        backdrop.group.visible=true
        return
      }
      incoming=primary.asset
      incoming.group.visible=true
    }
    if(!incoming||backdrop===incoming)return
    for(const m of installed.values())m.street?.showContext?.(m===incoming)
    backdrop=incoming
  }
  function warm(){
    const [m]=warming
    if(!m.group.parent||m.street.warmContext(4)){
      warming.delete(m)
      if(current===m)selectBackdrop(m)
    }
    if(warming.size)idle(warm,40)
  }
  let castScheduled=false
  function fillCast(){
    if(castScheduled||![...installed.values()].some(m=>m.nextWalker))return
    castScheduled=true
    idle(()=>{
      castScheduled=false
      const order=[...installed.values()].sort((a,b)=>Number(b===current)-Number(a===current))
      for(const m of order)if(m.nextWalker?.(player)){fillCast();break}
    },90)
  }
  function prepare({target,victim},defer=false,prepared){
    const asset=mount(target,defer,prepared)
    asset.street.showContext(false)
    if(victim)remove(victim)
    updateBounds()
    if(defer){
      warming.add(asset)
      if(warming.size===1)idle(warm,40)
    }
  }
  let scheduled=false,advanceScene=null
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
    if(!part){pending=null;advanceScene=null;return}
    const step=(part,budget)=>{
      if(pending&&pending.target!==part.target)pending=null
      pending??={target:part.target,task:prepareScene(part.target,true)}
      const until=performance.now()+budget
      try{
        do{
          const it=pending.task.next()
          if(it.done){
            pending=null
            advanceScene=null
            prepare(part,true,it.value)
            return
          }
        }while(performance.now()<until)
      }catch{
        pending=null
        advanceScene=null
        failed.set(part.target.place.id,performance.now()+8000)
      }
    }
    function advance(inFrame){
      // Even if idle is starved, start the next street *well* before
      // the crossing. Keep the final safety margin for a driven vehicle.
      const currentPart=next()
      if(!currentPart){advanceScene=null;pending=null;return}
      const d=currentPart.nearest
      const driving=!!occupied()
      if(inFrame&&d>(driving?135:75))return
      // Leave headroom for the next physics step and the 24 m vehicle
      // clearance test. On approach, increase the time slice gradually
      // rather than blocking a frame on the entire final 36 m.
      const clearance=driving?27:0
      const slice=driving?(d<45?14:d<70?9:5):(d<.8?16:d<3?9:3.5)
      step(currentPart,driving&&d<clearance?Infinity:inFrame?slice:4)
    }
    advanceScene=advance
    advance(true)
    if(scheduled||!advanceScene)return
    scheduled=true
    const run=()=>{
      if(advanceScene)advanceScene(false)
      if(!advanceScene){scheduled=false;return}
      idle(run,35)
    }
    idle(run,50)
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
        if(retryIndex)recoverIndex(x,z)
        if(directory.length)nearby(x,z)
        if(facades.size)nearbyDoors(x,z)
      }
      for(const m of installed.values()){
        const d=(m.cx-x)**2+(m.cz-z)**2
        if(!primary?.area&&d>(m.regional?610+m.radius:(city?130:208)+(m.site.outline?m.radius:0))**2&&m!==primary?.asset&&
          (!(city||m.regional)||occupied()!==m)){
          remove(m);continue
        }
        if(m.regional){
          m.group.visible=d<(m.radius+355)**2
          if(refresh&&m.nextWalker&&d<(m.radius+110)**2)fillCast()
        }else if(!primary?.area)m.group.visible=d<(m.radius+135)**2
        else if(refresh)m.group.visible=m.contains(x,z,m.group.visible?-210:-175)
        if(refresh&&m.group.visible&&m.street?.detail)m.street.detail(...m.here(x,z))
        if(m.contains(x,z,m.site.kind==='infill'?-1.8:0))current=m
      }
      if(city){
        if(!current)current=Array.from(installed.values()).find(m=>m.contains(x,z,-.2))
        if(primary.area){
          if(current)current.group.visible=true
          if(refresh||current!==previous){
            streamArea(current,x,z)
            fillCast()
          }else if(advanceScene)advanceScene(true)
        }else if(refresh)streamCity(current,x,z)
        const changed=dirty
        if(dirty)updateBounds()
        if(primary.area){
          if(current!==previous)current?.street?.focusSun?.()
          selectBackdrop(current)
        }
        else if(current!==previous||changed||refresh)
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
    get remote(){return !current?.regional&&current?.site.kind==='area'},
    get added(){return !current?.regional&&(current?.site.kind==='area'||current?.site.kind==='extension')},
    get connected(){return !!current?.regional},
    get pendingStreet(){return pendingStreet()},
    load(res){
      primary=res
      if(res.site.entry){
        register(res.site,res.place)
        nearbyDoors(res.site.entry.x,res.site.entry.z)
        return null
      }
      if(outside.malmo?.field&&localBuild(res)){
        const connected=locate(res)
        primary.asset=mount(connected)
        primary.site=connected.site
      }else primary.asset=mount(res)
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
        if(m.regional&&!m.contains(x,z,-.6))continue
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
