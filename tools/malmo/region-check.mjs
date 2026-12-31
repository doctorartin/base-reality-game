// Pinned geometry and the production collision test, with no external reads.
import './headless.mjs'
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
const {Group,MeshBasicMaterial}=await import('three')
const {load}=await import('../../src/malmo/data.js')
const {navigation}=await import('../../src/malmo/navigation.js')
const {segmentIndex,kerbSigns,hardscape}=await import('../../src/malmo/paving.js')
const {collectSights}=await import('../../src/malmo/sights.js')
const {populate}=await import('../../src/malmo/furniture.js')
const {edge,xz}=await import('../../src/malmo/places.js')
const {vehicleMargin}=await import('../../src/playable.js')
const {regionStream,streamLimits,decodeCell}=await import('../../src/malmo/region-stream.js')
const {unbuiltStreet,travelEdge,approachCars}=await import('../../src/malmo/region-boundary.js')
const data=await load(),nav=navigation(data),roads=segmentIndex(data),mats={letter(){return [0,0,1,1]}}
mats.ink=mats.glass=mats.leaf=mats.label=new MeshBasicMaterial()
kerbSigns(mats)
hardscape(new Group(),data,mats,nav,roads)
collectSights(data,nav)
populate(data,nav,roads,mats)
const m=JSON.parse(file('src/malmo/region-route.json')),cells=JSON.parse(file('src/malmo/region-cells.json'))
// Use the very same station and edge points for every load and obstacle.
{
  const {mapLanding,nearRoute}=await import('../../src/map-landing.js')
  const {es,stops}=await import('../../src/malmo/places.js')
  const station=stops.find(s=>s.id==='MMA-TRIANGELN').spawn
  const [a,b]=m.approaches[0],margin=xz(...a.map((v,i)=>v+.08*(b[i]-v)))
  const terrain=(u,v)=>nav.safe(u,v,0,.43)&&nav.ground(u,v)==null
  const obstacle=(u,v)=>nav.test(...es(u,v),1.75,.12,.43)
  const onRoute=(u,v)=>nearRoute(roads,es(u,v))
  for(const stop of stops){
    const goal=stop.spawn
    assert.deepEqual(mapLanding({goal,spots:[goal]},terrain,()=>true,onRoute),{point:goal},stop.id)
  }
  const dist=(q,p)=>Math.hypot(p[0]-q[0],p[1]-q[1])
  for(const goal of [station,margin]){
    const target={goal,spots:[goal]}
    assert.deepEqual(mapLanding(target,terrain,()=>true,onRoute),{point:goal})
    for(const radius of [.83,2.4]){
      const free=(...q)=>dist(q,goal)>radius
      const first=mapLanding(target,terrain,free,onRoute)
      assert(first.confirm&&first.distance<=12&&free(...first.point)&&terrain(...first.point))
      const accepted={...target,accepted:first.point}
      assert.deepEqual(mapLanding(accepted,terrain,free,onRoute),{point:first.point})
      const moved=mapLanding(accepted,terrain,(...q)=>dist(q,first.point)>.83,onRoute)
      assert(moved.confirm&&!moved.distance)
    }
    assert.equal(mapLanding(target,terrain,()=>false,onRoute).reason,'blocked')
  }
  const dome=xz(96.13,1608.78)
  assert(!terrain(...dome))
  const result=mapLanding({goal:dome,spots:[dome]},terrain,()=>true,onRoute,obstacle)
  if(result.point)assert(result.confirm&&terrain(...result.point)&&result.distance<=32)
  else assert(result.reason==='blocked')
  console.log('Triangeln roof',result.reason||'nearby '+result.distance+' m',obstacle(...dome)?.type)
  const origin={goal:[0,0],spots:[[0,0]]}
  // A parallel path on dry land across an obstruction does not qualify.
  for(const blocked of [(x,z)=>Math.abs(x)<.4&&Math.abs(z)<.4||x>1,x=>x*x<.4||x>1,()=>false]){
    assert.equal(mapLanding(origin,blocked,x=>x>1,()=>true,()=>({type:'bank'})).reason,'blocked')
  }
  assert.equal(mapLanding(origin,(x,z)=>Math.hypot(x,z)<2,()=>true).reason,'blocked')
  // An empty but detached surface can have more than 5.5 m of room.
  assert.equal(mapLanding(origin,(x,z)=>Math.hypot(x,z)<9,()=>true,x=>x>12).reason,'blocked')
  assert.deepEqual(mapLanding(origin,()=>true,()=>true,x=>x>20),{point:origin.goal})
  assert.equal(mapLanding(origin,()=>true,(x,z)=>x>0,()=>false).reason,'blocked')
  console.log('PASS station and edge, vacancy, parked vehicle/person, changed proposal, water and disconnected ground')
}
const raw=q=>new TextEncoder().encode(cells[q.hash])
assert.equal(Object.keys(cells).length,m.cells.length)
for(const card of m.cells){
  await assert.rejects(decodeCell(card,raw(card).slice(0,-1)))
  const corrupt=raw(card);corrupt[3]^=1
  await assert.rejects(decodeCell(card,corrupt))
  const actual=await decodeCell(card,raw(card))
  for(const [id,rings] of actual.buildings){
    const h=data.houses.find(q=>q.id===id)
    assert.deepEqual(rings.map(l=>Array.from({length:l.length/2},(_,i)=>[l[i*2]*.1,l[i*2+1]*.1])),h.poly)
    assert(!h.old&&!h.custom,'Protected house '+id)
  }
}
const path=[...m.approaches[0].slice(1).reverse(),...m.route,...m.approaches[1].slice(1)]
const car={width:1.9,length:4.54,height:1.61,kind:'compact'}
const parks=approachCars()
for(const {e,s,u,v} of parks){
  const [x,z]=xz(e,s),[a,b]=xz(e+u,s+v),len=Math.hypot(a-x,b-z)
  assert(unbuiltStreet(x,z))
  assert(!nav.car(car,x,z,(a-x)/len,(z-b)/len,null,true),'No space for compact car')
}
function drive(list){
  let steps=0,mind=Infinity,clear=Infinity,prior=false,crossed=0,hits=0
  for(let i=1;i<list.length;i++){
    const [e,s]=list[i-1],[u,v]=list[i],[a,b]=xz(e,s),[X,Z]=xz(u,v)
    const len=Math.hypot(X-a,Z-b),c=(X-a)/len,y=(b-Z)/len
    const frames=Math.ceil(len/.2)
    for(let n=0;n<frames;n++){
      const x=a+(X-a)*n/frames,z=b+(Z-b)*n/frames
      const ghost=unbuiltStreet(x,z)
      if(ghost!==prior){prior=ghost;crossed++}
      if(ghost)hits++
      const d=vehicleMargin(car,x,z,c,y)
      mind=Math.min(mind,d)
      clear=Math.min(clear,travelEdge(x,z))
      assert(!ghost||edge(x,z)<0,'No change to authored rights')
      assert(nav.ground(x,z)==null,'Wrong level')
      assert(nav.safe(x,z,0,.32,null,true),'Walk blocked '+[i,n,x,z])
      assert(!nav.car(car,x,z,c,y,null,true),'Vehicle blocked '+[i,n,x,z])
      assert(d>.03,'Stopped by the old boundary')
      steps++
    }
  }
  assert.equal(crossed,2)
  assert(hits>=1500)
  assert(clear>24,'False play limit '+clear)
  console.log('PASS',steps,'native contacts, both seams, fixed ground and minimum centre clearance',clear.toFixed(2),'m, vehicle',mind.toFixed(2))
}
drive(path);drive([...path].reverse())

