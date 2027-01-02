// Static geometry and clearance test against the shipped postcode atlas.
// --write updates just the supplemental labels for hand-authored surfaces.
// The production game does not need Node, a tile API or any of these tools.
import './headless.mjs'
import assert from 'node:assert/strict'
import {Vector3,Ray,Group,MeshBasicMaterial} from 'three'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {printRoom,spec,printWidth,printHeight} from '../../src/malmo/lettering.js'
import {Batch} from '../../src/stockholm/geometry.js'
import {checkStairs} from './terrace.mjs'
import {bays} from '../../src/malmo/parking.js'
import {stops,walks,xz,es,edge,bearing} from '../../src/malmo/places.js'

const {returnStreets,rundelen}=await import('../../src/malmo/ellenbogen.js')
const {verifySeats}=await import('./seating.mjs')
const {load}=await import('../../src/malmo/data.js')
const {stationPlay}=await import('../../src/malmo/station-play.js')
const {coach,coachProfile,cars,outline}=await import('../../src/malmo/trains.js')
const {collectSights}=await import('../../src/malmo/sights.js')
const {navigation}=await import('../../src/malmo/navigation.js')
const {segmentIndex,kerbSigns}=await import('../../src/malmo/paving.js')
const {populate,drawItem}=await import('../../src/malmo/furniture.js')
const {prepareHouses,paintHouse,hipFaces}=await import('../../src/malmo/facades.js')

const file=name=>new URL('../../src/malmo/'+name,import.meta.url)
assert.equal(createHash('sha256').update(readFileSync(file('plan.json'))).digest('hex'),
  '3c315f85c43d5a887493e82bc950ba09c9a90877d9cdf2670873aed2950ff9c3',
  'Keep the agreed footprint and route seed intact')
const data=await load()
assert.equal(new Set(data.houses.map(q=>q.id)).size,data.houses.length,'Ambiguous building key')
const nav=navigation(data),roads=segmentIndex(data),room=printRoom(),ready=new Set(),extra=new Map()
let listed=false
const mats={letter(...a){
  const job=spec(...a)
  if(listed){
    if(!ready.has(job.key)&&!extra.has(job.key)){
      assert.notEqual(typeof job.args[4],'function',job.key+' must have a serializable drawing style')
      assert(Number.isFinite(job.W)&&Number.isFinite(job.H),job.key)
      extra.set(job.key,job.args)
    }
  }else{
    ready.add(job.key)
    room.letter(...a)
  }
  return [0,0,1,1]
}}
kerbSigns(mats)
const anchors=collectSights(data,nav)
const {props,seats}=populate(data,nav,roads,mats)
verifySeats(nav,seats)
checkStairs(nav,data,seats)
for(const [id,i,,a,b] of returnStreets){
  const q=data.houses.find(h=>h.id===id)
  const match=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1])<.001
  assert.ok(match(q.ring[(i+1)%q.ring.length],a)&&match(q.ring[i],b),'Rundelen parcel moved '+id)
}
const doors=rundelen()
assert.equal(doors.length,16,'Preserve Ebbas hus room ids')
for(const [i,[,x,z,nx,nz]] of doors.entries()){
  assert.ok(nav.safe(x+nx*1.584,z+nz*1.584),'Approach to room '+i)
  assert.ok(!nav.safe(x-nx*.336,z-nz*.336),'Missing wall behind room '+i)
}
console.log('Snapperupsgatan',doors.length,'entrances')
prepareHouses(data,mats)
listed=true
const writer=process.argv.includes('--write')
const issues=[]
function polygonArea(poly){
  return poly.reduce((sum,r,i)=>{
    const double=r.reduce((n,[x,z],j)=>{
      const [u,v]=r[(j+1)%r.length]
      return n+x*v-z*u
    },0)
    return sum+Math.abs(double)*(i?-.5:.5)
  },0)
}
let courtyardChecks=0
for(const q of data.houses){
  if(q.poly.length<2||!q.rise||!q.hip.length)continue
  const slopes=hipFaces(q.poly,q.hip,q.h,q.rise)
  const projected=slopes.reduce((n,face)=>n+polygonArea([face.map(([x,,z])=>[x,z])]),0)
  const enclosed=q.hip.reduce((n,hip)=>n+polygonArea(hip),projected)
  if(Math.abs(enclosed-polygonArea(q.poly))>.001)issues.push([q.id,'covered court',enclosed,polygonArea(q.poly)])
  courtyardChecks++
}
console.log(courtyardChecks,'open courts in pitched roofs')
// Check both a parked body and the existing bicycle pull-out. Add the
// *parked* silhouettes only to this test grid (the game has movable
// sections for each). Walk all four lines and every passage with them.
for(const [e,s,a,type] of bays){
  const bus=type==='bus',bike=type==='bike'
  const length=bus?17.56:bike?1.79:4.5,width=bus?2.68:bike?.51:1.93
  const C=Math.cos(a+bearing),S=Math.sin(a+bearing)
  const [x,z]=xz(e,s)
  if(nav.car({bus,bike,length},x,z,C,S)||edge(x,z)<13||
    bike&&nav.car({bike,length},x+1.58*C,z-1.58*S,C,S))
    issues.push(['parking',e,s,type])
  nav.block(e,s,length,width,a,bus?3.19:bike?1.08:1.54)
}
console.log(bays.length,'kerbside vehicles')
for(const p of stops){
  const hit=nav.test(...es(...p.spawn))
  if(hit||edge(...p.spawn)<.3)issues.push([p.id,'start',hit?.type||'edge'])
}
function trace(id,line,clip=false){
  let d=0,outside=0,samples=0
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[u,v]=line[i],length=Math.hypot(u-x,v-z)
    const n=Math.max(1,Math.ceil(length/.08))
    d+=length
    for(let j=0;j<=n;j++){
      const e=x+(u-x)*j/n,s=z+(v-z)*j/n
      if(clip&&edge(...xz(e,s))<.32)continue
      const hit=nav.test(e,s)
      if(hit){
        issues.push([id,i,e.toFixed(2),s.toFixed(2),hit.type,hit.house?.id,hit.prop?.kind])
        return
      }
      if(typeof id==='string'&&edge(...xz(e,s))<.32)outside++
      samples++
    }
  }
  if(outside)issues.push([id,'crosses boundary',outside])
  if(typeof id==='string')console.log(id,Math.round(d)+' m',samples+' capsule tests')
}
for(const [id,line] of Object.entries(walks))trace(id,line)
trace('Malmöhusbron',[[-785.53,375.255],[-779.72,384.9],[-766.855,420.968],[-766,425.1],
  [-764.23,431.03],[-761.78,438.8],[-760.5,443.15],[-755.1,452.31]])
