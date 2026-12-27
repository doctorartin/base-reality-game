import {climbPipe} from './human/traverse.js'
import fixture from './shell-scope.json' with {type:'json'}
import {intersects} from './layout.js'

// Match the bundled Snapperupsgatan brick moulding and museum gable.
// The actual pipe belongs to the taller frontage beside the yellow house.
const {sin,cos,atan2,hypot}=Math
const mix=(a,b,t)=>a+(b-a)*t
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const line=([x,z],[u,v],t)=>[mix(x,u,t),mix(z,v,t)]
const [a,b,c,d]=fixture.scope.footprintXZ
const [l,r]=fixture.neighbors[0].footprint.slice(3,5)
const length=hypot(r[0]-l[0],r[1]-l[1])
const nx=(l[1]-r[1])/length,nz=(r[0]-l[0])/length
const [px,pz]=line(l,r,.29/length)
const inward=atan2(-nx,-nz)
const [ex,ez]=line(c,d,.69),[rx,rz]=line([ex,ez],line(b,a,.69),.5)
const uphill=atan2(rx-ex,rz-ez)
const eave=2.49, top=eave+2.34
export const ebbaPerch=Object.freeze({x:rx,z:rz,level:top,angle:uphill-Math.PI})
const ground={label:'Tap to climb the drainpipe'}
const up={label:'Climbing to the roof…'},down={label:'Climbing down…'}
const ridge={label:'Drag to look around · Tap to climb down'}
const duration=5.1

export function roofWalk(player,outside){
  let active=false,dir=0,t=0
  const camera={}
  const start={x:0,z:0,angle:0}
  const foot={x:px+.55*nx,z:pz+.55*nz}
  const clear=(x,z)=>!outside.boxes.some(b=>!b.broken&&intersects({x,z,w:.6,d:.6},b))
  function accessible(){
    const dx=player.x-px,dz=player.z-pz
    if(dx*dx+dz*dz>2.05**2||dx*nx+dz*nz<.22||player.action||player.swimming||
       Math.abs(player.level||0)>.08||!outside.block.children.some(o=>o.visible&&o.userData.localFleet))return false
    for(let i=1;i<=5;i++)
      if(!clear(mix(player.x,foot.x,i/5),mix(player.z,foot.z,i/5)))return false
    return true
  }
  function focus(){
    if(active)return dir>0?up:dir<0?down:ridge
    return accessible()?ground:null
  }
  function act(single){
    if(!single||dir)return false
    if(active){
      dir=-1
    }else{
      if(!accessible())return false
      start.x=player.x;start.z=player.z
      start.angle=inward+atan2(sin(player.angle-inward),cos(player.angle-inward))
      active=true;dir=1
    }
    update(0)
    return true
  }
  // Approach, climb, traverse above the eave, ascend the tiles, turn.
  // Descending plays the same constrained path in reverse.
  function update(dt){
    if(!active)return
    t=Math.min(duration,Math.max(0,t+dir*dt))
    if(t===0&&dir<0){reset();return}
    if(t===duration&&dir>0)dir=0
    const step=smooth(t/.55),reach=smooth((t-.45)/1.62)
    const cross=smooth((t-1.96)/.92),slope=smooth((t-2.88)/1.6)
    const turn=smooth((t-4.48)/.62)
    player.x=mix(mix(mix(start.x,foot.x,step),ex,cross),rx,slope)
    player.z=mix(mix(mix(start.z,foot.z,step),ez,cross),rz,slope)
    player.angle=mix(mix(start.angle,inward,step),uphill,cross)-Math.PI*turn
    player.level=eave*reach+(top-eave)*slope+.14*sin(cross*Math.PI)
    player.pace=0
    // Keep the eye on the pavement side of the eaves as the roof rises.
    const tx=player.x,ty=player.level+1,tz=player.z,side=mix(1.55,1.94,slope)
    camera.x=tx-2.85*sin(uphill)+side*cos(uphill)
    camera.y=ty+.48+1.6*cross+.82*slope
    camera.z=tz-2.85*cos(uphill)-side*sin(uphill)
    camera.tx=tx;camera.ty=ty;camera.tz=tz
  }
  function pose(){
    if(!active||!dir)return
    const weight=smooth((t-.2)/.4)*(1-smooth((t-4.18)/.34))
    const climb=1-smooth((t-1.83)/1.02),step=sin((t-.45)*7.9)
    const lean=mix(.44,.07,climb)
    player.trunk.rotation.x=weight*lean
    player.body.position.y-=weight*(.085+.064*Math.abs(step))
    if(player.head)player.head.rotation.x=-weight*(.36*climb+.12)
    for(const {s,hip,knee,arm,elbow,foot} of player.limbs){
      const blend=(joint,x)=>{joint.rotation.x=mix(joint.rotation.x,x,weight)}
      blend(hip,-.91+.48*s*step)
      blend(knee,1.15-.54*s*step)
      if(foot)blend(foot,-.24+.3*(1-climb))
      blend(arm,mix(-.83,-1.69,climb)-s*.48*step)
      arm.rotation.z=-s*.18*weight
      blend(elbow,-.79+.2*s*step)
    }
    climbPipe(player,px,pz,weight*climb)
  }
  function reset(){
    if(active){
      const landing=clear(start.x,start.z)?start:foot
      player.x=landing.x;player.z=landing.z;player.angle=ebbaPerch.angle
      player.level=0;player.pace=0
    }
    t=dir=0;active=false
  }
  return {focus,act,update,pose,reset,abandon(){t=dir=0;active=false},get active(){return active},
    get perched(){return active&&!dir},get view(){return active&&dir?camera:null}}
}
