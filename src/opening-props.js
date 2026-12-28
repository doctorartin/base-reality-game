// Batch the key ring and underbody fittings once. No textures fetched at runtime.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI,sin,cos,min}=Math
const tau=2*PI, black=0x11151c, gold=0xefaa46
const painted=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.16,side:T.DoubleSide})
export function workshop(){
  const parts=[]
  function part(geometry,color,x,y,z,rx=0,ry=0,rz=0){
    const g=geometry.index?geometry.toNonIndexed():geometry
    g.deleteAttribute('uv')
    const c=new T.Color(color)
    const rgb=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    parts.push(g)
  }
  function box(c,x,y,z,w,h,d,r=0,a=0){
    part(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z,a)
  }
  function tube(c,x,y,z,r,h,top=r,angle=0,rz=0,sides=16){
    part(new T.CylinderGeometry(top,r,h,sides),c,x,y,z,angle,0,rz)
  }
  function oval(c,x,y,z,w,h,d,a=0){
    part(new T.SphereGeometry(1,12,8).scale(w,h,d),c,x,y,z,a)
  }
  function ring(c,x,y,z,r,b,a=0){
    part(new T.TorusGeometry(r,b,6,20),c,x,y,z,a)
  }
  function rod(c,x,y,z,u,v,w,r){
    const dir=new T.Vector3(u-x,v-y,w-z),g=new T.CylinderGeometry(r,r,dir.length(),8)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()))
    part(g,c,(x+u)/2,(y+v)/2,(z+w)/2)
  }
  function mesh(name){
    const m=new T.Mesh(mergeGeometries(parts),painted)
    parts.length=0
    m.name=name
    m.receiveShadow=true
    return m
  }
  return {part,box,tube,oval,ring,rod,mesh}
}
let shade
function contact(root,width,depth){
  if(!shade){
    const p=document.createElement('canvas');p.width=p.height=64
    const c=p.getContext('2d'),g=c.createRadialGradient(32,32,1,32,32,32)
    g.addColorStop(0,'#1d1011cf');g.addColorStop(.52,'#261b1659');g.addColorStop(1,'#29151b00')
    c.fillStyle=g;c.fillRect(0,0,64,64)
    shade=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:new T.CanvasTexture(p),polygonOffset:true,polygonOffsetFactor:-2})
  }
  const m=new T.Mesh(new T.PlaneGeometry(width,depth),shade)
  m.position.y=.042;m.rotation.x=-PI/2;m.renderOrder=1;root.add(m)
}
// Large enough to read from the chase camera. A split ring, a toothed
// brass spare and a red-edged black remote are a single draw.
export function keyDrop(){
  const root=new T.Group(),b=workshop()
  const silver=0xdce9ee
  b.ring(silver,0,.18,0,.095,.016)
  b.ring(black,0,.18,-.009,.095,.018)
  b.ring(silver,.077,.105,.004,.035,.01,PI*.24)
  b.box(0xd41b30,.118,-.048,0,.209,.318,.074,.035,0)
  b.box(0x171f2b,.118,-.048,.021,.181,.292,.065,.028)
  b.box(silver,.118,.004,.055,.118,.019,.008)
  b.box(silver,.118,-.05,.055,.018,.104,.008)
  b.box(0xff3d3d,.118,-.151,.055,.046,.017,.007)
  b.ring(gold,-.074,.070,.013,.064,.023)
  b.rod(gold,-.102,.017,.015,-.226,-.204,.015,.029)
  for(const [t,length] of [[.58,.086],[.82,.066],[1,.09]]){
    const x=-.102-.124*t,y=.017-.221*t
    b.rod(gold,x,y,.015,x+length,y-.55*length,.015,.02)
  }
  const fob=b.mesh('Tesla keys')
  root.add(fob);contact(root,.72,.44)
  return {root,update(t,yaw){
    const k=min(1,t/.56)
    fob.position.y=.57+.55*(1-k*k)+.088*sin(PI*k)+.035*sin(t*3)
    fob.rotation.set(-.12,yaw+.33*sin(t*2.7),.12*sin(t*4)+.48*(1-k))
    fob.scale.setScalar(min(1,.33+4*t))
  }}
}

