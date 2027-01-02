import * as T from 'three'
import {edgeDistance} from '../creator/contract.js'
const {abs,min,max,ceil,hypot}=Math
const plaster=0xe6e1d6,iron=0x304347,steel=0xa7b0aa,oak=0xc38d5a,white=0xfff6d5
const glyphs='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ↑↓←→•É'

// One small tile field and one glyph sheet serve the entire active stack.
// Baked ceiling pools keep the number of scene lights and shadows constant.
const n=256
let pixels,shared,users=0
function terrazzo(){
  const data=new Uint8Array(n*n*4)
  let seed=183
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const tiles=Array.from({length:64},()=>rand()*9)
  const wave=Array.from({length:n},(_,i)=>Math.cos((i-128)*Math.PI/128))
  for(let z=0,i=0;z<n;z++)for(let x=0;x<n;x++){
    const u=x%32,v=z%32,j=8*(z>>5)+(x>>5)
    const lamp=13*wave[x]+10*wave[z]
    const fleck=rand()<.063?rand()*56-33:rand()*13-6
    const light=min(255,215+lamp+fleck+tiles[j]-(u===0||v===0?36:u===1||v===1?-8:0))
    data[i++]=light;data[i++]=light;data[i++]=light;data[i++]=255
  }
  return data
}
function finishes(){
  const tile=new T.DataTexture(pixels??=terrazzo(),n,n)
  tile.colorSpace=T.SRGBColorSpace
  tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipmapLinearFilter
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.generateMipmaps=true;tile.needsUpdate=true
  let lettering=null
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas')
    c.width=768;c.height=192
    const ctx=c.getContext('2d')
    ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='bold 47px sans-serif'
    for(let i=0;i<glyphs.length;i++)ctx.fillText(glyphs[i],24+48*(i%16),34+64*(i>>4),45)
    lettering=new T.CanvasTexture(c)
    lettering.colorSpace=T.SRGBColorSpace
  }
  const material=options=>new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,...options})
  return {stone:material({map:tile}),solid:material(),sign:lettering&&material({map:lettering,alphaTest:.42})}
}

