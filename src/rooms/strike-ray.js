// Read the actual art in the current LOD. This keeps glass contacts on the
// printed panes even when an address has no door, or its rooms are unloaded.
import * as T from 'three'
import {hitJoineryPane} from '../window-play.js'
import {panePrints} from '../creator/window-rows.js'

const {abs,min,max,floor}=Math
const fract=x=>x-floor(x)
// [columns, rows, jamb, top, height] in the game atlases. Their v origin
// is the bottom of the texture, while the painting canvas starts at the top.
const prints={
  8:[4,3,.255,.22,.595],9:[6,4,.036,.047,.626],10:[8,4,.036,.053,.68],
  11:[4,1,.043,.047,.926],12:[4,2,.008,.047,.926],
  28:[2,1,.022,.03,.91],...panePrints
}
export function glassAt(h,draw=h.object){
  const {face,uv,object:o}=h,a=o.geometry.attributes,i=face.a
  const m=Array.isArray(o.material)?o.material[face.materialIndex]:o.material
  if(a.pane)return a.pane.getX(i)>.5
  if(a.finish)return a.finish.getY(i)===0
  if(draw.userData.windowPane||m?.userData.windowPane||m?.map?.userData?.windowPane||
    hitJoineryPane(h))return true
  const tile=a.tileId?.getX(i)
  if(tile===16||tile===20||tile>=35&&tile<=50)return true
  const spec=prints[tile]
  if(!spec||!uv)return false
  const [cols,rows,margin,top,height,spring]=spec
  const u=fract(uv.x*cols),v=fract(-uv.y*rows)
  return u>margin&&u<1-margin&&v>top&&v<top+height&&
    (!spring||v>spring||((u-.5)/(.5-margin))**2+((v-spring)/.3)**2<1)
}

