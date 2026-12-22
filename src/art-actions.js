import {sound} from './soundscape.js'
import * as T from 'three'
import {pairOf,animated} from './play-rules.js'
import {unobstructed} from './motion.js'

export function actionPose(op){
  if(op==='disable'||op==='break')return 'smash'
  if(op==='repair')return 'wipe'
  if(op==='polish')return 'wipe'
  if(op==='tune'||op==='ring'||op==='chime')return 'drum'
  if(op==='kick')return 'kick'
  if(['rattle','sway','bounce','twist'].includes(op))return 'smash'
  return 'touch'
}
// Use actual uploaded geometry and its world transform. Keep the physics
// references outside userData so clones and saved scenes remain serializable.
function bind(m,barriers,indoor){
  const r=m.userData.rule,kind=pairOf(r)
  if(!animated(r)||!barriers)return
  const bounds=new T.Box3().setFromObject(m),mid=bounds.getCenter(new T.Vector3())
  const {x,z}=mid,h=bounds.max.y,size=bounds.getSize(new T.Vector3())
  if(bounds.min.y>.42||h<.18)return
  // The crown is visual. A box covering its whole width would block
  // anyone trying to reach the trunk, including the person climbing it.
  const w=kind==='tree'?.48:Math.max(.08,size.x),d=kind==='tree'?.48:Math.max(.08,size.z)
  const prior=indoor&&barriers.find(b=>Math.hypot(b.x-x,b.z-z)<.003)
  const b=prior||{x,z,w,d}
  Object.assign(b,{kind:kind||'fixture',h,tree:kind==='tree',rail:kind==='rail',authored:true})
  if(kind==='sign'){
    b.faceYaw=w>d?0:Math.PI/2;b.inkWidth=Math.max(w,d);b.inkHeight=Math.min(h*.60,b.inkWidth)
    b.signY=h-b.inkHeight/2;b.inkOffset=Math.min(w,d)/2
    b.w=b.d=.16
  }
  if(!prior)barriers.push(b)
  if(kind==='pane'||kind==='bench'){
    const attr=m.geometry.attributes.position
    const part={attr,src:attr.array.slice(),offset:0}
    if(kind==='pane')b.pane=[part]
    else{
      b.seat=w>d?0:Math.PI/2
      b.benchMesh=m
      const world=attr.clone().applyMatrix4(m.matrixWorld)
      b.planks=[{src:world.array,indices:Uint32Array.from({length:attr.count},(_,i)=>i)}]
    }
  }
  return b
}
export function objectActions(){
  const nodes=new Set(),eye=new T.Vector3(),v=new T.Vector3()
  const lights=new Set(),proxies=new WeakMap(),mint=new T.Color(0x84f4d0)
  let phase=0,request=false,focused
  function add(root,barriers,indoor=false){
    root.updateWorldMatrix(true,true)
    root.traverse(m=>{
      if(m.userData.signal)lights.add(m)
      if(m.userData.backdrop&&!proxies.has(m)){
        const bounds=new T.Box3().setFromObject(m),s=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3())
        const box={x:c.x,z:c.z,w:s.x,d:s.z,h:bounds.max.y}
        proxies.set(m,box);barriers.push(box)
      }
      if(!m.userData.rule||m.userData.entrancePanel)return
      if(!proxies.has(m)){
        const box=bind(m,barriers,indoor)
        if(box)proxies.set(m,box)
      }
      m.userData.start=m.position.clone();nodes.add(m)
    })
  }
  function remove(root){root?.traverse(m=>[nodes.delete(m),lights.delete(m)])}
  function select(scene,camera,player,boxes=[],precise=false,aim){
    let best=null,rank=Infinity
    eye.set(player.x,player.level+1.2,player.z)
    for(const m of nodes){
      const b=proxies.get(m)
      if(m.userData.scattered||b?.broken||b?.taken)continue
      let root=m
      while(root.visible&&root.parent)root=root.parent
      if(root!==scene)continue
      m.getWorldPosition(v)
      if(b)v.y=Math.min(1.16,v.y)
      const dist=eye.distanceTo(v)
      if(dist>(b?3.5:4.5))continue
      if(b&&!unobstructed(eye,v,boxes.filter(o=>o!==b),null,v.y))continue
      v.project(camera)
      if(Math.abs(v.z)>1||Math.abs(v.x)>1||Math.abs(v.y)>1)continue
      if(aim){v.x-=aim.x;v.y-=aim.y}
      if(Math.abs(v.x)>.66||Math.abs(v.y)>.56)continue
      const score=precise?Math.hypot(v.x,v.y*.24)+.002*dist:Math.hypot(v.x,v.y)+.07*dist
      if(score<rank){rank=score;best=m}
    }
    if (!precise) highlight(best)
    return best
  }
  // Selection is tentative until other types of object have competed.
  function highlight(best){
    if(focused===best)return
    if(focused)focused.material.emissive.setHex(focused.userData.on?0xffc971:0)
    focused=best
    if(best&&!best.userData.on&&!best.userData.damaged)best.material.emissive.setHex(0x134e44)
  }
  // Legacy verbs still load. Give old packages the same lasting outcomes.
  function action(m,kind){
    const s=m.userData,a=s.rule
    if(a.tap==='request')return kind?'disable':'request'
    if(kind)return 'break'
    if(s.damaged)return 'repair'
    if(a.tap==='slide')return s.open?'close':'open'
    return s.on?'switch off':'light up'
  }
  function restore(m){
    const s=m.userData
    if(!s.orig)return
    m.geometry.attributes.position.copyArray(s.orig)
    m.geometry.attributes.position.needsUpdate=true
    m.material.color.copy(s.paint);m.material.emissive.setHex(0)
    m.position.copy(s.start)
    s.damaged=s.on=s.open=false;s.effect=''
    const b=proxies.get(m)
    if(b&&s.rest)Object.assign(b,s.rest)

  }
  function play(m,single){
    const s=m.userData,rule=s.rule,a=single?rule.tap:rule.double
    if(!s.orig){
      s.orig=m.geometry.attributes.position.array.slice()
      s.paint=m.material.color.clone()
      const b=proxies.get(m)
      if(b)s.rest={x:b.x,z:b.z}
    }
    if(!single){
      s.damaged=true;s.on=false;s.effect='fracture';s.time=0
      m.material.color.setHex(0x584e45);m.material.emissive.setHex(0)
      sound.play('metal')
      return
    }
    if(s.damaged){
      restore(m)
      sound.play('click')
      if(a!=='request'){s.on=true;m.material.emissive.setHex(0x326753);return}
    }
    if(a==='request'){
      request=true
      if(phase<6)phase=6
      sound.play('chime');return
    }
    if(a==='slide'){
      s.open=!s.open;s.effect='slide';s.time=0
      sound.play('door');return
    }
    s.on=!s.on
    m.material.emissive.setHex(s.on?0x885327:0)
    sound.play(s.on?'chime':'click')
  }
  function update(dt){
    phase=(phase+dt)%16
    const walking=phase>=8&&phase<14
    if(walking)request=false
    const live={walk:walking,halt:!walking,stoplamp:phase>=7,waitlamp:phase>=6&&phase<7||phase>=15,golamp:phase<6}
    for(const m of lights){
      const k=m.userData.signal,on=live[k]
      if(m.userData.lit===on)continue
      m.userData.lit=on
      const color=k==='waitlamp'?0xffad23:k==='walk'||k==='golamp'?0x22ff94:0xff3120
      m.material.color.setHex(on?color:0x242832)
      m.material.emissive.setHex(on?color:0)
    }
    for(const m of nodes){
      if(m.userData.scattered)continue
      const s=m.userData
      if(s.rule.tap==='request'&&!s.damaged)m.material.emissive.setHex(request?0xbd7922:m===focused?0x156958:0)
      if(!s.effect)continue
      s.time+=dt
      const t=T.MathUtils.smoothstep(s.time,0,.49)
      if(s.effect==='fracture'){
        // Displace entire triangles in coherent chunks. Keep the standing
        // base selectable for repairs, even when the top has collapsed.
        const v=m.geometry.attributes.position,arr=s.orig
        for(let i=0;i<v.count;i+=3){
          const k=i*3,side=Math.sign(arr[k]+arr[k+3]+arr[k+6])||1
          const split=1+Math.sin(i*2.7)*.4
          for(let j=k;j<k+9;j+=3){
            v.array[j]=arr[j]+side*t*.095*split
            v.array[j+1]=arr[j+1]-.43*t*Math.max(0,arr[j+1]+Math.min(.62,s.start.y))
            v.array[j+2]=arr[j+2]+.085*t*Math.sin(i)
          }
        }
        v.needsUpdate=true
      }else{
        m.position.x=s.start.x+.48*(s.open?t:1-t)
        const b=proxies.get(m)
        if(b){m.getWorldPosition(v);b.x=v.x;b.z=v.z}
      }
      if(t===1)s.effect=''
    }
  }
  return {add,remove,select,highlight,play,update,action,reset(){for(const m of nodes)restore(m);request=false},box:m=>proxies.get(m),physical:m=>pairOf(m.userData.rule)&&proxies.get(m)}
}
