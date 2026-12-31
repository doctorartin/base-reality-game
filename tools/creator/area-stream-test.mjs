// Private combined previews. No network, publication, database or saved files.
// Use the actual renderer, boundaries and vehicle tests with a stub 2D canvas.
import '../malmo/headless.mjs'
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {registerHooks} from 'node:module'
import {Scene,DirectionalLight} from 'three'
import {blockSelection,surveyFrame,project} from '../../src/creator/site.js'
import {privateCity,cityPoint} from '../../src/creator/city-stream.js'
import {localPlan} from '../../src/creator/preview-map.js'
import {edgeDistance} from '../../src/creator/contract.js'
import {vehicleMargin} from '../../src/playable.js'

const queue=[],requests=[]
const canvas=document.createElement
document.createElement=()=>{
  const c=canvas(),ctx=c.getContext()
  c.style={};c.getContext=()=>ctx
  ctx.measureText=s=>({width:s.length*10})
  ctx.createImageData=(w,h)=>ctx.getImageData(0,0,w,h)
  return c
}
Object.assign(document,{body:{dataset:{}},getElementById:document.createElement,querySelector:()=>null})
Object.assign(globalThis,{window:globalThis,location:new URL('https://playtest.invalid/?draft=d0'),
  matchMedia:()=>({matches:false}),Image:class{},requestIdleCallback:f=>queue.push(f),
  fetch:async path=>{requests.push(path);throw Error('Network disabled for this test')}})
