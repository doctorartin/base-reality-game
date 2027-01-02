// Real packaged geometry, isolated profiles + SQLite. No public calls.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync as file,writeFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {setup} from './env.mjs'
import {contains,siteFor,project,selectionKey,edgePin,blockSelection,streetMouth} from '../../src/creator/site.js'
import {guideIndex} from '../../src/creator/geo-data.js'
import {partition,geographicPlan,checkGeography} from '../../src/creator/geo-plan.js'
import {geographicSelection,ordered,commonLength,interiorsOverlap,boxOf,lift,nearLon,workLimit} from '../../src/creator/geo-ring.js'
import {edgeDistance,checkPackage} from '../../src/creator/contract.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {geographic as ll} from '../../src/exterior.js'
import {mapNames} from '../../src/creator/geo-labels.js'
import {rememberBoundary,takeBoundary} from '../../src/creator/area-return.js'
import {workPlan} from '../../src/creator/brief.js'

const data=name=>JSON.parse(gunzipSync(file('src/'+name+'.gz')))
const atlas=data('creator/registry'),db=data('creator/geographic-guides'),g=guideIndex(db)
const malmo=atlas.cities.malmo,core=malmo.outline.map(p=>project(malmo.geo,p))
const name=label=>mapNames.find(v=>v.label===label).ll
const pins=[
  ['Pildammsparken',name('Pildammsparken')],['Pildammarna',name('Pildammarna')],
  ['Hästhagens idrottsplats',name('Hästhagens idrottsplats')],
  ['Roskildevägen',[12.992765,55.5947009]],
  ['Erik Dahlbergsgatan',edgePin(siteFor(atlas,{kind:'extension',city:'malmo',key:'22'}))],
  ['Rural fields',[13.4231,55.62945]],['Forest',[14.2557,61.8012]],['Helsinki shore',[24.953,60.1667]],
  ['Thames',[-.11864,51.50705]],['Island',[-.32655,51.4444]],['Mountain',[86.9253,27.9881]],
  ['Pacific',[-154.283,-16.212]],['Lake Superior',[-87.099,47.7904]],['Null Island',[0,0]],
  ['West sheet',[-179.99999,20.001]],['East sheet',[179.99999,20.001]],
  ['Polar north',[11.7,89.9995]],['Polar south',[-17,-89.9997]],
  ['High latitude band',[22.12345,-84.99994]],['N orthogonal seam',[11.15644,55.999999]]]