const spans=data.roads.filter(r=>r.span!==undefined)
assert(spans.length>=97, 'Retain the mapped bridge links')
for(const {span,line} of spans)trace(span,line,true)
console.log(spans.length,'bridge paths')
const visited=new Set()
for(const h of data.houses)for(const [id,name,line] of h.pass?.ways||[]){
  if(visited.has(id))continue
  visited.add(id);trace(id,line)
}
trace('Barometergatan crossing',[[-1579,-706.615],[-1550,-713.372]])
const channel=nav.test(-1560.68,-697)
assert.equal(channel?.type,'bank','Keep water beneath the Barometergatan walk')
assert(visited.size>=48,'Keep the surveyed passages and covered sidewalks open')
assert.equal(data.houses.filter(q=>q.pass?.columns).length,5,'Maintain all five colonnade footprints')

// The capsule test can't catch walls painted over an invisible opening.
// Cast at shin, chest and eye height along the centre and both shoulders
// of each surveyed trace against the finished near AND distance batches.
const A=new Vector3(),B=new Vector3(),C=new Vector3(),hit=new Vector3(),ray=new Ray()
let rays=0
function portalCheck(q,b,high){
  for(const [id,,line] of q.pass?.ways||[]){
    next: for(let n=1;n<line.length;n++){
      const [x,z]=line[n-1],[u,v]=line[n]
      const dx=u-x,dz=v-z,D=Math.hypot(dx,dz)
      if(!D)continue
      const L=Math.min(x,u)-.21,R=Math.max(x,u)+.21,T=Math.min(z,v)-.21,F=Math.max(z,v)+.21
      if(q.l>R||q.r<L||q.t>F||q.d<T)continue
      ray.direction.set(dx/D,0,dz/D)
      for(const g of b.bins.values()){
        for(let j=0;j<g.idx.length;j+=3){
          A.fromArray(g.p,g.idx[j]*3)
          B.fromArray(g.p,g.idx[j+1]*3)
          C.fromArray(g.p,g.idx[j+2]*3)
          if(Math.min(A.y,B.y,C.y)>1.65||Math.max(A.y,B.y,C.y)<.31||
             Math.min(A.x,B.x,C.x)>R||Math.min(A.z,B.z,C.z)>F||
             Math.max(A.x,B.x,C.x)<L||Math.max(A.z,B.z,C.z)<T)continue
          for(const y of [.364,.993,1.622])for(const w of [0,.18,-.18]){
            rays++
            ray.origin.set(x+w*dz/D,y,z-w*dx/D)
            if(!ray.intersectTriangle(A,B,C,false,hit)||hit.distanceTo(ray.origin)>D+.002)continue
            issues.push(['painted wall in walkway',q.id,id,high,hit.toArray().map(a=>+a.toFixed(2))])
            break next
          }
        }
      }
    }
  }
}
// Verify both profile and near geometry without retaining the entire city.
let near=0,far=0
const check=(id,b,high)=>{
  for(const g of b.bins.values()){
    const n=g.p.length/3
    for(const a of [g.p,g.uv,g.c]){
      if(!a.every(Number.isFinite))throw Error('Non-finite vertex in '+id)
    }
    assert.equal(g.uv.length,2*n,id)
    assert.equal(g.c.length,3*n,id)
    assert(g.idx.every(k=>k>=0&&k<n),id+' has an invalid triangle')
    if(high)near+=g.idx.length/3
    else far+=g.idx.length/3
  }
}
for(const high of [false,true]){
  for(const {q,build} of anchors){
    const b=new Batch(mats)
    build(b,q,high)
    if(q.pass)portalCheck(q,b,high)
    check(q.name||String(q.id),b,high)
  }
  for(const q of data.houses){
    if(q.old||q.custom)continue
    const b=new Batch(mats)
    paintHouse(b,q,high)
    if(q.pass)portalCheck(q,b,high)
    check('Lot '+q.id,b,high)
  }
  for(const p of props){
    if(!high&&!p.far&&p.kind!=='tree')continue
    const b=new Batch(mats)
    drawItem(b,p,high)
    check(p.kind,b,high)
  }
}
console.log('Passage line / triangle checks',rays)
// Coaches move independently of the static landmark cells. Reserve all
// their labels in the same atlas and check the moving meshes as well.
for(const x of [-43.1,-25.2,-7.3,10.6])for(let m=65;m<=87;m+=.2)
  assert(nav.safe(x,-m,0,.34),'Blocked platform gate at '+[x,-m])