// Static details share one indexed mesh per finish per floor. All positions
// are small frame-local numbers, including at the distant standalone origins.
function batch(){
  const vertices=[],colors=[],uv=[],indices=[],color=new T.Color()
  function vertex(p,k=1,s=0,t=0){
    vertices.push(...p);colors.push(color.r*k,color.g*k,color.b*k);uv.push(s,t)
  }
  function quad(c,a,b,d,e,k=1,f=k){
    color.setHex(c)
    const i=vertices.length/3
    vertex(a,k);vertex(b,k);vertex(d,f);vertex(e,f)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function body(c,a,b,d,e,A,B,D,E){
    quad(c,a,b,d,e,.88,.99);quad(c,B,A,E,D,.78,.9)
    quad(c,A,a,e,E,.69,.79);quad(c,b,B,D,d,.72,.83)
    quad(c,e,d,D,E,1.05);quad(c,A,B,b,a,.52)
  }
  function box(c,x,y,z,w,h,d){
    const l=x-w/2,r=x+w/2,t=y-h/2,b=y+h/2,u=z+d/2,v=z-d/2
    body(c,[l,t,u],[r,t,u],[r,b,u],[l,b,u],[l,t,v],[r,t,v],[r,b,v],[l,b,v])
  }
  // Horizontal or sloping profile, with vertical end faces.
  function beam(c,x,y,z,a,b,d,w,h){
    const f=w*.5/(hypot(a-x,d-z)||1),u=(d-z)*f,v=(x-a)*f
    const section=(i,j,k)=>[[i-u,j-h/2,k-v],[i+u,j-h/2,k+v],[i+u,j+h/2,k+v],[i-u,j+h/2,k-v]]
    body(c,...section(x,y,z),...section(a,b,d))
  }
  function slab(loops,y,c,scale){
    const [shell,...cuts]=loops.map(r=>r.map(([x,z])=>new T.Vector2(x,z)))
    const faces=T.ShapeUtils.triangulateShape(shell,cuts),start=vertices.length/3
    color.setHex(c)
    for(const ring of [shell,...cuts])for(const v of ring){
      vertex([v.x,y,v.y],1,.5+v.x/scale,.5+(v.y-.94)/scale)
    }
    for(const [a,b,d] of faces)indices.push(start+a,start+b,start+d)
  }
  function type(text,x,y,z,h,c=white){
    color.setHex(c)
    const stride=h*.57
    for(let i=0;i<text.length;i++){
      const n=glyphs.indexOf(text[i])
      if(n<0)continue
      const u=x+(i-(text.length-1)/2)*stride,w=h*.37
      const a=(n%16)/16,b=1-(n>>4)/3,k=vertices.length/3
      vertex([u-w,y-h/2,z],1,a,b-1/3);vertex([u+w,y-h/2,z],1,a+1/16,b-1/3)
      vertex([u+w,y+h/2,z],1,a+1/16,b);vertex([u-w,y+h/2,z],1,a,b)
      indices.push(k,k+1,k+2,k,k+2,k+3)
    }
  }
  function attach(g,m){
    if(!indices.length||!m)return
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    if(m.map)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(indices)
    const mesh=new T.Mesh(geometry,m)
    g.add(mesh)
    return mesh
  }
  return {box,beam,quad,slab,type,attach,get count(){return vertices.length/3}}
}

const rect=(l,t,r,b)=>[[l,t],[r,t],[r,b],[l,b]]
function slabs(p,k,loops,g,m){
  const {w,depth,shaft,h,lift,hatch,cu,cv}=p
  if(k>p.topFloor)return [] // retain the city's roof surface
  const punctured=[...loops,rect(-w,-depth,w,0)]
  if(lift)punctured.push(rect(cu-shaft/2,cv-shaft/2,cu+shaft/2,cv+shaft/2))
  const top=k===p.topFloor
  let ceiling=top?loops:punctured
  if(top&&hatch){
    const {u,w,run,cut}=hatch
    ceiling=[...loops,rect(u-w/2,-run,u+w/2,-run+cut)]
  }
  // An impact must affect both sides of the same slab, never a stair,
  // lift leaf or sign sharing that level's draw.
  function face(i,shape,y,c,scale){
    const stone=batch()
    stone.slab(shape,y,c,scale)
    const mesh=stone.attach(g,m)
    return mesh?{mesh,k:i}:null
  }
  return [face(k,k?punctured:loops,.011,k?0xd4cabc:0xd9d3c7,5.12),
    face(k+1,ceiling,h-.14,0xfffcf4,7.68)].filter(Boolean)
}
function lights(p,loops,solid,walls){
  const {box}=solid,y=p.h-.158
  const good=(x,z)=>edgeDistance(loops[0],x,z)>.64&&!loops.slice(1).some(r=>edgeDistance(r,x,z)>-.64)&&
    !walls.some(t=>abs(t.u-x)<t.a+.59&&abs(t.v-z)<t.b+.11)
  let count=0
  for(let i=0;i<9;i++)for(let j=0;j<9;j++){
    const x=5.12*(i%2?-(i+1)/2:i/2),z=.94+5.12*(j%2?-(j+1)/2:j/2)
    if(p.last&&z<.1&&z>-p.depth-.1&&x>-p.w-.61&&x<p.right+.61||
      p.opposed&&abs(z-p.cv)<p.shaft/2+.1&&abs(x-p.cu)<p.shaft/2+.61||!good(x,z))continue
    box(steel,x,y,z,1.18,.038,.158)
    box(white,x,y-.024,z,1.1,.017,.128)
    if(++count===34)return
  }
}
function sign(b,t,x,y,z,label,w=1.04){
  b.box(iron,x,y,z,w,.357,.034)
  b.box(oak,x,y-.167,z+.018,w-.04,.011,.008)
  t.type(label,x,y+.012,z+.02,min(.296,w/(label.length*.635)))
}
const number=n=>String(n).padStart(2,'0')
function stair(p,k,b,t,tint){
  const {w,depth,run,n,h,topFloor,hatch}=p
  const {box,beam}=b,riser=h/(n*2),pitch=run/n
  const top=k===topFloor,wall=h
  // Continuous boundary around the cut. The lobby is the only opening.
  for(const s of [-1,1]){
    box(plaster,s*w,wall/2,-depth/2,.095,wall,depth)
    box(tint,s*w,.44,-depth/2,.103,.88,depth)
    box(oak,s*w,.873,-depth/2,.114,.036,depth)
    box(iron,s*w,.074,-depth/2,.124,.144,depth)
    box(iron,s*w,wall/2,.003,.113,wall,.075)
  }
  box(plaster,0,wall/2,-depth,w*2+.09,wall,.1)
  box(tint,0,.445,-depth,w*2+.1,.88,.11)
  box(iron,0,.076,-depth,w*2+.107,.148,.13)
  // Close the vertical edge between slab underside and the last riser.
  if(k)box(steel,0,-.067,.01,2*w-.071,.148,.046)
  if(!k){
    // There is no phantom descent into the underside of the first flight.
    box(tint,w/2,(h-.14)/2,-.048,w-.08,h-.14,.098)
    box(iron,w/2,.086,.013,w-.08,.156,.036)
    sign(b,t,w/2,1.52,.025,top?'← TAK':'← 01',w*.73)
    box(oak,w/2,.927,.019,w-.08,.049,.036)
  }
  if(top&&hatch){
    serviceStair(hatch,b)
    if(k){
      box(steel,-w/2,h-.171,.009,w,.079,.084)
      sign(b,t,-w/2,h-.298,.048,'TAK ↑',min(w*.84,1.08))
    }
    return
  }
  if(top){
    // Guard the unused half of the top opening without closing the
    // descending stair. The final enclosed storey still has a ceiling.
    for(const s of [-w+.06,-w/2,-.04])box(iron,s,.48,.002,.05,.97,.05)
    for(const y of [.29,.6,.95])beam(y>.9?oak:iron,-w+.03,y,0,-.04,y,0,.068,y>.9?.065:.024)
    return
  }
  box(0xc9c0ae,0,h/2-.086,-(depth+run)/2,w*2-.092,.172,depth-run+.008)
  box(steel,0,h/2-.09,-run,2*w-.1,.144,.016)
  const landing=h/2
  sign(b,t,0,landing+1.23,-depth+.078,'← '+number(k)+'   '+number(k+1)+' →',w*1.14)
  box(iron,0,landing+2.013,-depth+.095,1.09,.092,.102)
  box(white,0,landing+1.994,-depth+.155,1.033,.061,.041)
  for(const s of [-1,1]){
    const x=s*w/2,base=s<0?0:h,rate=s<0?1:-1
    beam(0xa6a499,x,base-.181,0,x,landing-.181,-run,w-.093,.116)
    for(let i=0;i<n;i++){
      const z=-(i+.5)*pitch,y=base+rate*(i+.5)*riser,front=z+rate*pitch/2
      box(0xd8d2c4,x,y-.023,z,w-.071,.046,pitch+.01)
      box(0x9b9f9b,x,y-riser/2-.03,front-rate*.027,w-.079,riser,.044)
      box(0x554f47,x,y+.002,front-rate*.029,w-.12,.009,.031)
    }
    for(const u of [s*.062,s*(w-.12)]){
      const posts=ceil(run/.61)
      for(let j=0;j<=posts;j++){
        const f=j/posts
        box(iron,u,base+(landing-base)*f+.427,-run*f,.038,1.018,.038)
      }
      for(const y of [.22,.52,.925,.971]){
        beam(y>.95?oak:iron,u,base+y,0,u,landing+y,-run,y>.95?.067:.037,y>.95?.058:.032)
      }
    }
  }
}

// A short steel service stair sits over the ascending half of the
// regular stairwell. Its centreline, treads, and landing use the same
// rise as the foot solver, including on a raised roof.
function serviceStair(a,b){
  const {u,w,run,n,rise}=a,pitch=run/n,step=rise/n
  for(let i=0;i<n;i++){
    const z=-(i+.5)*pitch,y=(i+.5)*step
    b.box(steel,u,y-.022,z,w-.054,.044,pitch+.015)
    b.box(iron,u,y-.004,z+pitch*.39,w-.08,.018,.026)
  }
  for(const s of [-1,1]){
    const x=u+s*(w/2-.046),height=rise-1.08,length=run*height/rise,posts=ceil(length/.84)
    b.beam(iron,x,-.106,0,x,rise-.106,-run,.056,.17)
    // Keep the handrail and posts below the closed cover.
    for(let i=0;i<=posts;i++)b.box(iron,x,height*i/posts+.39,-length*i/posts,.04,1.04,.04)
    for(const y of [.44,.92])b.beam(y>.5?oak:iron,x,y,0,x,height+y,-length,.047,.046)
  }
}

// Service treads follow the same measured return as the feet. The
// native pitch remains visible between the stringers and at the foot.
function returnStair(s,lift,b){
  const {u,v,dx,dz,n,pitch,width,rise}=s
  const at=(t,y,side=0)=>[u+dx*t+dz*side,lift+y,v+dz*t-dx*side]
  for(let i=0;i<n;i++){
    const t=i*pitch,y=-(i+1)*rise
    b.beam(steel,...at(t,y-.023),...at(t+pitch,y-.023),width,.046)
    b.beam(iron,...at(t+pitch-.027,y+.002),...at(t+pitch,y+.002),width-.05,.006)
  }
  for(const side of [-1,1]){
    const x=side*(width/2-.034)
    b.beam(iron,...at(0,-rise,x),...at(n*pitch,-(n+1)*rise,x),.054,.129)
    if(n<3)continue
    for(const i of [0,n])b.box(iron,...at(i*pitch,.39-i*rise,x),.04,1.1,.04)
    b.beam(steel,...at(0,.92,x),...at(n*pitch,.92-n*rise,x),.05,.05)
  }
}

// The hinged leaf lives only on the active roof. A raised curb closes
// the gap between the eave and a pitched cover around the actual cut.
function hatchCover(a,lift,b,g,m){
  const {u,w,d,run,cut}=a,z=-run+d/2,top=lift+.045
  if(a.steps)returnStair(a.steps,lift,b)
  for(const side of [-1,1]){
    b.box(iron,u+side*w/2,(lift-.085)/2,-run+cut/2,.055,lift+.20,cut+.04)
    b.box(steel,u+side*w/2,top,z,.064,.06,d+.04)
  }
  for(const v of [-run,-run+cut])b.box(iron,u,(lift-.14)/2,v,w,.14+lift,.036)
  if(lift>.001){
    b.box(steel,u,lift-.038,-run-.49,w,.076,.98)
    for(const side of [-1,1])b.box(iron,u+side*w/2,lift/2,-run-.49,.04,lift,.98)
    b.box(iron,u,lift/2,-run-.98,w,lift,.04)
    if(cut>d)b.box(iron,u,lift-.044,-run+(cut+d)/2,w,.088,cut-d)
  }
  b.box(steel,u,top,-run+d,w,.065,.044)
  // The grab rail is outboard of the leaf's arc, on the step-off side.
  const rail=u+w/2+.065
  for(const v of [-run+.045,-run+d-.045])b.box(iron,rail,top+.443,v,.047,.924,.047)
  for(const y of [.44,.91])b.box(steel,rail,top+y,z,.045,.045,d-.04)
  const hinge=new T.Group(),lid=batch()
  g.add(hinge);hinge.name='Roof hatch';hinge.position.set(u-w/2,top+.018,z)
  lid.box(iron,w/2,.012,0,w,.066,d)
  lid.box(0x697f82,w/2,.048,0,w-.076,.027,d-.088)
  for(const s of [-1,1]){
    lid.box(steel,w/2,-.032,s*d*.34,w-.048,.035,.052)
    lid.box(iron,.024,.004,s*d*.32,.088,.094,.185)
    lid.box(steel,w-.127,.106,s*.13,.026,.101,.027)
  }
  lid.box(steel,w-.127,.155,0,.034,.03,.287)
  lid.box(oak,w-.134,-.05,0,.074,.061,.282)
  lid.attach(hinge,m)
  return opened=>{hinge.rotation.z=opened*1.66}
}

function parapet(loops,b){
  for(const ring of loops)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [x,z]=ring[j],[a,d]=ring[i]
    if(hypot(a-x,d-z)<.02)continue
    b.beam(steel,x,.112,z,a,.112,d,.165,.215)
    for(const y of [.55,.984])b.beam(iron,x,y,z,a,y,d,.047,.049)
    const n=max(1,min(60,ceil(hypot(x-a,z-d)/2.07)))
    for(let k=0;k<n;k++)b.box(iron,x+(a-x)*k/n,.592,z+(d-z)*k/n,.044,.8,.044)
  }
}

