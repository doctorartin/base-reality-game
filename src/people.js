import {outfitProfile} from './human/identity.js'
import {resetPresence} from './human/state.js'
import {clearPose} from './central/field-motion.js'
import { commuterRig, weigh } from './commuter.js'
import { blend, footTarget, solveLeg, strideMeters, studyDrop, studyWeight } from './pedestrian-study.js'
import { play } from "./play-options.js"
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos, PI } = Math,
  clamp = T.MathUtils.clamp
// Retain the original and the motion-only study for on-device comparison.
const npcMode = null
const studyMode = npcMode === 'motion-study'
const cloth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const contact = new T.MeshBasicMaterial({
  color: 0x171526,
  transparent: true,
  opacity: 0.65,
  depthWrite: false,
})
contact.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec2 local;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n local=position.xy;')
  shader.fragmentShader =
    'varying vec2 local;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a*=1.-smoothstep(.03,.54,length(local));\n#include <opaque_fragment>',
    )
}
const charcoal = 0x202431
// Uppers and outsoles remain readable when the fine shoe detail drops out.
const footwear = [[0x303843,0xa19c90],[0x50392f,0x39312e],[0x343136,0x4c4540]]
// Each bone has one draw. Tapered cross-sections form the clothes and face.
function bone(parent, x, y, z = 0) {
  const node = new T.Group()
  node.position.set(x, y, z)
  parent.add(node)
  const parts = [],
    distant = []
  function part(geo, color, x, y, z, out = parts) {
    geo.translate(x, y, z)
    const rgb = new T.Color(color),
      colors = []
    for (let i = 0; i < geo.attributes.position.count; i++) colors.push(rgb.r, rgb.g, rgb.b)
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    out.push(geo)
  }
  function oval(c, x, y, z, w, h, d) {
    if (Math.max(w, h, d) > 0.062) part(new T.SphereGeometry(1, 6, 4).scale(w, h, d), c, x, y, z, distant)
    part(new T.SphereGeometry(1, 12, 8).scale(w, h, d), c, x, y, z)
  }
  function band(c, x, y, z, w, h, d, angle = 0, keep = false) {
    if(keep)part(new T.BoxGeometry(w,h,d).rotateZ(angle),c,x,y,z,distant)
    part(new T.BoxGeometry(w, h, d).rotateZ(angle), c, x, y, z)
  }
  function cut(c, rows, farRows = null, N = 14) {
    if (N === 14) cut(c, farRows ? farRows.map((i) => rows[i]) : rows, null, 6)
    const pts = [],
      idx = []
    rows.forEach(([y, w, d, z = 0, dx = 0], i) => {
      for (let j = 0; j < N; j++) {
        const a = (j * 2 * PI) / N,
          b = i * N + j,
          k = i * N + ((j + 1) % N)
        pts.push(sin(a) * w + dx, y, cos(a) * d + z)
        if (i) idx.push(b - N, k - N, b, k - N, k, b)
      }
    })
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    part(geo, c, 0, 0, 0, N === 14 ? parts : distant)
  }
  function tapered(c, from, to, start, end) {
    const a=new T.Vector3(...from), b=new T.Vector3(...to), dir=b.clone().sub(a)
    const geo=new T.CylinderGeometry(end,start,dir.length(),6,1)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()))
    const mid=a.add(b).multiplyScalar(.5)
    part(geo,c,mid.x,mid.y,mid.z)
    return geo.attributes.position.count
  }
  function finish() {
    for (const part of [...parts, ...distant]) part.deleteAttribute('uv')
    const draw = new T.Mesh(mergeGeometries(parts), cloth)
    draw.receiveShadow = true
    const high = draw.geometry,
      low = mergeGeometries(distant)
    // Keep the same articulated pose while dropping facial details and trim.
    node.detail = (far) => {
      draw.geometry = far ? low : high
    }
    node.add(draw)
    return node
  }
  function geometry(geo,far,color){
    const out=far?distant:parts
    if(color===undefined)out.push(geo)
    else part(geo,color,0,0,0,out)
  }
  return { oval, band, cut, tapered, finish, node, geometry, vertexCount:(far=false)=>(far?distant:parts).reduce((sum,g)=>sum+g.attributes.position.count,0),indexCount:()=>parts.reduce((sum,g)=>sum+g.index.count,0) }
}
const palettes = [
  [0x31535a, 0x243144, 0xb87c55, 0x241814],
  [0xa37442, 0x263e58, 0xcc916f, 0x462619],
  [0x733e48, 0x232936, 0x915a3e, 0x211c1a],
  [0x445470, 0x544434, 0xecbb95, 0x955532],
]
// Keep the avatar's existing head-follow shader and its single torso draw.
// Bake the portrait onto the same mesh. The collar and exposed skin are
// distinguished in the PlayerLook shader at the base of the neck.
function avatarPortrait(trunk,head){
  const shirt=trunk.children.find(o=>o.isMesh),face=head.children.find(o=>o.isMesh)
  function join(far){
    trunk.detail(far)
    head.detail(far)
    const skull=face.geometry.clone().translate(0,.573,.028)
    return mergeGeometries([shirt.geometry,skull])
  }
  const low=join(true),high=join(false)
  const texture=face.material
  shirt.material=texture
  trunk.expression=head.expression
  trunk.blink=head.blink
  trunk.remove(head)
  shirt.geometry=high
  trunk.detail=far=>{
    shirt.geometry=far?low:high
    // PlayerLook installs a clone of the near material after assembly.
    // Preserve that clone across explicit inspection of the reduced mesh.
    if(far){
      if(shirt.material!==cloth)trunk.fullMaterial=shirt.material
      shirt.material=cloth
    }else shirt.material=trunk.fullMaterial||texture
  }
}

