import {Raycaster,Vector3} from 'three'

const {abs,cos,hypot,sin}=Math
// Off the walking line, on the grab-rail side first. A narrow or steep
// dormer can always use the outer edge of its own level landing.
const offsets=[[.87,.34],[-.87,.34],[.79,0],[-.79,0],[.58,.22],[-.58,.22],[.35,.2],[-.35,.2],[.18,-.16],[-.18,-.16],[0,0]]
export function roofSpot(home,site,blocked){
  const a=home?.plan.hatch
  if(!a&&!site)return null
  const start=a?a.exit:site,yaw=a?home.plan.angle:site.yaw
  for(const [side,forward] of offsets){
    const x=start.x+cos(yaw)*side-sin(yaw)*forward,z=start.z-sin(yaw)*side-cos(yaw)*forward
    let level
    if(a){
      // Use the movement sweep from the actual step-off, including the
      // local roof profile, machinery, city limits and neighbouring wings.
      level=home.step(x,z,a.y,.25,start.x,start.z,true)
      if(!Number.isFinite(level)||abs(level-a.y)>.26||
        home.panels.hole(home.plan.last,x,z)||home.panels.hole(home.plan.last,(x+start.x)/2,(z+start.z)/2))continue
    }else{
      if(!site.supports(x,z)||blocked(x,z))continue
      level=site.tread?site.tread(x,z,site.level,.29):site.level
      if(!Number.isFinite(level))continue
    }
    return {x,z,level,yaw:yaw+Math.sign(side)*1.12}
  }
  return null
}

// Only the current landing needs a display mesh. Once picked up, that
// physical item belongs to the normal wallet, swap and drop simulation.
export function roofPickups({props,player,balance,blocked,visible}){
  const claimed=new Set(),drops=[]
  const ray=new Raycaster(),a=new Vector3(),b=new Vector3()
  let host,cut,item,spare
  function reset(){
    claimed.clear();drops.length=0
    host=cut=item=spare=null // props.reset retires all issued meshes
  }
  function update(home,site){
    if(!props)return
    if(item?.claimed){
      claimed.add(item.source)
      drops.push(item)
      item=null
      // Keep recent drops available without growing the street's render
      // and target lists on every visit to a new roof.
      if(drops.length>8){
        const i=drops.findIndex(p=>p!==balance.big&&p!==balance.item)
        if(i>=0&&props.discard(drops[i]))drops.splice(i,1)
      }
    }
    const next=home?.plan.hatch&&home.live.floors.has(home.plan.last)?home:site
    const last=home?.panels.slabs.at(-1)
    if(next===host&&cut===last)return
    host=next;cut=last
    if(item){
      if(balance.item===item)balance.cancel()
      spare=item;item=null
      spare.state='stock';spare.mesh.visible=false
    }
    if(!host)return
    const source='hatch:'+(home?home.b.id:[site.x,site.z,site.level].map(v=>v.toFixed(2)).join(':'))
    if(claimed.has(source))return
    const spot=roofSpot(home,site,blocked)
    if(!spot)return
    item=spare||props.make('vista')
    spare=null
    Object.assign(item,spot,{source,hatch:true,market:false,state:'ground',age:2,reveal:0})
  }
  function ready(){
    if(!item||item.state!=='ground'||balance.loan||balance.big?.id==='vista'||
      abs(player.level-item.level)>.48||hypot(player.x-item.x,player.z-item.z)>1.65)return false
    if(host.plan&&(host.live.car?.riding||host.falling||
      host.plan.locate(player.x,player.z,player.level).zone!=='roof'||!visible(item)))return false
    return true
  }
  function pointed(camera,aim){
    if(!aim||!item?.mesh.visible)return false
    // A small tolerance around the displayed model, independent of screen
    // orientation. Looking at a nearby wall or the hatch is not a pickup.
    const {mesh}=item
    ray.setFromCamera(aim,camera)
    a.set(0,.06,-.47).applyQuaternion(mesh.quaternion).add(mesh.position)
    b.set(0,.09,.58).applyQuaternion(mesh.quaternion).add(mesh.position)
    return ray.ray.distanceSqToSegment(a,b)<.16**2
  }
  function focus(camera,aim,action,near){
    // The lift and any other existing room action own their two slots.
    // Only the roof hatch has room for an additional pickup action.
    if(!host?.plan||action&&action.target!==host.live.hatch||!ready())return null
    if(pointed(camera,aim))return 'direct'
    return action||!balance.equipped&&!near?'near':null
  }
  return {update,reset,ready,focus,get item(){return item},
    take:target=>target===item&&ready()&&balance.start('claim',item)}
}
