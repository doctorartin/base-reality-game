// node tools/verify-ledges.mjs
// Three geometry and active game navigation. No rendering, account or server.
import './malmo/headless.mjs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {planVault,vaulting} from '../src/vault.js'
import {terrain} from '../src/terrain.js'
const {navigation}=await import('../src/malmo/navigation.js')
const {xz}=await import('../src/malmo/places.js')
const {Batch,from}=await import('../src/stockholm/geometry.js')
const {stopFurniture}=await import('../src/malmo/hallplats.js')
const {runningLedge}=await import('../src/ledges.js')
const {captureBalconies,balconies}=await import('../src/rooms/balconies.js')
const {edges}=await import('../src/rooms/facade.js')
const {floorPlan,streamLevels}=await import('../src/rooms/levels.js')
const {malmoBuilding}=await import('../src/rooms/city.js')
const {load}=await import('../src/malmo/data.js')
const data=await load(),nav=navigation(data)
const homes=(...list)=>({roofs:()=>list,active:new Map()})
const ground={nav,boxes:[],blocked:(x,z)=>!nav.safe(x,z),street:(x,z)=>nav.safe(x,z)?0:null}
const actor=(x,z,level=0)=>({x,z,level,stride:0})
function travel(p,target,dt){
  const v=vaulting(p)
  let arrived,count=0
  assert(v.climb(target,end=>{arrived=end}))
  while(v.active){
    const from={...p}
    v.move(dt)
    assert(Math.hypot(p.x-from.x,p.z-from.z)<dt*6.8)
    assert(Math.abs(p.level-from.level)<dt*12)
    assert(++count<240)
  }
  assert.equal(arrived,target)
  assert(Math.hypot(p.x-target.x,p.z-target.z,p.level-target.level)<1e-6)
}

// Same edge and initial feet as ?rooms=ledge. Each run starts 2.26 m
// back. Stop short of the wall, climb, traverse and reverse the approach.
const wall=malmoBuilding({nav},data.houses.find(q=>q.id===680448))
assert.equal(wall.top,2)
for(const dt of [1/120,1/60,1/30,.08]){
  const nx=.9999607,nz=-.0088638,dx=-5*dt*nx,dz=-5*dt*nz
  const p=actor(-1062.9458+2.26*nx,1347.0943+2.26*nz)
  const env={...ground,homes:homes(wall)}
  let up
  for(let n=0;n<75&&!up;n++){
    assert(nav.safe(p.x,p.z))
    up=runningLedge(p,dx,dz,env)
    if(!up){p.x+=dx;p.z+=dz}
  }
  assert.equal(up?.level,2)
  assert.equal(up.high.building.id,'malmo:680448')
  assert.equal(up.high.tread(up.x-1,up.z,2),2)
  assert.equal(up.high.tread(p.x,p.z,2),null)
  assert(!runningLedge(p,dx,dz,{...env,boxes:[{x:up.x,z:up.z,w:.65,d:.8,h:4}]}))
  travel(p,up,dt)
  env.high=up.high
  const returning=()=>runningLedge(p,-dx,-dz,env)
  for(let n=0;n<8&&!returning();n++){p.x-=dx;p.z-=dz}
  const down=returning()
  assert(down?.down&&down.level===0)
  assert(!runningLedge(p,-dx,-dz,{...env,street:()=>null}))
  travel(p,down,dt)
  assert(nav.safe(p.x,p.z))
}
console.log('PASS Malmö 680448, 2 m roof, blocked landing, controlled return at four frame intervals')

// Never turn a collision proxy into a floor. A valid rise must fit two
// feet, the standing body, the takeoff column and the swept lane.
const building={id:'house',active:()=>true,clear:()=>true,top:2.17,roof:true,holes:[],
  ring:[[0,-4],[4,-4],[4,4],[0,4]],plant:[]}
