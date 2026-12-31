import './headless.mjs'
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const {nearSurveyedStreet}=await import('../../src/creator/region-plan.js')
const {Group,MeshBasicMaterial}=await import('three')
const {load}=await import('../../src/malmo/data.js')
const {navigation}=await import('../../src/malmo/navigation.js')
const {segmentIndex,kerbSigns,hardscape}=await import('../../src/malmo/paving.js')
const {collectSights}=await import('../../src/malmo/sights.js')
const {populate}=await import('../../src/malmo/furniture.js')
const {edge,xz,es}=await import('../../src/malmo/places.js')
const {registerField,outerMargin,unbuiltStreet,travelEdge}=await import('../../src/malmo/region-boundary.js')
const {vehicleMargin}=await import('../../src/playable.js')
const {makeField}=await import('../../src/malmo/field.js')
const {driveOrigin}=await import('../../src/malmo/street-test.js')
const atlas=JSON.parse(gunzipSync(file('src/malmo.gz')))
const data=await load(),nav=navigation(data),roads=segmentIndex(data),mats={letter(){return [0,0,1,1]}}
mats.ink=mats.glass=mats.leaf=mats.label=new MeshBasicMaterial()
kerbSigns(mats)
hardscape(new Group(),data,mats,nav,roads)
collectSights(data,nav)
populate(data,nav,roads,mats)
const refs=nav.objects.length,group=new Group(),dispose=g=>{
 g.userData.detach?.()
 g.removeFromParent()
 for(const mesh of g.children)mesh.geometry.dispose()
}
const field=await makeField({atlas,group,mats,nav,dispose})
// Fault during registration of a live cell must expose neither a hole
// in the low-detail mesh nor a partial set of authored collisions.
{
 const e=1269.7,s=-330.3
 field.update(e,s,true)
 const cut=[[e-16,s-24],[e+16,s-24],[e+16,s+24],[e-16,s+24]]
 field.check(cut)
 const nodes=[...group.children],attach=nav.mountFootprints,put=nav.mountPlace
 let probes=0,steps=0
 nav.mountPlace=probe=>{probes++;const drop=put(probe);return ()=>{probes--;drop()}}
 nav.mountFootprints=items=>{
   if(++steps===2)throw Error('test refused collider')
   return attach(items)
 }
 assert.throws(()=>field.link(cut,()=>null),/test refused collider/)
 assert.equal(probes,0)
 assert(nodes.length===group.children.length&&nodes.every(c=>c.parent===group))
 nav.mountFootprints=attach
 const release=field.link(cut,()=>null)
 assert.equal(probes,1)
 release()
 assert.equal(probes,0)
 nav.mountPlace=put
 field.clear()
 console.log('PASS failed mount rolled back mesh and collider registration, successful retry and unload')
}
const car={width:1.9,length:4.54,height:1.61,kind:'compact'}
const old=xz(750,1637)
assert(travelEdge(...old)<0&&!unbuiltStreet(...old),'Control shows the former clip')
registerField(field)
assert(unbuiltStreet(...old)&&travelEdge(...old)>24,'Continue past first turn')
assert(edge(...old)<0&&!nav.safe(...old),'No spawn, parking or author rights added')
assert.equal(outerMargin(8000,8000)<0,true)
const way=id=>atlas.roads.find(r=>r[0]===id)[3].map(q=>es(...q))
function check(route){
 let distance=0,stopped=null,load=0,minMargin=Infinity,cut=0
 for(let i=1;i<route.length;i++){
   const [e,s]=route[i-1],[u,v]=route[i],[a,b]=xz(e,s),[X,Z]=xz(u,v)
   const len=Math.hypot(X-a,Z-b),c=(X-a)/len,m=(b-Z)/len
   for(let j=0;j<len;j+=.4){
     const x=a+c*j,z=b-m*j
     field.update(...es(x,z))
     const gap=vehicleMargin(car,x,z,c,m)
     minMargin=Math.min(minMargin,gap)
     if(!nav.safe(x,z,0,.29,null,true)||nav.car(car,x,z,c,m,null,true)||gap<=0){
       const hit=nav.test(...es(x,z),1.76,.12,1)
       stopped||=[...es(x,z),gap,hit?.type,hit?.house?.id];cut++
     }
     if(j%20<.4)load=Math.max(load,field.stats().mounted)
   }
   distance+=len
 }
 assert(!stopped,'Blocked at '+JSON.stringify(stopped))
 assert(minMargin>26&&load<60&&cut===0)
 assert.equal(nav.objects.length,refs)
 return {length:Math.round(distance),minMargin,cut,stopped,load}
}
const list=[es(driveOrigin.x,driveOrigin.z),...way(28417492)]
const links=[264281923,1467147380,1304052811,1304052748,1304052606]
const east=links.flatMap((id,i)=>way(id).slice(i?1:0))
assert(!nearSurveyedStreet([763,1642]))
assert(nearSurveyedStreet([662,1695]))
const branch=[list[0],list[1],...way(28417514)]
let total=0
for(const row of [list,branch,east]){
 const out=check(row)
 const back=check([...row].reverse())
 assert.equal(out.length,back.length)
 total+=out.length+back.length
}
console.log('PASS',total,'metres checked in both directions on Friisgatan, Helsingborgsgatan and Ystadsgatan')
const {streetSite,streetReference,streetOptions}=await import('../../src/creator/region-plan.js')
const {siteFor,selectionKey,intersectsPlace,project}=await import('../../src/creator/site.js')
const {kitRegion,roadEntries}=await import('../../src/creator/region-guide.js')
const {crossings,localBuild,crossingOf,locate,joinStreet,clearArrival}=await import('../../src/malmo/links.js')
const {tripGuide}=await import('../../src/malmo/trip-guide.js')
const trips=JSON.parse(file('src/malmo/trips.json'))
const database=JSON.parse(file('src/malmo/trip-fronts.json'))
const creator=JSON.parse(gunzipSync(file('src/creator/registry.gz')))
const linked=crossings.map(({id,selection,revision,trip})=>{
 const site=siteFor(creator,selection),place={id,name:trip,kind:'area',rev:revision,selection,ring:site.ring,mark:site.mark}
 const res={site,place,pkg:{street:{version:3}}}
 assert(localBuild(res))
 assert(!localBuild({...res,draft:{}}))
 assert(!crossingOf({...place,rev:revision+1}))
 assert(!crossingOf({...place,id:'someone-else'}))
 assert(!crossingOf({...place,selection:{...selection,lat:selection.lat+.01}}))
 assert(!localBuild({...res,site:{...site,ring:site.ring.slice(1)}}))
 const placed=locate(res).site
 const guide=tripGuide(trip,driveOrigin,()=>false)
 assert(guide.hint(driveOrigin.x,driveOrigin.z,driveOrigin.angle).includes('Right in 30 m'))
 assert(guide.overview(412,840).scale>3)
 const [cx,cz]=placed.game[0]
 const original=[...es(cx,cz)]
 assert(Math.abs(12.99891+original[0]/63000-selection.lon)<1e-6)
 assert(Math.abs(55.60888-original[1]/111320-selection.lat)<1e-6)
 return place
})
// Every first choice and expansion still passes the signed site contract.
let accessible=0,held=0,optionCount=0
for(const o of database.offers){
 const choice=streetSite(creator,o,database),site=choice.site
 const ref=streetReference({lookup:'regional',source:'Map'},choice)
 assert.equal(selectionKey(site.selection),choice.key)
 assert.equal(ref.streetArea.source,database.region)
 assert.deepEqual(siteFor(creator,site.selection).ring,site.ring)
 assert(ref.streetArea.blocks.every(row=>row.sides.every(s=>s.length&&s.every(id=>ref.vectors.some(b=>b.id===id)))))
 if(o.count!==1)continue
 const link=choice.section[0].link
 const pos=link[0].map((x,i)=>(x+link.at(-1)[i])/2)
 field.update(...pos,true)
 const clear=(x,z)=>nav.safe(x,z,0,.29,null,true)&&nav.ground(x,z)==null
 const blocked=linked.some(p=>intersectsPlace(site,p))
 const plan=streetOptions(creator,linked,pos,clear)
 if(plan){
   for(const c of plan.choices)assert(!linked.some(p=>intersectsPlace(c.site,p)))
   const overlap=streetOptions(creator,[...linked,site],pos,clear)
   assert(!overlap?.choices.some(c=>intersectsPlace(c.site,site)))
 }
 if(blocked){held++;continue}
 if(plan?.choices[0].key===choice.key){accessible++;optionCount+=plan.choices.length}
 else console.log('No verified direct access at centre of',o.start,choice.section[0].name)
}
assert(held>=1&&accessible>=5&&optionCount>accessible)
console.log('PASS actual centreline and sidewalk probes',accessible,'direct choices',optionCount,'with resizing',held,'held by prior work')
const sampleSite=streetSite(creator,database.offers[0],database).site
const context=await kitRegion([sampleSite],[...linked,
 {...linked[0],name:'DO NOT EXPORT',draft:true},{...linked[1],name:'DO NOT EXPORT',study:true},
 {...linked[1],id:'example',sample:true,name:'DO NOT EXPORT'}],
 {...atlas,regionalData:{atlas:file('src/malmo.gz'),field:file('src/malmo/region-field.gz')}})