export function actor(scene, index, x, z, angle,guest=null,slot=null) {
  const study = studyMode && (index === 11 || index === 4)
  const [coat, jeans, skin, hair] =
    index < 4
      ? palettes[index]
      : [
          [0x4c5546, 0xc0ad8e, 0x44424c, 0x273b4b, 0x855443, 0x597375, 0x764d54, 0x3a393a][index - 4],
          index % 2 ? 0x343338 : 0x394659,
          palettes[index % 4][2],
          palettes[(index + 1) % 4][3],
        ]
  const g = new T.Group(),
    body = new T.Group()
  scene.add(g)
  g.add(body)
  body.scale.set(index % 3 === 1 ? 0.93 : 1, index === 0 ? 1.035 : 0.946 + (index % 4) * 0.036, 1)
  if (!studyMode && npcMode!=='legacy'){
    if(index===5&&slot==null)g.name="Arvin"
    const identity=outfitProfile(index,guest,slot)
    const {trunk,limbs,head,skin}=commuterRig(bone,body,index,guest,index===0||(!guest&&index===4&&x===-17&&z===8),identity)
    if(index===0){
      avatarPortrait(trunk,head)
      return Object.assign(assemble(scene,index,x,z,angle,g,body,trunk,limbs,skin,false),{identity})
    }
    return Object.assign(assemble(scene,index,x,z,angle,g,body,trunk,limbs,skin,true,head),{guest,identity,nwField:guest?null:'walker'})
  }
  const torso = bone(body, 0, 0.91),
    { cut, oval, band } = torso
  const longCoat = index % 3 === 2
  const hem = longCoat ? -.305 : index % 3 === 1 ? -.145 : -.085
  const [upper,sole] = footwear[index % footwear.length]
  cut(coat, [
    [hem, 0, 0],
    [hem + .008, longCoat ? .218 : .183, longCoat ? .147 : .129, -.006],
    [-0.045, 0.187, 0.134],
    [0.03, 0.185, 0.126],
    [0.14, longCoat ? .174 : .182, .121],
    [0.31, 0.203, 0.142],
    [0.43, 0.212, 0.133],
    [0.49, .162, .107, -.007],
    [0.54, 0.068, 0.084],
  ])
  cut(skin, [
    [0.47, 0.063, 0.071],
    [0.61, 0.062, 0.066],
  ])
  cut(skin, [
    [0.572, 0.036, 0.048, 0.045],
    [0.613, study ? (index===4?.069:.074) : .078, 0.091, 0.022],
    [0.678, 0.096, 0.112, 0.009],
    [0.753, 0.094, 0.113],
    [0.8, 0.07, 0.092],
    [0.82, 0, 0],
  ])
  cut(hair, [
    [0.737, 0.098, 0.117],
    [0.778, 0.106, 0.124],
    [0.82, 0.092, 0.102],
    [0.853, 0.038, 0.061],
    [0.855, 0, 0],
  ])
  oval(hair, 0, 0.714, -0.065, 0.097, 0.113, 0.067)
  oval(skin, 0, 0.665, 0.121, study?.013:.016, study?.022:.026, 0.023)
  oval(skin, 0, 0.607, 0.082, 0.046, 0.032, 0.038)
  if (index % 4 === 1) oval(0x503329, 0, 0.607, 0.069, 0.069, 0.044, 0.052)
  if (index % 4 === 2 || (index % 5 === 0 && index > 0)) {
    oval(hair, 0, 0.667, -0.086, 0.12, 0.17, 0.074)
    oval(0x998473, 0, 0.51, 0, 0.117, 0.05, 0.101)
  }
  if (index % 4 === 3) for (let k = -2; k <= 2; k++) oval(hair, k * 0.036, 0.773, 0.067, 0.048, 0.053, 0.052)
  band(0x743c35, 0, 0.631, 0.117, 0.038, 0.005, 0.006)
  for (const s of [-1, 1]) {
    oval(skin, s * 0.096, 0.669, 0, 0.016, 0.032, 0.019)
    oval(study?0xb7a69d:0xcbb9a8, s * 0.039, 0.691, 0.113, 0.015, study?.0045:.006, 0.004)
    oval(0x302721, s * 0.039, 0.691, 0.117, 0.006, 0.006, 0.003)
    if (index % 3 === 1) {
      band(0x231e21, s * 0.04, 0.701, 0.122, 0.079, 0.005, 0.006)
      band(0x231e21, s * 0.078, 0.69, 0.122, 0.004, 0.024, 0.004)
      band(0x231e21, s * 0.047, 0.678, 0.122, 0.06, 0.003, 0.003)
    }
    band(coat, s * 0.101, 0.023, 0.112, 0.096, 0.025, 0.013, -s * 0.2)
    band(hair, s * 0.04, 0.708, 0.111, 0.038, 0.006, 0.007, -s * 0.09)
    band(charcoal, s * 0.117, 0.083, 0.101, 0.082, 0.018, 0.018, s * 0.49)
    if (index === 0) band(0x343b45, s * 0.128, 0.366, 0.098, 0.034, 0.23, 0.041, s * 0.07)
  }
  if (longCoat) {
    for (const y of [.31,.19,.07]) oval(upper,.039,y,.134,.009,.01,.005)
  } else band(charcoal, 0, .196, .134, .006, .49, .009)
  if (index % 3 !== 2) oval(coat, 0, 0.46, -0.08, 0.18, 0.103, 0.124)
  else for (const s of [-1, 1]) band(coat, 0.045 * s, 0.394, 0.141, 0.064, 0.21, 0.012, -s * 0.43)
  if (index === 0) {
    // Technical daypack with contrasting zip and webbing.
    oval(charcoal, 0, 0.205, -0.146, 0.155, 0.243, 0.105)
    oval(0x344653, 0, 0.165, -0.198, 0.138, 0.165, 0.078)
    band(0xc29d69, 0, 0.214, -0.277, 0.086, 0.041, 0.009)
    band(charcoal, 0, 0.107, -0.267, 0.192, 0.013, 0.017)
    cut(0x242c38, [
      [0.745, 0.106, 0.124],
      [0.79, 0.11, 0.128],
      [0.839, 0.09, 0.102],
      [0.856, 0, 0],
    ])
    oval(0x202934, 0, 0.755, 0.119, 0.095, 0.013, 0.09)
  } else if (index === 2) oval(hair, 0, 0.802, -0.102, 0.074, 0.078, 0.069)
  else if (index === 3) oval(hair, 0, 0.682, -0.092, 0.107, 0.166, 0.081)
  if (play.variety && index) {
    body.scale.x *= [1.07, 1.12, .92, .98][index % 4]
    body.scale.y *= [.977, .951, 1.04][index % 3]
    if (index % 3 === 1) {
      const scarf = index % 2 ? 0xa65534 : 0x4c7579
      oval(scarf, 0, .51, 0, .148, .068, .144)
      band(scarf, .056, .363, .149, .094, .286, .023, .19, true)
    } else if (index % 3 === 2) {
      band(0x513c2d, 0, .23, .148, .033, .556, .022, -.63, true)
      band(0x936545, -.104, -.035, .143, .22, .163, .073, 0, true)
      band(0x72503a, -.104, .014, .185, .223, .065, .018, 0, true)
    } else {
      oval(index % 2 ? 0x394458 : 0x9f6344, 0, .785, 0, .131, .11, .142)
      band(charcoal, 0, .753, .117, .191, .024, .146, 0, true)
    }
  }
  const trunk = torso.finish()
  const limbs = [-1, 1].map((s) => {
    const thigh = bone(body, s * 0.089, 0.91)
    thigh.cut(jeans, [
      [-0.44, 0.061, 0.064],
      [-0.34, 0.067, 0.07],
      [-0.12, 0.091, 0.102],
      [0, 0.089, 0.092],
    ])
    const knee = bone(thigh.finish(), 0, -0.418)
    knee.cut(jeans, [
      [-0.414, 0.053, 0.056],
      [-0.38, 0.059, 0.063],
      [-0.33, 0.052, 0.059],
      [-0.133, 0.071, 0.077, -0.012],
      [0.035, 0.061, 0.062],
    ])
    if(!study){
      knee.oval(upper,0,-.414,.035,.065,.058,.132)
      knee.oval(sole,0,-.456,.04,.068,.018,.139)
      knee.band(sole,0,-.372,.102,.081,.009,.046)
    }
    const kneeBone=knee.finish()
    let foot=null
    if(study){
      const shoe=bone(kneeBone,0,-.412)
      shoe.oval(upper,0,-.002,.035,.065,.058,.132)
      shoe.oval(sole,0,-.044,.04,.068,.018,.139)
      shoe.band(sole,0,.04,.102,.081,.009,.046)
      foot=shoe.finish()
    }
    // Shape the cap as part of the sleeve. Its top tucks under the collar
    // and the lower edge overlaps the forearm through elbow flexion.
    const arm = bone(trunk, s * 0.192, 0.417)
    arm.cut(
      coat,
      [
        [-0.342, 0.023, 0.027],
        [-0.315, 0.058, 0.063],
        [-0.245, 0.062, 0.069],
        [-0.025, 0.078, 0.089, 0, -s * 0.004],
        [0.034, 0.071, 0.076, 0, -s * 0.014],
        [0.071, 0.058, 0.051, 0, -s * 0.046],
        [0.086, 0, 0, 0, -s * 0.091],
      ],
      [0, 1, 3, 5, 6],
    )
    const elbow = bone(arm.finish(), 0, -0.294)
    elbow.cut(
      coat,
      [
        [-0.263, 0.031, 0.034],
        [-0.261, 0.045, 0.048],
        [-0.225, 0.047, 0.05],
        [-0.104, 0.062, 0.066, -0.005],
        [0.016, 0.056, 0.059],
        [0.047, 0.022, 0.022],
      ],
      [0, 1, 3, 5],
    )
    if(study){
      const carry=index===11 && s===1
      elbow.oval(skin,0,-.292,.005,.033,.036,.019)
      elbow.oval(skin,-s*.024,-.306,.011,.014,.025,.02) // retained silhouette
      // Four fingers taper and curve into distinct tips; thumb opposes them.
      for(let f=0;f<4;f++){
        const w=s*(f-1.5)*.014, len=[.039,.048,.045,.033][f]
        const base=[w,-.312,.011], mid=[w+s*.001,-.327,.016], tip=[w+s*.002,-.312-len*(carry?.70:1),carry?.035:.024]
        elbow.tapered(skin,base,mid,.007,.0065)
        elbow.tapered(skin,mid,tip,.0065,.005)
      }
      elbow.tapered(skin,[-s*.026,-.274,.006],[-s*.04,-.296,.015],.011,.008)
      elbow.tapered(skin,[-s*.04,-.296,.015],[-s*.034,-.315,.026],.008,.006)
      if(carry){
        const bag=0x46534c
        elbow.band(bag,.0,-.459,.034,.186,.196,.098,0,true)
        elbow.band(0x39453f,-.044,-.346,.034,.012,.06,.015,.15,true)
        elbow.band(0x39453f,.044,-.346,.034,.012,.06,.015,-.15,true)
        elbow.band(0x35423a,0,-.319,.034,.083,.01,.015,0,true)
        elbow.band(0x576559,0,-.39,.088,.145,.022,.005)
      }
    } else {
      elbow.oval(skin, 0, -0.297, 0.004, 0.039, 0.069, 0.049)
      elbow.oval(skin, -s * 0.03, -0.29, 0.033, 0.02, 0.04, 0.021)
    }
    return { s, hip: thigh.node, knee:kneeBone, foot, arm: arm.node, elbow: elbow.finish() }
  })
  return assemble(scene,index,x,z,angle,g,body,trunk,limbs,skin,study)
}