// The same fastback geometry as city traffic. Clone its paint and glazing
// before adding four ceramic nozzles, a diffuser and the demo car's trim.
export function roadster(world,driver,pose,stock,pavements){
  const {x,z,angle}=pose
  const mesh=new T.Group()
  const source=world.fleet.find(m=>!m.bus&&!m.bike&&!m.lane&&!m.stock&&!m.tesla)
  for(const node of source.mesh.children){
    if(node.isInstancedMesh||!node.isMesh||!node.visible||node===source.dent||node.name==='Focus contour')continue
    const copy=new T.Mesh(node.userData.undamaged||node.geometry,node.material)
    copy.position.copy(node.position);copy.scale.copy(node.scale);copy.quaternion.copy(node.quaternion)
    copy.receiveShadow=true;mesh.add(copy)
  }
  const [paint,glass]=mesh.children
  paint.material=paint.material.clone()
  paint.material.color.setHex(0xf1f3f5)
  paint.material.specular.setHex(0xb9c9e2);paint.material.shininess=85
  glass.material=glass.material.clone()
  glass.material.color.setHex(0x0e1925);glass.material.shininess=96
  // Sample the street sky already in memory. Reflect a little at glancing
  // angles instead of incurring a second scene render or an environment bake.
  glass.name='Panoramic windshield'
  glass.material.customProgramCacheKey=()=> 'demo-roadster-glass'
  glass.material.onBeforeCompile=shader=>{
    shader.uniforms.streetSky={value:world.sky.material.map}
    shader.fragmentShader='uniform sampler2D streetSky;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',[
      'vec3 toEye=normalize(vViewPosition);',
      'vec3 r=inverseTransformDirection(reflect(-toEye,normal),viewMatrix);',
      'vec2 uvSky=vec2(0.5-atan(r.z,r.x)*0.15915494,0.5+asin(clamp(r.y,-1.,1.))*.31830989);',
      'float grazing=pow(1.-clamp(dot(toEye,normal),0.,1.),3.);',
      'outgoingLight+=texture2D(streetSky,uvSky).rgb*(.062+.19*grazing);',
      '#include <opaque_fragment>'
    ].join('\n'))
  }
  const b=workshop()
  const ports=[]
  for(const sign of [-1,1]){
    b.box(0x192331,0,.793,sign*.925,.203,.044,.035,.012)
    b.box(0xa6c0cd,0,.801,sign*.944,.149,.012,.008)
    b.box(0x080f18,0,.238,sign*.865,2.1,.082,.054,.021)
    b.box(0x12c6eb,.02,.258,sign*.895,1.93,.017,.024)
    b.box(0xbf0a1e,-2.16,.682,sign*.514,.045,.086,.395,.016)
    b.box(0xedffff,2.071,.641,sign*.536,.165,.06,.458,.028)
    b.box(0xedffff,1.84,.723,sign*.756,.45,.042,.087,.016)
    b.box(black,-1.979,.915,sign*.555,.066,.049,.062)
    for(const i of [-1,1]){
      const x=i*1.78,z=sign*.571
      ports.push([x,z])
      b.tube(0x29303c,x,.226,z,.173,.198,.145)
      b.ring(0x36d5fd,x,.13,z,.128,.021,PI/2)
    }
  }
  // The roll exposes the underside. Keep the diffuser, charge ports, fins,
  // seams, wheel trim and panoramic roof in the same vertex-colour batch.
  const graphite=0x20303c,edge=0x9caab1
  for(const s of [-1,1]){
    for(const hub of [-1.39,1.412]){
      b.ring(edge,hub,.328,.934*s,.231,.009)
      b.ring(graphite,hub,.328,.953*s,.062,.015)
      for(let j=0;j<5;j++){
        const a=tau*j/5
        b.rod(0xced3db,hub+cos(a)*.053,.328+sin(a)*.053,.952*s,
          hub+cos(a+.23)*.224,.328+sin(a+.23)*.224,.947*s,.013)
      }
    }
    b.rod(graphite,-.284,.891,.766*s,-.23,1.378,.757*s,.026)
    b.rod(edge,-.3,.28,.898*s,-.286,.844,.9*s,.006)
    b.rod(edge,.921,.325,.904*s,.959,.79,.904*s,.006)
    b.rod(graphite,-1.48,1.015,.785*s,.88,.857,.785*s,.015)
    b.box(0x172433,.767,.912,.956*s,.165,.029,.119)
    b.box(0x82e4fc,-1.14,.136,s*.66,.45,.018,.052)
    b.box(0x1b2b35,1.973,.286,.498*s,.398,.083,.392)
    b.box(0x172632,-2.14,.349,.643*s,.16,.17,.223)
    b.box(0xb72322,-2.22,.413,.63*s,.023,.032,.168)
  }
  for(const s of [-3,-2,-1,0,1,2,3])b.box(graphite,-1.93,.178,s*.183,.55,.105,.023)
  b.box(0x07121d,-2.158,.315,0,.142,.118,1.36)
  b.box(0x13222c,-2.164,.735,0,.11,.134,1.54)
  b.box(0xff351f,-2.222,.753,0,.016,.028,1.471)
  b.box(0x171e25,-1.984,.953,0,.157,.041,1.6,.02)
  b.box(0x0d1520,0,.176,0,3.8,.05,1.372)
  b.box(0x101b23,-2.186,.538,0,.078,.152,.666)
  // Side badge and rear lettering reuse a single, locally typeset atlas.
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=132
  const text=canvas.getContext('2d')
  text.fillStyle='#081820';text.textAlign='center'
  text.font='800 125px system-ui';text.fillText('T E S L A',384,112,730)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  const decal=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,alphaTest:.12})
  const badge=new T.PlaneGeometry(1.05,.18)
  for(const s of [-1,1]){
    const panel=new T.Mesh(badge,decal)
    // Keep the side wordmark legible in the narrow gap between the
    // left guest and the player's backpack on portrait screens.
    panel.scale.setScalar(stock?.568:.48)
    panel.position.set(stock?-.89:-.78,.545,.917*s)
    if(s<0)panel.rotation.y=PI
    panel.name='Roadster badge';mesh.add(panel)
  }
  const plate=new T.Mesh(badge,decal)
  plate.rotation.y=-PI/2;plate.scale.setScalar(.56);plate.position.set(-2.235,.538,0)
  b.box(0xf6f6f2,-2.229,.538,0,.006,.117,.604)
  mesh.add(plate,b.mesh('Reaction controls'))
  mesh.position.set(x,0,z);mesh.rotation.y=angle
  mesh.name='Tesla · impact flip'
  const wall={x,z,w:4.5,d:1.93,h:1.53}
  mesh.userData.vehicle={bike:false,proxy:wall}
  const car={x,z,angle,stock,tesla:true,locked:true,mesh,wall,seat:.91,id:stock?'STO-roadster':'MMA-roadster',landings:0}
  const sections=[]
  world.scene.add(mesh)
  driver.attachFleet({vehicles:[car]},sections)
  // Fit the existing braking cue to the narrower rear light bar.
  for(let i=0;i<2;i++)car.lights.setMatrixAt(i,new T.Matrix4().makeScale(1,.357,1.14).setPosition(-2.229,.713,i?.526:-.526))
  world.boxes.push(...sections);pavements.push(...sections)
  if(stock){
    world.stockholm.objects.push(...sections)
    world.stockholm.fleet.push(car)
  }
  return {car,ports}
}

