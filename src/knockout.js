// SPDX-License-Identifier: MIT
import {MathUtils} from 'three'
import {falls} from './human/falls.js'
import {pose as basePose} from './people.js'

// One terminal fall, independent of the pedestrian budget and the patrol's
// recoverable knockdown. Sample the live joints before the next gait pose.
export function knockoutFall(player){
  let state=null
  function start({boxes=[],vehicle,seat,water,floor}={}){
    if(state)return
    const car=vehicle?.active&&vehicle.occupied
    const enclosed=!!(car&&!car.bike&&!car.boat&&!car.forklift&&
      (vehicle.driving||!player.g.visible))
    const surface=player.swimming&&Number.isFinite(water)?water:null
    const {x,z,angle,level=0}=player
    // The full height of a chair includes its back. Support a seated body
    // on the cushion, without changing the walking collision boxes.
    if(seat?.active){
      boxes=boxes.map(b=>b.taken&&b.seat!=null?{...b,h:.39}:b)
      seat.reset()
    }
    // A rider already overlaps the broad parking proxy. Starting inside
    // that solid box would eject both arms in a single simulation step.
    if(car&&!enclosed&&(vehicle.driving||vehicle.blend>.25)){
      boxes=boxes.filter(b=>b.vehicle!==car)
      // The visible operator can slump against the deck or seat of these
      // open cabs. Use the same footprint, below the top of the bodywork.
      const deck=car.forklift?1.08:car.kind==='speedboat'?.62:0
      if(deck&&vehicle.driving)boxes.push({...car.wall,floor:level,h:deck+(car.lift||0)})
      // Rider poses shift the group to the seat. Transfer that offset to
      // the body before the solver puts the group back at the map marker.
      const dx=player.g.position.x-x,dz=player.g.position.z-z
      player.body.position.x+=dx*Math.cos(angle)-dz*Math.sin(angle)
      player.body.position.z+=dx*Math.sin(angle)+dz*Math.cos(angle)
    }
    // During a climb the feet can be metres above the support. Move that
    // height into the joints so gravity acts all the way to the lower floor.
    const drop=!car&&surface===null&&Number.isFinite(floor)?Math.max(0,level-floor):0
    player.body.position.y+=drop
    state={x,z,angle,level:level-drop,drop,surface,enclosed,solver:enclosed?null:falls(boxes)}
    Object.assign(player,{action:'down',t:0,pace:0,bump:0,crouch:0,hit:false,
      ragdoll:null,vehicleHit:null,nwSteps:null,staysDown:true})
    pose(0)
    if((car?.bike||car?.kind==='jetski')&&vehicle.driving){
      // Tip off the saddle to the leaning side without propelling the bike.
      const side=(car.roll>0?-1:1)*(car.boat?1.5:1)
      const dx=side*Math.cos(angle),dz=-side*Math.sin(angle)
      for(const v of player.ragdoll.nodes){
        v.vel.x+=dx
        v.vel.z+=dz
      }
    }
  }
  function pose(dt){
    if(!state)return
    const {x,z,angle,level,drop,surface,enclosed,solver}=state
    // Late reactions, a climbing pose or a compressed camera can otherwise
    // hide or move a downed actor. A closed cabin owns its own visibility.
    Object.assign(player,{x,z,angle,level,pace:0,bump:0,action:'down'})
    player.g.visible=!enclosed
    if(enclosed)return
    player.g.position.set(x,level,z)
    player.g.rotation.y=angle
    solver.begin()
    solver.apply(player,dt)
    const r=player.ragdoll
    player.t=Math.max(player.t,r.age)
    if(drop){
      // Keep the camera marker with the falling pelvis. Moving the root
      // back out of the pose leaves the world-space joints unchanged.
      state.hipHeight??=r.hip.y-drop
      const height=r.grounded?0:MathUtils.clamp(r.hip.y-state.hipHeight,0,drop)
      player.level=player.g.position.y=level+height
      player.body.position.y-=height
    }
    if(surface!==null){
      // The swim origin is below the waterline. Float the prone body at
      // the surface while retaining the swim camera's original height.
      player.g.position.y=MathUtils.lerp(level,surface-.10,MathUtils.smoothstep(r.age,0,.68))
    }
  }
  function reset(){
    if(!state)return
    state=null
    Object.assign(player,{action:'',t:0,bump:0,ragdoll:null,vehicleHit:null,
      fallSpeed:0,staysDown:false,nwSteps:null})
    player.g.visible=true
    basePose(player,0)
  }
  return {start,pose,reset,get active(){return !!state},
    get settled(){return !!state&&(state.enclosed||!!player.ragdoll?.settled)}}
}
