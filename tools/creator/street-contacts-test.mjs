// Real validator, shared renderer and vehicle contacts. No remote data.
import '../malmo/headless.mjs'
import {registerHooks} from 'node:module'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {siteFor,blockSelection} from '../../src/creator/site.js'
import {checkPackage,touches} from '../../src/creator/contract.js'
import {fixtureKind,baseBox} from '../../src/creator/fixtures.js'
import {movingFixtures} from '../../src/creator/displacement.js'
const canvas=document.createElement,printed=[]
document.createElement=()=>{
  const c=canvas(),ctx=c.getContext()
  c.style={};c.getContext=()=>ctx
  ctx.fillText=s=>printed.push(s)
  ctx.measureText=s=>({width:s.length*10})
  ctx.createImageData=(w,h)=>ctx.getImageData(0,0,w,h)
  return c
}
Object.assign(document,{body:{dataset:{}},getElementById:document.createElement,querySelector:()=>null})
Object.assign(globalThis,{window:globalThis,location:new URL('https://playtest.invalid/'),
  matchMedia:()=>({matches:false}),Image:class{},fetch:async()=>{throw Error('No network')}})
registerHooks({load(url,ctx,next){
  if(/\.(webp|svg|md|zip)$/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'}
  return next(url,ctx)
}})
const {attach}=await import('../../src/creator/scene.js')
const {packageBlocked}=await import('../../src/play/mobility.js')
const {propPlay}=await import('../../src/prop-play.js')
const {Batch}=await import('../../src/stockholm/geometry.js')
const {labour}=await import('../../src/malmo/labour.js')
const {produceTable,streetLamp,signal}=await import('../../src/creator/street-details.js')
const {elevation}=await import('../../src/malmo/detail.js')
const {treeProfile}=await import('../../src/creator/canopy.js')
const atlas=JSON.parse(gunzipSync(readFileSync('src/creator/registry.gz')))
const selection=blockSelection([-83.054,42.36],[[-50,-90],[50,-90],[50,90],[-50,90]])
const site=siteFor(atlas,selection)
{
  const {indexLocalities,locality,shopTitle}=await import('../../src/creator/locality.js')
  const {fleetMesh}=await import('../../src/play/garage.js')
  const {streetMarks}=await import('../../src/play/markings.js')
  const {storefront}=await import('../../src/play/shop-art.js')
  const {responseVehicle}=await import('../../src/play/response-art.js')
  const data=k=>JSON.parse(gunzipSync(readFileSync('src/'+k+'.gz')))
  indexLocalities(data('atlas')[0],data('places'))
  const south={mark:[13.0091,55.592]},neutral={mark:[179.98,0]}
  assert.equal(streetMarks(site),'US')
  assert.equal(streetMarks(south),'SE')
  assert.equal(streetMarks(neutral),'symbol')
  const store=storefront(new T.Scene(),{},{})
  function letters(s){
    printed.length=0
    const door={x:0,z:0,nx:1,nz:0}
    store.tick(.03,null,[{door,kind:'cafe',title:shopTitle(locality(s),'cafe')}])
    return [...printed]
  }
  assert.deepEqual(letters(south),['FIKA'])
  assert.deepEqual(letters(site),['COFFEE'])
  assert.deepEqual(letters(neutral),[])
  assert.deepEqual(letters(south),['FIKA'])
  const car=s=>{
    printed.length=0
    const model=fleetMesh('police',1,streetMarks(s))
    return [model,[...printed]]
  }
  const [usa,a]=car(site),[sweden,b]=car(south),[other,c]=car(neutral)
  assert(a.includes('POLICE')&&!a.includes('POLIS')&&!a.includes('S'))
  assert(b.includes('POLIS')&&b.includes('S'))
  assert(!c.includes('POLIS')&&!c.includes('POLICE')&&!c.includes('S'))
  assert.equal(usa.children.length,sweden.children.length)
  assert.equal(other.children.length,usa.children.length)
  const getBody=m=>responseVehicle('patrol',m).mesh.getObjectByName('patrol body').geometry
  assert.notEqual(getBody('SE'),getBody('US'))
  assert.equal(getBody('US'),getBody('US'))
  console.log('PASS Detroit, Malmö, unknown coast, cached sign reset, patrol graphics and plate labels')
}
const piece=(shape,y,w,h,d,color='#997235')=>({shape,center:[0,y,0],size:[w,h,d],color})
const table={id:'cafe-table',parts:[piece('box',.421,.1,.842,.1),piece('box',.862,1,.09,.86)]}
const tree={id:'street-linden',parts:[piece('box',.036,1.57,.072,1.57),piece('drum',1.52,.31,3.04,.31),piece('orb',3.7,2.31,3.32,2.51,'#367736')]}
const pkg={format:'base-reality.place/3',pin:atlas.pin,name:'Materials test',credit:'Synthetic',detail:'approximate',selection,joins:[],
  meshes:[tree,table],street:{version:3,ground:'pavement',lanes:[[-49.9,62,49.9,62,8]],
    houses:[{id:'house',ring:[[-15,-50],[15,-50],[15,-20],[-15,-20]],wall:'lime',roof:'flat',levels:3}]},
  objects:[{id:'car',mesh:'br/car@1',x:0,z:62,turn:0},
    ...['br/tree@1','br/lamp@1','br/lamp@2','br/fence@1','br/produce@1','br/signal@1','br/bench@2',
      'br/tree@2','br/umbrella@1','br/hedge@1','br/sign@1','br/crate@1','br/bin@1','br/bench@1',
      'street-linden','cafe-table','br/bollard@1','br/shelter@1','br/fountain@1'].map((mesh,i)=>({
        id:'object-'+i,mesh,x:-40+i%9*10,z:10+Math.floor(i/9)*14,turn:i%2?37:0,
        ...(mesh==='cafe-table'?{fixture:'loose'}:{})
      }))]}
const scene=new T.Scene()
scene.add(new T.DirectionalLight())
const result=checkPackage(pkg,site,false)
assert(result)
const asset=attach(site,pkg,scene,{id:'local'},null,null)
const motion=movingFixtures(),pass=q=>motion.strike(q,12,-5)
{
  const {works,inArea}=await import('../../src/creator/public-art.js')
  const [lon,lat]=works[0].center
  const sit=siteFor(atlas,{kind:'area',lon:+lon.toFixed(7),lat:+lat.toFixed(7),size:60})
  const statue={id:'city-bronze',...inArea(sit,works[0])}
  const block={...pkg,selection:sit.selection,street:{version:3,ground:'cobble',houses:[],lanes:[]},
    objects:[statue,{id:'produce',mesh:'br/produce@1',x:12,z:3,turn:23}],meshes:[]}
  const checked=checkPackage(block,sit,false)
  assert(checked.stats.triangles>=21600)
  const corner=attach(sit,block,scene,{id:'square'},null,null)
  const granite=corner.blocks.find(q=>q.id===statue.id)
  assert(granite&&!granite.debris)
  const v={place:corner,length:4.54,width:1.93,kind:'car'}
  assert(packageBlocked(v,...corner.world(statue.x,statue.z),1,0,pass))
  assert(!corner.clear(...corner.world(statue.x,statue.z))&&corner.clear(...corner.world(6,0)))
  let triangles=0
  corner.group.traverse(m=>{if(m.isMesh)triangles+=(m.geometry.index?.count||0)/3})
  assert(triangles>20684,'missing public art')
  corner.dispose()
  console.log('PASS real artwork placement in a checked street, solid stone, open apron and model mounted')
}
// Use the same point, installed city and real unit boundaries as Build
// here. The minimum only owns part of the base. One directional expansion
// includes the complete work. Neither path can introduce a second statue.
{
  const {works,square}=await import('../../src/creator/public-art.js')
  const {guideIndex}=await import('../../src/creator/geo-data.js')
  const {geographicPlan}=await import('../../src/creator/geo-plan.js')
  const {terrainContext}=await import('../../src/creator/geo-context.js')
  const {streetIndex,regionalReference}=await import('../../src/creator/reference.js')
  const {kitFiles,engines}=await import('../../src/creator/kit.js')
  const {frameFor}=await import('../../src/malmo/world-grid.js')
  const {replacesLandmark}=await import('../../src/malmo/links.js')
  const data=name=>JSON.parse(gunzipSync(readFileSync('src/'+name+'.gz')))
  const g=guideIndex(data('creator/geographic-guides')),source=data('malmo')
  source.nearby=streetIndex(source.roads,source.buildings)
  source.regionalData={field:readFileSync('src/malmo/region-field.gz')}
  const [q]=works,[x,z]=square,[w,d,h]=q.size
  const p={landmark:q.mesh,x,z,w,d,h}
  const a=geographicPlan(atlas,g,[],q.center)
  const north=a.options.find(u=>u.ring.some(([lon,lat])=>lat>q.center[1]+.00045&&Math.abs(lon-q.center[0])<.002))
  assert(north)
  const small=a.show(0).site,large=a.show(1,north.id).site
  for(const area of [small,large]){
    const site=siteFor(atlas,area.selection)
    const map=regionalReference(site,source,515,await terrainContext(site,source,g))
    const files=kitFiles({site,atlas,core:{},map,name:q.place,engine:engines[0]},true)
    const work=JSON.parse(files['work.json']),ref=JSON.parse(files['references.json']).landmarks[0]
    const owning=area===large
    assert.equal(!!ref.inStarter,owning)
    assert.equal(work.objects.filter(o=>o.mesh===q.mesh).length,owning?1:0)
    const asset=attach(frameFor(site),work,scene,{id:'square-seam'},null,null)
    assert.equal(replacesLandmark(asset,p),owning)
    if(!owning){
      const [u,v]=ref.point
      assert(ref.shared&&ref.clearRadius>3)
      assert(replacesLandmark({...asset,blocks:[{x:u,z:v,h:2,w:.7,d:.7}]},p))
      assert(replacesLandmark({...asset,pkg:{street:{lanes:[[u-6,v,u+6,v,3]]}}},p))
    }
    asset.dispose()
  }
  console.log('PASS Möllevångstorget across a real unit edge, shared model on the minimum, single replacement after northward growth')
}
const {runningLedge}=await import('../../src/ledges.js')
const rail=asset.street.props.find(p=>p.rail)
assert.equal(rail.kind,'fence')
for(const direction of [-1,1]){
  const [a,b]=rail.railShape.ring,span=Math.hypot(a[0]-b[0],a[1]-b[1])
  const nx=direction*(b[1]-a[1])/span,nz=direction*(a[0]-b[0])/span
  const actor={x:rail.x+.44*nx,z:rail.z+.44*nz,level:0}
  const env={homes:{roofs:()=>[]},fenceOnly:true,fences:new Set([rail]),boxes:[],street:(x,z)=>asset.clear(x,z)?0:null}
  const target=runningLedge(actor,-.074*nx,-.074*nz,env)
  assert(target?.high?.perch&&Math.abs(target.level-rail.h)<.01)
  const on={...env,high:target.high}
  assert(!runningLedge(target,-.11*nx,-.11*nz,on),'hold on fence')
  runningLedge(target,0,0,on)
  const out=runningLedge(target,-.11*nx,-.11*nz,on)
  assert(out&&out.level===0&&asset.clear(out.x,out.z))
  assert(!runningLedge(actor,-.074*nx,-.074*nz,{...env,boxes:[{x:rail.x,z:rail.z,w:1,d:1,h:2.4}]}))
}
console.log('PASS rotated fence in both directions, explicit dismount and obstruction')
const fixed=asset.blocks.find(b=>b.houseIndex===0)
assert(fixed&&!fixed.debris)
assert(!asset.clear(...asset.world(0,-30)))
const vehicle={place:asset,length:4.54,width:1.93,kind:'car'}
for(const kind of ['car',undefined]){
  vehicle.kind=kind
  assert(packageBlocked(vehicle,...asset.world(0,-30),1,0,pass),'masonry')
  assert(packageBlocked(vehicle,...asset.world(-40,38),1,0,pass),'fountain')
}
const count=p=>p.debris?.parts?.reduce((s,a)=>s+(a.length||a.src.length),0)||0
const all=[]
for(const o of pkg.objects.slice(1,-1)){
  const pos=asset.world(o.x,o.z),b=asset.blocks.find(q=>touches(q,o.x,o.z,.08))
  assert(b?.debris,o.mesh+' must give way')
  assert(!asset.clear(...pos),o.mesh+' blocks pedestrians')
  for(const kind of ['car',undefined]){
    vehicle.kind=kind
    assert(packageBlocked(vehicle,...pos,1,0),o.mesh+' blocks placement')
    assert(!b.broken,'passive probe')
  }
  const q=b.debris
  assert(q.root||count(b)>0)
  const arr=q.parts?.flatMap(t=>Array.from(t.attr.array.slice(t.offset*3,t.offset*3+(t.length||t.src.length))))
  if(o.mesh==='street-linden'){
    assert.equal(q.parts.length,3,'preserve the trunk, branch span and foliage')
    assert(!touches(b,o.x+.56,o.z,.1),'walk around trunk on grate')
  }
  all.push({q,arr,o})
  vehicle.kind=all.length%2?'car':undefined
  assert.equal(packageBlocked(vehicle,...pos,1,0,pass),false,o.mesh+' cleared in same sweep')
  assert(b.broken&&asset.clear(...pos),o.mesh+' left invisible contact')
  assert(!pass(q),'no repeat hit')
  assert(!packageBlocked(vehicle,...pos,1,0,pass))
  if(all.length===1){
    motion.step(.18)
    assert(q.saved.some(t=>t.attr.array[t.offset*3+1]!==t.src[1]),'visible vertical impulse')
  }
}
assert(motion.count<=14,'bounded debris')
motion.step(2)
assert.equal(motion.count,0)
asset.street.reset()
for(const {q,arr,o} of all){
  assert(!q.hit&&!q.a.broken)
  assert(!asset.clear(...asset.world(o.x,o.z)))
  if(arr)assert.deepEqual(q.parts.flatMap(t=>Array.from(t.attr.array.slice(t.offset*3,t.offset*3+(t.length||t.src.length)))),arr,o.mesh)
  if(q.root)assert(q.root.visible)
}
const fruit=asset.street.props.find(q=>q.produce)
assert(fruit)
let healed=0,message='',aim
const p={x:fruit.x+.72,z:fruit.z+.93}
const play=propPlay({p,gesture:{start(name,at,boxes,finish){assert.equal(name,'apple');aim=at;finish();return true}},
  heal(){healed++;return 8},notify:s=>message=s,boxes:[]})
const focus={object:fruit}
assert.equal(play.actions(focus).primary.id,'fruit')
play.act(focus,true)
assert.equal(healed,1)
assert(Math.hypot(p.x-aim.x,p.z-aim.z)<1.2)
play.act(focus,true)
assert.equal(healed,1)
assert.match(message,/moment/)
const rejected=structuredClone(pkg)
rejected.objects.find(q=>q.mesh==='cafe-table').id='granite-monument'
assert.throws(()=>checkPackage(rejected,site,false),/fixture/)
for(const name of ['brick-wall','warehouse','stone-house','cargo-truck','fountain','statue','plinth'])
  assert.equal(fixtureKind({mesh:name,id:'chair-1',fixture:'loose'},1,.7,1),'fixed')
const mesh={vertices:[[-.23,0,0],[.23,0,0],[0,0,.29],[0,4,0]],faces:[[0,1,3],[0,2,3],[1,2,3]]}
const box=baseBox({x:4,z:7,turn:34},mesh,3,3,4,'post')
assert(box.width<.6&&box.depth<.4)
{
  const legs=[-1.24,1.24].map(x=>({...piece('drum',1.19,.28,2.38,.28),center:[x,1.19,0]}))
  const arch={parts:[...legs,piece('box',2.42,3.1,.16,1.8)]}
  const indexed={vertices:[],faces:[]}
  for(const x of [-1.24,1.24]){
    const a=indexed.vertices.length
    indexed.vertices.push([x-.14,0,-.14],[x+.14,0,-.14],[x,0,.14],[x,2.32,0])
    indexed.faces.push([a,a+1,a+3],[a,a+2,a+3],[a+1,a+2,a+3])
  }
  indexed.vertices.push([0,2.48,.4]);indexed.faces.push([3,7,8]) // above the walking section
  for(const def of [arch,indexed])for(const turn of [-139,0,42,90,251]){
    const shape=baseBox({x:3,z:7,turn},def,3.1,1.8,2.5,'loose').shape
    assert.equal(shape.contactPads.pads.length,2)
    const hit=(u,v)=>{
      const c=Math.cos(turn*Math.PI/180),s=Math.sin(turn*Math.PI/180)
      return touches(shape,3+u*c+v*s,7+v*c-u*s,.315)
    }
    for(let i=-10;i<=10;i++)assert(!hit(.38,i*.13),'an aisle under the canopy was sealed')
    for(const k of [-1,1]){
      assert(hit(k*1.24,0)&&hit(k*1.4,.01))
      assert(!hit(k*1.8,0))
    }
    shape.broken=true
    assert(!hit(1.24,0))
  }
  assert.equal(fixtureKind({mesh:'plane-tree',id:'park-tree-12'},13,11,21),'tree')
  assert.equal(fixtureKind({mesh:'trafficlight',id:'detroit-1'},7.68,1.2,6.12),'post')
  console.log('PASS primitive and indexed disjoint supports at five angles, mature trees and long mast signals')
}
assert(treeProfile(tree,{},5.36))
assert(!treeProfile({...tree,parts:Array(40).fill(tree.parts[0])},{},6))
function triangles(draw){
  const b=new Batch({})
  draw(b)
  let tris=0,x=-Infinity
  for(const q of b.bins.values()){
    assert(q.p.every(Number.isFinite)&&q.c.every(Number.isFinite)&&q.uv.every(Number.isFinite))
    assert(q.idx.every(i=>i>=0&&i*3<q.p.length))
    for(let i=0;i<q.p.length;i+=3)x=Math.max(x,q.p[i])
    tris+=q.idx.length/3
  }
  return [tris,x]
}
const relief=near=>triangles(b=>labour(b,{x:0,z:0,a:-.2},near))[0]
const [near,far]=[relief(true),relief(false)]
assert(near>11000&&near<23000&&far<3000)
assert(triangles(b=>signal(b,'US'))[1]>1.9&&triangles(b=>signal(b,'SE'))[1]<.5)
assert(triangles(b=>streetLamp(b,'US'))[0]!==triangles(b=>streetLamp(b,'SE'))[0])
const fruitTris=triangles(b=>produceTable(b,elevation(b,[0,0],[2.18,0]),2.18,0,1))[0]
assert(fruitTris<900)
console.log('PASS physical street detail',all.length,'props, health, reset, signal variants, landmark detail/profile',near,far,'produce',fruitTris)
