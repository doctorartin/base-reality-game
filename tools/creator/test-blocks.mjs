import {portable} from './portable.mjs'
// Geometric and door checks for the same selection used by the map, the
// portable kit, the importer and the Worker. No network or player data.
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {gunzipSync as unpack} from 'node:zlib'
import {streetPlan,connectedPlan,combine} from '../../src/creator/blocks.js'
import {siteFor,selectionKey,extensionSelection,edgePin,atCity,project,surveyFrame,blockSelection,intersectsPlace,contractOf} from '../../src/creator/site.js'
import {areaOf,blockIntervals,edgeDistance,checkPackage,starterChecks} from '../../src/creator/contract.js'
import {buildingIndex,buildingAt,doorsAt,walkUps,canBuildInterior} from '../../src/creator/buildings.js'
import {cityEntrances} from '../../src/entrances.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {regionalReference,extractReference} from '../../src/creator/reference.js'
import {makeKit,engines} from '../../src/creator/kit.js'
import {intersect,relation,edges} from '../../src/creator/block-geometry.js'
import {rectLoop,bounds2} from '../../src/creator/contours.js'

const data=name=>JSON.parse(unpack(file('src/'+name+'.gz')))
const atlas=data('creator/registry'),context=data('creator/context')
const pin=[15.3,59.2],at=s=>siteFor(atlas,s)
const vectors=[]
for(const n of [-72,-25,19,57,99]){
  for(const points of [[[n-4,-105],[n+4,105]],[[-110,n],[110,n+7]]])
    vectors.push({geometry:'street centreline',name:'Test',width:6,points})
}
vectors.push({geometry:'street centreline',width:4,points:[[19,23],[0,0]]}) // dead end
vectors.push({geometry:'building outline',points:[[-15,-14],[-7,-14],[-7,6],[-15,6]]})
const ref={vectors,lookup:'regional'}
const plan=streetPlan(atlas,pin,ref),chosen=plan.initial,{site}=chosen
assert.equal(plan.mode,'block')
assert.deepEqual(site.mark,pin)
assert(areaOf(site.outline)>2700&&areaOf(site.outline)<3100)
assert(site.outline.some(([x,z],i,r)=>r.at(i-1)[0]!==x&&r.at(i-1)[1]!==z))
assert.deepEqual(at(JSON.parse(JSON.stringify(site.selection))),site)
const unpacked=nativePlan(site,ref,'Test')
checkPackage(unpacked,site)
const neighbors=plan.options(chosen)
assert.equal(neighbors.length,5)
assert(neighbors.every(q=>!q.remove))
for(const side of ['all','north','east','south','west'])
  assert.equal(plan.step(chosen,{side,remove:true}),undefined)
for(const {next,side,remove} of neighbors){
  assert.equal(areaOf(next.site.outline)>areaOf(site.outline),!remove)
  assert.deepEqual(next.site.mark,pin)
  const restored=plan.step(next,{side,remove:!remove})
  assert.deepEqual(restored.site.selection,site.selection)
  assert.notEqual(selectionKey(site.selection),selectionKey(next.site.selection))
  assert.notDeepEqual(contractOf(site),contractOf(next.site))
  assert.throws(()=>checkPackage(unpacked,next.site))
  checkPackage(nativePlan(next.site,ref,'Expanded'),next.site)
}
assert(!streetPlan(atlas,pin,ref,[site]))
assert.equal(combine([rectLoop([0,0,9,10]),rectLoop([20,0,29,10])]),null)
assert.equal(combine([rectLoop([0,0,9,10]),rectLoop([9,10,19,20])]),null)
assert.equal(combine([[0,0,12,4],[0,8,12,12],[0,4,4,8],[8,4,12,8]].map(rectLoop)),null)
const u=at(blockSelection(pin,[[-22,-22],[22,-22],[22,22],[6,22],[6,5],[-6,5],[-6,22],[-22,22]]))
assert.equal(blockIntervals(u.outline,[-15,15],[15,15]).length,2)
assert(edgeDistance(u.outline,0,15)<0)
const inset=rectLoop([-4,10,4,18]).map(p=>project(u.geo,p))
assert(!intersectsPlace(u,{kind:'area',ring:inset}))
assert(intersectsPlace(u,{kind:'area',ring:rectLoop([7,10,15,18]).map(p=>project(u.geo,p))}))
const bad=nativePlan(u,{vectors:[],lookup:'unavailable'},'Check limits')
checkPackage(bad,u)
bad.objects[0].x=0;bad.objects[0].z=15
assert.throws(()=>checkPackage(bad,u))
for(const block of ['0,0;120,240;-120,240;100,-130','-100,1;-400,1;100,100;100,-100','0,0;0,2;0,6','1,0;999999,0;1,100']){
  assert.throws(()=>at({...site.selection,block}))
}
assert.throws(()=>at({...site.selection,size:120}))
assert.throws(()=>at({...site.selection,another:true}))
assert.throws(()=>at(blockSelection(atlas.cities.malmo.geo[0],rectLoop([-28,-28,28,28]))))
for(const size of [36,60,96,120]){
  const legacy=at({kind:'area',lon:pin[0],lat:pin[1],size})
  assert(!legacy.outline)
  assert.equal(selectionKey(legacy.selection),'area:15.3:59.2:'+size)
}
const sparse=streetPlan(atlas,pin,{lookup:'unavailable',vectors:[]})
assert.equal(sparse.mode,'estimate')
assert(sparse.initial.area>7500)
const fragment=streetPlan(atlas,pin,{vectors:[{geometry:'street centreline',points:[[-7,-1],[9,1]],width:5}]})
assert(fragment.initial.area>3000&&fragment.mode==='estimate')
assert(!fragment.step(fragment.initial,{side:'all',remove:true}))
checkPackage(nativePlan(sparse.initial.site,{lookup:'unavailable',vectors:[]},'Untitled'),sparse.initial.site)
console.log('PASS mapped, angled, connected, reversible blocks, protected land, unknown geometry and historical sites')


