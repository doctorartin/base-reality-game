// The same low-draw-count, vertex-coloured batches as the street renderer.
// Coordinates in the helpers are along a panel, up from its foot and out.
import * as T from 'three'
import {finishes} from './deformation.js'
import {carveGeometry} from './solid-cut.js'
import {rectangle,remainder} from './fracture.js'
import {Batch,tint} from '../stockholm/geometry.js'

const {sin,cos,min,max,abs,PI}=Math
const brass=0xc4a36a,seal=0x354549,metal=0x668086,plaster=0xf0e7d5
const chalk=finishes.plaster.tones
const shard=[0xb6d5d9,0x618a94,0x9fc6c9,0xd4e6e2,0x54818a]
const wood=finishes.timber.tones
const mixed=[shard[0],chalk[2],shard[3],chalk[4],shard[4]]
export const chips=p=>p.skin?.shards?mixed:p.kind==='window'?shard:p.kind==='door'?wood:finishes[p.deformation]?.tones||chalk
export function palette(){
  const ink=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const lining=new T.MeshLambertMaterial({vertexColors:true,side:T.FrontSide})
  const glass=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.38,depthWrite:false,
    specular:0x9abdbd,side:T.DoubleSide,shininess:71})
  glass.forceSinglePass=true
  return {ink,lining,glass,city:'Rooms',dispose(){ink.dispose();lining.dispose();glass.dispose()}}
}
export function clear(group){
  group.traverse(o=>o.geometry?.dispose())
  group.clear()
}
function random(p){
  let seed=2179
  for(const c of String(p.id))seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function frame(batch,p,origin){
  const x=p.x-(origin?.x||0),z=p.z-(origin?.z||0)
  const at=(u,y,v)=>[x+u*p.nz+v*p.nx,p.bottom+y,z-u*p.nx+v*p.nz]
  function box(u,y,v,w,h,d,color){
    if(w>0&&h>0&&d>0)batch.box(...at(u,y,v),w,h,d,color,p.angle,-1,1,true)
  }
  function front(u,y,v,w,h,color,back=false,glass=false){
    // On recessed or curved street art a two-sided wall lining would
    // project through the existing exterior. Glass remains two-sided.
    const tile=glass?'glass':p.exterior&&back&&p.kind!=='door'?'lining':-1
    if(w>0&&h>0)batch.panel(...at(u,y,v),w,h,p.angle+(back?PI:0),color,tile,undefined,.8)
  }
  return {box,front,at,batch}
}
export function pane(p){
  if(p.material==='office')return {w:min(p.width*.73,2.1),h:min(p.height*.76,2.53),sill:min(p.height*.1,.33)}
  const w=min(p.width*.69,2.1),h=min(p.height*.54,2.14),sill=min(p.height*.27,.87)
  return {w,h,sill}
}
function plasterwork(p,f,window){
  const {box,front}=f,{width:w,height:h}=p,d=p.depth
  const tone=p.material==='tile'?0xd4d8d1:p.material==='stone'?0xe2d6c6:plaster
  const back=p.exterior?-(p.thickness??.153):-d/2
  if(p.exterior){
    // Not a replacement façade. The liner appears only on the room side.
    if(window){
      const {w:a,h:b,sill:y}=p.pane
      const u=p.pane.u||0
      for(const s of [-1,1])front(u*.5+s*(w+a)/4,0,back,(w-a)*.5-s*u,h,tone,true)
      front(u,0,back,a,y,tone,true)
      front(u,y+b,back,a,h-y-b,tone,true)
    }else front(0,0,back,w,h,tone,true)
  }else if(!window)box(0,h*.5,0,w,h,d,tone)
  else{
    const {w:a,h:b,sill:y}=p.pane
    for(const s of [-1,1])box(s*(w+a)/4,h*.5,0,(w-a)*.5,h,d,tone)
    box(0,y*.5,0,a,y,d,tone)
    box(0,(h+y+b)*.5,0,a,h-y-b,d,tone)
  }
  if(h>.65&&!p.lintel){
    front(0,0,back-.008,w,.143,0x746e64,true)
    front(0,.143,back-.011,w,.022,0xb5ab9c,true)
    front(0,h-.065,back-.004,w,.065,0xbab5a8,true)
    if(!p.exterior)front(0,0,d*.5+.008,w,.146,0x746e64)
  }
}
function glazing(p,f){
  const {box,front}=f,{w,h,sill:y}=p.pane
  const office=p.material==='office',color=office?0x92979c:seal
  for(const s of [-1,1]){
    box(s*w*.5,y+h*.5,-.011,office?.049:.088,h+.072,.37,color)
    box(s*w*.5,y+h*.5,-.2,.111,h+.091,.027,metal)
  }
  for(const j of [y,h+y])box(0,j,-.013,w,office?.049:.075,.36,color)
  box(0,y-.052,-.084,w+.17,.074,.419,office?0x878789:0xcac4b2)
  if(!p.broken){
    front(0,y,0,w,h,office?0x466682:0x8db8c6,false,true)
    // Full-height glass reads as a doorway in the street reflections.
    // Keep a transom and the two thin visibility bands on intact panes.
    if(office){
      box(0,y+h*.782,-.011,w,.049,.147,color)
      if(w>1.54)box(w*.159,y+h*.391,-.011,.036,h*.782,.105,color)
      for(const line of [.031,.085])front(0,y+h*.386+line,.007,w,.025,0xd7e2e4,false,true)
    }
    if(!office&&w>1.17)box(0,y+h/2,-.01,.036,h,.112,metal)
    if(!office)box(0,y+h*.764,-.01,w,.036,.091,metal)
  }
}
// Cut the reverse wall in the same local coordinates as the outer skin.
// Only the room-facing triangles are visible through an intact street.
function lining(p,f){
  const tone=p.material==='tile'?0xd4d8d1:p.material==='stone'?0xe2d6c6:plaster
  const w=p.width/2,d=p.exterior?(p.thickness??.153):p.depth/2
  for(const poly of remainder(rectangle(-w,w,0,p.height),p.gaps)){
    const face=(i,t)=>f.at(...poly[i],t)
    for(let i=2;i<poly.length;i++){
      const buf=f.batch.buffer('lining'),start=buf.p.length/3
      f.batch.face(face(0,-d),face(i,-d),face(i-1,-d),null,tone,'lining')
      // Match the native panel's floor-to-ceiling tint at the clipped vertices.
      for(const [v,k] of [0,i,i-1].entries()){
        const c=tint(tone,.8+.2*poly[k][1]/p.height)
        const j=(start+v)*3
        buf.c[j]=c.r;buf.c[j+1]=c.g;buf.c[j+2]=c.b
      }
      if(!p.exterior)f.batch.face(face(0,d),face(i-1,d),face(i,d),null,tone,'lining')
    }
  }
}

// The rim follows the UNION of the break and the panes. Split each edge
// where it crosses another loop. Never leave bars across an open passage.
function visibleParts(a,b,poly,loops){
  let segments=[[0,1]]
  const dx=b[0]-a[0],dy=b[1]-a[1]
  for(const loop of loops){
    if(loop===poly)continue
    let low=0,high=1
    let [x,y]=loop.at(-1)
    for(const [u,v] of loop){
      const offset=(u-x)*(a[1]-y)-(v-y)*(a[0]-x),rate=(u-x)*dy-(v-y)*dx
      if(rate>1e-8)low=max(low,-offset/rate)
      else if(rate< -1e-8)high=min(high,-offset/rate)
      else if(offset<0){high=0;break}
      if(high<=low)break
      x=u;y=v
    }
    if(low>=high)continue
    const next=[]
    for(const [left,right] of segments){
      if(left<low)next.push([left,min(low,right)])
      if(right>high)next.push([max(left,high),right])
    }
    segments=next
  }
  return segments
}

function torn(p,f){
  if(p.backed)return
  lining(p,f)
  // The cut street triangles supply their own reveals. Only a partition
  // with two generated faces needs the material between those two faces.
  if(p.exterior||!p.lips)return
  const d=p.depth/2
  for(const {poly,color} of p.lips){
    for(const [i,b] of poly.entries()){
      const a=poly.at(i-1)
      const point=(t,z)=>f.at(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),z)
      for(const [l,r] of visibleParts(a,b,poly,p.gaps))
        f.batch.face(point(l,d),point(r,d),point(r,-d),point(l,-d),color||chalk[i%5])
    }
  }
}

