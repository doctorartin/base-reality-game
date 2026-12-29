// Local, synthetic game surfaces. Complements the real inputs in impacts.py
// without depending on street props or a particular aim animation.
import assert from 'node:assert/strict'
import * as T from 'three'
import {surfaces,throughPane} from '../../src/rooms/surfaces.js'
import {contacts} from '../../src/rooms/contacts.js'
import {edges,facade,passage} from '../../src/rooms/facade.js'
import {glassAt,protectProps} from '../../src/rooms/strike-ray.js'

const V=(x,y,z)=>new T.Vector3(x,y,z),forward=V(0,0,-1)
function world(){
  const scene=new T.Scene(),player={x:0,z:1,level:0,g:new T.Group()}
  player.g.position.z=1
  const block=new T.Group()
  Object.assign(block.userData,{bankScenery:[],connected:true})
  const street=new T.Group()
  street.name='Shared · arcade'
  scene.add(block,street)
  const outside={scene,people:[]},active=new Map(),cuts=surfaces(scene)
  const bank={list:[],around:()=>bank.list}
  const actions=contacts(outside,player,cuts,active,bank,b=>({b,plan}),()=>null)
  const cast=(x,y=1.3,z=6,far=22)=>actions.trace(V(x,y,z),forward,far)
  function wall(x,y,z,w,h,glass=false,root=block){
    const material=new T.MeshBasicMaterial({side:T.DoubleSide})
    material.userData.windowPane=glass
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material)
    mesh.position.set(x,y,z)
    root.add(mesh)
    mesh.updateWorldMatrix(true,false)
    return mesh
  }
  const plan={h:3.2,floor:i=>i*3.2}
  const reset=()=>{actions.reset();cuts.reset()}
  return {scene,block,street,cuts,bank,active,player,actions,cast,wall,plan,reset}
}
{
  const {scene,wall,cast,actions:a,player,cuts,reset}=world()
  const front=wall(0,1.58,0,2.4,3.1,true)
  const back=wall(0,2,-4,10,4)
  assert.equal(cast(0,1,6,5),null)
  assert.equal(cast(0).draw,front)
  assert.equal(cast(0).face.glass,true)
  assert(Math.abs(cast(0).face.bounds.w-2.4*.94)<.001,'pane width')
  const h=cast(0)
  const report=a.effect(h,'pop')
  assert(report.broken&&report.glass&&!report.open)
  assert.equal(cast(.3).draw,back,'sightline reaches actual far wall')
  assert(cast(1.19).draw===front,'retain frame')
  assert.equal(cast(2).draw,back)
  assert.equal(cuts.damage([...a.pool.shown.keys()][0]).broken,1)
  a.pool.update(.1,{...player,x:1200})
  assert.equal(a.pool.shown.size,0)
  assert.equal(cast(0).draw,front)
  a.pool.update(.1,player)
  assert.equal(cast(0).draw,back)
  assert(scene.getObjectByName('Rooms · fragments').count<=24)
  reset()
  assert.equal(cast(0).draw,front)
  assert.equal(scene.getObjectByName('Rooms · fragments').count,0)
  const first=a.effect(cast(0),'hand')
  assert(!first.broken&&cast(0).face.glass,'first crack keeps the original pane')
  assert(a.effect(cast(0),'hand').broken)
  reset()
  // Even an unlisted upper wall is breakable. Repeated inputs are
  // local and changing aim doesn't advance the wrong section.
  wall(0,7,0,18,6)
  assert(!a.effect(cast(-3,6),'pop').broken)
  assert(!a.effect(cast(3,6),'pop').broken)
  assert(!a.effect(cast(-3,6),'pop').broken)
  assert(a.effect(cast(-3,6),'pop').broken)
  assert(!cast(-3,6)&&cast(3,6).face)
  assert(a.effect(cast(3,6),'vista').broken)
  const far=cast(6,7)
  assert(a.pulse(far.point,far).broken)
  assert(!a.pulse(V(6,7,-.3),cast(6,7)))
  assert(!a.pulse(V(2,0,5)),'no distant radial damage')
  assert(a.pulse(V(0,0,1))?.glass)
  assert(scene.getObjectByName('Rooms · fragments').count<=24)
  reset()
  const hit={x:0,z:0,y:1.15,dx:0,dz:-1}
  assert(!a.vehicle(hit)&&!a.vehicle({...hit,closing:4}),'unmeasured and parking contacts leave the pane intact')
  const c=a.vehicle({...hit,closing:12})
  assert(c?.glass&&c.broken&&!c.open)
  assert(!a.vehicle({...hit,z:5,closing:12}))
  cuts.dispose()
  console.log('PASS glass boundaries, upper-storey marks, ranged inputs, closed backs, car, fragments, revisit and Reset')
}
{
  const {wall,cast,actions:a,player,street,bank,cuts,active,plan}=world()
  const b={id:'creator.test',asset:{},ring:[[-5,0],[5,0],[5,-5],[-5,-5]],
    holes:[],shell:street,doors:[],authored:[],base:0,top:9.6,floors:3,clear:()=>true,active:()=>true}
  b.lines=edges(b);bank.list.push(b)
  const m=wall(0,4.8,0,10,9.6,false,street),raw=m.geometry.index.array.slice()
  const point=cast(1,1.31)
  assert.equal(point.draw,m)
  assert(!a.effect(point,'burst').broken)
  const second=a.effect(cast(1,1.31),'burst')
  assert(second.broken&&second.open)
  assert.equal(cast(1,1.31),null)
  assert.equal(cast(-2).draw,m)
  assert(a.effect(cast(1,7.3),'vista')&&!a.effect(cast(-1,7.3),'vista').broken)
  assert(a.effect(cast(1,7.3),'vista').broken)
  assert.equal(cast(1,7.3),null)
  assert.equal(cuts.saved(b.id).length,3)
  a.pool.hide(b.id)
  const group=new T.Group(),panels=cuts.mount(b,group)
  const f=facade(b,plan,0,panels,b)
  active.set(b.id,{b,plan,group,panels,near:()=>true,faces:new Map([[0,f]])})
  panels.update(.05,player)
  assert(passage(f,1,0,0,.29,1.77))
  assert(!passage(f,-2,0,0,.29,1.77))
  assert(!cast(1,1.3,6,9))
  assert(cast(1).distance>10,'next surface is the opposite wall')
  assert.equal(cast(-2).draw,m)
  panels.dispose();a.reset();cuts.reset()
  assert.deepEqual(m.geometry.index.array,raw)
  cuts.dispose()
  console.log('PASS unloaded street → walk-in with the same breach, adjacent collision, per-level memory and original indices')
}
{
  const {block,wall,cast,actions:a,cuts}=world()
  wall(0,2,0,10,4)
  const post=wall(0,1.5,2,.56,3)
  const attr=post.geometry.attributes.position
  protectProps([{parts:[{attr,offset:0,src:attr.array}]}],block)
  assert.equal(cast(0).draw,post)
  assert.equal(cast(0).face,null)
  assert(!a.effect(cast(0),'pop'))
  const glass=wall(2,2,2,1.54,2.94)
  glass.userData.shellSpan=[0,0]
  assert.equal(cast(2).face,null)
  const q={object:glass,face:{a:0,materialIndex:0},uv:{x:.5/4,y:1-.51/3}}
  glass.geometry.setAttribute('tileId',new T.Float32BufferAttribute([8,8,8,8],1))
  assert(glassAt(q));q.uv.x=.02;assert(!glassAt(q))
  glass.geometry.setAttribute('finish',new T.Float32BufferAttribute([.1,0,0,0],4))
  assert(glassAt(q));glass.geometry.attributes.finish.setY(0,1);assert(!glassAt(q))
  cuts.dispose()
  console.log('PASS shared prop spans, nearest obstruction, printed glass and creator finishes')
}

