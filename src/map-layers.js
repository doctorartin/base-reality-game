import { geographic, wrap } from './exterior.js'
import { toScene, northing } from './viewport.js'
import {malmoExtent} from './creator/reference.js'

const { abs, min, max, hypot } = Math
const sea = '#a9d3e2'
const fade = (t) => max(0, min(1, t))
export const extent = ([a, b, c, d]) => [
  [a, b],
  [c, b],
  [c, d],
  [a, d],
]
export function contains([w, s, e, n], [x, y]) {
  return x >= w && x <= e && y >= s && y <= n
}
export function streetStatus(point, samples) {
  const region = samples.find((s) => contains(s.box, point))
  if (region) return region.city + ' · ' + region.year + ' sample'
  return contains(malmoExtent,toScene(point)) ? 'Malmö · OSM snapshot' : 'Streets unavailable'
}
function path(c, points, color, width = 0) {
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function grid(c, v) {
  const step = (unit) => {
    const base = 10 ** Math.floor(Math.log10(unit))
    return base * (unit / base < 2 ? 2 : unit / base < 5 ? 5 : 10)
  }
  const dx = step(74 * v.scale),
    dy = step(60 * v.scale * Math.cos((v.center[1] * Math.PI) / 180))
  const [left, north] = v.at([0, 0]),
    [right, south] = v.at([v.w, v.h])
  c.fillStyle = '#54777d'
  c.font = '11px system-ui'
  c.textAlign = 'center'
  const fmt = (n, d) => n.toFixed(max(0, -Math.floor(Math.log10(d)))) + '°'
  for (let lon = Math.ceil(left / dx) * dx; lon < right; lon += dx) {
    const x = v.project([lon, 0], false)[0]
    path(
      c,
      [
        [x, 0],
        [x, v.h],
      ],
      '#9eb8bd74',
      1,
    )
    c.fillText(fmt(wrap(lon), dx), x, v.h * 0.32)
  }
  c.textAlign = 'left'
  for (let lat = Math.ceil(south / dy) * dy; lat < north; lat += dy) {
    const y = v.project([0, lat])[1]
    path(
      c,
      [
        [0, y],
        [v.w, y],
      ],
      '#9eb8bd74',
      1,
    )
    c.fillText(fmt(lat, dy), 10, y - 4)
  }
}
function streets(c, v, objects, project, opacity, fallback=false) {
  const m = v.metres
  const ways = []
  c.save()
  c.globalAlpha = opacity
  for (const row of objects) {
    if (typeof row[0] !== 'number') {
      if (m < 2.5) path(c, row.map(project), fallback?'#dcd5cb':'#bfcacb')
      continue
    }
    const [, name, w, points] = row
    if (fallback ? (m>20&&w<8&&!name)||(m>7&&w<5)||(m>3&&w<=3) : (m > 6 && w < 8) || (m > 2.5 && w <= 3)) continue
    ways.push([name, w, points.map(project)])
  }
  ways.sort((a, b) => b[1] - a[1])
  if (m < 4) for (const [, w, p] of ways) path(c, p, fallback?'#d5d3cb':'#adbcc1', w / m + 1.7)
  for (const [, w, p] of ways) {
    if (fallback) {
      path(c, p, '#fff', max(w >= 8 ? 3.2 : w >= 5 ? 2 : 1, w / m))
    } else path(c, p, w >= 8 ? '#fff1c3' : '#fff', max(.95, w / m))
  }
  if (!fallback) streetNames(c, v, ways, false)
  c.restore()
  return ways
}
function streetNames(c, v, ways, fallback) {
  const m = v.metres, used = []
  c.save()
  c.textAlign = 'center'
  c.font = '600 12px system-ui'
  for (const [name, w, p] of ways) {
    if (!name || (fallback ? m>19||w<8&&m>5 : m>8) || (w<5&&m>1)) continue
    let best,
      score = Infinity
    // A name anchored to the last vertex can straddle the junction and
    // appear on the next road. Keep the text inside its own mapped run.
    const inset=fallback&&m<=1 ? c.measureText(name).width*.5+4 : 0
    let total=0,offset=0
    if(inset){
      for(let j=1;j<p.length;j++)total+=hypot(p[j][0]-p[j-1][0],p[j][1]-p[j-1][1])
      if(total<inset*2)continue
    }
    for (let i = 1; i < p.length; i++) {
      const [x, y] = p[i - 1],
        dx = p[i][0] - x,
        dy = p[i][1] - y
      const len = hypot(dx, dy)
      const start=offset
      offset+=len
      if (len < 1 || inset&&(offset<inset||start>total-inset)) continue
      let f = fade(((v.mid[0] - x) * dx + (v.mid[1] - y) * dy) / (len * len))
      if(inset)f=Math.max((inset-start)/len,Math.min(f,(total-inset-start)/len))
      const u = x + dx * f,
        t = y + dy * f
      const dist = hypot(u - v.mid[0], t - v.mid[1])
      if (dist < score) {
        score = dist
        best = [u, t, Math.atan2(dy, dx)]
      }
    }
    if (!best) continue
    const [x, y, a] = best
    if (
      x < 5 ||
      y < 10 ||
      x > v.w - 5 ||
      y > v.h - 10 ||
      (fallback && !contains(malmoExtent, toScene(v.at([x, y])))) ||
      used.some(([u, t, n]) => hypot(u - x, t - y) < (name === n ? 215 : fallback&&m>4?160:93))
    )
      continue
    used.push([x, y, name])
    c.save()
    c.translate(x, y)
    c.rotate(a + (Math.cos(a) < 0 ? Math.PI : 0))
    c.strokeStyle = '#ffffffde'
    c.lineWidth = 3
    c.fillStyle = fallback?'#586263':'#2e5061'
    c.strokeText(name, 0, 0)
    c.fillText(name, 0, 0)
    c.restore()
  }
  c.restore()
}
function clip(c, pts, v) {
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1])
  if (max(...xs) < 0 || min(...xs) > v.w || max(...ys) < 0 || min(...ys) > v.h) return false
  c.save()
  c.beginPath()
  for (const p of pts) c.lineTo(...p)
  c.closePath()
  c.clip()
  return true
}
// All layer vertices, including the rotated Malmö street data, pass through
// the same map projection. Geographic coverage is independent of the zoom.
export function renderAtlas(c, v, { regions, places, samples, scene, footprint, player }) {
  const { w, h } = v,
    m = v.metres
  const land = '#e9eddb',
    span = v.scale * w
  const top = h / 2 + (-180 - v.y) / v.scale,
    bottom = h / 2 + (180 - v.y) / v.scale
  c.lineCap = c.lineJoin = 'round'
  c.textBaseline = 'middle'
  c.fillStyle = '#173844'
  c.fillRect(0, 0, w, h)
  c.save()
  c.beginPath()
  c.rect(0, top, w, bottom - top)
  c.clip()
  c.fillStyle = '#e3edec'
  c.fillRect(0, 0, w, h)
  const overview = fade((v.scale - 0.00013) / 0.001)
  const labels = []
  if (overview) {
    c.globalAlpha = overview
    c.fillStyle = sea
    c.fillRect(0, 0, w, h)
    for (const [, , , points, [l, s, r, n]] of regions) {
      if (northing(n) > v.y + (h / 2) * v.scale || northing(s) < v.y - (h / 2) * v.scale) continue
      for (const shift of [-360, 0, 360]) {
        if (r + shift < v.x - span / 2 || l + shift > v.x + span / 2) continue
        const coords = points.map(([lon, lat]) => v.project([lon + shift, lat], false))
        path(c, coords, land)
        path(c, coords, '#93afae', 0.9)
      }
    }
    c.globalAlpha = 1
  }
  if (overview < 1) {
    c.globalAlpha = 1 - overview
    grid(c, v)
    c.globalAlpha = 1
  }
  const local=p=>v.scene(p)
  regionalLayer(c,v,scene)
  for (const sample of samples) {
    if (m > 18) break
    if (abs(wrap(v.x - sample.center[0])) > span / 2 + 0.02) continue
    const project = (p) => v.project(p)
    const bounds = extent(sample.box).map(project)
    if (!clip(c, bounds, v)) continue
    const opacity = fade((18 - m) / 12)
    c.globalAlpha = opacity
    c.fillStyle = '#e7ede3'
    c.fillRect(0, 0, w, h)
    streets(c, v, sample.roads, project, opacity)
    c.restore()
    path(c, [...bounds, bounds[0]], '#738e93', 1)
  }
  const mark = (name, point, size = 12, bold = false) => {
    const [x, y0] = v.project(point),
      y = y0 + (bold ? 16 : 0)
    if (x < 0 || x > w || y < 0 || y > h || labels.some(([u, t]) => abs(x - u) < 85 && abs(y - t) < 23))
      return
    labels.push([x, y])
    c.textAlign = 'center'
    c.font = '650 ' + size + 'px system-ui'
    c.strokeStyle = '#ffffffde'
    c.lineWidth = 3
    c.strokeText(name, x, y)
    c.fillStyle = bold ? '#006353' : '#385567'
    c.fillText(name, x, y)
  }
  if (m > 6) {
    mark('Malmö', geographic([18, 1]), 13, true)
    if (span < 100) for (const sample of samples) mark(sample.city, sample.center, 13, true)
    if (span > 125) {
      for (const [name, x, y] of [
        ['N. AMERICA', -106, 52],
        ['S. AMERICA', -61, -16],
        ['AFRICA', 19, 5],
        ['ASIA', 91, 48],
        ['AUSTRALIA', 134, -25],
      ])
        mark(name, [x, y], 10)
    } else {
      const zoom = Math.log2(360 / (256 * v.scale))
      for (const [name, x, y, rank] of places)
        if (rank <= zoom + 1 && abs(wrap(x - v.x)) < span / 2) mark(name, [x, y], 11)
      if (span > 5)
        for (const [name, x, y, , bounds] of regions)
          if (bounds[2] - bounds[0] > span * 0.14) mark(name, [x, y], 12)
    }
  }
  if (footprint.length && m < 28 && abs(wrap(v.x - 13)) < span / 2 + 0.02) {
    const ring = footprint.map(local)
    path(c, ring, '#009e556e')
    path(c, [...ring, ring[0]], '#006139', 2.3)
  }
  if (m < 6) {
    c.beginPath()
    c.arc(...local(player), 6, 0, 2 * Math.PI)
    c.fillStyle = '#355eff'
    c.fill()
    c.strokeStyle = 'white'
    c.lineWidth = 2
    c.stroke()
  }
  c.restore()
}

