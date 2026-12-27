import {inReach,lineReach} from './play/line-range.js'
import {ascend} from './human/traverse.js'
import * as T from 'three'
const {sin,cos,hypot}=Math
const mix=T.MathUtils.lerp
import {roofSpace,routes} from './roof-space.js'
export function higherDeck(block,site){return routes(block,site)[0]||null}

export function grapple(outside,player){
  const group=new T.Group(),tower=new T.Group(),marker=new T.Group()
  group.name='Roof grapple';group.add(tower,marker);outside.scene.add(group)
  const steel=new T.MeshStandardMaterial({color:0x26424c,metalness:.4,roughness:.48})
  const zinc=new T.MeshStandardMaterial({color:0x9ca8a7,metalness:.48,roughness:.43})
  function mesh(parent,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o
  }
  function box(parent,m,w,h,d,x,y,z){return mesh(parent,new T.BoxGeometry(w,h,d),m,x,y,z)}
  box(tower,steel,3.54,.18,3.54,0,3.65,0)
  box(tower,zinc,3.56,.075,3.56,0,3.60,0)
  for(const i of [-1,1])for(const j of [-1,1]){
    box(tower,steel,.14,3.58,.14,i*1.52,1.78,j*1.52)
    box(tower,zinc,.18,.28,.18,i*1.52,.23,j*1.52)
  }
  // Forged, bolted eye under the coping. Low bollard and cleat at
  // the return point. Share hardware geometry across surveyed roofs.
  const plate=new T.Group()
  plate.name='Wall anchor'
  marker.name='Rappel post'
  const pin=(parent,r,h,x,y,z)=>mesh(parent,new T.CylinderGeometry(r,r,h,12),zinc,x,y,z)
  box(plate,steel,.31,.44,.066,0,0,.03)
  box(marker,steel,.37,.056,.37,0,.028,0)
  pin(marker,.091,.93,0,.5,0)
  pin(marker,.115,.092,0,.94,0)
  pin(marker,.112,.14,0,.118,0)
  pin(marker,.04,.48,0,.77,0).rotation.z=Math.PI/2
  for(const i of [-1,1])for(const j of [-1,1]){
    pin(plate,.027,.046,i*.107,j*.169,.073).rotation.x=Math.PI/2
    pin(marker,.029,.035,i*.134,.065,j*.134)
  }
  const bend=new T.CatmullRomCurve3([[0,.114,.046],[0,.105,.15],[0,-.077,.163],[0,-.108,.249],[0,-.044,.302],[0,.04,.289]].map(q=>new T.Vector3(...q)))
  const hook=mesh(group,new T.TubeGeometry(bend,22,.036,10,false),zinc)
  plate.add(hook.clone())
  const wire=mesh(group,new T.CylinderGeometry(.015,.015,1,7),steel)
  const start=new T.Vector3(),end=new T.Vector3(),hand=new T.Vector3(),dir=new T.Vector3(),up=new T.Vector3(0,1,0)
  const markers=new T.Group()
  group.add(markers)
  group.remove(marker)
  let current,flight,selected
  const path=[]
  function reset(){
    group.visible=false;current=flight=selected=null;path.length=0
    markers.clear()
  }
  reset()
  function survey(site){
    const space=roofSpace(outside.block,site)
    const support=site.supports
    if(!site.surveyed){
      site.supports=(x,z)=>support(x,z)||space.supports(x,z)
      site.surveyed=true
    }
    const choices=routes(outside.block,site,space)
    current={site,space,choices}
    tower.visible=!choices.length&&!path.length&&!site.pitched
    if(tower.visible){
      let best=0
      for(let i=0;i<16;i++){
        const a=site.yaw+Math.PI/2+i*Math.PI/8
        for(const d of [6,4.2,3,2,1.25,0]){
          if(best&&d<=best.d)break
          const x=site.x+sin(a)*d,z=site.z+cos(a)*d
          if([-1.53,0,1.53].every(u=>[-1.53,0,1.53].every(v=>site.supports(x+u,z+v)&&!space.blocked(x+u,z+v,.2)))){
            best={x,z,a,d};break
          }
        }
      }
      const {x,z,a}=best||{x:site.x,z:site.z,a:site.yaw}
      const span=1.77/Math.max(Math.abs(sin(a)),Math.abs(cos(a)))
      tower.position.set(x,site.level,z)
      choices.push({platform:true,x,z,base:{x:x-sin(a)*(span+.8),z:z-cos(a)*(span+.8)},edge:{x:x-sin(a)*span,z:z-cos(a)*span},yaw:a+Math.PI,level:site.level+3.78,supports:(u,v)=>Math.abs(x-u)<1.76&&Math.abs(z-v)<1.76})
    }
    current.tower=tower.visible
    place()
  }
  function place(){
    const {site,choices}=current
    tower.visible=current.tower||path.some(s=>s.tower)
    markers.clear()
    group.visible=true;wire.visible=hook.visible=false
    current.anchors=[]
    function add(target,x,z,down){
      if(!inReach({x,z,level:site.level},target))return
      const o=down?marker.clone():new T.Group()
      o.position.set(x,site.level,z)
      o.rotation.y=site.yaw
      markers.add(o)
      const lip=down?new T.Group():plate.clone()
      const a=target.yaw
      lip.position.set(down?x:target.edge.x+sin(a)*.075,down?site.level+.82:(target.edge.h??target.level)-.225,down?z:target.edge.z+cos(a)*.075)
      lip.rotation.y=a
      markers.add(lip)
      current.anchors.push({target,down,o,lip})
    }
    if(path.length){
      const t=path.at(-1).returnPoint||path.at(-1).site
      const x=site.x+sin(site.yaw)*.84,z=site.z+cos(site.yaw)*.84
      if(site.supports(x,z)&&!current.space.blocked(x,z,.22))add(t,x,z,true)
      else add(t,site.x,site.z,true)
    }
    for(const target of choices)add(target,target.base.x,target.base.z,false)
    selected=current.anchors[0]
  }
  function mount(site){reset();survey(site)}
  function focus(){
    if(!current||flight)return false
    let best=Infinity,near
    for(const a of current.anchors){
      if(!inReach(player,a.target))continue
      const d=hypot(a.o.position.x-player.x,a.o.position.z-player.z)
      if(!a.down&&a.target.level-player.level<=3)continue
      if(a.down&&Math.abs(player.level-a.o.position.y)>1.05)continue
      if(d<best&&d<(a.down?1.38:1.65)){near=a;best=d}
    }
    if(near)selected=near
    return !!near
  }
  function launch(){
    if(!focus())return
    const {target,down}=selected
    start.set(player.x,player.level,player.z)
    end.copy(selected.lip.position)
    hook.visible=true
    flight={down,t:0,target,duration:1.65+.033*hypot(target.x-player.x,target.level-player.level,target.z-player.z)}
    return Math.atan2(player.x-target.x,player.z-target.z)
  }
  function update(dt){
    if(!current)return
    const onTop=flight?.down
    if(!flight)return
    const {target,duration}=flight,t=flight.t=Math.min(1,flight.t+dt/duration)
    const ease=(a,b)=>T.MathUtils.smoothstep(t,a,b)
    const k=onTop?ease(.18,.58):ease(.51,1)
    player.x=mix(start.x,target.x,k);player.z=mix(start.z,target.z,k)
    const apex=Math.max(start.y,target.level)+1.4
    player.level=mix(mix(start.y,apex,ease(.17,onTop?.29:.62)),target.level,ease(onTop?.57:.77,1))
    player.pace=sin(Math.PI*t)*.78;player.stride+=dt*8
    hand.set(player.x,player.level+1.32,player.z)
    hand.x+=.17*cos(player.angle);hand.z-=.17*sin(player.angle)
    hook.position.lerpVectors(hand,end,ease(0,.18))
    dir.subVectors(hook.position,hand)
    wire.visible=t<.88
    wire.position.lerpVectors(hand,hook.position,.5);wire.scale.y=dir.length()
    if(wire.scale.y>0)wire.quaternion.setFromUnitVectors(up,dir.normalize())
    if(t===1){
      flight=null;player.pace=0
      if(onTop){current=path.pop();place();return current.site}
      path.push({...current,returnPoint:target.local?{...current.site,x:start.x,z:start.z,level:start.y}:null});survey(target)
      return target
    }
  }
  function discover(surface,angle){
    if(!current||flight||current.site.platform)return
    if(current.anchors.some(a=>!a.down&&hypot(player.x-a.o.position.x,player.z-a.o.position.z)<1.36&&a.target.level-player.level>3))return
    const prev=current.scan
    if(prev&&hypot(prev.x-player.x,prev.z-player.z)<.44&&Math.abs(prev.angle-angle)<.32)return
    current.scan={x:player.x,z:player.z,angle}
    for(const delta of [0,.38,-.38,.83,-.83]){
      const target=surface.climb(player,sin(angle+delta),cos(angle+delta),lineReach)
      if(!inReach(player,target)||target.level-player.level<=3)continue
      target.local=true
      current.choices=current.choices.filter(t=>!t.local)
      current.choices.push(target)
      place();return
    }
  }
  function post(x,z){
    return current?.tower&&absPost(x-tower.position.x)&&absPost(z-tower.position.z)
  }
  function blocked(x,z){
    if(!current)return false
    if(current.tower&&absPost(x-tower.position.x)&&absPost(z-tower.position.z))return true
    return current.space.blocked(x,z)
  }
  const absPost=d=>Math.abs(Math.abs(d)-1.52)<.34
  function land(){
    if(!path.length)return null
    current=path.pop();place()
    return current.site
  }
  function step(target){
    const from={...current.site,x:player.x+sin(target.yaw)*1.08,z:player.z+cos(target.yaw)*1.08}
    path.push({...current,returnPoint:from.supports(from.x,from.z)&&!blocked(from.x,from.z)?from:current.site})
    survey(target)
  }
  function hop(dx,dz){return current?.space.hop(player,dx,dz,current.site.supports)}
  function pose(){
    if(!flight)return
    ascend(player,flight.t,flight.down,hand)
    dir.subVectors(hook.position,hand)
    wire.position.lerpVectors(hand,hook.position,.5)
    wire.scale.y=dir.length()
    if(wire.scale.y>0)wire.quaternion.setFromUnitVectors(up,dir.normalize())
  }
  return {pose,post,discover,hop,step,get highlight(){return selected?.down?selected.o:selected?.lip},mount,launch,update,focus,reset,blocked,land,get moving(){return !!flight},get down(){return selected?.down},get top(){return path.length>0},get lower(){return path.at(-1)?.site},get upper(){return current?.choices[0]},get origin(){return selected?.o.position}}
}
