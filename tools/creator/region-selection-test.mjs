import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {streetSite,streetOptions,streetReference,streetDraft} from '../../src/creator/region-plan.js'
import {siteFor,selectionKey,intersectsPlace} from '../../src/creator/site.js'
import {areaOf} from '../../src/creator/contract.js'
import {reviewStreet} from '../../src/creator/quality.js'
import {bounds2} from '../../src/creator/contours.js'
import {relation} from '../../src/creator/block-geometry.js'
import {canBuildInterior} from '../../src/creator/buildings.js'
const atlas=JSON.parse(gunzipSync(file('src/creator/registry.gz')))
const db=JSON.parse(file('src/malmo/region-fronts.json'))
const open=()=>true
const mid=link=>link[0].map((p,i)=>(p+link.at(-1)[i])/2)
const matches=[]
for(const o of db.offers){
  const c=streetSite(atlas,o),site=c.site
  const ref=streetReference({lookup:'regional',source:'Map'},c)
  const rows=ref.vectors
  assert.equal(rows.length,o.houses.length)
  assert.deepEqual(siteFor(atlas,JSON.parse(JSON.stringify(site.selection))),site)
  assert.equal(selectionKey(site.selection),c.key)
  for(const block of ref.streetArea.blocks){
    assert.equal(block.sides.length,2)
    for(const side of block.sides){
      assert(side.length)
      assert(side.every(id=>rows.some(r=>r.id===id)))
    }
  }
  for(const house of rows){
    const ring=house.points,box=bounds2(ring),edges=ring.map((q,i)=>[q,ring[(i+1)%ring.length]])
    assert.equal(relation(site.outline,{ring,edges,box}),2)
    assert(house.holes.length===db.roofs[house.id].length-1)
    assert(!canBuildInterior({footprint:house.id}), 'A footprint cannot open an interior')
  }
  assert(c.area===areaOf(site.outline))
  const checked={package:{format:3,objects:[],street:{version:3,houses:[],lanes:[]}},stats:{triangles:0,parts:0,bytes:0}}
  const report=reviewStreet(checked,site,ref)
  for(const code of ['frontage.missing','street.sides','street.junction'])assert(report.tasks.some(q=>q.code===code),code)
  checked.package.street.houses=rows.map(({points,holes})=>({ring:points,holes}))
  checked.package.street.lanes=ref.streetArea.blocks.flatMap(q=>q.points.slice(1).map((p,i)=>[...q.points[i],...p,q.width]))
  const fixed=reviewStreet(checked,site,ref)
  assert(!fixed.tasks.some(t=>/^(frontage|street)\./.test(t.code)),JSON.stringify(fixed.tasks))
  matches.push(c.key)
}
assert.equal(matches.length,10)
assert.equal(new Set(matches).size,matches.length)
for(const [i,{link}] of db.links.entries()){
  const pos=mid(link)
  const a=streetOptions(atlas,[],pos,open)
  assert.equal(a.choices.length,db.links.length)
  assert.equal(a.choices[0].offer.start,i)
  assert.deepEqual(streetOptions(atlas,[],pos,()=>false),null)
  for(const [j,c] of a.choices.entries()){
    if(!j)continue
    const before=a.choices[j-1]
    assert(c.area>before.area&&c.offer.count===before.offer.count+1)
    assert(before.offer.houses.every(id=>c.offer.houses.includes(id)))
  }
  const adjacent=a.choices[0].site
  const alt=streetOptions(atlas,[adjacent],pos,open)
  if(alt){
    assert(alt.alternate)
    assert(alt.choices.every(c=>!intersectsPlace(c.site,adjacent)))
  }
  assert.equal(streetOptions(atlas,[a.choices.at(-1).site],pos,open),null)
}
for(const {link} of db.links.slice(1)){
  const a=streetOptions(atlas,[],link[0],open)
  assert(a?.choices[0].section[0].sides.every(list=>list.length))
}
assert(!streetOptions(atlas,[],[0,0],open))
console.log('PASS',matches.length,'street envelopes with both sides, courtyards, exact block metadata, resize, adjacent ownership and no ghost slots')

const local=streetOptions(atlas,[],mid(db.links[1].link),open).choices
const larger={name:'Street',selection:local[1].site.selection,kit:true}
const other={name:'Street',selection:streetSite(atlas,db.offers.find(o=>o.count===1&&o.start===3)).site.selection,kit:true}
assert.equal(streetDraft(local,[other]),undefined)
for(const field of ['stale','error','shared','room','legacy','missingPart','pending'])
  assert.equal(streetDraft(local,[{...larger,[field]:true}]),undefined)
assert.deepEqual(streetDraft(local,[other,larger]),{row:larger,index:1})
console.log('PASS existing resized ZIP recovered by exact area, unrelated same label ignored')

// Test each issued size against the real starter contract. A road may
// have two complete faces yet too little connected space to reach a door.
// No remote tiles, assigned claims, application credentials or guest state.
const {registerRegionalMap,streetIndex}=await import('../../src/creator/reference.js')
const {collectMap,kitFiles,engines}=await import('../../src/creator/kit.js')
const {roadEntries}=await import('../../src/creator/region-guide.js')
const city=JSON.parse(gunzipSync(file('src/malmo.gz')))
const travel=JSON.parse(gunzipSync(file('src/malmo/region-field.gz')))
const drives=JSON.parse(file('src/malmo/trip-fronts.json'))
// A divided road with the same opposite buildings at the intermediate
// turn should not yield multiple conflicting wall-to-wall selections.
const paired=drives.offers.filter(o=>o.count===1).map(o=>[drives.links[o.start].name,...o.houses].join('/'))
assert.equal(new Set(paired).size,paired.length)
registerRegionalMap({...city,nearby:streetIndex(city.roads,city.buildings)})
for(const source of [db,drives]){
 for(const offer of source.offers){
  const choice=streetSite(atlas,offer,source),{site}=choice
  const ref=streetReference(await collectMap(site,atlas,null,[],[],[]),choice)
  assert.equal(ref.lookup,'regional')
  assert(ref.streetArea.blocks.every(row=>row.sides.every(ids=>ids.every(id=>ref.vectors.some(b=>b.id===id)))))
  const files=kitFiles({site,atlas,core:{},map:ref,engine:engines[0],name:choice.section[0].name+' · Malmö',
    deadline:'Test only',scope:{mode:'street'}},true)
  assert.deepEqual(JSON.parse(files['site.json']).ring,site.ring)
  assert.deepEqual(JSON.parse(files['work.json']).selection,site.selection)
  assert.deepEqual(JSON.parse(files['map.json']).streetArea,ref.streetArea)
  assert(roadEntries(site,city.roads,travel.wayRows).length>=2)
 }
}
console.log('PASS actual street kit preflight, complete frontages and at-grade reference crossings for',db.offers.length+drives.offers.length,'sizes')
