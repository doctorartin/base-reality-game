// Real kit ground and collision proof. No app, database, network or devices
// are required. The in-game walk and drive are in geographic-browser.py.
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {guideIndex} from '../../src/creator/geo-data.js'
import {geographicPlan,partition} from '../../src/creator/geo-plan.js'
import {commonLength,interiorsOverlap} from '../../src/creator/geo-ring.js'
import {terrainContext} from '../../src/creator/geo-context.js'
import {isGroundWay} from '../../src/creator/geo-terrain.js'
import {streetIndex,regionalReference} from '../../src/creator/reference.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {laneFinish,edgeDistance,checkPackage,waterBox,touches} from '../../src/creator/contract.js'
import {local,project,siteFor} from '../../src/creator/site.js'
import {mapNames} from '../../src/creator/geo-labels.js'
import {afloat,shoreTest} from '../../src/play/coast.js'
import {frameFor} from '../../src/malmo/world-grid.js'

const data=name=>JSON.parse(gunzipSync(file('src/'+name+'.gz')))
const atlas=data('creator/registry'),g=guideIndex(data('creator/geographic-guides'))
const source=data('malmo')
source.nearby=streetIndex(source.roads,source.buildings)
source.regionalData={field:file('src/malmo/region-field.gz')}
const name=label=>mapNames.find(v=>v.label===label).ll
async function recipe(p,n='Park',live=[]){
  const area=geographicPlan(atlas,g,live,p).choices[0].site
  const site=siteFor(atlas,JSON.parse(JSON.stringify(area.selection)))
  assert.deepEqual(area.ring,site.ring)
  const map=regionalReference(site,source,515,await terrainContext(site,source,g))
  const coverage={}
  const pkg=nativePlan(site,map,n,coverage)
  let clear
  const result=checkPackage(JSON.parse(JSON.stringify(pkg)),site,false,c=>{clear=c})
  assert(clear)
  const frame=frameFor(site).game
  return {site,pkg,clear,frame,stats:result.stats,play:result.play,coverage}
}

function mouths(part){
  const {site,pkg,clear,frame}=part,at=[]
  for(const [j,lane] of pkg.street.lanes.entries()){
    if(laneFinish(pkg,j)!=='pavement')continue
    for(const p of [lane.slice(0,2),lane.slice(2,4)]){
      if(Math.abs(edgeDistance(site.outline,...p))>.00001||!clear(p))continue
      at.push({ll:project(site.geo,p),world:project(frame,p),width:lane[4]})
    }
  }
  return at
}
const park=await recipe(name('Pildammsparken'),'Pildammsparken')
const next=await recipe([12.98973791,55.58995549],'Park path',[park.site])
assert(commonLength(park.site.ring,next.site.ring)>10)
assert(!interiorsOverlap(park.site.ring,next.site.ring))
const right=mouths(next)
let joined=0
for(const p of mouths(park)){
  const q=right.find(o=>Math.hypot(...o.world.map((x,j)=>x-p.world[j]))<.001)
  if(!q)continue
  assert.deepEqual(p.ll,q.ll)
  assert.equal(p.width,q.width)
  assert(Math.hypot(...q.world.map((x,j)=>x-p.world[j]))<1e-6)
  joined++
}
assert(joined>=2)
console.log('PASS',joined,'park footpaths share exact geographic endpoints, layer, width and accessible collisions on both sides')
const lake=await recipe(name('Pildammarna'),'Pildammarna')
assert.equal(lake.pkg.street.lanes.length+lake.pkg.street.houses.length,0)
const [patch]=lake.pkg.street.patches
assert.deepEqual(patch.ring,lake.site.outline)
assert.equal(patch.surface,'water')
const blocker=waterBox(patch,0)
assert(!touches(blocker,...lake.site.spawn.slice(0,2),.55))
const bank=shoreTest(lake.site,patch.ring,[blocker],patch.holes)
assert(bank.dry(...lake.site.spawn.slice(0,2),.55))
assert(!bank.wet(...lake.site.spawn.slice(0,2),.01))
const boat=lake.play.vehicles.find(v=>v.kind==='jetski')
assert(boat?.access)
assert(afloat(boat.kind,boat.x,boat.z,boat.turn*Math.PI/180,bank.wet))
assert(bank.dry(boat.access.x,boat.access.z,.35))
for(const mutation of [
  p=>p.street.patches[0].holes[0][0][0]+=.001,
  p=>p.street.patches[0].ring[0][1]+=.0001,
  p=>p.street.lanes.push([-9,2,7,2,4]),
  p=>p.objects[0].x+=20
]){
  const broken=structuredClone(lake.pkg)
  mutation(broken)
  assert.throws(()=>checkPackage(broken,lake.site,false))
}
console.log('PASS actual pond, no false streets, dry arrival, reachable berth, hull clearance and rejection of altered water or invalid placement')
const sea=await recipe([12.9275,55.61],'Coast')
assert(sea.pkg.street.patches[0].holes)
const grid=partition(atlas,g)
const contact=grid.around([grid.at([12.9275,55.61])]).find(q=>q.terrain==='water')
assert(contact)
const second=await recipe(contact.origin,'Other side',[sea.site])
const wet=second.pkg.street.patches[0]
assert(commonLength(sea.site.ring,second.site.ring)>10)
assert(!interiorsOverlap(sea.site.ring,second.site.ring))
const shared=sea.site.ring.filter(p=>second.site.ring.some(q=>String(p)===String(q)))
assert(shared.length>=2)
for(const [part,surf] of [[sea,sea.pkg.street.patches[0]],[second,wet]]){
  const a=waterBox(surf,0),b=shoreTest(part.site,surf.ring,[a],surf.holes)
  const p=local(part.site.geo,shared[0].map((x,i)=>(x+shared[1][i])/2))
  const [x,z]=p.map(t=>t*.91)
  assert(touches(a,x,z,.2))
  assert(b.wet(x,z,.2))
  assert(!part.clear([x,z])&&!b.dry(x,z,.2))
}
console.log('PASS contiguous wet edge on adjacent coastal units, water on both sides and no dry walking route')
const obstructions=[{bridge:'yes'},{tunnel:1},{layer:-1},{layer:2},{brunnel:'bridge'},
  {class:'ferry'},{class:'rail'},{subclass:'steps'},{class:'aerialway'}]