// Whole pin block, a bent wing across its north street, a second row
// visible through a gap, and a different block across another mapped path.
const road=(points,width=6,tags)=>({geometry:'street centreline',points,width,tags})
const roof=points=>({geometry:'building outline',points})

// Two narrow shopfronts and a long open gap between them. The gap
// is useful ground except where the map records a real obstacle.
{
  const shops=[roof(rectLoop([-19,-61,-11,-34])),roof(rectLoop([10,-61,18,-34]))]
  const square=road([[-25,-25],[25,-25],[25,25],[-25,25],[-25,-25]])
  const site=(rows=[],places=[])=>streetPlan(atlas,pin,{vectors:[square,...shops,...rows]},places).initial.site
  const gap=[0,-49],plain=site()
  assert(edgeDistance(plain.outline,...gap)>9)
  assert.deepEqual(at(JSON.parse(JSON.stringify(plain.selection))).outline,plain.outline)
  const inset=rectLoop([-5,-58,5,-47])
  const prior={kind:'area',ring:inset.map(p=>project(plain.geo,p))}
  assert(intersectsPlace(plain,prior))
  const protectedSite=site([],[prior])
  assert(!intersectsPlace(protectedSite,prior))
  for(const s of [protectedSite,site([roof(inset)]),site([{geometry:'park',points:inset}]),
    site([{geometry:'waterway',points:[[0,-66],[0,-39]]}])]){
    assert(edgeDistance(s.outline,...gap)<0)
    for(const shop of shops)assert(shop.points.every(p=>edgeDistance(s.outline,...p)>.1))
  }
}
console.log('PASS straight shop row, reversible block encoding, protected water, park, rear house and existing claim')
const roofRows=[
  roof(rectLoop([-9,2,7,10])),
  roof([[-27,-35],[-13,-34],[-12,-41],[-15,-47],[-23,-48],[-26,-45],[-28,-40]]),
  roof(rectLoop([10,-45,27,-35])),
  roof(rectLoop([-7,-68,7,-54])),
  roof(rectLoop([33,-14,44,0])),
  roof(rectLoop([48,-15,64,3])),
  roof(rectLoop([-20,34,8,51])),
  roof(rectLoop([-49,-12,-36,18])),
  roof(rectLoop([34,16,50,21]))
]
const blockRows=[road([[-29,-26],[26,-26],[26,27],[-29,27],[-29,-26]]),
  road([[30,4],[30,40]],3,{class:'path'}),...roofRows]
const street=streetPlan(atlas,pin,{vectors:blockRows,lookup:'regional'})
assert.equal(street.mode,'block')
const surveyed=street.initial.site.outline
for(const [i,row] of roofRows.entries()){
  const inRow=[0,1,2,4,6,7].includes(i)
  for(const p of row.points)assert(inRow?edgeDistance(surveyed,...p)>.1:edgeDistance(surveyed,...p)<0,'incorrect frontage '+i+' '+p)
  assert.equal(!!intersect(surveyed,row.points).length,inRow)
}
assert(edgeDistance(surveyed,28,-19)>0&&edgeDistance(surveyed,0,-28)>0)
assert(!street.step(street.initial,{side:'north',remove:true}))

