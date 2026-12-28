import {unobstructed} from './motion.js'
import {shrubs} from './shrubs.js'
import {finds} from './arcade.js'
import {EQUIPMENT} from './play/catalog.js'
import {gearModel} from './play/gear-art.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// A single small deterministic brushed finish for the arcade silhouettes.
// No environment map, image request or additional pass on the phone.
let brushed
function patina(){
  if(brushed)return brushed
  const w=128,h=64,bytes=new Uint8Array(w*h*4)
  let seed=127
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let y=0;y<h;y++){
    let streak=random()
    for(let x=0;x<w;x++){
      const i=4*(y*w+x)
      streak=.93*streak+.07*random()
      const rim=Math.min(x,w-1-x,y,h-1-y)
      const tone=Math.min(255,131+streak*88+random()*54+(rim<2?49:0))
      bytes.set([tone,tone,tone,255],i)
    }
  }
  for(let s=0;s<48;s++){
    const x=random()*w|0,y=random()*h|0,len=random()*19
    for(let k=0;k<len&&x+k<w;k++){
      const i=4*(y*w+x+k)
      bytes.fill(s%2?249:111,i,i+3)
    }
  }
  brushed=new T.DataTexture(bytes,w,h)
  brushed.generateMipmaps=true
  brushed.minFilter=T.LinearMipmapLinearFilter
  brushed.magFilter=T.LinearFilter
  brushed.needsUpdate=true
  return brushed
}