const hit=(ring,p)=>edgeDistance(lift(ring,p),0,0)>-1e-6
const verify=(places,plan,point)=>{
  assert(plan,JSON.stringify(point))
  let previous,total=0
  for(let i=0;i<50;i++){
    const current=plan.show(i)
    assert(current&&current.units.length===i+1,point.join())
    const {site}=current,ring=site.ring
    assert(hit(ring,point),'A tap must stay in the selected footprint')
    assert(!interiorsOverlap(ring,core))
    assert(!places.some(p=>interiorsOverlap(ring,p.ring)))
    assert.equal(workPlan(site).targetMinutes,current.minutes)
    assert(current.minutes<=workLimit&&current.minutes>total)
    assert.deepEqual(siteFor(atlas,JSON.parse(JSON.stringify(site.selection))).ring,ring)
    if(i){
      const u=current.units.at(-1)
      assert(commonLength(previous.site.ring,u.ring)>.00001)
      assert(!interiorsOverlap(previous.site.ring,u.ring))
      assert.deepEqual(site.units.ids.slice(0,-1),previous.site.units.ids)
      assert.equal(plan.show(i-1).key,previous.key)
      assert.equal(plan.show(i).key,current.key)
    }
    previous=current;total=current.minutes
    if(current.stop){
      assert(!plan.choices[i+1])
      assert.equal(checkGeography(atlas,g,places,site.selection).key,current.key)
      const other=geographicPlan(atlas,g,[...places].reverse(),point)
      for(let j=0;j<=i;j++)assert.equal(other.show(j).key,plan.choices[j].key)
      return [i+1,total]
    }
  }
  assert.fail('Budget does not terminate')
}
const at=(point,places=[])=>geographicPlan(atlas,g,places,point)
{
  const open=at(pins[0][1]),{site}=open.show(1)
  let value
  const correct=k=>assert.equal(k,'br-reserve-return')
  const win={sessionStorage:{
    removeItem(k){correct(k);value=null},
    setItem(k,v){correct(k);value=v},
    getItem(k){correct(k);return value}
  }}
  rememberBoundary({...site,privateNote:'never save'},atlas,win)
  const data=JSON.parse(value)
  assert.equal(data.length,2)
  assert.equal(data[0],site.selection.block)
  assert(data[1]>Date.now()&&data[1]<=Date.now()+600000)
  assert.deepEqual(takeBoundary(atlas,win),site.selection)
  assert.equal(value,null)
  assert.equal(takeBoundary(atlas,win),undefined)
  for(const test of ['{',JSON.stringify([data[0],Date.now()-1]),JSON.stringify([data[0],Date.now()+86400000]),JSON.stringify([data[0]+' ',data[1]]),JSON.stringify([...data,'extra']),JSON.stringify(['ug1:[]',data[1]])]){
    value=test;assert.equal(takeBoundary(atlas,win),undefined);assert.equal(value,null)
  }
  assert.throws(()=>rememberBoundary({selection:{...site.selection,name:'extra'}},atlas,win))
  assert.equal(value,null)
  assert.throws(()=>rememberBoundary(site,atlas,{get sessionStorage(){throw Error('disabled')}}))
  assert.equal(takeBoundary(atlas,{}),undefined)
  console.log('PASS explicit reservation sign-in returns one validated block once. Expired, extended, unavailable and malformed handoffs rejected')
}
for(const [what,p] of pins){
  const plan=at(p),[n,total]=verify([],plan,p),a=plan.choices[0]
  assert(n>1)
  if(what==='Roskildevägen')assert.match(workPlan(a.site).comparison,/12–48 minutes through validation/)
  if(what==='Pildammarna'||what==='Pacific')assert(!workPlan(a.site).comparison)
  assert(!workPlan(plan.choices[1].site).comparison)
  if(what==='Roskildevägen'||what==='Erik Dahlbergsgatan')assert(a.connected)
  console.log(what,Math.round(a.area)+' m²',a.terrain,a.connected?'shared':'separate',n,total+' min')
}
console.log('PASS containing units, reversible whole-unit growth, work limit, wrap and authoritative reconstruction')
// Use actual whole units on either side of a street and square. The
// direction buttons must select their own neighbours, even after undo,
// while the size control still offers the original compact default.
{
  const square=[13.013641,55.596526],p=at(square)
  const starter=p.show(0),compact=p.choices[1]
  assert.equal(starter.units[0].ref.name,'Sankt Knuts torg')
  assert(p.options.length>=5)
  assert.equal(p.options[0].id,compact.units.at(-1).id)
  const lighter=p.options.find(u=>u.ref.houses<compact.units.at(-1).ref.houses)
  assert.ok(lighter)
  assert.equal(p.show(1,'made-up'),undefined)
  assert.equal(p.show(1,starter.units[0].id),undefined)
  assert.equal(p.show(0,lighter.id),undefined)
  assert.equal(p.index,0)
  for(const unit of p.options){
    const add=p.show(1,unit.id)
    assert.equal(add.units.at(-1).id,unit.id)
    assert.equal(p.index,1)
    assert.ok(!p.options.some(q=>q.id===unit.id))
    assert.deepEqual(add.site.units.ids,[...starter.site.units.ids,unit.id])
    assert.equal(checkGeography(atlas,g,[],add.site.selection).key,add.key)
    assert(hit(add.site.ring,square)&&add.minutes<=600)
    assert.equal(p.show(0).key,starter.key)
    assert.equal(p.choices[1].key,compact.key)
  }
  const branch=p.show(1,lighter.id)
  assert.notEqual(branch.key,compact.key)
  const thumb=p.options.at(-1),third=p.show(2,thumb.id)
  const reopened=at(square)
  assert.equal(reopened.show(1,lighter.id).key,branch.key)
  assert.equal(reopened.show(2,thumb.id).key,third.key)
  assert.equal(checkGeography(atlas,g,[],third.site.selection).key,third.key)
  assert.equal(p.show(1).key,branch.key)
  assert.equal(p.show(0).key,starter.key)
  assert.equal(p.show(1).key,compact.key)
  const occupied={ring:lighter.ring,units:{ids:[lighter.id]},reserved:true}
  const held=at(square,[occupied])
  assert(!held.options.some(u=>u.id===lighter.id||interiorsOverlap(u.ring,lighter.ring)))
  assert.equal(held.show(1,lighter.id),undefined)
  assert.throws(()=>checkGeography(atlas,g,[occupied],branch.site.selection))
  const park=at(pins[3][1]),different=park.options.find(u=>u.terrain==='park'&&u!==park.options[0])
  assert.ok(different)
  assert(park.show(1,different.id).connected)
  assert.equal(park.show(0).units.length,1)
  for(const pin of [square,pins[0][1],[-154.283,-16.212],[179.99999,20.001]]){
    const plan=at(pin)
    let prev=plan.show(0)
    while(plan.options.length){
      const next=plan.show(prev.units.length,plan.options.at(-1).id)
      assert.equal(next.units.length,prev.units.length+1)
      assert.ok(commonLength(prev.site.ring,next.units.at(-1).ring)>0)
      assert.deepEqual(next.site.units.ids.slice(0,-1),prev.site.units.ids)
      assert(next.minutes>prev.minutes&&next.minutes<=600)
      prev=next
    }
    assert(prev.stop&&plan.show(prev.units.length)===undefined)
    assert.equal(checkGeography(atlas,g,[],prev.site.selection).key,prev.key)
  }
  console.log('PASS directional expansion at Sankt Knuts torg and Roskildevägen, branch, undo, compact +, claims, cap and longitude wrap')
}
const seam=partition(atlas,g)
for(const [a,b] of [
  [[179.999999,20.0004],[-179.999999,20.0004]],
  [[11.15644,55.999999],[11.15644,56.000001]],
  [[22.12345,-84.999999],[22.12345,-85.000001]],
  [[12.91002,55.550999],[12.91002,55.551001]]
]){
  const u=seam.at(a),v=seam.at(b)
  assert(u&&v&&v!==u)
  assert(!interiorsOverlap(u.ring,v.ring))
  assert(commonLength(u.ring,v.ring)>.001)
  assert(seam.around([u]).includes(v))
  assert(u.ring.filter(p=>v.ring.some(q=>q[0]===p[0]&&q[1]===p[1])).length>=2)
}
assert.equal(seam.at([180,22]).id,seam.at([-180,22]).id)
console.log('PASS both sides of international date line, latitude bands and frozen regional guide boundaries')
// The old + now anchors the same exterior point at every zoom.
let mouths=0
for(const city of Object.values(atlas.cities))for(const key of Object.keys(city.extensions)){
  const point=streetMouth(city,key)
  const unit=seam.at(point)
  assert(unit?.connected&&hit(unit.ring,point))
  assert.equal(unit.id,at(point).choices[0].units[0].id)
  mouths++
}
console.log('PASS',mouths,'old street-end markers use adjacent geographic units')
const areaMask=ring=>({kind:'area',name:'Existing irregular place',ring:ordered(ring)})
const pin=[.00025,.00051],jagged=areaMask([[.00056,-.001],[.00056,.00011],[.00041,.00031],
 [.00042,.00043],[.00081,.00058],[.00059,.00074],[.00054,.00125],[.002,.00125],[.002,-.001]])