const p=actor(-.33,0)
const env={homes:homes(building),boxes:[],blocked:()=>true,street:()=>0}
const climb=(b,more={})=>runningLedge(p,.1,0,{...env,homes:homes(b),...more})
assert.equal(climb(building).level,2.17)
assert(!climb({...building,top:3.01}))
assert(!climb({...building,top:105}))
assert(!climb({...building,roof:false}))
assert(!climb({...building,active:()=>false}))
assert(!climb({...building,ring:[[0,-2],[.4,-2],[.4,2],[0,2]]}))
assert(!climb({...building,clear:(x,z,y,r,head)=>head<3.19}))
assert(!runningLedge(p,.01,.1,env))
assert(!runningLedge(actor(-1.35,0),.12,0,env))
assert(!runningLedge(actor(.5,0),.1,0,{...env,homes:{inside:{plan:{locate:()=>({zone:'hall'})}}}}))
for(const [x,y,w,h] of [[-.35,2.35,.8,.15],[.55,3,.8,.14],[.04,3,.07,2.45]]){
  const block=new T.Group(),m=new T.Mesh(new T.BoxGeometry(w,h,3),new T.MeshBasicMaterial())
  m.position.set(x,y,0);block.add(m)
  assert(!climb(building,{surface:terrain(block)}))
}
console.log('PASS excessive rise, solid walls, headroom at both ends, narrow top, shallow approach and indoor isolation')

// A live roof and its checked equipment. Returning must reject a hole in
// the roof and hand the player back to the existing walk-in once intact.
const unit={x:2,z:0,w:1.9,d:1.8,h:1.13,angle:.25},b={...building,top:16,plant:[unit]}
let cut=false
const room={b,plan:{roof:true,last:5,locate:()=>({zone:'roof'})},live:{step:()=>16},
  panels:{hole:()=>cut,blocked:()=>false}}
const stance=actor(.695,.3,16)
const active={...env,homes:{...homes(b),inside:room}}
const unitUp=runningLedge(stance,.13,0,active)
assert.equal(unitUp?.level,17.13)
travel(stance,unitUp,1/60)
const offUnit=()=>runningLedge(stance,-.16,0,{...env,homes:homes(b),high:unitUp.high})
cut=true
assert(!offUnit())
cut=false
const back=offUnit()
assert(back?.down&&back.level===16&&!back.high)
travel(stance,back,1/60)
console.log('PASS rotated service box, preserved roof, broken slab refusal, return to live room')

// Registered exterior deck. The rail counts toward reach. A landing
// does not permit further movement through the wall behind the deck.
const facade=new T.Group(),source={},draw={}
new T.Scene().add(facade)
const tower={...building,top:60,balconySource:source,shell:facade}
const onDeck={...env,homes:homes(tower)}
const ontoDeck=()=>runningLedge(actor(-1.32,0),.18,0,onDeck)
function installDeck(h){
  captureBalconies(draw,source,facade,facade,(x,z)=>[x,z])
  draw.balcony({pt:(u,d)=>[-d,u]},0,h,2,1)
}
installDeck(2.4)
assert(!ontoDeck())
installDeck(1.91)
const deck=ontoDeck()
assert(deck?.high?.balcony&&deck.level===1.91&&deck.rail===1)
const resident=actor(-1.32,0)
travel(resident,deck,1/60)
onDeck.high=deck.high
assert(!runningLedge(resident,.18,0,onDeck))
const street=runningLedge(resident,-.18,0,onDeck)
assert(street?.down&&street.level===0)
travel(resident,street,1/60)
onDeck.high=null
facade.visible=false
assert(!ontoDeck())
console.log('PASS mounted deck, reachable handrail, no wall passage or tower ascent, visible support only')