function assemble(scene,index,x,z,angle,g,body,trunk,limbs,skin,study,head=null){
  const shadow = new T.Mesh(new T.CircleGeometry(0.54, 20), contact)
  shadow.rotation.x = -PI / 2
  shadow.position.y = 0.019
  g.add(shadow)
  const p = {
    g,
    body,
    trunk,
    limbs,skin,head,study,nwField:head?'walker':!index?'player':null,outfit:index,expression:head?.expression||trunk.expression,studyBag:study&&index===11,
    stance: sin(index * 2.37 + 0.7),
    x,
    z,
    angle,
    home: [x, z, angle],
    stride: 0,
  }
  // One cosmetic transform for the avatar's two-hand festival pose.
  if(!index)p.festival=new T.Object3D()
  p.detail = (far,faceNear=false) => {
    if(p.far===far&&p.faceNear===faceNear)return
    p.faceNear=faceNear
    p.far = far
    trunk.detail(far)
    head?.detail(far&&!faceNear)
    if(far&&faceNear==='portrait')head?.streetPortrait?.()
    for (const l of limbs) for (const joint of [l.hip, l.knee, l.arm, l.elbow,l.foot]) joint?.detail(far)
  }
  resetActor(p)
  if(index){
    // Pre-build a single-draw version of this same dressed person. Their
    // accessories are part of the body, never reassigned as the camera turns.
    p.detail(true)
    g.updateMatrixWorld(true)
    const inverse=g.matrixWorld.clone().invert(),parts=[]
    body.traverse(o=>{
      if(o.isMesh)parts.push(o.geometry.clone().deleteAttribute('uv').applyMatrix4(inverse.clone().multiply(o.matrixWorld)))
    })
    const distant=new T.Mesh(mergeGeometries(parts),cloth)
    distant.visible=false
    scene.add(distant)
    p.distant=distant
    p.detail(false)
  }
  return p
}
export function resetActor(p) {
  resetPresence(p)
  p.playImpact=null
  p.resting?.reset()
  if(p.cycle)p.cycle.bike.rider=null
  Object.assign(p,{resting:null,chat:null,cycle:null,flee:0,delay:0,outing:null,scream:0,wait:0})
  ;[p.x, p.z, p.angle] = p.home
  p.direction = p.initialDirection
  p.reverse = false
  p.level = 0
  Object.assign(p, { action: '', t: 0, angry: false, staysDown:false, pacified:false, stride: 0, pace: 0, hit: false })
  if(p.festival){
    p.heldArcade=p.weaponAim=null
    p.aimZoom=p.pulse=0
  }
  p.studyBlend=0
  p.studyClock=0
  if(p.head){
    p.turn=p.pivot=0
    p.head.rotation.set(0,0,0)
    if(p.initialDirection)p.angle=p.initialDirection*PI/2
  }
  pose(p)
}
const ease = (t) => T.MathUtils.smoothstep(t, 0, 1)
// Shared scratch in trunk space. Bend the two sleeve joints towards each
// illustrated palm location. No target, camera or world queries in this pose.
const downAxis=new T.Vector3(0,-1,0),reach=new T.Vector3(),bend=new T.Vector3()
const forearm=new T.Vector3(),inverseArm=new T.Quaternion()
// Palm centres in the same +Z models used on the street and at the shop.
// The bow's rear hand draws the string, the forward hand wraps the riser.
const grips={
  bow:[[.025,0,-.335],[0,-.027,0]],
  minigun:[[-.111,-.098,-.2],[0,.273,-.01]],
  hose:[[-.077,-.108,-.075],[0,.012,.188]],
  extinguisher:[[0,.067,-.079],[.146,-.071,.254]],
  shotgun:[[0,-.064,-.09],[0,.022,.18]],
  puff:[[0,-.066,-.08],[0,-.031,.19]],
  paintball:[[-.02,-.05,-.043],[.028,-.057,-.016]],
}
function gripVector({arm,s},anchor,compact,wide,palms){
  if(palms)reach.fromArray(palms[s<0?0:1])
  else if(s<0)reach.set(-.03,-.052,-.073)
  else if(compact)reach.set(.028,-.064,-.048)
  else reach.set(.02,wide ? -.031 : -.007,wide ? .184 : .148)
  reach.multiplyScalar(.92).applyQuaternion(anchor.quaternion)
    .add(anchor.position).sub(arm.position)
}
function support(limb,anchor,compact,wide,palms){
  const {arm,elbow,s}=limb
  gripVector(limb,anchor,compact,wide,palms)
  const upper=-elbow.position.y,palm=.312
  const distance=clamp(reach.length(),.05,upper+palm-.002)
  reach.normalize()
  bend.set(s*.41,-1,-.12)
  bend.addScaledVector(reach,-reach.dot(bend)).normalize()
  const along=(upper*upper-palm*palm+distance*distance)/(2*distance)
  bend.multiplyScalar(Math.sqrt(Math.max(0,upper*upper-along*along))).addScaledVector(reach,along)
  forearm.copy(reach).multiplyScalar(distance).sub(bend).normalize()
  arm.quaternion.setFromUnitVectors(downAxis,bend.normalize())
  inverseArm.copy(arm.quaternion).invert()
  elbow.quaternion.setFromUnitVectors(downAxis,forearm.applyQuaternion(inverseArm))
}

