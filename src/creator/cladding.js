// Curved architectural skins. Their JSON describes geometry only. One
// city-owned program and indexed draw per lot, solid section bars batched
// with other building hardware. The envelope is the occupied wall.
import * as T from 'three'
import {A} from '../malmo/materials.js'
import {Batch} from '../stockholm/geometry.js'
import {panelAt,panelBudget,panelMaterials} from './contract.js'
const {abs,min,max,cos,sin,PI,hypot}=Math
const vertexShader=[
 '#include <fog_pars_vertex>',
 'attribute vec3 tone;',
 'attribute vec4 finish;',
 'varying vec3 vWorld,vTone,vNormal,vPoint;',
 'varying vec2 vUv;',
 'varying vec4 vFinish;',
 'void main(){',
 '  vUv=uv; vTone=tone; vFinish=finish; vPoint=position;',
 '  vWorld=(modelMatrix*vec4(position,1.)).xyz;',
 '  vNormal=normalize(mat3(modelMatrix)*normal);',
 '  vec4 mvPosition=modelViewMatrix*vec4(position,1.);',
 '  gl_Position=projectionMatrix*mvPosition;',
 '  #include <fog_vertex>',
 '}'
].join('\n')
const fragmentShader=[
 '#include <fog_pars_fragment>',
 'uniform sampler2D dome,metropolis,profile;',
 'uniform mat2 toLocal;',
 'varying vec3 vWorld,vTone,vNormal,vPoint;',
 'varying vec2 vUv;',
 'varying vec4 vFinish;',
 'float hash(vec2 p){return fract(sin(dot(p,vec2(23.61,64.273)))*21347.523);}',
 'vec3 street(vec2 uv,vec2 tile){',
 '  vec2 q=tile*.25+.0078125+fract(uv)*.234375;',
 '  return textureGrad(metropolis,q,dFdx(uv)*.234375,dFdy(uv)*.234375).rgb;',
 '}',
 'void main(){',
 '  float rough=vFinish.x,kind=vFinish.y;',
 '  vec2 grid=mix(vUv,vec2(vUv.x-vUv.y,vUv.x+vUv.y),max(0.,vFinish.z));',
 '  vec2 scale=max(fwidth(grid),vec2(.0001));',
 '  vec2 cell=floor(grid),pane=fract(grid)-.5;',
 '  float close=vFinish.z<0.?0.:1.-smoothstep(.15,.83,max(scale.x,scale.y));',
 '  float k=hash(cell+vec2(.81,3.8)),m=hash(cell+vec2(62.1,14.7));',
 '  vec3 ray=normalize(vWorld-cameraPosition);',
 '  vec3 face=normalize(vNormal);',
 '  if(dot(face,ray)>0.)face*=-1.;',
 '  vec3 across=normalize(cross(face,abs(face.y)>.93?vec3(1.,0.,0.):vec3(0.,1.,0.)));',
 '  vec3 up=cross(across,face);',
 // A continuous formed surface is glazed with individually planar panes.
 // A small bevel brightens the reflection at the actual mullion edges.
 '  vec2 border=(.5-abs(pane))/scale;',
 '  float rim=(1.-smoothstep(.24,1.22,min(border.x,border.y)))*close;',
 '  vec2 tilt=(vec2(k,m)-.5)*.091+pane*(.045+rim*.059);',
 '  vec3 n=normalize(face+(across*tilt.x+up*tilt.y)*close);',
 '  vec3 r=reflect(ray,n);',
 '  float edge=pow(1.-clamp(-dot(ray,n),0.,1.),4.);',
 '  vec2 skyUV=vec2(atan(r.z,-r.x)/6.28318530718,.5+asin(clamp(r.y,0.,1.))/3.14159265);',
 '  vec3 sky=textureLod(dome,skyUV,.64+rough*3.4).rgb;',
 '  vec2 dir=toLocal*r.xz;',
 '  vec4 skyline=texture2D(profile,vec2(atan(dir.y,dir.x)/6.2831853+.5,vFinish.w));',
 '  float distanceM=max(1.,skyline.r*320.);',
 '  float y=vPoint.y+distanceM*r.y/max(.024,length(dir));',
 // G and A store a 16-bit height in fifths of a metre.
 '  float top=dot(skyline.ga,vec2(256.,1.))*51.;',
 '  vec2 front=vec2(skyline.b*2.6+dot(vPoint.xz,vec2(-dir.y,dir.x))*.039,y/14.);',
 '  vec3 city=street(front,vec2(1.,1.))*.78+vec3(.03,.037,.046);',
 '  float obstruction=step(.02,top)*smoothstep(-.5,.4,y)*(1.-smoothstep(top-.57,top+.57,y));',
 '  vec2 floorUV=(vPoint.xz-dir*vPoint.y/min(-.045,r.y))*.135;',
 '  vec3 ground=vec3(.014,.017,.021)+.4*street(floorUV,vec2(1.,3.));',
 '  vec3 env=mix(ground,sky,smoothstep(-.12,.08,r.y));',
 '  env=mix(env,city,obstruction*.95);',
 // A panel has a thin reflective face, a coloured inner ply and a
 // separate recessed architectural layer. Keep the high-frequency part
 // out of the distant mip levels. Derivatives are taken before wrapping.
 '  float slope=1.-abs(dot(ray,n));',
 '  vec2 offset=vec2(dot(ray,across),dot(ray,up))/(1.29-slope*.74);',
 '  vec2 windows=vUv*vec2(.215,.38)+offset*vec2(.33,.45);',
 '  vec3 behind=street(windows,vec2(0.,0.));',
 '  float lit=clamp(dot(n,normalize(vec3(-.5,.7,.6))),0.,1.);',
 '  float highlight=pow(max(0.,dot(r,normalize(vec3(-.5,.7,.6)))),mix(196.,8.,rough));',
 '  vec3 metal=vTone*(.14+lit*.48)+env*(vTone*.44+.19);',
 '  float density=clamp(1.19*max(max(vTone.r,vTone.g),vTone.b),0.,1.);',
 '  vec3 coat=pow(vTone,vec3(1.36));',
 '  vec3 tint=mix(vec3(.21)+.53*vTone,.031+coat,density);',
 '  float spandrel=smoothstep(.22,.39,abs(fract(windows.y*2.+.13)-.5));',
 '  float reveal=smoothstep(.016,.09,abs(fract(windows.x*4.)-.5));',
 '  float beam=1.-smoothstep(.007,.023,abs(fract(windows.y*2.-.08)-.5));',
 '  float litBay=hash(floor(windows*vec2(4.,2.)));',
 '  vec3 interior=behind*(.48+litBay*.95)+beam*close*vec3(.39,.34,.26);',
 '  interior=mix(interior,vec3(.03,.033,.036),spandrel*.77*close);',
 '  interior*=mix(1.,.29+.71*reveal,close);',
 // Clear and strongly tinted glass respond differently to the angle.
 // On curved panels reflect the inner lattice with a parallax offset.
 '  vec2 secondary=grid+offset*vec2(1.52,1.34);',
 '  vec2 joint=abs(fract(secondary+.5)-.5);',
 '  float rib=1.-smoothstep(.015,.05,min(joint.x,joint.y));',
 '  vec2 soft=abs(fract(secondary+.37)-.5);',
 '  float sheen=1.-smoothstep(0.,.21,min(soft.x,soft.y));',
 '  float depth=1.+close*(.11-.35*rib-.19*sheen);',
 '  float shade=.68+.24*lit+.46*edge;',
 '  float stripe=step(.73,hash(vec2(cell.x,7.)));',
 '  float coating=clamp(.65+(k-.5)*.51+.1*stripe,.39,.99);',
 '  vec3 lightThrough=(.025+density*.015+interior*(.61+lit*.17))*(.10+vTone);',
 '  vec3 glass=lightThrough*(1.12-.72*edge)+env*(tint*coating*shade+vec3(.036+edge*.49));',
 // Coloured laminated glass reflects a narrow band of light between
 // the panes. Keep neutral glazing neutral and vary only the coating.
 '  float saturation=max(max(vTone.r,vTone.g),vTone.b)-min(min(vTone.r,vTone.g),vTone.b);',
 '  float dye=smoothstep(.15,.83,saturation);',
 '  float facet=mix(.45,1.71,k)*(.55+.79*m);',
 '  float glint=smoothstep(.82,.99,lit)*.45+.23*smoothstep(.82,1.,abs(dot(n,normalize(vec3(.48,.18,-.63)))));',
 '  glass=mix(glass,glass*(.30+vTone*1.6)+vTone*(.036+.22*sheen+glint)*(facet+.18)*shade,dye*close);',
 // Raking light catches the exterior ply even on highly coloured glass.
 // An inward fold picks up its neighbours. Fade the second reflection
 // at distance to avoid a shimmering beat between the two lattices.
 '  float skyward=smoothstep(.04,.62,n.y);',
 '  float facing=clamp(skyward+edge*.81,0.,1.);',
 '  float gleam=smoothstep(.2,.8,k)*(.48+.52*sheen);',
 '  float angle=clamp(.24+r.y*.7+.18*m,0.,1.);',
 '  float occlusion=1.-.57*(1.-smoothstep(.0,7.,vPoint.y))*(1.-facing);',
 '  glass*=mix(1.,occlusion*(.67+.34*angle+.42*gleam),dye*close);',
 '  glass+=env*edge*.48+sky*(.08+.96*facing)*facing*(.49+.71*gleam)*dye;',
 '  glass+=dye*close*gleam*max(.0,lit-.47)*(.18+.82*sheen)*(vTone+vec3(.69));',
 '  glass*=mix(.9,depth,close);',
 '  float seal=min(border.x,border.y);',
 '  float shadow=(1.-smoothstep(.7,3.8,seal))*close;',
 '  float bevel=(1.-smoothstep(0.,.7,abs(seal-1.6)))*close;',
 '  glass=glass*(1.-shadow*.37)+vec3(.21,.17,.13)*bevel*(.18+.82*lit);',
 '  vec3 outLight=kind<.5?glass:kind<1.5?metal:kind<2.5?vTone*(.42+.69*lit)+env*.091:vTone*(.23+.46*lit)+env*.115;',
 '  outLight*=1.+close*((k-.5)*.33+(m-.5)*.14);',
 '  outLight+=vec3(.99,.88,.7)*highlight*(1.-rough)*.65;',
 '  outLight=mix(outLight,outLight*.63+.035*env,rim);',
 '  gl_FragColor=vec4(outLight,1.);',
 '  #include <tonemapping_fragment>',
 '  #include <colorspace_fragment>',
 '  #include <fog_fragment>',
 '}'
].join('\n')