// The city also owns roads, outdoor furniture, ground and water. A batch
// can contain both walls and street props. Keep these memberships separate.
const landscape=/ · (?:Paving|Water|Quays and parks|Roads|Tram rails, kerbs, road paint|Crossings|Signal heads, stops, street plates|Benches and planters|Sommartorg · terrasser|Spårväg City · overhead|Promenade lighting|Slussplan · benches and shelters|Plane trees and linde.*|Kungsträdgården|Kristallvertikalaccent|Hötorget stalls|Street surface|Quays and carriageway|Non-playable context)$/
export function architecture(mesh,kind){
  const {shellSpan:span}=mesh.userData
  if(span)return span[1]>span[0]
  if(kind==='entrance'||landscape.test(mesh.name))return false
  if(kind==='malmo')return / · (Street detail|Roofscape|detail|profile)$/.test(mesh.name)
  return true
}
// The original square batches some interactive props with masonry.
// Reuse the game's own vertex ranges. Indices change when an apron
// streams in, whereas the attributes used to move the props do not.
export function protectProps(boxes,root){
  const parts=new Map()
  for(const b of boxes){
    const ranges=b.parts||b.pane
    if(!Array.isArray(ranges))continue
    for(const p of ranges){
      if(!p.attr||!p.src)continue
      let spans=parts.get(p.attr)
      if(!spans)parts.set(p.attr,spans=[])
      spans.push([p.offset,p.offset+p.src.length/3])
    }
  }
  if(!parts.size)return
  root.traverse(draw=>{
    const spans=parts.get(draw.geometry?.attributes.position)
    if(spans)draw.userData.roomProps=spans.sort((a,b)=>a[0]-b[0]).flat()
  })
}
export function canCut(draw,index,vertex){
  const {roomProps:spans,shellSpan:span}=draw.userData
  if(span&&(index<span[0]||index>=span[1]))return false
  if(!spans)return true
  let l=0,r=spans.length/2
  while(l<r){
    const i=(l+r)>>1
    if(vertex>=spans[2*i+1])l=i+1
    else r=i
  }
  return l===spans.length/2||vertex<spans[l*2]
}
function shown(o){
  for(;o;o=o.parent)if(!o.visible)return false
  return true
}
export function shape(row){
  const {mesh,source:g}=row
  if(!row.box){
    mesh.updateWorldMatrix(true,false)
    if(!g.boundingBox)g.computeBoundingBox()
    row.box=g.boundingBox.clone().applyMatrix4(mesh.matrixWorld)
    row.inverse=mesh.matrixWorld.clone().invert()
  }
  return row.box
}
// Some of the original panes are individual quads in a material batch.
// Use their local jambs and sill. A printed atlas, sloping face or full
// curtain wall uses a small opening at the point actually touched.
// Resolve the exact window cell on a printed façade. Use the measured
// UV-to-wall scale, including mirrored atlases. A seamless curtain without
// a framed cell gets a local light instead of removing the entire sheet.
function printed(hit,n){
  const {face,object:o,point,uv}=hit,a=o.geometry.attributes
  const spec=prints[a.tileId?.getX(face.a)]
  if(!spec||!uv||!a.uv)return
  const [cols,rows,margin,top,height]=spec
  const p=new T.Vector3(),U=a.uv
  let scale=0,rise=0
  for(const i of [face.a,face.b,face.c]){
    p.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld)
    const s=U.getX(i)-uv.x,t=U.getY(i)-uv.y
    if(abs(s)>.001)scale=((p.x-point.x)*n.z-(p.z-point.z)*n.x)/s
    if(abs(t)>.001)rise=(p.y-point.y)/t
  }
  const w=abs(scale/cols)*(1-2*margin),h=abs(rise/rows)*height
  if(!(w>.34&&w<3.65&&h>.48&&h<5.29))return
  const du=(.5-fract(uv.x*cols))*scale/cols
  const y=point.y+(fract(-uv.y*rows)-top-height*.5)*rise/rows
  return {x:point.x+n.z*du,z:point.z-n.x*du,w,h,bottom:y-h*.5}
}
function paneBounds(hit,n){
  if(abs(n.y)>.025)return
  const cell=printed(hit,n)
  if(cell)return cell
  const {face,object,point}=hit,attr=object.geometry.attributes.position
  const p=new T.Vector3(),corner=[]
  let left=Infinity,low=Infinity,right=-Infinity,high=-Infinity
  for(const i of [face.a,face.b,face.c]){
    p.fromBufferAttribute(attr,i).applyMatrix4(object.matrixWorld)
    const u=(p.x-point.x)*n.z-(p.z-point.z)*n.x
    corner.push([u,p.y])
    left=min(left,u);right=max(right,u);low=min(low,p.y);high=max(high,p.y)
  }
  const w=right-left,h=high-low
  if(w<.38||w>3.64||h<.57||h>5.28||corner.some(([u,y])=>
    min(u-left,right-u)>.012||min(y-low,high-y)>.012))return
  // Leave the perimeter trim in the original street.
  const du=(left+right)*.5
  return {x:point.x+n.z*du,z:point.z-n.x*du,w:w*.94,h:h*.922,bottom:low+h*.039}
}

function upright(h,draw){
  const normal=h.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(h.object.matrixWorld))
  const span=h.object===draw?canCut(draw,h.faceIndex*3,h.face.a):true
  // Horizontal slabs still stop a ray. They are never wall targets.
  if(!span||abs(normal.y)>.68||h.point.y<.018)return null
  const a=h.object.geometry.attributes.color,i=h.face.a
  const brick=a&&a.getX(i)>a.getY(i)*1.32&&a.getY(i)>a.getZ(i)*.83
  return {normal,glass:glassAt(h,draw),color:brick?0xa35d40:undefined}
}