const index=JSON.parse(context.files['world/index.json'])
assert.equal(index.published.length,2)
assert.equal(index.corridors.length,2)
assert(!context.files['world/index.json'].includes('DO NOT EXPORT'))
assert.deepEqual(index.selection,[sampleSite.ring])
const cross=JSON.parse(context.files['world/edges.json'])[0].roads
assert(cross.length>=2)
assert.equal(context.files['world/atlas.json.gz'].length,file('src/malmo.gz').length)
assert(!/script|href=|image /.test(context.files['world/map.svg']))
console.log('PASS selection remains separate from public map, roads, deliveries and private drafts')

const noRights=way(1304052748).at(-1)
assert(unbuiltStreet(...xz(...noRights)))
assert(!nav.safe(...xz(...noRights)))
field.update(...noRights,true)
const sample=[]
for(let i=-65;i<=65;i+=13)for(let j=-65;j<=65;j+=13)
 sample.push(...nav.fixtures(noRights[0]+i,noRights[1]+j))
assert(sample.some(item=>item.type==='outline'))
const wall=sample.find(q=>q.type==='outline')
const [e,s]=wall.poly[0][0]
assert(nav.test(e,s,1.76,.12,.6))
const above=field.stats().mounted
assert(above>0&&group.children.length===above)
assert(field.plain.size>0)
const triangles=[...group.children].flatMap(c=>c.children.map(m=>m.geometry.index.count/3))
assert(triangles.some(t=>t>0)&&triangles.every(Number.isFinite))
field.clear()
assert(!nav.fixtures(e,s).some(q=>q.type==='outline'),'Stale wall after leaving region')
assert(!nav.test(e,s,1.76,.12,.6))
for(let n=0;n<3;n++){
 field.update(...noRights,true)
 assert(nav.test(e,s,1.76,.12,.6),'Collider missing on return')
 field.update(-900,-700,true)
 assert(!nav.test(e,s,1.76,.12,.6))
}
assert(!unbuiltStreet(...xz(3000,3500)))
assert(outerMargin(...xz(2803,3500))<0)
console.log('PASS visible shells and physical coverage unload together, no authored door or spawn rights')

