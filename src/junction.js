import * as T from 'three'
import data from './junction.json' with { type: 'json' }
import { attachment } from './blocks.js'

// The slip road joins Skeppsbron between metre samples. Trace its exposed
// south edge from the western seam to the exact tip of the asphalt patch.
export function southReturn(){
  const boundary=new Map()
  for(const tri of data.repair)for(let i=0;i<3;i++){
    const a=tri[i],b=tri[(i+1)%3]
    if(!boundary.delete(b+' '+a))boundary.set(a+' '+b,[a,b])
  }
  const east=new Map(),west=attachment.bounds[2]
  let start
  for(const [a,b] of boundary.values()){
    if(b[0]<=a[0])continue
    east.set(String(a),b)
    if(a[0]===west&&(!start||a[1]>start[1]))start=a
  }
  const path=[]
  for(let p=start;p;p=east.get(String(p)))path.push(p)
  return path
}

// Same height, weather pass, UV phase and material as the neighbouring deck.
export function extension(
  g,
  wall,
  { mesh, box, post, pavement, asphalt, granite, paint, age },
  plant,
  lamp,
  seat,
  prop,
) {
  const [l, t, r, b] = attachment.bounds
  const deck = box(g, pavement, (l + r) / 2, -0.135, (t + b) / 2, r - l, 0.26, b - t)
  const uv = deck.geometry.attributes.uv
  for (let i = 8; i < 12; i++) uv.setXY(i, uv.getX(i) - (r - l) / 4.8, uv.getY(i) + (36.9 - b) / 4.8)
  const pts = [...data.asphalt, ...data.repair].flat()
  const sheet = new T.BufferGeometry()
  sheet.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      pts.flatMap(([x, z]) => [x, 0.012, z]),
      3,
    ),
  )
  sheet.setAttribute(
    'uv',
    new T.Float32BufferAttribute(
      pts.flatMap(([x, z]) => [(x + 53) / 7.2, (z - 13.69) / 7.2]),
      2,
    ),
  )
  sheet.computeVertexNormals()
  mesh(g, sheet, asphalt, 0, 0, 0)
  // No raised geometry or barriers across any open road port.
  for (const [[x, z], [u, v]] of data.curbs) {
    const a = Math.atan2(v - z, u - x)
    box(g, granite, (x + u) / 2, 0.045, (z + v) / 2, Math.hypot(u - x, v - z), 0.11, 0.2).rotation.y = -a
  }
  for (const [id, points] of Object.entries(data.ways)) {
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i],
        length = Math.hypot(u - x, v - z),
        angle = -Math.atan2(v - z, u - x)
      age.lane((x + u) / 2, (z + v) / 2, length, angle)
      if (length < 9 || !['140312300', '136758071', '140312312', '1281927626'].includes(id)) continue
      for (let s = 3; s < length - 1; s += 6) {
        const stripe = mesh(
          g,
          new T.PlaneGeometry(2, 0.1),
          paint,
          x + ((u - x) * s) / length,
          0.029,
          z + ((v - z) * s) / length,
        )
        stripe.rotation.set(-Math.PI / 2, 0, angle)
      }
    }
  }
  // Illustrative furniture in the pedestrian verges, clear of both lanes.
  for (const [x, z, h] of [
    [-59, 4, 6.3],
    [-82, 51, 6],
    [-86, 66, 7.2],
    [-60, 44, 6],
    [-59, 70, 7],
    [-88, 31, 6.4],
  ]) {
    prop(g,wall(x,z,.48,.48,h*.5),'tree',()=>plant(g,x,z,h))
    age.contact(x, z, 3.1, 2.7)
    box(g, 0x646456, x, 0.006, z, 1.36, 0.018, 1.36)
    for (let j = -4; j <= 4; j++) box(g, 0x3a433e, x + 0.133 * j, 0.017, z, 0.048, 0.014, 1.19)
  }
  for (const [x, z] of [
    [-63, 12],
    [-63, 35],
    [-63, 57],
    [-62, 81],
    [-90, 17],
    [-87, 44],
    [-83, 77],
  ]) {
    prop(g,wall(x,z,.31,.31,4.8),'lamp',()=>lamp(g,x,z))
  }
  for (const [x, z] of [
    [-59, 48],
    [-59, 74],
    [-85, 61],
  ]) {
    prop(g,wall(x,z,2.4,.66,1.1,0),'bench',()=>seat(g,x,z))
  }
}
