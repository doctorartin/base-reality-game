// Local simulation of native floor generation, drives the real collision,
// lift controller, floor stream and triangle batches. No browser/phone claim.
import assert from 'node:assert/strict'
import * as T from 'three'
import {xz,bearing} from '../src/malmo/places.js'
import {towerLanding,towerSection} from '../src/malmo/torso-profile.js'
import {floorPlan,streamLevels} from '../src/rooms/levels.js'
import {edgeDistance} from '../src/creator/contract.js'
import {ridgeRoof} from '../src/rooms/envelope.js'
const {abs,hypot,sin,cos,ceil}=Math
const close=(a,b,tol=1e-6)=>assert(abs(a-b)<tol,`${a} vs ${b}`)
const door=(slot,x,z,nx,nz)=>({slot,x,z,nx,nz,width:1.55,height:2.24})
const rect=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]
// Existing game shell and two approaches, Malmö district 552874.
const ordinary={
  ring:[[-230.9,-58.9],[-213.4,-61.2],[-205.7,-12.3],[-223.2,-9.4]].map(a=>xz(...a)),
  base:.07,top:16,floors:5,roof:true,lift:true,
  doors:[door('a',-84.322,228.204,.993453,.11424),door('b',-97.537,235.485,-.12407,.99227)],
  plant:[[-218.3,-35.3],[-215.2,-38]].map(q=>{
    const [x,z]=xz(...q)
    return {x,z,w:2.57,d:2.03,angle:bearing}
  })
}
function session(b,options={}){
  const p=floorPlan(b)
  assert(p)
  const panels=new Set(),g=new T.Group()
  const live=streamLevels(b,p,g,{add:s=>{panels.add(s);return s},remove:s=>assert(panels.delete(s)),...options})
  const actor={...p.lobby,level:b.base}
  const tick=()=>{
    live.update(1/40,actor,true)
    assert(live.floors.size<=3)
    assert(panels.size<=24*3)
  }
  tick()
  const cast=(x,y,z,dy,limit)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,dy,0),0,limit)
      .intersectObject(g,true)[0]
  function walk(points,proof=false){
    for(const q of points){
      const {x,z}=actor,dx=q.x-x,dz=q.z-z,n=ceil(hypot(dx,dz)/.105)
      for(let j=1;j<=n;j++){
        const a=x+dx*j/n,d=z+dz*j/n,y=live.step(a,d,actor.level,.31,actor.x,actor.z)
        const pos=JSON.stringify({...p.locate(a,d,actor.level),a,d,y:actor.level})
        assert(y!==null,'blocked at '+pos)
        assert(abs(y-actor.level)<(actor.level>=p.floor(p.topFloor)-.09?.35:.12),'vertical jump at '+pos)
        for(const t of panels){
          if(t.bottom>=y+1.79||t.bottom+t.height<=y)continue
          const u=(a-t.x)*t.nz-(d-t.z)*t.nx,v=(a-t.x)*t.nx+(d-t.z)*t.nz
          assert(abs(u)>=t.width*.5+.31||abs(v)>=t.depth*.5+.31,'partition crosses route '+pos)
        }
        Object.assign(actor,{x:a,z:d,level:y});tick()
        if(proof&&j%4===1){
          assert(!live.occludes(a,d,y+1.46,.12),'camera clipped at '+pos)
          g.updateMatrixWorld(true)
          assert(!cast(a,y+.215,d,1,1.66),'headroom '+pos)
          // Rooftop remains the original city mesh. Other walking surfaces
          // including the cab, both flights and landing must be real faces.
          if(y<b.top-.13)assert(cast(a,y+.115,d,-1,.232),'unsupported feet '+pos)
        }
      }
      if(q.y!=null)close(actor.level,q.y)
    }
  }
  function toggle(open){
    const action=live.focus(actor)
    assert.equal(action?.label,open?'Open hatch':'Close hatch')
    assert.equal(action.target,live.hatch)
    const {x,z,level}=actor
    action.run()
    for(let i=0;i<24;i++)tick()
    assert.equal(live.hatch.open,+open)
    assert.deepEqual([actor.x,actor.z,actor.level],[x,z,level])
  }
  function wait(ride){
    let frames=0,changed=false
    const {x,z,level}=actor
    while(live.car.phase!=='idle'){
      const y=actor.level
      tick();frames++
      if(ride){
        close(actor.x,x);close(actor.z,z);close(actor.level,live.car.y)
        if(abs(actor.level-y)>.0001)changed=true
        assert(abs(actor.level-y)<.56)
        if(live.car.phase==='moving'){
          const {x:u,z:v}=p.call
          assert.equal(live.step(u,v,actor.level,.31,x,z),null,'escaped a moving car')
          assert.equal(live.car.open,0)
        }
      }else close(actor.level,level)
      assert(frames<1200,'lift stalled')
    }
    assert.equal(changed,ride)
  }
  function dispose(){
    live.dispose();live.dispose()
    assert.equal(g.children.length,0);assert.equal(panels.size,0)
  }
  return {p,g,live,actor,walk,wait,cast,toggle,dispose}
}
{
  const {p,live,actor,walk,wait,g,cast,toggle,dispose}=session(ordinary)
  assert(p.roof&&p.lift)
  g.updateMatrixWorld(true)
  for(const s of [-1,1])for(let i=0;i<p.n;i++){
    const t=(i+.5)/p.n,{x,z}=p.world(s*p.w/2,-p.run*t)
    const y=p.floor(s<0?t/2:1-t/2)
    const hit=cast(x,y+.28,z,-1,.38)
    assert(hit)
    close(live.shoeFloor(x,z,y),hit.point.y,.005)
  }
  assert.equal(live.cutouts.length,1)
  assert(live.cutouts[0].roof&&live.cutouts[0].w<1.2&&live.cutouts[0].d<2.7)
  const attachments=[...live.floors.values()].flatMap(f=>f.view.slabs)
  const slabs=attachments.filter(a=>!a.fixture)
  assert.deepEqual(attachments.filter(a=>a.fixture).map(a=>a.k),[1,2])
  assert.deepEqual(slabs.map(a=>a.k),[0,1,1,2])
  assert(slabs.every(a=>a.mesh.isMesh&&a.mesh.geometry.attributes.position.count<50))
  assert(p.paths.size===2)
  const other=floorPlan({...ordinary,doors:ordinary.doors.slice().reverse()})
  assert.deepEqual(other.route(0),p.route(0))
  for(const d of ordinary.doors){
    const path=p.approach(d)
    assert(path.length>=3)
    close(path[0].x,d.x);close(path[0].z,d.z)
    walk([...path].reverse());walk(path)
  }
  const forbidden=(u,v,k=0)=>{
    const {x,z}=p.world(u,v)
    assert.equal(live.step(x,z,p.floor(k)),null)
  }
  forbidden(p.w/2,-.12)
  forbidden(-p.w,-1)
  forbidden(0,-p.run/2,.25)
  for(let i=0;i<p.topFloor;i++)walk(p.route(i),true)
  const a=p.hatch,blocked=()=>live.step(a.exit.x,a.exit.z,actor.level,.31,actor.x,actor.z)
  const start=p.world(a.u,0)
  walk([start])
  assert.equal(blocked(),null,'cannot walk through closed hatch')
  const vertical=()=>{g.updateMatrixWorld(true);return cast(live.hatch.x,a.y+.52,live.hatch.z,-1,.76)}
  assert(vertical(),'lid should block downward ray')
  assert(live.occludes(live.hatch.x,live.hatch.z,a.y))
  toggle(true)
  assert(!vertical(),'opened leaf should clear downward ray')
  assert(!live.occludes(live.hatch.x,live.hatch.z,a.y))
  walk(p.route(p.topFloor),true)
  toggle(false)
  assert.equal(live.step(start.x,start.z,actor.level,.31,actor.x,actor.z),null)
  toggle(true)
  close(actor.level,ordinary.top)
  for(const q of ordinary.plant)assert.equal(live.step(q.x,q.z,actor.level),null)
  assert.equal(live.step(...ordinary.ring[0],actor.level),null)
  walk(p.route(p.topFloor).reverse(),true)
  walk([p.call])
  assert.equal(live.step(p.cab.x,p.cab.z,actor.level,.31,actor.x,actor.z),null)
  const call=live.focus(actor)
  assert.equal(call.label,'Call lift')
  call.run();wait(false)
  walk([p.cab],true)
  const fromTop=live.focus(actor).picker
  assert(fromTop.choose(3));wait(true)
  close(actor.level,p.floor(3))
  assert(!fromTop.choose(0),'stale dock accepted a destination')
  const up=live.focus(actor)
  assert.equal(up.label,'Lift ↑ Roof')
  assert.equal(up.alternate,'Choose floor')
  assert(up.picker.choose(4));wait(true)
  walk([p.call,p.lobby])
  for(let i=p.topFloor-1;i>=0;i--)walk(p.route(i).reverse(),true)
  walk(p.approach('b').reverse())
  close(actor.level,ordinary.base)
  live.update(.025,actor,false)
  assert.deepEqual([...live.floors.keys()],[0])
  dispose()
}
// Even a deferred input from another floor must not send an occupied
// lift away. Verify the doorway and a rider waiting at the back separately.
{
  const {p,live,actor,walk,wait,dispose}=session(ordinary)
  const landing={...p.call,level:p.floor(1)}
  const stale=live.focus(landing)
  Object.assign(landing,p.lobby)
  stale.run()
  assert.equal(live.car.phase,'idle')
  Object.assign(landing,p.call)
  walk([p.call,p.world(p.cu,-.12)])
  live.focus(landing).run();wait(false)
  assert.equal(live.car.at,0)
  assert.equal(live.car.open,1)
  walk([p.cab])
  live.focus(landing).run();wait(false)
  assert.equal(live.car.at,0)
  const pick=live.focus(actor).picker
  assert.deepEqual([pick.current,pick.top,pick.roof],[0,4,true])
  for(const n of [undefined,0,1.2,-1,5,Infinity,'2'])assert.equal(pick.choose(n),false)
  Object.assign(actor,p.call)
  assert.equal(pick.choose(3),false,'cannot call while outside the car')
  Object.assign(actor,p.cab)
  assert(pick.choose(4))
  assert(!pick.choose(2),'cannot redirect a moving car')
  wait(true)
  assert.equal(live.focus(actor).alternate,'Choose floor')
  assert(live.focus(actor).picker.choose(0));wait(true)
  walk([p.call,p.lobby])
  dispose()
}
// A primary ride and a picker roof selection both exit through the
// physical service stair. Selecting a numbered floor stops in the car.
for(const b of [ordinary,{ring:rect(3.2,9),doors:[door('edge',0,4.5,0,1)],base:0,top:6.4,floors:2},
  {ring:rect(4.5,7.3),doors:[door('a',0,3.65,0,1)],base:0,top:7.32,floors:3}]){
  const {p,live,actor,walk,wait,dispose}=session(b)
  walk([p.call,p.cab])
  const request=live.focus(actor)
  assert.equal(request.alternate,'Choose floor')
  assert(request.run())
  assert(!request.picker.choose(1))
  wait(true)
  const path=live.car.exitPath
  assert.deepEqual(path,[p.cab,p.call,...p.route(p.topFloor)])
  walk(path,true)
  close(actor.level,p.hatch.y)
  assert.equal(live.hatch.open,1)
  live.car.exitPath=null
  walk([...path].reverse())
  assert(live.focus(actor).picker.choose('roof'),'last dock must continue through the hatch')
  assert.equal(live.car.phase,'idle')
  live.update(.04,actor,false)
  assert.equal(live.car.exitPath,null,'leaving clears the pending walk')
  dispose()
}
// Different section on every story, but a common inscribed core. A direct
// trip skips the intervening streams while the car is enclosed.
{
  const transform=r=>r.map(q=>xz(...q)),ring=transform(towerLanding())
  const [x,z]=xz(-1430.7,-477.5),angle=bearing+Math.atan2(-5.126,7.626)
  const b={base:.14,top:190.37,floors:54,roof:true,lift:true,ring,
    plates:Array.from({length:8},(_,i)=>(i+1)*190/9),
    doors:[door('test',x,z,sin(angle),cos(angle))],
    section:k=>({ring:k===54?ring:transform(towerSection(190/54*k)),holes:[]})}
  const {p,live,actor,walk,wait,toggle,dispose}=session(b)
  assert(p.lift&&p.roof)
  assert.equal(live.cutouts.length,17)
  for(const y of b.plates)assert.equal(live.cutouts.filter(q=>q.y===y).length,2)
  for(let k=0;k<54;k++)for(const q of [...p.route(k),p.cab,p.call]){
    assert(edgeDistance(b.section(k).ring,q.x,q.z)>.4)
    assert(edgeDistance(b.section(k+1).ring,q.x,q.z)>.4)
  }
  walk([p.call,p.cab])
  const rev=live.revision
  assert(live.focus(actor).picker.choose(53));wait(true)
  close(actor.level,p.floor(53))
  assert(live.revision-rev<=6)
  assert.deepEqual([...live.floors.keys()],[52,53,54])
  walk([p.call,p.lobby])
  toggle(true)
  walk(p.route(53),true)
  close(actor.level,b.top)
  walk(p.route(53).reverse(),true)
  walk([p.call,p.cab])
  assert(live.focus(actor).picker.choose(0));wait(true)
  close(actor.level,b.base)
  walk([p.call,p.lobby,...p.approach('test').reverse()])
  dispose()
}
{
  const compact={ring:rect(4.5,7.3),doors:[door('a',0,3.65,0,1)],base:0,top:7.32,floors:3,roof:false,lift:true}
  const {p,live,walk,toggle,dispose}=session(compact)
  assert(p.lift&&p.roof&&live.car)
  walk(p.route(0),true);walk(p.route(1),true)
  toggle(true)
  walk(p.route(2),true);walk(p.route(2).reverse(),true)
  walk(p.route(1).reverse(),true);walk(p.route(0).reverse(),true)
  dispose()
  assert.equal(floorPlan({...compact,ring:rect(2,7.3)}),null)
  assert.equal(floorPlan({...compact,top:6.5}),null)
  assert(floorPlan({...compact,doors:[]})?.lift)
  assert.equal(floorPlan({...compact,clear:()=>false}),null,'no passage through an occupied hallway')
  assert.equal(floorPlan({...compact,clear:(x,z,y,r,top)=>top<5}),null,'overlapping upper solid')
  const fallback=floorPlan({...compact,roof:true,plant:[{x:0,z:0,w:4,d:7}]})
  assert(fallback&&!fallback.roof)
}
{
  const court={ring:rect(24,22).reverse(),holes:[rect(6,7)],doors:[door('a',0,11,0,1),door('b',0,-11,0,-1)],base:0,top:9,floors:3,roof:true,lift:true}
  const {p,live,walk,g,cast,dispose}=session(court)
  for(const d of court.doors){
    const route=p.approach(d)
    for(const {x,z} of route)assert(edgeDistance(court.holes[0],x,z)<-.39)
    walk(route.slice().reverse());walk(route)
  }
  walk(p.route(0),true)
  g.updateMatrixWorld(true)
  assert.equal(cast(0,10,0,-1,12),undefined,'court sealed')
  assert.equal(live.step(0,0,p.floor(1)),null)
  dispose()
}
// A narrow two-storey shell can fit a shaft facing the stair. The car
// cannot mask the hatch action from across the common landing.
{
  const b={ring:rect(3.2,9),doors:[door('edge',0,4.5,0,1)],base:0,top:6.4,floors:2,roof:false,lift:false}
  const {p,live,actor,walk,wait,toggle,dispose}=session(b)
  assert(p.opposed&&p.lift&&p.hatch)
  walk(p.approach('edge').reverse(),true)
  walk(p.approach('edge'),true)
  walk(p.route(0),true)
  toggle(true)
  walk(p.route(1),true)
  walk(p.route(1).reverse(),true)
  walk([p.call])
  live.focus(actor).run();wait(false)
  walk([p.cab],true)
  assert.equal(live.focus(actor).label,'Lift ↑ Roof')
  assert(live.focus(actor).picker.choose(0));wait(true)
  walk([p.call,p.lobby],true)
  dispose()
}
// A pitched roof needs its actual raised exit and uninterrupted headroom
// through the eave ceiling. No door is fabricated for an unaddressed lot.
for(const floors of [1,2,5]){
  const ring=rect(15,13),top=floors*3.1
  const b={ring,doors:[],base:0,top,floors,roof:false,lift:false,...ridgeRoof(ring,top,{x:0,z:0,peak:top+3.4})}
  const {p,live,walk,toggle,actor,dispose}=session(b)
  assert.equal(!!live.car,floors>1)
  assert.equal(p.paths.size,0)
  assert(p.hatch.onCap)
  close(p.hatch.y,top+3.4)
  for(let i=0;i<p.topFloor;i++)walk(p.route(i),true)
  toggle(true)
  walk(p.route(p.topFloor),true)
  close(actor.level,top+3.4)
  assert.equal(p.locate(actor.x,actor.z,actor.level).zone,'roof')
  walk(p.route(p.topFloor).reverse(),true)
  close(actor.level,p.floor(p.topFloor))
  dispose()
}
{
  // The hatch opens above a narrow sloping roof. Compare each actual
  // tread with the foot solver and continue onto the untouched pitch.
  const b={ring:rect(4,4.9),doors:[door('slope',0,2.45,0,1)],base:0,top:6.4,floors:2,rise:1.4,
    roofY:(x,z)=>6.4+Math.min(1.4,(2.45-abs(z))*.61)}
  const {p,live,g,walk,toggle,cast,actor,dispose}=session(b)
  const a=p.hatch,s=a.steps
  assert(a.walkOff&&s&&s.n>1&&s.rise<=.2)
  walk(p.route(0),true)
  toggle(true)
  walk(p.route(1),true)
  g.updateMatrixWorld(true)
  for(let i=0;i<s.n;i++){
    const t=(i+.5)*s.pitch,{x,z}=p.world(s.u+s.dx*t,s.v+s.dz*t)
    const y=a.y-s.rise*(i+1)
    const hit=cast(x,y+.13,z,-1,.21)
    assert(hit)
    close(hit.point.y,y,.003)
    close(live.shoeFloor(x,z,y),y)
  }
  walk([s.exit],true)
  close(actor.level,b.roofY(actor.x,actor.z))
  walk(p.route(1).reverse(),true)
  close(actor.level,p.floor(1))
  const blocked=floorPlan({...b,clear:(x,z,y)=>y<b.top})
  assert(!blocked.hatch.steps&&!blocked.hatch.walkOff)
  assert.deepEqual(blocked.approach('slope'),p.approach('slope'))
  dispose()
}
{
  const hide={...ordinary,roof:false,lift:false,generic:false}
  const {p,live,dispose}=session(hide)
  assert(!live.hatch&&!live.car&&!p.roof&&p.last===4)
  dispose()
}
// The same hole covers the top face and the ceiling below it. An edited
// upper storey can be loaded on impact and released when out of view.
{
  let hole=null,extra=[],removed=[]
  const {p,live,actor,dispose}=session(ordinary,{hole:(k,x,z,r)=>k===hole&&r<.3,viewLevels:()=>extra,untrack:rows=>removed.push(...rows)})
  const {x,z}=p.lobby
  assert(live.occludes(x,z,p.floor(1)-.07))
  hole=1
  assert(!live.occludes(x,z,p.floor(1)-.07))
  assert(live.occludes(x,z,p.floor(2)-.07))
  assert.equal(live.step(x,z,p.floor(1)),p.floor(1))
  assert.deepEqual(live.loadExtra(4).view.slabs.map(s=>s.k),[4,5,5])
  extra=[4]
  live.update(.025,actor,false)
  assert.deepEqual([...live.floors.keys()],[0,4])
  extra=[]
  live.update(.025,actor,false)
  assert.deepEqual([...live.floors.keys()],[0])
  assert(removed.some(q=>q.k===5&&q.fixture))
  dispose()
}
console.log('PASS · two entrances, five floors, stair/lift clearances, hinged hatch, pitched crown, return steps, Turning Torso to 53, compact and opposed lifts, single storey, court, streamed slabs and unload')
