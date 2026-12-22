import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Powder-coated street basket, in metres. The shield faces +Z. One shared
// geometry per rigid part, with a separate rear hinge on every instance.
let prototype
function basket(){
 const enamel=0x20463f, trim=0x38625a, dark=0x122e2c, shade=0x0c1a19
 const zinc=0x96a6a0, paper=0xe6e2d6, brass=0xd6ac58
 const material=new T.MeshPhongMaterial({vertexColors:true,specular:0x202826,shininess:30})
 const parts=[]
 function paint(g,color){
  const c=new T.Color(color),n=g.attributes.position.count,cc=new Float32Array(3*n)
  for(let i=0;i<n;i++)c.toArray(cc,3*i)
  g.setAttribute('color',new T.BufferAttribute(cc,3))
  g.deleteAttribute('uv')
  parts.push(g)
 }
 function piece(name){
  const mesh=new T.Mesh(mergeGeometries(parts),material)
  parts.length=0
  mesh.name=name;mesh.receiveShadow=true
  return mesh
 }
 // Radius, height, finish on the next face. The profile returns down
 // the inside to leave a real opening below the weather hood.
 function profile(rows){
  for(let i=1;i<rows.length;i++){
   const [r,y,c]=rows[i-1],[u,v]=rows[i]
   const g=new T.LatheGeometry([new T.Vector2(r,y),new T.Vector2(u,v)],24)
   paint(g,c)
  }
 }
 function block(x,y,z,w,h,d,c,rot=0){
  paint(new T.BoxGeometry(w,h,d).rotateY(rot).translate(x,y,z),c)
 }
 const root=new T.Group()
 root.name='Malmö · Papperskorg'
 profile([
  [.0001,0,shade],[.205,0,dark],[.215,.024,dark],[.215,.073,shade],
  [.237,.078,trim],[.243,.092,dark],[.243,.111,enamel],[.239,.119,enamel],
  [.244,.678,dark],[.246,.683,dark],[.246,.701,zinc],[.25,.704,trim],
  [.25,.718,trim],[.243,.727,shade],[.224,.727,shade],[.219,.716,0x151d20],
  [.219,.69,0x0b1214],[.211,.395,0x070b0d],[.0001,.395]
 ])
 // Pressed ribs and dark seams on the access door.
 for(let k=1;k<16;k++){
  const a=k*Math.PI/8
  if(k===1||k===15)continue
  block(.24*Math.sin(a),.395,.24*Math.cos(a),.009,.544,.009,k===2||k===14?shade:0x2a4d47,a)
 }
 for(const s of [-1,1]){
  const x=s*.176
  block(x,.841,-.14,.043,.245,.039,dark)
  block(x,.841,-.119,.022,.205,.005,enamel)
  block(x,.93,-.175,.04,.044,.078,dark)
  paint(new T.CylinderGeometry(.017,.017,.058,10).rotateZ(Math.PI/2).translate(x,.944,-.208),zinc)
  for(const y of [.22,.562])block(s*.172,y,.171,.025,.048,.014,trim,s*Math.PI/4)
 }
 // Key barrel, inset rim and slot.
 for(const [r,z,c] of [[.024,.241,dark],[.015,.247,zinc]]){
  paint(new T.CylinderGeometry(r,r,.009,12).rotateX(Math.PI/2).translate(0,.633,z),c)
 }
 block(0,.633,.253,.004,.014,.003,shade)
 // Miniature enamel badge. A crowned griffin in profile, with a gold beak.
 // Use solid-colour shapes so no canvas or texture is needed on mobile.
 function badge(c,z,xy,scale=1){
  const pts=xy.map(([x,y])=>new T.Vector2(x*scale*.001,.472+y*scale*.001))
  const shape=new T.Shape(pts)
  if(scale>1){
   const back=new T.ExtrudeGeometry(shape,{depth:.021,bevelEnabled:false})
   back.setIndex(Array.from({length:back.attributes.position.count},(_,i)=>i))
   paint(back.translate(0,0,z-.021),c)
  }else paint(new T.ShapeGeometry(shape).translate(0,0,z),c)
 }
 const shield=[[-62,61],[62,61],[61,-8],[54,-33],[39,-50],[0,-72],[-39,-50],[-54,-33],[-61,-8]]
 badge(dark,.245,shield,1.08)
 badge(zinc,.247,shield)
 badge(paper,.249,shield,.91)
 badge(0xbc3231,.251,[[-32,17],[-12,26],[14,23],[30,35],[27,14],[42,4],[33,2],
  [46,-13],[33,-10],[40,-30],[23,-21],[21,-43],[4,-33],[-3,-51],[-8,-24],[-20,-33],
  [-15,-12],[-28,-5],[-5,1],[-13,11]])
 badge(brass,.253,[[-35,18],[-18,10],[-18,2],[-38,6],[-46,-1],[-45,11]])
 badge(brass,.253,[[-27,24],[-35,46],[-17,36],[-11,50],[-2,36],[12,45],[8,26]])
 badge(dark,.255,[[-16,18],[-6,16],[-13,12]])
 // Small municipal wordmark in cut vinyl, formed from planar strokes.
 const glyphs=[
  [[0,0],[0,1],[.4,.46],[.8,1],[.8,0]],
  [[0,0],[.4,1],[.8,0]],[[0,1],[0,0],[.75,0]],null,
  [[.16,0],[0,.2],[0,.8],[.16,1],[.63,1],[.8,.8],[.8,.2],[.63,0],[.16,0]]
 ]
 glyphs[3]=glyphs[0]
 glyphs.forEach((glyph,i)=>{
  const stroke=([x,y],[u,v])=>{
   const dx=u-x,dy=v-y
   paint(new T.PlaneGeometry(Math.hypot(dx,dy)*.028+.003,.0048)
    .rotateZ(Math.atan2(dy,dx)).translate(((x+u)/2-.4)*.028,.334+(y+v)*.014,.243)
    .rotateY((i-2)*.14),paper)
  }
  for(let j=1;j<glyph.length;j++)stroke(glyph[j-1],glyph[j])
  if(i===1)stroke([.13,.37],[.67,.37])
  if(i===4)for(const x of [.18,.62])stroke([x,1.2],[x+.075,1.2])
 })
 root.add(piece('Basket'))
 // A slightly rolled lip catches light over the dark shadow of the liner.
 profile([[.0001,.952,shade],[.253,.952,dark],[.27,.935,shade],[.275,.94,dark],
  [.275,.959,trim],[.271,.968,enamel],[.223,1.007,enamel],[.14,1.037,trim],
  [.055,1.05,trim],[.0001,1.05]])
 block(0,.939,.254,.126,.019,.026,dark)
 block(0,.937,.268,.108,.009,.006,zinc)
 const lid=new T.Group()
 lid.name='Lid';lid.position.set(0,.944,-.208)
 const hood=piece('Rain hood')
 hood.position.copy(lid.position).negate()
 lid.add(hood);root.add(lid)
 return root
}
export function litterBin(){
 prototype??=basket()
 return prototype.clone()
}
