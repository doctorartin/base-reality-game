import * as T from 'three'
import {S} from './stockholm/places.js'
import {moments} from './moment-catalog.js'
import {keyDrop,parkingPost,roadster,roadsterTarget} from './opening-props.js'
import {banknotes,exhaust} from './opening-effects.js'
import {resetActor} from './people.js'
import {action,choice} from './interaction.js'
import {sound} from './soundscape.js'

const {sin,cos,hypot,abs,min,max}=Math
const stations={
  // Both axles sit on paving, behind the curb and clear of the street.
  malmo:{x:-25,z:33.92,a:-Math.PI/2,pitch:-.147,label:'Malmö Centralstation',car:{x:-21.58,z:32.26,angle:.026}},
  stockholm:{x:S-37.23,z:S+11.25,a:-1.195,pitch:-.203,label:'Sergels torg',car:{x:S-32.51,z:S+8.81,angle:-1.29}}
}

function relative({x,z,a},u,d){
  return {x:x+u*cos(a)-d*sin(a),z:z-u*sin(a)-d*cos(a)}
}
export function openingPose({city,moment=''}){
  const scene=stations[city],{a,pitch}=scene
  if(city==='malmo'){
    // Walk east along Skeppsbron. Shared links still put each subject
    // within reach, with the charging sign clear of the backpack.
    const pole=moment.endsWith('-pole'),suit=moment.endsWith('-trump')
    const {x,z}=relative(scene,0,!moment?-10.6:pole||suit?-6.25:0)
    const yaw=moment.endsWith('-tesla')?Math.atan2(x-scene.car.x,z-scene.car.z)
      :a+(pole?-.075:suit?.062:0)
    return {x,z,level:0,yaw,pitch,spawn:[x,z],angle:yaw+Math.PI}
  }
  // Leave the selected actor beside the backpack, including in portrait.
  const car=moment.endsWith('-tesla'),punch=moment.endsWith('-trump')
  const {x,z}=relative(scene,car?-.20:punch?-.36:0,car?1.19:punch?.215:0)
  // Keep the post just to the right of the player's shoulder. A camera
  // aimed straight down the pole hides its lower half behind the backpack.
  const yaw=car?Math.atan2(x-scene.car.x,z-scene.car.z)
    :a+(moment.endsWith('-pole')?.019:punch?-.58:.103)
  return {x,z,level:0,yaw,pitch,spawn:[x,z],angle:yaw+Math.PI}
}

