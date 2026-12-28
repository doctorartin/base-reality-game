import { southReturn } from './junction.js'
import { play } from "./play-options.js"
import { streetCarLook, undercarriage } from './street-car-look.js'
// Scenery, all dimensions in the same local metres as the V4 block. Road
// centrelines follow malmo.gz. Parking bays and sign mounts are illustrative.
import * as T from 'three'

export function roadAxis(x){
  const ease=(a,b)=>T.MathUtils.smoothstep(x,a,b)
  return 19.05+.031*(Math.min(x,-32)+53)+5.25*ease(-36,-21)-2.55*ease(10,68)
}

const pi = Math.PI
const metal = 0x828885,
  rubber = 0x20242a,
  // Transportstyrelsen illustration colours. See docs/exterior/signs.md.
  blue = '#005092'

// One alpha-tested atlas. Hand-drawn pictograms and lettering only.
function plates(texture) {
  const map = texture(1024, 1024, (c) => {
    function polygon(color, ...points) {
      c.beginPath()
      for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
      c.closePath()
      c.fillStyle = color
      c.fill()
    }
    function disc(x, y, r, color) {
      c.beginPath()
      c.arc(x, y, r, 0, 2 * pi)
      c.fillStyle = color
      c.fill()
    }
    function square() {
      c.fillStyle = '#fff'
      c.beginPath()
      c.roundRect(4, 4, 248, 248, 16)
      c.fill()
      c.fillStyle = blue
      c.beginPath()
      c.roundRect(13, 13, 230, 230, 9)
      c.fill()
    }
    disc(128, 128, 124, 'white')
    disc(128, 128, 114, blue)
    polygon('white', 51, 76, 76, 51, 167, 142, 167, 93, 202, 93, 202, 202, 93, 202, 93, 167, 142, 167)
    c.save()
    c.translate(256, 0)
    square()
    c.fillStyle = 'white'
    c.font = 'bold 229px sans-serif'
    c.textAlign = 'center'
    c.fillText('P', 124, 211)
    c.translate(256, 0)
    square()
    polygon('white', 128, 26, 239, 222, 17, 222)
    for (let i = 0; i < 5; i++)
      polygon('#191d20', 54 + i * 32, 201, 69 + i * 32, 201, 76 + i * 32, 216, 46 + i * 32, 216)
    disc(136, 91, 11, '#16191b')
    c.strokeStyle = '#16191b'
    c.lineCap = 'round'
    for (const [size, ...line] of [
      [15, 131, 113, 124, 147],
      [9, 129, 114, 105, 139, 89, 142],
      [9, 132, 113, 154, 127, 155, 146],
      [11, 125, 147, 101, 192],
      [11, 125, 147, 144, 165, 165, 186],
    ]) {
      c.beginPath()
      for (let j = 0; j < line.length; j += 2) c.lineTo(line[j], line[j + 1])
      c.lineWidth = size
      c.stroke()
    }
    c.translate(256, 0)
    polygon('#e73137', 6, 22, 250, 22, 128, 236)
    polygon('#e1d300', 47, 46, 209, 46, 128, 189)
    c.restore()
    // White parking extent plate, striped hazard panel and transit pictogram.
    c.fillStyle = 'white'
    c.fillRect(2, 258, 252, 252)
    // T11 below E19 ends the parking stretch with a black downward arrow.
    polygon('black', 54, 386, 128, 474, 202, 386, 148, 386, 148, 292, 108, 292, 108, 386)
    c.fillStyle = blue
    c.fillRect(258, 258, 252, 252)
    c.fillStyle = 'white'
    for (let j = 0; j < 3; j++) c.fillRect(258, 260 + j * 92, 252, 40)
    c.fillStyle = '#ffcf34'
    c.fillRect(518, 262, 244, 244)
    c.fillStyle = '#1b2732'
    c.beginPath()
    c.roundRect(570, 294, 140, 150, 22)
    c.fill()
    c.fillRect(580, 417, 19, 45)
    c.fillRect(679, 417, 19, 45)
    c.fillStyle = '#ffcf34'
    c.fillRect(584, 318, 112, 62)
    disc(595, 415, 9, '#ffcf34')
    disc(685, 415, 9, '#ffcf34')
    c.fillStyle = '#f8f1da'
    c.font = 'bold 135px sans-serif'
    c.textAlign = 'center'
    c.fillText('RESTAURANG', 512, 714, 980)
    // The final row contains the four plates on a cycle parking post.
    c.save()
    c.translate(0,768)
    for(let i=0;i<4;i++){
      c.fillStyle=i===3?'#367455':'#b42d24'
      c.fillRect(i*256+1,1,254,254)
      c.fillStyle=i===3?'#fcfcf7':'#ffe6a4'
      c.fillRect(i*256+10,11,236,234)
    }
    disc(128,128,100,'#c7362b');disc(128,128,79,'#204f94')
    polygon('#c7362b',50,68,68,50,207,187,190,206)
    for(const x of [328,440]){
      disc(x,154,40,'#232624');disc(x,154,33,'#ffe6a4')
    }
    c.beginPath()
    for(const [x,y] of [[328,154],[356,91],[387,154],[328,154],[363,105],[420,105],[387,154],[420,105],[440,154],[411,73],[437,73]])c.lineTo(x,y)
    c.moveTo(338,91);c.lineTo(370,91)
    c.strokeStyle='#232624';c.lineWidth=7;c.stroke()
    c.fillStyle='#272920'
    c.font='bold 54px sans-serif';c.fillText('Utanför cykelställ',640,146,224)
    c.font='bold 29px sans-serif'
    for(const [i,t] of ['Cyklar får bara','parkeras i','cykelställ'].entries())c.fillText(t,896,76+35*i,217)
    c.font='20px sans-serif';c.fillText('Malmö stad',896,222)
    c.restore()
  })
  const mat = new T.MeshLambertMaterial({ map, alphaTest: 0.45 })
  return function plate(g, index, w, h, y, z = 0.06) {
    const geo = new T.PlaneGeometry(w, h)
    const uv = geo.attributes.uv
    for (let i = 0; i < 4; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)
      uv.setXY(i, index === 8 ? u : ((index % 4) + u) * 0.25, 1 - (Math.floor(index / 4) + 1 - v) * 0.25)
    }
    const m = new T.Mesh(geo, mat)
    m.position.set(0, y, z)
    g.add(m)
  }
}

