// Trusted renderer for data-only places. Never evaluate creator code, resolve
// URLs, load shaders or mutate source meshes. Colliders use the checked bounds.
import * as T from 'three'
import {action,choice} from '../interaction.js'
import {finishStreet,nearbySolids} from './streetscape.js'
import {renderStreet} from './street-scene.js'
import {checkPackage,prefabs,edgeDistance,strip,installed,touches,currentFormat,districtFormat,deckHeight} from './contract.js'
import {treeProfile,crown} from './canopy.js'
import {baseBox,fixtureKind} from './fixtures.js'
import {customTarget} from './furniture.js'
import {propContact,removable} from './displacement.js'
import {emitBox,visibleParts} from './mesh-finishes.js'
import {drawMesh,detailBatch} from './living.js'
import {cityMaterials} from './street-surfaces.js'
import {partsFor,rigs,clips,pose} from './library.js'
import {project,local} from './site.js'
import {checkedPart} from './city-stream.js'
import {consumeCheck} from './stream-validation.js'
const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,12),sphere=new T.SphereGeometry(.5,8,6)
const prism=new T.BufferGeometry()
prism.setAttribute('position',new T.Float32BufferAttribute([
  -.5,-.5,-.5,.5,-.5,-.5,0,.5,-.5,-.5,-.5,.5,.5,-.5,.5,0,.5,.5
],3))
prism.setIndex([0,2,1,3,4,5,0,1,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,4])
const shapes={box:cube.toNonIndexed(),drum:cylinder.toNonIndexed(),orb:sphere.toNonIndexed(),gable:prism.toNonIndexed()}
shapes.gable.computeVertexNormals()
const color=new T.Color(),vec=new T.Vector3(),spin=new T.Euler(),quat=new T.Quaternion(),m=new T.Matrix4(),matrix=new T.Matrix4()
const normal=new T.Matrix3(),dim=new T.Vector3()
class Batch{
  constructor(){this.pos=[];this.norm=[];this.color=[]}
  add(p,object){
    const g=shapes[p.shape],v=g.attributes.position,n=g.attributes.normal
    spin.set(0,0,p.rz||0)
    matrix.compose(vec.fromArray(p.center),quat.setFromEuler(spin),dim.fromArray(p.size))
    if(object)matrix.premultiply(object)
    normal.getNormalMatrix(matrix)
    color.set(p.color)
    if(p.faces)return emitBox(p,(v,axis,side)=>{
      vec.fromArray(v).applyMatrix4(matrix)
      this.pos.push(vec.x,vec.y,vec.z)
      vec.set(0,0,0).setComponent(axis,side).applyNormalMatrix(normal)
      this.norm.push(vec.x,vec.y,vec.z)
      this.color.push(color.r,color.g,color.b)
    })
    for(let i=0;i<v.count;i++){
      vec.fromBufferAttribute(v,i).applyMatrix4(matrix)
      this.pos.push(vec.x,vec.y,vec.z)
      vec.fromBufferAttribute(n,i).applyNormalMatrix(normal)
      this.norm.push(vec.x,vec.y,vec.z)
      this.color.push(color.r,color.g,color.b)
    }
  }
  finish(parent,material){
    if(!this.pos.length)return
    const g=new T.BufferGeometry()
    for(const [key,data] of [['position',this.pos],['normal',this.norm],['color',this.color]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
    g.computeBoundingSphere()
    const obj=new T.Mesh(g,material)
    obj.castShadow=obj.receiveShadow=true
    parent.add(obj)
    return obj
  }
}
// A surveyed entrance only appears when its interior is installed. It
// shares targeting and room entry with the city's original doors. The
// underlying wall, collision and ownership stay where they were.
export function mountEntrance(scene,entry){
  const batch=new Batch(),w=entry.width,h=entry.height
  const panel=(x,y,z,a,b,c,color)=>batch.add({shape:'box',center:[x,y,z],size:[a,b,c],color})
  panel(0,h/2,.055,w,h,.12,0x263734)
  panel(0,h/2,.124,w-.16,h-.18,.032,0x38585a)
  panel(0,h*.64,.151,w-.32,h*.54,.035,0x203a46)
  panel(0,h*.22,.151,w-.32,h*.19,.035,0x203734)
  panel(0,h-.19,.18,w-.31,.034,.045,0xdbc692)
  panel(w*.34,1,.195,.038,.39,.066,0xe9c687)
  panel(0,h+.026,.084,w+.1,.098,.22,0x293d39)
  panel(0,.045,.112,w+.06,.09,.26,0x7d7770)
  const mesh=batch.finish(scene,new T.MeshStandardMaterial({vertexColors:true,roughness:.7}))
  mesh.position.set(entry.x,entry.sill,entry.z)
  mesh.rotation.y=Math.atan2(entry.nx,entry.nz)
  mesh.name='Entrance · '+entry.slot
  return mesh
}
function paving(site,group){
  if(site.entry||site.kind==='infill')return
  const [l,t,r,b]=site.bounds,w=r-l,d=b-t
  const batch=new Batch()
  const slab=(x,y,z,s,h,e,c)=>batch.add({center:[x,y,z],size:[s,h,e],shape:'box',color:c})
  const walk=document.createElement('canvas')
  walk.width=walk.height=512
  const c=walk.getContext('2d')
  let seed=9036
  function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  c.fillStyle='#908b80';c.fillRect(0,0,512,512)
  for(let i=0;i<16;i++)for(let j=-1;j<8;j++){
    const x=64*j+32*(i%2),y=i*32
    const n=176+Math.floor(rng()*13)
    c.fillStyle='rgb('+n+','+(n-2)+','+(n-12)+')'
    c.fillRect(x+1,y+1,63,31)
    c.fillStyle='#fff3'
    c.fillRect(x+1,y+1,63,1)
  }
  for(let i=0;i<30000;i++){
    c.fillStyle=rng()>.5?'#69534313':'#fff2'
    c.fillRect(512*rng(),512*rng(),rng()*2,1)
  }
  const tex=new T.CanvasTexture(walk)
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(w/5,d/5)
  const floor=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:tex,roughness:.89}))
  floor.rotation.x=-Math.PI*.5;floor.position.set(0,.002,(t+b)/2)
  floor.receiveShadow=true;group.add(floor)
  // Low kerbs mark the outer edge. The city mouth remains completely open.
  for(const s of [-1,1])slab(s*(r-.05),.03,(t+b)/2,.1,.105,d,'#9b9484')
  for(const z of site.joins.length?[t+.05]:[t+.05,b-.05])slab(0,.03,z,w,.105,.1,'#9b9484')
  batch.finish(group,new T.MeshStandardMaterial({vertexColors:true,roughness:.91}))
  const ground=(points,level,col)=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([x,z])=>[x,level,z]),3))
    g.setIndex([0,1,2,0,2,3])
    g.computeVertexNormals()
    const q=new T.Mesh(g,new T.MeshStandardMaterial({color:col,side:T.DoubleSide,roughness:.91}))
    q.receiveShadow=true;group.add(q)
  }
  const kinds={road:[.008,'#676867'],sidewalk:[.014,'#c7c1af'],cycle:[.011,'#a16d56']}
  for(const j of site.joins){
    const [y,col]=kinds[j.kind]
    ground(strip(j),y,col)
    if(j.kind==='road'&&j.width>5){
      for(const f of [.35,3.8]){
        const line=(d,x)=>[j.x+j.dx*d+x,j.dz*d]
        ground([line(f,-.047),line(f,.047),line(f+1.6,.047),line(f+1.6,-.047)],.018,'#e6e2d7')
      }
    }
  }
}
const clamp=(a,b,x)=>Math.max(a,Math.min(x,b))
export function footprint(o,meshes,modern=false){
  let [w,d,h]=Object.hasOwn(prefabs,o.mesh)?prefabs[o.mesh]:[0,0,0]
  const def=meshes.get(o.mesh)
  if(def?.vertices)for(const [x,y,z] of def.vertices){
    w=Math.max(w,2*Math.abs(x));d=Math.max(d,2*Math.abs(z));h=Math.max(h,y)
  }
  else if(!w)for(const p of def.parts){
    w=Math.max(w,Math.abs(p.center[0])*2+p.size[0]);d=Math.max(d,Math.abs(p.center[2])*2+p.size[2]);h=Math.max(h,p.center[1]+p.size[1]/2)
  }
  if(modern){
    const c=Math.abs(Math.cos(o.turn*Math.PI/180)),s=Math.abs(Math.sin(o.turn*Math.PI/180))
    ;[w,d]=[w*c+d*s,w*s+d*c]
  }else if(o.turn%180)[w,d]=[d,w]
  const s=o.scale||1
  return {x:o.x,z:o.z,w:w*s,d:d*s,h:h*s}
}
function groundShadows(group,blocks,site,moving=false){
  if(!blocks.length)return
  // A single, unlit contact layer for distant sun/shadow cascades.
  const positions=[],alpha=[],indices=[]
  for(const a of blocks){
    const off=indices.length/24*9
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const [l,t,r,b]=site.bounds
      positions.push(clamp(l+.005,r-.005,a.x+i*(a.w*.55+.32)),site.entry?.009:.019,clamp(t+.005,b-.005,a.z+j*(a.d*.55+.32)))
      alpha.push(0,0,0,(!i&&!j)?(moving?.79:.36):0)
    }
    for(const i of [0,1,3,4])indices.push(off+i,off+i+3,off+i+1,off+i+1,off+i+3,off+i+4)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(alpha,4))
  g.setIndex(indices)
  group.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})))
}
export function attach(...args){return finishStreet(attachSteps(...args))}
export function* attachSteps(site,pkg,scene,place,sky,surround,preview){
  // Only an exact, in-memory site/package pair from the complete private
  // city check can reuse its proof. Every other source takes the normal path.
  const checked=checkedPart(site,pkg)||consumeCheck(site,pkg)||checkPackage(pkg,site,false)
  const group=new T.Group(),batch=new Batch(),blocks=[],actors=[],defs=new Map(pkg.meshes.map(m=>[m.id,m]))
  const [l,t,r,b]=site.bounds,frame=site.game,origin=frame[0],xAxis=frame[1][0]-origin[0],zAxis=frame[1][1]-origin[1]
  const angle=Math.atan2(-zAxis,xAxis),scale=Math.hypot(xAxis,zAxis)
  const world=(x,z)=>project(frame,[x,z]),here=(x,z)=>local(frame,[x,z])
  const arrival=checked.arrival||site.spawn
  const [startX,startZ]=world(...arrival),[cx,cz]=world(0,(t+b)/2)
  group.name='Shared · '+pkg.name
  group.position.set(origin[0],0,origin[1]);group.rotation.y=angle;group.scale.set(scale,1,site.regional||site.aligned?Math.hypot(frame[2][0]-origin[0],frame[2][1]-origin[1]):scale)
  const street=pkg.street?yield* renderStreet(site,pkg,group,scene,world,blocks,actors,sky,surround,preview):null
  if(!street)paving(site,group)
  const modern=pkg.format===currentFormat||pkg.format===districtFormat
  const mats=street?.mats||(pkg.meshes.some(m=>m.vertices)?cityMaterials(site,pkg,sky):null)
  const detail=mats?detailBatch(mats):null
  const surface=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.81})
  const shapes=[],indexed=[],finishes=new Map()
  function detailSpan(list,buffer,start,a,o,kind,box){
    const part={offset:start/3,length:buffer.length-start}
    list.push(part)
    return bind(a,part,kind,o,box)
  }
  function bind(a,part,kind,o,box){
    const body=removable(a,{kind,parts:[part],angle})
    if(['produce','rail','tree'].includes(kind))street.props.push(customTarget(site,group,blocks,world,a,kind,o,box,part))
    return body
  }
  function addCanopy(profile,o,body){
    if(!profile)return
    const parts=crown(detail,o,profile)
    indexed.push(...parts);body.parts.push(...parts)
  }
  for(const o of pkg.objects){
    if(street&&Object.hasOwn(installed,o.mesh))continue
    const def=defs.get(o.mesh)
    const raw=footprint(street?{...o,turn:0}:o,defs,modern)
    const kind=street?fixtureKind(o,raw.w,raw.d,raw.h):'fixed'
    const box=street?baseBox(o,def,raw.w,raw.d,raw.h,kind):null
    const profile=kind==='tree'&&detail?.materials.leaf?treeProfile(def,o,raw.h):null
    const a=box?.shape||raw
    blocks.push(a)
    if(def?.vertices&&!o.primary){
      const data=detail.buffer(-1).p,start=data.length
      drawMesh(detail,profile?.stem||def,o)
      if(kind!=='fixed')addCanopy(profile,o,detailSpan(indexed,data,start,a,o,kind,box))
      continue
    }
    let parts=def?.vertices?[]:profile?.stem.parts||def?.parts||partsFor(o.mesh,o.color)
    if(def?.parts){
      if(!finishes.has(parts))finishes.set(parts,visibleParts(parts))
      parts=finishes.get(parts)
    }
    const transforms=m.compose(vec.set(o.x,0,o.z),quat.setFromEuler(spin.set(0,o.turn*Math.PI/180,0)),dim.setScalar(o.scale||1))
    if(!o.primary){
      const start=batch.pos.length
      for(const p of parts)batch.add(p,transforms)
      if(kind!=='fixed')addCanopy(profile,o,detailSpan(shapes,batch.pos,start,a,o,kind,box))
      continue
    }
    const root=new T.Group(),mat=def?.vertices?mats.ink.clone():surface(),layers=new Map(),bones={}
    root.name=o.id
    group.add(root);transforms.decompose(root.position,root.quaternion,root.scale)
    if(def?.vertices){
      mat.onBeforeCompile=mats.ink.onBeforeCompile
      const local=detailBatch({...mats,ink:mat})
      drawMesh(local,def,{x:0,z:0,turn:0,color:o.color})
      local.finish(root,o.id)
    }
    for(const p of parts){
      const id=p.bone||'base'
      if(!layers.has(id))layers.set(id,new Batch())
      layers.get(id).add(p)
    }
    for(const [id,part] of layers){
      if(id==='base')part.finish(root,mat)
      else {
        const joint=rigs[o.mesh][id],node=new T.Group()
        node.position.fromArray(joint.pivot);root.add(node)
        const rendered=part.finish(node,mat)
        rendered.position.copy(node.position).multiplyScalar(-1)
        bones[id]={node,axis:joint.axis}
      }
    }
    const [x,z]=world(o.x,o.z)
    const target={a,root,mat,bones,x,z,y:Math.min(a.h*.81,1.31),o,active:0,mark:0,light:false}
    target.menu=choice(target,action('make',o.primary.label),o.alternate?action('change',o.alternate.label):null)
    if(kind!=='fixed')removable(a,{kind,root,owner:target,angle,x:o.x,z:o.z})
    actors.push(target)
  }
  yield
  const shared=batch.finish(group,surface())
  for(const q of shapes)q.attr=shared.geometry.attributes.position
  yield
  const first=group.children.length
  const modes=detail?[...detail.bins].filter(([,v])=>v.idx.length).map(([key])=>key):[]
  detail?.finish(group,'Local detail')
  for(const q of indexed)q.attr=group.children[first+modes.indexOf(q.key||'ink')].geometry.attributes.position
  yield
  if(!street)groundShadows(group,blocks,site)
  const pulse=new T.Mesh(new T.RingGeometry(.8,1,32),new T.MeshBasicMaterial({color:0xffe299,transparent:true,side:T.DoubleSide,depthWrite:false}))
  pulse.rotation.x=-Math.PI/2;pulse.visible=false;group.add(pulse)
  scene.add(group);group.updateMatrixWorld(true)
  const grid={blocks}
  function inBounds(x,z,e=0){
    return site.outline?edgeDistance(site.outline,x,z)>=e:x>=l+e&&x<=r-e&&z>=t+e&&z<=b-e
  }
  function opening(x,z){
    return site.joins.some((j,i)=>Math.abs(x-j.x-z*j.dx/j.dz)*Math.abs(j.dz)<site.source[i].clearWidth/2-.28)
  }
  // Only the active room can replace its own shell collider. Preserve
  // every other building, prop, water obstacle and playable boundary.
  function roomClear(x,z,houseIndex=null,r=.315,_impact=null,y,top){
    const [u,v]=here(x,z)
    if(!inBounds(u,v,-.45))return null
    if(site.kind==='infill'||site.entry)return blocks.some(a=>touches(a,u,v,.315))?false:null
    if(v>-.3&&site.joins.length&&v<=.42&&opening(u,v))return true
    if(v>0&&site.joins.length)return null
    return inBounds(u,v,.3)&&!nearbySolids(grid,u,v,Math.max(.315,r)).some(a=>
      a.houseIndex!==houseIndex&&!(y!=null&&(a.h<y+.12||a.base>top))&&touches(a,u,v,Math.max(.315,r)))
  }
  const clear=(x,z)=>roomClear(x,z)
  function focus(p,camera,yaw,aim){
    let best=null,score=Infinity
    const [px,pz]=here(p.x,p.z)
    for(const target of actors){
      if(target.broken||target.bin?.searchable)continue
      const {x,y,z,a}=target,dx=x-p.x,dz=z-p.z,dist=Math.hypot(dx,dz)
      if(dist>2.66||dist<.001)continue
      const dot=-(dx*Math.sin(yaw)+dz*Math.cos(yaw))/dist
      let cost=1-dot+dist*.035
      if(aim){
        vec.set(x,y,z).project(camera)
        const onScreen=vec.z<1&&vec.z>0
        const delta=Math.hypot((vec.x-aim.x)*camera.aspect,vec.y-aim.y)
        if(onScreen&&delta<.34)cost=delta-.6
        else if(dot<.70)continue
      }else if(dot<.39)continue
      if(cost>=score)continue
      if(blocks.some(b=>b!==a&&[.15,.3,.45,.6,.75,.9].some(t=>touches(b,px+t*(a.x-px),pz+t*(a.z-pz),.07))))continue
      score=cost;best=target
    }
    return best
  }
  function signal(id){
    const next=actors.find(a=>a.o.id===id&&!a.broken)
    if(next)next.mark=10
  }
  function act(target,other,notify,sound){
    const op=other?target.o.alternate:target.o.primary
    if(!op)return
    const {effect}=op
    target.active=3.4;target.effect=effect
    if(effect==='light')target.light=!target.light
    pulse.position.set(target.o.x,.048,target.o.z)
    pulse.userData.left=1
    pulse.visible=true
    if(op.leadsTo)signal(op.leadsTo)
    if(effect==='chime')sound('bell',target)
    else sound('metal',target)
    notify(op.result,2600)
  }
  function tick(dt){
    if(mats?.clock)mats.clock.value+=dt
    if(pulse.visible){
      const remaining=pulse.userData.left=Math.max(0,pulse.userData.left-dt)
      pulse.scale.setScalar(.23+(1-remaining)*1.12)
      pulse.material.opacity=remaining*.65
      pulse.visible=remaining>0
    }
    for(const target of actors){
      if(target.broken){target.broken.update(dt);continue}
      const {effect,bones,mat}=target
      if(target.active<=0&&target.mark<=0)continue
      target.mark=Math.max(0,target.mark-dt)
      target.active=Math.max(0,target.active-dt)
      const t=3.4-target.active
      mat.emissive.set(target.mark?0xffab29:effect==='signal'?0x43f5c2:0xec9240)
      mat.emissiveIntensity=target.mark?.48+.42*Math.cos(5*target.mark):
        (target.light?.44:0)+Math.max(0,1-t/2.5)*(.45+.44*Math.cos(t*(effect==='chime'?15:7)))
      for(const track of clips[effect]||[]){
        const part=bones[track[0]]
        if(part)part.node.rotation[part.axis]=pose(track,t)
      }
    }
  }
  const radius=Math.hypot(r,(b-t)/2)
  // Bound the skyline once at mount. Control nets bound the whole Bézier
  // surface, including canopies without a ground collider.
  let peak=0
  for(const q of blocks)if(Number.isFinite(q.h))peak=Math.max(peak,q.h)
  for(const p of pkg.street?.panels||[])for(const row of p.net)for(const v of row)peak=Math.max(peak,v[1])
  for(const d of pkg.street?.decks||[])for(const pt of d.ring)peak=Math.max(peak,deckHeight(d,...pt))
  for(const h of pkg.street?.context?.heights||[])peak=Math.max(peak,h||0)
  for(const f of pkg.street?.context?.features||[])peak=Math.max(peak,f.height||0)
  return {group,site,pkg,place,play:checked.play,peak,blocks,actors,street,signal,startX,startZ,angle,startYaw:angle+(checked.arrival?.[2]||0),radius,cx,cz,world,here,focus,act,tick,clear,roomClear,
    attachCar(m){
      this.parked=m
      const base=m.placeShadow=new T.Group()
      base.position.set(.045,0,-.161)
      m.mesh.add(base)
      groundShadows(base,[{x:0,z:0,w:4.77,d:2.34}],site,true)
    },
    contact(x,z){
      const [u,v]=here(x,z)
      const block=blocks.find(b=>touches(b,u,v,.315))
      if(block)return 'contact · '+(block.id||'solid')
      return inBounds(u,v,.3)?'protected ground':'playable edge'
    },
    clearance(x,z){
      const [u,v]=here(x,z)
      return site.outline?edgeDistance(site.outline,u,v):Math.min(u-l,r-u,v-t,b-v)
    },
    carBlocked(x,z,c,s,impact){
      // The native ride substeps. Sweep body corners and the wheel line
      // against local solids, never against decorative context.
      const [u,v]=here(x,z)
      if(angle){
        const k=Math.cos(angle),j=Math.sin(angle)
        ;[c,s]=[c*k+s*j,s*k-c*j]
      }
      if(site.outline)for(const k of [-1.82,0,1.82])for(const j of [-.56,.56])
        if(!inBounds(u+k*c+j*s,v-k*s+j*c,.45))return true
      for(const a of blocks){
        if(a.broken||Math.abs(a.x-u)>a.w*.5+2.7||Math.abs(a.z-v)>a.d*.5+2.7)continue
        for(let k=-2;k<=2;k++)for(let j=-1;j<=1;j++)
          if(touches(a,u+k*.91*c+j*.56*s,v-k*.91*s+j*.56*c,.45)&&!propContact(a,impact))return true
      }
      return false
    },
    contains(x,z,e=0){return inBounds(...here(x,z),e)},
    distance(x,z,yaw){
      const [u,v]=here(x,z)
      if(site.outline){
        // A surveyed street remains open through the real join. Elsewhere
        // measure to the visible polygon, including recessed yards.
        if(v> -8&&opening(u,v))return Infinity
        return edgeDistance(site.outline,u,v)
      }
      // Arrivals look into the new place. A cue about the edge behind
      // the player competes with the first interaction and misleads them.
      const behind=site.kind==='area'&&b-v>2.25&&Math.cos(yaw-angle)>.65
      return Math.min(u-l,r-u,v-t,behind||site.joins.length&&opening(u,v)?Infinity:b-v)
    },
    protect(p,cam){
      street?.shield?.(p,cam,here)
      if(!blocks.length)return
      const dx=cam.x-p.x,dz=cam.z-p.z,base=(p.level||0)+1.33,dy=cam.y-base
      const steps=Math.ceil(Math.hypot(dx,dy,dz)/.14)
      for(let i=1;i<=steps;i++){
        const f=i/steps,[x,z]=here(p.x+dx*f,p.z+dz*f)
        if(nearbySolids(grid,x,z,.15).some(b=>b.h>base+dy*f-.14&&touches(b,x,z,.15))){
          cam.set(p.x+dx*(i-1)/steps,base+dy*(i-1)/steps,p.z+dz*(i-1)/steps)
          break
        }
      }
    },
    stats:checked.stats,
    dispose(){
      if(!street)mats?.dispose()
      street?.dispose();group.removeFromParent()
      const materials=new Set()
      group.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material)}})
      for(const mat of materials){
        if(mat===preview?.atlases.leaf)continue // owned by the pinned arrival
        if(!mat.userData.sharedAtlas)mat.map?.dispose()
        mat.dispose()
      }
    }}
}