// A tiny per-surface angular skyline: refit on a changed neighboring
// claim only. Reuse city and sky textures without baking any user photo,
// requiring a cube camera or rendering the city a second time each frame.
function profiles(panels){
  const n=384,buf=new Uint8Array(n*panels.length*4),map=new T.DataTexture(buf,n,panels.length)
  map.wrapS=T.RepeatWrapping
  const centers=panels.map(p=>panelAt(p,.5,.5))
  function update(features){
    buf.fill(0)
    for(const [j,[x,,z]] of centers.entries()){
      const slot=j*n*4
      for(const row of features){
        if(!row.parts||row.kind!=='roof'||!row.bounds||row.distance>325)continue
        const [l,t,r,b]=row.bounds,u=(l+r)/2-x,v=(t+b)/2-z,w=r-l,d=b-t
        const distance=hypot(u,v)
        if(distance<max(2,hypot(w,d)*.38)||distance>322)continue
        const theta=Math.atan2(v,u),extent=Math.atan2((abs(sin(theta))*w+abs(cos(theta))*d)*.5,distance)
        const left=Math.round(n*((theta-extent)/(2*PI)+.5)),right=Math.round(n*((theta+extent)/(2*PI)+.5))
        const height=min(65535,max(1,Math.round(row.height*5)))
        for(let i=left;i<=right;i++){
          const k=slot+4*((n+i)%n)
          if((buf[k+1]||buf[k+3])&&buf[k]*320<distance*255)continue
          buf[k]=min(255,Math.round(distance*255/320))
          buf[k+1]=height>>8
          buf[k+2]=Math.round(255*(i-left)/max(1,right-left))
          buf[k+3]=height&255
        }
      }
    }
    map.needsUpdate=true
  }
  return {map,update}
}

