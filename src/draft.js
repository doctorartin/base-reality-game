export const limits = [-1550, 4450, -3200, 2800]
export function gps([x, z]) {
  const a = x + 15,
    b = z - 25,
    k = 0.275 ** 2 + 0.961 ** 2
  return [55.60888 + (-0.961 * a - 0.275 * b) / k / 111320, 12.99891 + (0.275 * a - 0.961 * b) / k / 63000]
}
export function rectangle(a, b, allowOutside = false) {
  const [x, z] = a,
    [u, v] = b
  const l = Math.min(x, u),
    r = Math.max(x, u),
    t = Math.min(z, v),
    d = Math.max(z, v)
  const corners = [
    [l, t],
    [r, t],
    [r, d],
    [l, d],
  ]
  const width = r - l,
    height = d - t,
    area = width * height
  const error =
    !allowOutside && (l < limits[0] || r > limits[1] || t < limits[2] || d > limits[3])
      ? 'Outside Malmö coverage. Avoid the shaded area.'
      : width < 3 || height < 3
        ? 'Draw at least 3 m on each side.'
        : Math.max(width, height) > 100 || area > 4000
          ? 'Too large. Limit each side to 100 m and area to 4,000 m².'
          : ''
  return {
    l,
    r,
    t,
    d,
    width,
    height,
    area,
    error,
    corners,
    id: 'MMA-' + [l, t, r, d].map((n) => Math.round(n * 10)).join('_'),
  }
}
export function describe(rect, ways, nodes) {
  const { width, height, id, corners, area, l, t, r, d } = rect
  if (rect.error) throw Error(rect.error)
  const hits = ways.filter((w) =>
    w[3].some(([x, z], i, path) => {
      if (x >= l && x <= r && z >= t && z <= d) return true
      if (!i) return false
      const [u, v] = path[i - 1]
      function crosses(a, b, c, e, p, q, s, f) {
        if (a === b) return false
        return [p, q].some((k) => {
          const h = (k - a) / (b - a),
            y = c + (e - c) * h
          return h >= 0 && h <= 1 && y >= s && y <= f
        })
      }
      return crosses(x, u, z, v, l, r, t, d) || crosses(z, v, x, u, t, d, l, r)
    }),
  )
  const named = hits.filter((w) => w[1])
  const joins = new Set(hits.flatMap((w) => w[3].flatMap((p) => nodes.get(String(p)) || [])))
  return `Private draft ${id} in Malmö, Sweden. No ownership or public reservation. Plan a street scene only within these WGS84 corners (lat, lon): ${corners
    .map((p) =>
      gps(p)
        .map((v) => v.toFixed(6))
        .join(', '),
    )
    .join(
      ' / ',
    )}. Approx. ${width.toFixed(1)} × ${height.toFixed(1)} m, ${Math.round(area)} m². Named streets intersecting: ${named.map((w) => w[1] + ' (OSM way ' + w[0] + ')').join(', ') || 'none recorded'}. Connections along those ways: ${[...joins].join(', ') || 'unknown'}. Preserve street continuity and give a text plan for paths, buildings, materials and street furniture. Use only reusable open data with attribution and optional context or photos I have permission to supply. Flag unknown details. No proprietary tiles, mesh, code or outdoor import. © OpenStreetMap contributors (ODbL) https://www.openstreetmap.org/copyright`
}