export function roadsterTarget(car){
  const ray=new T.Ray(),local=new T.Matrix4()
  const chassis=new T.Box3(new T.Vector3(-2.2,.11,-.94),new T.Vector3(2.2,.884,.94))
  const cabin=new T.Box3(new T.Vector3(-1.69,.84,-.79),new T.Vector3(1.09,1.46,.79))
  // Pointing at the actual nose or tail should work too. A single angular
  // pad around the car's centre also catches empty air above the roof.
  return function pointsAtCar(camera,aim){
    if(!aim)return false
    ray.origin.copy(camera.position)
    ray.direction.set(aim.x,aim.y,.5).unproject(camera).sub(ray.origin).normalize()
    car.mesh.updateMatrix()
    ray.applyMatrix4(local.copy(car.mesh.matrix).invert())
    return ray.intersectsBox(chassis)||ray.intersectsBox(cabin)
  }
}

// The charging spot is set back from the kerb, leaving the lane and lamp
// alone. One narrow steel support between the two guests, with a matching
// outline that includes the blue parking plate. No navigation UI.
export function parkingPost(world,pavements,x,z,yaw){
  const b=workshop(),root=new T.Group()
  root.name='Skeppsbron · public charging'
  root.position.set(x,0,z)
  root.rotation.y=yaw
  b.tube(0x626963,0,.043,0,.122,.086,.099)
  b.tube(0x39464d,0,.208,0,.082,.338,.075)
  b.tube(0x99a8af,0,1.496,0,.051,2.77,.048)
  b.tube(0x36434c,0,2.892,0,.055,.022,.042)
  for(const y of [.42,.59,2.35,2.74])b.tube(0x52636c,0,y,0,.056,.049)
  b.box(0x657785,0,2.57,.065,.411,.584,.049,.021)
  const steel=b.mesh('Charge point post')
  root.add(steel)
  const art=document.createElement('canvas')
  art.width=276;art.height=398
  const p=art.getContext('2d')
  p.fillStyle='#fcfcf8';p.fillRect(0,0,276,398)
  p.fillStyle='#14539e';p.fillRect(6,6,264,262)
  p.fillStyle='#ffffff';p.font='bold 255px sans-serif';p.textAlign='center'
  p.fillText('P',135,224,225)
  p.fillStyle='#152a36';p.fillRect(50,318,117,43);p.fillRect(72,296,73,28)
  for(const cx of [76,141]){p.beginPath();p.arc(cx,363,13,0,tau);p.fill()}
  p.strokeStyle='#152a36';p.lineWidth=9;p.lineJoin='round'
  p.beginPath();p.moveTo(158,334);p.lineTo(181,334);p.lineTo(181,362)
  p.bezierCurveTo(181,386,220,386,220,361);p.lineTo(220,330);p.stroke()
  p.fillRect(199,306,42,30)
  for(const cx of [206,225])p.fillRect(cx,287,8,22)
  const map=new T.CanvasTexture(art);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
  const plate=new T.Mesh(new T.PlaneGeometry(.389,.56),new T.MeshBasicMaterial({map}))
  plate.position.set(0,2.57,.092);root.add(plate)
  contact(root,.67,.67)
  world.scene.add(root)
  const lamp={x,z,w:.176,d:.176,h:2.9,post:true,kind:'lamp'}
  world.boxes.push(lamp);pavements.push(lamp)
  return {object:lamp,searchMask:{geometry:steel.geometry.clone().rotateY(yaw).translate(x,0,z)}}
}