const saved=structuredClone(jagged),free=at(pin,[jagged]),piece=free.choices[0]
assert(piece.connected)
for(const node of jagged.ring.filter(([x,y])=>x<.001&&y>0&&y<.001))
  assert(piece.site.ring.some(([x,y])=>x===node[0]&&y===node[1]))
assert.equal(at([.00094,.00061],[jagged]),undefined)
verify([jagged],free,pin)
assert.deepEqual(saved,jagged)
const court=areaMask([[.00036,.00028],[.00036,.00074],[.00065,.00074],[.00065,.00028]])
for(const q of [[.00021,.00049],[.00079,.00049],[.00049,.00015],[.00049,.00086]])verify([court],at(q,[court]),q)
const edge=areaMask([[.000034,-.001],[.000034,.002],[.002,.002],[.002,-.001]])
const slim=at([.00002,.00056],[edge]).choices[0]
assert(slim.area>5000&&slim.units[0].children.length>1&&slim.connected)
assert.equal(at([-.00011,.00056],[edge]).choices[0].key,slim.key)
const near=at([.00001,.00056],[edge,{kind:'area',ring:slim.site.ring,selection:slim.site.selection}])
assert(!near)
// A temporary centre mask changed one quarter of a root before a
// separate unit was published. Its later expiry must free the remnant.
const temporary={...areaMask([[.00062,-.003],[.003,-.003],[.003,.003],[.00062,.003]]),reserved:true}
const applied=at(pin,[temporary]).choices[0].site
const nowFree=at([.0008,.00043],[applied]).choices[0]
assert(!interiorsOverlap(nowFree.site.ring,applied.ring))
assert(nowFree.connected&&hit(nowFree.site.ring,[.0008,.00043]))
assert(!at(pin,[applied]))
const beside=at([-.00042,.00043],[temporary]).choices[0]
assert.equal(at([-.00042,.00043],[temporary,applied]).choices[0].key,beside.key)
console.log('PASS exact inherited vertices, enclosed claim, no filled courtyards, narrow remnant assigned to neighbour')

