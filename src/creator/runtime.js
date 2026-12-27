import {listPlaces,readBuild,buildId,draftId,requested,pack} from './store.js'
import {project,siteFor,intersectsPlace} from './site.js'
import {attach,mountEntrance} from './scene.js'
import {world} from '../shared.js'
import {extractReference,regionAt} from './reference.js'
import {cityExtracts} from './chart.js'
import {installWalkers} from './living.js'
import {creatorRooms} from './occupancy.js'
import {bindStreetInteriors} from './buildings.js'

export function sharedMap(outside,player,onChange,onMount){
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
        const res=await readBuild(draftId||buildId,!!draftId)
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
    try{
      const listings=await listPlaces()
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
  function mount(res){
    const asset=attach(res.site,res.pkg,outside.scene,res.place,outside.sky.material.map,res.surround)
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
  let age=2
  function tick(dt,inside){
    age+=dt
    current=null
    if(inside)current=chamber
    else {
      const {x,z}=player
      if(age>.75){
        age=0
        if(directory.length)nearby(x,z)
        if(facades.size)nearbyDoors(x,z)
      }
      for(const [id,m] of installed){
        const d=(m.cx-x)**2+(m.cz-z)**2
        if(d>(208+(m.site.outline?m.radius:0))**2&&m!==primary?.asset){
          m.detach?.();m.dispose();installed.delete(id);continue
        }
        m.group.visible=d<(m.radius+135)**2
        if(m.contains(x,z,m.site.kind==='infill'?-1.8:0))current=m
      }
    }
    if(current)current.tick(dt)
    if(current!==previous){
      previous=current
      world.currentBuild=current?.place.draft?null:current?.place
      onChange(current?.place,primary?.draft)
    }
  }
  return {source,refresh,tick,roomKey,entrances,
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
      return primary.asset=mount(res)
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
      for(const m of installed.values()){
        if((m.cx-x)**2+(m.cz-z)**2>(200+(m.site.outline?m.radius:0))**2||m.site.entry)continue
        const [l,t,r,b]=m.site.bounds
        ctx.save();ctx.translate(...m.site.game[0]);ctx.rotate(-m.angle)
        ctx.fillStyle='#78d7b4';ctx.strokeStyle='#275450';ctx.lineWidth=1.5/k
        if(m.site.outline){
          ctx.beginPath();for(const p of m.site.outline)ctx.lineTo(...p)
          ctx.closePath();ctx.fill();ctx.stroke();ctx.clip()
        }else{ctx.fillRect(l,t,r-l,b-t);ctx.strokeRect(l,t,r-l,b-t)}
        ctx.fillStyle='#377873'
        for(const [x,z,u,v,w] of m.pkg.street?.lanes||[]){
          ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(u,v);ctx.lineWidth=w;ctx.strokeStyle='#f0eedd';ctx.stroke()
        }
        for(const a of m.blocks)if(!a.broken){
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
        for(const a of m.actors)if(!a.broken){ctx.beginPath();ctx.arc(a.a.x,a.a.z,3/k,0,Math.PI*2);ctx.fill()}
        ctx.restore()
      }
    }
  }
}
