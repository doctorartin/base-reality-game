import { attachment } from './blocks.js'
const [west, north, seam, south] = attachment.bounds
import { gps, rectangle } from './draft.js'

// The original three rectangles and the approved junction, with the half-metre seam
// dissolved for overlay and shared-edge reporting. Coordinates in world metres.
export const built = [[-53.5, -3, 71.5, 36.9], [30.5, -43, 71.5, -3], [71, 12, 102, 32], attachment.bounds]
export const footprint = [
  [-53.5, -3],
  [30.5, -3],
  [30.5, -43],
  [71.5, -43],
  [71.5, 12],
  [102, 12],
  [102, 32],
  [71.5, 32],
  [71.5, 36.9],
  [seam, 36.9],
  [seam, south],
  [west, south],
  [west, north],
  [seam, north],
]
const original = footprint.slice()
export let addition
export function installFootprint(unit) {
  addition = unit
  footprint.splice(0, footprint.length, ...original)
  if(unit) footprint.splice(8,3,...unit.corners.slice(1))
}
export const onBlock = (x, z) => built.some(([l, t, r, b]) => x >= l && x <= r && z >= t && z <= b)
export function localPoint([lon, lat]) {
  const n = (lat - 55.60888) * 111320,
    e = (lon - 12.99891) * 63000
  return [-15 - 0.961 * n + 0.275 * e, 25 - 0.275 * n - 0.961 * e]
}
export const geographic = (p) => gps(p).reverse()
export const wrap = (lon) => lon - 360 * Math.floor((lon + 180) / 360)
export function metresAt(lat) {
  const rad = Math.PI / 180,
    e2 = 0.0066943799901413165,
    k = 1 - e2 * Math.sin(lat * rad) ** 2
  return [(rad * 6378137 * Math.cos(lat * rad)) / Math.sqrt(k), (rad * 6378137 * (1 - e2)) / k ** 1.5]
}
const positions = ({ l, t, r, d }) => [
  [l, t],
  [r, t],
  [r, d],
  [l, d],
]
function ring(points) {
  const out = [...points].reverse()
  return [...out, out[0]]
}
function poly(points) {
  return { type: 'Polygon', coordinates: [ring(points)] }
}
const tooLarge = 'Too large. Maximum 100 m per side and 4,000 m².'
const overlap = 'Overlaps the built area. Move outside green or share an edge.'
export function localDraft(a, b) {
  const q = rectangle(a, b, true)
  if (![...a, ...b].every(Number.isFinite)) q.error = 'Invalid coordinates.'
  if ((addition && polygonIn(addition.corners,q).length) || built.some(([l, t, r, d]) => q.l < r && q.r > l && q.t < d && q.d > t))
    q.error = q.error?.startsWith('Too large')
      ? 'Too large and overlaps green. Redraw a smaller box outside it.'
      : overlap
  q.local = true
  q.geometry = poly(q.corners.map(geographic))
  q.joins = []
  if (q.error) return q
  for (let i = 0; i < footprint.length; i++) {
    const p = footprint[i],
      end = footprint[(i + 1) % footprint.length]
    const segment = clip(p, end, q)
    if (segment && String(segment[0]) !== String(segment[1])) q.joins.push(segment)
  }
  return q
}
// Geographic drafts are bounded by meridians and parallels. Use the widest
// parallel for the side cap, and integrate ellipsoid radii for metric sizes.
export function globalDraft([x, y], [u, v]) {
  const raw = Math.min(x, u),
    l = wrap(raw),
    r = l + Math.abs(x - u),
    t = Math.max(y, v),
    d = Math.min(y, v)
  const mid = (t + d) / 2
  const [w, h] = metresAt(mid),
    [wt, ht] = metresAt(t),
    [wd, hd] = metresAt(d)
  const width = w * (r - l),
    height = ((t - d) * (ht + 4 * h + hd)) / 6,
    area = ((r - l) * (t - d) * (wt * ht + 4 * w * h + wd * hd)) / 6
  const q = {
    l,
    r,
    t,
    d,
    width,
    height,
    area,
    local: false,
    joins: [],
    error: '',
    id: 'WGS-' + [l, t, r, d].map((k) => k.toFixed(8)).join('_'),
  }
  q.corners = positions(q)
  if (![x, y, u, v].every(Number.isFinite) || t >= 90 || d <= -90 || r - l >= 180)
    q.error = 'Keep the rectangle inside the poles and zoom in.'
  else if (Math.min(wt, wd) * (r - l) < 3 - 1e-7 || height < 3 - 1e-7)
    q.error = 'Draw at least 3 m on each side.'
  else if (Math.max(wt, wd) * (r - l) > 100 + 1e-7 || height > 100 + 1e-7 || area > 4000 + 1e-6)
    q.error = tooLarge
  else if (Math.abs(l - 13) < 0.2 && Math.abs(mid - 55.61) < 0.15) {
    // The local extract has a rotated grid. Never let a world-mode selection
    // bypass the validated footprint, even when the centre is outside it.
    const shape = q.corners.map(localPoint)
    if (addition && polygonIn(addition.corners.map(geographic), {l,r,t:d,d:t}).length) q.error = overlap
    if (built.some(([l, t, r, d]) => polygonIn(shape, { l, t, r, d }).length)) q.error = overlap
  }
  q.geometry =
    r <= 180
      ? poly(q.corners)
      : {
          type: 'MultiPolygon',
          coordinates: [
            [ring(positions({ ...q, r: 180 }))],
            [ring(positions({ ...q, l: -180, r: r - 360 }))],
          ],
        }
  return q
}
export function preset(center, local) {
  const [x, y] = center
  if (local) return localDraft([x - 30, y - 14], [x + 30, y + 14])
  const [w, h] = metresAt(y)
  return globalDraft([x - 30 / w, y + 14 / h], [x + 30 / w, y - 14 / h])
}
// Parametric clipping also catches ways whose vertices lie outside the draft.
function clip([x, y], [u, v], q) {
  let lo = 0,
    hi = 1
  for (const [base, step, l, r] of [
    [x, u - x, q.l, q.r],
    [y, v - y, q.t, q.d],
  ]) {
    if (!step) {
      if (base < l || base > r) return null
      continue
    }
    const a = (l - base) / step,
      b = (r - base) / step
    lo = Math.max(lo, Math.min(a, b))
    hi = Math.min(hi, Math.max(a, b))
    if (lo > hi) return null
  }
  return [lo, hi].map((k) => [x + (u - x) * k, y + (v - y) * k])
}
function polygonIn(points, q) {
  for (const [axis, value, s] of [
    [0, q.l, 1],
    [1, q.t, 1],
    [0, q.r, -1],
    [1, q.d, -1],
  ]) {
    const out = []
    let p = points.at(-1)
    for (const end of points) {
      const inside = (v) => (v[axis] - value) * s >= 0
      if (inside(p) !== inside(end)) {
        const k = (value - p[axis]) / (end[axis] - p[axis])
        out.push([p[0] + k * (end[0] - p[0]), p[1] + k * (end[1] - p[1])])
      }
      if (inside(end)) out.push(end)
      p = end
    }
    points = out
  }
  const area = points.reduce((a, p, i) => {
    const v = points[(i + 1) % points.length]
    return a + p[0] * v[1] - v[0] * p[1]
  }, 0)
  return Math.abs(area) > 1e-12 ? points : []
}
export function context(q, objects, sample) {
  if (!q.local && sample) {
    const [w, s, e, n] = sample.box
    const bounds = { l: Math.max(w, q.l), r: Math.min(e, q.r), t: Math.max(s, q.d), d: Math.min(n, q.t) }
    if (bounds.r > bounds.l && bounds.d > bounds.t) {
      const streets = [],
        roadJoins = []
      for (const [osmWay, name, width, path] of sample.roads) {
        const segmentsLonLat = []
        for (let i = 1; i < path.length; i++) {
          const segment = clip(path[i - 1], path[i], bounds)
          if (!segment || String(segment[0]) === String(segment[1])) continue
          segmentsLonLat.push(segment)
          for (const [x, y] of segment)
            if (Math.min(Math.abs(x - q.l), Math.abs(x - q.r), Math.abs(y - q.t), Math.abs(y - q.d)) < 1e-10)
              roadJoins.push({ osmWay, lonLat: [x, y] })
        }
        if (segmentsLonLat.length)
          streets.push({ osmWay, name: name || null, displayWidthMetres: width, segmentsLonLat })
      }
      return {
        coverage:
          sample.city +
          ' · ' +
          sample.year +
          ' partial OSM sample. Current streets unknown. Widths illustrative. Empty results mean unknown.',
        streets,
        roadJoins,
        buildings: null,
      }
    }
  }
  if (!q.local)
    return {
      coverage: 'Natural Earth overview only. Exact site conditions unknown.',
      streets: null,
      buildings: null,
      roadJoins: null,
    }
  const streets = [],
    buildings = [],
    roadJoins = []
  for (const row of objects) {
    if (typeof row[0] !== 'number') {
      if (polygonIn(row, q).length) buildings.push({ name: null, outlineXZ: row })
      continue
    }
    const [osmWay, name, width, path] = row,
      segments = []
    for (let j = 1; j < path.length; j++) {
      const segment = clip(path[j - 1], path[j], q)
      if (!segment || String(segment[0]) === String(segment[1])) continue
      segments.push(segment)
      for (const [x, z] of segment) {
        if (Math.min(Math.abs(x - q.l), Math.abs(x - q.r), Math.abs(z - q.t), Math.abs(z - q.d)) < 1e-7)
          roadJoins.push({ osmWay, xz: [x, z], lonLat: geographic([x, z]) })
      }
    }
    if (segments.length)
      streets.push({ osmWay, name: name || null, displayWidthMetres: width, segmentsXZ: segments })
  }
  return {
    coverage:
      'Partial Malmö OSM extract. Empty lists mean unknown. Building outlines include context beyond the cut. Widths are illustrative.',
    streets,
    buildings,
    roadJoins,
  }
}
