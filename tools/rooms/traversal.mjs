// The real shell, jagged impact cut, street car mesh, vault and player rig.
// Canvas/image imports use the same headless harness as the other room checks.
import '../malmo/headless.mjs'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {sillStep,squeeze,footStep,occupied,vehicleStep} from '../../src/traversal.js'
import {vaulting} from '../../src/vault.js'
import {crouchPose} from '../../src/human/traverse.js'
import {fieldPose} from '../../src/central/field-motion.js'
registerHooks({load(url,ctx,next){
  if(url.endsWith('.webp'))return {format:'module',shortCircuit:true,source:'export default ""'}
  return next(url,ctx)
}})
const {walkIns}=await import('../../src/rooms/walk-in.js')
const {fleetMesh}=await import('../../src/play/garage.js')
const {actor,pose}=await import('../../src/people.js')
const {navigation}=await import('../../src/malmo/navigation.js')
const {es}=await import('../../src/malmo/places.js')
const {advance}=await import('../../src/motion.js')

const scene=new T.Scene(),group=new T.Group()
scene.add(group)
const p=actor(scene,0,1.53,1.45,Math.PI)
const ring=[[-8,0],[8,0],[8,-13],[-8,-13]].map(q=>es(...q))
const house={id:12345,ring,x:ring[0][0],z:ring[0][1],poly:[ring],base:0,floors:1,h:3.4,front:[]}
const data={houses:[house],ground:{closed:[]}},nav=navigation(data)
const wall=new T.Mesh(new T.PlaneGeometry(16,3.4),new T.MeshBasicMaterial({side:T.DoubleSide}))
wall.position.y=1.7
group.add(wall)
const fleet=[]
const homes=walkIns({scene,people:[],boxes:[],fleet},p,()=>false)
homes.bind({data,nav,group})
function update(dt=1/60){
  scene.updateMatrixWorld(true)
  homes.update(dt,true)
}
update()
const m={x:0,z:2.26,angle:Math.PI/2,width:1.93,length:4.5,mesh:fleetMesh('compact')}
m.mesh.position.set(m.x,0,m.z);m.mesh.rotation.y=m.angle
scene.add(m.mesh);fleet.push(m)
const boxes=[{x:m.x,z:m.z,w:m.width,d:m.length,vehicle:m}]
const a=homes.active.get('malmo:12345')
assert(a)
assert.equal(homes.step(1.53,-.5,0),false)
const normal=p.level
p.crouch=1
assert.equal(footStep(homes,p,p.x,-.4),false,'even crouching cannot enter an intact wall')
assert.equal(p.level,normal)
p.crouch=0
const contact={x:0,z:.02,dx:0,dz:-1,y:1.15,car:m}
for(const closing of [0,4.6,7,8.99])assert(!homes.hits.vehicle({...contact,closing}))
assert.equal(homes.step(p.x,-.35,p.level),false,'low-speed bumps leave the wall intact')
const hit=homes.hits.vehicle({...contact,closing:12})
assert(hit?.broken&&hit.open)
update()
assert.equal(homes.step(p.x,-.35,p.level),false,'standing body catches the actual rim')
assert.equal(homes.npcStep(p.x,-.35,p.x,p.z),false,'NPCs retain standing clearance')
function walk(dt,dz){
  const step=squeeze(p,0,dz,dt,homes,boxes)
  const clear=(x,z)=>{
    const y=footStep(homes,p,x,z)
    if(y===false||y==null&&!nav.safe(x,z,p.level)||occupied(boxes,x,z,p.crouch))return false
    if(y!=null)p.level=y
    return true
  }
  advance(p,step?.dx??0,step?.dz??dz,boxes,dt,clear)
  update(dt)
  if(!homes.inside)p.level=0
}
for(const dt of [1/120,1/60,1/30,.08]){
  Object.assign(p,{x:1.53,z:1.46,level:0,crouch:0})
  update(dt)
  let crouched=false,paused=false
  for(let i=0;i<2/dt&&p.z> -1.7;i++){
    walk(dt,-5*dt)
    crouched||=p.crouch===1
    if(!paused&&Math.abs(p.z)<.13){
      paused=true
      for(let j=0;j<20;j++)walk(dt,0)
      assert.equal(p.crouch,1,'hold low with no input under the lip')
      pose(p,dt);fieldPose(p,dt,true);crouchPose(p);p.g.updateWorldMatrix(true,true)
      const bounds=new T.Box3().setFromObject(p.body,true)
      assert(bounds.max.y-p.level<1.22&&bounds.min.y-p.level>-.035)
      assert(p.limbs.every(l=>l.knee.rotation.x>1.3),'both knees fold')
      const camera=new T.PerspectiveCamera(54,.5,.04,1400)
      assert(homes.protect(camera,dt,0,.24,false,false))
      assert(Math.hypot(camera.position.x-p.x,camera.position.z-p.z)>.17,'retain third person')
    }
  }
  assert(paused&&crouched&&p.crouch===0)
  assert(homes.inside===a)
  assert(p.z< -1.2)
  for(let i=0;i<2/dt&&p.z<1.7;i++)walk(dt,5*dt)
  assert(p.z>1.2&&!homes.inside&&!p.crouch,'exit the same opening')
}
Object.assign(p,{x:1.76,z:1.45,level:0})
update()
for(let i=0;i<80;i++)walk(1/60,-.08)
assert(homes.inside===a&&p.x<1.63&&p.x>1.18,'small side correction between the car and a chipped edge')
console.log('PASS jagged impact, low side lane, idle clearance, toe contact, camera and two-way walk at four frame rates')
const context={homes,boxes,clear:(x,z,y,head)=>!nav.solid(x,z,head,y+.11,.23),
  street:(x,z)=>nav.safe(x,z,0,.35)?0:null}
