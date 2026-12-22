// One audited exterior profile. All dimensions are local metres. No general mesh intake.
import { quay } from './quay.js'
import { displayName } from './blocks.js'
import { geographic } from './exterior.js'

export const spawn = [-46, 54]
const [a, b, c, d, e, f] = quay.corners
const rectangle = (x, z, w, h) => [
  [x, z],
  [x + w, z],
  [x + w, z + h],
  [x, z + h],
]
const face = (id, kind, outlineXZ, material, height, baseY = -0.005) => ({
  id,
  kind,
  outlineXZ,
  material,
  height,
  baseY,
  evidence: 'inferred',
  source: 'original',
})
// Existing exchange ends at z=73. Keep the original solid mass and front joins.
// The lip follows the three provisional quay segments and the canal side.
export const template = {
  draftId: quay.id,
  blockVersion: 1,
  version: 1,
  scope: 'exterior-only',
  contributorDisplayName: '',
  geometry: quay.geometry,
  sharedBuiltEdgesLonLat: quay.joins.map((edge) => edge.map(geographic)),
  features: [
    face(
      'walk',
      'pavement',
      [a, [-27, 36.9], [-27, 73], [57, 73], [57, 36.9], b, c, d, e, f],
      'stone',
      0.26,
      -0.265,
    ),
    face(
      'bank',
      'barrier',
      [b, c, d, e, f, [-53.5, f[1] - 0.4], [-26, 86.1], [63.88, 86.1], [71.1, 81.77], [71.1, 36.9]],
      'stone',
      1.12,
    ),
    face('annex', 'building', rectangle(-10, 73, 56, 5), 'brick', 7),
    face('seat', 'curb', rectangle(-39, 58, 4, 1), 'stone', 0.48),
  ],
  checks: {
    stationJoin: 'match slab',
    junctionJoin: 'match slab',
    bank: 'provisional',
    performance: 'untested',
  },
}
export class Invalid extends Error {}
function need(ok, code) {
  if (!ok) throw new Invalid(code)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const fields = (obj, ref) =>
  obj &&
  Object.getPrototypeOf(obj) === Object.prototype &&
  same(Object.keys(obj).sort(), Object.keys(ref).sort())
const within = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi

export function normalize(scene) {
  need(scene && typeof scene === 'object' && !Array.isArray(scene), 'schema')
  if (!Object.hasOwn(scene, 'contributorDisplayName')) scene = { ...scene, contributorDisplayName: '' }
  need(fields(scene, template) && scene.scope === template.scope, 'schema')
  need(
    scene.draftId === quay.id &&
      scene.blockVersion === 1 &&
      fields(scene.geometry, quay.geometry) &&
      scene.geometry.type === 'Polygon' &&
      same(scene.geometry.coordinates, quay.geometry.coordinates) &&
      same(scene.sharedBuiltEdgesLonLat, template.sharedBuiltEdgesLonLat),
    'boundary',
  )
  need(Number.isSafeInteger(scene.version) && within(scene.version, 1, 999999), 'version')
  let name
  try {
    name = displayName(scene.contributorDisplayName)
  } catch {
    throw new Invalid('name')
  }
  need(
    fields(scene.checks, template.checks) &&
      Object.keys(template.checks).every((k) => scene.checks[k] === template.checks[k]),
    'checks',
  )
  const fs = scene.features
  need(Array.isArray(fs) && fs.length === 4, 'surface')
  for (const [i, ref] of template.features.entries()) {
    const v = fs[i]
    need(
      fields(v, ref) && ['id', 'kind', 'baseY', 'source', 'evidence'].every((k) => v[k] === ref[k]),
      'schema',
    )
    need(
      (i === 2 ? ['brick', 'stone', 'concrete'] : ['stone', 'concrete']).includes(v.material),
      'material',
    )
    if (i !== 3) need(same(v.outlineXZ, ref.outlineXZ), i === 0 ? 'surface' : i === 1 ? 'bank' : 'building')
    if (i === 2) need(within(v.height, 4, 10), 'building')
    else if (i === 3) {
      const p = v.outlineXZ
      need(
        Array.isArray(p) &&
          p.length === 4 &&
          p.every((t) => Array.isArray(t) && t.length === 2 && t.every(Number.isInteger)),
        'seat',
      )
      const [[x, z], [end]] = p
      need(
        within(x, -41, -36) &&
          within(z, 50, 68) &&
          within(end - x, 2, 5) &&
          same(p, rectangle(x, z, end - x, 1)) &&
          within(v.height, 0.38, 0.55),
        'seat',
      )
    } else need(v.height === ref.height, i ? 'bank' : 'surface')
  }
  // Reconstruct exclusively from bounded choices. Never store JSON text or reference paths.
  const [[x, z], [end]] = fs[3].outlineXZ
  return {
    version: scene.version,
    name,
    materials: fs.map((v) => v.material),
    annex: fs[2].height,
    seat: [x, z, end - x, fs[3].height],
  }
}
export function reconstruct(value) {
  if (
    !fields(value, { version: 0, name: '', materials: [], annex: 0, seat: [] }) ||
    !Array.isArray(value.seat) ||
    value.seat.length !== 4 ||
    !Array.isArray(value.materials) ||
    value.materials.length !== 4
  )
    throw new Invalid('schema')
  const scene = JSON.parse(JSON.stringify(template))
  scene.version = value.version
  scene.contributorDisplayName = value.name
  const [x, z, w, h] = value.seat
  need(value.seat.every(Number.isFinite), 'seat')
  scene.features.forEach((f, i) => (f.material = value.materials[i]))
  scene.features[2].height = value.annex
  scene.features[3].outlineXZ = rectangle(x, z, w, 1)
  scene.features[3].height = h
  normalize(scene)
  return scene
}

export function collisionBoxes(scene) {
  const [, bank, annex, seat] = scene.features
  const walls = [
    { x: 71.3, z: 59.45, w: 0.4, d: 45.1, h: bank.height },
    { x: 68, z: 40, w: 0.4, d: 0.4, h: 5 },
  ]
  for (const face of [annex, seat]) {
    const [[x, z], , [u, v]] = face.outlineXZ
    walls.push({ x: (x + u) / 2, z: (z + v) / 2, w: u - x, d: v - z, h: face.height })
  }
  // Cover every bend with overlapping guard boxes, including the slanted corner.
  for (let i = 1; i <= 3; i++) {
    const [x, z] = bank.outlineXZ[i],
      [u, v] = bank.outlineXZ[i + 1]
    // A level stretch still needs one continuous guard for the player and camera.
    const n = Math.max(1, Math.ceil(Math.abs(z - v) / 0.35))
    for (let j = 0; j < n; j++)
      walls.push({
        x: x + ((u - x) * (j + 0.5)) / n,
        z: z + ((v - z) * (j + 0.5)) / n - 0.2,
        w: (x - u) / n + 0.04,
        d: 0.45 + Math.abs(v - z) / n,
        h: bank.height,
      })
  }
  return walls
}
export function verifyRoute(scene, extra = []) {
  const walls = collisionBoxes(scene).concat(extra)
  const clear = (x, z) =>
    walls.every((w) => Math.abs(w.x - x) > w.w / 2 + 0.65 || Math.abs(w.z - z) > w.d / 2 + 0.65)
  // 1.3 m swept corridor across both clear joins, around the existing mass, and back.
  for (let z = 36; z <= 82; z += 0.25) need(clear(spawn[0], z) && clear(64, z), 'route')
  for (let x = -54; x <= spawn[0]; x += 0.25) need(clear(x, spawn[1]), 'route')
  for (let x = spawn[0]; x <= 64; x += 0.25) need(clear(x, 82), 'route')
}
