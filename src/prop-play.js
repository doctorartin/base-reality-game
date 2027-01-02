import {propChoice,choice,action} from './interaction.js'
import {inkSurface} from './ink.js'
import * as T from 'three'
import {dist,unobstructed} from './motion.js'
import {intersects} from './layout.js'
const {atan2,abs,min,max,sin,cos,PI}=Math

// Preserve the two halves of the selected bench, including its actual
// slat, armrest and support geometry. Deform only its baked vertex ranges.
export function splitWood(scene,b){
 const parts=b.planks||b.parts
 if(!parts?.length||b.broken)return
 const group=new T.Group(),halves=[]
 group.name='Split bench'
 const axis=b.w>b.d?0:2
 for(const sign of [-1,1]){
  const xyz=[],index=[],colors=[]
  for(const part of parts){
   const {src,indices}=part,base=xyz.length/3
   const wood=new T.Color(src[1]>.33?0xb78a58:0x38504c)
   for(let j=0;j<src.length;j+=3){
    const local=[src[j]-b.x,src[j+1],src[j+2]-b.z]
    if(sign*local[axis]<0)local[axis]=sign*.025*sin(j)
    xyz.push(...local);colors.push(wood.r,wood.g,wood.b)
   }
   for(const i of indices||[])index.push(i+base)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(index);geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
  group.add(mesh);halves.push({sign,mesh})
 }
 group.position.set(b.x,0,b.z);scene.add(group)
 b.broken=true
 function write(restore){
  if(b.benchMesh)b.benchMesh.visible=restore
  else for(const {src,attr,offset} of b.parts){
   if(restore)attr.array.set(src,offset*3)
   else for(let j=0;j<src.length/3;j++)attr.setXYZ(offset+j,b.x,.01,b.z)
   attr.needsUpdate=true
  }
  for(const o of scene.children)if(o.isDirectionalLight)o.shadow.needsUpdate=true
 }
 write(false)
 let age=0
 return {
  update(dt){
   const t=min(1,age+=dt),k=T.MathUtils.smoothstep(t,0,.76)
   for(const {sign,mesh} of halves){
    const f=sign*k
    mesh.rotation.set(axis===2?f*.41:k*1.04,f*.34,axis===0?-f*.37:-k*.97)
    mesh.position.set(axis===0?f*.49:-k*.34,.57*sin(PI*t)+k*.53,axis===2?f*.49:k*.52)
   }
  },
  reset(){
   write(true);b.broken=false;group.removeFromParent()
   for(const {mesh} of halves){mesh.geometry.dispose();mesh.material.dispose()}
  }
 }
}
const type=b=>b?.pane?'glass':b?.seat!=null?'bench':b?.tree?'tree':
 b?.kind==='bollard'?'bollard':b?.kind==='sign'||b?.post||b?.kind==='lamp'?'pole':b?.rack||b?.rail?'rail':'other'
export function propPlay({p,outside,gesture,seat,vehicle,streetFX,props,balance,reactions,notify,updateStats,heal,boxes,safe}){
 const broken=[],walls=[]
 function wall(q){return Math.abs(q.n?.y)<.24&&q.p.y>.42}
 function tag(b,obstacles){
  if(!b.tag){b.tag=inkSurface(outside.scene,b);broken.push(b.tag)}
  const ink=b.tag.stroke(p)
  if(!gesture.start('tag',ink.center,obstacles,()=>{balance.social(false);updateStats()},{distance:.49,ink}))
    notify('Move closer to the clear side',1000)
 }
 const clear=(x,z,ignore)=>!boxes.some(b=>b!==ignore&&!b.broken&&intersects({x,z,w:.55,d:.55},b))
 function nearby(b){
  const walls=boxes.filter(o=>o!==b)
  return outside.people.filter(o=>o.g.visible&&!o.angry&&!o.action&&!o.bump&&Math.abs((o.level||0)-(p.level||0))<.75&&dist(o,b)<=3&&dist(o,p)<3.15&&
    unobstructed(o,b,walls)&&unobstructed(o,p,walls))
 }
 function actions(focus){
  if(focus.p)return propChoice(focus,wall(focus)?'wall':'chalk',false)
  const b=focus.object,k=b.kind==='sign'?'sign':type(b)
  if(b.produce)return choice(focus,action('fruit','Pick fruit'))
  if(b.kind==='shelter')return choice(focus,action('sit','Sit'))
  if(b.fold)return choice(focus,action('canopy',b.folded?'Open umbrella':'Fold umbrella'))
  if(b.mount)return choice(focus,action('bike','Ride bike'))
  if(b.guide){
    if(!b.guide.available)return null
    if(b.guide.mode==='route')return choice(focus,action('locate','Clear route'))
    return choice(focus,action('locate',b.guide.mode?'Clear marker':'Show on map'),action('directions','Set destination'))
  }
  if(focus.guest){
    const menu=propChoice(focus,k,nearby(b).includes(focus.guest))
    if(menu.alternate)menu.alternate.label='Slam Trump'
    return menu
  }
  return propChoice(focus,k,(k==='pole'||k==='bollard')&&nearby(b).length>0)
 }
 function act(focus,single,room){
  const obstacles=room?.boxes||boxes
  if(focus.p){
   const {p:at,n}=focus
   if(wall(focus)){
    let b=walls.find(w=>w.normal.dot(n)>.98&&Math.abs(w.center.clone().sub(at).dot(n))<.035&&w.center.distanceTo(at)<.53)
    if(!b){
     b={x:at.x,z:at.z,signY:at.y,center:at.clone(),normal:n.clone(),inkWidth:.86,inkHeight:.59}
     if(walls.length>=48){
      const old=walls.shift()
      if(old.tag){broken.splice(broken.indexOf(old.tag),1);old.tag.reset()}
     }
     walls.push(b)
    }
    if(!single)return tag(b,boxes)
    return gesture.start('wipe',b.center,boxes,()=>{
      if(b.tag){broken.splice(broken.indexOf(b.tag),1);b.tag.reset()}
    },{distance:.49})
   }
   return gesture.start(single?'brush':'draw',at,boxes,()=>streetFX.respond(at,n,!single,null),{distance:.49})
  }
  const b=focus.object
  if(!b||b.broken||b.taken)return
  if(b.mount)return b.mount()
  if(b.guide)return b.guide.use(p,!single,notify)
  const k=type(b),normal=new T.Vector3(p.x-b.x,0,p.z-b.z).normalize()
  const aim={x:b.x,z:b.z,y:min(1.34,b.h||1)}
  if(k==='glass'){
   for(const [a,w] of [['x',b.w],['z',b.d]])if(w>.5)aim[a]+=T.MathUtils.clamp(p[a]-b[a],.28-w/2,w/2-.28)
   normal.set(b.w>b.d?0:Math.sign(p.x-b.x),0,b.w>b.d?Math.sign(p.z-b.z):0)
  }
  const point=new T.Vector3(aim.x,aim.y,aim.z)
  const respond=()=>streetFX.respond(point,normal,single,b)
  const begin=(motion,effect,opts={})=>{
   if(!gesture.start(motion,aim,obstacles,effect,opts))notify('Move closer to the clear side',1000)
  }
  if(b.produce){
   if(!single)return
   if((b.restock||0)>performance.now())return notify('Fresh fruit in a moment',1050)
   const {yaw,w,d}=b.produce,c=cos(yaw),s=sin(yaw)
   const dx=p.x-b.x,dz=p.z-b.z
   const u=T.MathUtils.clamp(dx*c-dz*s,.14-w/2,w/2-.14)
   const v=T.MathUtils.clamp(dx*s+dz*c,.09-d/2,d/2-.09)
   aim.x=b.x+c*u+s*v;aim.z=b.z-s*u+c*v;aim.y=1.14
   return begin('apple',()=>{
    if(b.broken||b.districtProp?.broken)return
    const gained=heal(b)
    if(gained===0)return notify('Already at full health',1050)
    b.restock=performance.now()+8000
    notify('Fresh fruit'+(gained?' · +'+gained+' health':''),1300)
   },{distance:.61,reach:1.12})
  }
  if(b.fold)return begin('wipe',()=>b.fold(!b.folded),{distance:.59,reach:1.04})
  if(b.kind==='shelter'&&!single)return
  if(k==='glass')return begin(single?'wipe':'smash',()=>{
   if(!single&&vehicle.punchPane(b)){balance.social(false);updateStats()}
   respond()
  },{distance:.59,reach:.85})
  if(single&&(k==='bench'||k==='bollard')){
   if(k==='bench'){
    if(b.authored&&(p.x-b.x)*sin(b.seat)+(p.z-b.z)*cos(b.seat)<0)b.seat+=PI
    aim.x+=sin(b.seat)*.42;aim.z+=cos(b.seat)*.42
   }
   return begin('sit',()=>{if(!seat.sit(b,obstacles,room?[]:outside.people))notify('Seat occupied',900)},{distance:.42})
  }
  if(k==='bench')return begin('kick',()=>{
   if(b.knock)b.knock(-normal.x*4,-normal.z*4)
   const bits=splitWood(room?.scene||outside.scene,b)
   if(bits){if(b.creatorId)b.split=bits;broken.push(bits)}
   if(!room)respond()
   balance.social(false);updateStats()
  },{distance:.92,reach:1.16})
  if(k==='tree')return begin(single?'apple':'branch',()=>{
   respond()
   if(single)heal(b)
   else{
    if(!balance.equipped){
     const branch=props.branch()
     if(!balance.equipBranch(branch)){props.discard(branch);return notify('Make room to swap equipment',1100)}
    }
    balance.social(false);updateStats()
   }
  },{distance:.57})
  if(b.kind==='sign'&&!single)return tag(b,obstacles)
  if(k==='pole'&&single){
   const angle=atan2(p.x-b.x,p.z-b.z),r=.61
   const canTurn=Array.from({length:24},(_,i)=>angle+i*PI/12).every(a=>{
    const x=b.x+r*sin(a),z=b.z+r*cos(a)
    return clear(x,z,b)&&safe(x,z)
   })
   if(!canTurn&&b.creatorId)return notify('No room to swing',900)
   return begin('spin',respond,{distance:r,reach:.81,orbit:canTurn?b:null})
  }
  if(k==='pole'||k==='bollard'){
   const choices=nearby(b)
   // A named action must cancel if the guest has moved. Never substitute
   // another passer-by. All other posts keep their existing behaviour.
   const npc=focus.guest?choices.find(p=>p===focus.guest):choices[Math.floor(Math.random()*choices.length)]
   if(focus.guest&&!npc)return
   if(!npc)return notify('A bystander must be within 3 m',1100)
   const angle=atan2(npc.x-b.x,npc.z-b.z)
   const end={x:b.x+sin(angle)*.49,z:b.z+cos(angle)*.49}
   if(!clear(end.x,end.z,b)||!safe(end.x,end.z))return notify('No room on this side',900)
   // Reserve a second lane beside the bystander, from wrist grip to contact.
   const yaw=angle+PI,dx=cos(yaw),dz=-sin(yaw)
   for(const side of [1,-1].sort((a,c)=>(c-a)*((p.x-npc.x)*dx+(p.z-npc.z)*dz))){
    const offset={x:side*.65*dx-.18*sin(yaw),z:side*.65*dz-.18*cos(yaw)}
    const clearLane=Array.from({length:12},(_,i)=>i/11).every(k=>{
     const x=npc.x+(end.x-npc.x)*k+offset.x,z=npc.z+(end.z-npc.z)*k+offset.z
     return clear(x,z,b)&&safe(x,z)
    })
    if(!clearLane)continue
    if(gesture.start('slam',{x:npc.x+offset.x,z:npc.z+offset.z,y:b.h||1.52},obstacles,
      ()=>{respond();reactions.collide(npc)},{npc,end,viewTarget:b,distance:0,reach:.19,offset,side,yaw}))return
   }
   notify('Approach the bystander from the side',1100)
  }
  if(k==='rail'){
    if(b.w>b.d)aim.x+=T.MathUtils.clamp(p.x-b.x,-b.w/2,b.w/2)
    else aim.z+=T.MathUtils.clamp(p.z-b.z,-b.d/2,b.d/2)
    point.set(aim.x,aim.y,aim.z)
  }
  // A small enamel plate gives open racks a real backing for the marker.
  if(!b.plate){
    const horizontal=b.w>b.d
    const width=Math.min(.74,Math.max(.32,b.w,b.d))
    const y=Math.min(1.3,Math.max(.25,(b.h||1)-.14))
    const nx=horizontal?0:Math.sign(p.x-b.x)||1,nz=horizontal?Math.sign(p.z-b.z)||1:0
    const x=aim.x+nx*(b.w/2+.015),z=aim.z+nz*(b.d/2+.015)
    const plate=new T.Mesh(new T.BoxGeometry(width,.24,.02),new T.MeshStandardMaterial({color:0xb0c8b7}))
    plate.position.set(x,y,z);plate.rotation.y=Math.atan2(nx,nz)
    const host=room?.scene||outside.scene
    host.add(plate)
    const face={x,z,signY:y,normal:new T.Vector3(nx,0,nz),inkOffset:.012,inkWidth:width*.94,inkHeight:.22}
    const ink=inkSurface(host,face)
    b.plate={plate,ink}
    b.plateEffect={update(){plate.visible=!b.broken;face.broken=b.broken;ink.update()},reset(){
      ink.reset();plate.removeFromParent();plate.geometry.dispose();plate.material.dispose();delete b.plate;delete b.plateEffect
    }}
    broken.push(b.plateEffect)
  }
  const {plate,ink}=b.plate
  if(single)return begin('wipe',()=>{ink.reset();plate.material.color.setHex(0x83eac3);respond()},{distance:.65,reach:1.5})
  const stroke=ink.stroke(p)
  if(!gesture.start('tag',stroke.center,obstacles,()=>{balance.social(false);updateStats()},{distance:.49,reach:1.5,ink:stroke}))
    notify('Move closer to the plate',950)
 }
 function release(b){
  b.releaseCuts?.()
  for(const effect of [b.tag,b.split,b.plateEffect]){
   const i=broken.indexOf(effect)
   if(i>=0){broken.splice(i,1);effect.reset()}
  }
 }
 return {actions,act,release,update(dt){for(const b of broken)b.update(dt)},reset(){for(const b of broken)b.reset();broken.length=walls.length=0}}
}
