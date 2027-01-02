import * as T from 'three'
import {unobstructed} from './motion.js'
import {channel} from './canal.js'

import {sound as mixer} from './soundscape.js'
const white=new T.Color(0xffffff)
function setupAudio(){
  if(!globalThis.document)return ()=>{}
  mixer.bind()
  const guide=document.getElementById('guide')
  if(guide){
    const b=document.createElement('button')
    b.type='button';b.id='streetSound'
    function label(){b.textContent=mixer.enabled?'Mute game audio':'Enable game audio'}
    b.onclick=()=>{mixer.enable(!mixer.enabled);label()}
    label();guide.append(b)
  }
  return kind=>{if(kind==='water')mixer.play(kind)}
}

// Eight uneven looped petals and a centre ring, drawn as two chalk strokes.
function rosette(){
  const xyz=[]
  for(const petals of [true,false]){
    const steps=petals?96:18
    for(let i=0;i<=steps;i++){
      const a=i/steps*Math.PI*2
      const r=petals?.17-.098*Math.cos(a*8)+.012*Math.sin(a*3):.046
      const w=.009+.003*Math.sin(a*13)
      for(const d of [r-w,r+w])xyz.push(d*Math.cos(a),d*Math.sin(a),0)
    }
  }
  const geo=new T.BufferGeometry(),indices=[]
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  for(let i=0;i<xyz.length/3-2;i+=2)
    if(i!==192)indices.push(i,i+1,i+2,i+1,i+3,i+2)
  geo.setIndex(indices)
  return geo
}
// Small harbour motifs. Append each strip in pen order so its draw range
// can follow the hand without changing any of the earlier drawings.
function sketch(lines){
  const vertices=[],indices=[]
  for(const path of lines)for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],[u,v]=path[i],a=Math.atan2(v-y,u-x)
    const n=vertices.length/3,dx=.009*Math.sin(a),dy=.009*Math.cos(a)
    for(const [l,r] of [[x,y],[u,v]])vertices.push(l-dx,r+dy,0,l+dx,r-dy,0)
    indices.push(n,n+1,n+2,n+2,n+1,n+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(indices)
  return geo
}
function motifs(){
  const wave=Array.from({length:36},(_,i)=>[i*.018-.315,-.19+.023*Math.sin(i*.62)])
  const star=Array.from({length:11},(_,i)=>{
    const a=i*Math.PI/5,r=i%2?.115:.265
    return [r*Math.sin(a),r*Math.cos(a)]
  })
  return [rosette(),sketch([
    [[-.295,-.055],[-.18,-.145],[.18,-.145],[.295,-.055],[-.295,-.055]],
    [[-.035,-.05],[-.035,.308],[.084,.274],[-.034,.23]],
    [[-.035,.213],[-.235,-.01],[-.035,-.01]],
    [[.01,.167],[.204,-.01],[.01,-.01],[.01,.167]],wave]),
    sketch([star,[[-.067,.048],[-.067,.01]],[[.067,.048],[.067,.01]],
      [[-.06,-.035],[0,-.076],[.06,-.035]]])]
}
const messages={
  lamp:['A flicker of static','Warm light'],bollard:['A low, iron knock','A dockside bell'],
  bench:['Drumroll','Brushed the seat clean'],metal:['A hollow clang','A bright chime'],
  pane:['Raindrop rhythm','Wiped the glass'],water:['Skipping stones','Make a wish'],
  tree:['A shower of leaves','Petals in the breeze']
}
const paints={
  lamp:[0xff9c46,0xffee8d],bollard:[0xff8745,0xffcb73],bench:[0xc98d53,0xffebbc],
  metal:[0xffaa52,0xe4f6ff],pane:[0x74cfff,0xccfcff],water:[0x91ddff,0xd1ffec],
  tree:[0x82bd45,0xffa7c7],chalk:[0xffcc88,0xfffbef]
}
const chalk=[0xffba57,0x88ffec,0xff8da4].map(hex=>new T.Color(hex))
const visibleMaterial=m=>!!m?.visible&&m.opacity!==0

