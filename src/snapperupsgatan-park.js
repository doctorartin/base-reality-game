// Bake each vehicle in its own local frame. Keep the remaining park in one batch.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {seeded,sign} from './snapperupsgatan-art.js'
import {streetCarLook} from './street-car-look.js'
import {foliageCamera,foliageShader} from './street.js'

function foliage(c,r){
  // Irregular sprays with space between leaves let the distant sky through.
  for(let i=0;i<184;i++){
    const a=r()*Math.PI*2,d=107*Math.sqrt(r())
    const x=128+Math.cos(a)*d,y=123+Math.sin(a)*d
    const l=23+15*r()+(120-y)*.072
    for(let j=0;j<60;j++){
      const dx=r()*36-18,dy=r()*32-16
      const tone=l+r()*12-(dx+dy)*.25
      c.fillStyle='hsl('+(73+r()*25)+' 36% '+tone+'%)'
      c.beginPath()
      c.ellipse(x+dx,y+dy,2+r()*5,1+r()*2,r()*Math.PI,0,Math.PI*2)
      c.fill()
    }
  }
}

export function park({world,texture,face,scene,block,hedgeLine,quad,localFleet}){
  const r=seeded(807)
  const root=new T.Group(),unitBox=new T.BoxGeometry()
  const loose=[]
  const up=new T.Vector3(0,1,0)
  function mesh(parent,geometry,color,x,y,z,w=1,h=1,d=1){
    const obj=new T.Object3D()
    obj.geometry=geometry
    obj.tint=color.isMaterial?color.color:new T.Color(color)
    obj.position.set(x,y,z)
    obj.scale.set(w,h,d)
    parent.add(obj)
    return obj
  }
  const box=(parent,color,x,y,z,w,h,d)=>mesh(parent,unitBox,color,x,y,z,w,h,d)
  function group(u,v,angle=0){
    const g=new T.Group()
    g.position.set(...world(u,v))
    g.rotation.y=-Math.atan2(15.7,-9.6)+angle
    root.add(g)
    return g
  }
  const tube=new T.CylinderGeometry(1,1,1,5)
  function rod(g,color,start,end,radius,tip=1){
    const a=new T.Vector3(...start),b=new T.Vector3(...end)
    const m=a.clone().lerp(b,.5)
    const obj=mesh(g,tip===1?tube:new T.CylinderGeometry(tip,1,1,7),color,...m.toArray(),radius,a.distanceTo(b),radius)
    obj.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
  }
  const shadow=texture(128,128,c=>{
    const grad=c.createRadialGradient(64,64,0,64,64,64)
    grad.addColorStop(0,'#100f0a93')
    grad.addColorStop(.58,'#11160c43')
    grad.addColorStop(1,'#11160c00')
    c.fillStyle=grad
    c.fillRect(0,0,128,128)
  })
  function shade(u,v,w,d){
    const blob=face('ground shade',[[u-w,v-d],[u+w,v-d],[u+w,v+d],[u-w,v+d]].map(p=>world(...p,.011)),
      shadow,quad,[0,1,0])
    blob.castShadow=false
    blob.material.transparent=true
    blob.material.depthWrite=false
  }
  const leaves=texture(256,256,foliage)
  function spray(u,v,h,w,height,angle){
    const du=w*Math.cos(angle)*.5,dv=w*Math.sin(angle)*.5
    const lean=(r()-.5)*w*.55
    const pt=(s,k)=>world(u+du*s+lean*k,v+dv*s+lean*k*.64,h+k*height*.5)
    const crown=face('leaf sprays',[pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1)],
      leaves,quad,[0,1,0])
    crown.material.alphaTest=.42
    crown.material.onBeforeRender=foliageCamera
    crown.material.onBeforeCompile=foliageShader
    crown.castShadow=false
    return crown.geometry
  }
  const turf=texture(128,128,c=>{
    c.fillStyle='#6a723e'
    c.fillRect(0,0,128,128)
  },71)
  face('park lawn',[world(-8.27,-6.8),world(10.16,-6.8),world(13.8,-33),world(-15,-33)],
    turf,[[0,0],[10,0],[10,13],[0,13]],[0,1,0])
  for(const [u,v,h] of [[-6.2,-9,12],[1.4,-10,14],[8.1,-8.8,11],[-2,-17,13],[9,-19,15],[-9,-23,12],[3,-27,16],[-13,-10,13],[-20,-8,10]]){
    const g=group(u,v)
    const bark=r()>.5?0x544337:0x635144
    const startAngle=r()*6.28
    rod(g,bark,[0,0,0],[.14,h*.47,0],h*.027,.61)
    for(let j=0;j<9;j++){
      const angle=j*2.4+startAngle+r()*.6
      const dx=Math.sin(angle),dz=Math.cos(angle)
      rod(g,bark,[dx*.65,0,dz*.65],[0,.72,0],.07,1.9)
      const start=[.1,h*(.19+j*.025+r()*.08),0],mid=[dx*1.28,h*(.33+j*.023+r()*.09),dz*1.28]
      rod(g,bark,start,mid,.156,.63)
      for(let k=0;k<2;k++){
        const d=h*(.14+r()*.12),y=h*(.5+j*.036+r()*.08)
        const end=[dx*d+k*.5,y,dz*d-k*.55]
        rod(g,bark,mid,end,.09,.24)
        for(let m=0;m<2;m++)spray(u+end[0],v-end[2],y+.73,h*.36,h*.34,m*1.57+angle)
      }
    }
    shade(u,v,7.8,8.8)
  }
  const shrubs=scene.userData.shrubs=[]
  function hedge(u,v,count,angle){
    for(let i=0;i<count;i++){
      const x=u+.56*i*Math.cos(angle),z=v+.56*i*Math.sin(angle)
      // Only the hedge touching the paved apron, never the backdrop.
      let entry
      if(angle===0&&x>=hedgeLine[0][0]&&x<=hedgeLine[1][0]){
        // At the fieldstone the avatar reaches across its low top from the
        // street side. No standing point exists between stone and hedge.
        const overStone=x>=8&&x<9
        const [px,,pz]=world(x,hedgeLine[0][1]+(overStone?1.26:.28))
        entry=[px,pz]
        shrubs.push(entry)
      }
      box(group(x,z,angle),0x344624,0,.64,0,.6,1.21,.75)
      const frontX=x-Math.sin(angle)*.4,frontZ=z+Math.cos(angle)*.4
      const sprays=[]
      for(let j=0;j<2;j++)sprays.push(spray(frontX,frontZ,.62+r()*.22,1.47,1.64,angle+(r()-.5)*.6))
      sprays.push(spray(x,z,1.13,1.45,1,angle+1.4))
      // Preserve the actual three cutout cards before the park is batched.
      if(entry)entry.push({geometry:mergeGeometries(sprays),map:leaves})
    }
    shade(u,v,2,1.8)
  }
  hedge(-8,-7.2,23,0)
  hedge(6.9,-7.2,6,0)
  hedge(9.7,-7.6,22,-1.47)

  hedge(-21,-4.2,23,-.2)
  hedge(4.8,-7.2,4,0)
  block(...hedgeLine,.07,1.48)
  const iron=0x38413d,metal=0x909394,rubber=0x202326,green=0x225444
  // Low protective bollards and a fieldstone at the edge of the planting.
  // Keep the original six-metre cross-section and its joins clear.
  for(const [u,v] of [[-6.2,-3.88],[5.56,-3.96],[7.62,-3.91]]){
    const g=group(u,v)
    loose.push([g,block([u,v],[u,v],.18,.87),'bollard'])
    rod(g,iron,[0,0,0],[0,.79,0],.088,.85)
    rod(g,metal,[0,.68,0],[0,.735,0],.082)
    mesh(g,new T.SphereGeometry(.079,8,5),iron,0,.79,0,1,.64,1)
    shade(u,v,.29,.28)
  }
  mesh(group(8.53,-5.77),new T.DodecahedronGeometry(1),0x858078,0,.14,0,.63,.51,.48)
  shade(8.53,-5.77,.87,.62)
  block([8.34,-5.77],[8.72,-5.77],.86,.65)
  const wheel=new T.TorusGeometry(.324,.024,5,20)
  const rim=new T.TorusGeometry(.302,.009,4,18)
  const finish=new T.MeshLambertMaterial({vertexColors:true})
  const contact=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false})
  function vehicle(g,bike=false){
    root.remove(g)
    const {x,z}=g.position,angle=g.rotation.y
    const lean=g.rotation.x
    g.position.set(0,0,0)
    g.rotation.set(0,0,0)
    const mesh=new T.Mesh(bake(g),finish)
    mesh.position.set(x,0,z)
    mesh.rotation.set(lean,angle,0,'YXZ')
    mesh.receiveShadow=true
    const footprint=new T.Mesh(new T.PlaneGeometry(bike?2.36:5.9,bike?.76:2.94),contact)
    footprint.rotation.x=-Math.PI/2
    footprint.position.y=.011
    mesh.add(footprint)
    const id='ebbas-'+(bike?'bike':'car')+'-'+localFleet.vehicles.length
    mesh.name=id
    const wall={x,z,h:bike?1.08:1.47}
    mesh.userData.vehicle={bike,proxy:wall}
    localFleet.vehicles.push({id,x,z,angle,bike,mesh,wall,seat:.91,dock:bike?localFleet.dock:null})
    scene.add(mesh)
  }
  function cycle(u,v,color,angle){
    const g=group(u,v,angle)
    g.rotation.x=.075
    for(const x of [-.54,.54]){
      mesh(g,wheel,rubber,x,.35,0)
      mesh(g,rim,metal,x,.35,0)
      for(let i=0;i<6;i++){
        const a=i*Math.PI/6,dx=Math.cos(a)*.302,dy=Math.sin(a)*.302
        rod(g,metal,[x-dx,.35-dy,0],[x+dx,.35+dy,0],.004)
      }
    }
    const fork=[.34,.85,0],crank=[-.04,.3,0],saddle=[-.19,.84,0],back=[-.54,.35,0]
    for(const [a,b] of [[saddle,crank],[back,crank],[back,saddle],[crank,fork],[saddle,fork],[fork,[.54,.35,0]]])
      rod(g,color,a,b,.021)
    rod(g,metal,fork,[.31,1.04,0],.016)
    rod(g,metal,[.31,1.04,-.26],[.31,1.04,.26],.018)
    for(const s of [-1,1])rod(g,rubber,[.31,1.04,s*.26],[.2,1.06,s*.26],.023)
    box(g,rubber,-.2,.88,0,.23,.062,.15)
    box(g,iron,-.53,.73,0,.39,.027,.16)
    box(g,0xb22722,-.74,.72,0,.045,.065,.07)
    vehicle(g,true)
  }
  for(let i=0;i<7;i++){
    const u=-3.6+i*1.03,v=-4.96,g=group(u,v,1.31)
    loose.push([g,block([u-.11,v-.4],[u+.11,v+.4],.065,.84),'rack'])
    for(const s of [-1,1])rod(g,metal,[s*.41,0,0],[s*.41,.81,0],.024)
    rod(g,metal,[-.41,.81,0],[.41,.81,0],.024)
    if(i!==2)cycle(u+.16,v+r()*.41,[0x923a33,0x2e4855,0,0xd3cbb4,0x272934,0x547270,0x101719][i],1.15+r()*.24)
  }
  const bins=scene.userData.searchBins=[]
  for(const u of [-4.8,4.88]){
    const g=group(u,-4.55,.14)
    const wall=block([u,-4.55],[u,-4.55],.77,1.1)
    loose.push([g,wall,'bin'])
    box(g,green,0,.53,0,.62,.91,.67)
    box(g,0x173e33,0,1,0,.69,.095,.74)
    box(g,green,0,1.06,.02,.56,.044,.52)
    for(const s of [-1,1]){
      rod(g,rubber,[s*.27,.13,.24],[s*.35,.13,.24],.115)
      box(g,0x366c58,s*.25,.54,-.34,.024,.76,.036)
    }
    box(g,0xcdcebc,0,.81,-.34,.19,.082,.014)
    shade(u,-4.55,.8,.7)
    g.updateWorldMatrix(true,true)
    const geometry=mergeGeometries(g.children.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld)))
    // The street-side stance clears the end bicycle on a diagonal approach.
    const [x,,z]=world(u,-3.38)
    bins.push(Object.assign(wall[0],{kind:'bin',stance:{x,z},searchMask:{geometry}}))
  }
  // End of the walking zone, oriented toward the museum. Collision covers
  // both uprights where they touch the playable edge.
  const post=group(9.15,-2.7,Math.PI/2)
  for(const s of [-1,1]){
    rod(post,green,[s*.39,0,0],[s*.39,2.24,0],.035)
    const foot=[9.15,-2.7+s*.39]
    block(foot,foot,.12,2.26)
  }
  rod(post,green,[-.39,2.24,0],[.39,2.24,0],.035)
  face('zone ends',[world(9.15,-3.05,1.49),world(9.15,-2.35,1.49),
    world(9.15,-2.35,2.19),world(9.15,-3.05,2.19)],texture(128,128,sign),quad,[1,0,0])
  for(const [u,v,color,kind] of [[16,-9,0x8799a0,'ev'],[16.9,-15,0x553e39,'hatch'],[-16,5,0xaab3b6,'hatch']]){
    const along=u<0
    const g=group(u,v,along?-.17:-1.45)
    streetCarLook(g,{mesh,box},color,kind)
    vehicle(g)
  }
  for(const [u,v] of [[-7,-4],[-5.7,-4],[.6,-4.6],[5,-5.7],[7.8,-4.3],[10,-4.5]]){
    shade(u,v,2.4+r()*2,1.7+r()*2)
  }
  for(let i=0;i<48;i++){
    const u=r()*18-8,v=-2-r()*4.3
    shade(u,v,.2+r()*.9,.2+r()*.99)
  }
  function bake(root){
    root.updateMatrixWorld(true)
    const pieces=[]
    root.traverse(obj=>{
      if(!obj.geometry)return
      const g=obj.geometry.clone().applyMatrix4(obj.matrixWorld)
      g.deleteAttribute('uv')
      if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
      const rgb=new Float32Array(g.attributes.position.count*3)
      for(let i=0;i<rgb.length;i+=3)obj.tint.toArray(rgb,i)
      g.setAttribute('color',new T.BufferAttribute(rgb,3))
      pieces.push(g)
    })
    return mergeGeometries(pieces)
  }
  // Keep the park batched. Track precise ranges for a single hoop or
  // bin, including all its individual walking/collision slices.
  const ranges=new Map()
  let offset=0
  root.traverse(o=>{if(o.geometry){
    ranges.set(o,offset)
    offset+=o.geometry.attributes.position.count
  }})
  const props=new T.Mesh(bake(root),finish)
  for(const [g,members,kind] of loose){
    const attr=props.geometry.attributes.position,parts=[]
    g.traverse(o=>{if(o.geometry){
      const offset=ranges.get(o)
      parts.push({attr,offset,src:attr.array.slice(offset*3,(offset+o.geometry.attributes.position.count)*3)})
    }})
    for(const b of members)Object.assign(b,{kind,rack:kind==='rack',members,parts})
  }
  props.name='Snapperupsgatan park furniture'
  props.receiveShadow=true
  scene.add(props)
}