// Angled streets, separate parallel paths and a wide overhanging wing.
// The opposite frontage belongs to the pin, the address behind it does not.
const odd=[road([[-25,-25],[18,-25],[28,-11],[29,14],[13,24],[-17,21],[-25,3],[-25,-25]]),
  road([[33,-8],[33,18]],3,{class:'path'}),
  roof([[26,-33],[31,-36],[40,-32],[44,-22],[33,-26]]),
  roof([[-18,25],[-7,23],[6,33],[-14,34],[-20,31]]),
  roof(rectLoop([-46,-15,-33,-2])),roof(rectLoop([34,1,44,8])),
  road([[-58,19],[-26,19],[-26,64]],2.6,{class:'path'}),
  roof(rectLoop([-45,24,-33,54]))]
const oddSite=streetPlan(atlas,pin,{vectors:odd})
assert.equal(oddSite.mode,'block')
assert(edgeDistance(oddSite.initial.site.outline,35,3)<0)
assert(edgeDistance(oddSite.initial.site.outline,37,-31)>0)
assert(edgeDistance(oddSite.initial.site.outline,-9,29)>.9)
assert(edgeDistance(oddSite.initial.site.outline,-39,-7)>0)
assert(edgeDistance(oddSite.initial.site.outline,-40,26)<0)
const land=points=>({geometry:'land use',points,tags:{class:'farmland'}})
const rural=streetPlan(atlas,pin,{vectors:[land([[-47,-64],[25,-50],[25,32],[-18,61],[-40,29]]),
  land([[25,-50],[85,-37],[87,14],[25,32]])]})
assert.equal(rural.mode,'land')
assert(edgeDistance(rural.initial.site.outline,31,9)<0)
const added=rural.step(rural.initial,{side:'east',remove:false})
assert(added&&edgeDistance(added.site.outline,31,9)>0)
assert.deepEqual(rural.step(added,{side:'east',remove:true}).site.selection,rural.initial.site.selection)
const open=streetPlan(atlas,pin,{vectors:[road([[-60,-3],[74,4]]),
  roof(rectLoop([-13,-32,7,-13])),roof(rectLoop([2,10,19,21]))]})
assert.equal(open.mode,'frontage')
assert.equal(open.initial.inside.length,2)
assert(edgeDistance(open.initial.site.outline,0,-24)>0)
const forest=streetPlan(atlas,pin,{vectors:[{geometry:'park',points:[[-55,-41],[46,-48],[52,37],[-48,55]]}]})
assert.equal(forest.mode,'land')
assert.equal(forest.controls(forest.initial).length,0)
console.log('PASS no cuts through wings, opposite fronts, paths and rural parcels')