// Pick once on tap. Reuse the vertex ranges of the live world batches to
// distinguish neighbouring props, including shelter glass, seats and posts.
export function owner(hit,boxes){
  const pos=hit.object.geometry.attributes.position,index=hit.face.a,p=hit.point
  let nearest,dist=.16
  for(const b of boxes){
    if(b.broken||b.vehicle)continue
    const ranges=b.parts||b.pane
    if(Array.isArray(ranges)){
      for(const part of ranges)
        if(part.attr===pos&&index>=part.offset&&index<part.offset+part.src.length/3)return b
      continue
    }
    if(!(b.kind||b.post||b.rack||b.rail||b.pier||b.seat!=null)||p.y<.025||p.y>(b.h??2)+.18)continue
    const d=Math.max(0,Math.abs(p.x-b.x)-b.w/2,Math.abs(p.z-b.z)-b.d/2)
    if(d<dist){dist=d;nearest=b}
  }
  return nearest
}

export function streetPlay(outside,player){
  const sound=setupAudio()
  const paint=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2})
  const marks=new T.Group(),patterns=motifs()
  const rings=new T.InstancedMesh(new T.RingGeometry(.93,1,24),paint,3)
  const flecks=new T.InstancedMesh(new T.OctahedronGeometry(.045),new T.MeshBasicMaterial(),20)
  const ray=new T.Raycaster(),ndc=new T.Vector2(),at=new T.Object3D(),normalMatrix=new T.Matrix3()
  const normal=new T.Vector3(),axis=new T.Vector3(0,0,1),origin=new T.Vector3()
  const eye=new T.Vector3(),end=new T.Vector3(),tint=new T.Color(),light=new T.Color()
  const surfaces=[],hits=[],blocking=[],spots=[]
  let age=2,kind,positive,color=0
  for(const a of [marks,flecks,rings]){
    a.frustumCulled=a.visible=false
    a.name='Street response'
    outside.scene.add(a)
  }
  function erase(i){
    const s=spots.splice(i,1)[0]
    s.mesh.removeFromParent()
    s.mesh.geometry.dispose()
    s.mesh.material.dispose()
    s.searchMask.geometry.dispose()
  }
  function draw(point,n){
    if(spots.length===12)erase(0)
    const index=color++%3,p=point.clone()
    const mesh=new T.Mesh(patterns[index].clone(),paint.clone())
    mesh.name='Street response'
    mesh.material.color.copy(chalk[index])
    mesh.position.copy(p).addScaledVector(n,.013)
    mesh.quaternion.setFromUnitVectors(axis,n)
    mesh.updateMatrix()
    const searchMask={geometry:mesh.geometry.clone().applyMatrix4(mesh.matrix)}
    mesh.geometry.setDrawRange(0,0)
    marks.add(mesh)
    spots.push({mesh,p,n:n.clone(),searchMask,t:0})
    marks.visible=true
    return ['Chalk flower','Paper boat','Smiling star'][index]
  }
  function surface(o){
    if(!o?.isMesh||!o.visible||o.name==='Focus contour'||o.name==='Street response'||
        !o.geometry?.attributes?.position?.count||!o.raycast)return
    if(Array.isArray(o.material)?o.material.length&&o.material.every(visibleMaterial):visibleMaterial(o.material))surfaces.push(o)
  }
  function clear(from,p){
    end.copy(from).sub(p).setLength(.045).add(p)
    return unobstructed(from,end,blocking,null,end.y)
  }
  function act(camera,single,point,animate){
    if(!camera?.isCamera||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return ''
    ray.far=16
    ray.setFromCamera(ndc.set(point.x/innerWidth*2-1,1-point.y/innerHeight*2),camera)
    surfaces.length=hits.length=blocking.length=0
    outside.block?.traverseVisible?.(surface)
    if(outside.canal?.visible)surface(outside.canal)
    const hit=ray.intersectObjects(surfaces,false,hits)[0]
    if(!hit?.face||!hit.point)return ''
    const p=hit.point
    eye.set(player.x,(player.level??0)+1.4,player.z)
    if(eye.distanceToSquared(p)>64)return 'Walk a little closer'
    const water=hit.object===outside.canal
    const boxes=outside.boxes||[]
    const b=water?null:owner(hit,boxes)
    for(const box of boxes)
      if(box!==b&&box!==channel&&!box.broken&&!box.channel)blocking.push(box)
    if(!clear(eye,p)||!clear(ray.ray.origin,p))return 'Move into view'
    // The following camera can peek around an unboxed wall. Require the
    // same visible surface from chest height before placing any feedback.
    ray.far=eye.distanceTo(p)-.045
    ray.set(eye,end.subVectors(p,eye).normalize())
    hits.length=0
    const front=ray.intersectObjects(surfaces,false,hits)[0]
    if(front&&(!b||!front.face||owner(front,boxes)!==b))return 'Move into view'
    normal.copy(hit.face.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(hit.object.matrixWorld))
    if(normal.dot(ray.ray.direction)>0)normal.negate()
    if(animate)return animate(p,water,b,normal.clone())
    return respond(p,normal,single,b,water)
  }
  function respond(p,n,single,b,water=false){
    normal.copy(n)
    kind=water?'water':!b?'chalk':b.seat!=null?'bench':Object.hasOwn(messages,b.kind)?b.kind:'metal'
    age=0;positive=!single
    origin.copy(p).addScaledVector(normal,water?.018:.06)
    tint.setHex(paints[kind][+positive])
    light.copy(tint).lerp(white,.48)
    flecks.count=kind==='bench'?12:kind==='water'?14:20
    for(let i=0;i<flecks.count;i++)flecks.setColorAt(i,i%3?tint:light)
    flecks.instanceColor.needsUpdate=true
    rings.visible=false
    if(kind==='water'||kind==='bollard'||kind==='lamp'){
      for(let i=0;i<3;i++)rings.setColorAt(i,i%2?tint:light)
      rings.instanceColor.needsUpdate=true
    }
    try{sound(kind,positive)}catch{}
    if(kind!=='chalk')return messages[kind][+positive]
    if(single)return draw(p,normal)
    const before=spots.length
    for(let i=spots.length-1;i>=0;i--)if(spots[i].p.distanceTo(p)<1.9)erase(i)
    marks.visible=spots.length>0
    return spots.length<before?'Chalk washed away':''
  }
  function update(dt,street){
    marks.visible=street&&spots.length>0
    for(const s of spots)if(s.t<1){
      s.t=Math.min(1,s.t+dt/.51)
      const g=s.mesh.geometry
      g.setDrawRange(0,6*Math.ceil(s.t*g.index.count/6))
    }
    age+=dt
    flecks.visible=street&&age<1
    const water=kind==='water',lamp=kind==='lamp',dock=kind==='bollard'
    rings.visible=flecks.visible&&(water||dock||lamp)
    if(!flecks.visible)return
    const t=age
    if(rings.visible){
      at.quaternion.setFromUnitVectors(axis,normal)
      for(let i=0;i<3;i++){
        const u=(t-i*.13)/.72
        at.position.copy(origin)
        at.scale.setScalar(u>=0&&u<1?.06+u*(water?1.12:dock?.56:.35):0)
        at.updateMatrix()
        rings.setMatrixAt(i,at.matrix)
      }
      rings.instanceMatrix.needsUpdate=true
    }
    for(let i=0;i<flecks.count;i++){
      const a=i*2.4,r=t*(.35+.15*(i%6))
      let x=Math.cos(a)*r,z=Math.sin(a)*r,y=t*(1.9+.38*(i%4)-4*t)
      let w=1,h=1,d=1,spin=t*8,size=1-t*t
      if(kind==='tree'){y=1.5-2*t*t;h=2.1;d=.23}
      else if(lamp){
        x=Math.sin(a+spin)*.21;z=Math.cos(a+spin)*.21;y=t*(.42+.08*(i%6))
        size*=positive?1.2:.78+.55*Math.sin(t*37+i);h=1.65
      }else if(dock){y=.16*Math.abs(Math.sin(t*10));x*=.64;z*=.64;w=1.8;h=.5}
      else if(water){h=1.8;size*=y>0?1:0}
      else if(kind==='bench'){
        const u=Math.max(0,t-.11*(i%3))
        x=(i%3-1)*.19+u*.14;z=(i%4-1.5)*.045;y=u*(1.9-3*u)
        w=1.7;h=.42;size*=u>0&&y>=0?1:0
      }else if(kind==='pane'){
        x=Math.cos(a)*.32;z=Math.sin(a)*.09;y=positive?t*.58-.22:.35-t*t
        at.rotation.set(0,0,positive?-.72:0);h=positive?1.45:2.5;w=d=.38
      }else if(kind==='metal'){w=2.35;h=d=.43;spin*=1.8}
      if(kind!=='pane')at.rotation.set(a,spin,a+4*t)
      at.position.copy(origin)
      at.position.x+=x;at.position.z+=z;at.position.y+=Math.max(-.55,y)
      at.scale.set(w,h,d).multiplyScalar(size)
      at.updateMatrix()
      flecks.setMatrixAt(i,at.matrix)
    }
    flecks.instanceMatrix.needsUpdate=true
  }
  // Reconstruct just the chosen object's triangles, never the entire
  // material batch. Draw the contour using the same depth-tested stencil.
  const projected=new T.Vector3(),cache=new WeakMap()
  function focus(camera,precise=false,aim){
    let best,score=Infinity
    function consider(item,x,y,z,bias){
      const d=Math.hypot(x-player.x,z-player.z)
      if(d>3.5)return
      if(item.seat!=null&&(player.x-x)*Math.sin(item.seat)+(player.z-z)*Math.cos(item.seat)<.2)return
      if(!unobstructed(player,{x,z},outside.boxes.filter(b=>b!==item)))return
      projected.set(x,y,z).project(camera)
      if(Math.abs(projected.x)>1||Math.abs(projected.y)>1||Math.abs(projected.z)>1)return
      if(aim){projected.x-=aim.x;projected.y-=aim.y}
      const value=precise?Math.abs(projected.x)+.05*Math.abs(projected.y)+.001*d:bias+d*.019+Math.abs(projected.x)+Math.abs(projected.y)*.18
      if(value<score){score=value;best=item}
    }
    if(outside.creatorProps)for(const b of outside.creatorProps){
      if(Math.hypot(player.x-b.x,player.z-b.z)<=3.5&&b.reachable(player))consider(b,b.x,Math.min(1,b.h*.54),b.z,0)
    }
    outside.malmo?.items.local(player,consider)
    for(const s of spots)consider(s,s.p.x,s.p.y,s.p.z,-.26)
    for(const b of outside.boxes){
      if(b.broken||b.vehicle||!(b.parts||b.pane)?.some?.(part=>part.indices))continue
      consider(b,b.x,Math.min(1,b.h*.54),b.z,0)
    }
    if(!best||best.searchMask)return best
    if(best.districtProp)return outside.malmo.items.focus(best)
    if(cache.has(best))return cache.get(best)
    const vertices=[],indices=[]
    for(const part of best.parts||best.pane||best.maskParts()){
      if(!part.indices||part.key==='leaf')continue
      // The tree crown is built from alpha-cutout cards. Outline the
      // graspable trunk and limbs, never those rectangular card borders.
      if(best.tree&&(part.src.length===12||part.src.length===18||part.src[1]<.04&&part.src.every((v,i)=>i%3!==1||v<.05)))continue
      const start=vertices.length/3
      if(best.folded){
        for(let i=0;i<part.src.length;i++)vertices.push(part.attr.array[part.offset*3+i])
      }else for(const v of part.src)vertices.push(v)
      for(const i of part.indices)indices.push(i+start)
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setIndex(indices)
    const target={searchMask:{geometry},object:best}
    if(best.creatorId)best.releaseMask=()=>{geometry.dispose();cache.delete(best)}
    cache.set(best,target)
    return target
  }
  return {act,focus,respond,update,reset(){while(spots.length)erase(0);color=0;age=2;marks.visible=flecks.visible=rings.visible=false}}
}
