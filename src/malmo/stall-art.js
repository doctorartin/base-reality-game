// Small sewn goods and equipment. All dimensions in metres. Clothing
// follows the existing torso, head-look, arm, elbow, thigh and knee joints.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {goldFinish} from '../keepsakes.js'

const {PI,sin,cos,min,max}=Math
const black=0x171b21,leather=0x262625,zip=0xe0b05a,cream=0xede8d6,moss=0x124b35,red=0xb52732
const part=(mesh,color)=>[mesh,color]
const slab=(x,y,z,w,h,d,c,tilt=0,rake=0)=>part(new T.BoxGeometry(w,h,d).rotateZ(tilt).rotateX(rake).translate(x,y,z),c)
const egg=(x,y,z,w,h,d,c)=>part(new T.SphereGeometry(1,16,10).scale(w,h,d).translate(x,y,z),c)
const seam=(x,y,z,u,v,t,r,c)=>{
  const a=new T.Vector3(x,y,z),d=new T.Vector3(u,v,t).sub(a)
  const g=new T.CylinderGeometry(r,r,d.length(),7)
  const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
  return part(g.applyQuaternion(rot).translate((x+u)/2,(y+v)/2,(z+t)/2),c)
}
function stitch(name,pieces){
  const joined=mergeGeometries(pieces.map(([g,color])=>{
    const tint=new T.Color(color)
    const rgb=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
    for(let i=0;i<rgb.count;i++)rgb.setXYZ(i,tint.r,tint.g,tint.b)
    g.setAttribute('color',rgb)
    return g
  }))
  const mesh=new T.Mesh(joined,new T.MeshLambertMaterial({vertexColors:true}))
  mesh.castShadow=mesh.receiveShadow=true
  mesh.name=name
  return mesh
}
function woven(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
let twill
function fabric(){
  return twill??=woven(768,320,(c,w,h)=>{
    c.fillStyle='#594332';c.fillRect(0,0,w,h)
    c.fillStyle='#ceb794'
    for(let j=0;j<20;j++)for(let i=0;i<32;i++){
      c.save()
      c.translate(i*24+(j%2)*12,j*16)
      c.rotate(.655)
      c.fillRect(-6,-6,12,12)
      c.restore()
    }
    c.font='800 16px Georgia, serif';c.textAlign='center'
    for(let j=0;j<8;j++)for(let i=0;i<16;i++){
      c.save()
      c.translate(i*48+(j%2)*24,j*40)
      c.fillStyle='#443125'
      c.beginPath();c.arc(0,0,15,0,PI*2);c.fill()
      c.fillStyle='#d5be9a';c.fillText('G',-5,5)
      c.rotate(PI);c.fillText('G',-5,5)
      c.restore()
    }
    c.fillStyle='#125034';c.fillRect(0,h-50,w,47)
    c.fillStyle='#ce2c30';c.fillRect(0,h-35,w,17)
    for(let i=0;i<6;i++){
      c.fillStyle='#271d1590';c.fillRect(w*i/6,0,2,h-50)
      c.fillStyle='#f6d39590';c.fillRect(w*i/6+3,0,1,h-50)
    }
  })
}
export function cap(){
  // Origin at the sweatband. The visor has a convex cross-section and
  // dark underside. The monogram is painted procedurally on the crown.
  const g=new T.SphereGeometry(1,36,14,0,PI*2,0,PI*.49)
  const q=g.attributes.position
  for(let i=0;i<q.count;i++){
    const y=q.getY(i),b=1+.14*y
    q.setXYZ(i,.105*q.getX(i)*b,.123*y-.004,.121*q.getZ(i)*b-.006)
  }
  g.computeVertexNormals()
  const dome=new T.Mesh(g,new T.MeshPhongMaterial({map:fabric(),shininess:6,specular:0x25231f}))
  dome.name='Gucci cap'
  const brim=new T.SphereGeometry(1,32,8)
  const p=brim.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setXYZ(i,x*.1,.004*p.getY(i)-.03*x*x-.013*z+.006,.069*z+.121)
  }
  brim.computeVertexNormals()
  const trims=[
    part(brim,0x211c1b),egg(0,.122,-.006,.011,.006,.011,leather),
    slab(0,.05,.112,.059,.028,.004,leather,0,-.076),
    slab(0,.059,.115,.049,.002,.001,zip),slab(0,.041,.117,.049,.002,.001,zip)
  ]
  for(const s of [-1,1]){
    const gg=new T.TorusGeometry(.0062,.0014,5,14,PI*1.67)
      .rotateZ(s>0?.521:PI+.521).translate(s*.005,.05,.116)
    trims.push(part(gg,zip))
  }
  dome.add(stitch('Curved visor and badge',trims))
  dome.castShadow=true
  return dome
}