// Real shelter geometry. Check the sole against the rendered cap, not
// the 2.733 m collision approximation. Reserve the post and ignore signs.
const [x,z,a,L,name,letter]=data.shelters.find(s=>s[4]==='Anna Lindhs plats'&&s[5]==='C')
const o={x,z,a,L,name,letter,kind:'bus_stop',h:2.733}
nav.block(x,z,L,.966,a,o.h).prop=o
const approach=(u,d)=>actor(...xz(...from(x,z,a,u,d)))
const A=approach(0,0),B=approach(0,1),ux=B.x-A.x,uz=B.z-A.z
const onto=u=>runningLedge(approach(u,1.35),-.08*ux,-.08*uz,{...ground,homes:homes()})
const top=onto(0)
assert(top?.high?.mantle.prop===o&&!onto(L/2-.264))
const ink=new T.MeshBasicMaterial({side:T.DoubleSide})
const batch=new Batch({ink,glass:ink,label:ink,letter:()=>[0,0,1,1],letters:{lock(){}}})
stopFurniture(batch,o)
const mesh=new T.Group()
batch.finish(mesh,'shelter')
mesh.updateWorldMatrix(true,true)
const [cx,cz]=from(x,z,a,0,1.044-.45)
const ray=new T.Raycaster(new T.Vector3(cx,4,cz),new T.Vector3(0,-1,0))
assert(Math.abs(ray.intersectObject(mesh)[0].point.y-top.level)<.001)
o.broken=true
assert(!top.high.supports(top.x,top.z))
const seat={kind:'bench',x:72.34,z:1598,a:1.57,w:1.98,d:.48,h:.96}
nav.block(seat.x,seat.z,seat.w,seat.d,seat.a,seat.h).prop=seat
const approachSeat=d=>actor(...xz(...from(seat.x,seat.z,seat.a,0,d)))
const front=approachSeat(.66),next=approachSeat(.58),direction=[next.x-front.x,next.z-front.z]
const over=boxes=>runningLedge(front,...direction,{...ground,homes:homes(),boxes})
const arc=over([])?.arc
assert(arc&&nav.safe(front.x+arc.dx,front.z+arc.dz))
assert(!over([{...approachSeat(-.7),w:.6,d:.6,h:4}]))
console.log('PASS Anna Lindhs plats shelter, stop post, removed support, rotated street bench and occupied exit')

// Use the actual streamed top floor, including the rendered cap, and
// traverse onto the full rotated exterior roof. Repeat from both sides.
{
  const b=malmoBuilding({nav},data.houses.find(q=>q.id===449376),[])
  const plan=floorPlan(b),g=new T.Group()
  const panels={add:q=>q,remove(){},hole:()=>false,blocked:()=>false}
  const live=streamLevels(b,plan,g,panels),room={b,plan,live,panels}
  live.update(1/40,{...plan.hatch.exit,level:b.top},true)
  g.updateMatrixWorld(true)
  const sides=edges(b.section(plan.last))
  assert.equal(sides.length,18)
  for(const {a,b:end,nx,nz} of sides){
    const x=(a[0]+end[0])*.5,z=(a[1]+end[1])*.5
    const p=actor(x-.408*nx,z-.408*nz,b.top)
    const ctx={...ground,homes:{...homes(b),inside:room}}
    ctx.homes.active.set(b.id,room)
    assert.equal(live.step(p.x,p.z,p.level,.29),b.top)
    const cap=new T.Raycaster(new T.Vector3(x,b.top+2,z),new T.Vector3(0,-1,0),0,1.3).intersectObject(g,true)[0]
    const step=k=>runningLedge(p,k*nx,k*nz,ctx)
    const move=target=>{
      travel(p,target,1/60)
      ctx.high=target.high;ctx.homes.inside=ctx.high?null:room
    }
    const up=step(.12)
    assert(up?.high?.perch&&Math.abs(up.level-cap.point.y)<.0001)
    move(up)
    assert(!step(.12)&&!step(.12),'continuing to run must not clear the rail')
    assert(step(-.08)?.back,'immediate reversal must be possible')
    assert(!step(0))
    move(step(.12))
    assert.equal(p.level,190)
    assert(ctx.high?.supports(p.x,p.z))
    p.x-=nx*.14;p.z-=nz*.14
    move(step(-.16))
    assert(ctx.high?.perch&&!step(-.16))
    step(0)
    move(step(-.16))
    assert(!ctx.high&&p.level===b.top&&live.step(p.x,p.z,p.level,.29)===b.top)
  }
  console.log('PASS Turning Torso, 18 rendered rail caps, hold, reverse, outer roof and return to live top floor')
}

