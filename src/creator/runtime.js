import {travelSite,neighbourRows,nextNeighbour} from './geo-travel.js'
import {edgeDistance} from './contract.js'
import {localPoint} from '../exterior.js'
import {proximity} from '../malmo/proximity.js'
import {gridFor,indexedBlock,afterReadback} from '../malmo/world-grid.js'
import {streamable,localBuild,locate,joinStreet,clearArrival} from '../malmo/links.js'
import {citySite,cityPoint,cityBounds,privateCity,nextPart} from './city-stream.js'
import {listPlaces,readBuild,buildId,draftId,requested,pack,drafts} from './store.js'
import {contains,project,siteFor,intersectsPlace,selectionKey} from './site.js'
import {finishStreet} from './streetscape.js'
import {attach,attachSteps,mountEntrance} from './scene.js'
import {world} from '../shared.js'
import {extractReference,regionAt} from './reference.js'
import {cityExtracts,gazetteer} from './chart.js'
import {installWalkers} from './living.js'
import {creatorRooms} from './occupancy.js'
import {bindStreetInteriors} from './buildings.js'

export function sharedMap(outside,player,onChange,onMount,occupied=()=>null,signal=()=>{},driving=()=>null){
  const installed=new Map(),waiting=new Set(),failed=new Map(),rooms=new Map()
  let peak=0
  function skyline(){
    peak=0
    for(const asset of installed.values())peak=Math.max(peak,asset.peak)
  }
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
          const [data]=await Promise.all([cityExtracts().catch(()=>null),gazetteer().catch(()=>null)])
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
  // A single short version check covers all public geometry. No player
  // coordinates, draft identifiers or private state enter this request.
  let at=gridFor([]),sequence,nextRead=Infinity,inflight,again=false,retired=new Set()
  // Use one proximity queue for public places and validated local parts.
  // Local parts always resolve from the in-memory snapshot, never by URL.
  let wanted=new Set(),generation=0
  const privateRows=()=>primary?.draft&&primary.area?.regional?
    Array.from(primary.area.parts.values(),part=>({...indexedBlock(part.place),part})):[]
  const obscures=p=>primary?.draft&&(primary.area?
    [...primary.area.parts.values()].some(part=>intersectsPlace(part.site,p)):intersectsPlace(primary.site,p))
  function setDirectory(rows,lookup=gridFor(rows)){
    directory=rows;at=lookup
    links.clear()
    for(const row of rows)if(row.regional)links.set(row.meta.id,row)
  }
  // Standalone contributions can grow into a connected set without
  // requiring the older city-batch format or a synthetic transfer point.
  let approachRows=[],linked=false
  const remoteArea=()=>primary?.site.kind==='area'&&!primary.place.batch&&!primary.asset?.regional&&!primary.area&&!primary.draft?.trial
  const regionalSession=()=>!primary||!!primary.asset?.regional||primary.site.kind!=='area'
  const invalidate=()=>{if(inflight)again=true;else nextRead=0}
  function refresh(conditional=false){
    if(inflight){if(!conditional)again=true;return inflight}
    inflight=readDirectory(conditional).finally(()=>{
      inflight=null
      if(again){again=false;nextRead=0}
    })
    return inflight
  }
  async function readDirectory(conditional){
    nextRead=performance.now()+24000
    if(primary?.area&&!primary.area.regional){
      // Remote private areas do not depend on the public catalog. Warm the first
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
      // A publication can complete while an older catalog is in flight.
      // Discard the earlier snapshot before it can retire the promoted scene.
      const begin=generation
      const listings=await listPlaces(conditional?sequence:undefined)
      if(begin!==generation)return false
      if(listings.unchanged&&listings.seq===sequence)return true
      if(primary?.place.batch&&!primary.asset?.regional)return
      // An unpublished overlay never appears here. It wins locally over its own public revision.
      neighbours=listings.places.filter(p=>!obscures(p))
      for(const [id,m] of installed)m.street?.context?.(neighbours.filter(q=>q.id!==id))
      if(remoteArea()){
        approachRows=neighbourRows(primary,neighbours)
        const seen=new Set(approachRows.map(row=>row.p.id))
        retired=new Set([...installed].filter(([id,m])=>m!==primary.asset&&!seen.has(id)).map(([id])=>id))
        sequence=listings.seq
        return true
      }
      if(primary?.site.kind==='area'&&!primary.asset?.regional)return
      const playable=neighbours.filter(p=>!p.legacy)
      const atlas=await pack('registry')
      if(begin!==generation)return false
      const fresh=privateRows(),interiors=[]
      const seen=new Set()
      for(const meta of playable){
        if(primary?.place.id===meta.id&&!primary.asset?.regional)continue
        if(meta.kind==='interior'){interiors.push([siteFor(atlas,meta.selection),meta]);continue}
        if(meta.kind==='area'){
          if(streamable(meta))fresh.push(indexedBlock(meta))
          continue
        }
        const site=siteFor(atlas,meta.selection)
        const [l,t,r,b]=site.bounds,[x,z]=project(site.game,[(l+r)/2,(t+b)/2])
        // A long block's centre may be hundreds of metres from the
        // approved mouth. Load at the approach and retain the whole lot.
        fresh.push({meta,x,z,reach:site.outline?Math.hypot(r,(b-t)/2):0})
      }
      const lookup=gridFor(fresh)
      for(const row of fresh)if(row.regional){
        const id=row.meta.id
        if(links.get(id)?.meta.rev!==row.meta.rev){failed.delete(id);retried.delete(id)}
        seen.add(id)
      }
      retired=new Set([...installed].filter(([id,m])=>m.regional&&!m.place.draft&&!seen.has(id)).map(([id])=>id))
      setDirectory(fresh,lookup);sequence=listings.seq
      rooms.clear();roomRevision++
      if(primary?.site.entry)register(primary.site,primary.place)
      for(const pair of interiors)register(...pair)
      for(const [key,f] of facades)if(!rooms.has(key)){
        if(f.mesh){
          f.mesh.removeFromParent()
          f.mesh.geometry.dispose()
          f.mesh.material.dispose()
        }
        facades.delete(key)
      }
      return true
    }catch{
      // Retain a working directory on timeout. A fresh player can retry
      // automatically even far away from the original two guided trips.
      if(!directory.length)primary?.asset?.street?.context?.([])
      nextRead=performance.now()+(directory.length?12000:5000)
      return false
    }
  }
  let bounds,dirty=false
  // Only one neighbour can be under construction. No scene node or
  // collider is registered until generation finishes. Recheck the victim
  // against the current player and occupied car at the point of commit.
  let pending
  function* prepareScene(res,defer){
    const area=primary?.area?.regional?null:primary?.area
    if(area&&!area.atlases.parts)area.atlases.parts=Array.from(area.parts.values())
    const preview=area&&{defer,atlases:area.atlases,adjacent:[...area.parts.values()].filter(p=>p.site!==res.site).map(p=>p.site)}
    const prep=res.site.regional&&outside.malmo?.paving?.replace?.prepare
    const staged=prep?yield* prep(res.site.regional):null
    const asset=yield* attachSteps(res.site,res.pkg,outside.scene,res.place,outside.sky.material.map,res.surround,preview)
    if(staged)asset.installGround=staged
    return asset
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
      let local,unbind,detach
      try{
        if(neighbours.length)asset.street.context?.(neighbours.filter(q=>q.id!==res.place.id))
        asset.walkers=installWalkers(asset,outside,defer)
        local=creatorRooms(asset)
        unbind=bindStreetInteriors(asset,res.draft?.trial)
        for(const [slot,room] of local)inline.set(slot,room)
        detach=onMount?.(asset)
      }catch(error){
        unbind?.()
        for(const [slot,room] of local||[])if(inline.get(slot)===room)inline.delete(slot)
        unplug?.()
        for(const p of outside.people.filter(p=>p.placeActor===asset)){
          outside.people.splice(outside.people.indexOf(p),1)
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
    else if(unplug)asset.detach=unplug
    installed.set(res.place.id,asset)
    skyline()
    if(res.place.batch&&!asset.regional)dirty=true
    return asset
  }
  // Stage validated packages off-screen under a bounded budget. Start before
  // geometry comes into view. A timeout, mismatch or renderer failure
  // leaves the ordinary drivable street in place.
  async function approach(res,u,v,reach){
    const {id,rev}=res.place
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
          const prev=installed.get(id)
          if(!wanted.has(id)||res.place.id!==id||!links.has(id)||links.get(id).meta.rev!==rev||prev&&prev.place.rev===rev||
            prev&&(prev===occupied()||prev===current||prev===chamber)||Math.hypot(u-player.x,v-player.z)>reach+610){
            staged.dispose()
            return
          }
          // Keep the arrival, the active scene and the occupied car pinned.
          // Re-evaluate the eviction under the player's actual pose at commit.
          let victim
          if(!prev){
            const places=[...installed.values()].filter(m=>m.regional)
            if(places.length>=6){
              const distance=m=>Math.hypot(m.cx-player.x,m.cz-player.z)
              victim=places.filter(m=>!wanted.has(m.place.id)&&m!==primary?.asset&&m!==current&&m!==occupied()&&m!==chamber&&
                !m.contains(player.x,player.z,-24)).sort((a,b)=>distance(b)-distance(a))[0]
              if(!victim){staged.dispose();return}
            }
          }
          if(!clearArrival(staged,player,driving())){staged.dispose();throw Error('Busy approach')}
          // Nothing yields across the swap. If the area cannot mount,
          // the intact lower road remains usable and a retry is scheduled.
          if(prev)remove(prev)
          const next=mount(candidate,true,staged)
          if(victim)remove(victim)
          staged.group.visible=true
          if(res.place.id===primary?.place.id&&!primary.draft)Object.assign(primary,candidate,{asset:next})
          fillCast()
          signal('authored.ready')
          return
        }
      }while(performance.now()<until)
    }
  }
  // Rebuild only when the catalog changes. A single local overlay is
  // intentionally absent from that catalog, but its owner can return to it.
  let measured,measure
  function nearestBuilt(){
    if(!outside.malmo?.field||current||!regionalSession()||pendingStreet())return
    if(measured!==directory){
      const privateOne=primary?.draft&&primary.asset?.regional&&!primary.area
      measure=proximity(privateOne?[...directory,indexedBlock(primary.place)]:directory)
      measured=directory
    }
    return measure(player.x,player.z,failed)
  }
  // A published block cannot be offered as a fresh build even if the
  // detail request timed out. Use only its public footprint for this hint.
  function pendingStreet(){
    if(current||!links.size)return
    for(const {meta,x,z,reach,ring,regional} of at(player.x,player.z)){
      if(!regional||Math.abs(x-player.x)>reach||Math.abs(z-player.z)>reach||installed.has(meta.id))continue
      if(contains(ring,[player.x,player.z]))return {name:meta.name,failed:failed.has(meta.id)&&!waiting.has(meta.id)}
    }
  }
  async function nearby(x,z){
    const all=at(x,z)
    const close=[]
    if(outside.malmo?.field)for(const row of all){
      if(!row.regional||Math.hypot(row.x-x,row.z-z)>520+row.reach)continue
      const d=Math.max(0,-edgeDistance(row.ring,x,z))
      if(d<=520)close.push({d,row})
    }
    const priority=close.sort((a,b)=>a.d-b.d).slice(0,5).map(o=>o.row)
    wanted=new Set(priority.map(row=>row.meta.id))
    for(const {meta,x:u,z:v,reach,regional,part} of [...priority,...all.filter(row=>!row.regional)]){
      const id=meta.id,prev=installed.get(id)
      if(prev&&(!regional||prev.place.rev===meta.rev||prev===previous||prev===current||prev===occupied()))continue
      if((u-x)**2+(v-z)**2>((regional?520:155)+reach)**2||waiting.has(id)||performance.now()<(failed.get(id)||0))continue
      if(regional&&(!wanted.has(id)||!links.has(id)||links.get(id).meta.rev!==meta.rev))continue
      if(waiting.size>=2)return
      waiting.add(id)
      try{
        const res=part||await readBuild(id,false,regional)
        if(regional){
          if(res.place.id!==meta.id||res.place.rev!==meta.rev||links.get(meta.id)?.meta.rev!==meta.rev||
            !localBuild(res)||selectionKey(res.site.selection)!==selectionKey(meta.selection)){
            invalidate()
            throw Error('Public place changed')
          }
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
      finally{waiting.delete(id)}
    }
  }
  function remove(m){
    m.detach?.();m.dispose();installed.delete(m.place.id)
    skyline()
    if((m.place.batch||linked)&&!m.regional)dirty=true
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
    asset.street.showContext?.(false)
    if(victim)remove(victim)
    if(asset.regional)return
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
  async function streamNeighbour(x,z){
    if(waiting.size||!approachRows.length)return
    const row=nextNeighbour(approachRows,installed,failed,x,z,performance.now())
    if(!row)return
    const {id,rev,ring}=row.p,old=installed.get(id)
    const pinned=m=>m===primary.asset||m===occupied()||m===current||m===chamber||m.contains(player.x,player.z,-25)
    if(old&&pinned(old))return
    const victim=()=>{
      const distance=m=>Math.hypot(m.cx-player.x,m.cz-player.z)-m.radius
      return [...installed.values()].filter(m=>!pinned(m)&&distance(m)>Math.max(28,32-edgeDistance(row.ring,player.x,player.z)))
        .sort((a,b)=>distance(b)-distance(a))[0]
    }
    if(!old&&installed.size>=5&&!victim())return
    waiting.add(id)
    let staged
    try{
      const res=await readBuild(id,false,true)
      if(res.place.id!==id||res.place.rev!==rev||res.place.draft||res.place.batch||
        JSON.stringify(ring)!==JSON.stringify(res.site.ring))throw Error('Map changed')
      const candidate={...res,site:travelSite(primary.site,res.site)}
      const task=prepareScene(candidate,true)
      while(!staged){
        await new Promise(resolve=>idle(resolve,30))
        const until=performance.now()+3
        do{
          const it=task.next()
          if(it.done){staged=it.value;break}
        }while(performance.now()<until)
      }
      staged.group.visible=false
      const drop=old||installed.size>=5&&victim()
      if(!approachRows.includes(row)||installed.get(id)!==old||old&&pinned(old)||
        !drop&&installed.size>=5||!clearArrival(staged,player,driving())||
        nextNeighbour([row],installed,failed,player.x,player.z,performance.now())!==row)return
      const ready=staged
      staged=null
      mount(candidate,true,ready)
      if(drop){
        if(drop===old){old.detach?.();old.dispose()}
        else remove(drop)
      }
      linked=true
      updateBounds()
      ready.group.visible=true
      fillCast()
    }catch{failed.set(id,performance.now()+8000)}
    finally{staged?.dispose();waiting.delete(id)}
  }
  function updateBounds(){
    const assets=[...installed.values()]
    bounds=cityBounds(assets,linked)
    dirty=false
    if(!primary?.area)for(const m of assets)m.street?.context?.(assets.filter(a=>a!==m).map(a=>a.site))
  }
  const checkDirectory=()=>refresh(true)
  let age=2
  function tick(dt,inside){
    age+=dt
    current=null
    if(inside)current=chamber
    else {
      const {x,z}=player
      const remote=remoteArea(),city=!!primary?.place.batch&&!primary.asset?.regional||linked
      const refresh=age>(city&&primary?.area ? .18 : city ? .36 : .75)
      if(refresh){
        age=0
        if((remote||regionalSession()&&outside.malmo?.field)&&!inflight&&performance.now()>=nextRead&&
          !document.hidden&&globalThis.navigator?.onLine!==false)checkDirectory()
        for(const id of retired){
          const m=installed.get(id)
          if(m===occupied()||remote&&m?.contains(x,z,-18))continue
          if(m)remove(m)
          retired.delete(id)
        }
        if(directory.length)nearby(x,z)
        if(facades.size)nearbyDoors(x,z)
      }
      for(const m of installed.values()){
        const d=(m.cx-x)**2+(m.cz-z)**2
        if((!primary?.area||primary.area.regional)&&d>(m.regional?610+m.radius:(city?130:208)+(m.site.outline?m.radius:0))**2&&m!==primary?.asset&&
          (!(city||m.regional)||occupied()!==m)){
          remove(m);continue
        }
        if(m.regional){
          m.group.visible=d<(m.radius+355)**2
          if(refresh&&m.nextWalker&&d<(m.radius+110)**2)fillCast()
        }else if(!primary?.area||primary.area.regional)m.group.visible=d<(m.radius+135)**2
        else if(refresh)m.group.visible=m.contains(x,z,m.group.visible?-210:-175)
        if(refresh&&m.group.visible&&m.street?.detail)m.street.detail(...m.here(x,z))
        if(m.contains(x,z,m.site.kind==='infill'?-1.8:0))current=m
      }
      if(remote&&refresh)streamNeighbour(x,z)
      if(city){
        if(!current)current=Array.from(installed.values()).find(m=>m.contains(x,z,-.2))
        if(primary.area){
          if(current)current.group.visible=true
          if(refresh||current!==previous){
            streamArea(current,x,z)
            fillCast()
          }else if(advanceScene)advanceScene(true)
        }else if(refresh&&!remote)streamCity(current,x,z)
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
      onChange(primary?.draft&&!current?.place.draft?primary.place:current?.place,primary?.draft)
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
    const nearbyPublic=neighbours
    return {parts,asset,destination,neighbours:nearbyPublic,perimeter:area?.perimeter,room:!!site.entry,regional:!!primary.asset?.regional}
  }
  function liveScene(m){
    return !!(m&&m.group.parent===outside.scene&&m.group.children.length&&
      (!m.site.regional||m.regional&&m.detach&&m.citySolid))
  }
  function mounted(id){
    if(!primary?.draft||(primary.area?.root||primary.draft.id)!==id||primary.site.entry)return false
    const m=installed.get(primary.place.id)
    return primary.asset===m&&liveScene(m)
  }
  // Check unseen sections before a combined submission. Bound peak memory
  // to a single temporary mesh. It never enters the gameplay or nav pools.
  async function ready(id){
    if(!mounted(id))return false
    if(!primary.area)return true
    try{
      for(const part of primary.area.parts.values()){
        const m=installed.get(part.place.id)
        if(m){if(!liveScene(m))return false;continue}
        const task=prepareScene(part,true)
        for(;;){
          await new Promise(resolve=>idle(resolve,30))
          const until=performance.now()+4
          let it
          do{it=task.next()}while(!it.done&&performance.now()<until)
          if(!it.done)continue
          const a=it.value
          try{
            if(a.site.regional)outside.malmo?.field?.check?.(a.site.regional)
            if(!a.street||!a.group.children.length||!Array.isArray(a.blocks)||a.site.regional&&!outside.malmo?.field)return false
          }finally{a.dispose()}
          break
        }
      }
      return mounted(id)
    }catch{return false}
  }
  // Verify ALL mappings before changing ANY. Keep the actual groups,
  // collision callbacks, rooms and car objects in the same frame.
  function promote(id,res,members=[res]){
    if(!mounted(id))throw Error('The local scene is unavailable.')
    const area=primary.area
    const rows=area?[...area.parts.values()]:[primary]
    const different=()=>{throw Error('The published location has changed.')}
    if(members.length!==rows.length||new Set(members.map(r=>r.place.id)).size!==rows.length)different()
    const moves=rows.map((row,i)=>{
      const key=row.place.id,m=installed.get(key),p=members[i].place
      if(!p||p.draft||installed.has(p.id)||(area?(p.batch!==res.place.id||p.ordinal!==i):!!p.batch)||
        selectionKey(row.site.selection)!==selectionKey(p.selection)||
        JSON.stringify(row.site.ring)!==JSON.stringify(p.ring)||
        (row.site.regional&&!localBuild(members[i]))||m&&!liveScene(m))different()
      return {row,key,m,p}
    })
    // Prepare before moving any live object. A delayed or failed catalog
    // refresh must not briefly point the builder back to a different area.
    const committed=primary.asset.regional?afterReadback(directory,moves.map(v=>v.p)):null
    const lookup=committed&&gridFor(committed)
    for(const {row,key,m,p} of moves){
      const assign=()=>{
        if(m)installed.delete(key)
        for(const field of Object.keys(row.place))delete row.place[field]
        Object.assign(row.place,p)
        if(m)installed.set(p.id,m)
        delete row.pkg.update
        delete row.privatePart
      }
      if(m?.rebind)m.rebind(assign)
      else assign()
      retired.delete(p.id)
    }
    if(area){
      area.parts=new Map(rows.map(row=>[row.place.id,row]))
      area.root=res.place.id
      if(area.regional){
        delete primary.area
        wanted.clear()
      }
    }
    if(committed){
      setDirectory(committed,lookup)
      for(const {p} of moves){failed.delete(p.id);retried.delete(p.id)}
    }
    delete primary.draft
    delete primary.privatePart
    primary.place=primary.asset.place
    previous=current
    world.currentBuild=current?.place
    onChange(current?.place)
    generation++
    measured=null
    sequence=undefined
    invalidate()
  }
  function resetStreets(){for(const m of installed.values())m.street?.reset()}
  return {source,resetStreets,refresh,invalidate,tick,nearestBuilt,roomKey,entrances,previewPlan,mounted,ready,promote,
    get roomRevision(){return roomRevision},
    get peak(){return peak},
    get current(){return current},
    get primary(){return primary},
    get remote(){return !current?.regional&&current?.site.kind==='area'},
    get added(){return !current?.regional&&(current?.site.kind==='area'||current?.site.kind==='extension')},
    get connected(){return !!current?.regional},
    get pendingStreet(){return pendingStreet()},
    load(res){
      measured=null
      primary=res
      if(res.site.entry){
        register(res.site,res.place)
        nearbyDoors(res.site.entry.x,res.site.entry.z)
        return null
      }
      if(localBuild(res)){
        if(!outside.malmo?.field)throw Error('The surrounding map could not load. Reopen this area to retry.')
        const connected=locate(res)
        primary.asset=mount(connected)
        primary.site=connected.site
      }else primary.asset=mount(res)
      if(dirty)updateBounds()
      if(res.area?.regional){
        setDirectory(privateRows())
      }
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
