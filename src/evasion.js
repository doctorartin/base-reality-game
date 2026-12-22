import * as T from 'three'
import {advance,unobstructed} from './motion.js'
import {intersects} from './layout.js'
const {min,max,sin,cos,hypot,PI}=Math
const ease=T.MathUtils.smoothstep

// One encounter-wide cadence so overlapping pursuers cannot land a volley.
// A timed roll avoids even the third round. Sweep in small ground steps.
export function evasion(player,scene){
 const trace=new T.Mesh(new T.CylinderGeometry(.009,.015,1,6),
  new T.MeshBasicMaterial({color:0xffe6a3,transparent:true,opacity:.8,depthWrite:false}))
 scene.add(trace)
 let count,alert,lock,roll,duck,side,exposed,grace
 function reset(){alert=count=lock=duck=exposed=grace=0;side=1;roll=null;trace.visible=false}
 reset()
 function fire(p,arcade=false){
  if(!alert)count=0
  alert=2.1;duck=.48
  side=++count%2?1:-1
  // The drill already checked cover. Count only exposed attempts, independently
  // of the standard chase counter and of gaps between shots.
  const landed=!roll&&(arcade?grace<=1e-9&&exposed++%3===0:count%3===0)
  const start=new T.Vector3(p.x,1.31+(p.level||0),p.z)
  const end=new T.Vector3(player.x,(player.level||0)+(landed?.95:1.55),player.z)
  const line=end.clone().sub(start)
  trace.position.lerpVectors(start,end,.5)
  trace.scale.y=line.length()
  trace.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),line.normalize())
  trace.visible=true
  return landed
 }
 function begin(x,y,yaw){
  if(lock||roll||!alert||hypot(x,y)<1)return false
  const a=yaw+Math.atan2(x,-y)
  roll={t:0,x:sin(a),z:cos(a)}
  lock=1.16
  return true
 }
 function tick(dt){
  if(grace>0)grace=max(0,grace-dt)
  alert=max(0,alert-dt);lock=max(0,lock-dt);duck=max(0,duck-dt)
  trace.visible=duck>.37
  trace.material.opacity=.78*ease(duck,.37,.48)
 }
 function move(dt,boxes,allowed,sweep){
  if(!roll)return false
  const t=roll.t
  roll.t=min(1,t+dt/.74)
  const distance=3.24*(ease(roll.t,0,1)-ease(t,0,1))
  const steps=Math.ceil(distance/.075)||1
  for(let i=0;i<steps;i++){
   const dx=roll.x*distance/steps,dz=roll.z*distance/steps
   const x=player.x+dx,z=player.z+dz
   if(!allowed(x,z)||boxes.some(b=>!b.broken&&intersects({x,z,w:.62,d:.62},b)))break
   advance(player,dx,dz,boxes,dt/steps)
   if(sweep&&distance>0)sweep(roll)
  }
  player.angle=Math.atan2(roll.x,roll.z)
  if(roll.t>=1){roll=null;grace=2}
  return true
 }
 function pose(){
  const p=player,t=roll?.t||0
  const tuck=ease(t,.06,.29)*(1-ease(t,.7,.95))
  const spin=2*PI*ease(t,.19,.84),hop=.43*sin(PI*min(1,t/.58))**2
  const dip=sin(PI*duck/.48)
  const crouch=roll?min(1,tuck+.5*sin(t*PI)):ease(alert,0,.49)*(.64+.36*dip)
  if(!crouch)return
  p.body.position.y-=.31*crouch
  p.trunk.rotation.x+=.43*crouch+.58*tuck
  p.trunk.rotation.z+=roll?.19*tuck:side*dip*.33
  for(const l of p.limbs){
    l.hip.rotation.x-=.95*crouch+.89*tuck
    l.knee.rotation.x+=1.51*crouch+.8*tuck
    if(!p.heldArcade||roll){
      l.arm.rotation.x-=.83*crouch+.53*tuck
      l.elbow.rotation.x-=.89*crouch
    }
  }
  // Rotate around the tucked hips instead of the soles.
  if(roll){
   p.body.rotation.x+=spin
   p.body.position.y+=hop+.86*(1-cos(spin))
   p.body.position.z-=.86*sin(spin)
  }
 }
 return {reset,fire,tick,move,begin,pose,warn(){alert=max(alert,.54)},get rolling(){return !!roll},get alert(){return alert}}
}