// At half-metre intervals and both buffers, check every boarding side.
const rail=stationPlay({data,group:new Group()},{boxes:[]},null,(x,z)=>nav.safe(x,z,0,.34))
assert.equal(rail.trains.length,3,'Expected all three station trains')
let tested=0
for(const train of rail.trains){
  assert(train.first<train.homeM&&train.homeM<train.last)
  for(let m=train.first;m<train.last+.5;m+=.5){
    train.layout(Math.min(m,train.last))
    for(const door of train.doors){
      assert(rail.landing(door),train.model.id+' no platform at '+[door.x,door.z])
      tested++
    }
  }
}
console.log('Train doors on usable platforms',tested)
const paint=new MeshBasicMaterial()
for(const model of Object.values(cars))for(let j=0;j<outline(model,j).n;j++){
  const materials={...mats,ink:paint,glass:paint,label:paint}
  const {root}=coach(materials,model,j,model===cars.silver?1:-1)
  root.add(coachProfile(materials,model,j))
  root.traverse(o=>{
    if(!o.isMesh)return
    for(const v of Object.values(o.geometry.attributes))assert(v.array.every(Number.isFinite),root.name)
    assert(o.geometry.index.array.every(k=>k<o.geometry.attributes.position.count),root.name)
    o.geometry.dispose()
  })
}
paint.dispose()
const extras=[...extra.values()]
room.lock(extras)
const target=file('marquees.json')
const encoded='[\n'+extras.map(a=>'  '+JSON.stringify(a)).join(',\n')+'\n]\n'
console.log('Buildings',data.houses.length,'draw groups',anchors.length,'props',props.length,
  'seats',seats.length,'passages',visited.size,'starts',stops.length)
console.log('Detail and profile triangles across the inventory',near,far)
console.log('Printed plates',room.count,'special',extras.length,printWidth+' × '+room.used,'of',printHeight,'unprinted',room.miss)
assert.equal(room.miss,0,'Not enough space in the sign sheet')
if(writer)writeFileSync(target,encoded)
else assert(readFileSync(target,'utf8')===encoded,'Stale signs. Run node tools/malmo/review.mjs --write')
if(issues.length)console.error('Obstructions',issues)
assert.equal(issues.length,0,'Check the collision reports above')
console.log('PASS Malmö geometry, name plates and signed routes')
