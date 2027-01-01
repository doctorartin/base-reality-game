import {es as ES,xz as town} from './malmo/places.js'
import {frameFor as frameForCheck} from './malmo/world-grid.js'
import {siteFor as fixtureAt,local as fromWorld,project as toWorld} from './creator/site.js'
// in scene
let frame,initial
G.configure=async selection=>{
  const site=fixtureAt(await pack('registry'),selection)
  frame=frameForCheck(site).game
  return G.details()
}
G.coord=(p=player)=>fromWorld(frame,[p.x,p.z])
G.advance=()=>{
  malmo.field.update(...ES(player.x,player.z))
  created.tick(.8,false)
}
G.actor=()=>G.created.primary?.asset||G.created.current
G.details=()=>{
  const a=G.actor(),m=vehicle.occupied,b=a?.street?.doors?.[0]
  return {loaded:!!a,authored:!!G.created.current?.regional,regional:a?.regional,
    walking:!!G.walkIn,car:!!m,driving:vehicle.driving,position:G.coord(),pace:m?.speed,
    topology:a?[a.pkg.street.houses.length,a.pkg.objects.length,a.street.doors.length,a.blocks.length,a.actors.length]:null,
    visible:!!a?.group.parent&&a?.group.visible,door:b&&[...fromWorld(frame,[b.x,b.z]),b.nx,b.nz],
    preview:!!a?.place.draft,model:!!a&&a.group.children.length,collision:a&&[[-8,-39],[-5,0],[12,-5]].map(p=>{
      const [x,z]=toWorld(frame,p)
      return malmo.nav.test(...ES(x,z),1.75,.12,.19)?.type||null}),
    street:!!malmo.field,world:gameMarker(),ui:el('buildBadge').innerText,notice:el('toast').textContent}
}
G.nearby=()=>outside.scene.children.filter(c=>c.name.startsWith('Shared · ')).map(c=>[c.visible,c.children.length])
G.where=()=>ES(player.x,player.z)
G.road=p=>G.walk(fromWorld(frame,town(...p)))
G.walk=(goal,limit=2200)=>{
  const [x,z]=toWorld(frame,goal)
  let stuck=0,travel=0,step=0,flips=0,prev=!!created.current?.regional,n=0
  keys.add('KeyW');keys.add('ShiftLeft')
  for(;n<limit;n++){
    const u=player.x,v=player.z
    if(Math.hypot(u-x,v-z)<.28)break
    yaw=displayYaw=Math.atan2(u-x,v-z)
    move(.04)
    created.tick(.04,false)
    malmo.field.update(...ES(player.x,player.z))
    const now=!!created.current?.regional
    if(now!==prev){prev=now;flips++}
    const len=Math.hypot(player.x-u,player.z-v)
    travel+=len;step=Math.max(step,len)
    if(len<.001){if(++stuck>10)break}else stuck=0
  }
  keys.clear();G.dt(20,3)
  return {m:travel,flips,step,n,remaining:Math.hypot(x-player.x,z-player.z),pos:G.coord(),inside:prev}
}
G.lookAt=(target)=>{
  const [x,z]=toWorld(frame,target)
  G.look(Math.atan2(player.x-x,player.z-z),.115)
  G.dt(32,14)
  return G.details()
}
G.launched=()=>{
  if(!vehicle.driving)throw Error('Missing approach car')
  initial=vehicle.occupied
  return G.savedPose()
}
G.carStart=()=>{
  const a=G.actor(),m=a?.parked
  if(!m||!vehicle.driving||m!==vehicle.occupied)throw Error('No authored vehicle')
  initial=m
  G.dt(10,4)
  return G.details()
}
G.gas=(power,goal,limit=800)=>{
  const m=vehicle.occupied
  if(!m||initial!==m)throw Error('Lost vehicle')
  let travel=0,step=0,flips=0,prev=!!created.current?.regional,n=0
  const side=Math.sign(goal-G.coord(m)[1]),speed=[]
  for(;n<limit;n++){
    const u=m.x,v=m.z
    vehicle.update(2/90,0,power)
    malmo.field.update(...ES(m.x,m.z))
    created.tick(2/90,false)
    const len=Math.hypot(u-m.x,v-m.z)
    travel+=len;step=Math.max(step,len)
    const now=!!created.current?.regional
    if(prev!==now){prev=now;flips++;speed.push(m.speed)}
    if(side*(goal-G.coord(m)[1])<.1)break
    if(n>200&&travel<.2)break
  }
  hud()
  return {n,m:travel,step,flips,speed,pos:G.coord(m),inside:prev,alt:m.alt,goal,body:m===initial}
}
G.savedPose=()=>[...G.coord(),vehicle.occupied===initial,...(vehicle.occupied?[initial.x,initial.z,initial.angle,initial.speed,initial.vx,initial.vz]:[])]
G.public=()=>outside.scene.children.filter(c=>c.name.startsWith('Shared · ')).map(c=>[c.visible,c.children.length])
G.point=p=>toWorld(frame,p)