// Four telescoping leaves. Updating only their horizontal vertex offsets
// gives a real central gap without a scene object for every moving strip.
function gates(p,g,m,z){
  const b=batch(),groups=[],w=.155*p.shaft
  for(const side of [-1,1])for(let i=0;i<2;i++){
    const from=b.count,x=p.cu+side*(i+.5)*w,v=z-i*.025
    b.box(i?0x8c9798:0xaeb8b6,x,1.094,v,w-.003,2.18,.023)
    b.box(iron,x-side*(w/2-.006),1.094,v,.008,2.178,.026)
    b.box(steel,x,.133,v,w-.015,.043,.027)
    groups.push({from,to:b.count,dx:side*w*(2-i)})
  }
  const attr=b.attach(g,m).geometry.attributes.position
  const start=attr.array.slice()
  let previous=0
  return open=>{
    if(previous===open)return
    previous=open
    for(const {from,to,dx} of groups)for(let i=from;i<to;i++)attr.setX(i,start[i*3]+dx*open)
    attr.needsUpdate=true
  }
}
function shaft(p,k,b,t,tint){
  const {cu,shaft:w,h}=p,d=w/2,height=h,header=height-2.19
  for(const s of [-1,1]){
    b.box(plaster,cu+s*d,height/2,-d,.1,height,w)
    b.box(iron,cu+s*d,.071,-d,.113,.142,w)
    b.box(tint,cu+s*.405*w,1.09,-.013,.19*w,2.18,.105)
    b.box(steel,cu+s*.31*w,1.105,.01,.038,2.21,.102)
    b.box(iron,cu+s*(d-.027),1.09,.022,.064,2.18,.078)
  }
  b.box(tint,cu,height/2,-w,w+.1,height,.102)
  b.box(tint,cu,height-header/2,-.028,w+.088,header,.138)
  b.box(steel,cu,2.18,.018,.64*w,.04,.113)
  b.box(steel,cu,.013,-.012,.633*w,.026,.29)
  b.box(iron,cu+.409*w,1.15,.048,.114,.287,.025)
  b.box(white,cu+.409*w,1.16,.066,.059,.06,.021)
  const label=k?'PLAN '+number(k):'ENTRÉ'
  sign(b,t,cu,2.19+min(.252,header/2),.052,label,w*.534)
}
// Use the shared lettering sheet for a real floor readout inside the cab.
// Updating UVs avoids creating a texture or another mesh at every stop.
function indicator(p,g,m){
  const digits=batch()
  digits.type('00',p.cu,1.565,-p.shaft+.193,.224,0xbffbdd)
  const uv=digits.attach(g,m)?.geometry.attributes.uv
  let last=-1
  return (level)=>{
    if(!uv||last===level)return
    last=level
    const text=number(level)
    for(let i=0;i<2;i++)for(let j=0;j<4;j++)
      uv.setX(4*i+j,(Number(text[i])+(j===1||j===2?1:0))/16)
    uv.needsUpdate=true
  }
}
function cabin(p,g,m){
  const b=batch(),{cu,shaft:w}=p,d=w/2,z=-d-.025
  const oakLight=0xcfaa7f
  b.box(iron,cu,-.033,z,w-.12,.082,w-.15)
  b.box(0xb8b2a1,cu,.01,z,w-.34,.012,w-.38)
  b.box(plaster,cu,2.217,z,w-.12,.076,w-.15)
  b.box(white,cu,2.17,z,w-.59,.027,w-.62)
  b.box(steel,cu,1.101,-w+.093,w-.161,2.2,.079)
  b.box(oakLight,cu,1.091,-w+.14,w-.34,1.934,.022)
  b.box(iron,cu,.9,-w+.18,w-.43,.053,.056)
  for(const s of [-1,1]){
    b.box(steel,cu+s*.31*w,1.1,-w+.157,.023,1.93,.009)
    b.box(0x9b7856,cu+s*.296*w,1.1,-w+.156,.01,1.93,.009)
  }
  b.box(steel,cu,1.565,-w+.16,.493,.276,.021)
  b.box(0x11232a,cu,1.565,-w+.176,.461,.241,.021)
  for(const s of [-1,1]){
    b.box(steel,cu+s*(d-.087),1.1,z,.073,2.2,w-.14)
    b.box(plaster,cu+s*(d-.133),1.25,z,.027,1.623,w-.31)
    b.box(iron,cu+s*(d-.178),.9,z,.054,.053,w-.61)
    b.box(0x525f60,cu+s*(d-.132),1.38,-.419,.036,.75,.218)
    for(let i=0;i<3;i++)b.box(i===2?white:steel,cu+s*(d-.158),1.217+.135*i,-.42,.022,.07,.07)
    b.box(steel,cu+s*.405*w,1.09,-.166,.19*w,2.18,.042)
  }
  b.attach(g,m)
  return gates(p,g,m,-.104)
}
function drop(g){
  g.removeFromParent()
  g.traverse(o=>o.geometry?.dispose())
}
export function levelArt(b,p,root){
  const group=new T.Group(),m=shared??=finishes()
  users++
  group.name='Shared levels'
  group.position.set(p.x,b.base,p.z);group.rotation.y=p.angle
  root.add(group)
  function liftFrame(parent){
    if(!p.opposed)return parent
    const frame=new T.Group()
    frame.position.z=p.cv-p.shaft/2;frame.rotation.y=Math.PI
    parent.add(frame)
    return frame
  }
  let cab=()=>{}
  if(p.lift){
    const g=new T.Group()
    liftFrame(group).add(g)
    const gate=cabin(p,g,m.solid),indicate=indicator(p,g,m.sign)
    cab=(y,open,visible=true)=>{
      g.visible=visible;g.position.y=y-b.base;gate(open)
      if(visible)indicate(Math.round((y-b.base)/p.h))
    }
    cab(b.base,1)
  }
  const tint=/office|tower|modern/.test(b.kind)?0x35565c:/timber|house|residen/.test(b.kind)?0x566857:0x366260
  function floor(k,loops,walls){
    const g=new T.Group(),solid=batch(),signs=batch()
    g.position.y=p.h*k
    g.name='Level '+k
    group.add(g)
    const faces=slabs(p,k,loops,g,m.stone)
    let gate=null,cover=null
    if(p.roof&&k===p.last){
      if(!b.route)parapet(loops,solid)
      cover=hatchCover(p.hatch,p.hatch.y-b.top,solid,g,m.solid)
    }else{
      const fixtures=batch()
      lights(p,loops,fixtures,walls)
      const mesh=fixtures.attach(g,m.solid)
      if(mesh)faces.push({mesh,k:k+1,fixture:true})
      if(p.last)stair(p,k,solid,signs,tint)
      if(p.lift){
        const lift=liftFrame(g),metal=p.opposed?batch():solid,text=p.opposed?batch():signs
        shaft(p,k,metal,text,tint)
        if(p.opposed){metal.attach(lift,m.solid);text.attach(lift,m.sign)}
        gate=gates(p,lift,m.solid,-.019)
      }
    }
    solid.attach(g,m.solid);signs.attach(g,m.sign)
    return {g,gates:gate,hatch:cover,slabs:faces,dispose:()=>drop(g)}
  }
  function dispose(){
    drop(group)
    if(!--users){
      for(const material of Object.values(m))if(material){material.map?.dispose();material.dispose()}
      shared=null
    }
  }
  return {floor,cab,dispose}
}