const rotation=new T.Euler(0,0,0,'YXZ'),untwist=new T.Quaternion()
const wrap=a=>Math.atan2(sin(a),cos(a))

// Keep the original running stride. Even in sights (where the interaction
// heading follows the view), only displacement can turn the running base.
function weaponStance(p,step,dt,beat){
  const {weaponAim:aim,festival:anchor,body,trunk}=p
  if(!anchor.tracking||Math.abs(p.x-anchor.lastX)>2||Math.abs(p.z-anchor.lastZ)>2){
    anchor.travel=p.angle
    anchor.turn=anchor.look=anchor.side=0
    anchor.tracking=true
  }
  anchor.lastX=p.x
  anchor.lastZ=p.z
  if(aim.moving!==false)
    anchor.travel+=wrap(aim.moveYaw-anchor.travel)*Math.min(1,dt*15)
  p.g.rotation.y=anchor.travel
  anchor.raise=aim.sighted||aim.firing?1:(anchor.raise||0)*Math.exp(-10*dt)

  // A narrow overlap at the back keeps small stick corrections from
  // swapping shoulders. Cross through neutral, never twist through the back.
  const delta=wrap(aim.yaw-anchor.travel)
  if(!anchor.side||Math.abs(delta)<3.05)anchor.side=Math.sign(delta)
  const bearing=anchor.side*Math.abs(delta)
  const goal=clamp(bearing*.68,-1.84,1.84)
  anchor.turn+=clamp(goal-anchor.turn,-16*dt,16*dt)
  const glance=clamp(bearing-goal,-1.08,1.08)
  anchor.look+=clamp(glance-anchor.look,-12*dt,12*dt)

  // A small pelvic turn carries the waist. Cancel it at the hip sockets
  // so the existing knee, foot and stride animation still faces travel.
  body.rotation.y=.19*anchor.turn
  untwist.setFromEuler(rotation.set(0,-body.rotation.y,0))
  for(const {hip} of p.limbs)hip.quaternion.premultiply(untwist)
  const lean=.045+p.pace*.073+clamp(.42*aim.pitch,-.61,.58)-.035*beat
  trunk.quaternion.setFromEuler(rotation.set(lean,.81*anchor.turn+.035*step,.024*step,'YXZ'))
}