// A protected sheer drop is always mountable. Forward travel requires
// a fresh push, an unobstructed path and a known valid destination.
{
  const p=actor(.385,-2,16),ctx={...active,street:()=>null}
  const up=runningLedge(p,-.13,0,ctx)
  assert(up?.high?.perch)
  travel(p,up,1/30)
  const on={...ctx,homes:homes(b),high:up.high}
  const step=(d,more)=>runningLedge(p,d,0,{...on,...more})
  assert(!step(-.15)&&step(.08)?.back)
  assert(!step(0)&&!step(-.15))
  assert(!step(-.15,{street:()=>0,force:.52}))
  assert(step(-.15,{street:()=>0})?.fall)
  assert(!step(-.15,{street:()=>0,nav:{solid:()=>true}}))
  const across={...building,id:'next',ring:[[-4,-4],[-.12,-4],[-.12,4],[-4,4]],top:p.level}
  const landing=step(-.15,{homes:homes(b,across)})
  assert(landing?.high?.building===across&&!landing.fall)
  travel(p,landing,1/60)
  console.log('PASS sheer drop, held input guard, explicit descent, rejected overhang and adjacent roof')
}

{
  facade.visible=true
  installDeck(19)
  const deck=balconies(tower)[0],high={building:tower,balcony:deck,returnLine:true}
  const ctx={...onDeck,high,street:()=>null}
  for(const [x,z,dx,dz] of [[-.7,0,-.18,0],[-.52,.68,0,.14],[-.52,-.68,0,-.14]]){
    const p=actor(x,z,19)
    const up=runningLedge(p,dx,dz,ctx)
    assert(up?.high?.perch&&up.level===deck.railTop)
    travel(p,up,1/60)
    const reverse=runningLedge(p,-dx,-dz,{...ctx,high:up.high})
    assert(reverse?.high===high)
    travel(p,reverse,1/60)
  }
  assert(!runningLedge(actor(-.35,0,19),.14,0,ctx))
  console.log('PASS grapple balcony front and both sides, restored line, closed building wall')
}

{
  const fence={x:0,z:0,w:.11,d:4,h:1.04,kind:'fence'}
  const p=actor(-.375,0),ctx={...env,homes:homes(),boxes:[fence],fenceOnly:true,street:()=>null}
  assert(planVault(p,.12,0,[fence],()=>true))
  assert(!planVault(p,.12,0,[fence],x=>x<0))
  const up=runningLedge(p,.12,0,ctx)
  assert(up?.high?.perch&&up.level===fence.h)
  assert(!runningLedge(p,.12,0,{...ctx,boxes:[{...fence,h:4.1}]}))
  assert(!runningLedge(p,.12,0,{...ctx,boxes:[{...fence,broken:true}]}))
  travel(p,up,1/60)
  travel(p,runningLedge(p,-.12,0,{...ctx,high:up.high}),1/60)
  assert.equal(p.level,0)
  console.log('PASS street fence, safe auto vault, blocked exit perch, return, tall and broken exclusions')
}

