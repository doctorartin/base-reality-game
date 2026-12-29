// Painted at load time with a fixed seed. No network or per-frame canvas work.
import * as T from 'three'

// Junction seed at the start of paving. Asphalt has its own stream so
// changing aggregate density preserves the other materials and foliage.
let seed = 398280891
function random() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
function surface(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d',{willReadFrequently:true})
}
// A mobile browser can evict 2D drawing buffers while another app is open.
// Keep one CPU pixel source instead of relying on that canvas to survive.
// Baked once, never read back or copied on the frame loop.
export function sample(ctx) {
  const {width,height}=ctx.canvas
  const bytes=ctx.getImageData(0,0,width,height).data
  const map=new T.DataTexture(new Uint8Array(bytes.buffer),width,height)
  map.flipY=true
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
function fill(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function flecks(c, contrast) {
  const { width, height } = c.canvas
  const data = c.getImageData(0, 0, width, height)
  for (let i = 0; i < data.data.length; i += 4) {
    const delta = contrast * (random() + random() - 1)
    for (let k = 0; k < 3; k++) data.data[i + k] += delta
  }
  c.putImageData(data, 0, 0)
}
// Multiscale stains. Opposite boundaries share samples so repeat joins don't form stripes.
function mottle(c, strength) {
  const { width, height } = c.canvas
  for (let n = 4; n <= 256; n *= 4) {
    const low = surface(n + 2, n + 2)
    for (let i = 1; i <= n; i++)
      for (let j = 1; j <= n; j++) fill(low, random() < 0.5 ? '#251d17' : '#ebe6dc', i, j, 1, 1)
    low.drawImage(low.canvas, n, 0, 1, n + 2, 0, 0, 1, n + 2)
    low.drawImage(low.canvas, 1, 0, 1, n + 2, n + 1, 0, 1, n + 2)
    low.drawImage(low.canvas, 0, n, n + 2, 1, 0, 0, n + 2, 1)
    low.drawImage(low.canvas, 0, 1, n + 2, 1, 0, n + 1, n + 2, 1)
    c.globalAlpha = strength
    c.drawImage(low.canvas, 1, 1, n, n, 0, 0, width, height)
  }
  c.globalAlpha = 1
}
function fissure(c, x, y, n) {
  c.beginPath()
  c.moveTo(x, y)
  for (let j = 0; j < n; j++) {
    x += random() * 6
    y += random() * 10 - 4
    c.lineTo(x, y)
  }
  c.lineWidth = 2.4
  c.strokeStyle = '#241e173c'
  c.stroke()
  c.lineWidth = 0.86
  c.strokeStyle = '#3626146b'
  c.stroke()
}
export function paving() {
  const c = surface(1024, 1024)
  fill(c, '#69645b', 0, 0, 1024, 1024)
  for (let i = 0; i < 8; i++)
    for (let j = -1; j < 12; j++) {
      const x = 128 * i,
        y = ((j + (i % 2) * 0.5) * 1024) / 12
      const tone = 174 + Math.floor(18 * random())
      fill(c, `rgb(${tone + 4},${tone + 1},${tone - 7})`, x + 1, y + 1, 126, 1024 / 12 - 2)
      // Occasional spalled corners stay inside a slab.
      if ((i + 3*j) % 7 === 0) {
        c.fillStyle = '#867e6f'
        c.beginPath()
        c.moveTo(x+1,y+1); c.lineTo(x+11,y+1); c.lineTo(x+2,y+6)
        c.fill()
      }
      fill(c, '#fffae994', x + 1, y + 1, 125, 1.45)
      fill(c, '#ffffff60', x + 1, y + 1, 1.4, 82)
      fill(c, '#2b23193e', x + 125, y + 1, 2, 83)
      fill(c, '#2b23193e', x + 2, y + 82, 124, 2)
      if (random() < 0.055) fissure(c, x + 12, y + 3, 21)
      for (let k = 0; k < 24; k++)
        fill(c, '#56493546', x + random() * 127, y + random() * 3, random() * 4, 2.2)
    }
  // Sand and exposed aggregate, independent of the shared world seed.
  for(let i=0,seed=143;i<18000;i++){
    const x=(seed=seed*16807%2147483647)%1024
    const y=(seed=seed*16807%2147483647)%1024
    fill(c,i%3?'#483f341e':'#fffbdf3b',x,y,i%3+.5,1.5)
  }
  mottle(c, 0.046)
  flecks(c, 34)
  return sample(c)
}
export function asphalt() {
  const size=1024, c=surface(size,size), image=c.createImageData(size,size)
  let state=73193
  function grain(){
    state=state*16807%2147483647
    return state/2147483647
  }
  // Periodic binder fields give coarse and fine wear a continuous wrap in both axes.
  function field(scale){
    const n=size/scale, values=Float32Array.from({length:n*n},grain)
    return (x,y)=>{
      const i=Math.floor(x/scale), j=Math.floor(y/scale), u=x%scale/scale, v=y%scale/scale
      const k=(i+1)%n, l=(j+1)%n
      return (1-v)*((1-u)*values[j*n+i]+u*values[j*n+k])+v*((1-u)*values[l*n+i]+u*values[l*n+k])
    }
  }
  const coarse=field(128), fine=field(16)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4
    const binder=37+29*coarse(x,y)+17*fine(x,y)+22*(grain()-.5)
    const grains=grain(), grit=grains>.78?24+grain()*41:grains<.17?-14:0
    image.data[i]=binder+grit
    image.data[i+1]=binder+grit*.94+1
    image.data[i+2]=binder+grit*.81+3
    image.data[i+3]=255
  }
  // 7.2 m across: crystals 2–5 texels wide span roughly 14–35 mm.
  // Rasterize angled facets into the existing bake, wrapping grains across tile edges.
  const minerals=[[91,91,90],[117,111,101],[76,83,86],[143,138,124],[57,56,55]]
  for(let i=0;i<42000;i++){
    const cx=grain()*size, cy=grain()*size, radius=.85+grain()*1.65
    const angle=grain()*Math.PI, cs=Math.cos(angle), sn=Math.sin(angle)
    const rgb=minerals[Math.floor(grain()*minerals.length)], polished=grain()<.23
    for(let y=Math.floor(cy)-3;y<=cy+3;y++)for(let x=Math.floor(cx)-3;x<=cx+3;x++){
      const dx=x+.5-cx, dy=y+.5-cy, u=(dx*cs+dy*sn)/radius, v=(dy*cs-dx*sn)/radius
      if(Math.abs(u)+.45*Math.abs(v)>.99 || Math.abs(v-.19*u)>.63)continue
      const k=4*(((y+size)%size)*size+(x+size)%size)
      const facet=polished&&v<-.13?27:v>.34?-17:0
      for(let j=0;j<3;j++)image.data[k+j]=.2*image.data[k+j]+.8*(rgb[j]+facet)
    }
  }
  c.putImageData(image,0,0)
  return sample(c)
}
// One district UV layer. Painted contacts and traffic tracks cross material tile seams.
export function weather() {
  const ctx = surface(2048, 1280)
  fill(ctx, '#ebeae8', 0, 0, 2048, 1280)
  mottle(ctx, 0.044)
  ctx.translate(672, 600)
  ctx.scale(12, 12)
  function smudge(x, z, w, d, opacity) {
    ctx.save()
    ctx.translate(x, z)
    ctx.scale(w, d)
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    shade.addColorStop(0, 'rgba(34,30,25,' + opacity + ')')
    shade.addColorStop(0.42, 'rgba(46,40,38,' + opacity * 0.45 + ')')
    shade.addColorStop(1, 'rgba(40,40,40,0)')
    fill(ctx, shade, -1, -1, 2, 2)
    ctx.restore()
  }
  for (let j = 0; j < 750; j++)
    smudge(random() * 160 - 53, random() * 82 - 43, random() * 3, random() * 2, random() * 0.21)
  for (let j = 0; j < 3900; j++)
    smudge(random() * 133 - 53, random() * 38 - 6, random() * 0.24, 0.06 + random() * 0.08, random() * 0.43)
  for (const x of [-44, -25, 23, 39, 62]) smudge(x, x < 0 ? 10 : 11, 2.9, 2.6, 0.66)
  for (let x = -28; x <= 28; x++) {
    smudge(x, 1, 1.65, 1.2, 0.57)
    if (Math.abs(x) < 5) smudge(x, 5.24, 1.4, 0.78, 0.52)
    if (Math.abs(x) > 4 && Math.abs(x) < 16) smudge(x, 3.72, 1.5, 1.5, 0.5)
  }
  // One-off utility cuts in the asphalt; dimensions and placement are in scene metres.
  for (const [x,z,w,d] of [[-36,20,.87,1.82],[39.6,-22,1.03,2.28],[55.8,-33,.74,1.51]]) {
    ctx.beginPath()
    for (const [u,v] of [[0,.03],[.93,0],[1,.1],[.98,.95],[.08,1],[0,.82]])
      ctx.lineTo(x+u*w,z+v*d)
    ctx.closePath()
    ctx.fillStyle='#4843404d'; ctx.fill()
    ctx.strokeStyle='#302f2b63'; ctx.lineWidth=.07; ctx.stroke()
  }

  // Keep these localized wear marks independent of the district scenery seed.
  let wearSeed=875
  function wearRandom() {
    wearSeed=wearSeed*16807%2147483647
    return wearSeed/2147483647
  }
  function waiting(x,z) {
    ctx.save()
    ctx.translate(x,z)
    for(let i=0;i<24;i++){
      const u=(wearRandom()+wearRandom()-1)*1.05, v=(wearRandom()+wearRandom()-1)*1.48
      ctx.save(); ctx.translate(u,v); ctx.rotate(wearRandom()*4)
      ctx.beginPath()
      if(i%3===0){
        ctx.ellipse(0,0,.05+wearRandom()*.046,.035+wearRandom()*.025,0,0,Math.PI*2)
        ctx.fillStyle=i%2?'#3e3935e8':'#645d52dd'; ctx.fill()
      }else{
        ctx.moveTo(0,0); ctx.quadraticCurveTo(.045,.09,.016,.17+wearRandom()*.16)
        ctx.strokeStyle='#554f485e'; ctx.lineWidth=.045+wearRandom()*.045; ctx.stroke()
      }
      ctx.restore()
    }
    ctx.restore()
  }
  let map
  function contact(x, z, w, d, alpha = 0.7) {
    smudge(x, z, w, d, alpha)
  }
  function lane(x, z, len, angle) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-angle)
    for (const s of [-1, 1]) {
      for (const offset of [0.8, 2.48, 4.07, 5.76, 6.64]) {
        const y = offset * s
        for (let j = 0; j < 25; j++)
          fill(ctx, '#251e1b07', -len / 2, y + random() * 0.45 - 0.24, len, random() * 0.3)
        for (let j = 0; j < 17; j++)
          smudge(random() * len - len / 2, y + 0.3 * random(), random() * 6, 0.45, random() * 0.3)
      }
    }
    ctx.restore()
  }
  function project(m) {
    map ??= sample(ctx)
    // uv1 is generated once on the merged ground geometry by the caller.
    m.aoMap = map
    map.channel = 1
    map.anisotropy = 1
    m.aoMapIntensity = 1
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <aomap_fragment>',
        'float grime = texture2D(aoMap,vAoMapUv).r;\n reflectedLight.directDiffuse *= 0.48 + 0.62*grime;\n' +
          'reflectedLight.indirectDiffuse *= 0.15 + 0.88*grime;',
      )
    }
  }
  function unwrap(geo) {
    const p = geo.attributes.position,
      uv = []
    for (let i = 0; i < p.count; i++)
      uv.push((672 + p.getX(i) * 12) / 2048, 1 - (600 + p.getZ(i) * 12) / 1280)
    geo.setAttribute('uv1', new T.Float32BufferAttribute(uv, 2))
  }
  return { contact, lane, project, unwrap, waiting }
}
export function wornPaint(arrow = false) {
  const c = surface(512, 128)
  c.fillStyle = '#e7e5d7'
  if (arrow) {
    c.beginPath()
    c.moveTo(0, 51)
    for (const p of [
      [325, 51],
      [282, 6],
      [512, 64],
      [282, 122],
      [325, 77],
      [0, 77],
    ])
      c.lineTo(...p)
    c.closePath()
    c.fill()
  } else c.fillRect(0, 0, 512, 128)
  flecks(c, 33)
  c.globalCompositeOperation = 'destination-out'
  if (arrow) {
    for (const [x,y,w,h] of [[83,50,19,7],[188,72,26,5],[347,40,12,8],[407,78,18,4]]) {
      c.fillStyle='#000'
      c.beginPath(); c.moveTo(x,y); c.lineTo(x+w,y+1)
      c.lineTo(x+w*.63,y+h); c.lineTo(x+2,y+h-2); c.fill()
    }
  }
  if(!arrow){
    // Offset UVs select a different part of these paint losses for each
    // stripe. Use a private deterministic pattern, never the tree seed.
    for(let i=0;i<38;i++){
      const x=17+(i*137)%476,y=10+(i*59)%108
      c.fillStyle=i%3?'#0009':'#000e'
      c.beginPath()
      for(let j=0;j<14;j++){
        const angle=j*Math.PI/7,r=.54+.35*Math.sin(31*i+11*j)
        c.lineTo(x+r*(7+i%13)*Math.cos(angle),y+r*(4+i%11)*Math.sin(angle))
      }
      c.closePath();c.fill()
    }
  }
  for (let i = 0; i < 4800; i++)
    fill(c, '#000b', random() * 512, random() * 128, random() * 5, random() * 2.4)
  for (let i = 0; i < 40; i++) fill(c, '#0007', random() * 512, random() * 128, random() * 25, random() * 7)
  return new T.MeshLambertMaterial({ map: sample(c), transparent: true, opacity: 0.92, depthWrite: false })
}

