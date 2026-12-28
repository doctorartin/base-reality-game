import assert from 'node:assert/strict'
import {streetNetwork} from '../../src/creator/street-network.js'
import {relation} from '../../src/creator/block-geometry.js'
import {boundFronts} from '../../src/creator/frontage.js'
import {streetPlan} from '../../src/creator/blocks.js'
import {cityLimits,growsAround,helsinkiReference,cityBlocks,cityDistricts,proposeCity,sharedEdges,verifyPlan} from '../../src/creator/city-plan.js'
import {surveyFrame,project,contains,local,blockSelection} from '../../src/creator/site.js'
import {areaOf} from '../../src/creator/contract.js'

const atlas={cities:{}},city={id:'658225',name:'Helsinki',ll:[24.93545,60.16952]}
const {plan,maps,sites,stats,ring}=await proposeCity(atlas,city)
assert.equal(plan.chunks.length,5)
assert.equal(stats.area,Math.round(sites.reduce((n,s)=>n+areaOf(s.outline),0)))
assert.ok(stats.area>330000&&stats.area<360000&&stats.streets>=30&&stats.buildings>=80&&stats.hours>=10)
assert.ok(maps.every(m=>m.license.includes('ODbL')&&m.vectors.length>30))
assert.ok(contains(ring,[24.9416,60.1715])) // Helsinki Central
assert.ok(contains(ring,[24.9477,60.1674])) // Esplanadi
for(const name of ['Helsingin päärautatieasema','Pohjoisesplanadi','Esplanadinpuisto'])
  assert.ok(maps.some(m=>m.vectors.some(v=>v.tags.name===name)))
for(const s of sites)assert.ok(sites.some(t=>s!==t&&sharedEdges(s,t).length))
const compact=await proposeCity(atlas,city,{adjust:-1})
assert.deepEqual(cityLimits(city.id,plan),[-1,1])
assert.equal(verifyPlan(atlas,compact.plan).sites.length,4)
for(const pin of [[24.9416,60.1715],[24.9477,60.1674]])assert(contains(compact.ring,pin))
const larger=await proposeCity(atlas,city,{adjust:1})
assert(growsAround({sites,stats},compact)&&growsAround(larger,{sites,stats}))
assert(!growsAround(compact,{sites,stats}))
assert(compact.stats.hours<stats.hours&&stats.hours<larger.stats.hours)
assert.ok(larger.stats.area>stats.area)
for(const [i,s] of larger.sites.entries()){
  const lots=streetNetwork(larger.maps[i],s.geo).lots
  assert.ok(lots.length&&!lots.some(l=>relation(s.outline,l)===1),'No split roof on chunk '+i)
}
assert.deepEqual(larger.plan.chunks.slice(0,5),plan.chunks)
assert.deepEqual(verifyPlan(atlas,JSON.parse(JSON.stringify(plan))).sites,sites)
const districts=cityDistricts(city)
assert.equal(districts.length,2)
for(const d of districts){
  const district=await proposeCity(atlas,city,{scale:'district',district:d.id})
  assert.equal(district.custom,false)
  assert.deepEqual(cityLimits(city.id,{scale:'district',district:d.id}),[0,0])
  assert.ok(district.stats.area<stats.area&&district.plan.name===d.name)
}
for(const adjust of [-1,0,1]){
  const p=await proposeCity(atlas,city,{scale:'district',point:[24.944,60.1688],adjust})
  assert.ok(p.custom&&contains(p.ring,[24.944,60.1688]))
  assert.equal(p.plan.chunks.length,2+adjust)
}
assert.throws(()=>verifyPlan(atlas,{...plan,chunks:plan.chunks.slice(0,4)}),/complete Helsinki/)
const pin=[24.944,60.1688],reference=helsinkiReference(surveyFrame(pin))
const block=streetPlan(atlas,pin,reference,[])
assert.ok(block.mode==='block'&&block.initial.area>20000&&block.initial.area<stats.area)
assert.equal(helsinkiReference(surveyFrame([12,58])),null)
const central=[24.945,60.17],source=helsinkiReference(surveyFrame(central))
assert.ok(cityBlocks(source,central,'centre').length>=2)

const [a,b]=plan.chunks
const check=chunks=>verifyPlan(atlas,{...plan,cityId:'1234',chunks})
assert.throws(()=>check([a,b,a]),/overlap/)
assert.throws(()=>check([a,{...a,lon:a.lon+.0002}]),/overlap/)
assert.throws(()=>check([a,{...b,lon:b.lon+.01}]),/shared street/)
assert.throws(()=>check([a]),/connected selection/)