const model={atlas,buildings:buildingIndex(atlas,context),openKeys:new Set()}
const {byDoor}=model.buildings
const main=byDoor.get('malmo-c.skeppsbron.01'),tower=byDoor.get('mma.449376.-143221.-47525')
for(const d of byDoor.values()){
  assert(d.house&&d.house.doors.includes(d),d.selection.key)
  assert(canBuildInterior({slot:d.selection.key}),d.selection.key)
  model.openKeys.add(selectionKey(d.selection))
}
// In particular, keep the exact float-derived slot on the old quay.
// Rounding an anchor would address a different, unregistered door.
for(const door of cityEntrances()){
  assert(canBuildInterior(door))
  const site=at(byDoor.get(door.slot).selection)
  assert.equal(site.entry.slot,door.slot)
  assert(Math.hypot(site.entry.x-door.x,site.entry.z-door.z)<.001)
}
assert(!canBuildInterior({slot:'place.0.0.1.1',placeRoof:()=>null}))
assert(!canBuildInterior({slot:main.selection.key,district:{covered:true}}))
const stockPin=[18.0442158,59.3270424],stock=buildingAt(model,'stockholm',stockPin)
assert.equal(stock.id,1544)
assert.equal(doorsAt(model,stock,stockPin)[0].selection.key,'facade.stockholm-1ecu8c8')
for(const city of ['malmo','stockholm']){
  const generated=model.buildings.cities[city].filter(q=>q.doors.some(d=>d.selection.key.startsWith('facade.')))
  assert(generated.length>(city==='stockholm'?5000:15))
  for(const h of generated){
    assert.equal(h.doors.length,1)
    const door=h.doors[0],slot=at(door.selection)
    assert.equal(slot.entry.slot,door.selection.key)
    assert(Math.abs(edgeDistance(h.rings[0],...door.data.slice(1,3)))<.003)
    assert(Math.abs(Math.hypot(slot.entry.nx,slot.entry.nz)-1)<.0001)
    assert(edgeDistance(atlas.cities[city].outline,...door.data.slice(1,3))>=0)
  }
  assert.throws(()=>at({...generated[0].doors[0].selection,key:'facade.'+city+'-unknown'}))
}
assert.notEqual(main.house,tower.house)
assert(doorsAt(model,main.house,main.ll).length>1)
assert.equal(doorsAt(model,null,main.ll).length,0)
assert(doorsAt(model,tower.house,tower.ll).every(d=>d.house===tower.house))
assert(walkUps(model,'malmo',tower.ll,tower.house).spots.every(row=>row.every(Number.isFinite)))
model.openKeys.delete(selectionKey(main.selection))
assert(!doorsAt(model,main.house,main.ll).includes(main))
const stub={city:'malmo',box:[-3,-3,3,3],rings:[rectLoop([-3,-3,3,3]),rectLoop([-1,-1,1,1])]}
const inside=p=>buildingAt({...model,buildings:{cities:{malmo:[stub]}}},'malmo',project(atlas.cities.malmo.geo,p))
assert.equal(inside([0,0]),undefined) // courtyard
assert.equal(inside([2,0]),stub)
assert.equal(inside([4,0]),undefined)
for(const [city,c] of Object.entries(atlas.cities)){
  const key=Object.keys(c.extensions)[0],site=at({kind:'extension',city,key})
  // Old uploads keep their exact site. New edge picks include a whole
  // block and preserve the original mouth even on a rotated street.
  const legacy=at({...site.selection,depth:24})
  assert.deepEqual(legacy.joins,site.joins)
  assert.deepEqual(legacy.ring.slice(2),site.ring.slice(2))
  assert.throws(()=>at({...site.selection,depth:25}))
  checkPackage(nativePlan(legacy,{},'Continuation'),legacy)
  const map={vectors:[],lookup:'unavailable'}
  const edge=connectedPlan(atlas,site,map,[])
  const next=edge.initial.site
  assert(areaOf(next.outline)>5000)
  assert.deepEqual(next.mark,edgePin(site))
  assert.deepEqual(next.joins,site.joins)
  assert.deepEqual(next,at(JSON.parse(JSON.stringify(next.selection))))
  assert(!atCity(atlas,next.mark))
  assert(!edge.step(edge.initial,{side:'all',remove:true}))
  assert.throws(()=>at(extensionSelection(site,next.outline.map(([x,z])=>[x,z===0?2:z]))))
  assert.throws(()=>at(extensionSelection(site,next.outline.map(([x,z])=>[z===0?x-.2:x,z]))))
  assert(!connectedPlan(atlas,site,map,[next]))
  checkPackage(nativePlan(next,edge.map,'Street end'),next,false)
}
console.log('PASS',byDoor.size,'door assignments, actual entrances, courtyard exclusion and both surveyed edges')

