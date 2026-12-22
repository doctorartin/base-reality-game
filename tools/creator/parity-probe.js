// Inserted into the locally instrumented Playwright build only.
// Independently decode the survey with Malmö's own loader and builder.
// Hold roads, light bake, actors, props, control state and camera still.
import {decode as readSurvey} from './malmo/data.js'
import planVersion from './malmo/plan.json' with {type:'json'}
import {prepareHouses as planHouses,paintHouse as drawHouse} from './malmo/facades.js'
import {Batch as BlockBatch} from './stockholm/geometry.js'
// in scene
G.evictStreet=()=>{
  const a=created.current,v=a.parked
  if(!a.walkers.length||!a.walkers.every(p=>outside.people.includes(p))||
     !v?.sections?.length||!outside.fleet.includes(v))return false
  const walls=[...v.sections],residents=[...a.walkers]
  a.detach()
  return !outside.fleet.includes(v)&&!v.mesh.parent&&
    residents.every(p=>!outside.people.includes(p)&&!p.g.parent&&!p.distant?.parent)&&
    walls.every(w=>!outside.boxes.includes(w)&&!pavements.includes(w))
}
G.reference=rows=>{
  const asset=created.current,group=asset.group,mats=asset.street.mats
  const data=readSurvey({version:planVersion.version,ground:{},houses:rows,
    ways:[],lines:[],edges:[],abutments:[],parapets:[],curbs:[],bridges:[],props:[],crossings:[]})
  const batch=new BlockBatch(mats)
  const built=group.children.filter(m=>m.name.endsWith(' · District houses'))
  if(!built.length)throw Error('Missing imported district meshes')
  const control=new T.Group()
  planHouses(data,mats)
  for(const h of data.houses)drawHouse(batch,h,true)
  batch.finish(control,'Malmö survey')
  group.add(control)
  const views=draftViews(asset,{player,camera,renderer,drawPeople,outside,room,inside})
  const sun=outside.scene.children.find(o=>o.isDirectionalLight)
  function measure(list){
    let triangles=0
    for(const m of list)triangles+=m.geometry.index.count/3
    return {triangles,calls:list.length}
  }
  G.pickNative=enabled=>{
    for(const m of built)m.visible=!enabled
    control.visible=enabled
    if(sun)sun.shadow.needsUpdate=true
  }
  G.take=(enabled,name,pose)=>{
    G.pickNative(enabled)
    return views.capture(name,pose)
  }
  G.finishPair=()=>{
    G.pickNative(false)
    control.removeFromParent()
    for(const m of control.children)m.geometry.dispose()
    player.g.visible=true;camera.up.set(0,1,0)
    G.dt(20,2)
  }
  const importer=measure(built),native=measure(control.children)
  return {native,importer,location:asset.site.mark}
}