const local=new T.Matrix4(),axis=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3()
// Called again after late shot selection and secondary poses. Transform the
// firing axis through the full scaled rig. Adding Euler angles would leave a
// pitch error on the traveller and a sideways error during a running lean.
export function alignWeapon(p){
  const {festival:anchor,weaponAim:aim,heldArcade:id,trunk}=p
  if(!anchor?.active||!anchor.tracking||!aim)return
  const compact=id==='pop'||id==='paintball',bow=id==='bow',wide=id==='puff'
  const rotary=id==='minigun',spray=id==='hose'||id==='extinguisher'
  const raise=aim.sighted||aim.firing?1:anchor.raise
  anchor.lowered=(1-raise)*.14
  // Let the lowered weapon travel with the chest during a free orbit.
  // Sighted and firing shots always use the exact resolved world bearing.
  const chest=anchor.travel+anchor.turn
  const yaw=aim.yaw-(1-raise)*wrap(aim.yaw-chest)
  const pitch=aim.pitch+anchor.lowered
  trunk.updateWorldMatrix(true,false)
  local.copy(trunk.matrixWorld).invert()
  axis.set(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch)).transformDirection(local)
  right.set(cos(yaw),0,-sin(yaw)).transformDirection(local)
  up.crossVectors(axis,right).normalize()
  right.crossVectors(up,axis)
  anchor.quaternion.setFromRotationMatrix(local.makeBasis(right,up,axis))
  if(bow)anchor.rotateZ(.18+.58*Math.abs(sin(pitch))-.11*anchor.beat)

  // Pivot about the shoulder. Keep recoil along the barrel, so the visible
  // axis still agrees with the shot at the peak of a burst.
  const x=compact?-.076:wide?-.195:bow?-.061:rotary?-.108:-.143
  const height=wide?.451:rotary?.197:spray?.324:bow?.5:id==='pop'?.495:.414
  const extension=compact?.505:wide?.296:rotary?.416:spray?.309:bow?.548:.415
  anchor.position.set(x,height-(1-raise)*.074+anchor.bob,0)
    .addScaledVector(axis,extension-.027*anchor.beat)
  anchor.position.z=Math.max(anchor.position.z,wide?.177:bow?.36:rotary?.34:.24)
  // At steep angles, pull the whole item towards the limiting shoulder
  // before solving either elbow. The hands stay on the grips without
  // stretching a sleeve or steering the barrel away from the target.
  for(const limb of p.limbs){
    gripVector(limb,anchor,compact,wide,grips[id])
    const length=reach.length(),limit=.305-limb.elbow.position.y
    if(length>limit)anchor.position.addScaledVector(reach,limit/length-1)
  }
  // Keep the muzzle outside the silhouette during the shoulder crossover.
  if(axis.z<0)anchor.position.x=Math.min(anchor.position.x,.32*axis.z)
  for(const limb of p.limbs)support(limb,anchor,compact,wide,grips[id])
}

