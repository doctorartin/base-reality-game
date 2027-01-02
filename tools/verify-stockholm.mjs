// Exercise the real map decoder, layout, sign allocator and mesh buffers.
// Three builds the scene without a renderer. Pixels and frame rates need
// the independent browser check. No network, tiles or database required.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {S,stops,nearestStop,landingAt,inStockholm,stockholmStop,lonLat} from '../src/stockholm/places.js'
import {level,low,high,flights,viaduct,edgeDistance,lejonbacken,palaceHeight} from '../src/stockholm/streets.js'
import {itinerary} from '../src/stockholm/sparvag.js'

const {abs,sin,cos,hypot}=Math
const paint=()=>{}
globalThis.document={createElement(){
  const canvas={}
  canvas.getContext=()=>new Proxy({
    canvas,createLinearGradient:()=>({addColorStop:paint}),
    createRadialGradient:()=>({addColorStop:paint}),
    getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  },{get:(o,k)=>k in o?o[k]:paint})
  return canvas
}}
globalThis.Path2D=class{moveTo(){}lineTo(){}closePath(){}}
registerHooks({load(url,ctx,next){
  if(url.endsWith('/stockholm/district.gz'))return {format:'module',shortCircuit:true,
    source:"import {readFileSync} from 'node:fs';export default readFileSync(new URL(import.meta.url))"}
  return next(url,ctx)
}})
const {makeStockholm}=await import('../src/stockholm/model.js')
const city=await makeStockholm()
const {nav,group,mats,tram,data,map,objects}=city
assert(data.buildings.length>=5600)
assert(data.water.length>60)
assert(objects.some(b=>Number.isFinite(b.seat)&&b.floor===low))
assert(mats.signs.drawn>=600)
assert.equal(mats.signs.missed,0,'Stockholm shop or poster lost from sign atlas')
let triangles=0,bytes=0
const seen=new Set()
group.traverse(({geometry:g,name})=>{
  if(!g||seen.has(g))return
  seen.add(g)
  const n=g.attributes.position.count
  assert(n>0&&g.boundingSphere&&Number.isFinite(g.boundingSphere.radius),name)
  for(const a of Object.values(g.attributes)){
    if(a.array instanceof Float32Array)assert(a.array.every(Number.isFinite),name+' invalid attribute')
    bytes+=a.array.byteLength
  }
  if(g.index){
    assert(g.index.array.every(v=>v<n),name+' invalid index')
    bytes+=g.index.array.byteLength
  }
  triangles+=(g.index?.count||n)/3
})
console.log('Stockholm geometry',data.buildings.length,'mapped volumes',seen.size,'geometries',
  Math.round(triangles),'triangles in scene',Math.round(bytes/1048576*10)/10,'MiB static geometry',mats.signs)
