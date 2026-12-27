// Real Malmö data and controller, synthetic DOM. No collision or door
// bypass. Relocations only set up the separate approaches at the station.
import assert from 'node:assert/strict'
export async function verifyStation({qa,el,tick,tap}){
  const {rail,player:p,keys,outside}=qa
  const {abs,PI,hypot}=Math
  const nav=outside.malmo.nav
  const nearby=(x,z,r=.43)=>assert(hypot(p.x-x,p.z-z)<r,'At '+[p.x,p.z]+', expected '+[x,z])
  const action=label=>assert.equal(qa.interaction?.primary?.label,label,'At '+[p.x,p.z])
  const face=yaw=>{qa.warp(p.x,p.z,yaw);tick(2)}
  function leg(key,count){
    // Step the regular input/collision path at 50 ms. Refresh rendering
    // and HUD at checkpoints, including every interaction.
    keys.add(key);keys.add('ShiftLeft')
    for(let i=0;i<count;i++){qa.move(.05);rail.update(.05)}
    keys.clear();tick(2)
  }
  function walk(x,z){
    face(Math.atan2(p.x-x,p.z-z))
    leg('KeyW',Math.round(hypot(p.x-x,p.z-z)/.25))
    nearby(x,z)
  }
  async function through(d,initial=false){
    const {x,z,nx,nz}=d,portal=rail.hall(d)
    if(!initial)qa.warp(x+nx*2.35,z+nz*2.35,Math.atan2(nx,nz))
    tick(3)
    assert(!portal.box.broken)
    action('Open door')
    leg('KeyW',15)
    assert((p.x-x)*nx+(p.z-z)*nz>0,'Closed door admitted player')
    action('Open door')
    tap();await new Promise(r=>setTimeout(r,290));tick(7)
    assert(portal.box.broken&&!qa.inside&&!el('editor').open,'Must open onto the actual hall')
    walk(x-3.1*nx,z-3.1*nz)
    if(!initial){
      walk(x+2.35*nx,z+2.35*nz)
      rail.reset()
    }
  }
  const doors=qa.doors.filter(d=>d.label==='Glashallen')
  assert.equal(doors.length,4)
  const start=rail.start('hall')
  nearby(start.x,start.z)
  await through(qa.target,true)
  walk(-80,-66.7)
  walk(-24,-66.7)
  walk(-24,-84)
  assert(!qa.inside)
  assert.equal(rail.trains.length,3)
  const approach=(d,r=1.74)=>[d.x+r*d.nx,d.z+r*d.nz,Math.atan2(d.nx,d.nz)]
  const board=(d,setup=true)=>{
    const [x,z,yaw]=approach(d)
    if(setup){qa.warp(x,z,yaw);tick(5)}else{walk(x,z);face(yaw)}
    action('Board train')
    tap();tick(15)
    assert(rail.active&&!rail.crossing&&!qa.inside)
    assert.equal(p.level,1.02)
    action('Leave train')
  }
  function leave(d){
    action('Leave train')
    tap();tick(15)
    assert(!rail.active&&!rail.driving)
    assert.equal(p.level,0)
    assert(nav.safe(p.x,p.z,0,.32))
    assert(!qa.groundMesh.solid(p.x,p.z,0,.3))
    assert((p.x-d.x)*d.nx+(p.z-d.z)*d.nz>1)
  }
  for(const [i,t] of rail.trains.entries()){
    const first=t.doors[0],last=t.doors.at(-1)
    assert(!nav.safe(t.at(first.s).x,t.at(first.s).z),'Track remains off-limits')
    board(first,i!==0)
    leg('KeyW',310)
    action('Drive train')
    const at=t.at(t.hi)
    nearby(at.x,at.z)
    tap();tick(4)
    assert(rail.driving&&!el('leaveCar').hidden)
    assert(t.cars.every(c=>c.model.shutters.visible&&!c.model.stairs.visible))
    leg('KeyW',630)
    assert.equal(t.start,t.last)
    assert.equal(rail.speed,0)
    assert(abs(p.x-at.x)>5,'Train stayed on a straight line through the bend')
    for(const c of t.cars){
      const o=c.root
      assert.equal(o.position.x,c.x)
      assert.equal(o.position.z,c.z)
    }
    leg('KeyS',630)
    assert.equal(t.start,t.first)
    assert.equal(rail.speed,0)
    leg('KeyW',94)
    assert(rail.speed>0&&t.start>t.first)
    el('leaveCar').click()
    tick(34)
    assert(!rail.driving&&rail.active&&el('leaveCar').hidden)
    assert(t.cars.every(c=>!c.model.shutters.visible))
    leg('KeyW',7)
    leave(last)
    board(last)
    leg('KeyS',310)
    action('Drive train')
    tap();tick(4)
    assert(rail.driving)
    const from=t.start
    leg('KeyW',62)
    assert(t.start<from-12)
    el('leaveCar').click();tick(36)
    assert(!rail.driving)
    leg('KeyW',7)
    leave(first)
    console.log('PASS',t.model.id,'walked',t.cars.length,'cars, drove both directions and both cabs, left at each end')
  }
  for(const d of doors.slice(1))await through(d)
  console.log('PASS four glass doors, atrium, concourse and platform 7')
  board(rail.trains[0].doors.at(-2))
  leg('KeyW',50);tap();leg('KeyW',68)
  assert(rail.driving)
  el('reset').click();tick(6)
  assert(!rail.active&&rail.trains.every(t=>t.start===t.homeM))
  assert(!doors.some(d=>rail.hall(d).box.broken))
  nearby(start.x,start.z)
  action('Open door')
  console.log('PASS Reset dismounts, re-parks all trains and restores doors')
}