function festivalPose(p,step,dt){
  const anchor=p.festival,id=p.heldArcade,compact=id==='pop'||id==='paintball'
  const wide=id==='puff'||id==='minigun',bow=id==='bow',spray=id==='hose'||id==='extinguisher'
  const close=ease(p.aimZoom||0)
  const elapsed=.32-clamp(p.pulse||0,0,.32)
  const kick=id==='shotgun'?1.7:bow?.58:id==='minigun'?.32:spray?.15:1
  const beat=kick*ease(elapsed/.075)*(1-ease((elapsed-.075)/.245))
  const bob=.012*step+.004*sin(p.t*2)
  if(p.weaponAim){
    anchor.beat=beat
    anchor.bob=bob
    weaponStance(p,step,dt,beat)
    alignWeapon(p)
    return
  }
  // A brief, shared lift and soft return. Walking continues underneath.
  p.trunk.rotation.y*=.36
  p.trunk.rotation.x-=.045*beat
  anchor.position.set(compact ? -.032 : wide ? -.166 : -.089,
    (wide ? .432+.036*close : .274+.109*close)+.034*beat+bob,
    (compact ? .436+.082*close : wide ? .31 : .442)-.018*beat)
  anchor.rotation.set((p.aimPitch||0)*close+(wide ? .05 : .16)*(1-close)-.08*beat-.06*p.pace,
    compact ? .035 : wide ? .093 : .15-.08*close,-.036+.022*step)
  if(bow){anchor.position.z+=.081;anchor.rotation.z+=.25-.18*beat}
  if(id==='minigun')anchor.position.y-=.151
  if(spray){anchor.position.y+=.047;anchor.rotation.x-=.17}
  for(const limb of p.limbs)support(limb,anchor,compact,wide)
}