// Open rectangular mullion profiles. The curve samples used for frame
// endpoints are identical to the glass control net, including at a seam.
// Two adjacent diamond sheets can share their vertical control edge.
// Keep a single continuous lattice instead of erecting two extra posts
// and a straight black seam each time a surface needs another patch.
function sharedSides(panels){
  const seams=new Map(),edges=new Map()
  for(const p of panels)if(p.pattern==='diamond'){
    for(const side of [0,1]){
      const key=JSON.stringify([p.material,p.tint,p.grid[1],p.net.map(row=>side?row.at(-1):row[0])])
      const prior=edges.get(key)
      if(!prior){edges.set(key,{side,p});continue}
      if(side===prior.side||p===prior.p)continue
      for(const row of [p,prior.p])if(!seams.has(row))seams.set(row,[])
      seams.get(p)[side]=prior.p
      seams.get(prior.p)[prior.side]=p
    }
  }
  return seams
}
function joinNormals(normal,edges,offsets){
  const a=new T.Vector3(),b=new T.Vector3()
  for(const [p,[left]] of edges){
    if(!left)continue
    const l=offsets.get(left),r=offsets.get(p)
    if(!l||!r||l.nv!==r.nv)continue
    for(let i=0;i<=l.nv;i++){
      const m=l.base+l.nu+i*(l.nu+1),n=r.base+i*(r.nu+1)
      a.fromBufferAttribute(normal,m)
      b.fromBufferAttribute(normal,n)
      // Preserve genuinely angular folds and opposite winding.
      if(a.dot(b)<.76)continue
      a.add(b).normalize()
      normal.setXYZ(m,a.x,a.y,a.z);normal.setXYZ(n,a.x,a.y,a.z)
    }
  }
}
function fittings(b,p,price,seams){
  if(p.pattern==='plain')return
  const [cols,rows]=p.grid,{nu,nv}=price
  const w=(p.width||.066)/2,d=(p.depth||.092)/2,color=parseInt((p.frame||'#453c32').slice(1),16)
  const point=(u,v)=>new T.Vector3(...panelAt(p,u/cols,v/rows))
  function bar(x,y,u,v){
    const L=Math.max(Math.abs(x-u)*nu/cols,Math.abs(y-v)*nv/rows)
    let start=point(x,y),ends
    for(let k=1;k<=L;k++){
      const tx=x+(u-x)*k/L,ty=y+(v-y)*k/L
      const end=point(tx,ty),dir=end.clone().sub(start).normalize()
      const a=point(tx+.001,ty).sub(end),z=point(tx,ty+.001).sub(end)
      const normal=a.cross(z).normalize(),side=dir.clone().cross(normal).setLength(w)
      if(!side.lengthSq())return
      const depth=side.clone().cross(dir).setLength(d)
      const profile=q=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>q.clone().addScaledVector(side,i).addScaledVector(depth,j).toArray())
      const s=ends||profile(start),e=profile(end)
      for(let j=0;j<4;j++)b.face(s[j],s[(j+1)%4],e[(j+1)%4],e[j],color,A.cast,[0,0,.052,.96],.78)
      start=end;ends=e
    }
  }
  if(p.pattern==='diamond'){
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      bar(x,y,x+1,y+1);bar(x+1,y,x,y+1)
    }
    if(!seams?.[0])bar(0,0,0,rows)
    if(!seams?.[1])bar(cols,0,cols,rows)
  }else for(let i=0;i<=cols;i++)bar(i,0,i,rows)
  if(p.pattern==='grid')for(let j=1;j<rows;j++)bar(0,j,cols,j)
  bar(0,0,cols,0);bar(0,rows,cols,rows)
}
export function* cladding(parent,mats,sky,panels,view){
  if(!panels?.length)return
  const shell=new Batch(mats),positions=[],indices=[],tones=[],finish=[],uv=[]
  const {map,update}=profiles(panels),seams=sharedSides(panels),offsets=new Map()
  const refresh=()=>update(view?.report().features||[])
  refresh()
  for(const [j,p] of panels.entries()){
    const budget=panelBudget(p),{nu,nv}=budget
    const base=positions.length/3,start=new T.Color(p.tint),rough=p.roughness??(p.material==='glass'?.13:.49)
    for(let t=0;t<=nv;t++)for(let s=0;s<=nu;s++){
      positions.push(...panelAt(p,s/nu,t/nv))
      tones.push(start.r,start.g,start.b)
      uv.push(s*p.grid[0]/nu,t*p.grid[1]/nv)
      finish.push(rough,panelMaterials.indexOf(p.material),p.pattern==='diamond'?1:p.pattern==='plain'?-1:0,(j+.5)/panels.length)
      if(!s||!t)continue
      const k=base+t*(nu+1)+s
      indices.push(k-nu-2,k-nu-1,k,k-nu-2,k,k-1)
    }
    offsets.set(p,{base,nu,nv})
    fittings(shell,p,budget,seams.get(p))
    yield
  }
  const geo=new T.BufferGeometry(),angle=parent.rotation.y,c=cos(angle),s=sin(angle)
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('tone',new T.Float32BufferAttribute(tones,3))
  geo.setAttribute('finish',new T.Float32BufferAttribute(finish,4))
  geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere()
  joinNormals(geo.getAttribute('normal'),seams,offsets)
  const main=new T.ShaderMaterial({fog:true,side:T.DoubleSide,vertexShader,fragmentShader,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),dome:{value:sky||mats.ink.map},
      metropolis:{value:mats.ink.map},profile:{value:map},toLocal:{value:new T.Matrix2().set(c,-s,s,c)}}})
  const mesh=new T.Mesh(geo,main)
  mesh.name='Formed surfaces'
  mesh.castShadow=true
  parent.add(mesh)
  // At street scale physical mullions and window reveals matter. Far
  // away the same glazing shader already paints its anti-aliased grid.
  // Cull the sub-pixel fittings only. The panes, solid shell, collision
  // and all interaction indices remain in place.
  const start=parent.children.length
  shell.finish(parent,'Mullions')
  const bars=parent.children.slice(start)
  for(const o of bars)o.geometry.computeBoundingBox()
  function detail(x,z){
    for(const o of bars){
      const {min:a,max:c}=o.geometry.boundingBox
      const dx=Math.max(0,a.x-x,x-c.x),dz=Math.max(0,a.z-z,z-c.z)
      o.visible=dx*dx+dz*dz<(o.visible?104:91)**2
    }
  }
  return {refresh,mesh,detail,dispose(){map.dispose()}}
}