// Sweep the granite, setts and paint along a single line. Both segments
// use the same mitred section at a bend, even at the sharp junction tip.
function finishReturn(g,points,{mesh,granite,paint},setts){
  const normals=[]
  let distance=0
  for(let i=1;i<points.length;i++){
    const dx=points[i][0]-points[i-1][0],dz=points[i][1]-points[i-1][1]
    const len=Math.hypot(dx,dz)
    normals.push([-dz/len,dx/len,len])
  }
  const sections=points.map(([x,z],i)=>{
    const a=normals[i-1]||normals[0],b=normals[i]||a
    const divisor=1+a[0]*b[0]+a[1]*b[1]
    if(i)distance+=a[2]
    return {x,z,distance,nx:(a[0]+b[0])/divisor,nz:(a[1]+b[1])/divisor}
  })
  function band(material,scale,profile){
    const vertices=[],uv=[],indices=[]
    for(let k=1;k<profile.length;k++){
      const [u,h]=profile[k-1],[v,y]=profile[k]
      const width=Math.hypot(v-u,y-h)
      for(const [i,{x,z,distance,nx,nz}] of sections.entries()){
        const j=vertices.length/3
        vertices.push(x+nx*u,h,z+nz*u,x+nx*v,y,z+nz*v)
        uv.push(distance/scale,0,distance/scale,width/scale)
        if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
      }
    }
    if(material===granite){
      // Exposed end face at the flush crossing. The west end abuts the
      // existing junction kerb, which shares this same centre point.
      const {x,z}=sections.at(-1),j=vertices.length/3
      vertices.push(x,-.01,z-half,x,.1,z-half,x,.1,z+half,x,-.01,z+half)
      uv.push(0,0,0,.11/scale,2*half/scale,.11/scale,2*half/scale,0)
      indices.push(j,j+1,j+2,j,j+2,j+3)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    mesh(g,geo,material,0,0,0)
  }
  const half=.223/2
  band(granite,3,[[-half,-.01],[-half,.1],[half,.1],[half,-.01]])
  if(setts)band(setts,1.16,[[half,.017],[.55,.017]])
  band(paint,1,[[-.208-.0445,.029],[-.208+.0445,.029]])
}

export function frontage(g, wall, kit, connected = false) {
  const { mesh, group, box, post, texture, age, granite, asphalt, paint, arrow, pavement } = kit
  const plate = plates(texture)
  function sign(x, z, angle, kind, parkingEnd = false) {
    const a = group(g, x, 0, z, angle)
    const h = kind === 0 ? 1.41 : kind === 6 ? 2.72 : 2.37
    post(a, metal, 0, h / 2, 0, 0.037, h)
    post(a, 0x555d61, 0, 0.15, 0, 0.087, 0.29)
    const pole = wall(x, z, 0.115, 0.115, h + 0.32)
    if(pole){pole.kind='sign';pole.signShape=kind===0?'circle':kind===3?'triangle':'square';pole.doubleSided=kind===2;pole.faceYaw=angle;pole.signY=h;a.userData.pole = pole}
    if (kind === 0) {
      mesh(a, new T.CircleGeometry(0.318, 28), 0x808789, 0, h, 0.049).rotation.y = pi
      box(a, metal, 0, 0.676, 0.031, 0.176, 1.01, 0.039)
      plate(a, 5, 0.18, 1.02, 0.676)
    } else if (kind === 3) {
      const b = new T.BufferGeometry()
      b.setAttribute(
        'position',
        new T.Float32BufferAttribute([-0.34, 0.29, 0, 0.34, 0.29, 0, 0, -0.31, 0], 3),
      )
      b.computeVertexNormals()
      mesh(a, b, metal, 0, h, 0.052)
    } else {
      box(a, metal, 0, h, 0.035, 0.61, 0.61, 0.039)
      if (kind === 1 && parkingEnd) {
        box(a, metal, 0, h - 0.49, 0.035, 0.231, 0.305, 0.035)
        plate(a, 4, 0.23, 0.305, h - 0.49)
      }
    }
    const size = kind === 3 ? 0.76 : 0.645
    plate(a, kind, size, size, h)
    if (kind === 2) {
      const reverse = group(a,0,0,.035,pi)
      plate(reverse,kind,size,size,h,.035)
      for (const y of [.48,.91,1.34,1.77]) post(a,0xe0e0d8,0,y,0,.041,.21)
    }
  }
  if(play.stationDetail){
    const x=18.9,z=roadAxis(x)-6.12,angle=.32
    const a=group(g,x,0,z,angle),pole=wall(x,z,.13,.13,2.97)
    if(pole){
      Object.assign(pole,{kind:'sign',faceYaw:angle,signY:2.68,signShape:'square'})
      a.userData.pole=pole
    }
    post(a,metal,0,1.43,0,.044,2.86)
    post(a,0x354241,0,.094,0,.085,.188)
    for(const [i,y,h] of [[12,2.68,.56],[13,2.255,.27],[14,2.002,.214],[15,1.562,.64]]){
      box(a,0x616d70,0,y,.057,.56,h,.026)
      post(a,0x414c4f,0,y,0,.053,.041)
      plate(a,i,.56,h,y,.073)
    }
  }
  const corner = group(g, 24.45, 0, 0.73)
  // Separate enamel letters on masonry, between the first two storeys.
  plate(corner, 8, 5.64, 1.34, 5.08, 0.09)

  // Triangulated ribbons share samples, so adjacent road sections cannot
  // overlap or leave pie-shaped gaps on bends. Width is across the local Z axis.
  function ribbon(path, m, y, scale, reverse = false) {
    const pos = [],
      uv = [],
      indices = []
    let dist = 0
    path.forEach(([x, l, r], i) => {
      if (i) dist += Math.hypot(x - path[i - 1][0], l - path[i - 1][1])
      const j = 2 * i
      pos.push(x, y, l, x, y, r)
      uv.push(dist / scale, 0, dist / scale, (r - l) / scale)
      if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1)
    })
    if (reverse) indices.reverse()
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return mesh(g, geo, m, 0, 0, 0)
  }
  let barIndex=0
  function line(x1, z1, x2, z2, width, m = paint, y = 0.029, depth = 0.008) {
    const len = Math.hypot(x2 - x1, z2 - z1)
    const midX = (x1 + x2) / 2,
      midZ = (z1 + z2) / 2,
      angle = -Math.atan2(z2 - z1, x2 - x1)
    if (m === paint || m === arrow) {
      const a = mesh(g, new T.PlaneGeometry(len, width), m, midX, y, midZ)
      a.rotation.set(-pi / 2, 0, angle)
      // One shared worn tile. Shift the sample for each bar and shave a
      // few cm off individual ends, keeping centres and tangents fixed.
      if(m===paint && (width===.39||width===.409)){
        const n=++barIndex,uv=a.geometry.attributes.uv,vertices=a.geometry.attributes.position
        for(let j=0;j<4;j++){
          const inset=.008+.047*(.5+.5*Math.sin(37*n+11*j))
          vertices.setX(j,vertices.getX(j)-Math.sign(vertices.getX(j))*inset)
          uv.setXY(j,uv.getX(j)+n*.317,uv.getY(j)+n*.416)
        }
      }
    } else box(g, m, midX, y, midZ, len + 0.003, depth, width).rotation.y = angle
  }
  const ease = (x, a, b) => T.MathUtils.smoothstep(x, a, b)
  // Skeppsbron ways 136758091, 1281927625, 136758082, 166514567 and the bridge.
  const axis = roadAxis
  const bay = (x) => ease(x, -15, -10) * (1 - ease(x, 12, 19))
  // Two parallel bays fit between the lamps before the bridge. Widen
  // only the connected street here, leaving a four-metre sidewalk and
  // keeping both the through lane and the crossing approach intact.
  const pullIn = x => connected ? 3.64 * ease(x, 40, 44) * (1 - ease(x, 58, 61)) : 0
  function edge(x,s){
    const half=5.36+1.34*ease(x,29,64)+(s<0?2.48*bay(x):pullIn(x))
    // At x=102 the two surveyed curb returns start at z=17.21 and 27.49.
    // Match their approach before the road narrows to the two-lane zebra.
    const taper=connected?T.MathUtils.clamp((x-98)/4,0,1)**2:0
    return axis(x)+s*(half-taper*(s<0?1.51:1.61))
  }
  const path = []
  for (let x = -53; x <= 102; x++) path.push([x, edge(x, -1), edge(x, 1)])
  ribbon(path, asphalt, 0.012, 7.2)
  for (let x = -53; x < 102; x += 5)
    age.lane(x + 2.5, axis(x + 2.5), 5, -Math.atan2(axis(x + 5) - axis(x), 5))
  let setts
  if(play.stationDetail){
    setts=texture(384,384,c=>{
      c.fillStyle='#635e54';c.fillRect(0,0,384,384)
      let seed=812
      const rand=()=>((seed=seed*16807%2147483647)/2147483647)
      for(let j=0;j<8;j++)for(let i=-1;i<6;i++){
        const x=i*64+(j%2)*32,y=j*48,k=124+Math.floor(rand()*52)
        c.fillStyle='rgb('+k+','+(k-4)+','+(k-11)+')'
        c.beginPath();c.roundRect(x+1,y+1,61,45,3+rand()*6);c.fill()
        c.fillStyle='#f6ead461';c.fillRect(x+8,y+1,48,2)
        c.fillStyle='#322e284d';c.fillRect(x+4,y+43,52,3)
      }
      for(let i=0;i<10500;i++){
        c.fillStyle=i%2?'#392c2444':'#fff7e550'
        c.fillRect(rand()*384,rand()*384,.7+rand()*2,.8+rand()*1.7)
      }
    })
    for(const side of [-1,1]){
      const curb=path.filter(([x])=>x>=(side<0?-25:-19)&&x<=30).map(([x,lo,hi])=>
        side<0?[x,lo-.55,lo-.112]:[x,hi+.112,hi+.55])
      ribbon(curb,setts,.017,1.16)
    }
  }
  // The sidewalk follows the outside of the fork up to the first zebra.
  // Keep the split open to traffic and the crossing flush for walkers.
  const sidewalk=southReturn()
  const tip=sidewalk.at(-1)[0]
  for(const [x,,hi] of path)if(x>tip&&x<=-19)sidewalk.push([x,hi])
  finishReturn(g,sidewalk,kit,setts)
  for (const side of [-1, 1]) {
    for (let i = 0; i < path.length - 1; i++) {
      const x = i - 53
      const z = edge(x, side),
        next = edge(x + 1, side)
      if (side < 0 && x >= 38 && x < 61) continue
      const cross = Math.abs(x + 0.5 + 17) < 2 || Math.abs(x + 0.5 - 29) < 2 || Math.abs(x + 0.5 - 64) < 2
      if (!cross && !(side > 0 && x >= -33 && x < -19)) {
        line(x, z, x + 1, next, 0.223, granite, 0.045, 0.11)
        line(x, z - side * 0.208, x + 1, next - side * 0.208, 0.089)
      }
      // Do not run a lane dash under the curved approach arrow.
      if (x % 5 === 0 && (x < -25 || x > 66) && !(side===1 && x>=-35 && x<=-30))
        line(x, axis(x) + side * 3.35, x + 2.35, axis(x + 2.35) + side * 3.35, 0.109)
    }
  }
  // Sample the same metre-spaced centreline as the asphalt. Keep the bars
  // parallel to the tangent and step across the road along its normal.
  function crossing(x, z, dx, dz, half, width) {
    const length = Math.hypot(dx, dz)
    const tx = dx / length, tz = dz / length
    return (offset) => {
      const a = x - tz * offset, b = z + tx * offset
      line(a - tx * half, b - tz * half, a + tx * half, b + tz * half, width)
    }
  }
  // Illustrative flush waiting pads. Dimple relief is baked once for all six.
  const tactile = texture(256,64,c=>{
    c.fillStyle='#c3bca6'; c.fillRect(0,0,256,64)
    for(let x=8;x<256;x+=16) for(let y=8;y<64;y+=16) {
      for(const [offset,color] of [[1.1,'#897f68'],[-.6,'#ded8c5']]) {
        c.beginPath(); c.arc(x,y+offset,3.2,0,2*pi); c.fillStyle=color; c.fill()
      }
    }
  })
  for (const x of [-17, 29, 64]) {
    for(const side of [-1,1]) {
      const pad=mesh(g,new T.PlaneGeometry(2.32,.58),tactile,x,.012,edge(x,side)+side*.58)
      pad.rotation.set(-pi/2,0,-Math.atan2(edge(x+1,side)-edge(x-1,side),2))
    }
    const stripe = crossing(x, axis(x), 2, axis(x + 1) - axis(x - 1), 1.78, 0.39)
    for (let j = 0; j < 26; j++) {
      const z = edge(x, -1) + 0.45 + j * 0.83
      if (z > edge(x, 1) - 0.29) break
      stripe(z - axis(x))
    }
    sign(x - 2.36, edge(x - 2.36, 1) + 0.44, -pi / 2, 2)
    sign(x + 2.36, edge(x + 2.36, -1) - 0.44, pi / 2, 2)
  }
  // Rounded granite islands with flush gaps for people on the zebras.
  function refuge(start, end, r) {
    const shape = []
    for (let i = 0; i <= 40; i++) {
      const x = start + (end - start) * (0.5 - 0.5 * Math.cos((i * pi) / 40))
      const half = Math.sqrt(Math.max(0, r * r - Math.max(0, r - Math.min(x - start, end - x)) ** 2))
      shape.push([x, axis(x) - half, axis(x) + half])
    }
    ribbon(shape, pavement, 0.106, 4.8)
    for (let i = 1; i < shape.length; i++)
      for (const s of [1, 2])
        line(shape[i - 1][0], shape[i - 1][s], shape[i][0], shape[i][s], 0.126, granite, 0.07, 0.13)
    sign(start + 0.77, axis(start + 0.77), -pi / 2, 0)
    sign(end - 0.77, axis(end - 0.77), pi / 2, 0)
  }
  refuge(-24, -19.3, 0.8)
  refuge(-14.7, 21.6, 1.14)
  // Differentiate parking and traffic surfaces without moving either wheel path.
  const parked = new T.MeshLambertMaterial({map:asphalt,color:0xced1ce})
  const bays = []
  for(let x=-11;x<=13;x++)bays.push([x,edge(x,-1)+.28,axis(x)-5.4])
  ribbon(bays,parked,.017,7.2)
  for (const x of [-11, -5, 1, 7, 13]) line(x,edge(x,-1)+.38,x,axis(x)-5.49,.087)
  // Parallel bays along the east frontage of Börshuset. Use the existing
  // curb, leave the dropped access and pedestrian crossing unobstructed.
  const westBay=[]
  for(let x=-12;x<=1;x++)westBay.push([x,edge(x,1)-2.34,edge(x,1)-.31])
  ribbon(westBay,parked,.017,7.2)
  for(const x of [-12,-6,1])line(x,edge(x,1)-2.33,x,edge(x,1)-.42,.082)
  for(let x=-12;x<1;x+=2)line(x,edge(x,1)-2.37,x+.65,edge(x+.65,1)-2.37,.078)
  if(connected){
    const bridgeBays=[]
    for(let x=44;x<=58;x++)bridgeBays.push([x,edge(x,1)-2.54,edge(x,1)-.31])
    ribbon(bridgeBays,parked,.017,7.2)
    for(const x of [44,51,58])line(x,edge(x,1)-2.54,x,edge(x,1)-.42,.082)
    for(let x=44;x<58;x+=2)line(x,edge(x,1)-2.57,x+.65,edge(x+.65,1)-2.57,.078)
  }
  for(const x of [-12.7,-8.2,1.9,11.8,20.1,33.4]){
    const z=edge(x,1)+.84
    line(x,z,x,36.69,.105,granite,.003,.009)
  }
  for (let x = -11; x < 13; x += 2) line(x, axis(x) - 5.4, x + 1, axis(x + 1) - 5.4, 0.096)
  sign(-11.5, edge(-11.5, -1) - 0.39, pi / 2, 1, true)
  sign(13.2, edge(13.2, -1) - 0.39, pi / 2, 1)
  // Stone band, kerb drains and entry pads on the exchange side.
  const course=[]
  for(let x=-25;x<=58;x++) {
    const lip=edge(x,1)
    course.push([x,lip+.19,lip+.59])
    if(x%9===0 && Math.abs(x-29)>2 && Math.abs(x+17)>2) {
      const grate=group(g,x,.02,lip-.4,-Math.atan2(edge(x+1,1)-edge(x-1,1),2))
      box(grate,0x414345,0,0,0,.58,.009,.26)
      for(let j=-3;j<=3;j++)box(grate,0x787874,j*.075,.006,0,.025,.009,.24)
    }
  }
  ribbon(course,granite,.003,2.3)
  for(const [x,w] of [[-17,3.28],[4,2.3],[26.25,11.8],[53,3.1]]) {
    const z=edge(x,1)+1.12
    box(g,granite,x,.001,36.46,w,.016,.81)
    for(const side of [-1,1])line(x+side*w/2,z,x+side*w/2,36.88,.14,granite,.001,.014)
  }
  // Paired centre markings stop before the refuges and crossing approaches.
  for (const [start,end] of [[-52,-26],[33,60],[68,99]]) {
    for(let x=start;x<end;x++) for(const offset of [-.13,.13])
      line(x,axis(x)+offset,x+1,axis(x+1)+offset,.105)
  }
  for (const [x,s,offset] of [[-32,1,2.20],[-5,-1,3.1],[9,1,3.24],[36,-1,2.65],[74,1,4.94],[92,-1,4.94]]) {
    const tail=x-s*2, tip=x+s*2
    line(tail,axis(tail)+s*offset,tip,axis(tip)+s*offset,1.25,arrow)
  }
  // Two distinct approaches to Centralplan. The turn lane follows the
  // bridge divider and the arrowhead ends inside the lane.
  const turn = texture(512,192,c=>{
    c.fillStyle='#e7e5d7'
    c.beginPath()
    c.moveTo(0,148)
    c.lineTo(285,148)
    c.quadraticCurveTo(361,148,361,96)
    c.lineTo(312,109)
    c.lineTo(378,4)
    c.lineTo(444,109)
    c.lineTo(395,96)
    c.quadraticCurveTo(392,180,285,180)
    c.lineTo(0,180)
    c.fill()
  })
  const turnPaint=new T.MeshLambertMaterial({map:turn,alphaTest:.45})
  const arrowMesh=mesh(g,new T.PlaneGeometry(4.6,1.66),turnPaint,73,.029,axis(73)-1.76)
  arrowMesh.rotation.set(-pi/2,0,pi)
  arrowMesh.geometry.scale(1,-1,1)
  turnPaint.side=T.DoubleSide

  // Separate Centralplan transit lanes, following ways 186634110, 4642565 and
  // 248936495 in the local OSM extract. The platforms run beside the canal.
  for (const s of [-1, 1]) {
    const cx = (z) =>
      s < 0 ? 39.15 + 0.022 * (z + 43) + 1.1 * ease(z, 1, 8) + 7.4 * ease(z, 6, 25) : 55.4 + 0.028 * (z + 43)
    const lane = []
    for (let z = -43; z <= 22; z++) {
      const x = cx(z),
        x2 = cx(z + 1)
      lane.push([z, x - 2.27, x + 2.27])
      if (z >= 19) continue
      for (const k of [-1, 1]) {
        line(x + k * 2.27, z, x2 + k * 2.27, z + 1, 0.22, granite, 0.043, 0.095)
        line(x + k * 2.07, z, x2 + k * 2.07, z + 1, 0.088)
      }
    }
    // Local X/Z are exchanged for these strips.
    const strip = ribbon(lane, asphalt, 0.016, 7.2, true)
    // Bake the coordinates into the vertex buffer to retain positive winding in the batch.
    const geo = strip.geometry
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getZ(i), p.getY(i), p.getX(i))
    geo.computeVertexNormals()
    age.lane(cx(-14), -14, 55, pi / 2)
    // Both ends follow the mapped bend, with the same quad count as before.
    // Locations and travel direction remain illustrative.
    for (const z of [-23, 4]) {
      const tail = z - s * 2,
        head = z + s * 2
      line(cx(tail), tail, cx(head), head, 1.12, arrow)
    }
    const stripe = crossing(cx(11), 11, cx(12) - cx(10), 2, 1.8, 0.409)
    // Leave room inside the edge marking on the tighter western bend.
    for (let j = -2; j <= 2; j++) stripe(j * (s < 0 ? 0.73 : 0.84))
    sign(cx(13) + 2.68, 13.5, pi, 2)
    sign(cx(-34) - 2.72, -34, 0, 6)
  }
  sign(61.1, 16.7, pi, 3)
  for (const x of [43.53, 52.22])
    for (const dx of [-0.09, 0.09]) line(x + dx, -37, x + dx, -2, 0.087, 0xd5b988, 0.008, 0.016)
  return { edge, axis }
}