// The search is input-driven. Test nearby static batches against the
// segment first. For large city batches reuse the local cut accelerator.
export function skinRay(draws,chunks){
  const caster=new T.Raycaster(),local=new T.Ray(),scratch=new T.Vector3(),hits=[]
  function test(row,mesh){
    const g=mesh.geometry
    if(mesh!==row.mesh||!g.index||g.index.count<5200||g.groups.length){
      mesh.raycast(caster,hits)
      return
    }
    const parts=row.chunks??=chunks(g)
    const {start,count}=g.drawRange
    local.copy(caster.ray).applyMatrix4(row.inverse)
    try{
      for(const q of parts){
        if(!q.bounds.containsPoint(local.origin)&&
          (!local.intersectBox(q.bounds,scratch)||scratch.applyMatrix4(mesh.matrixWorld).distanceToSquared(caster.ray.origin)>caster.far**2))continue
        g.setDrawRange(q.start,q.stop-q.start)
        mesh.raycast(caster,hits)
      }
    }finally{g.setDrawRange(start,count)}
  }
  function cast(origin,direction,length,candidates=draws.values()){
    caster.set(origin,direction);caster.near=.023;caster.far=length
    let best=null,owner
    for(const row of candidates){
      const {mesh,extra,core}=row
      if(!row.building||row.kind==='slab'||!shown(mesh))continue
      // Most distant tiles already have a sphere from rendering. Avoid
      // scanning and allocating a box for every tile on the first input.
      if(!row.box&&row.source.boundingSphere){
        if(!row.bounds){
          mesh.updateWorldMatrix(true,false)
          row.bounds=row.source.boundingSphere.clone().applyMatrix4(mesh.matrixWorld)
        }
        if(row.bounds.distanceToPoint(origin)>caster.far||!caster.ray.intersectsSphere(row.bounds))continue
      }
      const box=shape(row)
      if(!box.containsPoint(origin)&&(!caster.ray.intersectBox(box,scratch)||scratch.distanceToSquared(origin)>caster.far**2))continue
      hits.length=0
      test(row,mesh)
      if(extra){
        extra.updateWorldMatrix(true,false)
        test(row,extra)
      }
      if(core){
        core.updateWorldMatrix(true,false)
        test(row,core)
      }
      for(const h of hits)if(h.face&&h.distance<=caster.far){
        const m=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material
        if(m?.visible===false||m?.opacity===0)continue
        best=h;owner=row;caster.far=h.distance
      }
    }
    hits.length=0
    if(!best)return null
    const section=best.object.userData.sections?.find(q=>q.end>best.faceIndex*3)?.volume
    if(section){
      const base={distance:best.distance,point:best.point,draw:owner.mesh,kind:owner.kind}
      if(section.deck)return {...base,flat:new T.Vector3(0,1,0)}
      // A chip is still part of the original wall and accepts another
      // contact. Resolve it against the retained surface, not a new bay.
      const normal=new T.Vector3(section.nx,0,section.nz)
      if(normal.dot(direction)>0)normal.negate()
      return {...base,face:{normal,glass:section.glass,color:section.brick?0xa35d40:undefined,section}}
    }
    const face=upright(best,owner.mesh)
    if(face&&face.normal.dot(direction)>0)face.normal.negate()
    if(face?.glass)face.bounds=paneBounds(best,face.normal)
    const flat=!face&&best.point.y>1.8&&canCut(owner.mesh,best.faceIndex*3,best.face.a)?
      best.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(best.object.matrixWorld)):null
    return {distance:best.distance,point:best.point,draw:owner.mesh,kind:owner.kind,face,flat}
  }
  // A bounded local search only on the two wide impact types. Reuse
  // the current shapes and visibility so a rear wall or a hidden LOD
  // cannot supply another window. Do not query the city once per sample.
  cast.panes=(point,p)=>{
    const rows=[],found=[]
    for(const row of draws.values()){
      if(!row.building||!shown(row.mesh))continue
      if(row.box?row.box.distanceToPoint(point)>4:row.bounds?.distanceToPoint(point)>4)continue
      if(shape(row).distanceToPoint(point)<=4)rows.push(row)
    }
    const start=new T.Vector3(),dir=new T.Vector3(-p.nx,0,-p.nz)
    for(const dv of [.18,1.08,-.72,1.76,-1.62]){
      const y=point.y+dv
      if(y<p.bottom||y>p.bottom+p.height)continue
      for(const du of [0,.68,-.68,1.31,-1.31,1.94,-1.94]){
        if(du*du+dv*dv>5.3)continue
        const x=point.x+p.nz*du,z=point.z-p.nx*du
        if(found.some(q=>abs(q.x-x)+abs(q.z-z)<q.w*.46&&y>=q.bottom&&y<=q.bottom+q.h))continue
        const h=cast(start.set(x,y,z).addScaledVector(dir,-.48),dir,.89,rows)
        const f=h?.face
        if(f?.bounds&&abs(f.normal.dot(dir))>.975)found.push(f.bounds)
      }
    }
    return found
  }
  return cast
}