assert.equal(stops.length,30)
assert.equal(new Set(stops.map(s=>s.id)).size,stops.length)
assert(!inStockholm(0,0))
for(const stop of stops){
  const {spawn:[u,v],yaw:a,pitch:b,id}=stop
  let x=u-S,z=v-S,y=stop.y
  assert(inStockholm(u,v)&&edgeDistance(x,z)>0,id)
  assert.equal(landingAt(u,v),stop)
  assert.equal(stockholmStop(id),stop)
  assert.equal(nearestStop(u,v),stop)
  assert.deepEqual(lonLat(u,v),stop.ll)
  assert.equal(map.street(x,z,y),stop.label)
  assert(nav.clear(x,z,y,.47),id+' clearance')
  const camera=new T.Vector3(u+sin(a)*4.3,y+1.6+sin(b)*4.3,v+cos(a)*4.3)
  nav.protect(u,y+1.41,v,camera)
  assert(hypot(u-camera.x,v-camera.z)>4,id+' obstructed camera')
  for(let i=0;i<16;i++){
    x-=.19*sin(a);z-=.19*cos(a)
    assert(nav.clear(x,z,y),id+' blocked approach')
    y=level(x,z,y)
  }
}
assert(!nav.clear(1.3,0,0)&&!nav.clear(16,0,0),'fountain')
assert(!nav.clear(-86,4,0),'cannot jump down through wall')
assert(!nav.clear(-86,-23,low),'cannot walk underground beyond arcade')
for(const flight of flights)for(const dir of [1,-1]){
  let y=flight.start+(dir<0?flight.rise:0)
  for(let i=0;i<=138;i++){
    const u=flight.x-1+(2+flight.end-flight.x)*(dir>0?i:138-i)/138
    const [x,z]=flight.over?viaduct(u,0):[u,flight.z===4?10:23.4]
    assert(nav.clear(x,z,y),'stairway at '+x+', '+z)
    const h=level(x,z,y)
    assert(abs(h-y)<.09)
    y=h
  }
  assert(abs(y-flight.start-(dir>0?flight.rise:0))<.001)
}
for(const y of [0,high]){
  const p=viaduct(0,23)
  assert.equal(level(...p,y),y)
  assert(nav.clear(...p,y))
}
for(const dir of [-1,1]){
  let y=0
  for(let i=0;i<=680;i++){
    const u=(i*.2-68)*dir,p=lejonbacken(u,6)
    assert(nav.clear(...p,y,.39),'Lejonbacken')
    y=level(...p,y)
    assert(abs(y-palaceHeight(u))<.001)
  }
}
import {goldPoint,gradeAt,span,roadY} from '../src/stockholm/streets.js'
for(const k of [-20,-15.86,-9.6,-6.61,6.61,9.6,15.86,20]){
  let y=0
  for(let i=0;i<=(span+8)*4;i++){
    const u=k<0?span+4-i*.25:-4+i*.25
    const [x,z]=goldPoint(u,k)
    assert(nav.clear(x,z,y,1.15),'Slussbron lane at '+u+','+k)
    y=level(x,z,y)
    assert(abs(y-gradeAt(u))<.00001&&abs(roadY(x,z)-y)<.00001)
  }
}
import {liftTop,liftAt,otherFloor,spans} from '../src/stockholm/skywalk.js'
for(const [i,{x,z,dx,dz,length:L,a,r}] of spans.entries()){
  for(let v=i?.01:1;v<L-(i===spans.length-1?1.57:0);v+=.16){
    const u=x+v*dx/L,w=z+v*dz/L
    assert(nav.clear(u,w,liftTop,.4),'walkway blocked at '+u+','+w)
    assert.equal(level(u,w,liftTop),liftTop)
    if(v>3&&v<L-3)for(const k of [-1,1]){
      assert(!nav.clear(u+k*r*cos(a),w-k*r*sin(a),liftTop),'missing handrail')
    }
    if(!i&&v>9&&v<21)assert(nav.clear(u,w,0),'street beneath Gondolen')
  }
}
for(const [x,z] of [[-212.2,1461],[-237,1625]]){
  const lo=liftAt(x,z,0),hi=otherFloor(lo)
  assert(lo&&hi&&nav.clear(x,z,0,.4))
  assert.equal(hi.y,liftTop)
  assert.equal(liftAt(hi.x,hi.z,liftTop),hi)
  assert.equal(otherFloor(hi),lo)
  assert(nav.clear(hi.x,hi.z,liftTop,.4))
  for(const {x,z,y,yaw,pitch} of [lo,hi]){
    const cam=new T.Vector3(x+S+4.25*sin(yaw),y+1.55+pitch*4.25,z+S+4.25*cos(yaw))
    nav.protect(x+S,y+1.41,z+S,cam)
    assert(hypot(cam.x-x-S,cam.z-z-S)>4,'lift landing obstructed')
  }
}
console.log('PASS Katarinahissen, Lejonbacken, Slussbron, 30 Stockholm landings, cameras and approaches, three stairways in both directions and stacked streets')
const {out,back}=itinerary(data)
for(const route of [out,back]){
  assert(route.end>3300)
  for(let d=0;d<route.end;d+=.67){
    const [x,z]=route.point(d)
    assert(!nav.solid(x,z,3.54,.21,1.30),'rail envelope at '+x+', '+z)
  }
}
assert.equal(tram.fleet.length,5)
for(let t=0;t<6;t++){
  const prev=tram.fleet.map(({x,z})=>[x,z])
  for(let j=0;j<2000;j++)tram.tick(0,0,.1)
  tram.fleet.forEach(({x,z},i)=>assert(hypot(x-prev[i][0],z-prev[i][1])>3,'stuck tram '+i))
}
console.log('PASS both directions of line 7 and 20 simulated minutes of service')

// A real car contact clears precisely the visible furniture across
// multiple material batches. Survey, placement and camera probes cannot.
const {movingFixtures,resetStruck}=await import('../src/creator/displacement.js')
const motion=movingFixtures()
const records=[...nav.fixtures,...objects.filter(o=>o.debris)]
for(const q of records){
  const parts=q.debris.parts
  assert(parts.length&&parts.every(p=>p.attr?.array&&p.length>0&&(p.offset*3+p.length)<=p.attr.array.length))
}
for(const kind of ['lamp','sign','signal','bollard','tree','table','rack','bench']){
  const candidates=records.filter(b=>b.debris.kind===kind)
  assert(candidates.length,kind)
  let one=false
  for(const q of candidates){
    const {x,z}=q.debris
    if(kind==='bench'){
      assert(motion.strike(q.debris,-9,3))
    }else{
      if(!nav.solid(x,z,1.66,.15,.285))continue
      assert(!q.broken)
      if(nav.solid(x,z,1.66,.15,.285,null,b=>b===q.debris&&motion.strike(b,12,3)))continue
      assert(!nav.solid(x,z,1.66,.15,.285))
    }
    assert(q.broken)
    motion.step(.129)
    assert(q.debris.saved.some(t=>t.attr.array[t.offset*3+1]!==t.src[1]),'visible '+kind)
    one=true
    break
  }
  assert(one,'clear '+kind)
}
motion.step(1)
resetStruck(records)
for(const q of records)assert(!q.broken)
console.log('PASS restored contacts across',records.length,'Stockholm street props')
