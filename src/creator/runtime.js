import {listPlaces,readBuild,buildId,draftId,requested,pack} from './store.js'
import {project,siteFor,intersectsPlace} from './site.js'
import {attach} from './scene.js'
import {world} from '../shared.js'
import {extractReference,regionAt} from './reference.js'
import {cityExtracts} from './chart.js'
import {installWalkers} from './living.js'

export function sharedMap(outside,player,onChange,onMount){
  const installed=new Map(),waiting=new Set(),failed=new Map(),rooms=new Map()
  let directory=[],previous,current=null,chamber,primary=null
  const roomKey=slot=>rooms.get(slot)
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
      if(primary?.asset?.street?.context){
        primary.asset.street.context(listings.places.filter(q=>q.id!==primary.place.id))
        return
      }
      const playable=listings.places.filter(p=>!p.legacy)
      if(!playable.length)return
      const atlas=await pack('registry')
      directory=[]
      rooms.clear()
      if(primary?.site.entry)rooms.set(primary.site.key,primary.place)
      for(const meta of playable){
        if(primary&&(primary.place.id===meta.id||primary.place.draft&&intersectsPlace(primary.site,meta)))continue
        if(meta.kind==='interior'){rooms.set(meta.key,meta);continue}
        if(meta.kind==='area')continue
        const site=siteFor(atlas,meta.selection)
        const [l,t,r,b]=site.bounds,[x,z]=project(site.game,[(l+r)/2,(t+b)/2])
        directory.push({meta,x,z})
      }
    }catch{primary?.asset?.street?.context?.([])} // A standalone scene never mounts another claim in the same world instance.
  }
  function mount(res){
    const asset=attach(res.site,res.pkg,outside.scene,res.place,outside.sky.material.map,res.surround)
    if(asset.street){
      asset.walkers=installWalkers(asset,outside)
      asset.detach=onMount?.(asset)
    }
    installed.set(res.place.id,asset)
    return asset
  }
  async function nearby(x,z){
    for(const {meta,x:u,z:v} of directory){
      if((u-x)**2+(v-z)**2>155**2||installed.has(meta.id)||waiting.has(meta.id)||performance.now()<(failed.get(meta.id)||0))continue
      if(waiting.size>=2)return
      waiting.add(meta.id)
      try{
        const res=await readBuild(meta.id)
        if((u-player.x)**2+(v-player.z)**2<=185**2&&!installed.has(meta.id))mount(res)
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
      if(age>.75){age=0;if(directory.length)nearby(x,z)}
      for(const [id,m] of installed){
        const d=(m.cx-x)**2+(m.cz-z)**2
        if(d>208**2&&m!==primary?.asset){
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
  return {source,refresh,tick,roomKey,
    get current(){return current},
    get primary(){return primary},
    get remote(){return current?.site.kind==='area'},
    get added(){return current?.site.kind==='area'||current?.site.kind==='extension'},
    load(res){
      primary=res
      if(res.site.entry){rooms.set(res.site.key,res.place);return null}
      return primary.asset=mount(res)
    },
    async room(slot){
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
        if((m.cx-x)**2+(m.cz-z)**2>200**2||m.site.entry)continue
        const [l,t,r,b]=m.site.bounds
        ctx.save();ctx.translate(...m.site.game[0]);ctx.rotate(-m.angle)
        ctx.fillStyle='#78d7b4';ctx.strokeStyle='#275450';ctx.lineWidth=1.5/k
        ctx.fillRect(l,t,r-l,b-t);ctx.strokeRect(l,t,r-l,b-t)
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