// One batched mesh per object. Everything lives in the scene for this run.
function model(name,parts,metal=false){
  const geometry=mergeGeometries(parts.map(([g,hex])=>{
    const tint=new T.Color(hex),n=g.attributes.position.count
    const color=new T.BufferAttribute(new Float32Array(n*3),3)
    for(let i=0;i<n;i++)color.setXYZ(i,tint.r,tint.g,tint.b)
    g.setAttribute('color',color)
    return g
  }))
  const mesh=new T.Mesh(geometry,metal
    ? new T.MeshPhongMaterial({vertexColors:true,map:patina(),specular:0x515b67,shininess:33})
    : new T.MeshLambertMaterial({vertexColors:true}))
  mesh.name=name
  return mesh
}
const round=(a,b,c)=>new T.SphereGeometry(1,12,8).scale(a,b,c)
const box=(...dims)=>new T.BoxGeometry(...dims)
const loop=(r,d)=>new T.TorusGeometry(r,d,6,18)
const gold=0xffc552,teal=0x20d9cb,ink=0x3b2772
// Chamfered, vertex-tinted arcade shells. A light ridge, dark underside and
// narrow worn edges keep the silhouettes readable without another material.
const rubber=0x1e1e1d,slate=0x303438,steel=0x4f5659,wear=0x858783
const walnut=0x794128, sapwood=0x9a5832, umber=0x452a1e, enamel=0x555441
function shell(w,h,start,end,y,paint,taper=1){
  const g=new T.CylinderGeometry(taper,1,end-start,8,1,false,Math.PI/8)
  return [g.rotateX(Math.PI/2).scale(.54*w,.54*h,1).translate(0,y,(start+end)/2),paint]
}
const panel=(w,h,d,x,y,z,c,angle=0)=>[box(w,h,d).rotateX(angle).translate(x,y,z),c]
// Two-dimensional art contours across the side of each solid game prop.
// A narrow bevel catches scene light. Faces carry natural colour variation.
function silhouette(w,outline,c){
  const shape=new T.Shape(outline.map(([z,y])=>new T.Vector2(-z,y)))
  const g=new T.ExtrudeGeometry(shape,{depth:w,bevelThickness:.004,
    bevelSize:.003,bevelSegments:1,steps:1})
  g.translate(0,0,-w/2).rotateY(Math.PI/2)
  g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++){
    const p=g.attributes.position
    uv.setXY(i,.48+p.getZ(i)*.56,.53+p.getY(i)*1.6)
  }
  return [g,c]
}
function vintage(){
  return [
    silhouette(.049,[[-.093,.037],[-.027,.023],[-.01,-.007],[-.061,-.144],[-.143,-.132]],rubber),
    silhouette(.055,[[-.086,.014],[-.035,.007],[-.074,-.126],[-.13,-.116]],walnut),
    ...[-1,1].flatMap(side=>[0,1].map(i=>panel(.005,.008,.008,side*.032,-.014-i*.076,-.07-i*.026,steel))),
  ]
}
// Pigment and wear on the side faces. Each decal adds two triangles to
// the existing mesh, with the same material and the same texture.
function mark(side,x,y,z,w,h,color,angle=0){
  return [new T.PlaneGeometry(w,h).rotateZ(angle).rotateY(side*Math.PI/2)
    .translate(side*x,y,z),color]
}
// Bake the optic and alternate finish into the existing draw.
function festivalShell(vista,parts){
  if(!vista)return model('Quay rifle',parts,true)
  const brass=0xf5ae43,violet=0x6a34af
  for(const part of parts){
    if(part[1]===walnut)part[1]=violet
    else if(part[1]===sapwood||part[1]===wear)part[1]=brass
    else if(part[1]===slate)part[1]=0x392655
  }
  // A low-profile optic stays attached to the rail. The only sight
  // overlay is the full-screen reticle while the lens is actually open.
  parts.push(panel(.034,.064,.092,0,.137,.015,rubber),
    shell(.078,.078,-.12,.18,.18,slate),
    shell(.094,.094,.12,.19,.18,rubber),
    shell(.063,.063,-.123,-.119,.18,0x325162))
  return model('Vista',parts,true)
}
function art(id){
  if(id==='bat')return model('Arcade bat',[
    [round(.067,.067,.27).translate(0,0,.13),0xff8751],
    [round(.036,.036,.19).translate(0,0,-.17),ink],
    [round(.055,.055,.036).translate(0,0,-.34),teal],
    [loop(.061,.012).translate(0,0,.19),gold],
    [loop(.061,.012).translate(0,0,.14),gold]
  ])
  if(id==='burst'||id==='vista')return festivalShell(id==='vista',[
    ...vintage(),
    silhouette(.064,[[-.47,.069],[-.24,.071],[-.15,.095],[-.127,.016],[-.227,.013],[-.436,-.062],[-.473,-.06]],walnut),
    panel(.081,.139,.016,0,.005,-.47,rubber),
    panel(.073,.092,.331,0,.058,-.024,slate),
    shell(.071,.064,-.176,.138,.101,steel),
    panel(.045,.018,.11,0,.132,.066,slate),
    silhouette(.061,[[.061,.026],[.126,.024],[.137,-.047],[.184,-.126],[.116,-.148],[.078,-.069]],slate),
    shell(.042,.044,.123,.583,.086,slate),
    shell(.046,.045,.528,.59,.086,rubber),
    panel(.026,.05,.024,0,.115,.485,slate),
    silhouette(.073,[[.146,.035],[.158,.085],[.353,.083],[.361,.054],[.324,.026],[.17,.019]],sapwood),
    shell(.066,.056,.165,.33,.111,walnut),
    ...[-1,1].flatMap(s=>[
      panel(.008,.04,.143,s*.039,.063,-.067,steel),
      panel(.006,.006,.136,s*.043,.063,-.067,slate),
      mark(s,.037,.036,-.32,.186,.004,umber,s*.018),
      mark(s,.037,.025,-.361,.115,.002,sapwood,-s*.032),
      mark(s,.037,.011,-.399,.079,.002,umber,s*.052),
      mark(s,.039,.096,-.029,.208,.002,wear),
      mark(s,.04,.034,.052,.043,.005,steel),
      ...[0,1,2].map(i=>mark(s,.044,.074,-.105+i*.011,.005,.009,wear)),
      ...[0,1,2,3].map(i=>mark(s,.04,.047,.184+i*.039,.027,.003,walnut)),
      ...[0,1,2].map(i=>mark(s,.038,.049,-.132+i*.091,.007,.007,wear)),
      ...(id==='vista'?[]:[0,1,2]).map(i=>panel(.004,.09,.006,s*.035,-.054,.092+i*.014,rubber,-.32)),
      ...[0,1,2].map(i=>panel(.005,.011,.029,s*.041,.076,.187+i*.056,umber))
    ])
  ])
  if(id==='puff')return model('Harbour launcher',[
    ...vintage(),
    shell(.112,.112,-.639,.439,.075,slate),
    shell(.17,.17,-.71,-.616,.075,steel,.66),
    shell(.179,.179,-.73,-.704,.075,rubber),
    shell(.125,.125,-.545,-.162,.075,walnut),
    shell(.129,.129,-.512,-.493,.075,slate),
    shell(.129,.129,-.224,-.205,.075,slate),
    shell(.126,.126,-.094,.045,.075,steel),
    panel(.062,.041,.218,0,.012,.013,slate),
    panel(.035,.045,.068,0,.14,-.066,rubber),
    panel(.03,.065,.028,0,.15,.198,steel),
    silhouette(.049,[[.172,.028],[.249,.032],[.232,-.091],[.18,-.104]],umber),
    shell(.122,.122,.302,.35,.075,steel),
    shell(.099,.099,.399,.498,.075,rubber),
    shell(.096,.096,.48,.573,.075,enamel,2.02),
    shell(.194,.194,.573,.664,.075,enamel),
    shell(.198,.198,.62,.635,.075,slate),
    shell(.194,.194,.664,.894,.075,enamel,.16),
    shell(.032,.032,.894,.918,.075,steel,.75)
  ],true)
  if(id==='pop'){
    const prop=model('Sund pistol',[
      ...vintage(),
      silhouette(.051,[[-.109,.046],[-.067,.07],[.16,.071],[.163,.03],[.067,.023],[.042,-.018],[-.009,-.02],[-.033,.016],[-.106,.02]],slate),
      panel(.065,.055,.301,0,.084,.043,steel),
      shell(.056,.05,-.101,.193,.103,slate),
      panel(.046,.012,.026,0,.134,-.081,rubber),
      panel(.014,.014,.021,0,.133,.178,rubber),
      ...[-1,1].flatMap(s=>[
        panel(.004,.005,.264,s*.033,.064,.043,wear),
        panel(.006,.023,.079,s*.034,.091,.054,slate),
        ...Array.from({length:6},(_,i)=>panel(.005,.039,.005,s*.033,.084,-.086+i*.011,rubber,.27))
      ])
    ],true)
    const g=prop.geometry,points=g.attributes.position
    for(let i=0;i<points.count;i++){
      const y=points.getY(i),z=points.getZ(i)
      points.setXYZ(i,points.getX(i)*.84,y>0?y*.72:y,z>0?z*.72:z*.94)
    }
    g.computeVertexNormals()
    return prop
  }
  return model('Wallet',[
    [box(.36,.112,.25),0xa33919],[box(.34,.032,.24).translate(0,0,-.03),0xfff2c4],
    [box(.39,.026,.105).translate(0,.055,0),0x712516],
    [round(.033,.015,.032).translate(.13,.07,0),gold]
  ])
}
// A finish on the existing arcade item. Use its normal equip, drop,
// pickup, fire, karma and reset paths. Stock cannot spawn free on reset.
export function goldFinish(){
  const mesh=art('pop'),c=mesh.geometry.attributes.color
  for(let i=0;i<c.count;i++){
    const r=c.getX(i)
    if(r<.024)continue
    const l=Math.min(1,.52+2.84*r)
    c.setXYZ(i,l,.541*l,.073*l)
  }
  mesh.material.specular.setHex(0xf5bd50)
  mesh.material.shininess=49
  mesh.name='Golden handgun'
  return mesh
}
const molds=new Map()
export function equipmentModel(id){
  if(!Object.hasOwn(EQUIPMENT,id))throw new TypeError('Unknown equipment ID')
  if(!['pop','burst','vista','puff','bat'].includes(id))return gearModel(id)
  if(!molds.has(id))molds.set(id,art(id))
  const mesh=molds.get(id).clone(false)
  mesh.material=mesh.material.clone()
  return mesh
}
// A streamed walker can lend its rig to several routes. Use the home of
// the current route (or patrol fixture), never the order streets loaded in.
function pocketSeed(p){
  const at=p.fixture||p.home||p
  const x=at.x??at[0],z=at.z??at[1]
  let seed=Math.imul(Math.round(x*100),73856093)+Math.imul(Math.round(z*100),19349663)
  seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
  return (seed^(seed>>>16))>>>0
}
export function keepsakes(scene,player,balance,people,boxes,walkable=()=>true,paid=()=>false){
  const wallets=art('wallet'),items=[],receipts=new Set()
  let emptied=new WeakSet()
  // Keep the original numbered receipts and the two authored equipment drops.
  const legacy=new Map(people.map((p,i)=>[p,i+1]))
  const identity=p=>p.southRoute||p.stockRoute||p.fixture||(legacy.has(p)?p:p.home||p)
  function pocket(owner,punch){
    const number=legacy.get(owner)
    if(!number&&!punch)return
    const seed=pocketSeed(owner),ownerId=number||'street:'+seed
    if(emptied.has(identity(owner)))return
    const roll=seed%100
    let id=number===1?'pop':number===2?'bat':'wallet'
    if(!number&&!owner.armsDealer){
      if(owner.armed)id='pop'
      else if(roll<10)id='bottle'
      else if(roll<14)id='bat'
    }
    // Returning profiles should never get an empty wallet or a second payout.
    if(id==='wallet'&&(receipts.has(ownerId)||paid('owner:'+ownerId)))id='bottle'
    return {id,owner,ownerId}
  }
  for(const [id,x,z] of finds){
    const mesh=equipmentModel(id)
    mesh.visible=false
    scene.add(mesh)
    items.push({id,x,z,home:{x,z,level:0},mesh,label:mesh.name,level:0,age:2,state:'ground',find:true})
  }
  function branch(){
    const wood=0x875639
    const mesh=model('Rowan branch',[
      [new T.CylinderGeometry(.036,.024,.91,9).rotateX(1.57),wood],
      [new T.CylinderGeometry(.011,.026,.29,7).rotateX(1.01).translate(0,.073,.27),wood],
      [round(.048,.019,.094).rotateX(.48).translate(.02,.155,.38),0x6a913b],
      [round(.037,.016,.063).rotateY(.7).translate(-.038,.14,.385),0x497134]
    ])
    mesh.visible=false
    const item={id:'bat',label:mesh.name,branch:true,find:true,state:'taken',claimed:true,mesh,age:0}
    items.push(item);scene.add(mesh);return item
  }
  let stock
  function marketItem(){
    if(!stock){
      const mesh=goldFinish()
      scene.add(mesh);mesh.visible=false
      stock={id:'pop',find:true,market:true,mesh,label:mesh.name,state:'stock',age:0}
      items.push(stock)
    }
    return stock
  }
  const leaves=shrubs(player,items,scene)
  const placements=new Map(),claimed=new Set()
  function make(id){
    if(!Object.hasOwn(EQUIPMENT,id))return null
    const mesh=equipmentModel(id)
    mesh.visible=false
    scene.add(mesh)
    const item={id,find:true,market:true,issued:true,mesh,label:EQUIPMENT[id].label,state:'stock',age:0}
    items.push(item)
    return item
  }
  function discard(item){
    const i=items.indexOf(item)
    if(i<0||balance.equipment===item||balance.small===item||balance.big===item)return false
    items.splice(i,1)
    item.state='spent';item.mesh.removeFromParent()
    if(item.branch)item.mesh.geometry.dispose()
    item.mesh.material.dispose()
    return true
  }
  function place({id,x,z,level=0,key}){
    if(!Object.hasOwn(EQUIPMENT,id)||![x,z,level].every(Number.isFinite))return ()=>{}
    const source='find:'+(key||[id,x,z,level].join(':'))
    if(placements.has(source))return ()=>{}
    const item=make(id)
    const home={x,z,level}
    Object.assign(item,{...home,home,source,issued:false,market:false,state:claimed.has(source)?'spent':'ground',age:2})
    placements.set(source,item)
    return ()=>{
      if(placements.get(source)!==item)return
      placements.delete(source)
      if(!item.claimed){discard(item);return}
      // A street can unload while its item is in hand or on another street.
      // Keep that one physical instance. Suppress its source until Reset.
      claimed.add(source)
      item.issued=true
    }
  }
  const burst=model('Impact flecks',Array.from({length:9},(_,i)=>[
    round(.034,.054,.03).translate(.18*Math.sin(i*4),.1*Math.cos(i*3),.18*Math.cos(i*4)),i%2?0xa3202b:0xc53735]))
  // Two temporary draws while pleading, attached to the actual face and wrist.
  const tears=new T.InstancedMesh(round(.028,.054,.023),new T.MeshBasicMaterial({color:0x50ceff}),6)
  tears.name='Plea tears'
  tears.frustumCulled=false
  const matrix=new T.Matrix4()
  const hand=model('Plea hand',[
    [round(.088,.085,.075),0xffffff],
    [round(.038,.099,.042).rotateZ(-.22).translate(.043,.105,0),0xffffff]
  ])
  hand.visible=tears.visible=false
  scene.add(burst,hand,tears)
  burst.visible=false
  let flash,time=0
  function reset(){
    claimed.clear();receipts.clear();emptied=new WeakSet()
    for(let i=items.length-1;i>=0;i--)if(items[i].issued||items[i].branch)discard(items[i])
    leaves.reset()
    time=0;burst.visible=hand.visible=tears.visible=false
    for(const item of items){
      item.mesh.visible=false
      scene.add(item.mesh)
      if(item.find)Object.assign(item,item.home)
      Object.assign(item,{state:item.market?'stock':item.find?'ground':'owned',claimed:false,walkBlocked:false,age:2,reveal:0})
    }
  }
  function drop(owner,held,punch=false){
    if(held){flash=owner;time=.26}
    const item=pocket(owner,punch)
    if(!item)return
    const a=Math.atan2(player.x-owner.x,player.z-owner.z)
    const land=(x,z,level=owner.level||0)=>{
      const mesh=item.id==='wallet'?wallets.clone():equipmentModel(item.id)
      if(item.id==='wallet')mesh.material=mesh.material.clone()
      mesh.visible=false
      scene.add(mesh)
      Object.assign(item,{x,z,level,mesh,label:mesh.name,state:'ground',age:0,issued:true,pocket:true})
      items.push(item)
      emptied.add(identity(owner))
      if(item.id==='wallet')receipts.add(item.ownerId)
      return item
    }
    // Prefer a clear spot toward the player. A punch already established a
    // reachable contact lane, even when every side is boxed in at a counter.
    for(const side of [.82,-.82,0,1.48,-1.48,2.16,-2.16,Math.PI]){
      const x=owner.x+Math.sin(a+side)*.68,z=owner.z+Math.cos(a+side)*.68
      if(boxes.some(b=>!b.broken&&Math.abs(b.x-x)<b.w/2+.23&&Math.abs(b.z-z)<b.d/2+.23))continue
      if(!unobstructed(owner,{x,z},boxes))continue
      if(punch&&(!walkable(x,z)||!unobstructed(player,{x,z},boxes)))continue
      return land(x,z)
    }
    if(punch)return land(player.x,player.z,player.level||0)
  }
  function reachable(item){
    return item.state==='ground'&&(!item.hatch||item.claimed)&&item.age>=.34&&
      Math.abs((player.level??0)-item.level)<=1&&Math.hypot(player.x-item.x,player.z-item.z)<=3
  }
  function closest(project=()=>0){
    let best=null,score=Infinity
    for(const item of items){
      if(!reachable(item))continue
      const value=project(item)
      if(Number.isFinite(value)&&value<score){best=item;score=value}
    }
    return best
  }
  // Sweep just the step the player actually took. A parked player, a warp
  // and a drop at the player's feet must never trigger a pickup.
  function crossed(x,z,clear,hatch){
    const dx=player.x-x,dz=player.z-z,length=dx*dx+dz*dz
    if(length<1e-8||length>1)return null
    let best=null,score=.68**2
    for(const item of items){
      if(item.state!=='ground'||item.age<.34||item.walkBlocked||
        Math.abs((player.level??0)-item.level)>.45||item.hatch&&!item.claimed&&item!==hatch)continue
      const u=item.x-x,v=item.z-z
      if(Math.abs(u)>1.7||Math.abs(v)>1.7)continue
      const t=Math.max(0,Math.min(1,(u*dx+v*dz)/length))
      const d=(u-t*dx)**2+(v-t*dz)**2
      if(d<score&&!balance.replaces(item)&&clear(item)){best=item;score=d}
    }
    return best
  }
  function update(dt,street,carry,partner,verdict,focus){
    tears.visible=street&&player.action==='plead'&&player.t>.18&&player.t<1.49
    if(tears.visible){
      player.trunk.updateWorldMatrix(true,false)
      for(let i=0;i<6;i++){
        const k=(player.t*2.6+Math.floor(i/2)/3)%1
        matrix.makeTranslation((i%2?1:-1)*(.061+.25*k),.66-.55*k*k,.126+.26*k)
        tears.setMatrixAt(i,matrix.premultiply(player.trunk.matrixWorld))
      }
      tears.instanceMatrix.needsUpdate=true
    }
    hand.visible=!!(street&&partner&&verdict)
    if(hand.visible){
      const wrist=partner.limbs[1].elbow
      wrist.updateWorldMatrix(true,false)
      hand.position.set(0,-.321,0).applyMatrix4(wrist.matrixWorld)
      hand.rotation.set(0,partner.angle,verdict>0?0:Math.PI)
      hand.material.color.setHex(partner.skin)
    }
    const t=balance.progress,bend=Math.sin(t*Math.PI)
    for(let i=items.length-1;i>=0;i--){
      const item=items[i],{mesh,id,x,z}=item
      // Retire finished and abandoned pickups without replenishing the owner.
      if(item.pocket&&item!==balance.item&&(item.state==='returned'||item.state==='spent'||
        item.state==='taken'&&id==='wallet'||item.state==='ground'&&!item.claimed&&item.age>60&&
        Math.hypot(player.x-x,player.z-z)>90)){
        discard(item);continue
      }
      if(item.walkBlocked&&Math.hypot(x-player.x,z-player.z)>1.15)item.walkBlocked=false
      if(item.state==='flight')continue // owned by the throw simulation
      const carried=item===balance.equipment||item===balance.small||item===balance.big&&!balance.loan
      const held=carried&&item===balance.equipment&&carry&&!['hug','plead'].includes(player.action)
      const posed=held&&player.festival?.active&&id===player.heldArcade
      const parent=carried?(!held||posed?player.trunk:player.limbs[0].elbow):scene
      if(mesh.parent!==parent)parent.add(mesh)
      mesh.visible=carried?player.g.visible&&!player.swimming:
        street&&item.state==='ground'&&Math.abs(x-player.x)<(item.find?17:55)&&Math.abs(z-player.z)<(item.find?17:55)
      if(!mesh.visible)continue
      if(carried)mesh.material.emissive.setHex(0)
      if(carried&&!held){
        const hip=item===balance.small
        mesh.scale.setScalar(hip?.81:.85)
        if(hip){
          mesh.position.set(.196,-.042,-.111)
          mesh.rotation.set(id==='pop'||id==='paintball'?1.31:.07,.17,.13)
        }else{
          mesh.position.set(.035,.248,id==='minigun'?-.32:-.226)
          mesh.rotation.set(id==='bow'?.08:-1.55,0,.52,'ZXY')
        }
        continue
      }
      if(held){
        if(posed){
          mesh.position.copy(player.festival.position)
          mesh.quaternion.copy(player.festival.quaternion)
        }else{
          mesh.position.set(-.075,-.36,id==='bat'?.22:.09)
          mesh.rotation.set(-.16,-.28,.24,'XYZ')
        }
        mesh.scale.setScalar(.92)
        continue
      }
      item.age+=dt
      const taking=balance.item===item
      const lift=taking?T.MathUtils.smoothstep(t,.19,.9):0
      const h=id==='wallet'?.07:id==='bat'?.078:id==='bottle'?.14:.1
      mesh.scale.setScalar(1-lift*.63)
      mesh.rotation.set(0,-.62,id==='pop'?Math.PI/2:0,'XYZ')
      mesh.position.set(x+(player.x-x)*lift,item.level+h+.73*(1-Math.min(1,item.age/.34)**2)+lift*.95,z+(player.z-z)*lift)
      if(item.hatch&&!item.claimed){
        // Show the side profile even when the approach is a narrow stair.
        // Do not rotate through the lid or lift a focused rifle out of view.
        mesh.material.emissive.setHex(0x302440)
        mesh.position.y+=(.78+.04*Math.sin(item.age*3))*(1-lift)
        mesh.rotation.set(-.21,item.yaw,.07,'YXZ')
      }else if(item.find){
        const pulse=Math.sin(item.age*3)
        item.reveal=T.MathUtils.damp(item.reveal||0,focus===item?1:0,9,dt)
        mesh.material.emissive.setHex(0x74818d).multiplyScalar(.032+.018*pulse)
        mesh.position.y+=((id==='bow'?.73:.38)+.06*pulse+(player.rooftop&&id==='vista'?.53:1.66)*(item.reveal||0))*(1-lift)
        mesh.rotation.set(.16,item.age*.83,.1)
      }
      // A committed wallet can finish through a flinch. Keep that
      // reaction intact rather than layering a crouch onto it.
      if(!taking||player.action==='ouch')continue
      player.g.rotation.y=Math.atan2(x-player.x,z-player.z)
      player.body.position.y-=.17*bend
      player.trunk.rotation.x+=.74*bend
      for(const l of player.limbs){l.arm.rotation.x-=.48*bend;l.knee.rotation.x+=1.03*bend;l.hip.rotation.x-=.5*bend}
    }
    time=Math.max(0,time-dt)
    burst.visible=street&&time>0
    if(burst.visible){
      burst.position.set(flash.x,.87+(flash.level||0)+time,flash.z)
      burst.scale.setScalar(1+(.26-time)*4)
    }
  }
  return {make,discard,place,branch,leaves,items,marketItem,drop,update,closest,reachable,crossed,reset}
}
