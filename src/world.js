import {stationSkin} from './central/render-station.js'
import { quay as quayBoundary } from './quay.js'
import { exchangeExterior } from './exchange-exterior.js'
import {shelterGlass,departureBoard,entrancePlate} from './shelter-finish.js'
import { stationBus } from "./bus.js"
import { play } from "./play-options.js"
import { channel } from './canal.js'
import { extension } from './junction.js'
import { frontage, furnishings } from './frontage.js'
import clouds from './daylight.webp'
import {
  sample,
  paving,
  asphalt as surfaceRoad,
  weather,
  foliage,
  backdrop,
  facadeStrip,
  wornPaint,
} from './street.js'
import { actor } from './people.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

let seed = 1784
function rand() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const pi = Math.PI,
  dark = 0x20363a,
  stone = 0xe6c79e,
  copper = 0x426e69
function texture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx=c.getContext('2d',{willReadFrequently:true})
  draw(ctx,w,h)
  return sample(ctx)
}
function masonry(cols, rows, colors, mortar) {
  return texture(1024, 1024, (c, s) => {
    c.fillStyle = mortar
    c.fillRect(0, 0, s, s)
    const w = s / cols,
      h = s / rows
    for (let i = 0; i < rows; i++)
      for (let j = -1; j < cols; j++) {
        const x = w * (j + (i % 2) * 0.5),
          y = h * i
        c.fillStyle = colors[Math.floor(rand() * colors.length)]
        c.fillRect(x + 1, y + 1, w - 2, h - 2)
        c.fillStyle = '#fff3'
        c.fillRect(x + 1, y + 1, w - 2, 1.8)
        c.fillStyle = '#0004'
        c.fillRect(x, y + h - 2, w, 2)
        for (let k = 0; k < 16; k++) {
          c.fillStyle = rand() < 0.5 ? '#ffffff0d' : '#341e1712'
          c.fillRect(x + rand() * w, y + rand() * h, rand() * w * 0.26, rand() * h * 0.22)
        }
      }
    const p = c.getImageData(0, 0, s, s)
    for (let i = 0; i < p.data.length; i += 4) {
      const n = (rand() - 0.5) * 35
      for (let j = 0; j < 3; j++) p.data[i + j] += n
    }
    c.putImageData(p, 0, 0)
  })
}
const brick = masonry(
  10,
  32,
  ['#974933', '#913f2d', '#813927', '#aa5640', '#9c503a', '#aa4935', '#8f4936'],
  '#c0997d',
)
const granite = masonry(5, 10, ['#777878', '#8c8d89', '#828582', '#989994', '#888982'], '#585854')
const roadMap = surfaceRoad()
const pavement = paving()
export const streetSurfaceTextures = Object.freeze({ pavement, roadMap, granite })
const age = weather()
const leaves = foliage()
const arrow = wornPaint(true)
export const lanePaint = wornPaint()
const tile = masonry(8, 8, ['#b79971', '#c6ab88', '#dcc39c', '#d3b792'], '#907152')
const wood = masonry(1, 16, ['#945026', '#bd7538', '#a05d2c'], '#5d341e')
const skyMap = texture(3072, 1536, (ctx, w, h) => {
  ctx.fillStyle = '#bcdae8'
  ctx.fillRect(0, 0, w, h)
})
skyMap.anisotropy = 1
function lettering(str, bg, fg, size = 86) {
  return texture(1024, 160, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 1024, 160)
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + size + 'px sans-serif'
    c.fillText(str, 512, 84, 962)
  })
}
const photo = new Image()
photo.onload = () => {
  skyMap.image=texture(3072,1536,c=>{
    c.fillStyle='#bcdae8'
    c.fillRect(0,0,3072,1536)
    c.drawImage(photo,0,0)
    backdrop(c,3072,768)
  }).image
  skyMap.needsUpdate = true
}
photo.src = clouds
const street = lettering('Skeppsbron', '#154274', 'white', 117)
const timetable = lettering('Avgångar   •   Departures', '#11252d', '#ffd586')
const shelterTimetable = texture(768, 170, departureBoard)
const stationEntrancePlate = texture(320,128,entrancePlate)
const clock = texture(256, 256, (c, s) => {
  c.translate(128, 128)
  c.fillStyle = '#fff0cd'
  c.fillRect(-128, -128, s, s)
  for (let i = 0; i < 60; i++) {
    c.rotate(pi / 30)
    c.fillStyle = '#1b2b30'
    c.fillRect(-2, -120, i % 5 ? 2 : 6, i % 5 ? 10 : 21)
  }
  c.rotate(-pi / 3)
  c.fillRect(-6, -76, 12, 86)
  c.rotate(2.2)
  c.fillRect(-4, -107, 8, 117)
})
const mats = new Map()
function mat(key) {
  if (key.isMaterial) return key
  if (!mats.has(key)) mats.set(key, new T.MeshLambertMaterial(key.isTexture ? { map: key } : { color: key }))
  return mats.get(key)
}
function lit(map, color = 0xffffff) {
  return new T.MeshBasicMaterial({ map, color })
}
const glow = lit(null, 0xffe6a1),
  face = lit(clock)
const unit = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 12, 9)
function mesh(g, geo, m, x, y, z, w = 1, h = 1, d = 1) {
  const a = new T.Mesh(geo, mat(m))
  a.position.set(x, y, z)
  a.scale.set(w, h, d)
  a.castShadow = a.receiveShadow = true
  g.add(a)
  return a
}
function box(g, m, x, y, z, w, h, d) {
  if (!m.isTexture || [street, timetable].includes(m)) return mesh(g, unit, m, x, y, z, w, h, d)
  const geo = new T.BoxGeometry(w, h, d),
    uv = geo.attributes.uv
  for (let i = 0; i < 24; i++) {
    const a = i < 8 ? d : w,
      b = i >= 8 && i < 16 ? d : h
    const unit = m === roadMap ? 7.2 : m === pavement ? 4.8 : 3
    uv.setXY(i, (uv.getX(i) * a) / unit, (uv.getY(i) * b) / unit)
  }
  return mesh(g, geo, m, x, y, z)
}
function ball(g, m, x, y, z, w, h = w, d = w) {
  return mesh(g, sphere, m, x, y, z, w, h, d)
}
function post(g, m, x, y, z, r, h, rTop = r) {
  return mesh(g, new T.CylinderGeometry(rTop, r, h, r < 0.032 ? 5 : 12), m, x, y, z)
}
function group(g, x = 0, y = 0, z = 0, rot = 0) {
  const a = new T.Group()
  a.position.set(x, y, z)
  a.rotation.y = rot
  g.add(a)
  return a
}
// Batch static geometry by material. Collision footprints never depend on draw meshes.
function batch(g, district = false) {
  g.updateMatrixWorld(true)
  const solid = new T.MeshLambertMaterial({ vertexColors: true })
  const bins = new Map(),
    inv = g.matrixWorld.clone().invert()
  g.traverse((o) => {
    if (!o.isMesh) return
    const geo = o.geometry.clone()
    const transform = inv.clone().multiply(o.matrixWorld)
    geo.applyMatrix4(transform)
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
    const [x, , z] = transform.elements.slice(12)
    // Keep dense station, streetscape and quay details separately cullable.
    let zone = 0
    if (district) {
      if (o.userData.quayDetail) zone = 7
      else if (x > 59) zone = 1
      else if (z > 18) zone = 2
      else if (z > 9) zone = 3
      else zone = x < -13 ? 4 : x > 14 ? 5 : 6
    }
    let m = o.material
    // Opaque trim can share a draw across paint colours.
    if (m.isMeshLambertMaterial && !m.map && !m.transparent) {
      const colors = new Float32Array(geo.attributes.position.count * 3)
      for (let j = 0; j < colors.length; j += 3) m.color.toArray(colors, j)
      geo.setAttribute('color', new T.BufferAttribute(colors, 3))
      geo.deleteAttribute('uv')
      m = solid
    }
    const key = m.id * 8 + zone
    if (!bins.has(key)) bins.set(key, { m, zone, geos: [] })
    // BufferGeometry.clone shares userData. Never let the last unit box steal every batched prop.
    geo.userData = {head:o.userData.head,pole:o.userData.rail || o.userData.prop || o.parent.userData.pole}
    geo.userData.apron = o.userData.apron
    geo.userData.westProxy = o.userData.westProxy
    bins.get(key).geos.push(geo)
  })
  g.clear()
  for (const { m, zone, geos } of bins.values()) {
    const draw = mesh(g, mergeGeometries(geos), m, 0, 0, 0)
    // Both western background proxies share no material batch with the
    // quay apron. Their original indices are restored on a failed stage.
    for(const [key,swap] of [['apron','swapApron'],['westProxy','swapWest']])if(geos.some(geo=>geo.userData[key])){
      const full=draw.geometry.index
      const kept=[]
      let i=0
      for(const geo of geos){
        if(!geo.userData[key]) kept.push(...full.array.subarray(i,i+geo.index.count))
        i+=geo.index.count
      }
      const trimmed=new T.BufferAttribute(new full.array.constructor(kept),1)
      draw.userData[swap]=active=>draw.geometry.setIndex(active?trimmed:full)
    }
    // Store offsets only for the few movable posts. They stay in the static
    // material batch even when knocked down, with no extra draw per sign.
    let offset=0
    for(const geo of geos) {
      const pole=geo.userData.pole
      const xyz=geo.attributes.position
      if(pole){
        pole.parts ??= []
        pole.parts.push({head:geo.userData.head,offset,src:xyz.array,attr:draw.geometry.attributes.position,indices:geo.index?.array})
      }
      offset+=xyz.count
    }
    draw.userData.quayDetail = zone === 7
    if (m.transparent || m === horizon) draw.castShadow = false
    if (m.map === pavement || m.map === roadMap) {
      // Draw curbs, paint and furniture first. Their depth rejects expensive ground fragments.
      draw.renderOrder = m.map === roadMap ? 1 : 2
      age.project(m)
      age.unwrap(draw.geometry)
    }
  }
}
function windowMap(inside) {
  return lit(
    texture(256, 512, (c, w, h) => {
      const grad = c.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, inside ? '#95cee5' : '#253341')
      grad.addColorStop(0.48, inside ? '#ffefd2' : '#7798a2')
      grad.addColorStop(1, inside ? '#ccad88' : '#1c3238')
      c.fillStyle = grad
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 14; i++) {
        c.fillStyle = inside ? '#81695140' : '#152b3188'
        c.fillRect(i * 20, 320 + rand() * 100, 22, 200)
      }
      c.fillStyle = inside ? '#493327' : '#15252b'
      for (let i = 0; i <= 6; i++) c.fillRect((w * i) / 6 - 2, 0, i === 3 ? 9 : 4, h)
      for (let i = 0; i < 9; i++) c.fillRect(0, i * 64, w, i === 2 ? 10 : 5)
      for (let i = 0; i < 38; i++) {
        c.fillStyle = '#ffffff0a'
        c.fillRect(rand() * 256, 0, rand() * 24, h)
      }
    }),
  )
}
const reflection = windowMap(false),
  sunlit = windowMap(true)
