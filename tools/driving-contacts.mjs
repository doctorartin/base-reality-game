// Representative contacts on the same clear test strip as verify-game.
// Only the starting geometry and incoming velocities are staged.
import assert from 'node:assert/strict'
export function drivingChecks(qa,reset){
  const {vehicle:ride,outside}=qa,{boxes,fleet}=outside
  const ev=fleet.find(m=>m.id==='car-11'),hatch=fleet.find(m=>m.id==='car-12')
  const go=(n,steer=0,power=0)=>{for(let i=0;i<n;i++)ride.update(1/90,steer,power)}
  const wall={x:348,z:500,w:.026,d:16,h:9}
  const begin=()=>{
    reset()
    Object.assign(ev,{x:345,z:500,angle:0})
    qa.warp(345,501.78,0)
    assert.equal(ride.choose(true)?.id,ev.id)
    assert(ride.enter());go(161);assert(ride.driving)
  }
  begin()
  boxes.push(wall)
  Object.assign(ev,{vx:13,speed:13})
  go(9,0,.24)
  const hp=qa.hp
  assert(ev.wear?.zones.front>0&&!ev.wear.zones.rear&&hp<100&&hp>50&&!ev.wrecked)
  const damage=ev.wear
  assert(damage.power>0&&damage.grip>0&&damage.steer>0&&damage.panes===1)
  go(62,0,-.8)
  assert(ev.speed< -1&&qa.hp===hp,'one graded event and quick reverse')
  boxes.splice(boxes.indexOf(wall),1)
  console.log('PASS front-only damage, glass, handling loss and reverse after impact',hp)
  begin()
  // Keep the actual vehicle solver and prop trajectory. Use a lightweight
  // bin proxy on this strip so this test doesn't change a map asset.
  const bin={kind:'bin',model:new ev.mesh.constructor(),x:348,z:500.41,w:.54,d:.54,h:1.04}
  boxes.push(bin)
  Object.assign(ev,{vx:21,speed:21})
  go(73,0,.4)
  assert(bin.impacted&&bin.broken&&bin.model.position.z>bin.z+1)
  assert(ev.x>357&&ev.speed>19&&qa.hp===100&&!ev.wrecked)
  reset()
  assert(!bin.broken&&!bin.impacted&&bin.model.position.z===bin.z)
  boxes.splice(boxes.indexOf(bin),1)
  console.log('PASS bin displaced and reset without stopping or totaling the car')
  begin()
  // A corner clips an extremely thin wall nearly parallel to travel.
  wall.x=345.999
  boxes.push(wall)
  Object.assign(ev,{angle:Math.PI/2,vx:2.5,vz:-11,speed:11,skate:.7})
  go(7,0,.2)
  assert(ev.z<499.4&&!ev.wrecked&&qa.hp===100&&ev.x<345.06&&ride.stats.scrapes)
  boxes.splice(boxes.indexOf(wall),1)
  console.log('PASS shallow scrape retains travel along wall')
  begin()
  wall.x=345.996
  boxes.push(wall)
  Object.assign(ev,{angle:Math.PI/2,vx:14.85,vz:0,speed:0,skate:.5})
  go(1)
  assert(ev.tumble&&!ev.totaled&&!ride.exit())
  let high=0
  for(let i=0;i<320;i++){
    go(1,.9,.95)
    high=Math.max(high,ev.alt)
  }
  assert(high>.5&&ev.inverted&&!ev.tumble&&!ev.totaled&&ride.driving)
  const x=ev.x,z=ev.z
  go(90,-1,1)
  assert(Math.hypot(ev.x-x,ev.z-z)<.003,'a roof landing cannot be driven away')
  assert(ride.exit());go(170)
  assert(!ride.active&&ev.inverted&&qa.player.g.visible&&qa.safeStep(qa.player.x,qa.player.z))
  boxes.splice(boxes.indexOf(wall),1)
  console.log('PASS physical roof landing, no auto-righting, exit only after rest')
  begin()
  // A hard but repairable nose strike pitches the car into the air.
  // Power must stay unavailable until the wheels have settled.
  wall.x=348
  boxes.push(wall)
  Object.assign(ev,{vx:21,speed:21})
  go(5,0,.4)
  assert(ev.tumble&&!ev.totaled)
  const lost=qa.hp
  go(150,.82,0)
  assert(!ev.tumble&&!ev.inverted&&qa.hp===lost&&lost>10)
  // The damaged electric drivetrain now ramps up even in reverse.
  go(55,0,-1)
  assert(ev.speed<-.2&&!ev.braking,'reverse engages after the wheel landing')
  go(107,0,-1)
  assert(ev.speed< -1.7,'drive away under the remaining power')
  boxes.splice(boxes.indexOf(wall),1)
  console.log('PASS repairable flight, wheel landing, recovery and no extra HP charge')
  begin()
  // Full-speed wall against a 26 mm wall with a single stalled frame.
  wall.x=348
  boxes.push(wall);Object.assign(ev,{speed:55,vx:55})
  ride.update(.08,0,1)
  assert(ev.x<346&&ev.totaled&&ev.tumble&&qa.hp===10)
  go(450)
  assert(!ride.active&&ev.totaled&&ev.mesh.visible&&ride.stats.totaled===1)
  boxes.splice(boxes.indexOf(wall),1)
  console.log('PASS high-speed swept wall, automatic egress and single 10 HP clamp')
  begin()
  Object.assign(hatch,{x:350.2,z:500,angle:Math.PI})
  Object.assign(hatch.wall,{x:hatch.x,z:hatch.z,w:4.5,d:1.93})
  Object.assign(ev,{speed:38,vx:38})
  go(3,0,.71)
  assert(ev.tumble&&hatch.tumble&&ev.vx<0&&hatch.vx>0)
  assert(ev.totaled&&hatch.totaled&&ride.stats.totaled===2)
  assert(qa.hp===10&&ride.stats.parts===2&&ride.stats.shattered===2)
  go(460)
  assert(!ride.active&&!ev.tumble&&!hatch.tumble&&ev.mesh.visible&&hatch.mesh.visible)
  assert(ev.wall.x===ev.x&&hatch.wall.x===hatch.x)
  assert(boxes.filter(p=>p.fragment).length===2)
  assert(ev.x<hatch.x&&qa.hp===10)
  const remains=boxes.find(p=>p.fragment)
  const third=fleet.find(m=>m.id==='car-13')
  // Approach the settled part with another car from the unblocked end.
  const partBefore=[remains.x,remains.z]
  for(let i=0;i<16&&!ride.stats.kicks;i++){
    const a=2*Math.PI*i/16,c=Math.cos(a),s=Math.sin(a)
    const x=remains.x-c*2.7,z=remains.z+s*2.7
    if(!qa.safeStep(x,z))continue
    Object.assign(third,{x,z,angle:a,speed:7,vx:c*7,vz:-s*7,runaway:true})
    go(10)
  }
  assert(ride.stats.kicks>0&&Math.hypot(remains.x-partBefore[0],remains.z-partBefore[1])>.01)
  reset()
  assert(!boxes.some(b=>b.fragment)&&!ev.wear&&!hatch.wear&&!ev.wrecked&&!hatch.wrecked)
  console.log('PASS two-car recoil, glass, momentum, debris recontact and reset')
}