// The game owns HP. On this guest link only, fly the existing heart glyph
// to the counter. Simulation time keeps pause, reset and rapid hits ordered.
export function escapeHearts(meter,player,camera){
 const badge=meter.previousElementSibling,origin=new T.Vector3()
 const delta=document.createElement('small'),flights=[]
 delta.className='escape-delta'
 delta.setAttribute('aria-hidden','true')
 meter.parentElement.append(delta)
 let target,shown,fade=0
 function reset(value){
  for(const f of flights)f.icon.remove()
  flights.length=0
  delta.hidden=true;fade=0
  meter.textContent=shown=target=value
 }
 function sync(value){
  if(value===target)return
  const icon=document.createElement('b')
  icon.className='escape-heart'+(value>target?' gain':'')
  icon.textContent=badge.textContent
  icon.setAttribute('aria-hidden','true')
  origin.set(player.x,(player.level||0)+1.23,player.z).project(camera)
  const x=(1+origin.x)*innerWidth/2,y=(1-origin.y)*innerHeight/2
  const r=badge.getBoundingClientRect()
  const f={icon,value,x,y,dx:r.left+r.width/2-x,dy:r.top+r.height/2-y,t:0}
  target=value
  flights.push(f)
  place(f)
  document.body.append(icon)
 }
 function place(f){
  const k=f.t*(2-f.t)
  f.icon.style.transform='translate3d('+(f.x+k*f.dx)+'px,'+(f.y+k*f.dy-28*sin(PI*k))+'px,0) translate(-50%,-50%) scale('+(1.2-.38*k)+')'
 }
 function tick(dt){
  if(fade>0){
   fade=max(0,fade-dt)
   delta.hidden=!fade
   delta.style.opacity=min(1,fade/.18)
  }
  if(!flights.length)return
  const before=shown
  for(const f of flights){
   f.t=min(1,f.t+dt/.32)
   place(f)
  }
  while(flights[0]?.t===1){
   const f=flights.shift()
   f.icon.remove()
   shown=f.value
  }
  if(shown===before)return
  meter.textContent=shown
  delta.textContent=(shown>before?'+':'−')+Math.abs(shown-before)
  delta.classList.toggle('gain',shown>before)
  delta.style.opacity=1;delta.hidden=false;fade=.75
 }
 reset(Number(meter.textContent))
 return {sync,tick,reset}
}

// One opt-in street encounter. The cue uses existing HUD feedback and
// the same collision surfaces as the scene, only on a due attack.
export function escapeEncounter(player,patrol,boxes,terrain,nav,vehicle,dodge,notify,people=patrol){
 const close=patrol.find(p=>!p.armed),far=patrol.find(p=>p.armed&&!p.armed.police)
 const eye=new T.Vector3(),end=new T.Vector3()
 const origin={x:-5.12,z:31.34,yaw:.049,pitch:.105,angle:PI+.049}
 const test={
  origin,close,far,waiting:true,active:true,dx:0,dz:0,
  // Called only for accepted roll substeps. A wall wins first. A line of
  // pursuers can fan out to either side without trapping the player.
  sweep(roll){
   const hit=roll.hit??=new Set()
   for(const p of people){
    if(!p.g.visible||p.bump>0||p.guided||p.action==='fall'||hit.has(p)||
       Math.abs((p.level||0)-(player.level||0))>.65)continue
    const x=p.x-player.x,z=p.z-player.z
    if(x*x+z*z>.62**2||x*roll.x+z*roll.z<-.08)continue
    const lateral=z*roll.x-x*roll.z
    const side=Math.abs(lateral)>.1?Math.sign(lateral):hit.size%2?-1:1
    hit.add(p)
    vehicle.rollPast(p,roll,side)
   }
  },
  step(){
   if(test.dx||test.dz||player.action||dodge.rolling||vehicle.active)test.waiting=false
   if(!vehicle.active)dodge.warn()
   return vehicle.active
  },
  clear(p){
   eye.set(p.x,(p.level||0)+1.31,p.z)
   const y=(player.level||0)+.95
   end.set(player.x,y,player.z)
   const distance=eye.distanceToSquared(end)
   if(unobstructed(eye,end,boxes,null,y)&&(!nav||nav.sight(eye,end,y))){
    terrain.protect(eye.x,eye.y,eye.z,end)
    if(eye.distanceToSquared(end)>=distance-1e-6)return true
   }
   if(p===far)notify('In cover',560)
   return false
  }
 }
 // Keep both walkers local after the pursuit. A new patrol normally
 // receives a random distant fixture on its first idle frame.
 for(const [p,x,z] of [[close,-6.17,30.47],[far,-12.23,16.72]]){
  Object.assign(p,{x,z,home:[x,z,0],fixture:{x,z},track:null})
 }
 far.armed.spark.visible=far.armed.gun.visible=false
 dodge.warn()
 return test
}