function rubble(p,b,origin){
  const {y,r,h}=p.rubble,rnd=random(p)
  const colors=!p.deformation&&p.fracture?.color?[0xb6866d,0xc09577,0x846656,0x9b624e,p.fracture.color]:chips(p)
  const x=p.rubble.x-origin.x,z=p.rubble.z-origin.z
  // A low scatter collects on both sides. Only the raised pile is solid.
  // Never leave a new barrier between two usable edges of the break.
  const extent=p.fracture?.limits
  if(extent||p.pane){
    const l=extent?.l??(p.pane.u||0)-p.pane.w/2
    const right=extent?.r??l+p.pane.w
    const outer=p.exterior&&(p.ground||p.backed)
    const n=min(26,Math.ceil(8*(right-l)))
    for(let i=0;i<n;i++){
      const side=rnd()-.5,k=Math.abs(side)
      const u=(l+right)/2+side*(right-l),d=(.11+.87*rnd())*(outer?1:-1)
      const X=p.x-origin.x+u*p.nz+d*p.nx,Z=p.z-origin.z-u*p.nx+d*p.nz
      const a=i*2.39,size=.023+(.12*k+.041)*rnd(),height=.012+size*(.15+.45*rnd())
      const shape=(du,dv,dy=0)=>[X+size*(du*cos(a)-dv*sin(a)),y+.003+dy,Z+size*(du*sin(a)+dv*cos(a))]
      const m=shape(.15,-.09,height),A=shape(-1,.41),B=shape(-.6,-.62),C=shape(.95,-.63),D=shape(.71,.55)
      b.face(A,B,m,null,colors[i%5]);b.face(B,C,m,null,colors[(i+2)%5])
      b.face(C,D,m,null,colors[(i+1)%5]);b.face(D,A,m,null,colors[2])
    }
  }
  for(let j=0;j<10;j++){
    const a=j*2.39,d=j===0?0:j<5?r*.58:r*(1.07+rnd())
    const cx=x+sin(a)*d,cz=z+cos(a)*d,l=r*(j===0?1:j<5?.63:.31)
    const cy=y+h*(j===0?1:j<5?.54:.27),edge=[]
    for(let k=0;k<5;k++){
      const t=a+2*PI*k/5
      edge.push([cx+l*cos(t),y+.009,cz+l*sin(t)])
    }
    const peak=[cx+.18*l,cy,cz-.27*l],end=[cx-.46*l,y+.77*(cy-y),cz+.38*l]
    for(let k=0;k<5;k++)b.face(edge[(k+1)%5],edge[k],k>2?end:peak,null,colors[(j+k)%5])
    b.face(peak,edge[3],end,null,colors[4]);b.face(end,edge[0],peak,null,colors[0])
  }
}

