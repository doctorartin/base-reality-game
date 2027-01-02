// Four lazily cached stalls. All geometry is made here or fetched by a
// native model ID. One active vendor, an instanced timber/metal fit-out,
// readable in-world price tickets and one exact mesh per display.
import * as T from 'three'
import {actor,pose} from '../people.js'
import {cap,sling} from '../malmo/stall-art.js'
import {fieldPose} from '../central/field-motion.js'
import {expressionPose,observe} from '../human/state.js'
import {equipmentModel} from '../keepsakes.js'
import {SHOPS,GOODS} from './catalog.js'
import {spacing} from './counter-plan.js'

const cube=new T.BoxGeometry(1,1,1),finish=new T.MeshLambertMaterial()
// No invented trading names on unverified streets. The neutral icons
// are drawn here so they don't depend on mobile emoji or font coverage.
function pictogram(c,kind){
  c.save();c.translate(256,48)
  c.strokeStyle=c.fillStyle;c.lineWidth=7;c.lineCap='round';c.lineJoin='round'
  const line=(...points)=>{
    c.beginPath()
    for(const p of points)c.lineTo(...p)
    c.stroke()
  }
  if(kind==='cafe'){
    line([-39,-10],[-31,19],[-23,25],[14,25],[22,-10],[-39,-10])
    line([22,-7],[36,-7],[36,3],[18,12])
    for(const x of [-18,0])line([x,-34],[x+3,-29],[x,-23])
  }else if(kind==='equipment'){
    line([-33,27],[15,-21]);line([3,-32],[25,-10])
    line([-12,-25],[30,25],[22,32],[5,13])
  }else if(kind==='sports'){
    line([-42,25],[-12,-27],[6,4],[20,-16],[44,25],[-42,25])
    line([-26,-2],[-18,1],[-9,-5],[0,-1])
  }else{
    line([-27,-28],[27,-28],[27,4],[18,18],[0,31],[-18,18],[-27,4],[-27,-28])
    line([0,-14],[0,11]);line([-12,-2],[12,-2])
  }
  c.restore()
}
function letter(canvas,text,ink,paper,kind){
  const c=canvas.getContext('2d')
  c.fillStyle=paper;c.fillRect(0,0,512,96)
  c.fillStyle=ink;c.fillRect(3,3,506,2);c.fillRect(3,91,506,2)
  c.font='700 '+(text.length>13?47:54)+'px system-ui, sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  if(text)c.fillText(text,256,49,480)
  else pictogram(c,kind)
}
function nameplate(text,ink,paper,w,h,kind){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=96
  letter(canvas,text,ink,paper,kind)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}))
  // Reletter the shared surface only when a different locale needs it.
  if(kind)mesh.titleFor=title=>{
    if(title===text)return
    text=title
    letter(canvas,text,ink,paper,kind)
    map.needsUpdate=true
  }
  return mesh
}
function block(where,x,y,z,w,h,d,color,angle=0){
  const g=new T.Mesh(cube,new T.MeshLambertMaterial({color}))
  g.position.set(x,y,z);g.scale.set(w,h,d);g.rotation.y=angle
  where.add(g)
  return g
}
function special(id){
  const g=new T.Group()
  if(id==='coffee'){
    const m=new T.Mesh(new T.CylinderGeometry(.076,.056,.182,18),new T.MeshLambertMaterial({color:0xefdbbd}))
    m.position.y=.095;g.add(m)
    for(const [r,h,y,c] of [[.078,.024,.185,0x35312d],[.071,.073,.102,0x8c4a2d]]){
      const o=new T.Mesh(new T.CylinderGeometry(r,r-.006,h,18),new T.MeshLambertMaterial({color:c}))
      o.position.y=y;g.add(o)
    }
  }else if(id==='food'){
    const plate=new T.Mesh(new T.CylinderGeometry(.19,.168,.026,22),new T.MeshLambertMaterial({color:0xfcfaf0}))
    g.add(plate)
    for(let i=0;i<5;i++)block(g,0,.03+i*.021,0,.217,.022,.18,[0xae5e29,0x5d7927,0xfbc64f,0xd97550,0xe6a45e][i],i*.067)
    for(let i=-1;i<2;i++)block(g,i*.05,.122,0,.013,.003,.149,0x97512c,.22)
  }else{
    const ink=0x2d3e43
    block(g,0,.25,0,.45,.43,.134,ink)
    block(g,0,.27,.078,.33,.32,.052,0x42545a)
    for(const x of [-.141,.141])block(g,x,.48,0,.098,.19,.114,ink)
    for(const x of [-.126,0,.126])block(g,x,.17,.12,.102,.136,.07,0x223238)
    for(let i=0;i<3;i++)block(g,0,.292+i*.05,.106,.29,.015,.013,0x273337)
  }
  return g
}
function display(id){
  const mesh=GOODS[id].slot?equipmentModel(id):special(id)
  // Fit the supplied geometry above the display foot. Keep tall tools
  // on their side so the counter is readable at the player's eye level.
  let bounds=new T.Box3().setFromObject(mesh),v=bounds.getSize(new T.Vector3())
  if(v.z>v.x&&v.z>v.y)mesh.rotateY(Math.PI/2)
  if(v.y>.75)mesh.rotateZ(Math.PI/2)
  bounds.setFromObject(mesh);bounds.getSize(v)
  const size=Math.min(1.13,.97/v.x,.56/v.z,(SHOPS.arms.stock.includes(id)?.42:.66)/v.y)
  mesh.scale.multiplyScalar(size)
  const center=bounds.getCenter(new T.Vector3()).multiplyScalar(size)
  mesh.position.set(-center.x,-bounds.min.y*size,-center.z)
  const tray=new T.Group()
  tray.add(mesh)
  return tray
}
function fittings(plan){
  const {kind,span:w}=plan,style=SHOPS[kind],group=new T.Group()
  const kit=[],spruce=0xb17b50,dark=0x343839,linen=0xe6d6b7,ivory=0xffeed4
  const add=(...args)=>kit.push(args)
  add(0,.43,.04,w,.85,.66,style.color)
  add(0,.052,.04,w+.02,.11,.73,dark)
  add(0,.86,.04,w+.04,.078,.78,spruce)
  add(0,.811,.407,w,.038,.03,ivory)
  for(let n=0;n<Math.floor(w*6);n++)add(-w/2+.08+n/6,.39,.383,.098,.52,.034,spruce)
  add(0,1.22,-1.27,w,2.4,.09,dark)
  for(let i=0;i<12;i++)add(0,.25+i*.12,-1.201,w,.034,.06,0x4f5655)
  for(const x of [-w/2+.04,w/2-.04])add(x,1.22,-1.21,.074,2.42,.152,spruce)
  add(0,2.415,-1.11,w,.038,.33,linen)
  // Sealed stock stays behind the counter. Only displayed items are for sale.
  for(const dir of [-1,1])for(let n=0;n<2;n++){
    if(w<3)break
    const width=w*.5-.77,x=dir*(w*.5-.09-width/2),y=.68+n*.61
    add(x,y,-1.07,width,.05,.33,spruce)
    for(let k=0;k<Math.floor(width/.315);k++){
      const h=.214+(k%3)*.06
      add(x-width/2+.17+k*.315,y+.024+h/2,-1.06,.27,h,.245,k%2?linen:style.color)
      add(x-width/2+.17+k*.315,y+.024+h/2,-.932,.096,.06,.018,k%2?dark:ivory)
    }
  }
  const header=nameplate(plan.title.toUpperCase(),'#fff5dc',style.color,Math.min(w-.09,2.5),.44,kind)
  header.position.set(0,2.107,-1.175);group.add(header)
  const items=plan.items.map(({id,offset:x})=>{
    const mesh=display(id);mesh.position.set(x,.941,.078);group.add(mesh)
    const plate=nameplate('$'+GOODS[id].price,'#192f2c','#f5eace',spacing-.086,.196)
    plate.position.set(x,.703,.422);group.add(plate)
    add(x,.915,.067,spacing-.085,.037,.58,0x282e2d)
    return {mesh,plate}
  })
  if(kind==='arms'){
    // A continuous locked steel showcase with open sight lines over it.
    // These parts share the existing single instanced draw.
    const wire=0x46525b,edge=0x273440
    add(0,.089,-.777,1.3,.178,.835,edge)
    for(const z of [-.282,.437]){
      for(const y of [.94,1.425])add(0,y,z,w,.049,.041,edge)
      for(let j=0;j<=plan.items.length*6;j++){
        const pillar=j%6===0
        add(-w/2+j*spacing/6,1.18,z,pillar?.031:.012,.49,pillar?.038:.012,pillar?edge:wire)
      }
    }
    for(const x of [-w/2,w/2]){
      for(let i=1;i<=3;i++)add(x,1.18,-.282+i*.18,.018,.49,.018,wire)
      add(x,1.425,.077,.049,.049,.76,edge)
    }
    for(let i=1;i<=5;i++)add(0,1.425,-.282+i*.12,w,.016,.016,wire)
    add(0,1.19,.47,.12,.16,.059,0xbb9344)
    add(0,1.2,.503,.023,.056,.014,edge)
  }
  const stack=new T.InstancedMesh(cube,finish,kit.length),tmp=new T.Object3D()
  for(const [i,[x,y,z,u,v,d,k]] of kit.entries()){
    tmp.position.set(x,y,z);tmp.scale.set(u,v,d);tmp.updateMatrix()
    stack.setMatrixAt(i,tmp.matrix);stack.setColorAt(i,new T.Color(k))
  }
  stack.receiveShadow=true
  group.add(stack)
  const face=actor(group,{arms:13,cafe:6,sports:10,equipment:8}[kind],0,-.728,0)
  face.staff=true
  if(kind==='arms'){
    face.g.removeFromParent()
    face.distant?.removeFromParent()
    const hat=cap()
    hat.position.set(0,.122,-.006);face.head.add(hat);sling(face)
  }
  face.g.name=kind+' · staff'
  return {group,items,face,header}
}
export function storefront(scene,player,guard){
  const counters=new Map(),plates=new Map()
  let current=null,shown=null,clock=0
  function enter(plan){
    if(plan===current)return
    guard.detach()
    if(shown)shown.group.removeFromParent()
    current=plan;shown=null
    if(!plan)return
    if(!counters.has(plan.kind))counters.set(plan.kind,fittings(plan))
    shown=counters.get(plan.kind)
    shown.header.titleFor(plan.title.toUpperCase())
    const {x,z,level}=plan.anchor
    shown.group.position.set(x,level,z);shown.group.rotation.y=plan.angle
    scene.add(shown.group)
    if(plan.kind==='arms')guard.bind(plan,shown.face)
    plan.items.forEach((v,i)=>{v.mesh=shown.items[i].mesh})
  }
  function tick(dt,plan,fronts){
    for(const mesh of plates.values())mesh.visible=false
    for(const {door,kind,title} of fronts){
      let key=kind,i=0
      while(plates.get(key)?.visible)key=kind+(++i)
      const text=title.toUpperCase()
      if(!plates.has(key)){
        const sign=nameplate(text,'#fff8df',SHOPS[kind].color,1.64,.302,kind)
        scene.add(sign);plates.set(key,sign)
      }
      const mesh=plates.get(key)
      mesh.titleFor(text)
      mesh.visible=true
      mesh.position.set(door.x+door.nx*.24,(door.height||2.45)+.29,door.z+door.nz*.24)
      mesh.rotation.y=Math.atan2(door.nx,door.nz)
    }
    enter(plan)
    if(!shown)return
    for(const o of plan.items)o.mesh.position.y=.941+(o.lift||0)*(plan.kind==='arms'?.48:1)
    if(plan.kind==='arms')return
    const {face}=shown
    clock+=dt
    const u=player.x-plan.anchor.x,v=player.z-plan.anchor.z
    const look={x:u*plan.fz-v*plan.fx,z:u*plan.fx+v*plan.fz,
      g:player.g,swimming:player.swimming,level:player.level-plan.anchor.level}
    const distance=Math.hypot(look.x,look.z-face.z)
    face.t=clock
    face.angle=Math.atan2(look.x,look.z-face.z)*.36
    face.detail(distance>9,distance<13)
    observe(face,look,distance,dt,()=>look.z>-.3)
    pose(face);fieldPose(face,dt,distance<9);expressionPose(face,dt)
    face.limbs[1].arm.rotation.x-=.4+.12*Math.sin(clock*.85)
    face.limbs[1].elbow.rotation.x-=.53
  }
  return {tick,enter}
}