// A network outside the bundled survey exercises the general growth algorithm.
// The same street graph produces different connected plans at each scale.
const origin=[-3.1,45],geo=surveyFrame(origin).geo,vectors=[]
for(let i=-400;i<=400;i+=100){
  for(const path of [[[i,-400],[i,400]],[[-400,i],[400,i]]])
    vectors.push({geometry:'street centreline',tags:{class:'residential'},lonLat:path.map(p=>project(geo,p))})
  for(let j=-400;j<400;j+=100)vectors.push({geometry:'building outline',tags:{},
    lonLat:[[i+12,j+15],[i+64,j+15],[i+64,j+74],[i+12,j+74]].map(p=>project(geo,p))})
}
for(const scale of ['centre','district']){
  let previous=0
  for(const adjust of [-1,0,1]){
    const chunks=cityBlocks({vectors},origin,scale,adjust)
    const result=verifyPlan(atlas,{chunks,scale,cityId:'1234',name:'Survey'})
    const area=result.sites.reduce((n,s)=>n+areaOf(s.outline),0)
    assert.ok(area>previous)
    previous=area
  }
  assert.throws(()=>cityBlocks({vectors:[]},origin,scale),/No more connected blocks/)
}
const path=row=>row.lonLat.map(p=>local(geo,p))
const extract={row:['town',null,null,...origin],mx:111320*Math.cos(Math.PI/4),water:[],
  roads:vectors.filter(v=>v.geometry==='street centreline').map((v,i)=>['Street '+i,path(v)]),
  lots:vectors.filter(v=>v.geometry==='building outline').map(path)}
const town=await proposeCity(atlas,{id:'1234',name:'Town',ll:origin},{},{town:extract})
const smallTown=await proposeCity(atlas,{id:'1234',name:'Town',ll:origin},{adjust:-1},{town:extract})
const largeTown=await proposeCity(atlas,{id:'1234',name:'Town',ll:origin},{adjust:1},{town:extract})
assert(growsAround(town,smallTown)&&growsAround(largeTown,town))
assert(!growsAround(larger,smallTown),'A larger area elsewhere is not an expansion')
assert.ok(town.maps.every(m=>m.lookup==='local')&&town.stats.streets>=4&&town.stats.buildings>=10)
console.log('City plans passed. Helsinki centre',stats)

// Ragged shopfronts and a long street-width cut on a shared edge.
// The deep, broad southern inlet represents a real change of block.
// This is a geometry fixture, not a substitute for a particular city's map.
{
  const west=[[-210,-130],[-117,-130],[-117,-96],[-104,-96],[-104,-130],
    [-88,-130],[-88,-85],[-71,-85],[-71,-116],[-45,-116],[-45,-130],
    [-6,-130],[-6,-59],[0,-59],[0,130],[-210,130]]
  const east=[[0,-59],[6,-59],[6,-130],[220,-130],[220,130],
    [170,130],[170,40],[77,40],[77,130],[0,130]]
  for(const angle of [0,.48]){
    const rotate=([x,z])=>[x*Math.cos(angle)-z*Math.sin(angle),x*Math.sin(angle)+z*Math.cos(angle)]
    const paths=[west,east].map(r=>r.map(p=>rotate(p).map(n=>Math.round(n*10)/10)))
    const net=streetNetwork({vectors:[]},geo),tidy=boundFronts(net,paths,52)
    const chunks=tidy.map((r,i)=>{
      const centre=rotate([i?100:-100,0])
      return blockSelection(project(geo,centre),r.map(p=>p.map((v,k)=>v-centre[k])))
    })
    const {sites}=check(JSON.parse(JSON.stringify(chunks)))
    const owns=p=>sites.filter(s=>contains(s.ring,project(geo,rotate(p)))).length
    for(const point of [[-111,-109],[-80,-99],[-4,-104],[4,-104],[80,0],[-60,90]])
      assert.equal(owns(point),1,'A short recess must be in exactly one playable chunk '+point)
    assert.equal(owns([108,97]),0,'Keep the broad inlet')
    assert(sharedEdges(...sites).length>0)
    const total=tidy.reduce((n,r)=>n+areaOf(r),0)
    assert(total>paths.reduce((n,r)=>n+areaOf(r),0))
    assert.deepEqual(tidy,boundFronts(net,paths,52),'A repeat tap must get the same boundary')
  }
}
console.log('PASS jagged building rows, oblique gaps across two sections, broad inlet and exact city-plan round trip')