export function sling(dealer){
  const pieces=[
    slab(-.064,.224,.151,.314,.044,.027,black,-.683),
    slab(-.122,.348,.123,.193,.046,.026,black,-.873),
    slab(-.149,.418,.063,.042,.062,.141,black,.095, .34),
    slab(.061,.155,.187,.246,.115,.068,black,-.218),
    slab(.058,.136,.217,.227,.072,.036,leather,-.216),
    slab(.054,.167,.236,.214,.005,.006,0xb58043,-.217),
    slab(.054,.147,.238,.063,.021,.005,0x191714,-.213),
    slab(.143,.132,.241,.006,.031,.006,zip,-.215),
    slab(-.055,.255,.164,.043,.053,.016,0x826b47,-.61),
    slab(-.055,.255,.172,.028,.04,.011,black,-.61),
    slab(-.003,.136,.239,.018,.062,.005,moss,-.218),
    slab(-.003,.136,.242,.007,.062,.003,red,-.218),
    slab(-.019,.302,-.146,.421,.042,.024,black,-.716),
    seam(.174,.121,.146,.167,.156,-.113,.016,black)
  ]
  for(const s of [-1,1])pieces.push(egg(.061+s*.11,.155-s*.023,.188,.034,.054,.034,black))
  dealer.trunk.add(stitch('Becknarväska · cross-body bag',pieces))
}
let placard
const board=(w,h)=>new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
  map:placard??=woven(1024,152,(c,w,h)=>{
    c.fillStyle='#0c332f';c.fillRect(0,0,w,h)
    c.lineWidth=4;c.strokeStyle='#e2b460';c.strokeRect(7,7,w-14,h-14)
    c.fillStyle='#faebc8';c.font='800 64px system-ui';c.textAlign='center';c.textBaseline='middle'
    c.fillText('S T O R T O R G E T',w/2,57,760)
    c.fillStyle='#d2b579';c.font='bold 34px system-ui';c.fillText('M A R K N A D',w/2,113)
    for(const x of [68,956]){
      c.save();c.translate(x,75);c.rotate(.7854);c.fillRect(-14,-14,28,28);c.restore()
    }
  })
}))
export function merchandise(){
  const p=[
    slab(0,.787,0,2.06,.049,.806,0xe1d8bc),
    slab(0,.753,0,2.061,.027,.811,0x495356),
    slab(0,.815,0,2.077,.018,.839,moss),
    slab(0,.674,.412,1.176,.298,.017,moss),
    slab(0,.515,.414,1.184,.021,.021,zip),
    slab(0,.838,.079,.497,.026,.354,0x49332b),
    slab(0,.857,.079,.469,.013,.323,0x2a2520),
    slab(-.641,.853,.021,.441,.061,.398,0xb9a894),
    slab(-.641,.89,.021,.457,.022,.408,0xcac0ac),
    slab(-.641,.92,.021,.431,.039,.398,0x96846f),
    slab(.612,.856,.027,.421,.064,.423,0x22252c),
    slab(.612,.919,.024,.432,.056,.406,0x161b22),
    slab(.612,.988,.029,.426,.072,.388,0x20232b),
    slab(.613,1.037,.117,.445,.024,.12,0x181b1e)
  ]
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const x=.826*s
      p.push(seam(x,.738,t*.246,x,.029,-t*.309,.024,0x9ca5a3),
        slab(x,.031,t*.309,.056,.057,.062,black),
        seam(x,.681,t*.242,s*.517,.326,t*.242,.012,0x5c655c))
    }
    p.push(seam(.826*s,.369,-.08,.826*s,.369,.073,.043,black))
    p.push(seam(.826*s,.734,.314,.826*s,.731,-.344,.017,0x55666a))
  }
  for(const y of [.975,1.002,1.029])p.push(slab(.609,y,.228,.416,.012,.011,cream))
  const table=stitch('Folding table',p)
  const sign=board(1.142,.177)
  sign.position.set(0,.669,.424)
  const display=cap()
  display.position.set(-.65,.954,.009);display.rotation.y=.27
  display.scale.setScalar(1.17)
  const prop=goldFinish()
  prop.rotation.set(0,1.27,PI*.5,'YXZ')
  prop.position.set(0,.907,.042);prop.scale.setScalar(1.17)
  table.add(sign,display,prop)
  return table
}