function arch(g, x, y, z, r, h, inside = false, door = false) {
  const a = group(g, x, y, z)
  const frame = inside ? 0x78442c : 0x7a3826
  if (!door) {
    const shape = new T.Shape()
    shape.moveTo(-r, 0)
    shape.lineTo(r, 0)
    shape.lineTo(r, h)
    shape.absarc(0, h, r, 0, pi, false)
    shape.closePath()
    const geo = new T.ShapeGeometry(shape),
      p = geo.attributes.position
    for (let i = 0; i < p.count; i++)
      geo.attributes.uv.setXY(i, 0.5 + p.getX(i) / (2 * r), p.getY(i) / (h + r))
    mesh(a, geo, inside ? sunlit : reflection, 0, 0, 0.03)
    box(a, stone, 0, -0.06, 0.08, 2 * r + 0.52, 0.16, 0.29)
    for (let i = -1; i <= 1; i++) box(a, dark, r * i * 0.5, h / 2, 0.08, 0.048, h, 0.07)
    box(a, dark, 0, h, 0.08, 2 * r, 0.09, 0.07)
    for (let i = 1; i < 6; i++) {
      const t = (pi * i) / 6
      box(a, dark, r * 0.5 * Math.cos(t), h + r * 0.5 * Math.sin(t), 0.075, r, 0.04, 0.05).rotation.z = t
    }
  }
  for (const side of [-1, 1]) {
    box(a, frame, side * (r + 0.09), h / 2, 0.09, 0.18, h, 0.22)
    box(a, stone, side * (r + 0.09), h, 0.11, 0.38, 0.16, 0.31)
  }
  for (let i = 0; i < 19; i++) {
    const t = (pi * (i + 0.5)) / 19
    box(
      a,
      i === 9 ? stone : i % 2 ? 0xa64a2c : frame,
      (r + 0.12) * Math.cos(t),
      h + (r + 0.12) * Math.sin(t),
      0.105,
      i === 9 ? 0.39 : 0.26,
      (r + 0.24) * 0.164,
      0.25,
    ).rotation.z = t
  }
}
function world(inside) {
  const s = new T.Scene()
  s.background = new T.Color(0xf8e2c2)
  s.fog = new T.FogExp2(inside ? 0xe1e7e7 : 0xc0d7e8, inside ? 0.009 : 0.0078)
  s.add(
    new T.HemisphereLight(inside ? 0xffead9 : 0xb3d3ff, inside ? 0xf9aa68 : 0xccb8a1, inside ? 1.99 : 1.5),
  )
  const sun = new T.DirectionalLight(inside ? 0xffdb9c : 0xffedcf, inside ? 2.1 : 3.17)
  sun.position.set(inside ? -6 : -10, 14, inside ? 2 : 12)
  sun.castShadow = true
  if (!inside) {
    sun.target.position.set(30, 0, 7)
    sun.position.multiplyScalar(5).add(sun.target.position)
    s.add(sun.target)
  }
  const side = inside ? 8 : 83
  Object.assign(sun.shadow.camera, {
    left: -side,
    right: side,
    top: side,
    bottom: -side,
    near: 0.1,
    far: inside ? 55 : 210,
  })
  sun.shadow.mapSize.set(inside ? 1024 : 2048, inside ? 1024 : 2048)
  sun.shadow.normalBias = inside ? 0.018 : 0.041
  sun.shadow.bias = -0.00015
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  s.add(sun)
  return s
}
// Historic Skeppsbron front. Storeys and bay counts follow the supplied
// photographs. The dimensions are estimates in metres, not a survey.
const trim = 0x713b2e,
  deepBrick = 0x5c3229,
  slate = 0x352e2a,
  iron = 0x222e30
export const shellPalette = Object.freeze({
  brick, stone:granite, render:0xd8b858, tile:0x715143, slate, metal:copper, glass:reflection,
  frame:0x33553b, door:0x38583d, pavement, roadMap,
  sign:text=>lettering(text,'#154274','white')
})
const stationBrick = masonry(
  11,
  37,
  ['#a25942', '#904531', '#a4543a', '#904634', '#934836', '#b56549'],
  '#ba9381',
)
const roofTile = masonry(11, 16, ['#853a22', '#a05132', '#9a4f30', '#9f492f'], '#642e23')
function panel(g, material, x, y, z, w, h) {
  return mesh(g, new T.PlaneGeometry(w, h), material, x, y, z)
}
function cutout(map) {
  const m = lit(map)
  m.alphaTest = 0.5
  return m
}
// Shadowed reveals, a slim transom, dark timber mullions and reflected sky.
// A single texture per window family keeps the side bays affordable.
function sash(arched, shop = false) {
  return cutout(
    texture(384, 640, (c, w, h) => {
      const rise = arched ? (shop ? 68 : 128) : 8
      function opening(inset) {
        c.beginPath()
        c.moveTo(inset, h - inset)
        c.lineTo(inset, rise)
        c.ellipse(w / 2, rise, w / 2 - inset, Math.max(1, rise - inset * 0.33), 0, Math.PI, 2 * Math.PI)
        c.lineTo(w - inset, h - inset)
        c.closePath()
      }
      opening(0)
      c.fillStyle = '#452820'
      c.fill()
      opening(10)
      c.fillStyle = '#8c4935'
      c.fill()
      opening(24)
      c.fillStyle = '#2e2926'
      c.fill()
      opening(40)
      c.clip()
      const glass = c.createLinearGradient(0, 0, 50, h)
      glass.addColorStop(0, shop ? '#7692a0' : '#97b6c8')
      glass.addColorStop(0.45, shop ? '#405061' : '#577084')
      glass.addColorStop(1, shop ? '#1f2629' : '#3e4c57')
      c.fillStyle = glass
      c.fillRect(0, 0, w, h)
      for (let j = 0; j < 20; j++) {
        c.fillStyle = '#e6eceb0b'
        c.fillRect(rand() * w, 0, rand() * 65, h)
        if (shop) {
          c.fillStyle = '#0c161b58'
          c.fillRect(j * 21, h * (0.45 + rand() * 0.21), 22, h)
        }
      }
      c.fillStyle = '#141b2466'
      c.fillRect(0, 0, 58, h)
      c.fillRect(0, 0, w, rise + 28)
      // Reflections of the opposite roofline in the upper sashes.
      if (!shop) {
        c.fillStyle = '#061d3440'
        for (let i = 0; i < 8; i++) c.fillRect(48 * i, 471 + rand() * 55, 49, 164)
        c.fillStyle = '#92b2c52b'
        for (let i = 0; i < 14; i++) c.fillRect(i * 30, 552, 12, 31)
      }
      const cross = arched ? rise + 38 : 128
      c.fillStyle = '#272525'
      c.fillRect(0, cross, w, 19)
      c.fillRect(182, cross, 20, h)
      c.fillStyle = '#786159'
      c.fillRect(0, cross + 18, w, 4)
      c.fillRect(201, cross + 20, 4, h)
      if (shop) {
        c.fillStyle = '#332923'
        c.fillRect(0, h - 155, w, 155)
        c.fillRect(0, 339, w, 19)
        for (const x of [51, 219]) {
          c.strokeStyle = '#594337'
          c.lineWidth = 7
          c.strokeRect(x, 507, 107, 79)
        }
        c.fillStyle = '#c6ad72'
        c.fillRect(161, 391, 6, 56)
        c.fillRect(217, 391, 6, 56)
      }
    }),
  )
}
const rounded = sash(true),
  rectangular = sash(false),
  shopfront = sash(true, true)