{
  const {cast,wall,actions:a,cuts}=world()
  wall(0,3,0,10,6)
  assert(a.pulse(V(0,1.3,1.94)).broken)
  assert(!cast(.3,1.4)&&cast(1.37,1.4).face,'smaller indirect pulse')
  a.reset();cuts.reset()
  assert(a.pulse(V(0,1.3,0),cast(0)).broken&&!cast(1.37,1.4),'direct pulse')
  cuts.dispose()
}

// Real rendered triangles, including a complete pane intersected just
// on its left edge. The bay line at x=0 must not divide the impact.
function wide(kind,speed=11,offset=0){
  const {scene,street,wall,cast,actions:a,player,cuts,active,bank,plan}=world()
  const b={id:'creator.'+kind,asset:{},ring:[[-5,0],[5,0],[5,-5],[-5,-5]],holes:[],shell:street,
    doors:[],authored:[],base:0,top:9.6,floors:3,clear:()=>true,active:()=>true}
  b.lines=edges(b);bank.list.push(b)
  const m=wall(0,4.8,0,10,9.6,false,street)
  const win=wall(2.07,1.58,.04,1.54,1.62,true,street)
  const far=wall(3.83,1.58,.04,1.62,1.62,true,street)
  const raw=[m,win,far].map(o=>o.geometry.index.array.slice())
  const group=new T.Group(),panels=cuts.mount(b,group)
  const f=facade(b,plan,0,panels,b)
  active.set(b.id,{b,plan,group,panels,near:()=>true,faces:new Map([[0,f]])})
  panels.update(.01,player)
  const h=cast(.14,1.16)
  assert.equal(h.draw,m)
  const report=kind==='car'?a.vehicle({x:.14,z:.05,y:1.16,dx:0,dz:-1,closing:speed,car:{x:.14+offset,z:1}}):a.pulse(h.point,h)
  assert(report.open&&report.broken&&report.glass,'shared response includes the adjacent pane')
  const root=f.parts.find(q=>q.broken),d=root.fracture
  assert.equal(d.source,kind)
  assert.equal(d.panes.length,1)
  assert.equal(scene.getObjectByName('Rooms · shards').count,80)
  assert(f.parts.filter(q=>q.gaps).length>=2)
  assert(passage(f,-.17,0,0,.33,1.77),'cross at the former seam')
  assert(!passage(f,2.52,0,0,.29,1.77),'the sill under the window is still solid')
  assert(cast(2.59,1.38,6,8),'glass beyond the irregular blast stays intact')
  assert.equal(cast(3.47,1.33).draw,far)
  assert(!cast(.01,1.12,6,8))
  assert(cast(-1.41,2.87,6,8),'no missing upper corner')
  assert(!passage(f,-1.41,0,2.87,.03,.01))
  const limit=d.limits
  panels.dispose();a.reset();cuts.reset()
  for(const [i,o] of [m,win,far].entries())assert.deepEqual(o.geometry.index.array,raw[i])
  assert.equal(scene.getObjectByName('Rooms · shards').count,0)
  cuts.dispose()
  return {limit,u:d.u,rim:d.rim}
}
{
  const pulse=wide('puff'),car=wide('car'),slow=wide('car',9),offset=wide('car',11,-.52)
  assert(pulse.rim.length>=12)
  const radii=pulse.rim.filter(q=>q[1]>.025).map(([u,v])=>Math.hypot(u-pulse.u,v-1.16))
  assert(Math.min(...radii)>1.48&&Math.max(...radii)<2.16)
  assert(Math.max(...radii)-Math.min(...radii)>.18,'broken edge has both notches and shoulders')
  assert.deepEqual(pulse.rim,wide('puff').rim,'same contact keeps its shape')
  assert(pulse.limit.t>car.limit.t+.5)
  assert(car.limit.r>slow.limit.r&&car.limit.l<slow.limit.l)
  assert(offset.limit.l<car.limit.l&&offset.limit.r<car.limit.r)
  console.log('PASS irregular Pulse, low offset vehicle opening, partial intersected glass, adjacent bays, retained corners, collision and Reset')
}