// One sight line for every tree batch, including the original junction,
// Stockholm and streamed streets. Keep the shadow pass and other cameras
// (e.g. creator thumbnails) independent of the current player's view.
let playCamera
const focus=new T.Vector4(),clear=new T.Vector4(0,0,0,0),leafFocus={value:clear}
export function foliageView(camera,player,ride,active){
  playCamera=active?camera:null
  if(!active)return
  const driving=ride.occupied?ride.blend:0
  const lift=driving*((ride.bus?2.16:1.04)+ride.level-1.08)
  // Match Lambert's vViewPosition, including an off-axis shoulder or
  // paired action. Only leaves between the subject and lens can fade.
  focus.set(player.x,player.level+1.08+lift,player.z,1)
    .applyMatrix4(camera.matrixWorldInverse).multiplyScalar(-1)
  focus.w=1/(1.52+driving*(ride.bus?1.67:ride.bike?.22:1.02))**2
}
export function foliageCamera(renderer,scene,camera){
  leafFocus.value=camera===playCamera?focus:clear
}
export function foliageShader(shader){
  shader.uniforms.leafFocus=leafFocus
  shader.fragmentShader='uniform vec4 leafFocus;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
    #include <alphatest_fragment>
    if (vViewPosition.z < leafFocus.z) {
      vec2 offset = vViewPosition.xy - leafFocus.xy * (vViewPosition.z / leafFocus.z);
      float fade = 1. - smoothstep(.40, 1., dot(offset,offset) * leafFocus.w);
      fade *= smoothstep(0., .32, leafFocus.z - vViewPosition.z);
      // Feather the opening using stable screen coverage in the existing
      // opaque pass. No sorting, material cloning or per-tree traversal.
      float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.005837))));
      if (grain < fade) discard;
    }`)
}

// Branches made from individually varied clusters. Alpha-tested cards cast into the
// static sun map, so the broken shadow has exactly the same outline as the tree.
export function foliage() {
  const c = surface(512, 512)
  for (let i = 0; i < 73; i++) {
    const a = random() * 6.283,
      r = Math.sqrt(random())
    const x = 256 + Math.cos(a) * r * 195,
      y = 256 + Math.sin(a) * r * 185
    c.beginPath()
    c.moveTo(256, 340)
    c.quadraticCurveTo(256 + (x - 256) * 0.29, y + 60, x, y)
    c.lineWidth = 2
    c.strokeStyle = '#403c28'
    c.stroke()
    const hue = 76 + random() * 19,
      brightness = 17 + random() * 14 + (420 - y) * 0.031
    for (let j = 0; j < 87; j++) {
      const angle = random() * 6.28,
        d = Math.sqrt(random()) * 49
      const px = x + Math.cos(angle) * d,
        py = y + Math.sin(angle) * d
      c.fillStyle = `hsl(${hue + random() * 8},${29 + random() * 20}%,${brightness + random() * 18 - 8 - (py - y) * 0.24}%)`
      c.beginPath()
      c.ellipse(px, py, 2 + random() * 3, 4 + random() * 6, angle + random(), 0, 6.29)
      c.fill()
    }
  }
  const material = new T.MeshLambertMaterial({
    map: sample(c),
    alphaTest: 0.42,
    side: T.DoubleSide,
    emissive: 0x101708,
  })
  material.map.anisotropy = 1
  material.onBeforeRender = foliageCamera
  material.onBeforeCompile = (shader) => {
    foliageShader(shader)
    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      'vec3 objectNormal=normalize(vec3(normal.x*.36,.87,normal.z*.36));',
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal*=faceDirection;',
    )
  }
  return material
}
// Shallow, layered street silhouettes. Intentionally generic, never part of collision or the floor map.
function blocks(c, w, base, scale, far) {
  for (let x = -2; x < w; ) {
    const bay = 6 * scale,
      count = 4 + Math.floor(7 * random()),
      width = bay * count
    const floors = 3 + Math.floor(random() * 4),
      floor = 7 * scale
    const y = base - floors * floor,
      eaves = scale * (3 + 8 * random())
    const face = ['#bc9d87', '#dac6a8', '#b09f92', '#b87857', '#a48074', '#c4b9ac', '#d09b70'][
      Math.floor(random() * 7)
    ]
    const roof = ['#515e60', '#664c42', '#7b5347', '#48565a'][Math.floor(random() * 4)]
    fill(c, face, x, y, width, base - y + 8)
    fill(c, '#342e2b3b', x, y, width, floor * 0.43)
    fill(c, '#43393355', x, y + floor * (floors - 1), width, floor + 5)
    fill(c, '#ffedd3', x, y - 1.5 * scale, width, 1.5 * scale)
    c.fillStyle = roof
    c.beginPath()
    c.moveTo(x - 0.6, y - scale)
    c.lineTo(x + eaves, y - eaves)
    c.lineTo(x + width - eaves, y - eaves)
    c.lineTo(x + width + 0.5, y - scale)
    c.fill()
    for (let k = 1; k < count; k += 2) {
      const cx = x + bay * k
      if (random() > 0.48) fill(c, roof, cx, y - eaves - 4 * scale, 2 * scale, 6 * scale)
      fill(c, '#bbaa97', cx, y - scale * 4, 2.8 * scale, 3.1 * scale)
      fill(c, '#48545a', cx + 0.5 * scale, y - scale * 3.5, 1.7 * scale, 2.7 * scale)
    }
    for (let j = 0; j < floors; j++)
      for (let i = 0; i < count; i++) {
        const wx = x + bay * (i + 0.3),
          wy = y + floor * (j + 0.25)
        fill(c, '#dcc8ad', wx - scale * 0.48, wy, 3.55 * scale, 4.8 * scale)
        fill(c, random() < 0.26 ? '#808787' : '#34434c', wx, wy, 2.6 * scale, 4.15 * scale)
        fill(c, '#c7b59b', wx + 1.19 * scale, wy, 0.29 * scale, 4 * scale)
      }
    c.globalCompositeOperation = 'source-atop'
    fill(c, far ? '#bdd1dbac' : '#b2cada36', x, y - eaves - 5 * scale, width, base - y + eaves + 12 * scale)
    c.globalCompositeOperation = 'source-over'
    // Keep sky transparent above the varied ridges.
    x += width
  }
}
export function backdrop(c, w, mid) {
  const b = surface(w, 160)
  // Two independent depths with a low line of riparian trees in front.
  blocks(b, w, 133, 1.55, true)
  blocks(b, w, 144, 1.16, false)
  for (let i = 0; i < 350; i++) {
    const x = w * random(),
      y = 142 - random() * 18
    for (let k = 0; k < 60; k++) {
      b.fillStyle = random() < 0.4 ? '#536750' : '#6c8052'
      b.beginPath()
      b.arc(x + random() * 16, y + random() * 19, random() * 3.4, 0, 6.29)
      b.fill()
    }
  }
  b.globalCompositeOperation = 'source-atop'
  fill(b, '#bfd4e566', 0, 0, w, 160)
  c.drawImage(b.canvas, 0, mid - 139)
}
export function facadeStrip() {
  const c = surface(1024, 256)
  blocks(c, 1024, 256, 4.1, false)
  fill(c, '#464942', 0, 246, 1024, 10)
  // Foreground crowns break up repetitive distant windows.
  for (let i = 0; i < 18; i++) {
    const x = random() * 1024,
      y = 235 - random() * 50
    fill(c, '#323730', x, y, 3, 256 - y)
    const hue = 68 + random() * 28
    for (let j = 0; j < 40; j++) {
      const a = random() * 6.28,
        r = random() * 26
      const dx = x + r * Math.cos(a),
        dy = y + r * Math.sin(a) * 1.11
      for (let k = 0; k < 28; k++) {
        c.fillStyle = `hsl(${hue},${19 + random() * 14}%,${26 + random() * 17 + 0.46 * (y - dy)}%)`
        c.beginPath()
        c.arc(dx + random() * 16 - 8, dy + random() * 16 - 8, 1 + random() * 4, 0, 6.29)
        c.fill()
      }
    }
  }
  c.clearRect(0, 0, 1024, 5)
  // Prevent the dark bottom edge bleeding into the sky through texture filtering.
  const map = sample(c)
  map.wrapT = T.ClampToEdgeWrapping
  return new T.MeshBasicMaterial({ map, alphaTest: 0.4, side: T.DoubleSide })
}