// Thin parts share the existing opaque vertex-colour batches after placement.
const tire = new T.TorusGeometry(0.326, 0.020, 4, 18)
// A single flat strip per side is enough for the narrow aluminium rim.
const rim = new T.RingGeometry(0.297, 0.311, 18)
const spokeGeometry = new T.PlaneGeometry(0.606, 0.004)
const rod = new T.CylinderGeometry(1, 1, 1, 5, 1, true)
const hub = new T.CylinderGeometry(1, 1, 1, 6).rotateX(pi / 2)
const saddle = new T.SphereGeometry(1, 7, 4)
const guard = new T.TorusGeometry(0.363, 0.016, 3, 9, pi * 0.82)
const wheel = new T.CylinderGeometry(1, 1, 1, 16).rotateX(pi / 2)
const up = new T.Vector3(0, 1, 0)
export function furnishings(g, wall, { mesh, group, box, age }, road) {
  function tube(a, m, x, y, z, u, v, w, r) {
    const delta = new T.Vector3(u - x, v - y, w - z)
    const cylinder = mesh(a, rod, m, (x + u) / 2, (y + v) / 2, (z + w) / 2, r, delta.length(), r)
    cylinder.quaternion.setFromUnitVectors(up, delta.normalize())
  }
  function cycle(x, z, i, reverse, lean) {
    const frame = [0x252b31, 0x547572, 0x9c412c, 0xb7c0bf, 0x263c4d][i % 5]
    const a = group(g, x, 0, z, 1.37 + (reverse ? pi : 0) + ((i % 3) - 1) * 0.043)
    if (road) a.userData.vehicle = {bike:true,seat:.909+(i%3)*.027,road}
    a.rotation.order = 'YXZ'
    a.rotation.x = lean * (reverse ? -1 : 1)
    const stepThrough = i % 2 === 0
    const seat = 0.909 + (i % 3) * 0.027
    for (const s of [-1, 1]) {
      const center = 0.526 * s
      mesh(a, tire, rubber, center, 0.35, 0)
      for (const face of [-1, 1])
        mesh(a, rim, 0x9b9f9e, center, 0.35, 0.005 * face).rotation.y = face === 1 ? 0 : pi
      for (let k = 0; k < 12; k++) {
        const blade = mesh(a, spokeGeometry, 0x7f8989, center, 0.35, 0)
        blade.rotation.z = (k * pi) / 12
        if (k % 2) blade.rotation.y = pi
      }
      mesh(a, hub, metal, center, 0.35, 0, 0.036, 0.036, 0.085)
      tube(a, frame, -0.53, 0.35, s * 0.034, -0.126, 0.838, s * 0.019, 0.013)
      tube(a, frame, -0.53, 0.35, s * 0.034, 0.035, 0.33, s * 0.043, 0.016)
      tube(a, frame, 0.52, 0.35, s * 0.04, 0.337, 0.83, s * 0.017, 0.016)
    }
    tube(a, frame, 0.035, 0.33, 0, -0.13, 0.846, 0, 0.023)
    tube(a, metal, -0.13, 0.846, 0, -0.16, seat, 0, 0.016)
    tube(a, frame, 0.035, 0.33, 0, 0.344, 0.765, 0, 0.025)
    if (stepThrough) {
      tube(a, frame, -0.033, 0.53, 0, 0.12, 0.554, 0, 0.016)
      tube(a, frame, 0.12, 0.554, 0, 0.317, 0.85, 0, 0.016)
    } else tube(a, frame, -0.116, 0.802, 0, 0.32, 0.81, 0, 0.019)
    tube(a, frame, 0.35, 0.745, 0, 0.29, 0.953, 0, 0.024)
    tube(a, metal, 0.29, 0.94, 0, 0.326, 1.055, 0, 0.014)
    tube(a, metal, 0.326, 1.055, -0.202, 0.326, 1.055, 0.202, 0.012)
    for (const s of [-1, 1]) tube(a, rubber, 0.328, 1.055, 0.202 * s, 0.221, 1.04, 0.244 * s, 0.018)
    mesh(a, hub, 0x404645, 0.035, 0.33, 0.044, 0.099, 0.099, 0.022)
    tube(a, metal, 0.035, 0.33, 0.067, -0.05, 0.203, 0.067, 0.013)
    box(a, rubber, -0.05, 0.198, 0.096, 0.084, 0.022, 0.09)
    mesh(a, saddle, i % 4 ? rubber : 0x663e2c, -0.146, seat, 0, 0.126, 0.042, 0.088)
    mesh(a, guard, frame, -0.526, 0.35, 0, 1, 1, 1.8).rotation.z = 0.49
    box(a, metal, -0.503, 0.717, 0, 0.42, 0.023, 0.138)
    tube(a, metal, -0.52, 0.35, 0.057, -0.67, 0.715, 0.057, 0.012)
    box(a, 0xb5301e, -0.721, 0.703, 0, 0.019, 0.048, 0.067)
    if (i % 3 === 0) {
      for (let k = 0; k < 3; k++) {
        const y = 0.794 + k * 0.087,
          w = 0.274 + k * 0.04
        for (const s of [-1, 1]) {
          box(a, 0x313634, 0.555, y, (s * w) / 2, 0.253, 0.015, 0.012)
          box(a, 0x313634, 0.555 + s * 0.126, y, 0, 0.013, 0.015, w)
        }
      }
      for (const s of [-1, 1])
        for (const side of [-1, 1])
          tube(
            a,
            0x313634,
            0.555 + s * 0.125,
            0.794,
            side * 0.137,
            0.555 + s * 0.125,
            0.97,
            side * 0.177,
            0.008,
          )
    }
  }
  for (const [x, z, n] of [
    [20.4, 3.07, 5],
    [-21.6, 3.04, 4],
  ]) {
    // Keep the nine existing hoops and their ground marks. A reversed bike
    // shares one central hoop per bank, so the two handlebars clear each other.
    const paired = Math.floor(n / 2)
    for (let i = 0; i < n; i++) {
      const u = x + (i - (n - 1) / 2) * 0.736
      const hoop = group(g, u, 0, z, 1.37)
      const rack=wall(u,z,.24,.71,.78)
      if(rack){rack.kind='rack';rack.rack=true;hoop.userData.pole=rack}
      for (const side of [-1, 1]) {
        tube(hoop, metal, side * 0.28, 0, 0, side * 0.28, 0.666, 0, 0.029)
        tube(hoop, metal, side * 0.28, 0.666, 0, side * 0.19, 0.758, 0, 0.029)
      }
      tube(hoop, metal, -0.19, 0.758, 0, 0.19, 0.758, 0, 0.029)
      age.contact(u, z + 0.126 * Math.cos(2 * i), 0.58, 1.24, 0.62)
      const side = i <= paired ? -1 : 1
      cycle(u + side * 0.154, z + 0.051 * Math.cos(2 * i), i + (x < 0 ? 2 : 0), i === n - 1, -side * 0.06)
      if (i === paired) cycle(u + 0.154, z - 0.04, x < 0 ? 1 : 3, true, -0.064)
    }

  }

  // Geometry-only pilot: body appearance cannot change the gameplay proxy.
  function park(x, z, colour, estate = false, turn = 0, model = null) {
    const a = group(g, x, 0, z, turn)
    function finish() {
      const proxy = wall(x, z, 4.5, 1.93, 1.52)
      if (road) {
        a.userData.vehicle = {bike:false,proxy,road}
        a.userData.driveModel = model === 'hatch' ? 'petrol' : model === 'ev' ? 'ev' : 'sport'
        undercarriage(a,box,model==='hatch')
      } else age.contact(x, z, 3.18, 1.42, 0.96)
    }
    if (model) {
      streetCarLook(a,{mesh,box},colour,model)
      finish()
      return
    }
    function body(m, profiles) {
      const pos = [],
        idx = []
      for (let i = 0; i < profiles.length; i++) {
        const [x, base, roof, w, t] = profiles[i],
          off = i * 8
        for (const [y, side] of [
          [base, -0.87],
          [base + 0.07, -1],
          [roof - 0.066, -t - 0.04],
          [roof, -t],
          [roof, t],
          [roof - 0.066, t + 0.04],
          [base + 0.07, 1],
          [base, 0.87],
        ])
          pos.push(x, y, w * side)
        if (i)
          for (let k = 0; k < 8; k++) {
            const p = off + k,
              q = off + ((k + 1) % 8)
            idx.push(p - 8, q - 8, p, q - 8, q, p)
          }
      }
      const n = profiles.length * 8 - 8
      for (let j = 1; j < 7; j++) idx.push(0, j + 1, j, n, n + j, n + j + 1)
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      mesh(a, geo, m, 0, 0, 0)
    }
    body(colour, [
      [-2.16, 0.27, 0.74, 0.77, 0.89],
      [-2.03, 0.19, 0.89, 0.861, 0.91],
      [-1.48, 0.18, 0.915, 0.878, 0.94],
      [0.92, 0.18, 0.846, 0.874, 0.94],
      [1.94, 0.212, 0.685, 0.824, 0.91],
      [2.17, 0.27, 0.59, 0.746, 0.88],
    ])
    const rear = estate ? -1.61 : -1.09
    body(0x334955, [
      [-1.86, 0.787, 0.932, 0.79, 0.97],
      [rear, 0.8, 1.433, 0.81, 0.762],
      [-0.59, 0.8, 1.483, 0.82, 0.774],
      [0.354, 0.79, 1.435, 0.81, 0.761],
      [1.27, 0.769, 0.899, 0.783, 0.95],
    ])
    body(colour, [
      [rear - 0.04, 1.362, 1.473, 0.68, 0.895],
      [-0.58, 1.404, 1.531, 0.693, 0.9],
      [0.37, 1.36, 1.465, 0.68, 0.887],
    ])
    for (const s of [-1, 1]) {
      tube(a, colour, -1.86, 0.9, 0.764 * s, rear, 1.431, 0.63 * s, 0.059)
      tube(a, colour, 1.285, 0.85, 0.79 * s, 0.35, 1.43, 0.63 * s, 0.037)
      tube(a, 0x1c2832, -0.395, 0.869, 0.809 * s, -0.37, 1.45, 0.657 * s, 0.05)
      tube(a, metal, -1.84, 0.914, 0.8 * s, 1.293, 0.854, 0.8 * s, 0.012)
      box(a, colour, 0.829, 0.966, s * 0.91, 0.216, 0.106, 0.159)
      for (const u of [-1.325, -0.16]) box(a, 0x696b6c, u, 0.752, s * 0.868, 0.164, 0.032, 0.033)
      // Recessed rocker and door shut line follow the narrowing body side.
      box(a, 0x353d42, 0.01, 0.275, s * 0.873, 2.12, 0.057, 0.02)
      box(a, 0x353d42, -0.38, 0.58, s * 0.861, 0.018, 0.52, 0.014).rotation.x = -s * 0.04
      for (const dx of [-1.39, 1.412]) {
        mesh(a, wheel, 0x202327, dx, 0.328, s * 0.788, 0.328, 0.328, 0.219)
        mesh(a, wheel, 0x899197, dx, 0.328, s * 0.901, 0.211, 0.211, 0.016)
        mesh(a, wheel, 0x353d42, dx, 0.328, s * 0.914, 0.152, 0.152, 0.016)
        for (let k = 0; k < 4; k++)
          box(a, 0xb6bcbf, dx, 0.328, s * 0.929, 0.364, 0.038, 0.016).rotation.z = (k * pi) / 4
      }
      // A dark lens surround and separate reflector give the lamps depth.
      box(a, 0x353d42, 2.153, 0.55, s * 0.498, 0.06, 0.155, 0.36)
      box(a, 0x353d42, -2.15, 0.64, s * 0.528, 0.072, 0.19, 0.396)
      box(a, 0xe7e6d9, -2.195, 0.616, s * 0.40, 0.012, 0.043, 0.057)
      box(a, 0x982a24, -2.15, 0.64, s * 0.528, 0.086, 0.164, 0.35)
      box(a, 0xd2e1dd, 2.15, 0.55, s * 0.498, 0.077, 0.124, 0.308)
      box(a, 0xe7e6d9, s > 0 ? 2.194 : -2.166, 0.49, 0, 0.025, 0.12, 0.471)
    }
    box(a, 0x1a2128, 2.172, 0.365, 0, 0.046, 0.174, 1.187)
    for (const y of [0.325, 0.375, 0.425])
      box(a, 0x353d42, 2.197, y, 0, 0.012, 0.012, 1.09)
    finish()
  }
  park(-8.1, 18.53, 0x416579, true, pi, 'ev')
  park(9.83, 18.53, 0xd7d2bc, false, pi, 'hatch')
  park(-3.3, 28.98, 0x9b3029, false, 0, 'sport')
}
