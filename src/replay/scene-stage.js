// Owner-only render target inside /admin-stage. Never loads a recorded
// package, starts the game loop or accepts URLs, content or commands.
import {Group} from 'three'
import {PlayerLook} from '../head.js'
import {actor} from '../people.js'
import {attachStationExterior} from '../station-exterior.js'
import {shellPalette} from '../world.js'
import {district as makeMalmo} from '../malmo/model.js'
import {districtPlay} from '../stockholm/play.js'
import {cityOpening} from '../city-opening.js'
import {copyVehicle,busParts} from '../malmo/parking.js'
import {fleetMesh} from '../play/garage.js'
import {rearLights,tailSignal} from '../drive-effects.js'
import {responseVehicle,uniform} from '../play/response-art.js'
import {openings} from '../rooms/surface-cuts.js'
import {poseActor,poseCamera,poseVehicle,scenePair} from './scene-pose.js'
import {car,flags,person} from './scene-wire.js'

const ready=()=>window.dispatchEvent(new Event('brReplayReady'))
function population(outside){
  const cache=[],used=new Set()
  for(const p of outside.people){
    p.g.visible=p.distant.visible=false
    cache.push({p,outfit:p.outfit,guest:!!p.guest,officer:false,variant:0})
  }
  function draw(view,next,t){
    for(const row of used)row.p.g.visible=row.p.distant.visible=false
    used.clear()
    let missing=false
    for(const q of view.people){
      const guest=!!(q.bits&person.guest),officer=!!(q.bits&person.officer)
      let row=cache.find(r=>r.outfit===q.outfit&&r.variant===q.variant&&r.guest===guest&&
        r.officer===officer&&!used.has(r))
      if(!row){
        // Guest artwork only exists on its original built-in actor.
        if(guest||cache.length>=58){missing=true;continue}
        const p=actor(outside.scene,q.outfit,0,0,0,null,q.variant?q.variant-1:null)
        if(officer){
          uniform(p,q.outfit===8||q.outfit===9)
          p.armed.gun.visible=p.armed.spark.visible=false
        }
        row={p,outfit:q.outfit,variant:q.variant,officer,guest}
        cache.push(row)
      }
      used.add(row)
      poseActor(row.p,q,next.people.find(b=>b.id===q.id),t)
    }
    return missing
  }
  return draw
}
function fleet(outside,player){
  const cache=[],used=new Set(),opening=new Map(),flanks=new Map()
  for(const m of outside.fleet)m.mesh.visible=false
  // The initial Central fleet has the same stable ordering in this
  // pinned release. Its already recorded slot selects the exact stock
  // paint, without storing number plates, material values or labels.
  const initial=outside.fleet.slice()
  function stockSlot(q){
    const m=initial[q.id-1]
    return m&&!m.bus&&(q.model==='bike'&&m.bike||q.model==='car'&&!m.bike)?m:null
  }
  const cars=outside.fleet.filter(m=>!m.bike&&!m.bus)
  const bikes=outside.fleet.filter(m=>m.bike),bus=outside.fleet.find(m=>m.bus)
  // Only the existing opening's display objects are mounted. None of its
  // encounter, reward, sound or animation callbacks are invoked.
  function intro(city){
    if(!opening.has(city)){
      const driver={attachFleet({vehicles}){
        for(const m of vehicles)m.lights=rearLights(m.mesh)
      }}
      const data=cityOpening(city,outside,player,driver,[])
      data.car.mesh.visible=data.keys.base.visible=false
      opening.set(city,data)
    }
    return opening.get(city)
  }
  function build(view,q){
    if(q.model==='roadster')return intro(view.city).car
    const m={mesh:new Group(),kind:q.model}
    if(q.model==='bus')busParts(m,bus,flanks)
    else if(q.model==='car'||q.model==='bike'){
      const stock=q.model==='bike'?bikes:cars
      if(!stock.length)return
      copyVehicle(m.mesh,(stockSlot(q)||stock[q.paint%stock.length]).mesh)
    }else if(['tank','responseTruck','patrol','barrier'].includes(q.model)){
      m.mesh=responseVehicle(q.model==='responseTruck'?'truck':q.model).mesh
    }else m.mesh=fleetMesh(q.model,q.paint)
    if(!['bike','motorcycle','scooter','speedboat','jetski','tank','responseTruck','patrol','barrier'].includes(q.model))
      m.lights=rearLights(m.bus?m.tail:m.mesh,m.bus,m.kind)
    outside.scene.add(m.mesh)
    return m
  }
  function draw(view,next,t){
    for(const row of used)row.m.mesh.visible=false
    used.clear()
    for(const data of opening.values())data.keys.base.visible=false
    if(view.bits&flags.opening){
      const drop=intro(view.city).keys.base
      if(view.keys){
        const {x,y,z,yaw}=view.keys
        drop.visible=true
        drop.position.set(x,0,z)
        drop.children[0].position.y=y
        drop.children[0].rotation.set(-.12,yaw,0)
      }
    }
    let missing=false
    for(const q of view.vehicles){
      const key=q.model==='roadster'?view.city:stockSlot(q)?'stock-'+q.id:q.model+'-'+q.paint
      let row=cache.find(r=>!used.has(r)&&r.key===key)
      if(!row){
        if(cache.length>=64||q.model==='roadster'&&cache.some(r=>r.key===key)){missing=true;continue}
        const m=build(view,q)
        if(!m){missing=true;continue}
        row={m,key}
        cache.push(row)
      }
      used.add(row)
      const m=row.m
      poseVehicle(m,q,next.vehicles.find(b=>b.id===q.id),t)
      m.braking=!!(q.bits&car.brakes)
      m.speed=q.bits&car.reverse?-1:0
      tailSignal(m,!!(q.bits&car.lamps))
    }
    return missing
  }
  return draw
}
function cutView(outside,sun){
  let last='',shells
  return view=>{
    const shapes=view.damage.filter(q=>q.kind!=='chip')
    // The camera can reorder the nearest cuts without changing the wall.
    shapes.sort((a,b)=>a.x-b.x||a.y-b.y||a.z-b.z||a.angle-b.angle)
    const key=shapes.length?JSON.stringify(shapes):''
    if(last===key)return
    // Apply only the measured local aperture bounds to the built-in
    // architecture. No particles, predicted damage or inferred impacts.
    shells??=openings(outside.scene)
    shells.update(outside,shapes.map(c=>({...c,foot:c.y-c.h/2})))
    shells.flush()
    sun.shadow.needsUpdate=true
    last=key
  }
}
function districts(outside,camera,localLight,sun){
  let north,south,lastCity,lastX=Infinity,lastZ=Infinity
  const pending=new Set(),failed=new Set()
  let task=Promise.resolve()
  function load(city){
    if(failed.has(city))return 'District assets unavailable'
    if(!pending.has(city)){
      pending.add(city)
      // Never start two geometry builds at once during a rapid scrub.
      task=task.then(async()=>{
        if(city==='stockholm'){
          north=await districtPlay(outside,camera,null,{})
          // Stock parking normally creates this list. Keep parking off
          // and let the supplied roadster register its display mesh.
          north.city.fleet??=[]
          // No autonomous trams or pedestrian/traffic updates in replay.
          for(const tram of north.city.tram?.fleet||[])tram.root.visible=false
        }else{
          south=outside.malmo=await makeMalmo(outside)
          south.cover([])
        }
      }).catch(()=>failed.add(city)).finally(()=>{pending.delete(city);ready()})
    }
    return 'Loading game geometry'
  }
  return (city,p)=>{
    const stock=city==='stockholm'
    if(!(stock?north:south))return load(city)
    outside.block.visible=outside.canal.visible=!stock
    if(stock){
      if(south)south.group.visible=false
      localLight(p)
      north.select(true)
      if((p.x-sun.target.position.x)**2+(p.z-sun.target.position.z)**2>35**2){
        sun.target.position.set(p.x,0,p.z)
        sun.position.set(p.x-51,76,p.z-65)
        sun.shadow.needsUpdate=true
      }
    }else{
      north?.select(false)
      localLight(p)
      // Only stream the static tiles. Zero simulation time, including on
      // the first seek. Rebuild distant jumps immediately to avoid holes.
      south.update(p,camera,0,lastCity!==city||(p.x-lastX)**2+(p.z-lastZ)**2>20**2)
    }
    lastCity=city;lastX=p.x;lastZ=p.z
    return ''
  }
}
export function mountStage({renderer,camera,outside,player,localLight}){
  const canvas=renderer.domElement
  document.body.replaceChildren(canvas)
  document.body.inert=true
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;visibility:hidden'
  attachStationExterior(outside.block,shellPalette)
  const sun=outside.scene.children.find(o=>o.isDirectionalLight)
  const gaze=new PlayerLook(player.trunk)
  const crowd=population(outside),cars=fleet(outside,player),cuts=cutView(outside,sun)
  const select=districts(outside,camera,localLight,sun)
  let rendered=false,interpolated=false,lost=false,w=0,h=0
  function hide(message){
    rendered=interpolated=false
    canvas.style.visibility='hidden'
    return message
  }
  canvas.addEventListener('webglcontextlost',()=>{lost=true;hide('');ready()})
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;sun.shadow.needsUpdate=true;ready()})
  function show(scene,nextScene,alpha){
    if(lost)return hide('Graphics context unavailable')
    try{
      const pair=scenePair(scene,nextScene,alpha)
      const {a,b,t}=pair
      if(!a?.camera)return hide('No supported camera frame')
      poseCamera(camera,pair)
      const ratio=camera.aspect
      const width=Math.max(1,Math.round(Math.min(innerWidth,innerHeight*ratio,Math.sqrt(1450000*ratio))))
      const height=Math.max(1,Math.round(width/ratio))
      if(w!==width||h!==height){
        w=width;h=height
        renderer.setSize(w,h,false)
      }
      poseActor(player,a.player,b.player,t,gaze)
      const at=player.g.position
      player.x=at.x;player.z=at.z;player.level=at.y
      const status=select(a.city,player)
      if(status)return hide(status)
      outside.sky.position.copy(camera.position)
      const missingPeople=crowd(a,b,t),missingFleet=cars(a,b,t)
      cuts(a)
      const core=outside.block.visible&&outside.malmo?.core
      try{
        if(core)core.filter(camera)
        renderer.render(outside.scene,camera)
      }finally{if(core)core.restore()}
      rendered=true
      interpolated=t>0&&t<1
      canvas.style.visibility='visible'
      const limits=['Nearby actors only','secondary poses approximate','some props and effects omitted']
      if(a.damage.length||a.bits&flags.damageLimit)limits.push('approximate openings')
      if(a.vehicles.some(v=>v.bits&(car.damage|car.wreck|car.total)))limits.push('vehicle wear omitted')
      if(missingPeople||missingFleet)limits.push('some models unavailable')
      return limits.join(' · ')
    }catch{return hide('Frame unavailable')}
  }
  window.brReplayStage=Object.freeze({show,get rendered(){return rendered},get interpolated(){return interpolated}})
  ready()
}