const vault=vaulting(p)
function climb(q){
  assert(vault.climb(q))
  while(vault.active){
    vault.move(1/60)
    if(q.duck&&Math.abs(p.z)<.12)assert(p.crouch>.93,'lower before crossing')
    homes.update(1/60,false)
  }
  context.high=q.high
}
Object.assign(p,{x:0,z:4.85,level:0})
update()
assert(!vehicleStep(p,0,-.08,{...context,clear:(_x,_z,_y,head)=>head<2.2}),'blocked overhead')
m.vx=2
assert(!vehicleStep(p,0,-.08,context),'moving traffic')
m.vx=0
const up=vehicleStep(p,0,-.08,context)
assert(up?.high?.car===m)
climb(up)
assert(p.level>1.3&&p.level<1.62,'feet reach the compact roof')
for(let i=0;i<60;i++){
  const down=vehicleStep(p,0,-.08,context)
  if(down){assert(down.duck&&p.level<.9,'windscreen descends to bonnet');climb(down);break}
  const level=up.high.tread(p.x,p.z-.08,p.level,.29)
  assert(level!=null,'stay supported over the windscreen')
  p.z-=.08;p.level=level
}
assert(!context.high)
update()
assert(homes.inside===a)
const back=vehicleStep(p,0,.08,context)
assert(back?.duck&&back.high.car===m)
climb(back)
assert(!p.crouch)
for(let i=0;i<14;i++){
  const down=vehicleStep(p,.08,0,context)
  if(down){assert(down.down&&!down.duck);climb(down);break}
  p.x+=.08
  p.level=context.high.tread(p.x,p.z,p.level,.29)
}
assert(!context.high&&p.level===0&&!occupied(boxes,p.x,p.z),'free footing after street dismount')
console.log('PASS climb, bonnet descent, reverse climb, street dismount, overhead and moving vehicle guards')

