// Isolated draft.invalid only. A capture changes neither the player's
// simulation nor the next play camera. Never read a pose from an upload.
import {roofSet,exposedEdges,maxExteriorHeight} from './contract.js'

// An ordinary right-thumb sweep stops below a nearby tower's tip. Only
// extend the vertical orbit on foot while a tall exterior is mounted.
export const skylineLook=1.46

// The regular street, room and city cameras keep their own clip planes.
// Apply long range only around a tall exterior draw, including arrivals
// from a neighbouring claim. Looking along the ground keeps street fog.
export function drawSkyline(draw,renderer,{scene,sky},camera,peak){
  const far=camera.far,scale=sky.scale.x,fog=scene.fog,density=fog?.density
  const range=Math.hypot(peak,560)+32
  try{
    if(range>far){
      camera.far=range
      camera.updateProjectionMatrix()
    }
    if(scale*129<range-8)sky.scale.setScalar((range-8)/129)
    if(fog?.isFogExp2){
      const {x,y,z,w}=camera.quaternion
      const up=2*(x*w-y*z) // world y of camera forward
      const weight=Math.min(1,Math.max(0,(up-.08)*1.7,(camera.position.y-60)/100))
      fog.density-=weight*Math.max(0,density-.55/peak)
    }
    draw(renderer,scene,camera)
  }finally{
    if(fog?.isFogExp2)fog.density=density
    if(sky.scale.x!==scale)sky.scale.setScalar(scale)
    if(camera.far!==far){
      camera.far=far
      camera.updateProjectionMatrix()
    }
  }
}
// Inventory on request in the offline viewer. Count each allocation only
// once. Resident resources can be shared or off-camera, so keep these
// separate from draw submissions, simulation time and phone benchmarks.
export function sceneInventory(scene,renderer){
  const buffers=new Set(),textures=new Set(),materials=new Set(),geometries=new Set()
  const texture=t=>{if(t?.isTexture)textures.add(t)}
  scene.traverseVisible(o=>{
    if(!o.isMesh)return
    if(o.geometry&&!geometries.has(o.geometry)){
      geometries.add(o.geometry)
      for(const a of [o.geometry.index,...Object.values(o.geometry.attributes)]){
        const buffer=a?.array?.buffer
        if(buffer)buffers.add(buffer)
      }
    }
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(!m||materials.has(m))continue
      materials.add(m)
      for(const v of Object.values(m))texture(v)
      if(m.uniforms)for(const {value} of Object.values(m.uniforms))texture(value)
    }
  })
  const gl=renderer.getContext()
  return {buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    geometryCount:geometries.size,materialCount:materials.size,textureCount:textures.size,
    geometryBytes:[...buffers].reduce((s,b)=>s+b.byteLength,0),
    baseTexels:[...textures].reduce((s,m)=>s+(m.image?.width||0)*(m.image?.height||0),0)}
}
export function draftViews(asset,{player,camera,renderer,drawPeople,outside,room,inside,play}){
  if(!asset?.place?.draft)throw Error('No validated private draft mounted.')
  const {site,world,angle}=asset,[l,t,r,b]=site.bounds
  const here=asset.here(player.x,player.z),scene=inside?room.scene:outside.scene
  const heading=inside?0:asset.startYaw-angle
  const poses={eye:[...here,heading],reverse:[...here,heading+Math.PI],
    overhead:[(l+r)/2,(t+b)/2,0]}
  if(site.joins.length){
    const j=site.joins[0]
    poses.seam=[j.x+3*j.dx/j.dz,3,Math.atan2(-j.dx,-j.dz)]
    poses.adjoining=[j.x-3*j.dx/j.dz,-3,poses.seam[2]+Math.PI]
  }
  const roofs=[]
  if(!inside)for(const d of asset.street?.doors||[]){
    const land=d.placeRoof?.()
    if(land&&!roofs.some(v=>v.key===d.district))roofs.push({key:d.district,pose:[
      ...asset.here(land.x,land.z),land.yaw-angle,.055,land.level]})
  }
  const roof=roofs.sort((a,b)=>b.pose[4]-a.pose[4]).map(v=>v.pose)
  const capture=(key,point=poses[key])=>{
    if(!Array.isArray(point)||point.length<3||point.length>5||!point.every(Number.isFinite))throw Error('Expected local x, z, yaw, optional upward pitch and level.')
    const [u,v,h,pitch=Math.atan(.055),level=0]=point,top=key==='overhead'
    if(u<l-6||u>r+6||v<t-6||v>b+6||level<0||level>maxExteriorHeight||Math.abs(pitch)>1.48)throw Error('Choose a position in the draft.')
    const [x,z]=world(u,v),yaw=h+angle
    const up=top?1.09*Math.max((r-l)/camera.aspect,b-t)/(2*Math.tan(Math.PI*57/360)):level+1.64
    const y=top?up+Math.max(1,asset.peak||0,...(asset.pkg.street?.houses||[]).map(o=>(o.height||(o.levels||1)*3.2)+(o.rise||0)),
      ...(asset.pkg.street?.buildings||[]).map(o=>o.height),...(asset.blocks||[]).map(o=>o.h||0)):up
    const cam=camera.clone(),sky=outside?.sky,skyPos=sky?.position?.clone?.(),skyScale=sky?.scale?.clone?.()
    const fog=scene.fog,visible=player.g.visible
    cam.fov=top?57:65
    cam.far=Math.max(camera.far,160,y+145)
    cam.position.set(x,y,z)
    cam.up.set(top?-Math.sin(yaw):0,top?0:1,top?-Math.cos(yaw):0)
    if(top)cam.lookAt(x,0,z)
    else cam.lookAt(x-Math.sin(yaw),y+Math.tan(pitch),z-Math.cos(yaw))
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    try{
      player.g.visible=false
      if(!inside){
        sky.position.copy(cam.position)
        // The entire overhead footprint must lie inside the dome. A top
        // diagram is an inspection aid, not a change to the live atmosphere.
        if(top){
          if(skyScale&&129*skyScale.x<cam.far-4)sky.scale.setScalar((cam.far-4)/129)
          scene.fog=null
        }
        drawPeople.prepare()
      }
      if(!inside&&!top&&Math.max(asset.peak||0,level)>120)drawSkyline(drawPeople,renderer,outside,cam,Math.max(asset.peak||0,level))
      else drawPeople(renderer,scene,cam)
      const gl=renderer.info.render
      return {file:key,point,eye:y,fov:cam.fov,transform:cam.matrixWorld.elements,diagram:top,
        visible:!inside&&!top?asset.street?.bearings?.(u,v,h,2*Math.atan(Math.tan(Math.PI*65/360)*cam.aspect)):undefined,
        calls:gl.calls,triangles:gl.triangles,inventory:sceneInventory(scene,renderer),image:renderer.domElement.toDataURL('image/jpeg',.95)}
    }finally{
      if(skyPos)sky.position.copy(skyPos)
      if(skyScale)sky.scale.copy(skyScale)
      scene.fog=fog
      player.g.visible=visible
    }
  }
  return {poses,capture,roof,play}
}