for(const m of [rounded,rectangular,shopfront,reflection,sunlit])m.userData.windowPane=true
const arcade = cutout(
  texture(1024, 128, (c, w, h) => {
    for (let j = 0; j < 8; j++) {
      const x = j * 128
      c.fillStyle = '#56291f'
      c.fillRect(x, 0, 128, h)
      c.beginPath()
      c.arc(x + 64, 80, 48, Math.PI, 2 * Math.PI)
      c.lineTo(x + 112, h)
      c.lineTo(x + 16, h)
      c.fillStyle = '#a75941'
      c.fill()
      c.strokeStyle = '#733527'
      c.lineWidth = 9
      c.stroke()
      c.fillStyle = '#ab573c'
      c.fillRect(x - 11, 28, 21, 80)
      c.fillStyle = '#55271b'
      c.fillRect(x - 19, 107, 37, 11)
    }
  }),
)
const diamonds = lit(
  texture(512, 96, (c, w, h) => {
    c.fillStyle = '#643327'
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < 8; j++) {
      c.save()
      c.translate(32 + j * 64, 48)
      c.rotate(pi / 4)
      c.fillStyle = '#b27754'
      c.fillRect(-21, -21, 42, 42)
      c.fillStyle = '#723422'
      c.fillRect(-10, -10, 20, 20)
      c.restore()
    }
  }),
)
function moulding(g, x, y, z, r, thick, depth) {
  const a = new T.Shape()
  a.absarc(0, 0, r + thick, 0, pi, false)
  a.absarc(0, 0, r, pi, 0, true)
  a.closePath()
  mesh(g, new T.ExtrudeGeometry(a, { depth, curveSegments: 8, bevelEnabled: false }), trim, x, y, z)
}
function windowBay(g, x, y, z, w, h, kind, awning = false) {
  const arch = kind === 'round',
    door = kind === 'door',
    r = w / 2
  panel(g, door ? shopfront : arch ? rounded : rectangular, x, y + h / 2, z + 0.025, w, h)
  if (arch) {
    moulding(g, x, y + h - r, z + 0.035, r, 0.12, 0.12)
    for (const s of [-1, 1])
      box(g, trim, x + s * (r + 0.062), y + (h - r) / 2, z + 0.069, 0.126, h - r, 0.137)
  } else if (!door) box(g, deepBrick, x, y + h + 0.036, z + 0.04, w + 0.16, 0.088, 0.105)
  box(g, trim, x, y - 0.06, z + 0.095, w + 0.21, 0.13, 0.23)
  if (y > 4 && y < 17) panel(g, diamonds, x, y - 0.32, z + 0.029, w, 0.29)
  if (awning) {
    box(g, 0x245342, x, y + h - 0.76, z + 0.385, w + 0.11, 1.67, 0.065).rotation.x = -0.445
    box(g, 0x284339, x, y + h - 1.54, z + 0.744, w + 0.13, 0.116, 0.08)
    for (const s of [-1, 1]) box(g, iron, x + s * r, y + h - 1.48, z + 0.36, 0.037, 0.04, 0.74)
  }
}
function wingBays(g, offset, count, step, z, end) {
  const w = count * step
  for (let j = 0; j < count; j++) {
    const x = offset + step * (j - (count - 1) / 2)
    windowBay(g, x, 0.59, z, 2.44, 4.14, 'door')
    windowBay(g, x, 6.64, z, 1.53, 2.61, 'square', !end && j % 3 !== 0)
    windowBay(g, x, 10.94, z, 1.51, 2.65, 'round')
    moulding(g, x, 13.07, z + 0.042, 1.27, 0.157, 0.18)
    for (const s of [-1, 1]) box(g, stationBrick, x + s * 1.35, 9.42, z + 0.127, 0.227, 7.36, 0.253)
    windowBay(g, x, 15.77, z, 1.52, 1.98, 'square')
    if (j % 2 === 0) {
      box(g, slate, x + 1.49, 3.98, z + 0.18, 0.137, 0.38, 0.28)
      ball(g, glow, x + 1.49, 4.03, z + 0.36, 0.13, 0.16, 0.13)
    }
  }
  for (const y of [1.32, 2.62, 4.12, 5.51, 5.69, 9.94, 10.14, 14.73, 15.17, 17.92, 18.86]) {
    const h = y === 5.51 || y === 14.73 ? 0.21 : 0.092
    box(g, y < 5 ? 0x76504a : trim, offset, y, z + 0.03, w, h, 0.173)
  }
  for (let i = 0; i < Math.ceil(w / 5); i++) {
    const n = Math.ceil(w / 5),
      a = offset - w / 2 + (w * (i + 0.5)) / n
    panel(g, arcade, a, 18.41, z + 0.087, w / n, 0.79)
    panel(g, diamonds, a, 15.01, z + 0.109, w / n, 0.21)
  }
  box(g, slate, offset, 18.94, z + 0.094, w, 0.16, 0.51)
}
function facade(g) {
  // Five recessed bays per wing, with a projecting pavilion at each end.
  box(g, stationBrick, 0, 9.45, -6.2, 56, 18.9, 12.4)
  box(g, granite, 0, 0.29, 0.01, 56, 0.58, 0.21)
  for (const s of [-1, 1]) {

    box(g, stationBrick, 24.6 * s, 9.46, 0.17, 6.8, 18.92, 0.52)
    for (const x of [21.21, 27.78]) {
      post(g, slate, (x - 0.28) * s, 9.5, 0.64, 0.053, 19)
    }
    // Red tile slopes and chimneys.
    for (const k of [-1, 1])
      box(g, roofTile, 13.53 * s, 20.13, -6.1 + 3.1 * k, 16.47, 0.17, 6.82).rotation.x = 0.387 * k

    box(g,0x653d31,s*24.65,18.947,-6,7.22,.084,13.4)
  }
  // Projecting centre with a pair of small attic windows in the triangle.
  box(g, stationBrick, 0, 9.81, 0.38, 11.38, 19.62, 0.76)
  const triangle = new T.Shape()
  triangle.moveTo(-5.69, 0)
  triangle.lineTo(0, 5.94)
  triangle.lineTo(5.69, 0)
  triangle.closePath()
  const roof = new T.ExtrudeGeometry(triangle, { depth: 13.21, bevelEnabled: false })
  const uv = roof.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3)
  mesh(g, roof, stationBrick, 0, 19.61, -12.45)
  for (const s of [-1, 1]) {
    box(g, roofTile, s * 2.88, 22.64, -5.88, 8.52, 0.213, 13.74).rotation.z = -s * 0.807
    box(g, slate, s * 2.88, 22.64, 1.035, 8.55, 0.14, 0.145).rotation.z = -s * 0.807

    box(g, stationBrick, s * 5.19, 9.87, 0.52, 0.96, 19.74, 1.061)
  }
  stationSkin(g)
  // White enamel letters fixed to the left return of the projecting pier.
  const sign = cutout(
    texture(192, 2048, (c) => {
      c.fillStyle='#422f2b'
      c.fillRect(48,0,96,2048)
      for(let i=0;i<14;i++){
       c.fillStyle='#251f20';c.fillRect(42,i*142+24,108,5)
       c.fillStyle='#211c1c';c.fillRect(48,i*142+51,86,92)
      }
      c.font = 'bold 149px sans-serif'
      c.textAlign = 'center'
      c.lineWidth = 12
      c.strokeStyle = '#342c29'
      c.fillStyle = '#f0eee3'
      ;[...'CENTRALSTATION'].forEach((ch, i) => {
        c.strokeText(ch, 96, 140 + i * 142)
        c.fillText(ch, 96, 140 + i * 142)
      })
    }),
  )
  panel(g, sign, -5.731, 12.22, 0.824, 1.04, 9.28).rotation.y = -pi / 2
  // Six granite treads and an unfinished oak door at the top landing.
  for (let i = 0; i < 6; i++) {
    const length = 4.8 - i * 0.36
    box(g, granite, 0, i * 0.155 + 0.078, 0.55 + length / 2, 8.9, 0.155, length)
    box(g, 0x666969, 0, 0.155 * i + 0.135, 0.55 + length, 8.92, 0.048, 0.045)
  }
  // Enamel plate beside the right door, above the landing and facing the approach.
  box(g,iron,5.19,2.68,1.072,1.02,.435,.08)
  panel(g,stationEntrancePlate,5.19,2.68,1.115,.98,.392)
  // Deep iron awning with rafters, fascia and tied columns.
  box(g, 0x526561, 0, 4.79, 2.99, 9.7, 0.17, 4.93)
  box(g, 0x517968, 0, 4.58, 5.4, 9.76, 0.45, 0.18)
  for (const y of [4.39, 4.78, 4.88]) box(g, 0x73847c, 0, y, 5.5, 9.89, 0.06, 0.12)
  for (let i = -12; i <= 12; i++) box(g, iron, i * 0.39, 4.58, 3.05, 0.076, 0.24, 4.8)
  for (const s of [-1, 1]) {
    for (const z of [1.23, 4.83]) {
      post(g, iron, s * 4.05, 2.34, z, 0.103, 4.64, 0.077)
      for (const y of [1.22, 3.83, 4.38]) post(g, iron, s * 4.05, y, z, 0.146, 0.11)
      box(g, iron, s * 3.59, 3.98, z, 1.39, 0.091, 0.092).rotation.z = s * 0.74
    }
    box(g, iron, s * 4.73, 4.56, 3, 0.12, 0.32, 4.88)
    box(g, iron, s * 4.11, 1.26, 4.27, 0.065, 0.067, 2.65).rotation.x = 0.39
    for (let j = 0; j < 4; j++) post(g, iron, s * 4.11, 1.18 - j * 0.21, 3.43 + j * 0.63, 0.034, 0.94)
  }
  for (let i = -9; i <= 9; i++) box(g, 0x405e56, i * 0.51, 4.62, 5.51, 0.021, 0.39, 0.04)
  for (const s of [-1, 1]) {
    for (const z of [1.23, 4.83]) {
      post(g, iron, s * 4.05, 2.38, z, 0.172, 3.8, 0.136)
      for (const y of [0.68, 0.93, 3.88, 4.07, 4.21]) post(g, iron, s * 4.05, y, z, 0.231, 0.135)
    }
    for (let i = 0; i < 39; i++) post(g, iron, s * (5.2 + i * 0.258), 1.01, 3.57, 0.018, 1.31)
    for (const y of [0.46, 1.51, 1.68]) box(g, iron, s * 10.08, y, 3.57, 9.86, 0.047, 0.045)
    box(g, granite, s * 10.08, 0.22, 3.57, 9.86, 0.44, 0.47)
  }
  for (const x of [-2, 0, 2]) box(g, glow, x, 4.44, 3.2, 1.15, 0.048, 0.18)

  box(g,0x493d36,9.35,3.83,1.52,5.9,.068,3.1)
  box(g,0x6a7771,9.35,3.756,3.078,6,.131,.113)
  for (const x of [6.76, 11.94]) post(g, iron, x, 1.88, 2.81, 0.076, 3.76)
  box(g, street, -8.67, 3.35, 0.3, 1.68, 0.34, 0.07)
}
const horizon = facadeStrip()
function plant(g, x, z, size) {
  const pruned=(x===-25&&z===10)||(x===-12.8&&z===15.25)
  const trunk = group(g, x, 0, z)
  if(pruned)size=x===-25?4.25:3.85
  if(x===10&&z===15.25)size=8.05
  post(trunk, 0x4c4234, 0, 0.238 * size, 0, 0.17, size * 0.476, 0.094)
  for (let j = 0; j < 9; j++) {
    const limb = group(trunk, 0, size * ((pruned?.34:.24) + (pruned?.104:.19) * rand()), 0, j * 2.4)
    const a=(0.18 + rand() * 0.75)*(pruned?.54:1),
      length = size * (0.27 + 0.146 * rand())
    post(
      limb,
      0x493e2f,
      Math.sin(a) * length * 0.5,
      Math.cos(a) * length * 0.5,
      0,
      0.084,
      length,
      0.027,
    ).rotation.z = -a
    const width = size * (0.295 + rand() * 0.193)*(pruned?.83:1)
    const tuft = group(limb, Math.sin(a) * length, Math.cos(a) * length, 0, rand() * pi)
    for (const angle of [0, pi / 2]) {
      const card = panel(tuft, leaves, 0, 0, 0, width, width * 1.12)
      card.rotation.set(rand() * 0.88 - 0.31, angle, rand() * 1.13 - 0.56, 'YXZ')
    }
  }
  // Flush iron grating and small radial ribs at the existing planting socket.
  post(trunk, 0x4f4c43, 0, 0.001, 0, 0.715, 0.02)
  for (let i = 0; i < 19; i++)
    box(group(trunk, 0, 0.014, 0, (i * pi) / 19), 0x282b27, 0, 0, 0, 1.31, 0.009, 0.044)
}
function lamp(g, x, z) {
  // Cast foot, galvanised shaft and a sealed opal diffuser under a shallow rain cap.
  const enamel=0x253e40, alloy=0x899694
  post(g,enamel,x,.06,z,.172,.12,.15)
  post(g,enamel,x,.45,z,.118,.69,.083)
  for(const s of [-1,1]) for(const k of [-1,1])
    post(g,alloy,x+s*.096,.123,z+k*.096,.016,.027)
  post(g,alloy,x,2.32,z,.069,3.10,.046)
  for(const y of [.76,.83,3.79])post(g,enamel,x,y,z,.093,.052)
  const first=g.children.length
  post(g,enamel,x,3.94,z,.069,.256,.126)
  post(g,0x151d21,x,4.082,z,.14,.044,.18)
  post(g,0xdedbc8,x,4.165,z,.17,.126,.284)
  post(g,0xf2eed9,x,4.334,z,.284,.213,.313)
  for(let i=0;i<4;i++){
    const a=group(g,x,4.27,z,i*pi/2)
    box(a,enamel,.251,0,0,.027,.384,.029).rotation.z=-.37
  }
  post(g,0x162829,x,4.445,z,.363,.041)
  post(g,enamel,x,4.513,z,.356,.102,.194)
  post(g,0x425854,x,4.579,z,.194,.036,.088)
  post(g,enamel,x,4.627,z,.069,.08,.04)
  for(const part of g.children.slice(first))part.traverse(o=>{if(o.isMesh)o.userData.head=true})
}
function platformSeat(g, x, z) {
  const a = group(g, x, 0, z)
  const seat = Math.abs(x) === 6.8 ? 0xc79935 : 0x688479
  for (let j = 0; j < 6; j++) box(a, seat, 0, 0.465, -0.24 + 0.092 * j, 2.38, 0.038, 0.078)
  for (let j = 0; j < 6; j++) box(a, seat, 0, 0.557 + j * 0.081, -0.24 - j * 0.023, 2.38, 0.062, 0.047)
  for (const i of [-0.92, 0.92]) {
    for (const k of [-0.2, 0.2]) post(a, 0x1e4a39, i, 0.32, k, 0.033, 0.64)
    box(a, 0x1e4a39, i, 0.63, 0, 0.053, 0.064, 0.56)
    box(a, 0x1e4a39, i, 0.674, -0.292, 0.05, 0.62, 0.055).rotation.x = -0.14
  }
}
// Keep per-prop vertex ranges inside existing material batches.
function prop(parent,b,kind,draw){
  const first=parent.children.length
  draw()
  if(!b)return
  b.kind=kind
  b.tree=kind==='tree'
  for(let i=first;i<parent.children.length;i++)parent.children[i].traverse(o=>{
    if(o.isMesh)o.userData.prop=b
  })
}
function district(g, boxes, connected) {
  // Retire both the backdrop and its collision volumes on attachment.
  const scenery=[]
  function reserve(start,count,ids){
    const group=new T.Group()
    group.add(...g.children.slice(start))
    scenery.push({group,ids,barriers:boxes.slice(count)})
  }
  g.userData.bankScenery=scenery
  const wall = (x,z,w,d,h=12,seat) => {
    const b={x,z,w,d,h,seat}
    boxes.push(b)
    return b
  }
  const asphalt = roadMap,
    paint = lanePaint
  box(g, pavement, 8.75, -0.135, 16.9, 124.5, 0.26, 40)
  box(g, pavement, 51, -0.14, -23, 41, 0.26, 40)
  facade(g)
  for (const s of [-1, 1]) {
    wall(s * 10.08, 3.57, 9.86, 0.47, 1.68)
    wall(s * 4.08, 3.21, 0.17, 4.34, 4.6)
    for (const dx of [6.8, 9.5, 13.2]) {
      prop(g,wall(s * dx, 4.45, 2.41, 0.63, 1, 0),'bench',()=>platformSeat(g, s * dx, 4.45))
    }
    for (const dx of [5.26, 11.21, 17.4]) {
      prop(g,wall(s * dx, 5.63, 0.24, 0.24, 4.8),'lamp',()=>lamp(g, s * dx, 5.63))
    }
  }
  for (const x of [6.76, 11.94]) wall(x, 2.81, 0.16, 0.16, 3.8)
  wall(0, -6, 56, 14, 24)
  // Low connecting range and pale clock tower flanking the glazed hall toward the canal.
  const link = group(g, 30.75, 0, -18, pi / 2)
  box(link, stationBrick, 0, 3.435, -1.55, 32, 6.87, 3.1)
  box(link, trim, 0, 6.84, 0, 32, 0.32, 0.61)
  wall(29.21, -18, 3.15, 32, 7)
  for (let j = -4; j <= 4; j++) windowBay(link, j * 3.48, 0.61, 0, 2.39, 4.73, 'round')
  const tower = group(g, 28.64, 0, -75.5)
  wall(28.64, -75.5, 5.35, 5.35, 17)
  box(tower, 0xf2eee3, 0, 8.36, 0, 5.35, 16.72, 5.35)
  for (const y of [6.9, 12.58, 13.07, 16.48]) box(tower, 0xb9a68b, 0, y, 0, 5.72, 0.24, 5.72)
  box(tower, 0x253734, 0, 16.78, 0, 6.27, 0.28, 6.27)
  mesh(tower, new T.ConeGeometry(4.44, 1.35, 4).rotateY(pi / 4), 0x445850, 0, 17.55, 0)
  post(tower, slate, 0, 19.01, 0, 0.045, 2.84)
  for (const direction of [0, pi / 2, -pi / 2, pi]) {
    const side = group(tower, 0, 0, 0, direction)
    for (const x of [-1.46, 0, 1.46]) windowBay(side, x, 13.53, 2.68, 0.78, 1.92, 'round')
    mesh(side, new T.CircleGeometry(1.34, 36), slate, 0, 10.05, 2.7)
    mesh(side, new T.CircleGeometry(1.216, 36), face, 0, 10.05, 2.747)
  }
  for (const x of [-23, -4, 15]) {
    box(g, slate, x, 3.99, -27.5, 19, 7.98, 31)
    wall(x, -30, 19, 36)
  }
  box(g, slate, 26.1, 7.92, -28, 2.98, .16, 6.5)
  for (const x of [-48, -30, 29, 53, 66]) {
    prop(g,wall(x, 5, 0.31, 0.31, 4.75),'lamp',()=>lamp(g, x, 5))
    if (x > 39) continue
    for (const s of [-1, 1]) {
      prop(g,wall(x + s * 1.2, 2.1, 2, 0.7, 1.12, 0),'bench',()=>bench(group(g, x + s * 1.2, 0, 2.1)))
    }
  }
  const b = group(g, 15, 0, 37, pi)
  // The recessed corner terraces belong to the plinth, not the walls.
  // Stop at the actual facade and keep the winter garden solid.
  wall(15,54.9,73.6,36)
  wall(15,54.95,81.4,15.78)
  wall(54.34,67.65,5.08,9.7)
  for(const dz of [-2.83,2.83])wall(-26.77,54.95+dz,.66,.72,3.98)
  exchangeExterior(b, { box, group, mesh, panel, texture, cutout, reflection, granite })
  const kit = { mesh, group, box, post, texture, age, granite, asphalt, paint, arrow, pavement }
  const road = frontage(g, wall, kit, connected)
  const { edge } = road
  furnishings(g, wall, kit, play.car ? road : null)
  if (play.bus) stationBus(g, wall, kit)
  for (const s of [-1, 1]) {
    const z = 22.4 + s * 8.6
    box(g, pavement, 86, -0.11, z, 32, 0.21, 3.6)
    for (const x of [70, 101]) box(g, 0xada08e, x, -0.1, z + s * 1.35, 1.8, 1.7, 1.4)
    // The four spans between masonry piers each own their visual vertex
    // ranges in the existing batches and exactly one collision proxy.
    const railZ=z+s*1.27
    for(let x=71;x<99;x+=7){
      const rail=wall(x+3.5,railZ,6.6,.16,1.02)
      rail.rail=s
      for(const y of [.11,.69,.93])
        box(g,dark,x+3.5,y,railZ,6.61,y===.93?.094:.041,.082).userData.rail=rail
      for(let j=0;j<30;j++){
        const bar=post(g,dark,x+.31+j*.22,.4,railZ,.014,.59)
        bar.userData.rail=rail;bar.userData.quayDetail=true
      }
      for(let i=1;i<=5;i++)post(g,dark,x+i*7/6,.46,railZ,.042,.92).userData.rail=rail
    }
    for(let x=71;x<=99;x+=7){
      box(g,granite,x,.425,railZ,.397,.96,.414)
      box(g,0xb1aa99,x,.959,railZ,.469,.136,.492)
      wall(x,railZ,.4,.42,1.02).pier=true
    }
    for(const x of [70.5,99.5]){
      for(const y of [.11,.69,.93])box(g,dark,x,y,railZ,1,y===.93?.094:.041,.082)
      wall(x,railZ,1,.16,1.02)
    }
  }
  // A segmental stone arch spans a continuous water channel below street grade.
  const quay = granite
  for (const x of [71, 99]) {
    box(g, granite, x, -2.36, 8, 0.95, 4.72, 102)
    box(g, 0x424e47, x, -3.96, 8, 1.01, 0.92, 102)
    for (let j = 0; j < 60; j++) {
      const z = -42.15 + j * 1.7
      // The quay coping runs to the bridge piers. Its raised cap must
      // not cut across the connected carriageway or either sidewalk.
      if (connected && z > 12 && z < 33) continue
      box(g, quay, x, 0.037, z, 1.082, 0.208, 1.688)
      box(g, 0xafaba2, x + (x < 85 ? 0.51 : -0.51), 0.123, z, 0.082, 0.05, 1.68)
    }
    box(g, 0x3e4942, x, -3.62, 8, 1.018, 0.2, 102)
    for (let i = -41; i < 58; i += 3.8) {
      if (i > 11 && i < 33) continue
      prop(g,wall(x,i,.37,.37,.63),'bollard',()=>{
      post(g, dark, x, i % 2 ? 0.28 : 0.29, i, 0.132, 0.52)
      post(g, dark, x, 0.57, i, 0.175, 0.1)
      post(g, iron, x, 0.171, i, 0.219, 0.068, 0.161)
      post(g, 0x585753, x, 0.621, i, 0.171, 0.012, 0.144)
      for (let j = 0; j < 4; j++)
        post(
          g,
          0x716e64,
          x + 0.126 * Math.sin((j * pi) / 2),
          0.206,
          i + 0.126 * Math.cos((j * pi) / 2),
          0.021,
          0.029,
        ).userData.quayDetail = true
      })
    }
  }
  // Legacy stand-alone Builder Kit diorama only. The connected map has
  // the surveyed canal, including the actual turns and bridge openings.
  // The old map seam was at z=-43 and 59. Carry the channel walls to the
  // horizon with two simple strips per bank. No new walkable area or blockers.
  if(!connected)for (const side of [-1, 1]) {
    const x = 85 + 14 * side
    for (const [lo, hi] of [
      [-200, -43],
      [59, 200],
    ]) {
      const z = (lo + hi) / 2,
        length = hi - lo
      box(g, granite, x, -2.36, z, 0.95, 4.72, length)
      box(g, 0x424e47, x, -3.96, z, 1.01, 0.92, length)
      box(g, quay, x, 0.037, z, 1.082, 0.208, length)
      if(side===-1 && lo===59){
        box(g,pavement,64.48,-.142,143.25,12.03,.26,113.5)
      }else box(g, pavement, x + side * 6.52, -0.142, z, 12.03, 0.26, length)
    }
  }
  // Continue the bank vertically down to the animated surface. These
  // strips stay below the existing paving, outside the playable footprint.
  for(const z of [86,114]){
    box(g,granite,8.75,-2.36,z,124.5,4.68,.64)
    box(g,0x424e47,8.75,-3.96,z,124.5,.92,.72)
    box(g,0x57635e,8.75,-3.47,z,124.5,.09,.69)
  }
  if(!connected)box(g,granite,-53.5,-2.36,100,.64,4.68,28)
  // Context only. Mirror the contribution polygon at its exact slab grade.
  // Both accepted model formats swap this batch out and restore it on detach.
  // The installation and map rules still own every playable edge.
  const apron = new T.ShapeGeometry(new T.Shape(
    quayBoundary.corners.map(([x,z]) => new T.Vector2(x,-z))
  )).rotateX(-pi/2)
  const { position, uv: apronUV } = apron.attributes
  for (let i=0;i<position.count;i++) {
    apronUV.setXY(i,(position.getX(i)+53.5)/4.8,(36.9-position.getZ(i))/4.8)
  }
  mesh(g,apron,pavement,0,-.005,0).userData.apron=true
  // Recessed plinth beneath both stepped wings, including the narrow
  // setback between the building and each contribution's pavement cutout.
  box(g,0x918c81,15,.08,54.9,84,.19,36)
  for (const x of [-23,53]) {
    for (const z of [41.7,68]) {
      box(g,granite,x,.202,z,7.72,.18,9.55)
    }
  }
  const span = 10.9,
    crown = (x) => -3.68 + 3.03 * Math.sqrt(Math.max(0, 1 - (x / span) ** 2))
  const profile = new T.Shape()
  profile.moveTo(-14, -4.55)
  profile.lineTo(-span, -4.55)
  for (let i = 0; i <= 56; i++) {
    const x = span * (i / 28 - 1)
    profile.lineTo(x, crown(x))
  }
  profile.lineTo(span, -4.55)
  profile.lineTo(14, -4.55)
  profile.lineTo(14, -0.04)
  profile.lineTo(-14, -0.04)
  profile.closePath()
  const deck = new T.ExtrudeGeometry(profile, { depth: 20.55, bevelEnabled: false })
  const uv = deck.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4)
  mesh(g, deck, granite, 85, 0, 12.12)
  for (const z of [12.1, 32.7]) {
    for (let i = 0; i < 53; i++) {
      const a = (i * pi) / 53,
        b = ((i + 1) * pi) / 53,
        u = span * Math.cos(a),
        v = span * Math.cos(b)
      const y = crown(u),
        h = crown(v)
      box(
        g,
        i % 2 ? 0xa8a194 : 0xbab4a9,
        85 + (u + v) / 2,
        0.5 * (y + h) + 0.19,
        z,
        Math.hypot(u - v, y - h) * 0.985,
        0.416,
        0.25,
      ).rotation.z = Math.atan2(y - h, u - v)
    }
    box(g, quay, 85, -0.093, z, 28, 0.26, 0.45)
    for (const x of [73, 97]) box(g, granite, x, -1.84, z, 1.09, 4.16, 0.85)
  }
  // Keep the full channel closed to pedestrians other than the player.
  boxes.push(channel)
  wall(85, 46, 27.7, 26, 0.3).channel=true
  box(g, pavement, 101, -0.12, 8, 4, 0.22, 102)
  const bankStart=g.children.length,bankWalls=boxes.length
  // Light plaster massing reserved for a future contribution.
  box(g, 0xe3ded3, 108, 6.42, -9, 12, 12.84, 36)
  box(g, 0xb5b7ad, 108, 13, -9, 12.3, 0.41, 36.4)
  wall(108, -9, 12, 36, 13)
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 3; j++) {
      const y = 2.4 + 3.89 * j,
        z = -24 + i * 3
      box(g, reflection, 101.95, y, z, 0.11, 1.87, 1.29)
      box(g, 0xada999, 101.868, y - 0.95, z, 0.28, 0.123, 1.51)
      box(g, 0xc0bcae, 101.88, y, z, 0.08, 1.92, 0.072)
    }
  for (const y of [0.6, 4.2, 12.2]) box(g, 0xbfb8a8, 101.96, y, -9, 0.35, 0.21, 36)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      box(g, reflection, 103.4 + i * 3, 2.4 + j * 3.89, 9.04, 1.48, 1.87, 0.1)
      box(g, 0xcfcab9, 103.4 + i * 3, 1.45 + j * 3.89, 9.06, 1.6, 0.124, 0.27)
    }
  // The same canal-front mass is visible obliquely from the bridge.
  // Return the cornices and recessed bays around its two exposed corners.
  for (const [x,z,angle,width,count] of [[114,-9,pi/2,36,11],[108,-27,pi,12,4]]) {
    const returnFace=group(g,x,0,z,angle)
    for(const y of [.6,4.2,12.2])box(returnFace,0xbfb8a8,0,y,.04,width,.21,.23)
    for(let i=0;i<count;i++)for(let j=0;j<3;j++){
      const u=width*((i+.5)/count-.5),y=2.4+3.89*j
      panel(returnFace,rectangular,u,y,.045,1.38,1.87)
      box(returnFace,0xada999,u,y-.97,.09,1.58,.12,.18)
    }
  }
  for(const z of [-26.6,-15.5,-3.5,8.6]) {
    box(g,0xcdc6b6,101.91,6.44,z,.28,12.4,.55)
    box(g,0xaaa292,101.84,.47,z,.39,.94,.79)
  }
  panel(g,shopfront,101.83,1.96,6,2.32,3.93).rotation.y=-pi/2
  reserve(bankStart,bankWalls,['south'])
  if(connected){scenery[0].group.visible=false; boxes.splice(bankWalls)}
  // Low relief only, on the far side of the existing OSM building rows.
  // Group stays under the block visibility switch; these are not new lots.
  // Dark ground-level transition behind the quay and bridge. Ends at the existing
  // 3D/map boundary, no fill over the active map once the block is hidden.
  // The near facade sits just in front of the solid building shell.
  const verge = lit(null, 0x708271)
  function skyline(x,z,w,h,yaw,west=false){
    const along=Math.abs(Math.cos(yaw))>.5
    const front=panel(g,horizon,x,z===-88?9.9:h/2,z,w,h)
    if(west||z===-88){
      front.rotation.y=yaw
      front.userData.westProxy=west
      // station-context moves and cuts these two front panels.
      if(!connected||west)for(const [mid,length] of west?[[-79,12],[-31,48]]:[[50.672131,38.655738]]){
        const u=west?-159.04:mid,v=west?mid:-135.04
        box(g,verge,u,h/2,v,west?8:length,h,west?length:8).userData.westProxy=west
        wall(u,v,west?8.1:length,west?length:8.1,h).westProxy=west
      }
      return
    }
    front.rotation.y=yaw
    const u=x-4.04*Math.sin(yaw),v=z-4.04*Math.cos(yaw)
    const back=box(g,verge,u,h/2,v,along?w:8,h,along?8:w)
    const b=wall(u,v,along?w:8.1,along?8.1:w,h)

  }
  if(!connected)for(const [x,z,w,h,band,bw,bd,ids] of [
    [134,-31,99,20,131,6,99,['east','south']],
    [135,66,72,20,131,6,72,['bridge']],
    [167,23,63,18,158,16,18,['south','bridge']]]){
    const start=g.children.length,count=boxes.length
    skyline(x,z,w,h,-pi/2)
    box(g,verge,band,.36,z,bw,.86,bd)
    reserve(start,count,ids)
  }
  if(!connected)skyline(9,120,124,18,pi)
  skyline(-86,-46,78,20,pi/2,true)
  skyline(27,-88,86,20,0)
  if(!connected)skyline(130,-89,60,20,0)
  if(!connected)skyline(126,94,52,20,pi)
  // Contact bands along the bottom of the backdrop occlude distant floor glare.
  if(!connected)for (const [x, z, w, d] of [
    [8.75, 117, 124.5, 6],
    [27, -127, 86, 8],
    [-151, -46, 8, 78],
  ])
    box(g, verge, x, 0.36, z, w, 0.86, d).userData.westProxy=x===-151
  for (const [x, z] of [
    [100, -23],
    [100, -12],
    [100, 4],
    [100, 37],
    [101, 55],
    [61, 36],
    [68, 40],
    [28, -63],
    [40, -60],

  ]) {
    const h = 6 + rand() * 4
    prop(g,wall(x,z,.41,.41,h*.55),'tree',()=>{
    post(g, 0x4f4638, x, h * 0.29, z, 0.18, h * 0.58, 0.08)
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + rand() * 0.2
      panel(
        g,
        leaves,
        x + Math.cos(a) * 1.29,
        h * (0.58 + rand() * 0.23),
        z + Math.sin(a) * 1.18,
        h * 0.82,
        h * 0.83,
      ).rotation.y = a + pi * 0.41
    }
    })
  }
  // Glazed bus shelters, station side and opposite.
  // Small, flush utility covers and curb drains. Positions are illustrative.
  for (const [x, z] of [
    [-8.4, 9.6],
    [4.3, 9.8],
    [18, 10.8],
    [32, 12],
    [52, 3],
    [67, -2],
  ]) {
    post(g, 0x696762, x, 0.001, z, 0.34, 0.011)
    post(g, 0x42433e, x, 0.007, z, 0.31, 0.008)
    for (let j = -4; j <= 4; j++) {
      const width = 2 * Math.sqrt(0.0784 - j * j * 0.0036)
      box(g, 0x747166, x, 0.014, z + j * 0.06, width, 0.007, 0.021)
      box(g, 0x676661, x + j * 0.06, 0.013, z, 0.021, 0.006, width)
    }
    age.contact(x, z, 0.91, 0.92, 0.54)
  }
  const frost = texture(256, 256, (ctx, width, height) => shelterGlass(ctx, width, height, rand))
  const glass = new T.MeshBasicMaterial({
    map: frost,
    color: 0xffffff,
    transparent: true,
    opacity: 0.35,
    forceSinglePass: true,
    depthWrite: false,
  })
  for (const [x, z, len, side] of [
    [-14.3, 45.9, 19, 1],
    [-28.7, 50.65, 17, -1],
  ]) {
    // Local shelter X follows the canal, its opening faces the adjacent bus lane.
    const a = group(g, z, 0, x, side === 1 ? -pi / 2 : pi / 2)
    const first=boxes.length
    // Slender paired fascia, cantilever ribs, dot safety bands and laminated roof.
    for (const side of [-1, 1]) {
      box(a, dark, 0, 3.03, side * 1.62, len + 0.62, 0.129, 0.083)
      box(a, 0xadbcb4, 0, 3.104, side * 1.628, len + 0.63, 0.039, 0.086)
      box(a, 0x89a79e, 0, 2.938, side * 0.9, len + 0.57, 0.032, 0.072)
    }
    for (let j = 0; j <= 8; j++) {
      const x = (j / 8 - 0.5) * len
      box(a, dark, x, 2.93, 0, 0.074, 0.133, 3.24)
      box(a, dark, x, 2.61, -0.46, 0.046, 0.058, 1.56).rotation.x = -0.38
      box(a, 0x7a8786, x, 0.11, -1.2, 0.157, 0.22, 0.167)
      age.contact(z + side * 1.2, along(x), 0.64, 0.82)
    }
    function along(offset) {
      return x + offset * side
    }
    // Each upright bay owns its dots, bands and glass. Posts, the roof
    // and the top fascia survive a broken bay and keep separate collision.
    box(a, glass, 0, 3.057, 0, len + 0.52, 0.045, 3.24)
    for (let i = -len / 2; i <= len / 2; i++) age.contact(z + side * .94, along(i), 1.35, .82, .29)
    const span=len/8
    for(let j=0;j<=8;j++){
      const u=j*span-len/2
      const upright=wall(z+side*1.2,along(u),.12,.12,3)
      upright.post=true
      prop(a,upright,'post',()=>post(a,dark,u,1.5,-1.2,.059,3))
      if(j===8)continue
      const mid=u+span/2
      prop(a,wall(z+1.23*side,along(mid),.068,span-.12,2.9),'pane',()=>{
        box(a,glass,mid,1.57,-1.23,span-.07,2.67,.048)
        for(const y of [.86,1.28,2.82])box(a,y===1.28?0xf9ead0:dark,mid,y,-1.23,span-.07,.061,.08)
        for(let k=.125;k<span-.06;k+=.206)box(a,0xe4efec,u+k,1.45,-1.23,.088,.046,.055)
      })
    }
    for (const s of [-1, 1]) {
      age.waiting(z-.19*side,along(s*len*.26))
      const end=s*len*.5
      prop(a,wall(z+.71*side,along(s*len*.26),.7,2,1.1,-side*pi/2),'bench',()=>bench(group(a,s*len*.26,0,-.71)))
      const upright=wall(z-side*1.2,along(end),.12,.12,3)
      upright.post=true
      prop(a,upright,'post',()=>post(a,dark,end,1.5,1.2,.055,3))
      box(a,dark,end,2.91,0,.075,.11,2.43)
      prop(a,wall(z,along(end),2.28,.075,2.91),'pane',()=>{
        box(a,glass,end,1.55,0,.06,2.7,2.33)
        box(a,dark,end,.19,0,.075,.09,2.33)
        box(a,0xe4e5db,end,1.31,0,.074,.049,2.33)
      })
    }
    age.waiting(z-.72*side,along(-len*.32))
    box(a, dark, -len*.32,2.33,-.91,2.12,.51,.12)
    // Local +Z faces waiting passengers. Plane UVs display the full canvas once.
    panel(a,shelterTimetable,-len*.32,2.33,-.847,2.05,.45)
    const stop={members:boxes.slice(first),parts:[],down:false}
    for(const b of stop.members)b.shelter=stop
    a.traverse(o=>{if(o.isMesh&&!o.userData.prop)o.userData.prop=stop})
  }
  for (const x of [-12.8, 10]) {
    prop(g,wall(x, 15.25, 0.51, 0.51),'tree',()=>plant(g, x, 15.25, x < 0 ? 6.7 : 7.2))
  }
  for (const x of [-44, -25, -8, 23, 39, 62, 99]) {
    const z = x < 0 ? 10 : 11
    if (x !== -8 && x !== 99) {
      prop(g,wall(x, z, 0.51, 0.51),'tree',()=>plant(g, x, z, 6.3 + rand() * 2))
    }
    for (const side of [-1, 1]) {
      if (side < 0 && x > 36 && x < 61) continue
      const pos = x === -44 && side === 1 ? 33.4 : edge(x, side) + side * 0.81
      prop(g,wall(x, pos, 0.31, 0.31, 4.8),'lamp',()=>lamp(g, x, pos))
    }
  }
  extension(g,wall,kit,plant,lamp,platformSeat,prop)
}
export function outdoors(connected=false) {
  const scene = world(false),
    g = group(scene),
    boxes = []
  const m = lit(skyMap)
  m.side = T.BackSide
  m.fog = false
  const sky = new T.Mesh(new T.SphereGeometry(129, 80, 48), m)
  sky.renderOrder = 4 // Let opaque surfaces reject covered sky fragments.
  scene.add(sky)
  district(g, boxes, connected)
  g.userData.connected=connected
  if(connected)for(const b of boxes)if(b.westProxy)b.broken=true
  const fleet=[]
  for(const mesh of g.children.filter(o=>o.userData.vehicle)){
    const {road,bike,seat,proxy,bus,front,tail,joint,spans}=mesh.userData.vehicle
    const {x,z}=mesh.position
    const wall=proxy || {x,z,w:.52,d:1.79,h:1.08}
    if(!proxy)boxes.push(wall)
    scene.add(mesh)
    if(bus)for(const section of [front,tail,joint])batch(section)
    else batch(mesh)
    mesh.traverse(o=>{o.castShadow=false})
    const id=(bus?'bus':bike?'bike':'car')+'-'+fleet.length
    const v={id,mesh,road,bike,seat,wall,x,z,angle:mesh.rotation.y-(bus?pi/2:0)}
    if(bus)Object.assign(v,{bus,front,tail,joint,spans})
    for(const part of spans||[wall])part.vehicle=v
    fleet.push(v)
  }
  for (const b of boxes) {
    if (b.vehicle||b.kind==='pane'||b.post) continue
    const {x,z,w,d} = b
    if (w < 16 && d < 5) age.contact(x, z, w * 0.84 + 0.5, d * 0.97 + 0.45, 0.78)
  }
  batch(g, true)
  // swapWest is attached by batch(). Do not leave an opaque scenery
  // block across Carlsgatan in the absence of an installed Kit street.
  if(connected)for(const o of g.children)o.userData.swapWest?.(true)
  for(const {group} of g.userData.bankScenery){batch(group);g.add(group)}
  for(const b of boxes)if(b.kind==='pane'){
    b.pane=b.parts
    delete b.parts
  }
  for(const b of boxes)if(b.shelter&&b.parts)b.shelter.parts.push(...b.parts)
  const chop = texture(256, 256, (c, w, h) => {
    const a = c.createImageData(w, h)
    for (let i = 0; i < a.data.length; i += 4) a.data.set([rand() * 255, rand() * 255, 0, 255], i)
    c.putImageData(a, 0, 0)
  })
  chop.colorSpace = T.NoColorSpace
  chop.anisotropy = 1
  const ripple = new T.ShaderMaterial({
    transparent:connected,
    uniforms: { time: { value: 0 }, chop: { value: chop }, detail: { value: 1 }, cloud: { value: skyMap } },
    vertexShader: `varying vec3 world;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `varying vec3 world;
    uniform float time,detail;
    uniform sampler2D cloud,chop;
    void main(){
      vec2 p=world.xz;
      vec2 uv=p*vec2(.009,.028);
      vec2 n=texture2D(chop,uv+time*vec2(.003,.008)).rg-.5;
      // One sheet, with a single noise sample in the distance. The expensive
      // reflected ray and its facade/arch tests only run within the blend radius.
      float range=distance(cameraPosition.xz,p);
      float distant=smoothstep(25.,60.,range);
      // West arm beyond the provisional guard, aligned to the local
      // map canal. Only the main channel has a simulated swim state.
      bool west=p.x<71.;
      float bank=smoothstep(.28,2.85,14.-abs(p.x-85.)+n.x*.28);
      float light=smoothstep(-.38,1.56,abs(p.y-22.4)-10.18+n.y*.24);
      vec3 farWater=mix(vec3(.06,.18,.215),vec3(.38,.51,.58),smoothstep(40.,128.,range));
      farWater+=n.y*.065*(1.-smoothstep(54.,120.,range));
      vec3 surface=farWater;
      if(west){
        bank=smoothstep(.04,2.2,14.-abs(p.y-100.)+n.x*.25);
        float sky=.26+.19*n.y+.09*n.x;
        surface=mix(vec3(.016,.09,.11),vec3(.11,.35,.39),sky);
        surface=mix(surface,farWater,smoothstep(40.,100.,range));
      }else if(range<60.) {
      if(detail>.5) n+=(texture2D(chop,uv.yx*1.63-time*vec2(.009,.004)).rg-.5)*.52;
      vec3 v=normalize(cameraPosition-world);
      vec3 r=reflect(-v,normalize(vec3(n.x*.111,1.,n.y*.174)));
      float fresnel=pow(1.-v.y,3.);
      vec3 sky=texture2D(cloud,vec2(atan(r.z,-r.x)/6.283,.5+asin(clamp(r.y,0.,1.))/3.14159)).rgb;
      // Analytic hits against quay walls, white facade and bridge front.
      float tx=(sign(r.x)*13.55+85.-p.x)/(r.x+.0001);
      float height=tx*r.y;
      float along=p.y+tx*r.z;
      vec3 masonry=mix(vec3(.085,.104,.106),vec3(.32,.32,.296),smoothstep(1.,4.,height));
      float pane=step(.49,fract(along/3.))*step(.52,fract((height-4.)/3.89));
      if(r.x>0. && along>-27. && along<9. && height<16.)sky=mix(vec3(.74,.68,.55),vec3(.19,.27,.33),pane);
      if(height<4.3)sky=masonry;
      float tz=(22.4-sign(r.z)*10.3-p.y)/(r.z+.0001);
      float arch=(p.x+r.x*tz-85.)/10.9;
      float clearance=.53+3.03*sqrt(max(0.,1.-arch*arch));
      if(tz>0. && tz<tx && tz*r.y<4.4)sky=tz*r.y<clearance?vec3(.025,.05,.056):vec3(.27,.244,.21);
      vec3 c=mix(vec3(.012,.084,.091),sky,.14+fresnel*.53+n.y*.062);
      float glint=pow(max(0.,dot(r,normalize(vec3(-10.,14.,12.)))),290.);
      surface=mix(c+glint*1.6,farWater,distant);
      }
      gl_FragColor=vec4(surface*(.24+.76*light)*(.58+.42*bank),1.);
      ${connected?`// Fade from the preserved up-close bridge reflection to the same
      // water layer as the adjoining canal. Never cover the river ends
      // with the former hard-edged rectangular patch.
      float left=west?min(p.x+53.5,71.-p.x):min(p.y+43.,59.-p.y);
      gl_FragColor.a=smoothstep(.04,west?11.:15.,left);
      if(left<=.04)discard;`:''}
      #include <colorspace_fragment>
    }`,
  })
  const channelDeck=connected?new T.PlaneGeometry(28,102).translate(0,-8,0):new T.PlaneGeometry(28,400)
  const westDeck=new T.PlaneGeometry(124.5,28).translate(-76.25,-100,0)
  const canal = new T.Mesh(mergeGeometries([channelDeck,westDeck]),ripple)
  channelDeck.dispose()
  westDeck.dispose()
  if(connected)canal.renderOrder=-2
  canal.rotation.x = -pi / 2
  canal.position.set(85, -4.21, 0)
  scene.add(canal)
  const people = [
    actor(scene, 1, -4.8, 6.65, -0.31),
    actor(scene, 2, 2.1, 5.85, -1.02),
    actor(scene, 3, -8.7, 7.3, 0.48),
  ]
  for (const [i, x, z] of [
    [4, -17, 8],
    [5, 11, 7.65],
    [6, 22, 12.4],
    [7, 36, 8.6],
    [8, -35, 7],
    [9, 58, 8.1],
    [10, 49, 10.8],
    [11, 2, 12.1],
    // Append only: existing social and wallet IDs follow array order.
    [12, -20.5, 11.6],
    [13, 17.6, 6.7],
    [14, 59, -19.5],
    [15, -20.5, 32.2],
  ]) {
    const p = actor(scene, i, x, z, pi / 2,i===14?'trump':i===15?'huang':null)
    p.walker = true
    p.route = i >= 12 ? 6 : 8 + (i % 4) * 2
    p.additional = i >= 12
    p.direction = p.initialDirection = i % 2 ? 1 : -1
    people.push(p)
  }
  const fineMetal = g.children.filter((child) => child.userData.quayDetail)
  function detail(pressure) {
    ripple.uniforms.detail.value = pressure ? 0 : 1
    // The map handoff is still controlled by the parent group's visibility.
    // The minimal rails remain. Only sub-pixel spindles and bollard bolts retire.
    for (const mesh of fineMetal) mesh.visible = !pressure || sky.position.x > (mesh.visible ? 18 : 26)
  }
  return { fleet, scene, sky, people, boxes, ripple, block: g, canal, detail }
}
function bench(g) {
  for (const x of [-0.79, 0.79]) {
    for (const z of [-0.2, 0.2]) box(g, dark, x, 0.23, z, 0.078, 0.46, 0.075)
    box(g, dark, x, 0.63, -0.232, 0.057, 0.79, 0.07).rotation.x = -0.097
    box(g, dark, x, 0.389, 0, 0.09, 0.09, 0.59)
  }
  for (let i = 0; i < 4; i++) box(g, wood, 0, 0.457, -0.19 + 0.141 * i, 1.99, 0.062, 0.123)
  for (let i = 0; i < 3; i++) box(g, wood, 0, 0.63 + i * 0.149, -0.199 - i * 0.017, 1.99, 0.131, 0.058)
}
export function waitingRoom() {
  const scene = world(true),
    g = group(scene),
    props = group(scene)
  box(g, tile, 0, -0.11, 0, 8.5, 0.22, 6.4)
  for (const [x, z, r, w] of [
    [0, -3, 0, 8],
    [-4, 0, pi / 2, 6],
    [4, 0, -pi / 2, 6],
    [0, 3, pi, 8],
  ]) {
    const a = group(g, x, 0, z, r)
    box(a, brick, 0, 3, -0.13, w, 6, 0.26)
    for (const y of [0.18, 0.52, 4.79])
      box(a, y === 0.18 ? 0x72422d : stone, 0, y, 0.045, w, y === 0.18 ? 0.36 : 0.105, 0.11)
    if (z === 3) {
      box(a, dark, 0, 1.45, 0.065, 1.8, 2.9, 0.13)
      for (const side of [-1, 1]) box(a, wood, side * 0.45, 1.39, 0.14, 0.845, 2.72, 0.05)
      box(a, lit(lettering('UTGÅNG', '#09614e', 'white', 117)), 0, 3.18, 0.1, 1.36, 0.3, 0.1)
    } else {
      for (const i of x === 0 ? [-1, 0, 1] : [-0.56, 0.56]) arch(a, i * 2.52, 1.1, 0, 0.875, 2.18, true)
    }
  }
  const red = 0x9d3021
  for (const z of [-2.84, 0, 2.84]) {
    box(g, red, 0, 4.91, z, 8, 0.22, 0.21)
    for (const sign of [-1, 1]) {
      box(g, red, sign * 2, 5.31, z, 4.24, 0.17, 0.2).rotation.z = -sign * 0.24
      box(g, red, sign * 3.47, 4.42, z, 1.53, 0.145, 0.16).rotation.z = sign * 0.79
      post(g, dark, sign * 2, 4.4, z, 0.026, 0.87)
      post(g, dark, sign * 2, 4.05, z, 0.31, 0.16, 0.06)
      ball(g, glow, sign * 2, 3.92, z, 0.168)
    }
    box(g, red, 0, 5.28, z, 0.14, 0.94, 0.18)
  }
  for (let x = -4; x <= 4; x += 0.5) box(g, 0x733c29, x, 5.89, 0, 0.11, 0.14, 6)
  box(g, wood, 0, 6, 0, 8, 0.11, 6)
  batch(g)
  // Soft pools of afternoon light on the floor, independent of dynamic shadows.
  const wash = texture(128, 128, (c) => {
    const d = c.createRadialGradient(64, 64, 5, 64, 64, 64)
    d.addColorStop(0, '#ffcb71cc')
    d.addColorStop(1, '#ffcd7600')
    c.fillStyle = d
    c.fillRect(0, 0, 128, 128)
  })
  const light = new T.MeshBasicMaterial({
    map: wash,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.46,
  })
  for (const x of [-2.5, 0, 2.5]) {
    const plane = new T.Mesh(new T.PlaneGeometry(3, 5), light)
    plane.rotation.x = -pi / 2
    plane.position.set(x, 0.004, -0.44)
    scene.add(plane)
  }
  return {
    scene,
    assemble(items) {
      for (const child of props.children) child.geometry.dispose()
      props.clear()
      for (const { id, x, z, rotation } of items) {
        const a = group(props, x - 4, 0, 3 - z, pi - (rotation * pi) / 180)
        if (id === 'bench') bench(a)
        if (id === 'planter') {
          post(a, 0x925034, 0, 0.225, 0, 0.215, 0.45, 0.31)
          plant(a, 0, 0, 0.92)
        }
        if (id === 'bin') {
          post(a, dark, 0, 0.39, 0, 0.224, 0.78)
          post(a, stone, 0, 0.77, 0, 0.243, 0.047)
        }
        if (id === 'sign') {
          post(a, dark, 0, 0.65, 0, 0.039, 1.3)
          box(a, dark, 0, 0.047, 0, 0.68, 0.09, 0.4)
          box(a, timetable, 0, 1.32, 0, 0.75, 0.19, 0.08)
        }
      }
      batch(props)
      scene.children.find((o) => o.isDirectionalLight).shadow.needsUpdate = true
    },
  }
}

// Build only from the reconstructed, certified profile. Two static material batches.
export function appendQuay(block,scene){
  const [walk,bank,annex,seat]=scene.features
  const g=new T.Group()
  const palette={stone:0xc2b39e,brick:0x985942,concrete:0x98a4a3}
  const pavers=new T.MeshLambertMaterial({map:pavement,color:walk.material==='stone'?0xfffaf4:0xbacace})
  function prism(face,material){
    const shape=new T.Shape(face.outlineXZ.map(([x,z])=>new T.Vector2(x,-z)))
    const geo=new T.ExtrudeGeometry(shape,{depth:face.height,bevelEnabled:false}).rotateX(-Math.PI/2)
    const {position,uv}=geo.attributes
    for(let i=0;i<position.count;i++)
      uv.setXY(i,(position.getX(i)+53.5)/4.8,(36.9-position.getZ(i))/4.8)
    mesh(g,geo,material,0,face.baseY,0)
  }
  prism(walk,pavers)
  prism(bank,palette[bank.material])
  prism(annex,palette[annex.material])
  prism(seat,palette[seat.material])
  // Short copper eaves and deep window reveals on the new, original annex.
  const roof=annex.height-.005
  box(g,copper,18,roof-.15,75.5,56.22,.29,5.2)
  box(g,stone,18,roof-.39,78.09,56,.15,.2)
  for(let x=-10;x<=46;x+=4){
    box(g,palette[annex.material],x,roof/2,78.09,.31,roof-.49,.23)
    box(g,stone,x,roof-.58,78.14,.41,.2,.29)
    box(g,0x625e56,x,.32,78.14,.4,.64,.27)
    box(g,0x35484a,x,roof+.015,75.5,.08,.055,5)
  }
  box(g,dark,18,.25,78.015,56,.5,.06)
  const levels = Math.max(1,Math.floor(roof/2.88))
  for(let x=-8;x<46;x+=4)for(let level=0;level<levels;level++){
    const y=(level+.5)*roof/levels+.04
    box(g,0x30474b,x,y,78.04,2.05,2,.1)
    box(g,0x526f7b,x,y,78.1,1.81,1.78,.04)
    box(g,0x869da0,x,y+.62,78.125,1.79,.49,.02)
    box(g,stone,x,y-1,78.15,2.23,.13,.32)
    box(g,dark,x,y,78.14,.08,1.8,.08)
    box(g,dark,x,y+.37,78.14,1.86,.07,.08)
  }
  // The original exchange now owns its rear windows. Finish the two
  // exposed returns of the contributor's annex at the selected height.
  for (const side of [-1,1]) {
    const end=group(g,18+side*28,0,75.5,side*pi/2)
    for (const u of [-1.12,1.12]) for (let level=0;level<levels;level++) {
      const y=(level+.5)*roof/levels+.04
      box(end,0x30474b,u,y,.04,1.48,2,.1)
      box(end,0x75979b,u,y,.1,1.26,1.78,.04)
      box(end,stone,u,y-1,.12,1.59,.16,.24)
    }
  }
  for(let i=0;i<4;i++){
    const [x,z]=bank.outlineXZ[i],[u,v]=bank.outlineXZ[i+1]
    const length=Math.hypot(u-x,v-z)
    const along=group(g,(x+u)/2,0,(z+v)/2,-Math.atan2(v-z,u-x))
    box(along,dark,0,1.14,.2,length,.08,.36)
    for(let t=1;t<length-.3;t+=3)box(along,0x726e65,t-length/2,.55,.4,.095,1.11,.068)
  }
  batch(g)
  const patches=block.children.filter(o=>o.userData.swapApron)
  for(const o of patches)o.userData.swapApron(true)
  block.add(g)
  return ()=>{
    block.remove(g)
    for(const o of patches)o.userData.swapApron(false)
    for(const m of g.children){m.geometry.dispose();m.material.dispose()}
  }
}
