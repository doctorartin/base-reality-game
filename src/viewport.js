import { geographic, localPoint, metresAt, wrap } from './exterior.js'
import { limits } from './draft.js'

// Spherical Mercator in degrees of longitude. Y increases southwards.
// Keep X unwrapped during a gesture. Wrap only at the display/data boundary.
const rad = Math.PI / 180
export const maxLat = Math.atan(Math.sinh(Math.PI)) / rad
const clamp = (a, b, v) => Math.max(a, Math.min(b, v))
export const northing = (lat) => -Math.asinh(Math.tan(clamp(-maxLat, maxLat, lat) * rad)) / rad
export const latitude = (y) => -Math.atan(Math.sinh(y * rad)) / rad
export const inScene = ([x, z]) => x >= limits[0] && x <= limits[1] && z >= limits[2] && z <= limits[3]
export const toScene = ([lon, lat]) => localPoint([wrap(lon), lat])

export class Viewport {
  constructor(w, h, point, groundScale) {
    this.size(w, h)
    this.go(point, groundScale)
  }
  size(w, h) {
    this.w = w
    this.h = h
    this.mid = [w / 2, h / 2]
    this.maxScale = 360 / w
    this.scale = Math.min(this.scale || this.maxScale, this.maxScale)
  }
  go([lon, lat], groundScale) {
    this.x = wrap(lon)
    this.y = northing(lat)
    this.scale = clamp(0.025 / 111320, this.maxScale, groundScale / metresAt(lat)[0])
  }
  get center() {
    return [this.x, latitude(this.y)]
  }
  get metres() {
    return metresAt(this.center[1])[0] * this.scale
  }
  at([u, v]) {
    return [this.x + (u - this.mid[0]) * this.scale, latitude(this.y + (v - this.mid[1]) * this.scale)]
  }
  project([lon, lat], repeat = true) {
    const dx = lon - this.x
    return [
      this.mid[0] + (repeat ? wrap(dx) : dx) / this.scale,
      this.mid[1] + (northing(lat) - this.y) / this.scale,
    ]
  }
  scene(p) {
    return this.project(geographic(p))
  }
  // Map the geographic point previously under "from" to "to", including a
  // simultaneous change of pinch centre and distance. No zoom-level rounding.
  move(factor, to = this.mid, from = to) {
    // Use projected coordinates directly, including when a gesture starts
    // in the margin above or below the world on a tall phone.
    const x = this.x + (from[0] - this.mid[0]) * this.scale
    const y = this.y + (from[1] - this.mid[1]) * this.scale
    this.scale = clamp(0.025 / 111320, this.maxScale, this.scale * factor)
    this.x = wrap(x - (to[0] - this.mid[0]) * this.scale)
    this.y = clamp(-180, 180, y - (to[1] - this.mid[1]) * this.scale)
  }
}
export function draftCenter(q) {
  const point = [(q.l + q.r) / 2, (q.t + q.d) / 2]
  return q.local ? geographic(point) : [wrap(point[0]), point[1]]
}
export function corners(view, q) {
  if (q.local) return q.corners.map((p) => view.scene(p))
  const offset = view.x + wrap((q.l + q.r) / 2 - view.x) - (q.l + q.r) / 2
  return q.corners.map(([x, y]) => view.project([x + offset, y], false))
}
export function delta(view, local, a, b) {
  const point = (p) => (local ? toScene(view.at(p)) : view.at(p))
  const [x, y] = point(a),
    [u, v] = point(b)
  return [u - x, local ? v - y : y - v]
}
