import {painted} from './paint-texture.js'
import * as T from 'three'

// Read the actual roof surface once when leaving the lobby. Procedural
// parcels and the original landmarks share this code and retain their scale.
export function lookout(door,block,surface){
  if(door.slope&&!surface)return null
  const down=new T.Vector3(0,-1,0),ray=new T.Raycaster()
  block.updateWorldMatrix(true,true)
  const surfaces=[]
  block.traverseVisible(o=>{if(o.isMesh&&o.material.visible&&!o.userData.rule)surfaces.push(o)})
  // Test the highest visible surface, not a projected footprint through a pitched roof.
  const probe=(x,z,list)=>{
    ray.set(new T.Vector3(x,120,z),down)
    return ray.intersectObjects(list,false).find(h=>h.point.y>=2)
  }
  // Retain a clear flat landing when one exists. On a pitched-only
  // building require support across the crest and clearance at the hatch.
  let pitch
  for(const distance of [4.6,6.8,3.3,8.5]){
    const x=door.x-door.nx*distance,z=door.z-door.nz*distance
    const top=probe(x,z,surfaces)
    if(!top)continue
    if(surface&&!pitch){
      const h=surface.roofAt(x,z,top.point.y+.21)
      if(h>=2.3&&Math.abs(h-top.point.y)<.22&&surface.room(x,z,h+.055)&&
         [-.68,.68].every(u=>[-.68,.68].every(v=>surface.tread(x+u,z+v,h,1.25)!=null))){
        pitch={x,z,level:h+.055,pitched:true,yaw:Math.atan2(-door.nx,-door.nz),
          supports:(u,v)=>surface.tread(u,v,h,.55)!=null}
      }
    }
    if(door.slope||Math.abs(top.face.normal.y)<.99998)continue
    const level=top.point.y
    const triangles=[],g=top.object.geometry,m=top.object.matrixWorld
    const v=g.attributes.position
    const point=i=>new T.Vector3().fromBufferAttribute(v,g.index?g.index.getX(i):i).applyMatrix4(m)
    for(let i=0;i<(g.index?.count||v.count);i+=3){
      const a=point(i)
      if(Math.abs(a.y-level)>.045)continue
      const b=point(i+1),c=point(i+2)
      if(Math.abs(b.y-level)>.045||Math.abs(c.y-level)>.045)continue
      a.y=b.y=c.y=level
      triangles.push(new T.Triangle(a,b,c))
    }
    const p=new T.Vector3()
    const supports=(x,z)=>{p.set(x,level,z);return triangles.some(t=>t.containsPoint(p))}
    if(![-1.85,0,1.85].every(dx=>[-1.85,0,1.85].every(dz=>supports(x+dx,z+dz))))continue
    return {x,z,level:level+.055,yaw:Math.atan2(-door.nx,-door.nz),supports}
  }
  if(!pitch&&door.packageDoor&&surface){
    // Offset from architectural trim or a narrow corner until the whole
    // landing, including headroom, is on the exposed roof.
    for(const depth of [2.4,4,6,9,12])for(const side of [0,1.3,-1.3,2.6,-2.6,4,-4]){
      const x=door.x-door.nx*depth+door.nz*side,z=door.z-door.nz*depth-door.nx*side
      const h=surface.roofAt(x,z,66)+.055
      if(h<2.8||!surface.room(x,z,h))continue
      if(![-.77,.77].every(i=>[-.77,.77].every(j=>surface.tread(x+i,z+j,h,1.1)!=null)))continue
      return {x,z,level:h,pitched:true,yaw:Math.atan2(-door.nx,-door.nz),supports:(u,v)=>surface.tread(u,v,h,.55)!=null}
    }
  }
  return pitch||null
}
export function landingHealth(height,hp){
  return height<=3.55?Math.min(hp,10):0
}
export function landing(scene){
  const platform=new T.Mesh(new T.BoxGeometry(1.58,.075,1.58),new T.MeshLambertMaterial({color:0x57595a}))
  platform.name='Roof landing'
  platform.visible=false
  scene.add(platform)
  return {mesh:platform,focus(on){platform.material.emissive.setHex(on?0x16795c:0)},show(p){
    platform.visible=!!p
    if(p){platform.position.set(p.x,p.level-.044,p.z);platform.rotation.y=p.yaw}
  }}
}

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function furnishLobby(room){
  const parts=[]
  function part(x,y,z,w,h,d,color,angle=0){
    const geometry=new T.BoxGeometry(w,h,d).rotateX(angle).translate(x,y,z-3)
    const rgb=new T.Color(color)
    const tint=new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3)
    for(let i=0;i<tint.count;i++)tint.setXYZ(i,rgb.r,rgb.g,rgb.b)
    parts.push(geometry.setAttribute('color',tint))
  }
  const slate=0x30414d,brass=0xc99754
  part(-1.34,1.82,.13,2.1,3.64,.26,slate)
  for(let i=0;i<10;i++){
    const h=.172*(i+1),d=2.28-i*.21
    part(-1.34,h*.5,d,1.62,h,.22,0xc0ad9c)
    part(-1.34,h,d+.09,1.62,.023,.05,0x443d36)
    if(i%3===0)for(const side of [-.78,.78])
      part(-1.34+side,h+.42,d,.05,.86,.05,slate)
  }
  for(const side of [-.78,.78])part(-1.34+side,1.8,1.33,.06,.065,2.6,brass,.686)
  const cabin=new T.Group(),doors=[],indicator=[]
  room.scene.add(cabin)
  function box(x,y,z,w,h,d,c){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}))
    mesh.position.set(x,y,z);cabin.add(mesh);return mesh
  }
  box(1.34,1.39,-2.8,2,2.8,.12,0x405964)
  box(1.34,.04,-2.02,2,.08,1.64,0x606f74)
  box(1.34,2.71,-2.02,2,.16,1.64,slate)
  box(1.34,2.61,-2.02,1.48,.06,1.23,0xffedc8).material.emissive.setHex(0xffdfaa)
  for(let i=0;i<7;i++)indicator.push(box(.8+i*.18,2.71,-1.16,.128,.075,.075,0x514b44))
  box(1.34,.92,-2.68,1.83,.065,.09,brass)
  for(const s of [-1,1]){
    box(1.34+s*.95,1.32,-2,.12,2.64,1.58,slate)
    box(1.34+s*.85,1.32,-1.16,.085,2.64,.086,brass)
    doors.push(box(1.34+s*.406,1.30,-1.22,.81,2.60,.07,0x84989e))
  }
  box(2.25,1.14,-1.09,.08,.15,.058,0xffcb70)
  room.tagDoor=doors[0]
  room.lift=(open,travel)=>{
    doors.forEach((m,i)=>{
      m.scale.x=1-open*.94
      m.position.x=1.34+(i?1:-1)*(.406+open*.383)
    })
    indicator.forEach((m,i)=>m.material.emissive.setHex(i===Math.round(travel*6)?0xffc859:0))
    room.cabinHeight=cabin.position.y=travel*2.35
  }
  room.lift(0,0)
  room.scene.add(new T.Mesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true})))
  for(const g of parts)g.dispose()
  for(const [x,title] of [[-1.34,'TRAPPA  ↑'],[1.34,'HISS  ↑']]){
    const canvas=document.createElement('canvas')
    canvas.width=384;canvas.height=96
    const c=canvas.getContext('2d',{willReadFrequently:true})
    c.fillStyle='#153942';c.fillRect(0,0,384,96)
    c.fillStyle='#ffebb1';c.textAlign='center';c.font='bold 54px sans-serif';c.fillText(title,192,67)
    const map=painted(c)
    map.colorSpace=T.SRGBColorSpace
    const sign=new T.Mesh(new T.PlaneGeometry(1.76,.44),new T.MeshBasicMaterial({map}))
    sign.position.set(x,3.23,x>0?-1.13:-2.62)
    const parent=x>0?cabin:room.scene
    parent.add(sign)
  }
  const warning=new T.Group(),guides={}
  room.scene.add(warning)
  const tape=document.createElement('canvas')
  tape.width=512;tape.height=80
  const ctx=tape.getContext('2d')
  ctx.fillStyle='#ffda44';ctx.fillRect(0,0,512,80)
  ctx.fillStyle='#bb2c20'
  for(let x=-100;x<570;x+=66){
    ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+34,0);ctx.lineTo(x+84,80);ctx.lineTo(x+50,80);ctx.fill()
  }
  ctx.fillStyle='#321e19';ctx.fillRect(79,7,354,66)
  ctx.fillStyle='#fffbea';ctx.textAlign='center';ctx.font='bold 40px sans-serif';ctx.fillText('OUT OF ORDER',256,54)
  const stamp=painted(ctx);stamp.colorSpace=T.SRGBColorSpace
  for(const [key,x,z] of [['lift',1.34,-1.06],['stairs',-1.34,-.53]]){
    for(const dir of [-1,1]){
      const band=new T.Mesh(new T.PlaneGeometry(2.24,.35),new T.MeshBasicMaterial({map:stamp,side:T.DoubleSide}))
      band.rotation.z=dir*.41;band.position.set(x,1.34,z+dir*.01);warning.add(band)
    }
    const edge=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.91,2.52,.04)),new T.LineBasicMaterial({color:0x68ffcd}))
    edge.position.set(x,1.33,z);guides[key]=edge;room.scene.add(edge)
  }
  room.route=(active,mode)=>{
    warning.visible=!active
    for(const [id,m] of Object.entries(guides))m.visible=active&&mode===id
  }
  room.route(false,null)
  return room
}