{
  const {compactPlan}=await import('../../src/creator/compact-street.js')
  const {intersectsPlace}=await import('../../src/creator/site.js')
  const registry=JSON.parse(gunzipSync(file('src/creator/registry.gz')))
  const offers=JSON.parse(gunzipSync(file('src/malmo/street-offers.gz')))
  const clear=(x,z)=>nav.safe(x,z,0,.29,null,true)&&nav.ground(x,z)==null
  for(const pos of [[1055,-43.35], [1466.755,-912.945], [-758.04,1083.685],[909.525,-354.545]]){
    field.update(...pos,true)
    assert(clear(...xz(...pos))&&unbuiltStreet(...xz(...pos)),'Invalid start '+pos)
    const pick=live=>compactPlan(registry,live,pos,clear,offers,atlas.roads)
    const first=pick([])
    assert(first&&!first.alternate,'At-grade fit '+pos)
    const {site,section}=first.choices[0]
    for(const {link,width} of section)for(let k=1;k<link.length;k++){
      const [x,y]=link[k-1],dx=link[k][0]-x,dy=link[k][1]-y,len=Math.hypot(dx,dy)
      for(let j=0;j<=Math.ceil(len);j++){
        const f=j/Math.ceil(len)
        const sidewalk=width*.5+1
        for(const a of [-sidewalk,0,sidewalk]){
          const p=xz(x+dx*f+dy*a/len,y+dy*f-dx*a/len)
          assert(unbuiltStreet(...p)&&clear(...p),'Blocked street or pavement at '+p)
        }
      }
    }
    const other=pick([site])
    assert(!other||other.choices.every(c=>!intersectsPlace(c.site,site)))
    console.log('PASS physical field and complete street kit',section[0].name,Math.round(first.choices[0].area))
  }
}
console.log('bounds',field.stats())
assert(nav.objects.length===refs)
field.clear()
assert.equal(group.children.length,0)
registerField(null)
assert(travelEdge(...old)<0)
