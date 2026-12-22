import {edge as southEdge} from './malmo/places.js'
import {inStockholm} from './stockholm/places.js'
import { planner, greenAreas, overlay } from './planner.js'
import * as T from 'three'
import packed from './malmo.gz'
import {registerRegionalMap} from './creator/reference.js'

const water = '#85c2dd',
  ink = '#21405b'
const { min, max, hypot } = Math
// Approximate inner canal courses through OSM bridge midpoints, in local metres.
const canals = [
  [
    [-415, 72],
    [-50, 100],
    [85, 100],
    [85, 23],
    [83, -156],
    [100, -280],
    [190, -820],
    [535, -818],
    [715, -540],
    [808, -175],
    [840, 236],
    [699, 473],
    [465, 570],
    [228, 660],
    [119, 518],
    [105, 243],
    [85, 100],
  ],
  [
    [119, 518],
    [160, 879],
    [222, 1195],
  ],
  [
    [160, 879],
    [-105, 911],
  ],
]
function distance(path, x, z) {
  let nearest = Infinity
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1],
      [u, v] = path[i],
      dx = u - a,
      dz = v - b
    const t = max(0, min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
    nearest = min(nearest, hypot(x - a - dx * t, z - b - dz * t))
  }
  return nearest
}
export async function makeMap(scene,spawnHere) {
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const { roads, land, buildings } = await new Response(stream).json()
  const index = new Map()
  const key = (a, b) => a * 10000 + b
  function subscribe(obj, path) {
    const [l, t, r, b] = bounds(path)
    for (let i = Math.floor(l / 150); i <= Math.floor(r / 150); i++)
      for (let j = Math.floor(t / 150); j <= Math.floor(b / 150); j++) {
        const id = key(i, j)
        if (!index.has(id)) index.set(id, [])
        index.get(id).push(obj)
      }
  }
  for (const r of roads) subscribe(r, r[3])
  for (const p of buildings) subscribe(p, p)
  function nearby(x, z, d) {
    const set = new Set()
    for (let i = Math.floor((x - d) / 150); i <= Math.floor((x + d) / 150); i++)
      for (let j = Math.floor((z - d) / 150); j <= Math.floor((z + d) / 150); j++)
        for (const obj of index.get(key(i, j)) || []) set.add(obj)
    return [...set]
  }
  function paint(canvas, x, z, size, pick, heading = 0) {
    const ctx = canvas.getContext('2d',{willReadFrequently:true}),
      w = canvas.width,
      k = w / size
    ctx.setTransform(k, 0, 0, k, w / 2 - x * k, canvas.height / 2 - z * k)
    ctx.lineJoin = ctx.lineCap = 'round'
    function trace(path, colour, width = 0) {
      ctx.beginPath()
      for (const [a, b] of path) ctx.lineTo(a, b)
      if (width) {
        ctx.lineWidth = width
        ctx.strokeStyle = colour
        ctx.stroke()
      } else {
        ctx.fillStyle = colour
        ctx.fill()
      }
    }
    ctx.fillStyle = water
    ctx.fillRect(x - size, z - size, 2 * size, 2 * size)
    for (const p of land) trace(p, '#e1eadc')
    for (const path of canals) trace(path, water, 27)
    const objects = nearby(x, z, size * 0.5)
    const ways = objects.filter((o) => typeof o[0] === 'number')
    for (const p of objects) if (typeof p[0] !== 'number') trace(p, '#bbc7c8')
    for (const r of ways) trace(r[3], '#a2b3b7', r[2] + 1.8)
    for (const r of ways) trace(r[3], r[2] >= 8 ? '#fff3c7' : '#ffffff', r[2])
    if(pick===null)return
    const placed = []
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const font = pick ? (size * 14) / Math.max(innerWidth, innerHeight) : 3.36
    ctx.font = 'bold ' + font + 'px sans-serif'
    for (const [, name, , path] of ways.sort((a, b) => b[2] - a[2])) {
      if (!name) continue
      const width = ctx.measureText(name).width
      let best,
        score = Infinity
      for (let i = 1; i < path.length; i++) {
        const [a, b] = path[i - 1],
          [u, v] = path[i],
          len = hypot(u - a, v - b)
        if (!len) continue
        const t = max(0.16, min(0.84, ((x - a) * (u - a) + (z - b) * (v - b)) / len ** 2))
        const px = a + t * (u - a),
          pz = b + t * (v - b),
          dist = hypot(px - x, pz - z)
        if (dist < score) {
          score = dist
          best = [px, pz, Math.atan2(v - b, u - a)]
        }
      }
      if (!best || score > size * 0.66) continue
      const [a, b, angle] = best
      if (placed.some(([u, v, n]) => hypot(a - u, b - v) < (n === name ? size * 0.38 : width * 0.61)))
        continue
      placed.push([a, b, name])
      ctx.save()
      ctx.translate(a, b)
      ctx.rotate(angle + (Math.cos(angle + heading) < 0 ? Math.PI : 0))
      ctx.lineWidth = font * 0.28
      ctx.strokeStyle = 'white'
      ctx.strokeText(name, 0, 0)
      ctx.fillStyle = ink
      ctx.fillText(name, 0, 0)
      ctx.restore()
    }
    if (pick) overlay(ctx,k)
    else if(flat.value)greenAreas(ctx,k)
  }
  const floor = document.createElement('canvas')
  floor.width = floor.height = 1536
  const tex = new T.CanvasTexture(floor)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const flat = { value: false }
  const mesh = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshBasicMaterial({ map: tex, fog: false }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = -0.022
  mesh.renderOrder = 3 // Only shade map pixels still visible beyond the pavement.
  scene.add(mesh)
  // Same street-mode footprint as the single water sheet, beyond the 130 m far
  // plane in either direction from the quay. The overhead map remains complete.
  mesh.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 ground;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n ground=(modelMatrix*vec4(position,1.)).xyz;',
      )
    shader.uniforms.flatMapView = flat
    shader.fragmentShader =
      'uniform bool flatMapView;varying vec3 ground;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n if(!flatMapView&&((abs(ground.x-85.)<14. && abs(ground.z)<200.) || (ground.x>=-53.5 && ground.x<71. && abs(ground.z-100.)<14.))) discard;',
      )
  }
  let labelYaw = 0,
    cx = Infinity,
    cz = Infinity
  floor.addEventListener('contextrestored',()=>{cx=Infinity})
  const source={land,canals,nearby,roads}
  registerRegionalMap(source)
  const open = planner(source,spawnHere)
  return {
    terrain:(canvas,x,z,size)=>paint(canvas,x,z,size,null),
    update(x, z, yaw, overhead = false,driving=false) {
      // Do not lay the old sheet over rendered pavements or the harbour.
      // Keep it for pinch-overview and legacy off-map community parcels.
      const here=this.south&&southEdge(x,z)>-.04
      mesh.visible=!this.places?.added&&!inStockholm(x,z)&&(overhead||!here)
      if(!mesh.visible)return
      // One reusable floor follows the vehicle. Repaint only on cell change.
      const size=driving?340:200
      if(flat.value!==overhead||mesh.scale.x!==size/200)cx=Infinity
      mesh.scale.setScalar(size/200)
      flat.value = overhead
      if (hypot(cx - x, cz - z) > (driving?34:10) || Math.cos(labelYaw - yaw) < 0.35) {
        labelYaw = yaw
        const road = nearby(x, z, 70)
          .filter((r) => typeof r[0] === 'number' && r[1])
          .sort((a, b) => distance(a[3], x, z) - distance(b[3], x, z))[0]
        this.nearest = road && distance(road[3], x, z) < 65 ? road[1] : 'Street map'
        cx = x
        cz = z
        if(overhead&&here)this.south.radar(floor.getContext('2d'),x,z,floor.width/size,true)
        else paint(floor, x, z, size, false, yaw)
        tex.needsUpdate = true
        mesh.position.x = x
        mesh.position.z = z
      }
    },
    invalidate(){cx=Infinity},
    open,
  }
}
function bounds(path) {
  const a = path.map((p) => p[0]),
    b = path.map((p) => p[1])
  return [min(...a), min(...b), max(...a), max(...b)]
}
