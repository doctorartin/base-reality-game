// Feed seams.py the same static collision volumes that the game registers.
// No HTTP, GPU, OSM credentials or second set of boundary coordinates.
import './headless.mjs'
import * as T from 'three'
import {S,lonLat,tilt} from '../../src/stockholm/places.js'
import {perimeter,level} from '../../src/stockholm/streets.js'
import {outline,xz,ll} from '../../src/malmo/places.js'

function frame(game,geo,ring){
  const at=[[0,0],[1,0],[0,1]]
  return {game:at.map(p=>game(...p)),geo:at.map(p=>geo(...p)),outline:ring,
    gameOutline:ring.map(p=>game(...p)),geoOutline:ring.map(p=>geo(...p))}
}
async function south(){
  const {load}=await import('../../src/malmo/data.js')
  const {install}=await import('../../src/malmo/sights.js')
  const {navigation}=await import('../../src/malmo/navigation.js')
  const {segmentIndex,kerbSigns,hardscape}=await import('../../src/malmo/paving.js')
  const {populate}=await import('../../src/malmo/furniture.js')
  const data=await load(),g=new T.Group(),m=new T.MeshBasicMaterial()
  const nav=navigation(data),roads=segmentIndex(data)
  const mats={ink:m,glass:m,label:m,leaf:m,letter:()=>[0,0,1,1]}
  kerbSigns(mats)
  hardscape(g,data,mats,nav,roads)
  install(g,data,mats,nav)
  populate(data,nav,roads,mats)
  return {...frame(xz,ll,outline),roads:data.roads,
    solids:nav.objects.map(({low,high,type,house,poly})=>[type,low,high,poly,house?.id]),
    lanes:[...data.ground.asphalt,...data.ground.setts],base:data.ground.paving,
    lawn:data.ground.lawn,paths:[...data.ground.cycle,...data.ground.foot,...data.ground.walk]}
}
async function north(){
  const {makeStockholm}=await import('../../src/stockholm/model.js')
  const objects=[]
  const {data}=await makeStockholm(undefined,(poly,low,high)=>objects.push([poly,low,high]))
  const c=Math.cos(tilt),s=Math.sin(tilt)
  const turn=([x,z])=>[x*c+z*s,-x*s+z*c]
  const local=(u,v)=>[u*c-v*s,u*s+v*c]
  const game=(u,v)=>local(u,v).map(x=>x+S)
  const geo=(u,v)=>lonLat(...game(u,v))
  const poly=p=>p.map(r=>r.map(turn))
  const houses=new Map(data.buildings.map(q=>[q.poly,q.id]))
  const water=new Set(data.water)
  const solids=objects.map(([p,lo,h])=>[
    water.has(p)?'bank':houses.has(p)?'house':'fixture',lo,h,poly(p),houses.get(p)])
  for(let i=0;i<perimeter.length;i++){
    const [x,z]=perimeter[i],[u,v]=perimeter[(i+1)%perimeter.length]
    for(let k=0;k<=4000;k++){
      if(level(x+(u-x)*k/4000,z+(v-z)*k/4000)!==0)
        throw Error('New grade on the Stockholm boundary. Update elevation samples.')
    }
  }
  return {...frame(game,geo,perimeter.map(turn)),solids,
    roads:data.lines.map(([w,one,p])=>({w,one,kind:'road',line:p.map(turn)})),
    names:data.streets.map(([n,p])=>[n,p.map(turn)]),
    lanes:data.roads.map(poly),base:data.ground.map(poly),lawn:data.gardens.map(poly),paths:[]}
}
process.stdout.write(JSON.stringify({malmo:await south(),stockholm:await north()}))
