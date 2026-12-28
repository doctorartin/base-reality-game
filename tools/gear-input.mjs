// VERIFY_GEAR=1 node tools/verify-game.mjs
// Boot the actual game with its synthetic DOM and renderer. Seed only
// equipment and street positions, then use the game's input handlers.
import assert from 'node:assert/strict'
export async function verifyGear({qa,el,tick,tap}){
  const {T,gear,homes,props,balance,camera,player,outside}=qa
  const screen=o=>{
    const v=o.clone().project(camera)
    return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]
  }
  async function press(x,y){
    tap(0,x,y)
    await new Promise(resolve=>setTimeout(resolve,285))
    tick()
  }
  function cycle(){
    window.onkeydown({code:'KeyQ'})
    window.onkeyup({code:'KeyQ'})
    tick()
  }
  const load=()=>assert(balance.restore({cash:333,karma:1,small:'paintball',big:'minigun'},props.make))
  const reset=()=>{el('reset').click();tick(4)}
  const street=()=>{qa.warp(-6,10,0);tick(7);load();tick(6)}
  street()
  // Counter-steer through a half orbit to keep the original world course.
  // Position, the facing of the legs and the camera are independent.
  const pad=el('view'),sense=el('sense'),original=sense.value
  sense.value='100'
  const finger=(pointerId,clientX,clientY)=>({pointerId,clientX,clientY,pointerType:'touch',timeStamp:performance.now()})
  pad.onpointerdown(finger(3,65,640));pad.onpointermove(finger(3,65,592));tick(2)
  const start=player.z
  pad.onpointerdown(finger(4,214,638))
  for(let i=1;i<=5;i++){
    const a=i*Math.PI/5
    pad.onpointermove(finger(4,223+a/.022,638))
    pad.onpointermove(finger(3,65-48*Math.sin(a),640-48*Math.cos(a)))
    tick(1)
  }
  tick(3)
  assert(camera.position.z<player.z&&player.z<start-.5,'running toward camera')
  assert(Math.cos(player.g.rotation.y)<-.98&&Math.abs(player.festival.turn)>1.7,'look behind without reversing feet')
  pad.onpointerup(finger(4,366,638));tick(3)
  assert(camera.position.z<player.z&&Math.cos(player.g.rotation.y)<-.98,'release right stick without recentering')
  pad.onpointerup(finger(3,65,688))
  sense.value=original
  console.log('PASS counter-steered right thumb orbit, running toward camera, independent release')
  reset();street()
  assert.match(el('hint').textContent,/switch gear/i)
  const body=new T.Vector3(player.x,player.level+1.23,player.z)
  await press(...screen(body))
  assert.equal(balance.equipped,'minigun')
  cycle();assert(!balance.equipped)
  await press(...screen(body))
  assert.equal(balance.equipped,'paintball')
  assert.doesNotMatch(el('hint').textContent,/switch gear/i)
  await press(...screen(body))
  const trigger=()=>press(innerWidth*.91,innerHeight*.4)
  function pinch(from=279,to=379){
    const view=el('view')
    const touch=(pointerId,clientX)=>({pointerId,clientX,pointerType:'touch',clientY:550,timeStamp:performance.now()})
    view.onpointerdown(touch(10,233));view.onpointerdown(touch(11,from))
    view.onpointermove(touch(11,to))
    view.onpointerup(touch(11,to));view.onpointerup(touch(10,233));tick(4)
  }
  await trigger();assert(gear.firing);tick(15);assert(!gear.firing)
  pinch();assert(qa.lens>.8)
  await trigger()
  assert(gear.firing)
  const checkFacing=()=>{
    const mesh=balance.equipment.mesh
    mesh.updateWorldMatrix(true,false)
    const bore=new T.Vector3(0,0,1).transformDirection(mesh.matrixWorld)
    assert(bore.dot(camera.getWorldDirection(new T.Vector3()))>.91,balance.equipped+' aimed away from view')
    assert(player.weaponAim?.firing)
  }
  const posZ=player.z
  qa.keys.add('KeyS');qa.keys.add('ShiftLeft')
  tick(5);checkFacing()
  assert(player.z>posZ+.1&&Math.cos(player.weaponAim.moveYaw-player.weaponAim.yaw)<-.8,'retreat while firing forward')
  assert(Math.cos(player.g.rotation.y-player.weaponAim.yaw)<-.8,'legs run forward under fire')
  qa.keys.delete('KeyS');qa.keys.add('KeyD')
  tick(4);checkFacing()
  assert(Math.abs(Math.cos(player.weaponAim.moveYaw-player.weaponAim.yaw))<.45,'strafe without turning away')
  qa.keys.clear()
  tick(11);assert(gear.firing)
  console.log('PASS actual camera, pinch, forward stride and sideways movement under continuous fire')
  await trigger();assert(!gear.firing)
  await trigger();assert(gear.firing)
  window.onblur();assert(!gear.firing)
  console.log('PASS avatar touch, Q, retiring cue, rotary burst, pinch to aim, sustained tap on/off and blur')
  for(const id of ['burst','hose','extinguisher','bow','bat','crowbar','grapple','bottle','brick','paintball']){
    reset()
    qa.warp(-6,10,0);tick(5)
    const slot=['bottle','brick','paintball'].includes(id)?'small':'big'
    assert(balance.restore({cash:333,karma:1,[slot]:id},props.make))
    tick(4);pinch()
    assert(qa.lens>.8&&!qa.reticle.hidden,id+' right pinch')
    if(['burst','hose','extinguisher'].includes(id)){
      await trigger();tick(22);assert(gear.firing,id+' latched');checkFacing()
      if(id!=='burst')assert(outside.scene.getObjectByName('Water, foam and sparks').count>18)
      await trigger();assert(!gear.firing,id+' stopped')
    }
    pinch(379,240);assert(!qa.lens)
  }
  console.log('PASS shoulder zoom for other gear, rifle, hose and extinguisher sustained fire and stop')

  // Use one plain test pedestrian on the active Malmö walk-in street.
  // Place it in the actual shoulder sight after the camera settles. Fire
  // through normal input so a menu stealing an aimed tap fails this check.
  const {actor,pose}=qa
  for(const id of ['vista','bow','paintball','minigun','hose','burst','pop','shotgun']){
    reset()
    const nx=.993453,nz=.11424,a=Math.atan2(nx,nz)
    qa.warp(-84.321696+5.5*nx-.75*nz,228.204017+5.5*nz+.75*nx,a)
    qa.aim(.09);tick(12)
    assert(balance.restore({cash:333,karma:1,[id==='paintball'||id==='pop'?'small':'big']:id},props.make))
    tick(6);pinch()
    assert(qa.lens>.8)
    camera.updateMatrixWorld()
    // Scope moves the camera to the player's eye. Keep the fixture on
    // this side of the real wall for the first-person ray too.
    const pos=camera.position.clone().addScaledVector(camera.getWorldDirection(new T.Vector3()),id==='vista'?3.9:5.92)
    const who=actor(outside.scene,1,pos.x,pos.z,a)
    outside.people.push(who);pose(who);tick(4)
    assert(qa.vistaFX.pick(camera,30,true)?.p===who,id+' shoulder sight')
    await trigger()
    if(id==='paintball'){
      assert(who.action==='flinch'&&outside.scene.getObjectByName('Washable colour')?.visible)
    }else if(id==='bow'){
      tick(34)
      assert(who.ragdoll?.pin&&who.staysDown&&who.ragdoll.settled,'solid wall catch')
    }else{
      const continuous=['minigun','burst','hose'].includes(id)
      assert.equal(gear.firing,continuous,id)
      if(id==='minigun')tick(6)
      assert.equal(who.action,'fall',id)
      assert.equal(who.staysDown,id!=='hose',id+' down state')
      if(continuous){await trigger();assert(!gear.firing)}
    }
    outside.people.splice(outside.people.indexOf(who),1)
    who.g.removeFromParent();who.distant?.removeFromParent()
  }
  console.log('PASS actual Malmö street, pinch, tap, five bullet weapons, solid backstop, paint and three continuous actions')

  // Start at the raised Turning Torso landing. The rail itself still
  // looks onto solid terrace. Cross it with the real input handler, then
  // position the player on the supported outer edge and pinch to aim.
  {
    reset()
    qa.warp(-864.1,1272.41,0);tick(12)
    const tower=homes.active.get('malmo:449376')
    assert(tower&&tower.b.top>185)
    const {x,z}=tower.plan.hatch.exit
    qa.warp(x,z,0);player.level=tower.b.top;tick(8)
    assert(homes.inside===tower)
    assert(balance.restore({cash:333,karma:1,big:'vista'},props.make));tick(7)
    qa.warp(-882.75,1259.427,1.6412);tick(3)
    function climb(){
      qa.keys.add('ShiftLeft');qa.keys.add('KeyW');tick(2)
      qa.keys.clear();tick(24)
    }
    climb()
    assert(qa.roof?.perch&&qa.interaction?.primary?.id==='fire')
    pinch();qa.aim(1.285);tick(4)
    assert(qa.lens>.8&&qa.interaction?.primary?.id==='fire')
    assert(homes.hits.trace(camera.position,camera.getWorldDirection(new T.Vector3()),10)?.distance<5)
    pinch(379,240);climb()
    const u=-888.584348,v=1257.44764
    assert(player.level===190&&qa.roof.supports(u,v))
    const who=actor(outside.scene,1,-931.494,1222.64,0)
    outside.people.push(who);pose(who)
    qa.warp(u,v,Math.atan2(u-who.x,v-who.z));tick(4)
    pinch();qa.aim(1.28);tick(4)
    const eye=camera.position
    qa.aim(Math.atan2(eye.y-1.11,Math.hypot(eye.x-who.x,eye.z-who.z)));tick(4)
    assert(qa.lens>.8&&qa.interaction?.primary?.id==='fire')
    const pick=qa.vistaFX.pick(camera,240,true)
    assert(pick?.p===who&&eye.distanceTo(pick.at)>190)
    await trigger()
    assert(qa.toys.result==='actor'&&who.action==='fall'&&who.staysDown)
    outside.people.splice(outside.people.indexOf(who),1)
    who.g.removeFromParent();who.distant?.removeFromParent()
    console.log('PASS Turning Torso perch, solid terrace, supported edge and scoped Vista street hit beyond 190 m')
  }

  // On the legacy Börshuset roof, deliberately tap a costume away from
  // the camera centre. The surface behind it must not consume the tap.
  {
    reset()
    assert(balance.restore({cash:333,karma:1,big:'vista'},props.make));tick(7)
    qa.mount(42,39);qa.aim(.49);tick(5)
    const who=actor(outside.scene,1,37.23,15.48,0)
    outside.people.push(who);pose(who);tick(4)
    const point=new T.Vector3(who.x,1.08,who.z)
    const back=homes.hits.trace(camera.position,point.clone().sub(camera.position).normalize(),130)
    assert(!qa.lens&&qa.interaction?.primary?.id==='fire'&&back?.distance>camera.position.distanceTo(point))
    await press(...screen(point))
    assert(qa.toys.result==='actor'&&who.action==='fall'&&who.staysDown)
    outside.people.splice(outside.people.indexOf(who),1)
    who.g.removeFromParent();who.distant?.removeFromParent()
    console.log('PASS legacy roof, unscoped off-centre tap, costume in front of scene geometry')
  }

  reset();street();cycle();cycle()
  const clear=gear.place({id:'football',x:player.x+.84,z:player.z-1.6,key:'input-ball'})
  tick(5)
  const ball=[...outside.cargo].find(b=>b.id==='football'&&Math.abs(player.z-b.z-1.6)<.01)
  const pt=screen(new T.Vector3(ball.x,ball.level+.13,ball.z))
  await press(...pt)
  assert(!gear.held&&qa.gesture.active,'approach the ball before taking it')
  tick(42)
  assert(gear.held===ball,JSON.stringify({pt,label:qa.interaction?.primary?.label,id:balance.equipped,held:gear.held?.id,action:player.action}))
  tap(0,...pt);tap(100,...pt);tick(3)
  assert(!gear.held&&outside.cargo.has(ball))
  clear();tick()
  assert(!outside.cargo.has(ball))
  // The pickup now walks up to the ball. Keep the independent loot
  // exchange on its original clear patch of street.
  qa.warp(-6,10,0);tick(7)
  const remove=props.place({id:'grapple',x:player.x,z:player.z-1.45,key:'input-loot'})
  tick(5)
  const loot=props.items.find(i=>i.source==='find:input-loot'),old=balance.big
  const xy=screen(loot.mesh.position)
  tap(0,...xy);tap(100,...xy);tick(21)
  assert(balance.big===loot&&old.state==='ground')
  assert(!props.items.some(i=>i!==old&&i.id===old.id&&i.state==='ground'&&i.x===old.x&&i.z===old.z))
  remove()
  console.log('PASS physical prop pickup and release, rapid touch swap and single recoverable drop')

  reset()
  // A real street ledge, followed by a descent with the tool holstered.
  // Provide a rectangle for the synthetic DOM's otherwise sizeless action rail.
  const rail=el('actionHint'),rect=rail.getBoundingClientRect
  rail.getBoundingClientRect=()=>({left:310,right:380,top:520,bottom:635})
  qa.warp(30,1,0);tick(5)
  assert(balance.restore({cash:0,karma:0,big:'grapple'},props.make))
  tick(6)
  assert.equal(qa.interaction?.primary?.id,'gear:hook')
  await press(342,570);assert(gear.moving)
  tick(24);assert(player.rooftop&&player.level>6)
  cycle();assert(!balance.equipped)
  assert.equal(qa.interaction?.primary?.label,'Rappel')
  await press(342,570);assert(gear.moving)
  tick(24)
  assert(!player.rooftop&&Math.abs(player.level)<.08&&Math.hypot(player.x-30,player.z-1)<.1)
  console.log('PASS surveyed roof grapple and safe rappel while holstered')
  reset()
  const yaw=Math.atan2(.993453,.11424)
  qa.warp(-82.08,228.462,yaw)
  assert(balance.restore({cash:0,karma:0,big:'grapple'},props.make))
  qa.aim(.12);tick(9)
  assert.equal(qa.interaction?.primary?.label,'Grapple')
  await press(342,570)
  assert(gear.moving)
  tick(68)
  assert.equal(homes.status()?.zone,'roof')
  const before=[player.x,player.z]
  qa.keys.add('KeyD');tick(17);qa.keys.clear()
  assert(Math.hypot(player.x-before[0],player.z-before[1])>1.45)
  qa.warp(player.x,player.z,yaw+Math.PI)
  qa.aim(.58);tick(9)
  assert.equal(qa.interaction?.primary?.label,'Rappel')
  await press(342,570);assert(gear.moving)
  tick(68)
  assert(!player.rooftop&&!homes.inside&&player.level<.32)
  rail.getBoundingClientRect=rect
  console.log('PASS Malmö walk-in roof, traverse ledge and rappel away from ascent')

  reset()
  // The door used by the existing Malmö block walk-in preview.
  const u=-84.321696,v=228.204017,nx=.993453,nz=.11424
  qa.warp(u+2.26*nx,v+2.26*nz,Math.atan2(nx,nz))
  qa.aim(.115);tick(10)
  assert.equal(qa.interaction?.primary?.id,'roomUse')
  await press(...screen(new T.Vector3(u,1.14,v)))
  tick(17)
  qa.keys.add('KeyW')
  for(let i=0;i<42&&!homes.inside;i++)tick(1)
  const at=[player.x,player.z]
  tick(2)
  const walk=Math.hypot(player.x-at[0],player.z-at[1])*.5
  const mid=[player.x,player.z]
  qa.keys.add('ShiftLeft');tick(1);qa.keys.delete('ShiftLeft')
  const run=Math.hypot(player.x-mid[0],player.z-mid[1])
  assert(walk>.01&&run>walk*1.78&&run<walk*2.08,JSON.stringify({walk,run}))
  tick(2);qa.keys.clear()
  assert(homes.inside&&homes.status().zone==='hall')
  console.log('PASS indoor walk/run key input', {walk,run})
  load();tick(3)
  // Walk-ins use the same weapon aim as the street. Exercise the
  // desktop shortcut without changing the existing +/- overview.
  const scope=()=>{window.onkeydown({code:'KeyZ'});window.onkeyup({code:'KeyZ'});tick(3)}
  cycle();scope()
  assert(qa.lens===1&&qa.interaction?.primary.id==='gear:start')
  await trigger();assert(gear.firing)
  await trigger();assert(!gear.firing)
  scope();assert(!qa.lens)
  cycle();cycle()
  assert(gear.dropPoint())
  const unload=props.place({id:'crowbar',x:player.x-nx*1.12,z:player.z-nz*1.12,level:player.level,key:'hall'})
  tick(6)
  const bar=props.items.find(i=>i.source==='find:hall'),prior=balance.big
  await press(...screen(bar.mesh.position));tick(22)
  assert(balance.big===bar&&prior.state==='ground')
  assert(Math.abs(prior.level-player.level)<.01&&homes.visible(prior))
  assert(qa.pickup===prior)
  unload()
  console.log('PASS Malmö walk-in door, hall traversal, touch swap and recoverable old item')
}