// Trace the actual two road surveys across the playable perimeter, through
// all remaining free cells, including the shoulders. No cadastral filter.
const roads=data('malmo').roads
for(const name of ['Carl Gustafs väg','Regementsgatan']){
  const used=new Set()
  let made=0,existing=0
  for(const [,road,w,path] of roads){
    if(road!==name)continue
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i],d=Math.hypot(u-x,v-z)
      if(!d)continue
      for(let s=0;s<d;s+=1.75)for(const offset of [0,-.48*w,.48*w]){
        const p=ll([x+((u-x)*s+(v-z)*offset)/d,z+((v-z)*s-(u-x)*offset)/d])
        if(hit(core,p)){existing++;continue}
        const unit=seam.at(p)
        assert(unit&&hit(unit.ring,p),name+' unowned road at '+p.join())
        made++
        used.add(unit)
      }
    }
  }
  assert(made&&existing)
  for(const a of used)for(const b of used)if(a!==b)assert(!interiorsOverlap(a.ring,b.ring))
  console.log('PASS',name,made,'road / shoulder samples in',used.size,'independent units,',existing,'existing')
}
// A high-density source, including its smallest unit, is split at source
// before expansion. Tapping the opposite side cannot select the same face.
const heavy=guideIndex({version:'ug1',regions:[['ZZ','Test',[0,0,1,1],
  [[[0,0,0,100000,100000,100000,100000,0],'street','',512,870,150]]]]})
const h=geographicPlan(atlas,heavy,[],pin),hh=geographicPlan(atlas,heavy,[],[.00081,.00027])
assert(h.choices[0].minutes<=600&&hh.choices[0].minutes<=600)
assert.notEqual(h.choices[0].key,hh.choices[0].key)
console.log('PASS subdivision before selection of a minimum over budget')


