import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cityIndex} from '../../src/creator/city-index.js'
import {estimatedCity,proposeCity,growsAround} from '../../src/creator/city-plan.js'
import {centreOutline} from '../../src/creator/centre-outline.js'
import {mDist,contains,project} from '../../src/creator/site.js'
import {checkCityPackage} from '../../src/creator/city-contract.js'

const atlas={cities:{}}
const cities=await cityIndex({cityIndex:readFileSync('src/creator/cities.gz','base64')})
const lookup=name=>cities.find(c=>c.name===name)
const short=['Copenhagen','Utrecht','Reykjavík','Quito','London','Tokyo','Porto','Accra','Cape Town','Sydney','Kolkata']
const all=process.argv.includes('--all')
const sample=all?cities:short.map(lookup)
const issue=[]
for(const city of sample){
  try{
    assert.equal(city.outline.length,20)
    let previous
    const hel=city.id==='658225'
    for(const adjust of hel?[-1,0,1]:[-1,0,1,2]){
      const p=hel?await proposeCity(atlas,city,{adjust}):estimatedCity(atlas,city,{adjust})
      if(!hel){
        assert(p.estimated&&p.maps.every(m=>m.guide.cityId===city.id&&m.vectors.length===0))
        assert.deepEqual(p.source.guide.outline,p.ring)
        assert.equal(p.stats.buildings,0)
      }
      // Same centre-distance conditions as the publish endpoint.
      assert(p.sites.some(s=>mDist(s.mark,city.ll)<800)&&p.sites.every(s=>mDist(s.mark,city.ll)<1800))
      assert(p.stats.area>=90000&&p.stats.hours>=10)
      if(previous)assert(growsAround(p,previous),'Reversed or shifted increment '+adjust)
      previous=p
    }
  }catch(e){issue.push([city?.name,city?.id,e.message])}
}
assert.equal(issue.length,0,JSON.stringify(issue.slice(0,8)))
console.log('PASS',sample.length,'city centres, all sizes connected, nested, in range and valid')
const u=lookup('Utrecht')
const saved=globalThis.fetch
let calls=0
try{
  globalThis.fetch=async()=>{calls++;throw Error('offline')}
  const p=await proposeCity(atlas,u)
  assert(p.estimated&&contains(p.ring,u.ll))
  const larger=await proposeCity(atlas,u,{adjust:1},{},p)
  assert(growsAround(larger,p))
  assert.equal(calls,1)
  assert.throws(()=>checkCityPackage({format:'base-reality.city/1',name:p.plan.name,plan:p.plan,chunks:[]},atlas))
  const d=await proposeCity(atlas,u,{scale:'district',point:u.ll})
  assert(d.estimated&&d.custom&&contains(d.ring,u.ll)&&d.stats.area<p.stats.area)
  console.log('PASS estimated city and custom district without a network, no repeat requests on resize, blank submission rejected')
}finally{globalThis.fetch=saved}

const c=lookup('Copenhagen')
const rough=centreOutline(c)
const {geo,parts}=rough
const origin=parts[0][0],corner=parts[0][1]
const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2)
const building=(point,id)=>({geometry:'building outline',id,lonLat:[[-5,-8],[5,-8],[5,8],[-5,8]].map(([x,y])=>project(geo,[point[0]+x,point[1]+y]))})
const roofs=[building(mid(origin,corner),'seam'),building(mid(parts[0][2],parts[0][3]),'edge')]
const partial=estimatedCity(atlas,c,{},{
  source:'partial fixture',license:'test',vectors:roofs
})
assert.equal(partial.stats.buildings,2)
assert.equal(partial.stats.streets,0)
assert(partial.estimated&&partial.maps.some(m=>m.vectors.length))
for(const row of roofs){
  const owners=partial.sites.filter(site=>row.lonLat.every(ll=>contains(site.ring,ll)))
  assert.equal(owners.length,1,row.id+' should lie wholly in a single chunk')
}
console.log('PASS partial map details, both buildings kept whole at the outside and shared edges')