// Fire at one real window that straddles the floor planner's two panels.
// The single sheet breaks once. Its shared aperture survives streaming
// and growing a hole below it, including on the other side of the seam.
{
  const {scene,street,wall,cast,actions:a,player,cuts,active,bank,plan}=world()
  const b={id:'creator.split',ring:[[-5,0],[5,0],[5,-5],[-5,-5]],holes:[],shell:street,
    doors:[],authored:[],base:0,top:9.6,floors:3,clear:()=>true,active:()=>true}
  b.lines=edges(b);bank.list.push(b)
  wall(0,4.8,0,10,9.6,false,street)
  wall(0,1.52,.04,2,1.6,true,street)
  const hit=cast(.34,1.22)
  assert(hit.face.glass&&a.effect(hit,'pop').glass)
  assert(!cast(-.85,1.33,6,8),'pane crosses the grid line')
  a.pool.hide(b.id)
  const group=new T.Group(),panels=cuts.mount(b,group)
  const f=facade(b,plan,0,panels,b)
  active.set(b.id,{b,plan,group,panels,near:()=>true,faces:new Map([[0,f]])})
  panels.update(.01,player)
  assert.equal(f.parts.filter(q=>q.gaps).length,2)
  assert(!cast(-.85,1.33,6,8)&&!cast(.85,1.33,6,8))
  assert(!passage(f,0,0,0,.29,1.77),'sill remains after streaming')
  assert(cast(.3,.57))
  const low=cast(.3,.41)
  assert(a.pulse(low.point,low).broken)
  assert(passage(f,0,0,0,.29,1.77))
  assert(!cast(-.77,2.1,6,8),'a later impact does not replace the first opening')
  assert(cast(-2.44,1.1))
  assert.equal(scene.getObjectByName('Rooms · shards').count,0,'no duplicate pane animation')
  panels.dispose();a.reset();cuts.reset();cuts.dispose()
  console.log('PASS cross-grid glass, walkable union, saved edits and no second shatter')
}