// Apply only to the player's existing high-detail cloth. Reuse its lighting,
// folds and joints, without extra garment draws, collision or cloth physics.
function warmupSuit(player){
  const shirt=player.trunk.children.find(o=>o.isMesh)
  const {color:c,position:v}=shirt.geometry.attributes
  const body=[]
  for(let i=0;i<c.count;i++){
    const r=c.getX(i),g=c.getY(i),b=c.getZ(i)
    if(v.getY(i)>.564||v.getZ(i)<-.15||g<r*1.53||b>g*1.54||b<g*.91)continue
    body.push([i,r,g,b])
  }
  const pieces=[]
  function piping(node,s,forearm){
    const mesh=node.children.find(o=>o.isMesh)
    const source=mesh.material
    const fabric=source.clone()
    // Coordinates in each joint's own rest space. The outside seam follows
    // elbow flexion and knee bend and stops at the real cuff, above skin.
    fabric.customProgramCacheKey=()=> 'malmo-stitch-1'
    fabric.onBeforeCompile=shader=>{
      shader.uniforms.seamHand={value:s}
      shader.uniforms.cuff={value:forearm?-.2546:-1}
      shader.vertexShader='varying vec3 tailoring;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n tailoring=position;')
      shader.fragmentShader='varying vec3 tailoring;\nuniform float seamHand;\nuniform float cuff;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n'+
        'float twill = max(diffuseColor.r, max(diffuseColor.g,diffuseColor.b));\n'+
        'float distanceToStripe = abs(abs(tailoring.z + .002) - .016);\n'+
        'distanceToStripe=min(distanceToStripe,abs(tailoring.z+.002));\n'+
        'float thread=max(.0006,fwidth(tailoring.z)*.62);\n'+
        'float sideBand=step(.024,tailoring.x*seamHand)*(1.-smoothstep(.004-thread,.004+thread,distanceToStripe));\n'+
        'if(tailoring.y>=cuff && diffuseColor.b > diffuseColor.r * .75){\n'+
        '  diffuseColor.rgb=mix(vec3(.006,.009,.014) * (.41+5.23*twill),vec3(.84,.83,.76),sideBand);\n'+
        '}')
    }
    pieces.push({mesh,source,fabric})
  }
  for(const limb of player.limbs){
    for(const node of [limb.hip,limb.knee,limb.arm,limb.elbow])piping(node,limb.s,node===limb.elbow)
  }
  const tag=stitch('Chest stripes',[-1,0,1].map(s=>slab(-.075+s*.012,.299+.007*s,.141,.007,.024+s*.008,.005,cream,-.27)))
  player.trunk.add(tag)
  return show=>{
    tag.visible=show
    for(const [i,r,g,b] of body){
      c.setXYZ(i,show?r*.26:r,show?g*.13:g,show?b*.16:b)
    }
    c.needsUpdate=true
    for(const {mesh,source,fabric} of pieces)mesh.material=show?fabric:source
  }
}
export function wardrobe(player){
  let track,visor
  function equip(id,show){
    if(id==='cap'){
      if(!visor){
        visor=new T.Group()
        visor.position.y=.61
        const hat=cap()
        hat.position.set(0,.121,.016)
        visor.add(hat)
        player.trunk.add(visor)
      }
      visor.visible=show
    }else if(id==='suit'){
      track??=warmupSuit(player)
      track(show)
    }
  }
  function follow(look){
    if(visor?.visible)visor.rotation.copy(look.rotation)
  }
  return {equip,follow}
}
