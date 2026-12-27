// Real bundled geometry and runtime queries, no renderer. Stub only the
// browser canvas, image imports and unrelated station art in Node.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Vector3} from 'three'
import {registerHooks} from 'node:module'
const noop=()=>{},gradient=()=>({addColorStop:noop})
function canvas(){
  const c={style:{},addEventListener:noop,removeEventListener:noop},image=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  const ctx=new Proxy({canvas:c,createImageData:image,getImageData:(x,y,w,h)=>image(w,h),
    createLinearGradient:gradient,createRadialGradient:gradient,measureText:s=>({width:s.length*10})},
    {get:(o,k)=>k in o?o[k]:noop})
  c.getContext=()=>ctx
  return c
}
Object.assign(globalThis,{window:globalThis,location:new URL('https://playtest.invalid/'),
  matchMedia:()=>({matches:false}),Path2D:class{moveTo(){}lineTo(){}closePath(){}},Image:class{},
  document:{body:{dataset:{}},getElementById:canvas,createElement:canvas,createElementNS:canvas,querySelector:()=>null}})
registerHooks({load(url,ctx,next){
  if(/\.(webp|svg|md)$/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'}
  if(/\.(gz|zip)$/.test(url))return {format:'module',shortCircuit:true,
    source:"import {readFileSync} from 'node:fs';export default readFileSync(new URL(import.meta.url))"}
  if(url.endsWith('/central/render-station.js'))return {format:'module',shortCircuit:true,source:'export const stationSkin=()=>{},stationMaps=()=>({})'}
  return next(url,ctx)
}})
const {outdoors}=await import('../../src/world.js')
const outside=outdoors(true)
const {load}=await import('../../src/malmo/data.js')
const {navigation}=await import('../../src/malmo/navigation.js')
const {xz}=await import('../../src/malmo/places.js')
const {buildings}=await import('../../src/rooms/city.js')
const {walkIns}=await import('../../src/rooms/walk-in.js')
const {assignPortals,contains}=await import('../../src/rooms/facade.js')
const {floorPlan}=await import('../../src/rooms/level-plan.js')
const {creatorBuildings}=await import('../../src/creator/occupancy.js')
const {enableEbbasCandidate}=await import('../../src/ebbas-candidate.js')
const {rundelen}=await import('../../src/malmo/ellenbogen.js')
const {streets}=await import('../../src/areas.js')

const cities=JSON.parse(gunzipSync(readFileSync('src/creator/registry.gz'))).cities
const data=await load(),city={data,nav:navigation(data),group:new Group()}
const bank=buildings(outside)
bank.bind(city)
bank.register(cities)
const address='malmo:191759',raw=bank.around(51.7,38).find(b=>b.id===address)
const b=assignPortals(raw,()=>false),plan=floorPlan(b)
assert.equal(b.proxies.size,3)
assert.equal(b.doors.length,13)
assert(b.doors.every(d=>cities.malmo.doors[d.slot]&&plan.approach(d).length>1))
assert(plan.lift&&plan.hatch?.onCap&&plan.hatch.y===8.4)
assert.equal(b.clear(-26.77,52.12,b.base,.29),false,'canopy support must stay solid')
assert.equal(contains(b.section(0),54.7,41),false,'open terrace')
assert.equal(contains(b.section(0),54.7,67),true,'winter garden')
assert.equal(contains(b.section(1),54.7,67),false,'single-storey return')
const claim=b.doors[3].slot,protectedShell=assignPortals(raw,key=>key===claim)
assert(!protectedShell.doors.some(d=>d.slot===claim))
assert(protectedShell.authored.some(d=>d.slot===claim))
assert(!bank.around(0,0).some(b=>b.id==='malmo:880233'),'Malmö C retained')
console.log('PASS Börshuset footprint, 13 existing slots, private claim, two storeys, service deck, station exclusion')

const actor={x:54.99,z:38.14657,level:0,g:new Group()}
const homes=walkIns(outside,actor,()=>false)
homes.bind(city)
homes.register(cities)
function update(){
  homes.update(.04,true)
  outside.scene.updateMatrixWorld(true)
}
const vector=(...v)=>new Vector3(...v)
const cast=(x,y,z,nx,nz)=>()=>homes.hits.trace(vector(x,y,z),vector(nx,0,nz),18)
const side=cast(55,1.83,38.14657,-1,0),front=cast(48.45,1.7,31.2,0,1)
const doorway=cast(49.38,1.7,31.2,0,1)
update()
assert.equal(outside.boxes.filter(homes.converted).length,3)
assert.equal(homes.step(51.8,38.14657,0),false,'intact side wall')
assert(Math.abs(doorway().point.z-37.27)<.005)
function walk(x,z,dx,dz){
  Object.assign(actor,{x,z,level:0})
  update()
  for(let i=1;i<=38;i++){
    const u=x+dx*i*.091,v=z+dz*i*.091
    const next=homes.step(u,v,actor.level)
    assert.notEqual(next,false,'unexpected indoor collision at '+u+','+v)
    Object.assign(actor,{x:u,z:v,level:next??0})
    update()
  }
  assert.equal(homes.inside?.b.id,address)
  assert.equal(actor.level,b.base)
}
// Keep the corner damage between contacts. The side blast reaches
// the doorway, while the adjacent patch of front wall is still intact.
for(const [trace,axis,value] of [[side,'x',51.7],[front,'z',37.21]]){
  const before=trace()
  assert(before&&Math.abs(before.point[axis]-value)<.002,axis+' initial contact')
  const report=homes.hits.effect(before,'puff')
  assert(report?.broken&&report.open,'ordinary contact opens into the address')
  update()
  if(trace===side)assert(!doorway()||doorway().point.z>39,'a struck corner door cannot float in the blast')
  const after=trace()
  assert(!after||!after.sealed&&after.distance>before.distance+2,'visible room behind breach')
}
walk(53.5,38.14657,-1,0)
walk(50.08,35.42,0,1)
homes.reset()
assert.equal(homes.converted([...b.proxies][0]),false)
assert(Math.abs(side().point.x-51.7)<.002)
console.log('PASS original exchange meshes, corner spread, two impacts, passage through both sides, Reset')

{
// Match the old solid exchange's real pitched roof, ceiling underside,
// upper floor, ground slab, and the same location after streaming.
const vertical=(x,z,y,dy=1)=>homes.hits.trace(vector(x,y,z),vector(0,dy,0),30)
const pulse=h=>{const report=homes.hits.pulse(h.point,h);update();return report}
const place=(x,z,level=b.base)=>{
  Object.assign(actor,{x,z,level});update();update()
}
place(47,42)
let live=homes.active.get(address)
assert.equal(homes.inside,live)
live.load(1);update()
const ground=vertical(47,42,1.72,-1)
assert(ground?.protected&&!homes.hits.effect(ground,'puff'),'ground surface protected')
const first=vertical(47,42,1.72)
assert.equal(first.slab?.k,1)
assert.equal(pulse(first).label,'Floor broken')
assert(live.panels.hole(1,47,42,.27)&&!live.panels.hole(1,47,44.5,.27))
assert(!live.panels.hole(0,47,42))
assert.equal(vertical(47,42,1.72)?.slab?.k,2,'upward ray reaches roof')
assert.equal(vertical(47,42,6,-1)?.protected,true,'downward ray reaches ground')
const next=vertical(47,42,18,-1)
assert.equal(next.slab?.k,2)
assert(Math.abs(b.roofY(47,42)-next.point.y)<.06)
assert.equal(pulse(next).label,'Roof broken')
assert.equal(vertical(47,42,1.72),null,'opening goes through pitched native roof too')
assert.equal(vertical(47,42,18,-1)?.protected,true)
assert.equal(vertical(47,45,18,-1)?.slab?.k,2,'roof remains beside hole')
Object.assign(actor,{x:47,z:42,level:plan.floor(1)})
for(let i=0;i<32;i++){
  const y=actor.level
  update()
  assert(y>=actor.level&&y-actor.level<.58,'bounded descent')
}
assert.equal(actor.level,b.base)
place(-44,-99,0)
assert(!homes.active.has(address))
place(47,42)
assert.equal(vertical(47,42,1.72),null,'both holes persist on return')
assert.equal(vertical(47,42,18,-1)?.protected,true)
homes.reset()
place(47,42)
assert.equal(vertical(47,42,1.72)?.slab?.k,1)
assert.equal(vertical(47,42,18,-1)?.slab?.k,2)
console.log('PASS opposing rays through floor and pitched roof, unbroken ground, falling, streaming and reset')

// An outside hit between stories must cut across the slab too.
place(54.99,44,0)
const edge=cast(55,plan.floor(1)-.37,44,-1,0)()
assert(edge?.face&&Math.abs(edge.point.x-51.7)<.025)
assert(pulse(edge)?.broken)
live=homes.active.get(address)
assert(live.panels.hole(1,51,44,.16))
assert(!live.panels.hole(1,49,44,.1))
assert(!live.panels.hole(0,51,44))
const up=vertical(51,44,1.72)
assert(!up||up.point.y>plan.floor(1)+1,'floor and ceiling cut together')
const upper=homes.hits.trace(vector(55,plan.floor(1)+.57,44),vector(-1,0,0),75)
assert(!upper||upper.distance>4&&!upper.sealed,'exposed upper wall')
assert(cast(55,plan.floor(1)+1.98,44,-1,0)()?.distance<3.36,'upper wall intact beyond the same blast')
homes.reset()
console.log('PASS one impact across two storeys and ceiling')
}
const bytes=readFileSync('studio/ebbas/historical.zip')
enableEbbasCandidate(true,bytes,false,rundelen)
const street=streets.find(a=>a.id==='MMA-EBBAS-HUS')
const {scene,barriers}=await street.loadShell(bytes)
outside.block.add(scene)
outside.boxes.push(...barriers)
const local=bank.around(479,-284)
assert(!local.some(b=>b.id==='malmo:635202'),'museum retained')
const neighbours=local.filter(b=>b.legacy).map(b=>assignPortals(b,()=>false))
assert.equal(neighbours.length,2)
assert.deepEqual(neighbours.map(b=>b.top).sort((a,b)=>a-b),[8.7,10.5])
for(const b of neighbours){
  assert(b.proxies.size>80&&b.doors.length>0&&floorPlan(b)?.lift)
  assert(b.doors.every(d=>cities.malmo.doors[d.slot]))
}
const offices=bank.around(451.05,-277.76).find(b=>b.id==='malmo:936091')
const shared=assignPortals(offices,()=>false).doors.find(d=>d.aliases?.includes('MMA-EBBAS-HUS.entry.0'))
assert(shared&&shared.slot.startsWith('mma.'))
const claimed=assignPortals(offices,slot=>slot===shared.aliases[0])
assert(!claimed.doors.some(d=>d.slot===shared.slot),'a shared claim blocks both original names')
console.log('PASS installed street return walls, shared door slot claim, museum exclusion')

// A building passage is still a public path. A stepped high-rise uses
// the measured height and storey count of each wing, never a giant prism.
function wings(id,rings){
  const found=new Map()
  for(const ring of rings)for(const b of bank.around(...xz(...ring[0])))
    if(b.id.split(':wing.')[0]==='malmo:'+id)found.set(b.id,b)
  assert.equal(found.size,rings.length)
  return [...found.values()].map(q=>assignPortals(q,()=>false))
}
const arcade=data.houses.find(q=>q.id===344550)
const blocks=wings(arcade.id,arcade.pass.walls.map(p=>p[0]))
assert(blocks.every(b=>floorPlan(b)?.lift))
assert.equal(new Set(blocks.flatMap(b=>b.doors.map(d=>d.slot))).size,14)
for(const [,,[a,c]] of arcade.pass.ways){
  const [x,z]=xz((a[0]+c[0])/2,(a[1]+c[1])/2)
  assert(!blocks.some(b=>contains(b,x,z)))
  assert(!city.nav.solid(x,z,1.77,.08,.29))
}
const complex=data.houses.find(q=>q.id===472750)
const towers=wings(complex.id,complex.towers.map(t=>t.ring))
for(const b of towers){
  const p=floorPlan(b)
  assert(p?.lift&&p.hatch)
  assert.equal(p.hatch.y,b.top)
}
assert(towers.some(b=>b.floors===2&&b.top===8))
assert(towers.some(b=>b.floors===25&&b.top===85))
console.log('PASS open arcade paths, distinct paired doors and separate Malmö Live roof heights')

// An ordinary validated-size, doorless V2 house still has collision, walls
// and a roof. No fabricated entry or added upload metadata is needed.
const ring=[[-8,-7],[8,-7],[8,7],[-8,7]]
const home={ring,levels:2,height:6.5,wall:'brick',roof:'clay'}
const pkg={name:'House',street:{version:2,houses:[home]}},before=JSON.stringify(pkg)
const asset={pkg,street:{doors:[]},world:(x,z)=>[10-z,20+x],here:(x,z)=>[z-20,10-x],
  group:new Group(),site:{kind:'area',mark:[1,2]},roomClear:(x,z,i)=>i===0}
outside.scene.add(asset.group)
const [house]=creatorBuildings(asset)
assert(!house.doors.length&&floorPlan(house)?.lift)
assert.equal(house.roofY(10,20),house.top+house.rise)
assert.equal(house.roofY(100,20),null)
assert.equal(JSON.stringify(pkg),before)
console.log('PASS doorless creator shell, rotated roof and unchanged data')
// The same three real levels exercised with the pointer in impacts.py.
// Here we can also sample the whole flight, reject a blocked exit and
// remove the landing between aim and launch. The headless city above
// contains the navigation data and no outside glass, so supply the
// impact at its measured contact. Browser checks cast against the mesh.
{
  const {lineTarget}=await import('../../src/play/roof-lines.js')
  const {launchPath}=await import('../../src/play/gear-rules.js')
  const nx=.993453,nz=.11424,wx=-83.86419465,wz=223.9717578
  const origin={x:wx+2.6*nx,z:wz+2.6*nz,level:0}
  const toward=Math.atan2(nx,nz),out=toward+Math.PI
  const aim=(yaw,pitch=0)=>lineTarget({player:actor,yaw,pitch,homes,clear:()=>0,legacy:()=>null})
  homes.reset()
  Object.assign(actor,origin)
  update()
  const a=homes.active.get('malmo:552874')
  assert(a)
  for(const k of [1,2,3]){
    a.load(k)
    const dist=p=>Math.hypot(p.x-wx,p.z-wz)
    const p=a.panels.list.filter(p=>p.exterior&&p.storey===k).sort((a,b)=>dist(a)-dist(b))[0]
    const hit=homes.hits.effect({a,p,point:vector(wx,a.plan.floor(k)+1.55,wz),
      face:{normal:vector(nx,0,nz),glass:false}},'puff')
    assert(hit.broken)
    update()
  }
  const route=[1,2,3,2,1,0]
  for(const [i,k] of route.entries()){
    if(i)assert(!aim(toward),'cannot cast through the opposite side of the room')
    const line=aim(i?out:toward,i<3?-.1:.46)
    assert.equal(line?.opening||0,k)
    assert.equal(line.down,i>=3)
    const path=launchPath({...actor},line)
    assert(path)
    if(i>0&&k>0){
      const q={},base=actor.level
      // At every inter-storey crossing the whole avatar goes around
      // the slab, not through its underside.
      for(let j=0;j<=60;j++){
        path.at(path.seconds*j/60,q)
        if(Math.abs(q.level-base)>.45&&Math.abs(q.level-line.level)>.45)
          assert((q.x-wx)*nx+(q.z-wz)*nz>.35)
      }
    }
    path.at(path.seconds,actor)
    update()
    assert.equal(homes.inside===a,k>0)
    if(k){
      assert(!a.panels.hole(k,actor.x,actor.z,.3))
      assert(Math.abs(actor.level-a.plan.floor(k))<.01)
    }
  }
  const held=aim(toward)
  assert.equal(held.opening,1)
  assert(a.panels.breakSlab(1,vector(held.x,held.level,held.z),1.82,'puff'))
  assert(!launchPath({...actor},held),'a vanished landing invalidates the wire')
  assert(!aim(toward)?.opening||!a.panels.hole(1,aim(toward).x,aim(toward).z,.3)||aim(toward).opening!==1)
  homes.reset()
  console.log('PASS three actual Malmö openings, two-way sill clearance, missing and stale floor checks')
}