{
  // Approach at a shallow angle. The leading arc fits before the actor
  // is centred, but the same offset at the plane hits the remaining lip.
  const list=edges({ring:[[-4,0],[4,0],[4,-5],[-4,-5]]})
  const p={edge:list[0].key,x:0,z:0,nx:0,nz:1,bottom:0,
    gaps:[[[-.83,.02],[.83,.02],[1.1,1.3],[.75,2.4],[-.75,2.4],[-1.1,1.3]]]}
  const floor={list,portals:[p]}
  for(const s of [-1,1]){
    for(let i=0;i<35;i++)assert(passage(floor,s*i*.0219,i*.01,0,.337,1.77))
    assert(!passage(floor,s*.66,0,0,.337,1.77))
    assert(!passage(floor,s*.96,.31,0,.337,1.77))
  }
  console.log('PASS glancing approach and intact edges of the opening')
}

// Check the street mesh against the actual collision query at sampled
// points. The fixed seed keeps angled and off-centre cases reproducible.
{
  let count=0,cases=0,seed=7001;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const source of ['car','pop','puff','hand'])for(const a of [-2.7,-1.62,-.48,0,1.31,2.77])for(const offset of [-1.17,.71]){
   const scene=new T.Scene(),group=new T.Group(),shell=new T.Group()
   const nx=Math.sin(a),nz=Math.cos(a),r=V(nz,0,-nx),n=V(nx,0,nz)
   const x=12.65,z=-18.46
   const pt=(u,v,d)=>V(x,v,z).addScaledVector(r,u).addScaledVector(n,d)
   const m=new T.Mesh(new T.PlaneGeometry(8,3.8),new T.MeshBasicMaterial({side:T.DoubleSide}))
   m.rotation.y=a;m.position.copy(pt(0,1.9,0))
   shell.add(m);scene.add(shell,group);scene.updateMatrixWorld(true)
   const cuts=surfaces(scene),room=cuts.mount({id:'smoke',base:0,floors:1,top:3.8,shell},group)
   const parts=[-2.6,0,2.6].map((u,i)=>room.add({id:'w'+i,exterior:true,kind:'wall',...pt(u,0,0),nx,nz,bottom:0,width:2.6,height:3.8,edge:1}))
   const p=parts[1],arr=m.geometry.index.array.slice()
   room.update(0,pt(0,0,4))
   assert(room.hit(p,1,pt(offset,source==='puff'?1.91:1.13,0),null,{source,parts,closing:13,offset:offset*.21}))
   room.flush()
   const before=JSON.stringify(p.gaps)
   for(let i=0;i<32;i++){
     const k=i===0?0:random()*1.7-.85
     const u=offset+k*2.7
     const v=i===0?1.13:random()*3.72
     const eye=pt(u,v,2.5),q=parts.find(o=>Math.abs((eye.x-o.x)*nz-(eye.z-o.z)*nx)<1.3)
     const hit=cuts.cast(eye,n.clone().negate(),5)
     const open=throughPane(q,eye.x,v,eye.z)
     assert.equal(!hit,open,JSON.stringify({a,offset,source,u,v,open,hit:hit?.distance}))
     count++
   }
   room.update(.28,pt(0,0,4))
   assert.equal(JSON.stringify(p.gaps),before)
   assert(m.geometry.attributes.position.array.every(Number.isFinite))
   cuts.reset();assert.deepEqual(m.geometry.index.array,arr)
   room.dispose();cuts.dispose();cases++
  }
  console.log('PASS',cases,'varied openings and',count,'paired physical/visible samples')
}
{
  // End of a solid building. Our sphere overlaps both faces. Nothing
  // exposed by the incision can live outside either original half-space.
  const {scene,block,cast,actions:a,cuts,reset}=world()
  const g=new T.BoxGeometry(6,5,6),wall=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
  wall.position.set(-3,2.5,-3)
  block.add(wall);wall.updateMatrixWorld(true)
  const pristine=g.index.array.slice()
  const landing=new T.Mesh(new T.PlaneGeometry(3,3),wall.material)
  landing.rotation.x=-Math.PI*.5;landing.position.set(-.35,.46,-.1)
  block.add(landing);landing.updateMatrixWorld(true)
  const point=V(-.12,2.24,0)
  const result=a.pulse(point,cast(point.x,point.y))
  assert(result.broken&&!result.open,'loose mesh has no walkable nav override')
  assert.equal(landing.children.length,0,'walkable raised paving shares the draw area')
  const outside=(x,y,z,dx,dy,dz)=>a.trace(V(x,y,z),V(dx,dy,dz),10)
  const deep=cast(-.12,2.24)
  assert(!deep.sealed&&Math.abs(deep.point.z+6)<.003,'no back at blast radius')
  const shallow=cast(-1.59,2.24)
  assert(!shallow.sealed&&Math.abs(shallow.point.z+6)<.003,'view continues through the whole opening')
  assert(outside(2,2.24,-.3,-1,0,0).point.x< -1.65,'blast crosses the corner')
  assert(outside(2,3.54,-1.62,-1,0,0).point.x>-.001,'spherical falloff retains far return')
  assert(!cast(.25,2.24),'no sheet in air')
  assert(cast(-2.01,2.24).face,'solid outside blast')
  const insideMesh=wall.getObjectByName('Shell · exposed material')
  assert(insideMesh&&insideMesh.geometry.attributes.position.count>48)
  const check=()=>{
    scene.updateMatrixWorld(true)
    const v=V(0,0,0)
    wall.traverse(m=>{
      if(!m.geometry)return
      const p=m.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
        assert(v.x<=.00001&&v.z<=.00001&&v.y>=0&&v.y<=5,'no overhang '+v.toArray())
      }
    })
  }
  check()
  const another=cast(-2.4,2.16)
  assert(a.pulse(another.point,another).broken)
  check()
  const mid=cast(-1.26,2.2)
  assert(!mid.sealed&&Math.abs(mid.point.z+6)<.003,'overlapping cuts stay open')
  assert(!cast(.1,2.2),'no overhang after refresh')
  reset()
  assert(!wall.getObjectByName('Shell · exposed material'))
  assert.deepEqual(g.index.array,pristine)
  assert(Math.abs(cast(-.12,2.24).point.z)<.001)
  cuts.dispose()
  console.log('PASS through-cut depth, corner return, no floating mesh, neighbouring planes, overlap, reset')
}
{
  // One punch close enough to run off the end of a thin wall. The
  // indentation is drawn on surviving geometry only, including after LOD.
  const {wall,actions:a,cast,cuts,reset,player}=world()
  const mesh=wall(0,2,0,3,4)
  assert(!a.effect(cast(1.48,1.1),'hand').broken)
  const cut=cast(1.48,1.1)
  assert(cut.face&&cut.point.z<-.07)
  assert(!cast(1.52,1.1))
  assert(cast(1.18,1.1).point.z===0)
  a.pool.update(.1,{...player,x:984})
  assert(!mesh.getObjectByName('Shell · exposed material'))
  a.pool.update(.1,player)
  assert(cast(1.48,1.1).point.distanceTo(cut.point)<.0001)
  reset();cuts.dispose()
  console.log('PASS recessed hand chip at edge, unload, restore')
}
{
  // End of a walk-in. The same sphere must cut the adjacent wall,
  // collision and lining, stopping before the untouched far end.
  const {scene,street,wall,cast,actions:a,cuts,active,bank,plan,reset}=world()
  const b={id:'creator.corner',asset:{},ring:[[-5,0],[5,0],[5,-5],[-5,-5]],holes:[],shell:street,
    doors:[],authored:[],base:0,top:9.6,floors:3,clear:()=>true,active:()=>true}
  b.lines=edges(b);bank.list.push(b)
  wall(0,4.8,0,10,9.6,false,street)
  const side=wall(5,4.8,-2.5,5,9.6,false,street)
  side.rotation.y=Math.PI/2;side.updateMatrixWorld(true)
  const group=new T.Group(),panels=cuts.mount(b,group)
  const f=facade(b,plan,0,panels,b)
  active.set(b.id,{b,plan,group,panels,near:()=>true,faces:new Map([[0,f]])})
  const ray=(z,y=1.28)=>a.trace(V(7,y,z),V(-1,0,0),4)
  assert(ray(-1.3)&&!passage(f,5,-1.3,0,.26,1.77))
  const hit=cast(4.35,1.28)
  assert(a.pulse(hit.point,hit).open)
  assert(!cast(4.74,1.28,6,8))
  assert(!ray(-1.3)&&passage(f,5,-.83,0,.26,1.77))
  assert(ray(-1.89)&&!passage(f,5,-2,0,.26,1.77))
  assert(!!side.getObjectByName('Shell · exposed material'))
  let count=0
  for(let i=0;i<50;i++)for(let j=0;j<20;j++){
    const z=-.014-.047*i,y=.17+j*.14
    // Compare at the outer plane. A ray which goes farther may meet
    // exposed masonry on the inner lip of an oblique return.
    const h=a.trace(V(7,y,z),V(-1,0,0),2.00005)
    if(!h){
      const lip=ray(z,y)
      if(lip)assert(lip.point.x<5&&lip.point.x>4.77&&lip.face?.section)
    }
    assert.equal(!h,passage(f,5,z,y,1e-7,0),'corner '+[z,y,h?.point?.toArray(),h?.face?.section?.owner,h?.p?.id])
    count++
  }
  reset();panels.dispose();cuts.dispose()
  console.log('PASS walk-in around corner, visible opening and collision at',count,'points')
}
{
  // A thin freestanding slab has two real sides. A deep strike exits it
  // without growing a bowl out the back, even on a transformed object.
  const {block,cast,actions:a,cuts,reset}=world()
  const panel=new T.Mesh(new T.BoxGeometry(8,5,.25),new T.MeshBasicMaterial({side:T.DoubleSide}))
  panel.position.set(0,2.5,-.125)
  block.add(panel);panel.updateMatrixWorld(true)
  const hit=cast(.31,2.43)
  assert(a.pulse(hit.point,hit).broken)
  assert(!cast(.31,2.43),'true through-cut in thin material')
  const core=panel.getObjectByName('Shell · exposed material')
  const points=core.geometry.attributes.position
  for(let i=0;i<points.count;i++)assert(Math.abs(points.getZ(i))<=.12501,'no protrusion on back face')
  reset();cuts.dispose()
  console.log('PASS through-cut in thin closed geometry')
}