const rotated={...m,angle:Math.PI/4}
const diagonal=[{x:0,z:m.z,w:4.51,d:4.51,vehicle:rotated}]
assert(!occupied(diagonal,1.9,m.z+1.9),'empty corner of a rotated body')
assert(occupied(diagonal,1.43,m.z-1.43,1),'even a crouched player cannot cross the vehicle')
homes.reset()
Object.assign(p,{x:0,z:.38,level:.74})
update()
context.high=up.high
assert(!vehicleStep(p,0,-.08,context),'no transfer into a repaired building')
assert.equal(footStep(homes,{...p,level:0,crouch:1},0,-.5),false)
console.log('PASS oriented vehicle, repaired wall, no crossing without a cut')

// A shattered window above the pavement still has a solid lower wall.
const shell=homes.active.get('malmo:12345')
const [blocked,pane]=shell.panels.list.filter(q=>q.exterior&&!q.locked&&q.kind==='window'&&Math.abs(q.z)<.03&&Math.abs(q.x)>2)
Object.assign(p,{x:blocked.x,z:.51,crouch:0,level:0})
assert(shell.panels.hit(blocked,1,null,null,{source:'gun',quiet:true}))
update()
assert(!sillStep(p,0,-.08,homes,boxes,context.street),'interior partition directly behind glass')
assert(pane)
Object.assign(p,{x:pane.x,z:.51,crouch:0,level:0})
update()
const cross=(dir,obstacles=boxes)=>sillStep(p,0,dir*.08,homes,obstacles,context.street)
assert(!cross(-1),'closed window')
assert(shell.panels.hit(pane,1,null,null,{source:'gun',quiet:true}))
update()
assert.equal(footStep(homes,p,p.x,-.4),false,'feet cannot walk through a sill')
assert(!cross(-1,[{x:p.x,z:-.65,w:.6,d:.6}]),'blocked on the far side')
const savedHeight=pane.pane.h
pane.pane.h=.9
assert(!cross(-1),'too low to crawl')
pane.pane.h=savedHeight
for(const sign of [-1,1]){
  const target=cross(sign)
  assert(target?.sill&&target.duck,'cross a clear raised pane '+sign)
  assert(vault.climb(target))
  let frames=0
  while(vault.active){
    vault.move(1/60)
    if(Math.abs(p.z)<.24){
      assert(p.level>=pane.bottom+pane.pane.sill&&p.level+1.22<=pane.bottom+pane.pane.sill+pane.pane.h)
      assert(p.crouch>.98)
      frames++
    }
    homes.update(1/60,!vault.active)
  }
  assert(frames>2&&p.crouch===0&&Math.abs(p.level-(sign<0?shell.b.base:0))<1e-6)
  assert.equal(!!homes.inside,sign<0)
  p.z=sign*.51
  update()
}
console.log('PASS shattered window, step over sill both ways, reject closed or undersized cuts and blocked landing')

// A hand strike well above the floor makes a jagged cut. The break
// remains local to the hit panel. It never opens a whole facade.
homes.reset()
Object.assign(p,{x:0,z:.54,level:0,crouch:0})
update()
const chipped=homes.active.get('malmo:12345')
const wallBay=chipped.panels.list.find(q=>q.exterior&&!q.locked&&q.kind==='wall'&&Math.abs(q.z)<.02&&q.x>2&&q.x<3&&q.width>1)
assert(wallBay)
p.x=wallBay.x
update()
assert(chipped.panels.hit(wallBay,1,{x:p.x+.04,y:2.27,z:0},null,{source:'hand',quiet:true}))
update()
assert(wallBay.gaps?.length)
assert.equal(footStep(homes,{...p,crouch:1},p.x,-.36),false,'the lower wall stays solid')
const cutMove=sillStep(p,.024,-.082,homes,[],context.street)
assert(cutMove?.sill&&cutMove.rail>.35&&cutMove.rail<1.28)
assert(!sillStep(p,0,-.08,homes,[{x:p.x,z:-.63,w:1,d:.4,h:2}],context.street))
assert(vault.climb(cutMove))
while(vault.active){
  vault.move(1/60)
  homes.update(1/60,!vault.active)
}
assert(homes.inside&&p.z<-.48)
console.log('PASS punch above floor, climb through oblique hand cut, preserve foundation and landing checks')