function offset(p,u){
  return u?{...p,x:p.x+u*p.nz,z:p.z-u*p.nx}:p
}
function jamb(p,f){
  const {width:w,height:h}=p,{box}=f
  const v=p.exterior&&!p.synthetic?-.08:0,d=p.exterior&&!p.synthetic?.18:.345
  for(const s of [-1,1]){
    box(s*w/2,h*.5,v,.066,h,d,seal)
    box(s*(w/2+.011),h*.5,-.18,.106,h,.031,metal)
  }
  box(0,h,v,w+.114,.083,d,seal)
  box(0,.019,0,w,.039,.334,0x9e9584)
}
function leaf(p,f,side,w){
  const {box,front}=f,h=p.height,x=side*w/2
  const color=p.exterior?0x365450:0x735444
  box(x,h*.5,0,w-.017,h-.05,.077,color)
  for(const s of [-1,1]){
    const z=s*.043,handle=side*(w-.139)
    front(x,h*.39,z,w-.19,h*.52,p.exterior?0x304854:0x805f48,s<0)
    front(x,h*.075,z,w-.19,h*.231,p.exterior?0x253e3c:0x624333,s<0)
    box(x,h*.912,z,w-.135,.031,.024,brass)
    box(x,h*.39,z,w-.092,.041,.016,metal)
    box(handle,1.027,s*.061,.088,.206,.047,seal)
    box(handle-side*.062,1.054,s*.102,.183,.034,.064,brass)
  }
}
// Small dynamic leaves use private geometry. Cutting it in hinge space
// makes the damage swing with the door and leave the other leaf alone.
function shapeChips(root,from,cuts){
  for(const m of root.children.slice(from)){
    if(!m.isMesh)continue
    m.updateMatrix()
    const old=m.geometry
    const next=carveGeometry(old,m.matrix,cuts)
    if(next){m.geometry=next;old.dispose()}
  }
}
export function hang(p,root,materials){
  for(const a of p.leaves){
    const group=a.group??=new T.Group()
    clear(group)
    group.position.set(a.x,p.bottom,a.z)
    group.rotation.y=a.angle
    root.add(group)
    const batch=new Batch(materials)
    leaf(p,frame(batch,{x:0,z:0,bottom:0,nx:0,nz:1,angle:0}),a.side,a.w)
    batch.finish(group,'Hinged leaf')
    if(p.chips?.length)shapeChips(group,0,p.chips.map(({solid:x,depth})=>({
      center:new T.Vector3(x.x+a.side*p.width*.5,x.y,Math.sign(depth||1)*.042),
      radius:min(.11,x.rx*.69)
    })))
  }
}
export function unhang(p){
  for(const a of p.leaves||[])if(a.group){
    a.group.removeFromParent()
    clear(a.group)
    a.group=null
  }
}
// Dormant backs are small spans of the single opaque draw. Swinging one
// leaf doesn't require rebuilding every partition and window on the floor.
export function doorBack(p){
  const b=p.backing
  if(!b)return
  const {attr,start,indices}=b
  if(p.leaves[0].group)attr.array.fill(indices[0],start,start+indices.length)
  else attr.array.set(indices,start)
  attr.addUpdateRange(start,indices.length)
  attr.needsUpdate=true
}
export function drawPanels(root,materials,list){
  clear(root)
  if(!list.length)return
  // Keep the vertex buffer close to the origin at standalone game sites.
  root.position.set(list[0].x,0,list[0].z)
  const batch=new Batch(materials),backs=[]
  for(const p of list){
    const f=frame(batch,p,root.position)
    const window=p.glazed,bay=p.pane?.u?frame(batch,offset(p,p.pane.u),root.position):f
    if(p.gaps){
      torn(p,f)
      if(p.rubble)rubble(p,batch,root.position)
      continue
    }
    if(p.kind==='door'){
      if(!p.broken)jamb(p,f)
      p.backing=null
      if(p.exterior&&!p.synthetic&&!p.damage){
        // The unaltered street mesh remains in front of this room-side
        // face until the player first moves or damages the actual door.
        const index=batch.bins.get('ink').idx,start=index.length
        f.front(0,.025,-.161,p.width,p.height-.05,0x415953,true)
        f.front(0,p.height*.4,-.17,p.width-.195,p.height*.49,0x28414b,true)
        f.box(p.width*.32,1.054,-.215,.153,.041,.071,brass)
        backs.push({p,start,end:index.length})
      }
    }else if(!p.backed&&(!p.broken||window)){
      if(p.chips?.length&&(!p.exterior||p.glazed)){
        const part=new Batch(materials),start=root.children.length
        plasterwork(p,frame(part,p,root.position),window)
        if(window)glazing(p,frame(part,offset(p,p.pane.u||0),root.position))
        part.finish(root,'Chipped partition')
        shapeChips(root,start,p.chips.map(({solid:s,depth})=>({
          center:new T.Vector3(...f.at(s.x,s.y,window?0:Math.sign(depth||1)*p.depth*.5)),
          radius:window?.056:min(s.rx*.65,p.depth*.82),through:window
        })))
      }else{
        plasterwork(p,f,window)
        if(window)glazing(p,bay)
      }
    }
    if(p.broken)rubble(p,batch,root.position)
  }
  batch.finish(root,'Partitions')
  const attr=root.children.find(m=>m.material===materials.ink)?.geometry.index
  for(const {p,start,end} of backs){
    p.backing={attr,start,indices:attr.array.slice(start,end)}
    if(p.leaves[0].group)doorBack(p)
  }
}