// Delay, absence, corruption and retirement can never create a second
// collider set. Observe what's visible between render ticks as well.
const tick=ms=>new Promise(resolve=>setTimeout(resolve,ms))
function withNetwork(load){
  const events=[],keep=new Set(),shown=new Map()
  function mount(t,type){
    const q={visible:true,kind:type,cell:t}
    keep.add(q)
    return q
  }
  const stream=regionStream({data,nav,base:t=>mount(t,'shell'),detail:(t,p)=>{
    assert(t.shell?.visible,'Fallback must still be visible during the install')
    assert(p.buildings.length&&p.kind===t.config.kind)
    return mount(t,'finish')
  },dispose(o){if(o){assert(keep.delete(o),'Double disposal');o.visible=false}},load})
  stream.observe(step=>events.push(step))
  const step=p=>{
    stream.update(...p,1/40)
    shown.clear()
    for(const o of keep)if(o.visible)shown.set(o.cell,(shown.get(o.cell)||0)+1)
    for(const t of stream.cells){
      if(t.distance<streamLimits.horizon)assert.equal(shown.get(t),1,'No hole or duplicate at '+p+' '+t.i)
      else assert(!shown.has(t))
      if(t.distance>streamLimits.retire+100)assert(!t.near)
    }
    const s=stream.stats()
    assert(s.bytes<=streamLimits.bytes&&s.cacheBytes<=streamLimits.bytes&&s.peak<=streamLimits.inFlight&&s.mounted<=streamLimits.mounted&&s.count<=streamLimits.requests)
    assert(keep.size<=2*stream.cells.length)
    return s
  }
  return {stream,events,keep,step}
}
const approaches=m.approaches.map(p=>p.at(-1)),far=[-2200,2140]
async function waitForSettled(s,p){
  for(let n=0;n<40;n++){
    const v=s.step(p)
    if(!v.inflight&&s.stream.cells.every(t=>!t.ready||t.houses.some(h=>!nav.objects.some(q=>q.house===h&&q.hit))))return v
    await tick(2)
  }
  throw Error('Not settled '+JSON.stringify([p,s.stream.stats(),s.stream.cells.map(t=>[t.distance,!!t.wait,!!t.ready,!!t.near])]))
}
const working=withNetwork(raw)
for(const forward of [true,false]){
  for(const p of (forward?path:[...path].reverse()))await waitForSettled(working,p)
  const {count,bytes,mounted}=working.stream.stats()
  assert(mounted>0)
  assert.equal(count,m.cells.length)
  assert.equal(bytes,m.cells.reduce((n,q)=>n+q.bytes,0))
  assert(working.events.includes('ghost.ready')&&working.events.includes('authored.ready'))
  assert(!working.events.includes('ghost.failed'))
  working.step(far);working.step(far)
  assert.equal(working.keep.size,0)
}
const held=[]
const delayed=withNetwork(card=>new Promise(resolve=>held.push(()=>resolve(raw(card)))))
for(const p of approaches){
  const {mounted,fallback,inflight}=delayed.step(p)
  assert(!mounted&&fallback>0&&inflight>0)
  // Deterministically finish after cancellation, even when Web Crypto
  // workers are busy. Wall time alone never proves a read is finished.
  await Promise.resolve()
  assert.equal(held.length,inflight)
  delayed.step(far)
  for(const send of held.splice(0))send()
  for(let n=0;n<200&&delayed.stream.stats().inflight;n++)await tick(5)
  assert.equal(delayed.keep.size,0)
  assert.equal(delayed.stream.stats().inflight,0)
  assert.equal(delayed.stream.stats().cacheBytes,0)
}
assert(!delayed.events.length,'A superseded load cannot report an arrival')
const blocked=withNetwork(raw)
const portal=blocked.stream.cells.find(t=>t.config.kind==='landing')
const collider=nav.objects.find(q=>q.house===portal.houses[0])
const saved=collider.hit
const hold=portal.config.bounds.slice(0,2)
try{
  collider.hit=null
  await waitForSettled(blocked,hold)
  assert(portal.ready&&!portal.near&&portal.shell.visible)
}finally{collider.hit=saved}
blocked.step(hold)
assert(portal.near?.visible&&!portal.shell.visible)
const offline=withNetwork(card=>{if(card.kind==='landing')throw Error('offline');return raw(card)})
for(const p of [...path,...path.slice().reverse()]){
  await waitForSettled(offline,p)
  assert(offline.stream.cells.every(t=>t.config.kind!=='landing'||!t.near))
}
assert(offline.events.includes('ghost.failed')&&!offline.events.includes('authored.ready'))
for(const ctx of [working,blocked,offline,delayed]){ctx.stream.clear();assert.equal(ctx.keep.size,0)}
console.log('PASS cold, warm, late cancellation, missing collision, failed landings, bounded resources',working.stream.stats())