const shore=geographicPlan(atlas,g,[],[1.00045,.00042]).choices[0].site
const line={geometry:'street centreline',width:5,points:[[-36,-33],[36,-33]]}
const barriers=[...obstructions.map(tags=>({...line,tags})),{...line,atGrade:false}]
for(const row of barriers)assert(!isGroundWay(row))
assert(isGroundWay({...line,tags:{tunnel:'no',layer:'0'}}))
const vectors=barriers.concat(line,{geometry:'water edge',points:[[-6,-44],[6,-44],[6,-16],[-6,-16]]})
const report={},coast=nativePlan(shore,{lookup:'openfreemap',vectors},'Riverbank',report)
checkPackage(coast,shore,false)
assert.equal(coast.street.lanes.length,0)
assert.equal(coast.street.patches[0].surface,'water')
assert.equal(report.terrain.wetCrossings,1)
assert.equal(report.terrain.excludedGrades,barriers.length)
console.log('PASS unverified grades, ferry, rail and street across water omitted. Dry and wet collision preserved.')
// Simulate the remote placement coordinate system at a pair of surveyed
// matching footpaths, and the actual regional transform on the water.
import {travelSite,travelPoint,waterNetwork,sameWater,neighbourRows,nextNeighbour} from '../../src/creator/geo-travel.js'
import {cityBounds} from '../../src/creator/city-stream.js'
function ground(part,id,frame){
  const site=frame?travelSite(frame,part.site):part.site
  const world=(x,z)=>project(site.game,[x,z])
  const [cx,cz]=world(0,0)
  return {site,place:{id,rev:1,...part.site},world,here:(x,z)=>local(site.game,[x,z]),cx,cz,
    radius:site.selection.size,blocks:(part.pkg.street.patches||[]).filter(q=>q.surface==='water').map(waterBox)}
}
const first=ground(park,'start'),other=ground(next,'joined',first.site)
const edge=mouths(park).find(p=>right.some(q=>String(p.ll)===String(q.ll)))
const seam=travelPoint(first.site,edge.ll)
assert(!cityBounds([first],true).clear(...seam))
const entries=neighbourRows(first,[other.place,{...other.place,id:'invalid',draft:true}])
const loaded=new Map([['start',first]])
assert.equal(entries.length,1)
assert.equal(nextNeighbour(entries,loaded,new Map(),...seam,0).p.id,'joined')
assert(!nextNeighbour(entries,loaded,new Map([['joined',18]]),...seam,1))
assert(!nextNeighbour(entries,loaded,new Map(),0,0,1))
const bound=cityBounds([first,other],true)
assert(bound.clear(...seam))
assert.deepEqual(first.clear(...seam),other.clear(...seam))
other.blocks.push({x:other.here(...seam)[0],z:other.here(...seam)[1],w:.75,d:.75,h:1})
assert(!bound.clear(...seam))
assert(first.carBlocked(...seam,1,0))
assert(!cityBounds([first],true).clear(...seam))
console.log('PASS streaming shortlist, precise joined walk surface, new neighbour wall blocks both directions, unload restores boundary')
function waterPart(part){
  const asset=ground(part,'water')
  const {site}=asset,f=part.frame
  const water=part.pkg.street.patches[0],localWet=shoreTest(site,water.ring,asset.blocks,water.holes).wet
  site.game=f
  const basin={y:-.97,wet:(x,z,r)=>localWet(...asset.here(x,z),r)}
  return {asset,basin,water}
}
const join=waterNetwork(),c1=waterPart(sea),c2=waterPart(second)
const attach=c=>join(c.asset,c.basin,c.water)
const close=attach(c1)
const [a,b]=shared.slice(0,2).map(p=>travelPoint(c1.asset.site,p))
const [u,v]=a.map((x,i)=>(x+b[i])/2)
const angle=Math.atan2(b[0]-a[0],b[1]-a[1])
assert(!c1.basin.wet(u,v,.1))
c2.basin.y=-6
const incompatible=attach(c2)
assert(!sameWater(c1.basin,c2.basin)&&!c1.basin.wet(u,v,.1))
incompatible()
c2.basin.y=c1.basin.y
const leave=attach(c2)
assert(sameWater(c1.basin,c2.basin))
for(const sign of [-1,1])for(let n=-30;n<=30;n++){
  const x=u+Math.cos(angle)*n*.12*sign,z=v-Math.sin(angle)*n*.12*sign
  for(const {basin} of [c1,c2]){
    assert(basin.wet(x,z,.37))
    assert(afloat('jetski',x,z,sign<0?angle+Math.PI:angle,basin.wet))
  }
}
for(const {asset} of [c1,c2])assert(!c1.basin.wet(...asset.world(...asset.site.spawn),.19))
leave()
assert(!sameWater(c1.basin,c2.basin)&&!c1.basin.wet(u,v,.1))
close()
console.log('PASS hull and swimming sweeps both ways across matching water, dry islands retained, late, unloaded and incompatible levels remain closed')
