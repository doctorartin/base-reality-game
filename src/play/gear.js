import * as T from 'three'
import {inReach,lineReach} from './line-range.js'
import {cargo} from './cargo.js'
import {gearEffects} from './gear-effects.js'
import {muzzle} from './gear-art.js'
import {automatic,club,dousing,isBullet,isShot,launchPath,rotor,tagActor,throwable} from './gear-rules.js'
import {action,choice} from '../interaction.js'
import {unobstructed} from '../motion.js'
import {sound} from '../soundscape.js'

const {sin,cos,hypot,min,max,abs,atan2,ceil,PI}=Math
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const op=(id,label,cost=0)=>action('gear:'+id,label,cost)
const tagMenu=menu=>{
  if(menu){
    menu.primary.id='gear:'+menu.primary.id
    if(menu.alternate)menu.alternate.id='gear:'+menu.alternate.id
  }
  return menu
}
const at=p=>({x:p.x,z:p.z,level:p.level||0})

// Gear actions use the game's existing contextual rail and target contest.
// No button, pointer handler, vehicle controller or independent game clock.
export function equipment({outside,player:p,pavements,balance,props,seat,vehicle,toys,camera,
  safe,visible,notify,perform,offence,fireContinuous,vistaFX,aiming=()=>false,roofTarget,lineRevision=()=>0,onRoof,mounted=()=>null,layered=()=>false}){
  const scene=outside.scene,boxes=outside.boxes
  const fx=outside.gearFX=gearEffects(scene),spin=rotor()
  const blockers=()=>layered()?[...outside.cargo]:boxes
  const carries=cargo({outside,player:p,pavements,safe,visible,notify,seat,onHit:contact,fx,blockers,perform,vehicle})
  outside.impactCargo=(b,origin,id,hit)=>carries.hit(b,b.x-origin.x,b.z-origin.z,
    id==='puff'?21:id==='shotgun'?14:id==='bow'?4:7,id==='puff'||id==='shotgun',id==='bow'?null:hit)
  const tosses=new Set()
  const clasp=new T.Vector3(),basis=new T.Quaternion(),flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
  function placeHook(){
    // Animate the equipped prop itself. Keepsakes returns it to the
    // normal hand transform on the first frame after the line releases.
    if(!flight?.target.lip||balance.equipped!=='grapple')return
    const mesh=balance.equipment.mesh
    if(!mesh?.parent)return
    mesh.parent.worldToLocal(mesh.position.copy(clasp))
    mesh.parent.getWorldQuaternion(basis)
    mesh.quaternion.copy(basis.invert()).multiply(flat)
  }
  let recoil=0,flight=null,job=null,grappleSpot=null,grappleProbe=null,loan=null
  const start=new T.Vector3(),vector=new T.Vector3(),end=new T.Vector3()
  const tip=new T.Vector3(),ray=new T.Raycaster()
  fx.muzzle=id=>id===balance.equipped?muzzle(p,balance.equipment,tip):null
  let audio=0
  function available(x,z,level=p.level,fromX=p.x,fromZ=p.z){
    return safe(x,z,level,fromX,fromZ)&&!blockers().some(b=>!b.broken&&!b.fragment&&
      abs(x-b.x)<b.w*.5+.2&&abs(z-b.z)<b.d*.5+.2)
  }
  function dropPoint(){
    if(p.swimming||vehicle?.active||flight||carries.riding)return null
    for(const delta of [.66,-.66,1.52,-1.52,0,2.52,-2.52]){
      const x=p.x+.75*sin(p.angle+delta),z=p.z+.75*cos(p.angle+delta)
      if(!available(x,z)||!visible({x,z,level:p.level})||!unobstructed(p,{x,z},blockers()))continue
      if(outside.people.some(o=>o.g.visible&&hypot(o.x-x,o.z-z)<.44))continue
      if(props?.items.some(o=>o.state==='ground'&&hypot(o.x-x,o.z-z)<.33))continue
      return {x,z,level:p.level||0}
    }
    return null
  }
  balance.setLanding(dropPoint)
  function stop(){
    spin.stop();job=null;audio=0
  }
  function reset(){
    stop()
    balance.borrow(null)
    loan=null;flight=grappleSpot=grappleProbe=null;recoil=0
    for(const o of tosses)o.item.state='spent'
    tosses.clear();fx.reset();carries.reset()
  }
  function backstop(actor,at,dir){
    // Trace beyond the actual costume contact, never to the nearest wall.
    // Require a solid upright face. The pedestrian sweep can still veto
    // a catch when a vehicle or another walker interrupts the flight.
    if(!outside.buildings?.trace||dist(actor,p)>23)return null
    const wall=outside.buildings.trace(at,dir,14),n=wall?.face?.normal
    if(!n||wall.face.glass||wall.p?.kind==='door'||abs(n.y)>.21||
       abs(n.dot(dir))<.55||wall.distance<.26||wall.distance>14||
       wall.point.y-(actor.level||0)<.58||wall.point.y-(actor.level||0)>3.6)return null
    const normal=n.clone()
    if(normal.dot(dir)>0)normal.negate()
    const {dx,dz}=actor.playImpact
    const travel=max(0,(wall.point.x-actor.x)*dx+(wall.point.z-actor.z)*dz-
      .36/max(.5,abs(normal.x*dx+normal.z*dz)))
    const probe=wall.point.clone().addScaledVector(dir,-.48)
    const pin={at:at.clone(),point:wall.point.clone(),normal,dir:dir.clone(),travel,
      x:actor.x,z:actor.z,progress:0,solid:()=>{
        const face=outside.buildings?.trace(probe,dir,.57)
        return face?.face&&!face.face.glass&&abs(face.distance-.48)<.075
      }}
    actor.playImpact.pin=pin
    actor.playImpact.profile={...actor.playImpact.profile,push:travel,duration:min(.86,.23+travel*.053)}
    return pin
  }
  function fireRay(id,eye,direction,range,hit){
    if(!toys.spark(id,eye,direction,range,hit))return false
    // Only the first surface on the rendered ray can validate a Vista
    // hit across floors. Direct interactions still require room visibility.
    if(hit&&toys.result==='actor'&&(id==='vista'||visible(hit.p)))applyContact(hit.p,id,p,hit)
    return true
  }
  function contact(actor,id,origin=p,hit=null){
    return !!actor&&visible(actor)&&applyContact(actor,id,origin,hit)
  }
  function applyContact(actor,id,origin,hit){
    if(!actor?.g.visible||actor.guest||actor.staff&&!actor.armsDealer)return false
    const dx=hit?.direction?.x??actor.x-origin.x,dz=hit?.direction?.z??actor.z-origin.z
    if(!tagActor(actor,id,dx,dz))return false
    if(isBullet(id)&&hit)vistaFX.hit(hit)
    if(id==='paintball'||id==='bow'){
      // Direct actions and free aiming both attach to a real costume part.
      // Never use the centre of the avatar as a flat paint surface.
      start.set(p.x,(p.level||0)+1.21,p.z)
      end.set(actor.x,(actor.level||0)+1.23,actor.z)
      vector.subVectors(end,start).normalize()
      if(hit?.direction)vector.copy(hit.direction)
      if(!hit?.at){
        actor.g.updateWorldMatrix(true,true)
        ray.set(start,vector)
        const face=ray.intersectObject(actor.body).find(h=>h.object.visible&&h.object.name!=='Focus contour')
        if(face){
          const normal=face.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(face.object.matrixWorld))
          if(normal.dot(vector)>0)normal.negate()
          hit={host:face.object,at:face.point,normal}
        }
      }
      if(hit?.at)end.copy(hit.at)
      else end.addScaledVector(vector,-.155)
      const pin=id==='bow'?backstop(actor,end,vector):null
      fx.sticker(id,end,hit?.normal||vector.clone().negate(),vector,hit?.host||actor.trunk,
        fx.muzzle(id)||start.addScaledVector(vector,.42),actor,pin)
    }
    // A held trigger can hit the same moving actor repeatedly, but that
    // actor contributes at most one consequence to a single activation.
    if(!automatic(id)||!spin.active||spin.first(actor))offence(actor,id)
    return true
  }
  function strikeActor(actor,id,point){
    if(!actor||!isShot(id)||id==='puff'||actor.guest||actor.staff&&!actor.armsDealer)return false
    if(!visible(actor)||!toys.impact(id,actor))return false
    p.angle=atan2(actor.x-p.x,actor.z-p.z)
    p.pulse=.32
    let hit=null
    if(isBullet(id)&&vistaFX){
      start.set(p.x,(p.level||0)+1.2,p.z)
      end.set(actor.x,(actor.level||0)+1.04,actor.z)
      const screen=point&&Number.isFinite(point.x+point.y)?
        {x:point.x*2/innerWidth-1,y:1-point.y*2/innerHeight}:null
      hit=vistaFX.focused(actor,start,end,camera,screen)
      if(hit?.at)fx.pointAt?.(id,hit.at)
    }
    return contact(actor,id,p,hit)
  }
  function vehicleNear(v,r){
    if(!v?.mesh?.visible||v.retired||v.pilot||v.rider||v.boat||v.stunt)return false
    const {w=0,d=0}=v.wall||{}
    const dx=max(0,abs(p.x-v.x)-w*.5),dz=max(0,abs(p.z-v.z)-d*.5)
    return hypot(dx,dz)<=r&&abs((p.level||0)-(v.level||0))<1.38&&
      unobstructed(p,v,boxes,v)&&visible(v)
  }
  function select(centre,aim){
    if(carries.held||carries.riding||spin.active||job||flight)return null
    const id=balance.equipped
    let best=carries.select(centre,aim)
    // Wrecked vehicles are deliberately absent from the boarding selector.
    // They still need a clear, reachable service point.
    if(id==='toolkit'||dousing(id)){
      const range=id==='toolkit'?2.04:6.16
      for(const v of outside.fleet){
        if(abs(v.x-p.x)>range+10||abs(v.z-p.z)>range+10||
          !vehicleNear(v,range)||id!=='toolkit'&&!outside.burning?.(v))continue
        const score=centre(v,(v.level||0)+.94,1.13)
        if(score<(best?.angle??(aim?.19:.36)))best={b:v,angle:score-.016}
      }
    }
    return best
  }
  function hookPoint(){
    if(outside.gameHook)return inReach(p,outside.gameHook)?outside.gameHook:null
    if(outside.loanHook)return null
    const post=mounted()
    const fallback=post&&dist(p,post)<1.42&&abs(p.level-post.level)<.65&&inReach(p,post.returnLine)&&post.returnLine.valid?.()!==false?post.returnLine:null
    if(balance.equipped!=='grapple'&&!post?.balcony)return fallback
    // Looking down and turning toward a different side are both intentional
    // changes of target, even on a roof reached by stairs or lift.
    camera.getWorldDirection(vector)
    const angle=atan2(vector.x,vector.z),drop=vector.y<-.17
    const rev=lineRevision()
    if(grappleProbe&&grappleProbe.rev===rev&&dist(p,grappleProbe)<.18&&abs(p.level-grappleProbe.level)<.14&&
       grappleProbe.drop===drop&&grappleProbe.fallback===fallback&&abs(grappleProbe.angle-angle)<.055)return grappleSpot
    grappleProbe={...at(p),angle,drop,fallback,rev,ttl:.18}
    const next=roofTarget?.()
    // A previous line is not permission to move through a wall that
    // we no longer face. A fresh cast chooses an exposed ledge or exit.
    const usable=next&&(next.down||balance.equipped==='grapple')&&inReach(p,next)
    grappleSpot=usable?next:post?.opening?null:fallback
    return grappleSpot
  }
  function menu({target,near,street,board,free,drop}){
    if(flight)return null
    if(job)return choice(job.v,op('cancel','Stop repairs'))
    if(spin.active)return choice(spin,op('stop',dousing(balance.equipped)?'Stop spray':'Stop firing'))
    if(carries.held||carries.riding)return tagMenu(carries.menu())
    const id=balance.equipped
    const alternate=drop?op('drop','Drop '+balance.equipment.label):null
    if(id==='grapple'||mounted()&&!(id==='vista'&&aiming())){
      const spot=hookPoint()
      if(spot)return choice(spot,op('hook',spot.down?'Rappel':'Grapple'),alternate)
      if(free&&id==='grapple'&&!target&&!board&&!near&&!street)return alternate?choice(balance.equipment,alternate):null
    }
    if(id==='toolkit'&&(target&&!target.cargo||board)){
      const v=target||board
      if(vehicleNear(v,2.04))return choice(v,op('service','Repair vehicle'),alternate)
    }
    if(!id&&target)return tagMenu(carries.menu(target))
    const b=target||street?.object
    if(!id&&b?.extractChair&&!b.taken)return choice(b,op('takeChair','Pick up chair'),op('pushChair','Push'))
    if(club(id)&&b&&!b.vehicle&&!b.guide&&!b.mount&&(b.cargo||b.parts||b.knock||b.pane)){
      const verb=balance.equipment.branch?'Swing branch':id==='crowbar'?'Swing crowbar':'Swing bat'
      return choice(b,op('swing',verb,-1),alternate)
    }
    if(!free&&!target&&!near&&!street)return null
    if(automatic(id)&&aiming())
      return choice(balance.equipment,op('start',dousing(id)?'Start spray':'Start firing'))
    if(id==='minigun'||id==='burst')
      return choice(target||near||balance.equipment,op('start','Fire burst'),alternate)
    if(dousing(id))return choice(target||near||balance.equipment,op('spray',id==='hose'?'Spray water':'Spray foam'),alternate)
    if(throwable(id))return choice(target||near||balance.equipment,op('throw',id==='brick'?'Throw brick':'Throw bottle'),alternate)
    if(target&&isShot(id))return choice(target,op('shoot',id==='puff'?'Pulse':id==='bow'?'Shoot bow':'Fire'),alternate)
    if(target)return tagMenu(carries.menu(target))
    return null
  }
  function spray(id,target,continuous=false){
    if(!continuous&&recoil>0||!dousing(id))return false
    const water=id==='hose',range=water?8.2:5.7
    start.set(p.x,(p.level||0)+1.22,p.z)
    if(continuous){
      camera.getWorldDirection(vector)
      // Use the actual reticle ray for the hit test. Draw the stream
      // from the nozzle to the first contact, including on steep aims.
      start.copy(camera.position)
    }else if(target&&target!==balance.equipment){
      vector.set(target.x,(target.level||0)+(target.cargo?target.h*.57:1.04),target.z).sub(start).normalize()
    }else{
      camera.getWorldDirection(vector)
      vector.normalize()
    }
    p.angle=atan2(vector.x,vector.z)
    const far=range+(continuous?hypot(start.x-p.x,start.z-p.z):0)
    const stop=outside.buildings?.trace(start,vector,far)
    const length=min(stop?.distance??far,vector.y<0?(start.y-(p.level||0)-.035)/-vector.y:far)
    end.copy(start).addScaledVector(vector,length)
    if(!audio){sound.play(water?'water':'extinguisher',p,.85,water?1.39:1);audio=.42}
    function catches(b,r=.46){
      const x=b.x-start.x,z=b.z-start.z
      const t=(x*vector.x+z*vector.z)/max(.001,vector.x**2+vector.z**2)
      const y=start.y+t*vector.y-(b.level||0)
      return t>=.16&&t<=length+r&&y>=-.15&&y<=(b.cargo&&!continuous?1.82:b.h||1.82)+.12&&
        hypot(x-t*vector.x,z-t*vector.z)<r+t*.035
    }
    for(const v of outside.fleet)if(outside.burning?.(v)&&vehicleNear(v,range)&&catches(v,1.24)&&outside.extinguish(v))
      notify('Fire out',920)
    for(const b of outside.cargo){
      if(b.broken||b.weight==='heavy'||!visible(b)||!catches(b))continue
      if(unobstructed(p,b,blockers().filter(o=>o!==b)))carries.hit(b,vector.x,vector.z,water?8.4:5.8)
    }
    if(water){
      let best=null,depth=range
      for(const o of outside.people)if(o.g.visible&&!o.guest&&(!o.staff||o.armsDealer)&&!o.staysDown&&
        dist(o,p)<depth&&catches(o)&&unobstructed(p,o,blockers())&&visible(o)){best=o;depth=dist(o,p)}
      if(best){
        const depth=start.distanceTo(tip.set(best.x,(best.level||0)+1,best.z))
        end.copy(start).addScaledVector(vector,min(depth,length))
        contact(best,'hose')
      }
    }
    fx.pointAt?.(id,end,vector)
    fx.stream(fx.muzzle(id)||start.addScaledVector(vector,.59),end,water,continuous)
    if(!continuous)recoil=.48
    return true
  }
  function repair(v){
    if(balance.equipped!=='toolkit'||!vehicleNear(v,2.04)||!vehicle.condition)return false
    if(outside.burning?.(v)){notify('Put the fire out first',1250);return false}
    if(vehicle.condition(v)>=1){notify('Vehicle in good condition',980);return false}
    p.angle=atan2(v.x-p.x,v.z-p.z)
    job={v,item:balance.equipment,age:0,sound:0}
    return true
  }
  function mend(dt){
    if(!job)return
    const {v,item}=job
    if(item!==balance.equipment||!vehicleNear(v,2.04)||outside.burning?.(v)){job=null;return}
    const working=vehicle.repair(v,dt)
    if(!working||vehicle.condition(v)>=1){
      notify(vehicle.condition(v)>=1?'Vehicle repaired':'Repair paused',1120)
      sound.play('click',v)
      job=null
      return
    }
    if((job.sound-=dt)<=0){job.sound=.55;sound.play('toolkit',p,.72)}
    job.age+=dt
    p.trunk.rotation.x+=.45
    p.limbs[0].arm.rotation.x=-1.24+.24*sin(job.age*14)
    p.limbs[0].elbow.rotation.x=-.69+.38*cos(job.age*14)
  }
  function throwTool(target){
    const item=balance.equipment
    if(!throwable(item?.id)||tosses.size>=4)return false
    let angle=p.angle
    if(target&&target!==item)angle=atan2(target.x-p.x,target.z-p.z)
    else{camera.getWorldDirection(vector);angle=atan2(vector.x,vector.z)}
    if(!balance.throwItem(item))return false
    p.angle=angle
    scene.add(item.mesh)
    item.mesh.visible=true;item.mesh.scale.setScalar(1)
    item.mesh.position.set(p.x,(p.level||0)+1.25,p.z)
    const speed=item.id==='bottle'?10:8.1
    const pitch=aiming()?p.aimPitch||0:0,rate=speed*cos(pitch)
    tosses.add({item,x:p.x,z:p.z,level:p.level||0,dx:rate*sin(angle),dz:rate*cos(angle),
      dy:target&&target!==item?min(3.35,dist(p,target)*.49):3.25-speed*sin(pitch),y:1.25,age:0,hit:false})
    recoil=.46
    sound.play('swish',p,.74,item.id==='bottle'?1.5:.94)
    return true
  }
  function thrown(o,dt){
    const {item}=o,bottle=item.id==='bottle'
    const steps=max(1,ceil(hypot(o.dx,o.dz)*dt/.1)),step=dt/steps
    o.age+=dt
    for(let i=0;i<steps;i++){
      const x=o.x+o.dx*step,z=o.z+o.dz*step
      o.y+=(o.dy-=step*12.6)*step
      const surface=blockers().find(b=>!b.broken&&o.y<(b.h||2.1)&&abs(b.x-x)<b.w/2+.065&&abs(b.z-z)<b.d/2+.065)
      const person=!o.hit&&o.y<1.78&&outside.people.find(b=>b.g.visible&&!b.guest&&
        abs(b.level-o.level)<.7&&hypot(b.x-x,b.z-z)<.37)
      const blocked=surface||!safe(x,z,o.level,o.x,o.z)
      if(!blocked){o.x=x;o.z=z}
      if(blocked||person||o.y<.078){
        if(!o.hit&&surface?.cargo)carries.hit(surface,o.dx,o.dz,8)
        if(!blocked&&person)contact(person,item.id)
        o.hit=true
        if(bottle){
          fx.scatter({...o,level:o.level+max(.08,o.y)},'glass')
          sound.play('glass',o)
          item.state='spent';item.mesh.visible=false;tosses.delete(o)
          return
        }
        if(o.y<=.08){
          if(o.dy< -1.5)sound.play('land',o,.69,1.31)
          o.y=.078;o.dy=o.dy<-.88?-o.dy*.33:0;o.dx*=.54;o.dz*=.54
        }else{o.dx*=-.39;o.dz*=-.39}
      }
    }
    item.mesh.position.set(o.x,o.level+o.y,o.z)
    item.mesh.rotation.x+=dt*6.8;item.mesh.rotation.y+=dt*2.7
    if(o.age>2.66||o.y<=.079&&!o.dy&&hypot(o.dx,o.dz)<.48){
      Object.assign(item,{...at(o),state:'ground',age:.34,reveal:0})
      tosses.delete(o)
    }
  }
  function startLine(target){
    if(!target||target!==hookPoint()||flight||balance.equipped!=='grapple'&&!target.down)return false
    const path=launchPath(at(p),target,available)
    if(!path){notify('Move closer to a clear anchor',1100);return false}
    if(target.launch?.()===false)return false
    flight={...path,time:0,cast:target.lip&&!target.down?.18:0}
    p.angle=atan2(target.x-p.x,target.z-p.z)+(target.down?Math.PI:0);p.pace=0
    sound.play('swish',p,.94,1.7)
    return true
  }
  function pull(dt){
    const {start,target}=flight
    if(outside.gameHook===target||target.up||target.down){
      flight.time+=dt
      if(!flight.at(max(0,flight.time-flight.cast),p))return
    }else{
      Object.assign(p,start)
      flight=null
      return
    }
    Object.assign(p,at(target))
    flight=grappleProbe=grappleSpot=null
    if(target.up||target.down)onRoof(target,start)
    sound.play('land',p,.7,1.34)
    target.land?.()
  }
  function fire(id,target){
    if(dousing(id))return spray(id,target,true)
    if(fireContinuous(id,target?.focusedActor??target,target?.screenPoint)!==false&&id==='minigun'&&fx.muzzle(id))fx.flash(tip)
  }
  function act(id,target,point){
    const cmd=id.slice(5)
    if(cmd==='stop'||cmd==='cancel'){stop();return true}
    if(cmd==='start'){
      const item=balance.equipment
      const subject=target===item?point:point&&target?.g&&isBullet(item.id)?
        {focusedActor:target,screenPoint:{x:point.x,y:point.y}}:target
      if(!spin.toggle(item,aiming(),subject))return false
      if(item.id==='minigun')sound.play('swish',p,.5,1.27)
      else spin.tick(0,item,true,fire)
      return true
    }
    if(cmd==='drop'){
      const at=dropPoint()
      if(!at||!balance.drop(at)){notify('Make room to drop the item',1200);return false}
      notify('Item dropped',820)
      return true
    }
    if(cmd==='tipBin'){
      const bin=target?.container
      if(!bin||bin.broken||dist(p,bin)>2.39)return false
      perform('kick',{x:bin.x,z:bin.z,y:.48},()=>{
        if(carries.pushBin(bin))sound.play('bin',bin,.76,.83)
      },{distance:.67})
      return true
    }
    if(cmd==='service')return repair(target)
    if(cmd==='spray')return spray(balance.equipped,target)
    if(cmd==='throw')return throwTool(target)
    if(cmd==='hook')return startLine(target)
    if(cmd==='swing'){
      const kind=balance.equipped
      if(!club(kind)||!target||target.broken||dist(p,target)>3.52)return false
      perform('smash',{x:target.x,z:target.z,y:min(1.16,target.h||1)},()=>{
        if(target.broken||target.taken)return
        const dx=target.x-p.x,dz=target.z-p.z
        if(target.cargo)carries.hit(target,dx,dz,kind==='bat'?13:9,kind==='crowbar')
        else if(target.knock)target.knock(dx*7,dz*7)
        else if(target.pane)vehicle.punchPane(target)
        else vehicle.scatterProp(target,p)
        sound.play(kind==='bat'?'bat':'metal',target,.9,kind==='bat'?1.08:.76)
        offence(null,kind)
      },{stationary:true})
      return true
    }
    if(cmd==='shoot'){
      const id=balance.equipped
      if(!isShot(id)||!target?.cargo||target.broken||!visible(target))return false
      start.set(p.x,p.level+1.23,p.z)
      vector.set(target.x,target.level+target.h*.5,target.z).sub(start).normalize()
      if(!toys.spark(id,start,vector,dist(p,target)+2))return false
      p.pulse=.32;p.angle=atan2(vector.x,vector.z)
      return true
    }
    const result=carries.act(cmd,target)
    if(result&&cmd==='breakFixture')offence(null,cmd)
    if(result&&target?.id!=='football')recoil=cmd==='useHeld'?.48:.29
    return result
  }
  function update(dt,draw,controlled){
    // A city's door registry can finish loading with the thumb held
    // still. Never retain a missed cast for that entire stance.
    // A detail tile can retire without a movement or angle change.
    // Keep an eligible target stable across the tap's down/up pair.
    if(grappleProbe&&(grappleProbe.ttl-=dt)<=0){
      if(!grappleSpot||grappleSpot.valid?.()===false)grappleProbe=null
      else grappleProbe.ttl=.18
    }
    if(!controlled)stop()
    if(!!outside.loanHook!==!!balance.loan){
      if(outside.loanHook){
        loan??=props?.make('grapple')
        if(loan)balance.borrow(loan)
      }else balance.borrow(null)
      stop()
    }
    audio=max(0,audio-dt)
    const item=balance.equipment
    if(spin.active&&item?.id==='minigun'){
      const drum=item.mesh.children[0]
      drum.rotation.z=(drum.rotation.z+dt*(2+16*spin.speed))%(2*PI)
    }
    spin.tick(dt,item,controlled,fire)
    if(job)mend(dt)
    if(recoil>0){
      recoil=max(0,recoil-dt)
      if(!p.action&&!p.heldArcade)p.limbs[0].arm.rotation.x-=1.48*sin(PI*min(1,recoil/.47))
    }
    if(flight){
      const step=sin(flight.time*11)
      p.trunk.rotation.x=flight.target.down?.25:-.28
      p.limbs[0].arm.rotation.x=-2.56+.21*step
      p.limbs[0].elbow.rotation.x=-.31
      p.limbs[1].arm.rotation.x=-1.85-.24*step
      p.limbs[1].elbow.rotation.x=-.87
      for(const limb of p.limbs){
        limb.hip.rotation.x=-.57+.32*step*limb.s
        limb.knee.rotation.x=.8-.34*step*limb.s
      }
      const hand=p.limbs[0].elbow
      hand.updateWorldMatrix(true,false)
      start.set(0,-.31,0).applyMatrix4(hand.matrixWorld)
      end.copy(flight.anchor)
      if(flight.cast>flight.time)end.lerpVectors(start,end,flight.time/flight.cast)
      clasp.copy(end)
      fx.line(start,end)
    }else fx.line(null,null)
    const post=draw&&mounted()
    fx.post(post&&!post.opening&&!post.balcony&&post.returnLine?.anchor)
    for(const o of tosses)thrown(o,dt)
    carries.update(dt,draw)
    fx.update(dt,draw,spin.active&&dousing(item?.id)?fx.muzzle(item.id):null)
  }
  return {place:carries.place,select,menu,act,dropPoint,stop,reset,update,contact,strikeActor,fireRay,
    pull,placeHook,drive:carries.drive,get moving(){return !!flight},get firing(){return spin.active},
    get rappelling(){return !!flight?.target.down},
    get occupied(){return !!(carries.held||carries.riding||flight||job)},
    get riding(){return !!carries.riding},get held(){return carries.held},
    get returnPoint(){return mounted()&&hookPoint()},
    get hint(){
      if(job)return 'Repairing · '+Math.round(vehicle.condition(job.v)*100)+'%'
      if(flight)return flight.target.down?'Rappelling…':'Grappling…'
      if(mounted())return hookPoint()?'':balance.equipped==='grapple'?'Face out to climb · Look down to rappel':
        mounted().balcony||mounted().opening?'Look down at the edge to rappel':'Return to the orange ring to descend'
      if(balance.equipped==='grapple'&&!hookPoint())return outside.loanHook?'Approach the marked anchor':p.level>2?'Face out to climb · Look down to rappel':`Face an opening, balcony or roof within ${lineReach} m`
      return ''
    }}
}