// Reuse the two actual social actors and both of their Push 2 input pairs.
// They wait on opposite sides of a clear path to the driver door. No extra
// crowd rig, ambient prompt, collectible on the pavement, or new inventory.
export function cityOpening(city,world,player,driver,pavements,rewards,payoff,notify){
  const stock=city==='stockholm'
  const scene=stations[city],{x,z,a,label}=scene
  const root=new T.Group()
  root.name=label+' · developer meet'
  const guests=['huang','trump'].map(id=>world.people.find(p=>p.guest===id))
  // The Stockholm lamp is a baked mesh with a navigation collider. Select
  // it in place. In Malmö the charging sign stands on the sidewalk itself.
  const mount=relative(scene,.79,-3.95)
  const pole=stock?{object:{x:S-35,z:S+11,h:4.56,w:.25,d:.25,kind:'lamp'},
    searchMask:{geometry:new T.CylinderGeometry(.063,.099,4.56,8).translate(S-35,2.28,S+11)}}:
    parkingPost(world,pavements,mount.x,mount.z,a)
  const lamp=pole.object
  pole.guest=guests[1]
  const aisle=stock?{x,z}:{x,z,startX:openingPose({city}).x}
  const {car,ports}=roadster(world,driver,scene.car,stock,pavements)
  const vapour=exhaust(world,car,ports)
  const pointsAtCar=roadsterTarget(car)
  const notes=banknotes(root)
  const drop=keyDrop()
  const keys={x,z,base:drop.root}
  root.add(drop.root)
  world.scene.add(root)
  let pending='',age=0,lastLanding=0,carFocus=false
  const id=key=>city+'-'+key
  function menu(){
    return choice(keys,action(id('keys'),moments[id('keys')][0]),null,'Tesla Roadster')
  }
  function reset(){
    pending=''
    notes.stop();vapour.reset()
    drop.root.visible=carFocus=false
    lastLanding=car.landings
  }
  function start(moment=''){
    reset()
    for(const [i,p] of guests.entries()){
      const point=stock?relative(scene,i?1.24:-1.24,1.8)
        :i?relative(scene,-1.03,-4.45):relative(scene,1.07,1.8)
      p.leaveDaily?.();p.daily=null;p.walker=false;p.initialDirection=0
      p.home=[point.x,point.z,a+(stock?1:-1)*(i?-.46:.46)]
      resetActor(p)
    }
    root.visible=true
    // A friend sees the same car but must still obtain their own keys.
    carFocus=moment===id('tesla')
  }
  function contact(hug,person,special,slam,origin){
    if(!root.visible||special||!guests.includes(person)||hypot(player.x-x,player.z-z)>14)return ''
    if(person.guest==='huang'&&(hug||origin)&&!slam&&car.locked&&!drop.root.visible){
      // A strike moves its recipient to arm's length. Use the clear
      // approach lane so the falling actor doesn't hide the pickup.
      if(!hug&&!guests[1].angry)guests[1].pacified=true
      const start=origin||person
      const dx=start.x-player.x,dz=start.z-player.z
      const k=max(.6,1-.56/max(.01,hypot(dx,dz)))
      keys.x=player.x+k*dx;keys.z=player.z+k*dz
      drop.root.position.set(keys.x,0,keys.z)
      drop.root.visible=true;age=0
      sound.play('chime',keys,.56,1.52)
      sound.play('click',keys,.5,1.26,.12)
      pending=id(hug?'huang':'punch')
      return pending
    }
    if(!hug&&person.guest==='trump'&&rewards.spill(person)){
      if(!guests[0].angry)guests[0].pacified=true
      notes.start(person)
      pending=id(slam?'pole':'trump')
      return pending
    }
    return ''
  }
  function reachable(){
    return root.visible&&car.locked&&drop.root.visible&&abs(player.level)<.39&&
      hypot(player.x-keys.x,player.z-keys.z)<2.9
  }
  function select(offset,camera,aiming){
    if(!reachable())return null
    const angle=offset(keys,.57,.29)
    if(angle===null)return null
    const range=hypot(camera.position.x-keys.x,camera.position.z-keys.z)
    const gap=angle-Math.atan(.31/max(.25,range))
    return gap<(aiming?.035:.26)?{item:keys,score:gap-(aiming?0:.19)}:null
  }
  function act(item,key){
    if(item!==keys||key!==id('keys')||!reachable())return
    drop.root.visible=false
    car.locked=false
    sound.play('chime',car,.48,1.42)
    sound.play('chime',car,.46,1.84,.13)
    notify('Tesla unlocked',1600)
    pending=key
  }
  function tick(dt,show,camera){
    root.visible=show&&hypot(player.x-x,player.z-z)<90
    vapour.tick(dt)
    if(driver.occupied===car&&lastLanding<car.landings){
      lastLanding=car.landings
      pending=id('tesla')
    }
    if(!root.visible)return
    if(drop.root.visible)drop.update(age+=dt,Math.atan2(camera.position.x-keys.x,camera.position.z-keys.z))
    notes.tick(dt)
  }
  function afterDraw(free){
    if(pending&&free){
      const key=pending;pending=''
      payoff(key)
    }
  }
  function poleTarget(focus,score,aim){
    if(!root.visible||!lamp||lamp.broken||abs(player.level)>.39||hypot(player.x-lamp.x,player.z-lamp.z)>3.5)return focus
    if(focus?.object===lamp){focus.guest=guests[1];return focus}
    const post=score(lamp,1.5,1.45)
    if(post>(aim?.072:.38))return focus
    return !focus||post<score(focus.object||focus.p)?pole:focus
  }
  return {start,reset,select,menu,act,tick,afterDraw,contact,guests,car,keys,city,stock,lamp,poleTarget,pointsAtCar,aisle,
    leave(){reset();root.visible=false},
    get driveNext(){return !car.locked||carFocus}}
}
