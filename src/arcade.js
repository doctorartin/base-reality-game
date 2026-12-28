import {sound} from './soundscape.js'
import * as T from 'three'
import {dist,unobstructed,arcadeReach,vistaReach,clearTag} from './motion.js'
import {flightFX} from './flight-fx.js'
import {owner} from './street-play.js'
import {componentHits} from './component-hits.js'
import {shotFeedback} from './shot-feedback.js'
import {tyres} from './tyres.js'
import {wrecks} from './wrecks.js'
import {isShot,shots} from './play/gear-rules.js'


// Toy collectibles in the game's local play space. No live map or external data.
export const finds=[['pop',-15.95,2.25],['burst',25.8,2.4],['puff',-39,34.4],['bat',-29,3.8],['bat',17,12],['bat',-73,-9],['bat',-102,-40],['bat',467,-283]]
export const ranged=isShot
export function arcade(outside,player,onStone,driver,vistaFX,onActor,proxy=()=>null){
  const {scene,people,boxes,fleet}=outside
  const confetti=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial(),36)
  confetti.name='Festival fizz'
  confetti.visible=confetti.frustumCulled=false
  const tile=new T.Object3D()
  for(let i=0;i<36;i++)confetti.setColorAt(i,new T.Color([0xff8a26,0xffd564,0xff5d1f,0xfff3c2][i%4]))
  scene.add(confetti)
  const feedback=shotFeedback(scene),components=componentHits(scene,driver)
  let result=''
  const wheels=tyres(scene,driver?.prepareBody),flare=wrecks(scene)
  outside.restoreTyres=wheels.restore
  outside.restoreWreck=flare.restore
  outside.extinguish=flare.extinguish
  outside.burning=flare.burning
  let struckDog=false,cooldown=0,age=0,effect=null
  const bikes=[],decor=[],sceneRay=new T.Raycaster()
  const comet=flightFX(scene,arrive)
  const span=5.1
  const targets=()=>outside.responseVehicles?.length?fleet.concat(outside.responseVehicles):fleet
  function arrive(point,subject){
    // The effect lands with the visible comet, never on launch. A
    // cancelled flight (including Reset) owns no pending surface edit.
    const impact=outside.buildings?.pulse(point,subject?.contact)
    outside.onOffence?.(impact||subject?.wall||subject?.g?'blast':'noise')
    if(impact)outside.surfaceFeedback?.(impact,false)
    outside.malmo?.items?.pulse?.(point,span)
    sound.play('explosion',point)
    const near=(b,h=1)=>Math.hypot(Math.max(0,Math.abs(point.x-b.x)-(b.w||0)/2),
      Math.max(0,Math.abs(point.z-b.z)-(b.d||0)/2),Math.max(0,point.y-h))<=span
    if(outside.dogTarget?.visible&&near(outside.dogTarget.position,.65))outside.hitDog()
    for(const p of people){
      if(p.action==='fall'||p.action==='down'||(!near(p,1.72)&&p!==subject))continue
      p.g.visible=true
      if(p.distant)p.distant.visible=false
      p.bump=0
      vistaFX.scatter(p)
      onActor(p)
    }
    for(const v of targets()){
      if(v.boat||v.forklift||v.wrecked||driver.occupied===v)continue
      if(v!==subject&&!(v.spans||v.sections||[v.wall]).some(b=>near(b,v.bus?3.15:1.55)))continue
      if(v.response){v.take('puff');continue}
      outside.onOffence?.('wreck',v)
      if(!v.bike){flare.burn(v);continue}
      const angle=Math.atan2(v.x-point.x,v.z-point.z)
      v.wrecked=true
      for(const b of [v.wall,...(v.sections||[])])b.broken=true
      bikes.push({v,t:0,angle,pos:v.mesh.position.clone(),q:v.mesh.quaternion.clone()})
    }
    for(const b of boxes){
      if(b.broken||b.vehicle||!near(b,b.h??1.8))continue
      if(b.cargo)outside.impactCargo?.(b,point,'puff')
      else if(b.shelter||b.parts?.length||b.pane)driver.scatterProp(b,point)
    }
    // Interactive, independently modelled package props can be animated
    // without touching the shell, streets or shared material batches.
    outside.block.traverseVisible(o=>{
      if(!o.isMesh||!o.userData.rule||o.userData.scattered)return
      const pos=o.getWorldPosition(new T.Vector3())
      if(pos.distanceTo(point)>span)return
      const b=proxy(o)
      if(b?.broken||b?.taken)return
      if(b)b.broken=true
      o.userData.scattered=true
      decor.push({o,b,pos:o.position.clone(),q:o.quaternion.clone(),t:0,angle:Math.atan2(pos.x-point.x,pos.z-point.z)})
    })
  }
  function launch(to,subject,ray){
    cooldown=shots.puff.delay
    outside.gearFX?.pointAt?.('puff',to,ray)
    comet.launch(player,to,subject,outside.gearFX?.muzzle?.('puff'))
    return true
  }
  function pointAt(eye,direction,far){
    sceneRay.set(eye,direction);sceneRay.far=far
    const draw=[]
    outside.block.traverseVisible(o=>{if(o.isMesh)draw.push(o)})
    if(outside.dogTarget?.visible)draw.push(outside.dogTarget)
    for(const b of outside.cargo||[])if(!b.broken&&b.mesh?.visible)
      b.mesh.traverseVisible(o=>{if(o.isMesh&&o.name!=='Focus contour')draw.push(o)})
    const hit=sceneRay.intersectObjects(draw,false)[0]
    let end=hit?.point||sceneRay.ray.at(far,new T.Vector3()),subject=null
    if(direction.y<0&&-eye.y/direction.y<eye.distanceTo(end))end=sceneRay.ray.at(-eye.y/direction.y,new T.Vector3())
    for(const v of targets()){
      if(!v.mesh.visible)continue
      if(v.response)v.mesh.updateWorldMatrix(true,true)
      const meshes=[]
      v.mesh.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
      const h=sceneRay.intersectObjects(meshes,false)[0]
      if(h&&h.distance<eye.distanceTo(end)){end=h.point;subject=v}
    }
    sceneRay.far=eye.distanceTo(end)
    const fixture=outside.malmo?.items?.trace?.(sceneRay)
    if(fixture){end=fixture.point;subject=null}
    const hitWall=outside.buildings?.trace(eye,direction,eye.distanceTo(end)+(subject||fixture?0:.001))
    if(hitWall)return launch(hitWall.point,{contact:hitWall},direction)
    return launch(end,subject,direction)
  }
  const floor={floor:true}
  function reset(){
    components.reset();feedback.reset();result=''
    comet.reset()
    for(const {v,pos,q} of bikes){
      v.retired=false;v.wrecked=false;v.mesh.visible=true;v.mesh.position.copy(pos);v.mesh.quaternion.copy(q)
      for(const b of [v.wall,...(v.sections||[])])b.broken=false
    }
    bikes.length=0
    for(const {o,b,pos,q} of decor){
      if(b)b.broken=false
      o.position.copy(pos);o.quaternion.copy(q);o.visible=true;o.userData.scattered=false
    }
    decor.length=0
    cooldown=age=0
    effect=null
    confetti.visible=false
    flare.reset();wheels.reset()
  }
  function carFocus(angle,other,previous,range=arcadeReach){
    let best=null,score=other??.34
    for(const car of targets()){
      if(car.wrecked||!car.mesh.visible||dist(car,player)>=range)continue
      const x=angle(car)
      if(x===null)continue
      const rank=x+.006*dist(car,player)-(car===previous?.022:0)
      if(rank<score){score=rank;best=car}
    }
    return best
  }
  function canPlay(id){return ranged(id)&&cooldown<=0}
  // Resolve the visible surface once at the start of the animation.
  function spark(id,eye,direction,far=130,actor=null){
    if(!canPlay(id))return false
    result='';struckDog=false
    if(id==='puff')return pointAt(eye,direction,far)
    // Only the closest surface on the displayed ray may receive the shot.
    // Broad collision boxes can cover windows, gaps and an entire wheel.
    sceneRay.set(eye,direction)
    sceneRay.far=Math.min(far,actor?eye.distanceTo(actor.at):Infinity)
    let first=null,subject=actor,ground=false
    if(direction.y<0&&-eye.y/direction.y<sceneRay.far){
      sceneRay.far=-eye.y/direction.y;ground=true;subject=null
    }
    const hits=[]
    function test(root,who){
      root.traverseVisible(o=>{
        if(!o.isMesh||o.userData.distantBody||o.name==='Focus contour'||o.material?.visible===false||o.material?.opacity===0)return
        hits.length=0
        o.raycast(sceneRay,hits)
        for(const h of hits)if(h.distance<sceneRay.far&&h.distance>.02&&h.face){
          first=h;subject=who;sceneRay.far=h.distance;ground=false
        }
      })
    }
    for(const v of targets())if(v.mesh.visible){
      v.mesh.updateWorldMatrix(true,true)
      test(v.mesh,v)
    }
    if(outside.dogTarget?.visible)test(outside.dogTarget,'dog')
    for(const b of outside.cargo||[])if(!b.broken&&b.mesh?.visible)test(b.mesh,b)
    test(outside.block,null)
    if(outside.canal?.visible)test(outside.canal,'water')
    const fixture=outside.malmo?.items?.trace?.(sceneRay)
    if(fixture){first=fixture;subject=null;ground=false;sceneRay.far=fixture.distance}
    const wall=outside.buildings?.trace(eye,direction,sceneRay.far+(subject||ground||fixture?0:.001))
    if(wall){
      sceneRay.far=wall.distance
      subject=null;ground=false
      if(wall.face||first?.distance>wall.distance+.001)first=null
    }
    const hit=sceneRay.ray.at(sceneRay.far,new T.Vector3())
    outside.gearFX?.pointAt?.(id,hit,direction)
    if(first)first.rayDirection=direction
    const normal=ground?new T.Vector3(0,1,0):null
    const mark=id==='paintball'||id==='bow'
    if(mark&&(!actor||subject!==actor)&&(first||wall||ground||subject&&subject!=='water')){
      const n=wall?.face?.normal?.clone()||normal||(first?first.face.normal.clone().applyNormalMatrix(
        new T.Matrix3().getNormalMatrix(first.object.matrixWorld)):direction.clone().negate())
      if(n.dot(direction)>0)n.negate()
      outside.gearFX?.sticker(id,hit,n,direction,subject?.mesh,outside.gearFX.muzzle?.(id)||eye)
    }
    if(actor&&subject===actor)result='actor'
    else if(subject?.cargo){
      if(id!=='paintball')outside.impactCargo?.(subject,eye,id,first)
      result='prop'
    }else if(mark)result=first||wall||ground||subject?'mark':''
    else if(wall?.face){
      const impact=outside.buildings.effect(wall,id)
      if(impact){
        result=impact.glass?'glass':'wall'
        outside.surfaceFeedback?.(impact)
      }
    }else if(subject==='dog'){
      outside.hitDog();struckDog=true;result='dog'
    }else if(subject&&subject!=='water'){
      if(subject.response){subject.take(id);result='vehicle'}
      else{
        outside.onOffence?.('damage',subject)
        result=wheels.strike(subject,hit)?'tyre':components.strike(first,null,subject,id)||'vehicle'
      }
    }else if(first?.fixture){
      result=outside.malmo.items.strike(first,id)
    }else if(first&&!subject){
      const o=first.object,b=proxy(o)||owner(first,boxes)
      if(id==='vista'&&b&&!b.broken&&(b.tree||b.kind==='tree'||b.kind==='sign')){
        if(b.authored){
          b.broken=o.userData.scattered=true
          decor.push({o,b,pos:o.position.clone(),q:o.quaternion.clone(),t:0,angle:Math.atan2(direction.x,direction.z)})
        }else driver.scatterProp(b,eye)
        if(b.broken)result='broken'
      }
      if(!result)result=components.strike(first,b,null,id)||''
    }
    if(!mark)feedback.show(eye,hit,direction,id==='vista',outside.gearFX?.muzzle?.(id),id==='minigun')
    cooldown=shots[id].delay;age=0
    effect=wall||first||subject||ground?{id,x:hit.x,y:hit.y,z:hit.z}:null
    return true
  }
  function impact(id,subject,yaw){
    if(!canPlay(id))return false
    const car=subject?.wall?subject:null
    const floorPlay=subject===floor
    if(!subject || car && (car.wrecked||!car.mesh.visible))return false
    const center=floorPlay?{x:player.x-3*Math.sin(yaw),z:player.z-3*Math.cos(yaw)}:subject
    if(id==='puff'){
      if(floorPlay&&!onStone(center.x,center.z))return false
      const to=new T.Vector3(center.x,(center.level||0)+(floorPlay?.04:car?.bike ? .64 : 1.02),center.z)
      const eye=new T.Vector3(player.x,(player.level||0)+1.28,player.z)
      const h=outside.buildings?.trace(eye,to.clone().sub(eye).normalize(),eye.distanceTo(to))
      return h?launch(h.point,{contact:h}):launch(to,subject)
    }
    if(dist(player,center)>=(id==='vista'?vistaReach:arcadeReach)||
      !(player.rooftop&&!car?clearTag(player,center,boxes):unobstructed(player,center,boxes,car)))return false
    if(floorPlay)return false
    if(car?.response&&id!=='paintball'&&id!=='bow')car.take(id)
    cooldown=shots[id].delay
    age=0
    effect={id,x:center.x,z:center.z,y:(center.level||0)+1.04}
    outside.gearFX?.pointAt?.(id,effect)
    if(id==='minigun'||id==='burst'){
      const end=new T.Vector3(effect.x,effect.y,effect.z)
      const eye=new T.Vector3(player.x,(player.level||0)+1.2,player.z)
      feedback.show(eye,end,end.clone().sub(eye).normalize(),false,outside.gearFX?.muzzle?.(id),id==='minigun')
    }
    return true
  }
  function update(dt,street){
    components.update(dt,street);feedback.update(dt,street)
    flare.update(dt,street);wheels.update(dt)
    comet.update(dt,street)
    cooldown=Math.max(0,cooldown-dt)
    function spin(item,o){
      if(item.t>=1.72)return
      const {pos,angle}=item,t=item.t+=dt
      o.position.set(pos.x+Math.sin(angle)*t*4,pos.y+Math.max(0,t*(7-5*t)),pos.z+Math.cos(angle)*t*4)
      o.rotation.x=t*5;o.rotation.z=t*3
      if(t>=1.72)o.visible=false
    }
    for(const item of bikes){spin(item,item.v.mesh);if(item.t>=1.72)item.v.retired=true}
    for(const item of decor)spin(item,item.o)
    age+=dt
    const triple=effect?.id==='burst'||effect?.id==='vista'
    const life=.32
    if(age>=life+(triple?.26:0))effect=null
    confetti.visible=!!(effect&&street)
    if(!confetti.visible)return
    let n=0
    for(let i=0;i<(triple?27:9);i++){
      const group=triple?i%3:0
      const t=(age-group*.13)/life
      if(t<0||t>=1)continue
      const a=i*2.4+group,r=(1-(1-t)**3)*.54
      const s=(1-t)*.11
      tile.position.set(effect.x+Math.sin(a)*r,effect.y+Math.sin(t*Math.PI)*.48+.17*group+.15*(i%5-2),effect.z+Math.cos(a)*r)
      // One short radial starburst, then shrinking embers in the same pool.
      tile.rotation.set(0,a,t*4,'YXZ')
      tile.scale.set(s*.48,s*(i%2?.42:.72),s*(.65+1.4*(1-t)**3))
      tile.updateMatrix()
      confetti.setMatrixAt(n++,tile.matrix)
    }
    confetti.count=n
    confetti.instanceMatrix.needsUpdate=true
  }
  return {get result(){return result},get struckDog(){return struckDog},crash:flare.burn,floor,reset,update,spark,impact,canPlay,carFocus}
}
