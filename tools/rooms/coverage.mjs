// Headless eligibility inventory. Walk the runtime index before the Malmö
// detail tiles load. Installed contributor lots and room claims are absent.
import '../malmo/headless.mjs'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,MeshBasicMaterial} from 'three'
import {makeStockholm} from '../../src/stockholm/model.js'
import {load} from '../../src/malmo/data.js'
import {navigation} from '../../src/malmo/navigation.js'
import {segmentIndex,kerbSigns,hardscape} from '../../src/malmo/paving.js'
import {install} from '../../src/malmo/sights.js'
import {populate} from '../../src/malmo/furniture.js'
import {buildings} from '../../src/rooms/city.js'
import {edgeDistance as northEdge} from '../../src/stockholm/streets.js'
import {xz,edge} from '../../src/malmo/places.js'
import {S} from '../../src/stockholm/places.js'
import {floorPlan} from '../../src/rooms/level-plan.js'
import {assignPortals,planWithDoors} from '../../src/rooms/facade.js'
const cities=JSON.parse(gunzipSync(file('src/creator/registry.gz'))).cities
// Sample each floor independently. Runtime checks stacked flights in a
// single sweep. This audit deliberately uses a different step length.
function routeOK(b,p){
 function clear(points,start=b.base){
  for(let i=1;i<points.length;i++){
   const a=points[i-1],z=points[i],dist=Math.hypot(z.x-a.x,z.z-a.z),n=Math.max(1,Math.ceil(dist/.42))
   for(let j=0;j<=n;j++){
    const t=j/n
    if(!b.clear(a.x+(z.x-a.x)*t,a.z+(z.z-a.z)*t,(a.y??start)+((z.y??start)-(a.y??start))*t,.315))return false
   }
  }
  return true
 }
 for(const d of b.doors)if(!clear(p.approach(d)))return 'sill'
 for(let i=0;i<p.last;i++)if(!clear(p.route(i)))return 'stair'
 if(p.lift)for(let i=0;i<=p.topFloor;i++)if(!clear([p.lobby,p.call,p.cab],p.floor(i)))return 'lift'
 return 'clear'
}

function report(city,source,points){
 const bank=buildings(),rows=new Map()
 bank.register(cities)
 bank.bind(source,city==='stockholm')
 for(const [x,z] of points)for(const b of bank.around(x,z)){
  if(rows.has(b.id)&&rows.get(b.id)!==b)throw Error('repeated building '+b.id)
  rows.set(b.id,b)
 }
 const unique=new Set([...rows.keys()].map(id=>id.split(':wing.')[0]))
 const t=performance.now(),count={source:(source.data.houses||source.data.buildings).length,buildings:unique.size,candidate:0,entrance:0,layout:0,doors:0,aliases:0,
   noDoor:0,fallback:0,noCornerInside:0,underHeight:0,failedWithEntry:0,multi:0,multiLayout:0,lifts:0,roofs:0,multiWithBoth:0}
 const examples=[],seen=new Set()
 let worst=0,slow=null
 for(const raw of rows.values()){
  const before=performance.now()
  count.candidate++
  let b=assignPortals(raw,()=>false)
  if(b.doors.length)count.entrance++
  if(b.floors>1)count.multi++
  let plan=floorPlan(b)
  if(!plan)({b,plan}=planWithDoors(b,floorPlan))
  const elapsed=performance.now()-before
  if(elapsed>worst){worst=elapsed;slow=b.id}
  if(b.floors>=40||b.id==='malmo:552874')console.log(b.id,b.label,b.doors.length,!!plan,!!plan?.roof,!!plan?.lift)
  if(!plan){
   count.fallback++
   if(raw.doors.length)count.failedWithEntry++
   if(raw.top-raw.base<2.39)count.underHeight++
   if(raw.ring.every(([x,z])=>(city==='stockholm'?northEdge(x-S,z-S):edge(x,z))<0))count.noCornerInside++
   continue
  }
  if(seen.has(b.id))throw Error('repeated building '+b.id)
  seen.add(b.id)
  if(b.doors.some(d=>plan.approach(d).length<2))throw Error('Missing approach '+b.id)
  const result=routeOK(b,plan)
  if(result!=='clear')throw Error('Blocked '+result+' in '+b.id)
  count.layout++
  count.doors+=b.doors.length
  if(!b.doors.length)count.noDoor++
  for(const d of b.doors)count.aliases+=d.aliases?.length||0
  if(b.floors>1){
   if(!plan.lift||!plan.hatch||plan.topFloor!==b.floors-1)throw Error('Missing vertical access in '+b.id)
   count.multiLayout++
   if(plan.lift&&plan.hatch)count.multiWithBoth++
  }
  if(plan.lift)count.lifts++
  if(plan.roof)count.roofs++
  if(city==='stockholm'&&b.doors.length&&plan.lift&&plan.roof&&b.ring.length<=7&&b.floors>=3&&b.floors<=7){
    const p=b.doors[0],{x,z,nx,nz}=p.anchor
    if(b.clear(x+nx*2.35,z+nz*2.35,.055,.35))examples.push([Math.round(Math.hypot(x-8000,z-8000)),b.id,p.slot,x,z,nx,nz])
  }
 }
 if(!seen.has(city==='malmo'?'malmo:449376':'stockholm.2744-1ixz1y9'))throw Error('Missing vertical route '+city)
 if(!count.layout||!count.lifts||!count.roofs||city==='malmo'&&!seen.has('malmo:552874'))throw Error('Missing layouts in '+city)
 if(city==='stockholm'&&!seen.has('stockholm.1084-ib6yr2'))throw Error('Missing clear stair on a clipped block')
 console.log(city,JSON.stringify(count),'ms',Math.round(performance.now()-t),'max plan ms',Math.round(worst),slow)
 if(examples.length)console.log(JSON.stringify(examples.sort((a,b)=>a[0]-b[0]).slice(0,5)))
}
const data=await load(),g=new Group(),m=new MeshBasicMaterial()
const nav=navigation(data),roads=segmentIndex(data),mats={ink:m,glass:m,label:m,leaf:m,letter:()=>[0,0,1,1]}
kerbSigns(mats);hardscape(g,data,mats,nav,roads)
install(g,data,mats,nav);populate(data,nav,roads,mats)
report('malmo',{nav,data,group:g},data.houses.flatMap(q=>
 q.pass?q.pass.walls.map(p=>xz(...p[0][0])):q.towers?q.towers.map(t=>xz(...t.ring[0])):[xz(...q.ring[0])]))
const city=await makeStockholm()
report('stockholm',city,city.data.buildings.map(q=>q.poly[0][0].map(v=>v+S)))