// The same path the registered app uses, including D1-shaped asynchronous
// replies. Race differently sized requests that overlap only in one unit.
{
  const {db,send,state}=setup({asyncRun:true})
  const A='local-maker',B='local-neighbour'
  state.atlas.cityIndex=file('src/creator/cities.gz').toString('base64')
  for(const [person,handle] of [[A,'LocalMaker'],[B,'LocalBuilder']])
    assert.equal((await send('profile',person,{handle,color:'mint'}))[0],200)
  const retry=async (status,user,method,body)=>{
    const [code,result]=await send('creator/'+method,user,body)
    assert.equal(code,status,method+' '+JSON.stringify(result).slice(0,188))
    return result
  }
  const offer=at(pins[3][1]),starter=offer.choices[0].site,big=offer.choices[1].site
  const pack=s=>nativePlan(s,{lookup:'unavailable',vectors:[]},'Area test')
  const pkg=pack(starter)
  checkPackage(pkg,starter,false)
  const hold=(user,site)=>send('creator/reserve-area',user,{selection:site.selection})
  await retry(401,null,'reserve-area',{selection:starter.selection})
  await retry(200,A,'notice',{selection:starter.selection})
  assert.equal((await retry(200,B,'catalog')).reservations.length,0)
  const claims=await Promise.all([hold(A,starter),hold(B,big)])
  assert.deepEqual(claims.map(([status])=>status).sort(),[200,409],JSON.stringify(claims))
  const winner=claims[0][0]===200?A:B,other=winner===A?B:A
  const receipt=claims.find(([code])=>code===200)[1]
  assert(receipt.ref&&receipt.expires>Date.now()+71*3600000)
  const locked=await retry(200,other,'catalog')
  assert.equal(locked.reservations.length,1)
  assert(!locked.reservations[0].own&&!locked.reservations[0].selection)
  assert(!/local-maker|local-neighbour|uid|visitor/.test(JSON.stringify(locked.reservations)))
  assert(!at(pins[3][1],locked.reservations))
  assert((await retry(200,winner,'catalog')).reservations[0].own)
  await retry(409,other,'notice',{selection:starter.selection})
  await retry(409,other,'publish',{package:pkg})
  await retry(409,other,'release-area',receipt)
  await retry(409,winner,'release-area',{...receipt,expires:receipt.expires-1})
  await retry(200,winner,'release-area',receipt)
  await retry(409,winner,'release-area',receipt)
  const d=await retry(200,B,'reserve-area',{selection:starter.selection})
  db.prepare('UPDATE geographic_reservations SET expires=? WHERE ref=?').run(Date.now()-1,d.ref)
  assert.equal((await retry(200,B,'catalog')).reservations.length,0)
  const tampered=structuredClone(starter.selection)
  const [ids,minutes,terrain,r]=JSON.parse(tampered.block.slice(4))
  for(const fake of [geographicSelection(ids,r,minutes-1,terrain),geographicSelection(['malmo.999999_changed'],r,minutes,terrain)]){
    // Syntactically valid, but the canonical unit and estimate disagree.
    assert(siteFor(atlas,fake))
    await retry(409,A,'notice',{selection:fake})
    await retry(409,A,'reserve-area',{selection:fake})
    await retry(409,A,'publish',{package:{...pkg,selection:fake}})
  }
  await retry(200,A,'reserve-area',{selection:starter.selection})
  await retry(409,B,'publish',{package:pkg})
  const made=await retry(200,A,'publish',{package:pkg})
  const live=await retry(200,B,'catalog')
  assert(!live.reservations.length)
  assert(live.seq>locked.seq)
  const pub=live.places.find(v=>v.id===made.id)
  assert(!pub.own&&pub.by==='@LocalMaker')
  assert.deepEqual(pub.ring,starter.ring)
  assert(!at(starter.mark,live.places))
  const adjacent=offer.choices[1].units[1]
  const next=at(offer.choices[1].units[1].children[0].ring[0],live.places)
  assert.equal(partition(atlas,g,live.places).get(adjacent.id).id,adjacent.id)
  await retry(409,B,'reserve-area',{selection:big.selection})
  await retry(403,B,'publish?id='+pub.id,{package:pkg,revision:1})
  await retry(200,A,'publish?id='+pub.id,{package:pkg,revision:1})
  assert.equal((await retry(200,A,'play?id='+pub.id)).place.rev,2)
  console.log('PASS concurrent holds, explicit release, expiry, stale release denied, forged receipts, exact publication, protected revisions')
  const {patchKey}=await import('../../src/creator/geo-patch.js')
  const baselineFetch=globalThis.fetch
  let noData=0
  globalThis.fetch=async()=>{noData++;throw Error('Source offline')}
  const ensure=async site=>{
    for(const id of site.units.ids)if(id.startsWith('w.')){
      const [,x,y]=id.split('_')[0].split('.')
      const key=patchKey(+x,+y)
      if(!g.patch(key))continue
      const {guide}=await retry(200,null,'survey',{key})
      assert.equal(guide,null)
    }
  }
  const far=at(pins[7][1]).choices[0].site
  await ensure(far)
  const competing=await Promise.all([hold(A,far),send('creator/publish',B,{package:pack(far)})])
  assert.deepEqual(competing.map(([code])=>code).sort(),[200,409],JSON.stringify(competing))
  const test=at(pins[8][1])
  await ensure(test.choices[1].site)
  const before=noData
  await ensure(test.choices[1].site)
  assert(before&&before===noData)
  globalThis.fetch=baselineFetch
  const publications=await Promise.all(test.choices.slice(0,2).map((u,i)=>send('creator/publish',i?A:B,{package:pack(u.site)})))
  assert.deepEqual(publications.map(([code])=>code).sort(),[200,409],JSON.stringify(publications))
  console.log('PASS racing reservation vs publish and two partial-overlap publications, one winner per race')
  db.close()
}