export function regionalLayer(c,v,scene,fallback=false,underlay){
  const {w,h,metres:m}=v,span=v.scale*w
  const local = (p) => v.scene(p)
  const coverage = extent(malmoExtent).map(local)
  if (m < 85 && abs(wrap(v.x - 13)) < span / 2 + 0.12 && clip(c, coverage, v)) {
    const opacity = fallback?1:fade((85 - m) / 60)
    c.globalAlpha = opacity
    c.fillStyle = sea
    c.fillRect(0, 0, w, h)
    for (const p of scene.land) path(c, p.map(local), fallback?'#f0ede7':'#e2ebdd')
    for (const p of scene.canals) path(c, p.map(local), sea, 27 / m)
    underlay?.(c,v)
    let labels
    if (m < 24 || fallback) {
      const [x, z] = toScene(v.center)
      const radius = min(11200, hypot(w, h) * m * 0.52 + 12)
      // At regional scales use the road array directly. No point scanning
      // tens of thousands of building cells to find large roads.
      const rows=fallback&&m>=4?scene.roads:scene.nearby(x,z,radius)
      labels=streets(c, v, rows, local, fallback?1:fade((24 - m) / 15),fallback)
    }
    c.restore()
    // Clip road geometry to the survey, but draw the entire word if
    // its anchor lies inside. The survey boundary can bisect a street.
    if (fallback) streetNames(c, v, labels, true)
    return true
  }
}