registerHooks({load(url,ctx,next){
  if(/\.(webp|svg|md|zip)$/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'}
  return next(url,ctx)
}})
const {sharedMap}=await import('../../src/creator/runtime.js')
const {packageBlocked}=await import('../../src/play/mobility.js')
const atlas=JSON.parse(gunzipSync(file('src/creator/registry.gz')))

function synthetic(atlas,grid=false,point=[10,55]){
  const origin=surveyFrame(point).geo
  const selections=Array.from({length:8},(_,i)=>blockSelection(project(origin,grid?[i%4*100,i<4?0:400]:[i*100,0]),
    [[-50,-200],[50,-200],[50,200],[-50,200]]))
  const plan={name:'Offline approach test',cityId:'1',scale:'centre',chunks:selections}
  const chunks=selections.map((selection,i)=>({
    format:'base-reality.place/3',name:'Street '+i,credit:'Synthetic traversal check',detail:'approximate',
    pin:atlas.pin,selection,joins:[],meshes:[],
    street:{version:3,ground:'pavement',lanes:[[-49.9,165,49.9,165,8]],
      houses:[{id:'house',ring:[[-15,-50],[15,-50],[15,-20],[-15,-20]],wall:'lime',roof:'flat',levels:3}]},
    objects:[{id:'car',mesh:'br/car@1',x:0,z:162,turn:0},
      {id:'tree',mesh:'br/tree@1',x:8,z:80,turn:0}]
  }))
  return {format:'base-reality.city/1',name:plan.name,plan,chunks}
}

function saved(pkg){
  const ids=pkg.chunks.map((_,i)=>'d'+i)
  const rows=new Map([['root',{id:'root',ids,name:pkg.name,cityPlan:pkg.plan}]])
  for(const [i,part] of pkg.chunks.entries()){
    const id=ids[i]
    rows.set(id,{id,package:part,cityRoot:'root',
      // Caller-supplied links cannot cause movement, reads or mounts.
      place:{batch:'root',ordinal:i,links:[{id:'another-draft',ll:[0,0]}]}})
  }
  return rows
}
const read=(rows,id='d0',reads=[])=>privateCity({draft:rows.get(id),place:{id}},atlas,async id=>{
  reads.push(id);return rows.get(id)
})
const idle=()=>{
  for(let n=0;queue.length;n++){assert(n<500);queue.shift()()}
}
function enter(malmo){
  const scene=new Scene(),sun=new DirectionalLight(),player={x:0,z:0},active=[],mounted=new Map()
  const outside={scene,people:[],sky:{material:{}},malmo}
  scene.add(sun)
  let occupied=null,mounts=0
  const city=sharedMap(outside,player,p=>active.push(p?.ordinal),asset=>{
    const id=asset.place.id
    assert(!mounted.has(id))
    mounted.set(id,asset);mounts++
    return ()=>{mounted.delete(id)}
  },()=>occupied)
  return {city,player,active,mounted,sun,get mounts(){return mounts},drive:a=>{occupied=a}}
}
const rows=saved(synthetic(atlas)),reads=[]
const entry=await read(rows,'d0',reads)
const test=enter(),{city,player,active,mounted,sun}=test
const first=city.load(entry)
Object.assign(player,{x:first.startX,z:first.startZ})
await city.refresh()
city.tick(0);idle()
assert.deepEqual(active,[0])
assert.deepEqual([...mounted.keys()],['d0','d1'])
assert.equal(reads.length,8)
assert.equal(entry.area.parts.size,8)
assert.equal(entry.place.buildName,'Offline approach test')
assert.equal(entry.area.perimeter.length,1)
assert.equal(city.clear(...entry.area.parts.get('d7').site.game[0]),false,'unloaded ground must stay blocked')
assert(Math.abs(cityPoint(first.site,first.place.links[0].ll)[1]-player.z)>155,'far from sampled seam point')

// Only the outer perimeter is stroked. The radar has real lane and house
// data for every section even before distant meshes have been allocated.
let outlines=0,lanes=0,houses=0
const radar=document.createElement().getContext()
radar.stroke=()=>{if(radar.strokeStyle==='#275450')outlines++;else lanes++}
radar.moveTo=(x,z)=>{if(x===-15&&z===-50)houses++}
city.draw(radar,.25,player.x,player.z)
assert.deepEqual([outlines,lanes,houses],[1,8,8])

const {leaf,display}=entry.area.atlases
const disposed=[0,0,0]
for(const [i,obj] of [leaf,leaf.map,display].entries())obj.addEventListener('dispose',()=>disposed[i]++)
function verifyAssets(){
  for(const a of mounted.values()){
    const mats=a.street.mats,shader={uniforms:{},vertexShader:'',fragmentShader:''}
    assert.equal(mats.leaf,leaf)
    mats.ink.onBeforeCompile(shader)
    assert.equal(shader.uniforms.mmFace.value,display)
    assert.equal(a.place.batch,'root')
    if(a!==first){
      if(entry.area.atlases.lighting)assert.equal(mats.ao,first.street.mats.ao)
      else assert.notEqual(mats.ao,first.street.mats.ao)
      assert.notEqual(mats.label.map,first.street.mats.label.map)
    }
  }
  assert.deepEqual(disposed,[0,0,0])
}
verifyAssets()

// Continuous route down the entire street. Start on foot, cross a
// non-entry join and return. Then travel in both directions using the
// native car and installed fleet bounds from a pinned non-entry scene.
const origin=first.site.game[0][0]
player.x=origin;city.tick(.2)
assert(queue.length)
player.x=first.startX;city.tick(.04);idle()
assert.equal(test.mounts,2,'stale work discarded after turning back')
let car,from=player.x-origin
function travel(to,starveIdle=false){
  const step=Math.sign(to-from)*(car?1.32:.2)
  while(Math.abs(to-from)>.001){
    from+=Math.abs(to-from)<Math.abs(step)?to-from:step
    const x=origin+from,z=player.z
    assert(city.clear(x,z),'crossing denied at '+from)
    if(car){
      assert(vehicleMargin(car,x,z,1,0)>24,'false vehicle limit at '+from)
      assert(!packageBlocked(car,x,z,1,0))
      assert(!packageBlocked({...car,kind:'compact'},x,z,1,0))
    }
    player.x=x
    city.tick(.04)
    if(!starveIdle)idle()
    assert(city.current)
    if(from>-20)assert(city.current.distance(x,z)>24,'false pedestrian limit')
    assert(mounted.size<=4)
    assert.equal(mounted.get('d0'),first)
    if(car)assert.equal(mounted.get('d1'),car.place)
    assert.equal(sun.target.position.x,city.current.site.game[0][0])
  }
}
travel(210,true)
assert(queue.length,'test withheld idle work during two crossings')
idle()
let released=0
mounted.get('d2').street.mats.ao.addEventListener('dispose',()=>released++)
travel(100)
assert.deepEqual(active,[0,1,2,1])
car={place:city.current,length:4.5,width:1.93,angle:0}
assert(car.place.street.car)
test.drive(car.place)
travel(700)
assert.equal(released,entry.area.atlases.lighting?0:1)
assert.equal(first.group.visible,false,'a distant pinned scene stays off the GPU')
assert.equal(city.clear(origin+700,18000-35),false,'house collider')
assert.equal(city.clear(origin+751,player.z),false,'actual end of the area')
assert(packageBlocked(car,origin+700,18000-35,1,0))
assert(vehicleMargin(car,origin+749,player.z,1,0)<0)
assert.deepEqual(active,[0,1,2,1,2,3,4,5,6,7])
verifyAssets()
const endMounts=test.mounts
for(let i=0;i<5;i++){travel(640);travel(660)}
assert.equal(test.mounts,endMounts,'no mounting churn while straddling a join')
travel(95)
assert.deepEqual(active.slice(-6),[6,5,4,3,2,1])
car=null;test.drive(null)
travel(0)
assert.equal(city.current,first)
assert.equal(first.group.visible,true)
verifyAssets()
assert.equal(reads.length,8,'no storage reads during play')
assert.deepEqual(requests,[],'no catalog or public place request')
for(const a of [...mounted.values()].reverse()){a.detach();a.dispose()}
assert.equal(released,1,'contact texture is released exactly once')
assert.deepEqual(disposed,[1,1,1],'only the arrival releases the shared resources')
console.log('PASS 8 connected sections on foot and with vehicle collision probes, forward and back,',test.mounts,'mounts, one exterior, no public reads')

const junction=enter()
const root=junction.city.load(await read(saved(synthetic(atlas,true))))
const j=junction.city
Object.assign(junction.player,{x:root.startX,z:root.startZ})
await j.refresh()
function move(x,z){
  const p=junction.player,dx=origin+x-p.x,dz=18000+z-p.z,n=Math.ceil(Math.hypot(dx,dz)/3)
  for(let i=0;i<n;i++){
    p.x+=dx/n;p.z+=dz/n
    assert(j.clear(p.x,p.z))
    j.tick(.1);idle()
    if(p.x>origin+99)assert(j.current.distance(p.x,p.z)>24)
  }
  for(let i=0;i<5;i++){j.tick(.2);idle()}
}
move(0,164);move(100,164)
const away=j.current
junction.drive(away)
move(174,164);move(225,180);move(247,197)
assert.equal(junction.mounted.size,6)
assert.equal(junction.mounted.get('d1'),away)
assert(j.current.distance(origin+250,18200)>24)
assert(vehicleMargin({place:away,length:4.5,width:1.93},origin+250,18200,1,0)>24)
move(251,201)
assert.equal(j.current.place.ordinal,7)
move(302,280)
assert.equal(junction.mounted.size,4)
const settled=junction.mounts
move(302,280)
assert.equal(junction.mounts,settled)
console.log('PASS warm four-way junction, occupied and arrival pins, shrink to four scenes')

const legacy=await read(rows,'d3')
assert.deepEqual(legacy.site.game[0],[18000,18000])
assert.equal(legacy.place.ordinal,3)
for(const [change,step] of [
  [r=>r.delete('d7'),'preview.missing'],
  [r=>r.get('d7').package.pin='wrong','preview.invalid'],
  [r=>r.get('d6').cityRoot='other','preview.invalid'],
  [r=>r.get('root').ids[7]='d0','preview.invalid']
]){
  const broken=structuredClone(rows);change(broken)
  await assert.rejects(read(broken),{step})
}
await assert.rejects(privateCity({draft:rows.get('d0'),place:{id:'d0'}},atlas,async()=>{throw Error('offline')}),{step:'preview.storage'})
console.log('PASS direct legacy entry, reject missing, stale, mixed or duplicate parts and failed storage')

// Optional local City Builder Kit outputs. Each test stages at one approach,
// then crosses the actual opening in short steps without another load.
for(const filename of process.argv.slice(2)){
  const batch=saved(JSON.parse(file(filename)))
  const data=await read(batch)
  const {city,player,mounted,active}=enter()
  const primary=city.load(data)
  Object.assign(player,{x:primary.startX,z:primary.startZ})
  await city.refresh()
  city.tick(0);idle()
  const all=data.area.parts
  function cross(a,b){
    const from=all.get(a),to=all.get(b)
    const link=from.place.links.find(l=>l.id===b)
    const [x,z]=cityPoint(primary.site,link.ll)
    for(let i=0;i<32;i++){
      const dx=Math.cos(i*Math.PI/16),dz=Math.sin(i*Math.PI/16)
      const steps=Array.from({length:21},(_,j)=>[x+dx*(j-10)*.08,z+dz*(j-10)*.08])
      if(edgeDistance(from.ring,...steps[0])<.4||edgeDistance(to.ring,...steps.at(-1))<.4||
          !city.clear(...steps[0]))continue
      ;[player.x,player.z]=steps[0]
      for(let n=0;n<4;n++){city.tick(.2);idle()}
      if(!steps.every(p=>city.clear(...p)))continue
      assert.equal(city.current.place.id,a)
      for(const [x,z] of steps){
        Object.assign(player,{x,z})
        city.tick(.04);idle()
        assert(city.current)
      }
      assert.equal(city.current.place.id,b)
      assert.equal(city.current.place.buildName,data.place.buildName)
      assert.equal(mounted.get('d0'),primary)
      return
    }
    assert.fail('No through passage at '+a+' → '+b)
  }
  const b=data.place.links.find(l=>all.get(l.id).place.links.length>1).id
  const c=all.get(b).place.links.find(l=>l.id!=='d0').id
  cross('d0',b);cross(b,c);cross(c,b);cross(b,'d0')
  console.log('PASS',all.size,'parts, staged crossings',active.join(' → '))
}
// The private map reads only the loaded document and its validated data.
// Picking a location should never bring a new scene into memory until
// the player confirms, even when it is on the other side of the city.
{
  const {city,player,mounted}=enter()
  assert.equal(city.previewPlan(),undefined)
  const whole=await read(saved(synthetic(atlas)))
  const start=city.load(whole)
  Object.assign(player,{x:start.startX,z:start.startZ})
  city.tick(0);idle()
  const initial=[...mounted.keys()]
  const source=city.previewPlan()
  let permitted=true,moves=0
  const map=localPlan({...source,free:()=>permitted,spawn(x,z,m){
    assert(m.clear(x,z))
    Object.assign(player,{x,z})
    city.tick(.04);idle();moves++
    assert.equal(city.current,m)
    return true
  }})
  assert.equal(map.parts.length,8)
  assert.equal(map.choose(0,0),undefined)
  assert.equal(map.choose(NaN,1),undefined)
  assert(!map.visit(null))
  const part=map.parts.at(-1),at=(x,z)=>project(part.site.game,[x,z])
  const wall=map.choose(...at(0,-35))
  assert(wall.near&&wall.p===part)
  const far=map.choose(...at(-30,20))
  assert(far&&!far.near)
  assert(!map.visit({...far,x:0,z:0}))
  assert(!map.visit({...far,x:NaN}))
  assert(!map.visit({...far,p:map.parts[0]}))
  const [x,z]=at(0,-35)
  assert(!map.visit({...far,x,z}))
  permitted=false
  assert(!map.visit(far),'space taken after picking')
  permitted=true
  assert.deepEqual([...mounted.keys()],initial)
  assert.equal(moves,0)
  for(const i of [7,0,6,2,5,3,4,1]){
    const p=map.parts[i],pick=map.choose(...project(p.site.game,[-30,20]))
    assert(pick.p===p&&map.visit(pick))
    assert(city.current.group.visible)
    assert.equal(city.current.place.ordinal,i)
    assert(mounted.size<=4&&mounted.has('d0'))
  }
  assert.equal(moves,8)
  console.log('PASS private map, eight nonadjacent spawns, solid walls, invalid taps, revalidation and bounded residency')
}
assert.deepEqual(requests,[])

// Combined drafts inside the regional field use its true coordinate frame.
// Keep the original eight-section remote tests to catch false admission.
{
  const area=await read(saved(synthetic(atlas,false,[13.015,55.58])))
  assert.equal(area.area.regional,true)
  const probes=new Set(),routes=[]
  const local=enter({
    field:{link(ring,hit){assert(ring.length>2);probes.add(hit);return ()=>assert(probes.delete(hit))}},
    nav:{test(){return null},car(){return null}}
  })
  const {city,player,mounted}=local
  const original=city.load(area)
  const at=x=>{
    const [u,v]=project(original.site.game,[x,32])
    Object.assign(player,{x:u,z:v})
  }
  async function pump(n=60){
    for(let i=0;i<n;++i){idle();await new Promise(r=>setImmediate(r))}
  }
  at(0)
  assert(city.mounted('root')&&!city.mounted('d0'))
  assert(original.regional&&original.startX!==18000)
  city.tick(.85);local.drive(original)
  await pump()
  for(const x of [-80,0,100,200,300,400,500,600,700,780,700,600,500,400,300,200,100,0]){
    at(x)
    city.tick(.8)
    await pump()
    city.tick(.05)
    if(x<0||x>700){
      assert(!city.current&&!city.remote)
      assert.equal(city.clear(player.x,player.z),null,'no synthetic perimeter across the real street')
    }else{
      assert.equal(city.current?.place.ordinal,x/100)
      assert(city.connected&&!city.remote&&city.current?.place.draft)
    }
    assert(mounted.size<=6&&mounted.has('d0')&&probes.size===mounted.size)
    routes.push(city.current?.place.ordinal??'-')
  }
  at(-80);city.tick(.01);await pump()
  const check=city.ready('root')
  await pump(500)
  assert(await check)
  const members=[...area.area.parts.values()].map(({site,pkg,place})=>({
    site,pkg,place:{...place,id:'p'+place.ordinal,batch:'p0',draft:false,rev:1,by:''}
  }))
  const bad=structuredClone(members)
  bad.at(-1).place.ordinal=0
  assert.throws(()=>city.promote('root',bad[0],bad))
  assert(city.mounted('root')&&city.previewPlan())
  const live=probes.size,pose={...player}
  city.promote('root',members[0],members)
  assert.equal(city.primary.asset,original)
  assert.equal(city.primary.place.id,'p0')
  assert(!city.primary.area&&!city.previewPlan()&&!city.mounted('root'))
  assert.equal(probes.size,live);assert.deepEqual(player,pose)
  assert.deepEqual(requests,[])
  console.log('PASS regional combined overlay, bounded residency and in-place promotion',routes.join(' '))
}

const {quality}=await import('./street-quality-test.mjs')
await quality(atlas,synthetic(atlas).chunks[0])
