// Original massing constrained to the installed 84 x 36 m collision envelope.
// Roof heights, bay spacing and pavilion depths are visual estimates.
import * as T from 'three'

export function exchangeExterior(b, {box, group, mesh, panel, texture, cutout, reflection, granite}) {
  const render = 0xe9d9b8, trim = 0xf7f1e5, plinth = 0xa9a49a
  const sheet = 0xa9aca4, seam = 0x858980, tile = 0x925e50
  const glass = 0x66879b, frame = 0xc3cacc, cap = 0x43484a
  function beam(a, c, width, material) {
    const v = new T.Vector3(...a), d = new T.Vector3(...c).sub(v)
    const m = box(b, material, ...v.addScaledVector(d, .5).toArray(), width, d.length(), width)
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())
  }
  function surface(points, material) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
    geo.setIndex(points.length === 3 ? [0,1,2] : [0,1,2,0,2,3])
    geo.computeVertexNormals()
    mesh(b,geo,material,0,0,0)
  }
  function hip(x,z,w,d,eave,rise,inner) {
    const l=x-w/2,r=x+w/2,n=z-d/2,s=z+d/2
    const inset=Math.min(d*.45,w*.37), y=eave+rise
    const a=[l,eave,s], c=[r,eave,s], f=[r,eave,n], h=[l,eave,n]
    const u=[l+inset,y,z], v=[r-inset,y,z]
    surface([a,c,v,u],sheet); surface([c,f,v],sheet)
    surface([f,h,u,v],inner ? tile : sheet); surface([h,a,u],sheet)
    beam(u,v,.09,seam)
    for(const [start,end] of [[a,u],[c,v],[f,v],[h,u]]) beam(start,end,.08,seam)
    for(let i=1;i<Math.floor(w/1.5);i++){
      const t=i/Math.floor(w/1.5)
      beam([l+t*w,eave+.03,s],[u[0]+t*(v[0]-u[0]),y+.03,z],.045,seam)
    }
  }
  // The three arches have deep fanlights and dark double doors. Draw once
  // at facade resolution so each glazing bar does not need its own mesh.
  const portal = cutout(texture(384,640,(c,w,h)=>{
    c.beginPath()
    c.arc(192,192,191,Math.PI,2*Math.PI)
    c.lineTo(w,h)
    c.lineTo(0,h)
    c.closePath()
    c.clip()
    const shade=c.createLinearGradient(0,0,w,h)
    shade.addColorStop(0,'#192327')
    shade.addColorStop(.6,'#43505a')
    shade.addColorStop(1,'#1f282c')
    c.fillStyle=shade
    c.fillRect(0,0,w,h)
    c.lineWidth=16
    c.strokeStyle='#374045'
    c.stroke()
    c.strokeStyle='#ad9d80'
    c.lineWidth=5
    for(let i=0;i<=8;i++){
      c.beginPath()
      c.moveTo(192,192)
      c.lineTo(192+170*Math.cos(i*Math.PI/8),192-170*Math.sin(i*Math.PI/8))
      c.stroke()
    }
    c.fillStyle='#222d32'
    c.fillRect(0,192,w,21)
    for(const u of [22,196]){
      c.fillRect(u,217,166,423)
      c.strokeRect(u+9,225,148,314)
      c.strokeRect(u+9,552,148,69)
      c.fillStyle='#465762'
      c.fillRect(u+17,232,132,295)
      c.fillStyle='#222d32'
      c.fillRect(u,358,166,12)
      c.fillRect(u+77,228,10,300)
    }
    c.fillStyle='#cab283'
    for(const u of [169,209]) c.fillRect(u,407,7,69)
  }))
  const inscription=cutout(texture(1024,110,(c,w,h)=>{
    c.font='bold 76px serif'
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillStyle='#614d35'
    c.fillText('M A L M Ö   B Ö R S H U S',w/2,h/2,994)
    c.fillStyle='#b79252'
    c.fillText('M A L M Ö   B Ö R S H U S',w/2,h/2-3,994)
  }))
  // Use a quiet stone surround and white-painted transoms, distinct from
  // the station's brick sash family.
  const windowGlass=cutout(texture(256,448,(c,w,h)=>{
    const light=c.createLinearGradient(0,0,52,h)
    light.addColorStop(0,'#25363c')
    light.addColorStop(.42,'#74828b')
    light.addColorStop(.5,'#4e606c')
    light.addColorStop(1,'#293840')
    c.fillStyle=light
    c.fillRect(0,0,w,h)
    c.fillStyle='#24313780'
    for(let j=0;j<9;j++) c.fillRect(j*30,270+Math.sin(j*7)*24,30,180)
    c.fillStyle='#ddd8cb'
    for(const u of [5,122,241]) c.fillRect(u,0,10,h)
    for(const v of [5,93,432]) c.fillRect(0,v,w,11)
    c.fillStyle='#191c2366'
    c.fillRect(0,0,w,25)
    c.fillRect(0,0,24,h)
  }))
  windowGlass.userData.windowPane=true
  function facade(x,z,angle,width,bays,doors=[],named=false) {
    const face=group(b,x,0,z,angle)
    const spacing=width/bays
    for(const [y,h,proj] of [[.36,.72,.14],[4.43,.23,.24],[4.7,.11,.2],[9.92,.16,.22],[10.33,.35,.32]])
      box(face,y<1?plinth:trim,0,y,0,width,h,proj)
    for(let i=0;i<bays;i++){
      const u=spacing*(i+.5)-width/2
      const door=doors.includes(i)
      if(door){
        panel(face,portal,u,2.1,.13,2.26,4.19)
        box(face,plinth,u,.065,.14,2.54,.13,.35)
      }else{
        panel(face,windowGlass,u,2.36,.035,1.31,2.28)
        box(face,plinth,u,1.17,.07,1.65,.13,.2)
        box(face,trim,u,3.62,.085,1.73,.19,.22)
      }
      panel(face,windowGlass,u,7.11,.035,1.48,3.03)
      box(face,trim,u,5.54,.12,1.85,.17,.26)
      box(face,trim,u,8.81,.1,1.97,.2,.25)
      for(const sign of [-1,1])
        box(face,trim,u+sign*.81,7.14,.035,.15,3.2,.14)
    }
    for(let i=0;i<=bays;i++){
      if(i>0&&i<bays&&!doors.includes(i)&&!doors.includes(i-1))continue
      const u=(i-bays/2)*(width-.48)/bays
      box(face,trim,u,5.28,.08,.41,9.66,.22)
      for(const y of [.68,4.39,9.79])box(face,trim,u,y,.12,.62,.28,.3)
    }
    if(named) {
      // The centre is a three-arch loggia with a stone edge, not three
      // isolated rectangles. Accent the heads and recess the upper sash.
      for(let j=0;j<3;j++){
        const u=(j-1)*width/3
        for(const side of [-1,1]){
          box(face,trim,u+side*1.235,1.54,.133,.244,3.08,.23)
          box(face,plinth,u+side*1.235,.29,.145,.29,.58,.25)
          box(face,trim,u+side*1.235,3.08,.154,.37,.17,.265)
        }
        for(let k=0;k<12;k++){
          const a=Math.PI*(k+.5)/12
          box(face,trim,u+1.235*Math.cos(a),3.05+1.235*Math.sin(a),.156,.335,.207,.204).rotation.z=a-Math.PI/2
        }
      }
      box(face,render,0,10.94,0,11.92,1.18,.47)
      panel(face,inscription,0,10.97,.25,9.7,.84)
      box(face,trim,0,11.57,0,12.28,.18,.58)
    }
  }
  // Sloping rake and cap. A narrow dark plinth closes the glazing down to grade.
  function conservatory(x,z,w,d,h,angle,cols) {
    const hall=group(b,x,0,z,angle)
    box(hall,reflection,0,h/2,0,w,h,d)
    box(hall,plinth,0,.16,0,w+.06,.32,d+.04)
    box(hall,cap,0,h+.06,0,w+.16,.14,d+.1)
    for(const side of [-1,1]){
      const front=group(hall,0,0,side*d/2,side<0?Math.PI:0)
      for(let i=0;i<=cols;i++) box(front,frame,w*(i/cols-.5),h/2,.035,.11,h,.12)
      for(let i=1;i<=4;i++)box(front,frame,0,i*h/4,.03,w,.125,.13)
      for(let j=1;j<4;j++)box(hall,frame,side*w/2,h/2,d*(j/4-.5),.13,h,.11)
    }
    const slope=group(hall,0,h+.69,d*.24)
    slope.rotation.x=.27
    box(slope,glass,0,0,0,w,.1,d*.52)
    for(let j=0;j<=cols;j++)box(slope,frame,(j/cols-.5)*w,.07,0,.083,.075,d*.52)
    for(const t of [-.25,0,.25])box(slope,frame,0,.065,d*t,w,.075,.09)
    box(hall,glass,0,h+.63,-d*.25,w,1.15,d*.5)
    box(hall,cap,0,h+1.22,-d*.25,w+.08,.12,d*.51)
  }
  // The street wing steps around the glazed insertion. The entry arches
  // share the fixed collision plane, including at the edge of the join.
  function range(x,z,w,bays,rise,doors,street=false,named=false){
    const depth=9.7
    box(b,render,x,5.22,z,w,10.44,depth)
    facade(x,z+(street?1:-1)*depth/2,street?0:Math.PI,w,bays,doors,named)
    hip(x,z,w,depth+.13,10.46,rise,street)
  }
  range(-27,-5.25,19.4,6,2.68,[0],true)
  range(-11.25,-5.12,12.1,3,3.63,[0,1,2],true,true)
  range(1.3,-5.25,13,4,2.68,[],true)
  range(9.6,-5.25,3.6,1,2.22,[0],true)
  conservatory(19.45,-5.29,16.1,9.48,9.22,0,8)
  // East elevation: pale aluminium floor grids and the shallow projecting
  // entrance between the historic stone bays and the glass insertion.
  for(const y of [1.01,2.07,3.17,4.23,5.27,6.32,7.33,8.35,9.25])
    box(b,frame,19.45,y,-.395,16.07,.106,.135)
  for(let j=0;j<=8;j++)box(b,trim,11.4+j*2.0125,4.66,-.32,.137,9.24,.185)
  for(const u of [16.43,22.47]){
    box(b,cap,u,1.38,-.20,1.76,2.75,.12)
    box(b,glass,u,1.39,-.13,1.51,2.47,.05)
    box(b,frame,u,1.39,-.09,.064,2.49,.05)
  }
  box(b,cap,9.6,3.54,.24,2.68,.22,.85)
  for(const side of [-1,1])box(b,trim,9.6+side*1.42,4.89,.01,.27,9.78,.41)
  range(32.2,-5.25,9.4,3,2.71,[1],true)
  range(-27,-30.65,19.4,6,2.64,[1])
  range(-4.7,-30.85,25.2,7,3.52,[3])
  range(31.95,-30.65,9.9,3,2.62,[])
  conservatory(17.45,-30.58,19.1,9.58,7.24,Math.PI,10)
  box(b,cap,0,4.2,-17.96,73.14,8.4,16.31)
  for(const side of [-1,1]){
    const angle=side*Math.PI/2
    for(const z of [-5.25,-30.65]){
      const x=side<0?-36.7:36.9
      facade(x,z,angle,9.7,3,side<0&&z<-20?[1]:[])
      const sill=group(b,side*39.34,0,z,angle)
      box(sill,plinth,0,.22,0,9.74,.44,5.21)
      for(let j=0;j<5;j++)box(sill,granite,0,.445,j-2,9.72,.03,.045)
    }
    if(side<0){
      // Taller masonry centre at the canal end, small glass winter garden
      // on the quay corner. The opposite end has a fully glazed centre.
      box(b,render,-37.96,5.21,-17.95,3.6,10.42,15.7)
      facade(-39.76,-17.95,angle,15.7,5,[2])
      hip(-37.96,-17.95,4.1,15.8,10.42,1.85,false)
      conservatory(-39.45,-30.65,9.7,4.83,3.51,angle,6)
    }else{
      // North faces the broad Quay A landing. A hipped, pale pavilion
      // with a projecting canopy stands in front of the higher rooflight.
      box(b,render,38.67,5.21,-17.95,4.26,10.42,15.7)
      facade(40.8,-17.95,angle,15.7,5,[2])
      hip(38.67,-17.95,4.4,15.84,10.42,2.25,false)
      const porch=group(b,40.8,0,-17.95,angle)
      box(porch,cap,0,3.96,.6,6.76,.25,1.22)
      box(porch,trim,0,4.19,.58,7.03,.22,1.22)
      box(porch,trim,0,4.49,.58,6.66,.47,1.14)
      for(const u of [-2.83,2.83]){
        box(porch,trim,u,1.94,.97,.56,3.88,.5)
        box(porch,plinth,u,.29,.97,.72,.58,.64)
        box(porch,trim,u,3.67,.97,.75,.22,.67)
      }
      for(const z of [-5.25,-30.65]){
        const lights=group(b,34.41,12.13,z,angle)
        lights.rotation.x=.65
        for(const u of [-1.6,0,1.6]){
          box(lights,cap,u,0,0,1.23,.09,1.19)
          box(lights,glass,u,.064,0,1.03,.058,1.03)
        }
      }
    }
  }
  // Roof lights are flush with the outer slopes. The tile returns and
  // small chimney caps break up the dark service deck between the ranges.
  for(const [x,z,rise,side] of [[-27,-5.25,2.68,1],[1.3,-5.25,2.68,1],[-27,-30.65,2.64,-1],[-4.7,-30.85,3.52,-1]]){
    const lights=group(b,x,10.56+rise*.51,z+side*2.4)
    lights.rotation.x=side*Math.atan(rise/4.915)
    for(let i=-2;i<=2;i++){
      box(lights,cap,i*1.95,0,0,1.42,.11,1.78)
      box(lights,glass,i*1.95,.075,0,1.22,.07,1.58)
      box(lights,frame,i*1.95,.12,0,.048,.03,1.58)
    }
  }
  // Eaves, paired roof vents and the short clerestory between both lights.
  for(const x of [-32,-29,4,7,30,32]){
    for(const z of [-11.4,-24.4]) {
      box(b,0x858482,x,8.77,z,.85,.8,.86)
      box(b,frame,x,9.22,z,1,.13,1.01)
    }
  }
  for(const z of [-12,-23.8]) {
    box(b,cap,4,9.1,z,6.25,1.45,2.5)
    for(let j=0;j<5;j++)box(b,seam,4,8.65+j*.21,z,6.36,.08,2.6)
  }
  // A shallow segmented barrel and a separate taller capped lantern.
  function skylight(x,z,w,d,base,heights,flatCap) {
    const section=heights.map((h,i)=>[base+h,z-d/2+d*i/(heights.length-1)])
    const left=x-w/2,right=x+w/2
    for(let i=1;i<section.length;i++){
      const [a,n]=section[i-1],[c,s]=section[i]
      surface([[left,c,s],[right,c,s],[right,a,n],[left,a,n]],flatCap&&a===c?cap:glass)
      for(const end of [left,right]) {
        const pts=[[end,base-.12,n],[end,a,n],[end,c,s],[end,base-.12,s]]
        surface(end===right?pts:pts.reverse(),glass)
      }
      if(flatCap&&a===c)continue
      if(flatCap) {
        for(const t of [.33,.67])beam([left,a+(c-a)*t+.035,n+(s-n)*t],[right,a+(c-a)*t+.035,n+(s-n)*t],.08,frame)
      }
      const count=Math.ceil(w/1.55)
      for(let j=0;j<=count;j++){
        const u=left+w*j/count
        beam([u,a+.035,n],[u,c+.035,s],.075,frame)
      }
      beam([left,c+.035,s],[right,c+.035,s],.07,frame)
    }
  }
  skylight(-14,-17.8,32,8.8,8.38,[.12,1.83,2.58,2.82,2.58,1.83,.12],false)
  skylight(18,-17.8,21,13.6,8.38,[.12,5.12,5.12,.12],true)
  for(const [x,z,y] of [[-31,-5.25,13.2],[-21,-30.65,12.7],[2,-30.85,13.72],[32,-5.25,13.35]]) {
    box(b,plinth,x,y,z,.75,1.68,.85)
    box(b,cap,x,y+.88,z,.94,.15,1)
  }
}
