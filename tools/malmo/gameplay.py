"""Run from the repo root. Synthetic WebGL fixture, no network or FPS claims.
Inject starting poses/velocities into the test bundle only, then use the game's
real contacts, input dispatch, streaming, boarding and room transitions."""
from pathlib import Path
import subprocess
exec(open('tools/profile-opening-focus.py').read().split("probe =")[0])
fixture=fixture.replace('tour,targets,bikeOffset,','get malmo(){return malmo},aimAt,tour,targets,bikeOffset,loadSouth,actionRange,ascend,descend,').replace("MMA-REACH-NEPTUNIGATAN-1","core")
fixture=fixture.replace("const images={name:'fixture-images',setup(ctx){",r"""const images={name:'fixture-images',setup(ctx){
ctx.onLoad({filter:/[/]ride\.js$/},args=>({contents:fs.readFileSync(args.path,'utf8').replace('reset,enter,borrow,exit,', 'inject(car,x,z,angle,speed){v=car;mode=\'driving\';blend=1;Object.assign(car,{x,z,angle,speed,vx:speed*cos(angle),vz:-speed*sin(angle),sync:true});player.x=x;player.z=z;place(car)},reset,enter,borrow,exit,')}))
""")
body="""
function tap(t=0,clientX=innerWidth/2,clientY=innerHeight/2){
 const e={pointerId:1,pointerType:'touch',clientX,clientY,timeStamp:now+t}
 el('view').onpointerdown(e)
 el('view').onpointerup({...e,timeStamp:e.timeStamp+32})
}
const once=async()=>{tap();await new Promise(r=>setTimeout(r,290))}
await qa.loadSouth()
const {malmo:M,outside:O,vehicle:V,player:P}=qa
const {xz,es,bearing}=await import('./src/malmo/places.js')
function warp(x,z,a){
  qa.warp(x,z,a);qa.aim(.08)
  M.update(P,qa.camera,0,true)
  tick(4)
}
function aimDoor(d) {
  const away=d.lip+1.32
  warp(d.x+d.nx*away,d.z+d.nz*away,Math.atan2(d.nx,d.nz))
  tick(3)
  console.log('door',d.label,d.slot,qa.target?.slot,P.x,P.z,qa.interaction?.primary?.id,qa.interaction?.alternate?.id)
}
"""
body+=r"""
{
console.log('init',M.traffic.pool.length,M.access.catalog.size,M.items.bins.length)
const trips=M.traffic.pool.map(m=>[m.x,m.z])
tick(75)
console.log('cars moved',M.traffic.pool.map((m,i)=>[m.originalRun.segment.name,Math.hypot(m.x-trips[i][0],m.z-trips[i][1]).toFixed(1)]))
const driver=M.traffic.pool.find((m,i)=>Math.hypot(m.x-trips[i][0],m.z-trips[i][1])>1&&m.lane.progress>1&&m.lane.velocity>0)
assert(M.traffic.pool.length===6&&driver)
qa.warp(driver.x+driver.lane.dir.x*2.7,driver.z+driver.lane.dir.z*2.7,0)
const lastProgress=driver.lane.progress
for(let i=0;i<32;i++)V.idle(.05)
assert.equal(driver.lane.velocity,0)
assert.equal(lastProgress,driver.lane.progress)
console.log('PASS occupied district vehicle yields to player')
const tower=M.data.houses.find(q=>q.name==='Turning Torso')
console.log('torso id',tower.id,tower.old,tower.base,tower.h)
warp(...xz(-1433,-473),0)
console.log('entries',tower.entries?.map(d=>[d.x,d.z,d.lip]))
const d=tower.entries[0]
aimDoor(d)
assert(qa.interaction?.primary?.id==='open'&&qa.interaction?.alternate?.id==='build')
await once();tick(6)
console.log('entered',qa.inside,'plan',qa.plan?.level,'actions',qa.interaction?.primary?.label)
assert(qa.inside&&qa.plan?.level>190)
for(const side of [1,-1]){
  qa.warp(side*1.34,.1,0);tick(3)
  console.log('route',qa.route,qa.interaction?.primary?.label)
  await once();tick(70)
  console.log('roof',qa.roof?.level,P.level,qa.actionRange(),qa.interaction?.primary?.label)
  assert(qa.roof?.level>190)
  const deck=qa.roof
  assert(deck.tread(deck.x-Math.sin(deck.yaw)*6,deck.z-Math.cos(deck.yaw)*6)>190)
  assert.equal(deck.tread(deck.x-Math.sin(deck.yaw)*30,deck.z-Math.cos(deck.yaw)*30),null)
  qa.descend();tick(3)
  assert(qa.inside)
}
el('exit').click();tick(3)
assert(!qa.inside&&qa.target?.slot===d.slot)
for(const [e,s] of [[109,254],[537,340],[187,1402],[-1075,-513]]) {
  warp(...xz(e,s),0)
  const list=M.access.nearby(P,[]).filter(d=>d.district.name!=='Turning Torso').sort((a,b)=>Math.hypot(P.x-a.x,P.z-a.z)-Math.hypot(P.x-b.x,P.z-b.z))
  let j=0,reached=false
  for(const entry of list){
    if(j++>6)break
    aimDoor(entry)
    if(qa.target?.slot!==entry.slot)continue
    const plan=M.access.landing(entry,M)
    console.log('street',e,s,entry.label,plan?.level,entry.district.h,entry.district.custom)
    if(plan?.level>2){reached=true;break}
  }
  assert(reached,'No street roof at '+e+','+s)
}

}
{
const D=(p,e,s)=>Math.hypot(p.x-e,p.z-s)
const origin=[110,250]
const probes={}
for(const kind of ['tree','lamp','bench','waste_basket','bicycle_parking']){
 const items=M.props.filter(p=>p.kind===kind&&!p.covered&&D(p,...origin)<440).sort((a,b)=>D(a,...origin)-D(b,...origin))
 let got=false
 outer:for(const p of items.slice(0,12)){
  const [x,z]=xz(p.x,p.z)
  const dist=p.kind==='bicycle_parking'?2.08:1.55
  for(const a of [p.a+bearing,0,Math.PI,.5*Math.PI,-.5*Math.PI]){
    if(!M.nav.safe(x+Math.sin(a)*dist,z+Math.cos(a)*dist))continue
    warp(x+Math.sin(a)*dist,z+Math.cos(a)*dist,a)
    if((qa.prop?.object||qa.pickup?.container)?.districtProp!==p)continue
    console.log('focus',kind,p.i,qa.interaction?.primary?.id,qa.interaction?.primary?.label,qa.interaction?.alternate?.label,(qa.prop||qa.pickup)?.searchMask?.geometry?.attributes?.position.count,!!p.resident)
    assert(p.resident?.length)
    probes[kind]=p;got=true
    await once();tick(5)
    console.log('did',kind,qa.gesture.kind,!!qa.balance.picking,V.phase,qa.seat.stage)
    if(kind==='tree')assert.equal(qa.gesture.kind,'apple')
    if(kind==='lamp')assert.equal(qa.gesture.kind,'spin')
    if(kind==='waste_basket')assert(qa.balance.picking)
    if(kind==='bench')assert(qa.seat.active)
    tick(31)
    if(kind==='bicycle_parking'){
      assert(V.driving&&p.loaned>0)
      console.log('riding',P.x,P.z,V.phase,p.loaned,O.fleet.at(-1).id)
    }else if(kind==='waste_basket'){
      console.log('bin reward',qa.balance.equipped,qa.armor,!!qa.pickup)
    }else if(kind==='bench'){
      qa.seat.reset()
    }
    break outer
  }
 }
 if(!got)throw Error('missing '+kind)
}
const m=O.fleet.find(m=>m.id?.startsWith('MMA-car'))
for(const p of Object.values(probes)){
 const [x,z]=xz(p.x,p.z)
 console.log('before',p.kind,M.nav.test(p.x,p.z)?.prop===p)
 assert(M.items.scatter(p,7,-4))
 assert(p.broken&&M.nav.test(p.x,p.z)?.prop!==p)
 assert(!p.resident||p.resident.every(({index,offset,end})=>index.array[offset]===index.array[end-1]))
}
V.reset()
M.update(P,qa.camera,0,true)
assert(!O.fleet.some(m=>m.id?.startsWith('MMA-rack')))
for(const p of Object.values(probes))assert(!p.broken&&!p.loaned)
console.log('PASS reset')

}
{
const testCar=O.fleet.find(m=>m.id?.startsWith('MMA-car'))
assert(testCar)
const tested=new Set()
for(const kind of ['tree','lamp','bench','waste_basket','bicycle_parking']){
 const list=M.props.filter(p=>p.kind===kind&&!p.covered&&Math.hypot(p.x-110,p.z-300)<680).sort((a,b)=>Math.hypot(a.x-110,a.z-300)-Math.hypot(b.x-110,b.z-300))
 outer:for(const p of list.slice(0,150)){
  const [x,z]=xz(p.x,p.z)
  for(const heading of [p.a+bearing,0,Math.PI,-Math.PI/2,Math.PI/2]){
   const c=Math.cos(heading),s=Math.sin(heading)
   const clear=Array.from({length:18},(_,i)=>-4.1+i*.58).every(d=>{
     const u=x+c*d,v=z-s*d
     return !M.nav.car(testCar,u,v,c,s,M.items.light)&&!O.boxes.some(b=>!b.broken&&b.vehicle!==testCar&&Math.abs(b.x-u)<2.51+b.w/2&&Math.abs(b.z-v)<2.51+b.d/2)
   })
   if(!clear)continue
   warp(x-c*4.1,z+s*4.1,heading)
   assert(p.resident?.length,'missing tile '+p.i)
   const resident=p.resident
   V.inject(testCar,P.x,P.z,heading,18.3)
   V.update(.02,0,1)
   for(let j=0;j<28&&V.driving;j++)V.update(.018,0,1)
   const progress=(testCar.x-x)*c-(testCar.z-z)*s
   console.log(kind,p.i,progress.toFixed(2),testCar.speed,V.phase,p.broken)
   assert(p.broken&&V.driving&&progress>1.3&&!testCar.wrecked)
   assert(resident.every(({index,offset,end})=>index.array[offset]===index.array[end-1]),'index span')
   V.reset()
   M.update(P,qa.camera,0,true)
   assert(!p.broken&&p.resident?.length)
   tested.add(kind);break outer
  }
 }
}
assert.equal(tested.size,5)
const bin=O.boxes.find(b=>b.kind==='bin'&&b.model&&b.x===14)
assert(bin)
V.inject(testCar,bin.x,bin.z+3.1,Math.PI*.5,18.25)
V.update(.061,0,1)
console.log('central bin',V.phase,bin.impacted,bin.broken,testCar.wrecked)
assert(bin.broken&&bin.impacted&&V.driving&&!testCar.wrecked)
V.reset()
assert(!bin.broken&&bin.model.position.x===bin.x&&bin.model.position.z===bin.z)
const rack=O.boxes.find(b=>b.rack&&b.parts&&!b.members)
assert(rack)
V.inject(testCar,rack.x,rack.z+3.1,Math.PI*.5,8.35)
for(let i=0;i<8;i++)V.update(.06,0,1)
console.log('central rack',V.phase,rack.broken,V.stats.bikes,testCar.z-rack.z)
assert(V.driving&&rack.broken&&V.stats.bikes>=1&&!testCar.wrecked)
V.reset()
console.log('PASS drive through fixtures and reset')

}
"""
s=fixture+body+'\nprocess.exit(0)\n'
subprocess.run(['node','--input-type=module'],input=s,text=True,check=True)
