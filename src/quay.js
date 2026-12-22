// Manual scene seed A from 3027c66. Never add this proposal to the built mask.
import { station, junction, attachment } from './blocks.js'
import { built, geographic } from './exterior.js'

const [, , l, d] = attachment.bounds
const [, , r, t] = built[0]
const corners = [
  [l, t],
  [r, t],
  [r, 82],
  [64, 86.5],
  [-26, 86.5],
  [l, d],
]
const ring = corners.slice().reverse().map(geographic)
ring.push(ring[0])
const area = corners.reduce((sum, [x, z], i) => {
  const [u, v] = corners[(i + 1) % corners.length]
  return sum + (x * v - z * u) / 2
}, 0)

export const quay = {
  id: 'MMA-BORSHUSET-A',
  local: true,
  l,
  r,
  t,
  d,
  corners,
  width: r - l,
  height: d - t,
  area,
  geometry: { type: 'Polygon', coordinates: [ring] },
  joins: [
    [corners[0], corners[1]],
    [corners[0], corners[5]],
  ],
  block: {
    version: 1,
    pilot: 'A',
    name: 'Börshuset · frontage and quay',
    status: 'unbuilt',
    dimensions: 'Scene bounding spans only. The polygon alone defines this curated unit.',
    neighbors: [station, junction].map(({ id, version }, i) => ({
      id,
      version,
      sharedEdgeIndex: i,
      slabY: -0.005,
      spanM: i ? d - t : r - l,
      collision: i ? 'Check curb and furniture clearance' : 'Keep wall solid from x -27 to 57',
    })),
    buildingReserveXZ: [
      [-27, t],
      [58, t],
      [58, 59],
      [68, 59],
      [68, 80],
      [-12, 80],
      [-12, 72.9],
      [-27, 72.9],
    ],
    provisionalBankXZ: corners.slice(2),
    evidence:
      'Joins match preview slab edges only. Estimated bank from schematic canal. Real heights, coping, rails, building divisions and accessible widths unknown.',
    exclusions: ['Bridge decks and landings', 'Posthusplatsen', 'Interiors', 'New road crossings'],
  },
}

// Ray parity also handles the shallow concave turn in the bank.
export function inQuay(x, z) {
  let inside = false
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const [a, b] = corners[i],
      [u, v] = corners[j]
    if (b > z !== v > z && x < a + ((z - b) * (u - a)) / (v - b)) inside = !inside
  }
  return inside
}

export function atQuayEdge(x, z) {
  // Offer from the two existing slabs and just beyond each clear opening.
  return (
    (Math.abs(z - t) <= 3 && ((x >= l && x < -28) || (x > 58 && x < r - 1))) ||
    (Math.abs(x - l) <= 3 && z >= t && z <= d - 3)
  )
}