for(const a of [0,.713]){
  const root=new T.Group(),surface=terrain(root)
  const cap=new T.Mesh(new T.BoxGeometry(4,.05,.06),ink)
  cap.position.y=8.99;cap.rotation.y=a;root.add(cap)
  const nx=Math.sin(a),nz=Math.cos(a),p=actor(-.35*nx,-.35*nz,8)
  const high={platform:false},ctx={...env,homes:homes(),high,surface,street:()=>null}
  const up=runningLedge(p,nx*.14,nz*.14,ctx)
  assert(up?.high?.perch&&Math.abs(up.level-9.015)<.001)
  const wall=new T.Mesh(new T.BoxGeometry(.8,2,.8),ink)
  wall.position.y=10.05;root.add(wall);surface.invalidate()
  assert(!runningLedge(p,nx*.14,nz*.14,ctx))
  root.clear();surface.invalidate()
  assert(!runningLedge(p,nx*.14,nz*.14,ctx))
}
console.log('PASS thin legacy rails, rotated cap, blocked headroom, removed geometry')

// Keep the authored west/ramp/east seam open. Outer coping and the
// courtyard handrail use the heights emitted by the deck renderer.
{
  const {pavilion}=await import('../src/creator/examples.js')
  const {routes}=await import('../src/creator/decks.js')
  const recipe={}
  pavilion(recipe)
  const batch=new Batch({ink,glass:ink,label:ink,letter:()=>[0,0,1,1],letters:{lock(){}}})
  const enter=routes(batch,{game:[[0,0],[1,0],[0,1]]},recipe.street,(x,z)=>[x,z],0)
  const high=enter(0,{x:-10,z:-2,nx:0,nz:1,angle:0})
  const ctx={...env,homes:homes(),high,street:()=>null}
  assert.equal(runningLedge(actor(-12.61,-4,6.512),-.1,0,ctx).level,6.78)
  assert(!runningLedge(actor(-7.35,-4,6.512),.1,0,ctx))
  let h=high.level
  for(let n=0;n<140;n++){
    h=high.tread(-10+n*.1,-4,h,.2)
    assert(h!=null)
  }
  assert.equal(high.section(),'east')
  assert.equal(runningLedge(actor(4,-4.73,h),0,-.1,ctx).level,7.965)
  console.log('PASS authored coping, open ramp seam, graded travel, courtyard handrail')
}

for(const top of [1.12,2.17,3.8]){
  const near=climb(building).high
  const other={...building,id:'adjoining',ring:[[-4,-3],[-.1,-3],[-.1,3],[-4,3]],top}
  const ctx={...env,homes:homes(building,other),high:near,street:()=>null}
  const p=actor(.385,0,building.top),target=runningLedge(p,-.12,0,ctx)
  assert(target?.high.building===other)
  travel(p,target,1/60)
  assert.equal(p.level,top)
}
console.log('PASS lower, level and higher unguarded roof seams')

// Oblique input can already put a shoulder against the guard when the
// centre ray extends well past it. Exercise all four sides independently.
for(const scale of [1/120,1/60,1/30,.08]){
  const shape={...b,ring:[[-9,-8],[9,-8],[9,8],[-9,8]],holes:[],plant:[]}
  const home={...room,b:shape,live:{step:(x,z)=>Math.abs(x)>8.625||Math.abs(z)>7.625?null:16}}
  const ctx={...active,homes:{...homes(shape),inside:home},street:()=>null}
  for(const [nx,nz] of [[0,1],[0,-1],[1,0],[-1,0]]){
    for(const k of [0,-1,1]){
      const p=actor((9-.378)*nx,(8-.378)*nz,16),speed=scale*3.9
      const dx=(nx*.52-nz*k*.85)*speed,dz=(nz*.52+nx*k*.85)*speed
      const lip=runningLedge(p,dx,dz,ctx)
      assert(lip?.high?.perch,'reachable lip '+[nx,nz,k,scale])
      travel(p,lip,scale)
      assert(!runningLedge(p,dx,dz,{...ctx,high:lip.high}),'hold does not imply jump')
      assert(runningLedge(p,-dx,-dz,{...ctx,high:lip.high})?.back)
    }
  }
}
console.log('PASS four roof edges, both oblique approaches and reversal at four time steps')