const {roads,buildings,land:shore}=data('malmo')
const region={nearby:()=>[...roads,...buildings],land:shore}
{
  const end=at({kind:'extension',city:'malmo',key:'22'})
  const map=regionalReference(surveyFrame(edgePin(end)),region,515)
  const plan=connectedPlan(atlas,end,map,[])
  const {site}=plan.initial
  assert.equal(end.label,'Erik Dahlbergsgatan')
  assert.deepEqual(end.joins,site.joins)
  assert.deepEqual(site,at(JSON.parse(JSON.stringify(site.selection))))
  assert(!atCity(atlas,site.mark))
  assert(areaOf(site.outline)>5000&&plan.initial.inside.length)
  for(const q of plan.map.vectors.filter(v=>v.geometry==='building outline')){
    const ring=q.points
    assert.notEqual(relation(site.outline,{ring,edges:edges(ring),box:bounds2(ring)}),1)
  }
  const claim=nativePlan(site,plan.map,end.label)
  checkPackage(claim,site,false)
  assert(claim.street.houses.length&&claim.street.lanes.length>1)
  assert(!connectedPlan(atlas,end,map,[site]))
  console.log('PASS real connected block, checked join and protected existing claim')
}
// Real closed blocks outside the existing playable city, sampled from
// the same licensed streets that the signed-out map uses.
const mariedal=[12.98312,55.591492]
for(const pin of [mariedal,[13.0057584,55.5857225],[13.0164886,55.5953431],[12.9904427,55.5686226]]){
  const map=regionalReference(surveyFrame(pin),region,515)
  const plan=streetPlan(atlas,pin,map)
  assert.equal(plan.mode,'block')
  const {site}=plan.initial
  assert(site.outline.length>4)
  assert.deepEqual(site.mark,pin)
  const stats={}
  const work=nativePlan(site,map,plan.name,stats)
  checkPackage(work,site)
  if(pin===mariedal){
    assert.equal(plan.name,'Mariedalsvägen')
    assert(areaOf(site.outline)>28000&&areaOf(site.outline)<44000)
    assert.equal(stats.sourceOutlines,19)
    assert.equal(stats.sourceOutlines,stats.modeledOutlines)
    assert.equal(stats.omittedSegments,0)
    // The true western courtyard and the diagonal east frontage are
    // parts of continuous roofs, not permission to start new rows.
    for(const p of [[-111,-42],[51,-11],[85,-37],[-79,-34],[2,-98],[11,77],[-87,9]])
      assert(edgeDistance(site.outline,...p)>0,'missing '+p)
    for(const p of [[-36,-115],[129,35],[-22,93],[-176,81]])
      assert(edgeDistance(site.outline,...p)<0,'unexpected second row '+p)
    assert(work.objects.some(o=>o.mesh==='br/car@1')&&work.street.houses.some(h=>h.entry))
    // Trying a new fitting in the kit can reuse a flood fill. Removing
    // walls must recompute the grid just like the independent importer.
    const trial=starterChecks(site),before=trial(work).stats.walkable
    const open=structuredClone(work)
    open.street.houses=[]
    delete open.street.decks
    const after=trial(open).stats.walkable
    assert(after>before)
    assert.equal(after,checkPackage(open,site,false).stats.walkable)
    assert.equal(trial(work).stats.walkable,before)
  }
  const adjacent=plan.options(plan.initial)
  assert(adjacent.length>0)
  for(const {next,side,remove} of adjacent){
    assert.deepEqual(plan.step(next,{side,remove:!remove}).site.selection,site.selection)
    assert.equal(next.area>plan.initial.area,!remove)
    assert.deepEqual(next.site.mark,pin)
    for(const [i,row] of map.vectors.entries())if(row.geometry==='building outline'){
      const ring=row.points,where=relation(next.site.outline,{ring,edges:edges(ring),box:bounds2(ring)})
      assert(where!==1&&next.inside.includes(i)===(where===2),plan.name+' cut roof '+i)
    }
    if(pin===mariedal)assert(next.inside.length>plan.initial.inside.length,side+' added just a short road stub')
    if(side==='all'&&pin===mariedal){
      const cover={}
      checkPackage(nativePlan(next.site,map,plan.name,cover),next.site)
      assert(cover.sourceOutlines>=35)
      assert.equal(cover.modeledOutlines,cover.sourceOutlines)
    }
  }
  console.log('PASS real block',plan.name,site.outline.length,'corners,',adjacent.length,'reversible additions')
}
const extracts=data('city-maps')
const core={source:portable,license:file('LICENSE','utf8')}
for(const ll of [[12.9229224,55.5602497],[15.610208,48.4115089]]){
  const at=surveyFrame(ll)
  const map=ll[0]<13?regionalReference(at,{nearby:()=>[...roads,...buildings]},410):extractReference(at,extracts,410)
  const plan=streetPlan(atlas,ll,map)
  assert(plan.options(plan.initial).length)
  const site=plan.initial.site,work=nativePlan(site,map,plan.name)
  const area=areaOf(site.outline)
  assert(area>10000&&area<50000)
  if(ll[0]<13){
    // Gaps in the first row reveal a second, separate row facing Askallén.
    // The near row must be whole, and the far row must stay out.
    for(const p of [[-15,-16],[18,-17],[19,12]])assert(edgeDistance(site.outline,...p)>0)
    for(const p of [[49,-3],[50,-25],[48,25],[57,-53]])assert(edgeDistance(site.outline,...p)<0)
  }
  assert(work.street.lanes.length>0&&work.street.houses.length>0)
  assert.deepEqual(site.mark,ll)
  checkPackage(work,site)
  const zip=makeKit({site,atlas,core,map,engine:engines[0],name:plan.name,deadline:'22:30'})
  assert(zip.length>10000)
  console.log('PASS',plan.name,Math.round(area),'m² aligned street section, mapped fronts and kit')
}