// All commands here are private test controls. They run the game loop and
// report state. Only real input handlers can dispatch an action.
export function inspectionTools(asset,{camera,player,renderer,run,status,mark,interiors=()=>[]}){
  const round=v=>Math.round(v*1000)/1000
  function state(){
    const s=status(),[x,z]=s.inside?[player.x,player.z]:asset.here(player.x,player.z)
    const gl=renderer.info,local=[round(x),round(z)]
    const props=asset.street?.props||[]
    return {...s,walkIn:!!s.building,storey:s.building?.level??null,
      openDoors:s.building?.doors.filter(d=>d.open).length??null,
      brokenPanels:s.building?.damage.broken??null,
      broken:props.filter(p=>p.broken).map(p=>p.creatorId),tagged:props.filter(p=>p.tag).map(p=>p.creatorId),local,level:round(player.level||0),heading:round(camera.rotation.y-asset.angle),
      calls:gl.render.calls,triangles:gl.render.triangles,materials:gl.programs?.length,textures:gl.memory.textures,
      geometries:gl.memory.geometries,transform:camera.matrixWorld.elements,fov:camera.fov,
      dimensions:[renderer.domElement.width,renderer.domElement.height],
      actors:asset.walkers?.length||0,clearance:!s.inside?round(asset.clearance(player.x,player.z)):null}
  }
  function advance(n=1,ms=48,paint=true){
    if(!Number.isInteger(n)||n<1||n>250||!Number.isFinite(ms)||ms<1||ms>80)throw Error('Invalid simulation interval')
    const trace=[]
    for(let i=0;i<n;++i){
      run(ms,paint&&i+1===n)
      const {local,level,blocked,rejected,support}=state()
      trace.push([local[0],local[1],level,support||null,blocked||null,...(rejected?[rejected.map(round)]:[])])
    }
    return {state:state(),trace}
  }
  function start(point,paint=true){
    const s=status()
    if(s.inside||s.building||s.roof||s.phase!=='foot'||s.seat||s.busy)throw Error('Choose a street mark while standing free on foot. Wait for the action to finish or stand up first.')
    if(!Array.isArray(point)||![3,4].includes(point.length)||!point.every(Number.isFinite))throw Error('Use X Z yaw [pitch].')
    const [u,v,yaw,pitch=.12]=point,[x,z]=asset.world(u,v)
    if(!asset.contains(x,z)||asset.clear(x,z)===false)throw Error('Blocked camera mark at '+u+', '+v)
    mark(x,z,yaw+asset.angle,pitch)
    return advance(5,48,paint)
  }
  function targets(){
    const graph=asset.pkg.street?.version===3?roofSet(asset.pkg.street):null
    return {bounds:asset.site.bounds,links:graph?.links,roofDetails:graph?.details.features.map(({id,on,kind,box,solid})=>({id,on,kind,ring:box.ring,solid})),guards:graph&&exposedEdges(graph).map(({from,to,row,hole})=>({from,to,deck:row.id,hole})),doors:(asset.street?.doors||[]).map(d=>({door:d.slot,at:asset.here(d.x,d.z),approach:asset.here(d.x+d.nx*1.6,d.z+d.nz*1.6)})),
      cityProps:(asset.street?.props||[]).map(b=>({id:b.creatorId,at:asset.here(b.x,b.z),broken:b.broken,tagged:!!b.tag,occupied:!!b.taken})),
      active:asset.actors.map(o=>({id:o.o.id,at:asset.here(o.x,o.z),broken:!!o.broken,light:!!o.light})),
      interiors:interiors(),context:asset.street?.report?.(),blocks:asset.blocks.filter(b=>!b.broken).map(({x,z,w,d,h,id,ring,holes})=>({id,x,z,w,d,h,ring,holes}))}
  }
  function look(yaw,pitch=.12){
    if(!Number.isFinite(yaw)||!Number.isFinite(pitch))throw Error('Use yaw and pitch in radians.')
    mark(player.x,player.z,yaw+asset.angle,pitch,true)
    return advance(3,28,false)
  }
  return {advance,start,state,targets,look}
}
