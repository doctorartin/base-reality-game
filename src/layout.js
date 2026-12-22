export const slot = 'malmo-c.skeppsbron.01'
export const catalog = { bench: [2, 0.65], planter: [0.65, 0.65], bin: [0.5, 0.5], sign: [0.75, 0.45] }
export const blank = { version: 1, slot, items: [] }
export const example = {
  ...blank,
  items: [
    { id: 'bench', x: 1.9, z: 5.25, rotation: 180 },
    { id: 'bench', x: 6.1, z: 5.25, rotation: 180 },
    { id: 'bench', x: 0.7, z: 2.6, rotation: 90 },
    { id: 'bench', x: 7.3, z: 2.6, rotation: 270 },
    { id: 'planter', x: 4, z: 5.4, rotation: 0 },
    { id: 'sign', x: 6, z: 0.7, rotation: 180 },
    { id: 'bin', x: 1.7, z: 0.6, rotation: 0 },
  ],
}
export const blocked = { ...blank, items: [{ id: 'bench', x: 4, z: 0.6, rotation: 0 }] }
export const brief = `Design a believable, compressed Malmö Central waiting bay with wooden benches. Fixed brick shell, red beams and arched windows. Return ONLY raw JSON, no markdown. Use exactly the fields and version/slot in this example:
${JSON.stringify(example)}
Room 8 by 6 metres. Object centres measured from left (x=0) and entry wall (z=0), looking inward. Built-in IDs with width and depth in metres: ${JSON.stringify(catalog)}. Rotation in degrees: 0 faces inward (+z), 90 right, 180 toward entrance, 270 left. Quarter turns swap dimensions. Keep entire footprints inside walls, no overlaps. Door at x=4, width 1.8. Reserve the central aisle x=3.1 to 4.9 from z=0 to 4.2 for walking. Up to 32 items and 32 KiB. No URLs, code, new assets or other fields.`

export function intersects(a, b) {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.z - b.z) * 2 < a.d + b.d
}
function exact(obj, keys) {
  return (
    obj &&
    typeof obj === 'object' &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length &&
    keys.every((k) => Object.hasOwn(obj, k))
  )
}
export function validate(raw,expectedSlot=slot) {
  if (typeof raw !== 'string' || raw.length > 32768 || new TextEncoder().encode(raw).length > 32768)
    throw Error('Paste a smaller layout (32 KiB maximum).')
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    throw Error('Paste just the JSON object, without commentary or code fences.')
  }
  if (!exact(data, ['version', 'slot', 'items']) || data.version !== 1 || data.slot !== expectedSlot)
    throw Error('Use only version 1, slot ' + expectedSlot + ' and items. Copy the brief for an example.')
  if (!Array.isArray(data.items) || data.items.length > 32)
    throw Error('Use an items list with at most 32 objects.')
  const boxes = []
  for (const item of data.items) {
    const label = 'Item ' + (boxes.length + 1)
    if (
      !exact(item, ['id', 'x', 'z', 'rotation']) ||
      typeof item.id !== 'string' ||
      !Object.hasOwn(catalog, item.id)
    )
      throw Error(label + ' must use a built-in ID (bench, bin, planter or sign) and only x, z, rotation.')
    const { id, x, z, rotation } = item
    if (!Number.isFinite(x) || !Number.isFinite(z) || ![0, 90, 180, 270].includes(rotation))
      throw Error(label + ' needs numeric x, z and rotation 0, 90, 180 or 270.')
    let [w, d] = catalog[id]
    if (rotation % 180) [w, d] = [d, w]
    const box = { x, z, w, d }
    if (x < w / 2 || x > 8 - w / 2 || z < d / 2 || z > 6 - d / 2)
      throw Error(label + ' extends outside the 8 × 6 m room.')
    if (intersects(box, { x: 4, z: 2.1, w: 1.8, d: 4.2 }))
      throw Error(
        'The ' +
          id +
          ' blocks the ' +
          (z - d / 2 < 1.5 ? 'doorway' : 'walking path') +
          '. Move it to the side of the central aisle.',
      )
    if (boxes.some((b) => intersects(box, b))) throw Error(label + ' overlaps another furnishing.')
    boxes.push(box)
  }
  return { items: data.items, boxes }
}
