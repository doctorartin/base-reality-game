// Run from area-stream-test with its inert canvas. No user data is needed.
import assert from 'node:assert/strict'
import {FrameSample} from '../../src/sample.js'
import {Scene,DirectionalLight} from 'three'
import {siteFor} from '../../src/creator/site.js'
import {checkPackage,touches,installed,reviewStreet,reviewSeams} from '../../src/creator/contract.js'
import {curbIntervals,nearbySolids,localWalkers} from '../../src/creator/streetscape.js'
import {sceneInventory} from '../../src/creator/views.js'
import {clipContours,rectLoop} from '../../src/creator/contours.js'
import {quayDepth} from '../../src/creator/quay.js'

export async function quality(atlas,seed){
  const sample=new FrameSample()
  sample.reset()
  const frame=(now,s=1,calls=12)=>sample.add(now,{width:Math.round(400*s),height:Math.round(840*s)},s,{calls,triangles:123400})
  frame(0);frame(250,.65,89);frame(499)
  sample.last=null
  for(let i=0;i<840;i++)frame(7000+25*i)
  assert.ok(sample.result.includes('p95 25.0'))
  assert.match(sample.label(),/≥250 ms · 1   Scale 65–100%/)
  assert.match(sample.label(),/Min 260×546 · 89 draws peak/)
  const beforeTrial=sample.label();frame(50000,.55,360)
  assert.equal(sample.label(),beforeTrial)
  sample.reset()
  assert.equal(sample.label(),'Local trial · 0 / 20 s')

  const {attach}=await import('../../src/creator/scene.js')
  const {propPlay}=await import('../../src/prop-play.js')
  const {installWalkers}=await import('../../src/creator/living.js')
  const site=siteFor(atlas,seed.selection)
  // The fast path must retain both winding and exact intersections.
  // Include narrow strips, reversed winding and aligned contacts.
  let state=1
  const rand=()=>((state=state*16807%2147483647)/2147483647)
  for(let i=0;i<320;i++){
    const n=5+i%109
    const base=Array.from({length:n},(_,j)=>{
      const a=j*2*Math.PI/n,d=(1+rand())*50
      return [Math.cos(a)*d,Math.sin(a)*d]
    })
    if(i%2)base.reverse()
    const x=i%4?rand()*200-100:base[0][0],z=i%5?rand()*200-100:base[0][1]
    const strip=[rectLoop([x,z,x+rand()*40,z+.017+rand()*20])]
    assert.deepEqual(clipContours(strip,base,false,true),clipContours(strip,base))
  }
  const lanes=[[0,0,60,0,8],[30,0,30,20,6],[1,0,50,0,8]]
  assert.deepEqual(curbIntervals(lanes[0],4,.1,lanes),[[0,27],[33,60]])
  assert.deepEqual(curbIntervals(lanes[0],-4,.1,lanes),[[0,60]])
  assert.deepEqual(curbIntervals(lanes[0],4,.1,[[30,-30,30,30,6]]),[[0,27],[33,60]])
  const many={blocks:Array.from({length:280},(_,i)=>({x:i%20*8-80,z:Math.floor(i/20)*7-48,w:i%18+.13,d:i%11+.28}))}
  for(let i=0;i<10000;i++){
    const x=(i*17.84)%202-101,z=(i*123.418)%155-77,r=i%53*.04
    if(i%18===1)many.blocks[i%280].broken=true
    const hits=list=>list.filter(q=>touches(q,x,z,r))
    assert.deepEqual(hits(nearbySolids(many,x,z,r)),hits(many.blocks))
  }
  const pkg=structuredClone(seed),labels=['shelter','umbrella','fence','bench','bin','tree']
  pkg.objects=labels.map((id,i)=>({id,mesh:'br/'+id+'@'+(id==='bench'?2:1),x:-23+i*8,z:32,turn:0}))
  const water={surface:'water',ring:[[20,120],[34,120],[34,141],[20,141]]}
  pkg.street.patches=[water]
  const before=JSON.stringify(pkg)
  const synthetic=checkPackage(pkg,site,false)
  const review=reviewStreet(synthetic,site)
  // The same evidence has to prompt the same repairs in any town.
  // Labels here are changed after validation, never in the supplied file.
  const elsewhere={...synthetic,package:{...synthetic.package,name:'Another town'}}
  assert.deepEqual(reviewStreet(elsewhere,{...site,name:'Another town',city:'other'}),review)
  const incomplete=structuredClone(pkg)
  delete incomplete.street.houses
  assert.throws(()=>checkPackage(incomplete,site,false))
  assert(review.tasks.some(t=>t.code==='water.edge'))
  assert(review.tasks.some(t=>t.code==='arrival.quiet'))
  const missed=reviewStreet({...synthetic,package:seed},site,{vectors:[{geometry:'waterway',points:[[-102,0],[103,0]]}]})
  assert(missed.tasks.some(t=>t.code==='water.verify'))
  const ends=[{a:0,b:1,points:[{from:[0,165],to:[0,165]}]}]
  const compare=lane=>reviewSeams([{index:0,package:pkg},{index:1,package:{street:{lanes:[lane],version:3}}}],ends).tasks
  assert.deepEqual(compare([-20,165,21,165,8]),[])
  assert.equal(compare([-20,165,21,165,5])[0].code,'join.width')
  assert.equal(compare([-20,0,21,0,5])[0].code,'join.terminus')
  assert.equal(quayDepth(site,pkg),.97)
  assert.equal(quayDepth({...site,kind:'extension'},pkg),0)
  const outside={scene:new Scene(),people:[]}
  outside.scene.add(new DirectionalLight())
  const piece=attach(site,pkg,outside.scene,{id:'fixtures'})
  const mock={getContext:()=>({drawingBufferWidth:412,drawingBufferHeight:840})}
  const beforeCast=sceneInventory(outside.scene,mock)
  assert.deepEqual(beforeCast.buffer,[412,840])
  assert(beforeCast.geometryBytes>0&&beforeCast.geometryCount>0&&beforeCast.materialCount>0)
  const meshes=[]
  outside.scene.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  const copy=meshes[0].clone(false)
  outside.scene.add(copy)
  assert.deepEqual(sceneInventory(outside.scene,mock),beforeCast,'Count shared resources once')
  copy.removeFromParent()
  const laneTest={...piece,angle:0,startYaw:0,here:(x,z)=>[x,z],startX:0,startZ:0,
    street:{doors:[]},blocks:[],play:{},pkg:{...piece.pkg,objects:[],street:{...piece.pkg.street,
      lanes:[[-18,12,18,12,7],[-18,-12,18,-12,7]],decks:[]}}}
  const forward=localWalkers(laneTest)
  assert(forward.length&&forward[0].z<0,'prefer an accessible path within the arrival view')
  assert.equal(localWalkers({...laneTest,blocks:[{x:0,z:-5,w:50,d:1,h:4}]})[0]?.z>0,true,
    'do not count a path behind an intervening solid facade as visible')
  assert.deepEqual(localWalkers({...laneTest,stats:{...laneTest.stats,triangles:999999}}),[])
  const population=installWalkers(piece,outside)
  assert(population.length>0&&population.length<=2)
  assert.equal(JSON.stringify(pkg),before)
  assert.equal(piece.street.depth,.97)
  const {props}=piece.street
  const get=kind=>props.find(p=>p.kind===kind)
  let sat=false
  const act=propPlay({p:{x:1,z:0},outside,boxes:[],gesture:{start:(k,p,b,f)=>{f();return true}},
    seat:{sit(){sat=true;return true}},notify:m=>assert.fail(m)})
  const focus=kind=>({object:get(kind)})
  for(const kind of ['umbrella','shelter','tree','fence','bench']){
    const b=get(kind),menu=act.actions(focus(kind))
    assert(b&&b.parts.length)
    const total=b.parts.reduce((n,p)=>n+p.indices.length/3,0)
    assert(total<=installed[pkg.objects.find(o=>o.id===kind).mesh][3],kind+' budget '+total)
    for(const part of b.parts)assert(part.src.every(Number.isFinite))
    assert.equal(menu.primary.label,({umbrella:'Fold umbrella',shelter:'Sit',tree:'Pick fruit',fence:'Clean',bench:'Sit'})[kind])
  }
  const umbrella=get('umbrella'),part=umbrella.parts[0],geometry=()=>part.attr.array.slice(part.offset*3,part.offset*3+part.src.length)
  const points=geometry()
  act.act(focus('umbrella'),true)
  assert.notDeepEqual(geometry(),points)
  assert.equal(act.actions(focus('umbrella')).primary.label,'Open umbrella')
  act.act(focus('shelter'),true);assert(sat)
  const bin=piece.actors.find(a=>a.bin)
  assert(bin.bin.available({x:bin.x,z:bin.z+.69}))
  assert(bin.bin.knock());assert.equal(bin.a.broken,true)
  assert(!bin.bin.available({x:bin.x,z:bin.z+.69}))
  assert.equal(bin.bin.knock(),false)
  piece.street.reset()
  assert.deepEqual(geometry(),points);assert.equal(bin.a.broken,false)
  const obstructed=structuredClone(pkg)
  obstructed.objects.at(-1).x=obstructed.objects[1].x+.93
  assert.throws(()=>checkPackage(obstructed,site,false),/canopy|overlap|space/)
  piece.dispose()
  console.log('PASS cross and T junction, dynamic solids, waterfront, safe foot traffic, shelter, folding canopy, tree, rail, bin and reset')
}
