import { footprint, localDraft, globalDraft, wrap } from './exterior.js'

// Only exposed edges can attract a draft. The two green rectangles on the
// bridge overlap, so snapping to their raw boundaries would leave a seam.
const edges = () => footprint.map(([x, z], i) => {
  const [u, v] = footprint[(i + 1) % footprint.length]
  if(x!==u && z!==v) return null
  const vertical = x === u
  return {
    axis: vertical ? 0 : 1,
    value: vertical ? x : z,
    lo: vertical ? Math.min(z, v) : Math.min(x, u),
    hi: vertical ? Math.max(z, v) : Math.max(x, u),
  }
})

// Test the whole moving edge, including when both corners extend past the
// green segment. Work from the original pointer coordinates for every move.
function snap(axis, value, start, end, metresPerPixel) {
  const lo = Math.min(start, end),
    hi = Math.max(start, end)
  let best = Math.min(2.5, 7 * metresPerPixel),
    result = value
  for (const edge of edges()) {
    if(!edge)continue
    if (edge.axis !== axis || hi <= edge.lo || lo >= edge.hi) continue
    const dist = Math.abs(value - edge.value)
    if (dist < best) {
      best = dist
      result = edge.value
    }
  }
  return result
}
export function drawBox(local, a, b, scale) {
  if (!local) return globalDraft(a, b)
  const [x, y] = a,
    [u, v] = b
  // Recheck projected spans at a corner. Once a side joins, a tiny
  // overshoot at its tip must not pull another side onto the extension.
  const left = snap(0, x, y, v, scale),
    right = snap(0, u, y, v, scale)
  const top = snap(1, y, left, right, scale),
    bottom = snap(1, v, left, right, scale)
  return localDraft([snap(0, x, top, bottom, scale), top], [snap(0, u, top, bottom, scale), bottom])
}

// Signed screen-space deltas keep the far edge fixed even at the date line.
// Crossing the opposite handle collapses the side instead of flipping it.
export function resizeBox(q, side, du, dv, scale) {
  let { l, t, r, d, local } = q
  const sign = local ? 1 : -1
  const adjust = (axis, value, start, end) => (local ? snap(axis, value, start, end, scale) : value)
  switch (side) {
    case 'left':
      l = Math.min(r, adjust(0, l + du, t, d))
      break
    case 'right':
      r = Math.max(l, adjust(0, r + du, t, d))
      break
    case 'top':
      t = sign * Math.min(sign * d, adjust(1, sign * t + dv, l, r))
      break
    case 'bottom':
      d = sign * Math.max(sign * t, adjust(1, sign * d + dv, l, r))
      break
    default:
      throw Error('Unknown resize side')
  }
  return (local ? localDraft : globalDraft)([l, t], [r, d])
}
export function canExport(q) {
  if (!q || q.error || ![q.width, q.height, q.area, q.l, q.r, q.t, q.d].every(Number.isFinite)) return false
  if (
    !(q.l < q.r && (q.local ? q.t < q.d : q.t > q.d)) ||
    q.width < 3 - 1e-7 ||
    q.height < 3 - 1e-7 ||
    q.width > 100 + 1e-7 ||
    q.height > 100 + 1e-7 ||
    q.area <= 0 ||
    q.area > 4000 + 1e-6
  )
    return false
  const g = q.geometry
  const parts = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []
  return (
    Array.isArray(parts) &&
    parts.length > 0 &&
    parts.every((part) => {
      const ring = part?.[0]
      if (!Array.isArray(part) || part.length !== 1 || !Array.isArray(ring) || ring.length !== 5) return false
      if (
        !ring.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            Number.isFinite(p[0]) &&
            Number.isFinite(p[1]) &&
            Math.abs(p[0]) <= 180 &&
            Math.abs(p[1]) <= 90,
        )
      )
        return false
      if (ring[0][0] !== ring[4][0] || ring[0][1] !== ring[4][1]) return false
      // Every corner of a valid exported rectangle turns counterclockwise.
      for (let i = 0; i < 4; ++i) {
        const [x, y] = ring[i],
          [a, b] = ring[i + 1],
          [u, v] = ring[(i + 2) % 4]
        if ((a - x) * (v - y) - (b - y) * (u - x) <= 0) return false
      }
      return true
    })
  )
}
export function midPoint(q) {
  const x = (q.l + q.r) / 2
  return [q.local ? x : wrap(x), (q.t + q.d) / 2]
}
