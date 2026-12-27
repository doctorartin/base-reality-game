import {Object3D,Mesh,IcosahedronGeometry,MeshBasicMaterial,Vector3} from 'three'
import {resetActor,pose} from '../people.js'
import {equipmentModel} from '../keepsakes.js'
import {sound} from '../soundscape.js'
import {isShot,dousing} from './gear-rules.js'

// The shop owns its stock. Neither a displayed model nor the clerk's prop
// ever enters the ground-item pool. Closing a shop lasts for this life.
export function security(){
  const closed=new Set()
  let wait=0
  return {
    closed:key=>closed.has(key),
    step(dt,key,threat){
      wait=Math.max(0,wait-dt)
      if(!key||closed.has(key)||!threat||wait>0)return false
      wait=.94
      return true
    },
    hit(key,id){
      if(!key||id==='paintball'||dousing(id)||closed.has(key))return false
      closed.add(key)
      return true
    },
    reset(){wait=0;closed.clear()}
  }
}

const ray=new Vector3()
export function covering(camera,p){
  // Use the physical reticle, never automatic focus. Check the torso and
  // head separately, leaving room either side to inspect the racks.
  camera.getWorldDirection(ray)
  const {x,y,z}=camera.position
  const depth=(p.x-x)*ray.x+(p.z-z)*ray.z
  const t=depth/(ray.x*ray.x+ray.z*ray.z||1)
  if(t<=0||t>22||Math.hypot(x+t*ray.x-p.x,z+t*ray.z-p.z)>.362)return false
  const height=y+t*ray.y-p.level
  return height>.52&&height<1.91
}

export function armorer({outside,homes,balance,player,notify,retaliate}){
  let face=null,store=null,gun,flash,action=0
  const gate=security()
  const key=q=>q?.kind==='arms'?q.shopKey:null
  const locked=q=>gate.closed(key(q))
  function detach(){
    if(!face)return
    const index=outside.people.indexOf(face)
    if(index>=0)outside.people.splice(index,1)
    face.g.removeFromParent()
    face.distant?.removeFromParent()
    face.g.visible=false
    face=null;store=null;action=0
  }
  function bind(q,rig){
    if(q===store&&rig===face)return
    detach()
    if(!key(q)||locked(q))return
    face=rig;store=q
    if(!gun){
      face.armsDealer=true
      face.festival=new Object3D()
      gun=equipmentModel('shotgun')
      gun.name='Clerk · secured prop'
      flash=new Mesh(new IcosahedronGeometry(.068,0),new MeshBasicMaterial({color:0xffe6a3,toneMapped:false}))
      flash.position.z=.83;gun.add(flash)
      face.trunk.add(gun)
    }
    const at=q.at(0,-.728)
    face.home=[at.x,at.z,q.angle]
    resetActor(face)
    for(const limb of face.limbs)limb.hip.visible=limb.arm.visible=true
    face.head.visible=true
    face.streetFloor=()=>at.level+.178
    face.level=face.streetFloor()
    face.streetClear=(x,z)=>Math.hypot(x-at.x,z-at.z)<.43
    face.g.visible=true;gun.visible=false
    outside.scene.add(face.g)
    outside.people.push(face)
    pose(face)
  }
  function tag(p,id){
    if(!p||p!==face||!gate.hit(key(store),id))return
    action=0
    gun.visible=false
    Object.assign(face,{action:'fall',t:0,pace:0,angry:false,staysDown:true,heldArcade:null,offerShot:false})
    if(face.playImpact&&!face.playImpact.profile.fall)face.playImpact=null
    notify('Counter closed · Stock locked',1750)
  }
  function alert(dt,camera,lens,open){
    action=Math.max(0,action-dt)
    const threat=open&&lens>0&&face&&!locked(store)&&covering(camera,face)&&homes.visible(face)
    const fired=gate.step(dt,key(store),threat)
    if(!face||locked(store)||face.action==='fall')return
    if(fired){
      action=.87
      sound.play('shotgun',face)
      retaliate(face)
    }
    if(face.action)return
    const facing=Math.atan2(player.x-face.x,player.z-face.z),d=facing-store.angle
    face.angle=store.angle+Math.atan2(Math.sin(d),Math.cos(d))*(action?1:.56)
    face.heldArcade=action?'shotgun':null
    face.aimZoom=action?1:0;face.aimPitch=.04;face.pulse=Math.max(0,action-.56)
    pose(face)
    gun.visible=!!action
    if(action){
      gun.position.copy(face.festival.position)
      gun.quaternion.copy(face.festival.quaternion)
      flash.visible=action>.76
    }
  }
  return {bind,alert,locked,tag,detach,
    tick(inside){
      if(face)face.offerShot=inside===store&&!locked(store)&&(isShot(balance.equipped)||dousing(balance.equipped))
    },
    reset(){detach();gate.reset()},
    get face(){return face}}
}