export function advanceGait(p){
  if(!p.study)return
  const ds=clamp(p.t-p.studyClock,0,.09)
  p.studyClock=p.t
  p.studyBlend=blend(p.studyBlend,studyWeight(p.pace),1-Math.exp(-ds/.083))
}
export function pose(p,dt=1/60) {
  if(p.nwPose)clearPose(p)
  const { g, body, trunk, limbs, t, action: a } = p
  const kneel=a==='plead'?ease(t/.23)*(1-ease((t-1.42)/.30)):0
  const hug = a === 'hug' ? ease(t / 0.45) * ease((1.85 - t) / 0.44) : 0
  const festival=!!p.festival && (!a || a==='strike') && !!p.heldArcade
  if(p.festival){
    if(p.festival.tracking)body.rotation.y=0
    p.festival.active=festival
    if(!festival||!p.weaponAim){
      p.festival.tracking=false
      p.festival.raise=0
    }
  }
  const punch = a === 'strike' && !festival ? ease((t - 0.12) / 0.15) * ease((0.58 - t) / 0.31) : 0
  const fall = a === 'fall' || a === 'down' ? ease((t - 0.18) / 0.57) * (a==='fall'?1-ease((t-1.84)/.76):1) : 0
  const flinch = a === 'fall' || a === 'ouch' ? sin(PI * clamp(t / 0.48, 0, 1)) : 0
  const swing=p.study&&!a&&!p.angry?-cos(p.stride/(3.25*strideMeters)*2*PI):sin(p.stride)
  const step = p.pace * swing * (p.reverse ? -1 : 1)
  // Small phase and weight shifts use the existing stride and clock only.
  const relaxed = a || p.angry ? 0 : 1
  const idle = relaxed * (1 - p.pace)
  const shift = idle * (p.stance * 0.031 + 0.009 * sin(1.47 * t + p.stance * 3))
  g.position.set(p.x, p.level || 0, p.z)
  g.rotation.y = p.angle
  body.position.z = 0
  body.rotation.z = 0
  body.rotation.x = -fall * 1.48
  body.position.y = -.449*kneel + fall * 0.12 - 0.032 * p.pace * Math.abs(cos(p.stride))
  trunk.rotation.set(
    -.16*kneel + 0.032 * idle + 0.147 * p.pace + 0.13 * hug + 0.23 * punch - 0.37 * flinch + 0.13 * fall,
    -0.18 * step + 0.55 * punch,
    0.049 * step + shift,
  )
  if(p.study){
    const ds=clamp(t-p.studyClock,0,.09)
    p.studyClock=t
    p.studyBlend=relaxed&&!p.bump?blend(p.studyBlend,studyWeight(p.pace),1-Math.exp(-ds/.083)):0
  }
  trunk.blink?.(t,fall>.64)
  if(p.head){
    p.head.blink?.(t,fall>.64)
    if(!relaxed||p.bump)p.turn=0
    trunk.position.x=0
    p.head.rotation.set(
      -.6*trunk.rotation.x + .017*sin(t*2.6+p.stance),
      -.45*trunk.rotation.y + .46*p.turn + .052*sin(t*1.58+p.stance)+idle*.13*sin(.68*t+4*p.stance),
      -.5*trunk.rotation.z,
    )
  }
  const planted=p.head?0:p.studyBlend||0
  if(planted)body.position.y=blend(body.position.y,-studyDrop(p.stride),planted)
  for (const { s, hip, knee, arm, elbow, foot } of limbs) {
    hip.rotation.x = -kneel*(s>0?1.26:.22)+s * step * 0.58 - 0.16 * fall
    hip.rotation.z = 0
    hip.rotation.y = relaxed * s * (0.095 - 0.058 * p.pace)
    knee.rotation.x = kneel*1.7+0.055 + p.pace * Math.max(0, -s * cos(p.stride)) * 0.93 + fall * (s > 0 ? 0.51 : 0.23)
    if(foot){
      // The traveller retains the approved step timing, including reverse.
      // Let the shoe compensate shin angle instead of swinging rigidly.
      foot.rotation.x=trunk.blink&&!a?-.53*(hip.rotation.x+knee.rotation.x):0
      if(planted){
        const f=footTarget(p.stride/3.25,s,p.reverse)
        const leg=solveLeg(f.ahead,.91-(studyDrop(p.stride)+.063+f.lift)/body.scale.y,f.pitch)
        hip.rotation.x=blend(hip.rotation.x,leg.hip,planted)
        hip.rotation.y*=1-planted
        knee.rotation.x=blend(knee.rotation.x,leg.knee,planted)
        foot.rotation.x=leg.ankle*planted
      }
    }
    const hand=p.limbs[s===-1?0:1]
    if(hand.grip){
      const curl=a==='strike'?(s===-1?1:.91)*ease(t/.11)*ease((.63-t)/.11):
        p.angry?.76:festival?.72:a==='hug'?-.26*hug:0
      hand.grip(curl)
    }
    const hit = s === -1 ? punch : 0,
      guard = p.angry || a === 'strike' ? 1 : 0
    arm.rotation.set(
      relaxed * (0.126 + s * shift) -
        s * step * (0.57 + relaxed * p.stance * 0.06) -
        1.6 * hug - 1.12*kneel -
        1.53 * hit -
        0.45 * guard -
        0.39 * flinch,
      0,
      s * (0.107 + 0.67 * hug + 0.52 * fall + 0.4 * flinch + 0.12 * guard),
    )
    elbow.rotation.set(
      -0.19 -
        relaxed * (0.213 + 0.103 * s * p.stance + s * step * 0.11) -
        (0.53 - 0.18 * relaxed) * p.pace -
        guard * 1.61 +
        hit * 1.8 -
        1.03 * hug -1.52*kneel,
      0,
      -s * (hug * 1.1 + 0.116 * relaxed),
    )
    if(p.head&&relaxed){
      const rest=idle*(.6*p.stance+.4*sin(1.13*t+3.1*p.stance))
      arm.rotation.x=.16-s*step*.84+rest*.078*s
      arm.rotation.z=s*(.145+.035*p.stance)+.026*rest
      elbow.rotation.x=-.31-.09*s*step-.17*Math.max(0,rest*s)
      elbow.rotation.z=-s*.05
    }
    if(p.studyBag&&s===1&&relaxed){
      arm.rotation.x=.13-.095*step;arm.rotation.z=.19;
      elbow.rotation.x=-.19-.08*p.pace;elbow.rotation.z=-.064;
    }
  }
  if(festival)festivalPose(p,step,dt)
  if(p.pry&&p.action==='strike'){
    const swing=sin(PI*clamp(t/.54,0,1))
    trunk.rotation.y=-.52+1.23*swing
    const {arm,elbow}=p.limbs[0]
    arm.rotation.set(-1.85+.89*swing,-.44+.85*swing,-.38)
    elbow.rotation.set(-.37+.24*swing,.6*swing,.2)
  }
  if(p.combo&&p.action==='strike'){
    const swing=(1+Math.cos((p.t-.38)*Math.PI/.24))/2
    const down=Math.min(1,Math.max(0,(p.t-.46)*4))
    trunk.rotation.set(.16+swing*(.23+.82*down),-.32+.63*swing,.05)
    p.body.position.y-=down*(.09+.13*swing)
    for(const l of p.limbs){
      l.arm.rotation.set(-2.87+1.66*swing,l.s*.12,l.s*.16)
      l.elbow.rotation.set(-.84+.72*swing,0,-l.s*.13)
      l.knee.rotation.x+=down*.58
      l.hip.rotation.x-=down*.38
    }
  }
  if(p.head&&relaxed&&!p.bump){
    weigh(p)
    const lean=idle*(.012*sin(t*.89+p.stance*4)+.012*p.stance)
    trunk.position.x+=lean
    trunk.rotation.y+=idle*p.stance*.104
    trunk.rotation.z-=lean*.78
  }
}
