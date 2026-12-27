// Use the wall's local frame to align a volumetric cut with the room lining
// and the passage test. u runs along the wall and v is height above its base.
import {sectionAt} from './cut-volume.js'
import {finishes} from './deformation.js'
import {breakRing} from './break-ring.js'

const {abs,min,max,cos,sin,PI}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
export const rectangle=(l,r,b,t)=>[[l,b],[r,b],[r,t],[l,t]]
export const paneLoop=({u=0,v,w,h})=>rectangle(u-w/2,u+w/2,v-h/2,v+h/2)
const signed=([x,y],[a,b],[u,v])=>(a-x)*(v-y)-(b-y)*(u-x)

function clip(points,a,b,sign){
  const out=[]
  let last=points.at(-1),d=signed(a,b,last)*sign
  for(const p of points){
    const t=signed(a,b,p)*sign
    if(d*t<0){
      const k=d/(d-t)
      out.push([last[0]+k*(p[0]-last[0]),last[1]+k*(p[1]-last[1])])
    }
    if(t>=0)out.push(p)
    d=t;last=p
  }
  return out
}
export function trim(subject,window,out){
  let a=window.at(-1)
  for(const b of window){
    if(out){
      const piece=clip(subject,a,b,-1)
      if(piece.length>=3)out.push(piece)
    }
    subject=clip(subject,a,b,1)
    if(subject.length<3)return []
    a=b
  }
  return subject
}
export function remainder(poly,openings){
  let pieces=[poly]
  for(const loop of openings){
    const next=[]
    for(const piece of pieces){
      // A neighbouring light may not touch this piece. Keep the polygon
      // intact instead of subdividing it at every extended frame line.
      if(trim(piece,loop).length)trim(piece,loop,next)
      else next.push(piece)
    }
    pieces=next
  }
  return pieces
}
export function containsPoint(loop,x,y){
  let a=loop.at(-1)
  for(const b of loop){
    if((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0])<-.00001)return false
    a=b
  }
  return true
}
function bounds(loop){
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  for(const [x,y] of loop){l=min(l,x);r=max(r,x);b=min(b,y);t=max(t,y)}
  return {l,r,b,t}
}
const across=(p,q)=>(q.x-p.x)*p.nz-(q.z-p.z)*p.nx
const aligned=(p,q)=>p.edge!==undefined&&q.edge===p.edge&&abs(q.bottom-p.bottom)<.015
function limits(p,parts){
  let l=-p.width/2,r=-l
  if(p.backed)return {l:-6.5,r:6.5,b:.012,t:p.height}
  // Expand across ordinary contiguous bays. A floor, door or reserved
  // entrance remains a hard stop, even for an impact near a corner.
  if(p.exterior&&parts?.length){
    const intervals=[]
    for(const q of parts)if(q!==p&&!q.locked&&q.kind!=='door'&&aligned(p,q)){
      const u=across(p,q)
      intervals.push([u-q.width/2,u+q.width/2])
    }
    intervals.sort((a,b)=>a[0]-b[0])
    for(const [a,b] of intervals)if(a<=r+.002&&b>r)r=b
    for(const [a,b] of intervals.reverse())if(b>=l-.002&&a<l)l=a
  }
  return {l:l+.007,r:r-.007,b:p.bottom>.6?-.007:.018,t:p.height+(p.exterior?.078:-.008)}
}

// A strike close to the end of a street wall can cut into its return.
// Carry only an adjoining, accessible edge of this floor. A doorway or a
// party wall at the junction is never treated as another breakable bay.
function returns(p,parts,l,r,outline){
  const found=[]
  if(!p.exterior||p.backed||!parts||p.edge===undefined)return found
  for(const [side,u] of [[-1,l-.007],[1,r+.007]]){
    if(!outline.some(([x])=>(x-u)*side>-.08))continue
    const x=p.x+p.nz*u,z=p.z-p.nx*u
    for(const q of parts){
      if(!q.exterior||q.edge===p.edge||q.edge===undefined||q.locked||q.kind==='door'||abs(q.bottom-p.bottom)>.01)continue
      const along=(x-q.x)*q.nz-(z-q.z)*q.nx
      if(abs(abs(along)-q.width*.5)>.002||abs((x-q.x)*q.nx+(z-q.z)*q.nz)>.002)continue
      const a=q.nx*p.nz-q.nz*p.nx,b=q.nx*p.nx+q.nz*p.nz
      if(abs(a)<.03)continue
      const span=limits(q,parts)
      // Preserve the junction for a round actor straddling both faces.
      const lo=along<0?along-.4:span.l,hi=along>0?along+.4:span.r
      found.push({a,b,u,side,edge:q.edge,lo:lo-along,hi:hi-along,x,z})
      break
    }
  }
  return found
}

// A native quad or printed light can straddle the room streaming grid.
// Keep its real centre and jambs within this connected wall and storey.
export function measuredPane(p,fit,parts){
  const {l,r,b,t}=limits(p,parts)
  const u=across(p,fit),low=max(b,fit.bottom-p.bottom),top=min(t,fit.bottom-p.bottom+fit.h)
  const a=max(l,u-fit.w/2),z=min(r,u+fit.w/2)
  if(z-a>.12&&top-low>.18)return {u:(a+z)/2,sill:low,w:z-a,h:top-low}
}

// The remaining wall follows a single convex cut. Vary the shoulders
// of small chips, then discard inward peaks before clipping triangles.
function hull(points){
  const half=order=>{
    const row=[]
    for(const v of order){
      while(row.length>1&&signed(row.at(-2),row.at(-1),v)<=0)row.pop()
      row.push(v)
    }
    return row.slice(0,-1)
  }
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  return [...half(points),...half(points.reverse())]
}

// Intersect the impact with one wall plane. A full broken pane and a
// wide blast differ: a bullet removes the light, a blast tears a jagged
// opening through the pane, its frame and the masonry together.
export function profile(p,source,impact={}){
  const car=source==='car',pulse=source==='puff',wide=pulse||car
  const u=impact.center?.u??p.u,v=impact.center?.v??p.v,phase=p.x*3.761+p.z*2.914+u+v+p.bottom*.73
  const {l,r,b,t}=limits(p,wide?impact.parts:null)
  const speed=clamp((impact.closing??9)/16,0,1)
  const skew=car?clamp(impact.offset||0,-.52,.52):0
  const x=u+skew,y=car?v-.38:v
  // Match the visible flare. The outer prop reaction in the arcade
  // has its own reach. Only the core cuts into the wall.
  const rx=pulse?impact.radius??1.86*(impact.splash??1):car?1.58+.59*speed:p.backed?.56:1.04
  const ry=pulse?rx:car?1.34+.31*speed:p.backed?.72:1.49
  const teeth=wide?breakRing(x,y,rx,ry,phase,{car,skew,glass:!!p.skin?.shards,rough:finishes[p.deformation]?.rough}):null
  const outline=teeth?.rim||hull(Array.from({length:12},(_,i)=>{
    const a=PI*i/6+.08*sin(phase+i*2.37),dv=sin(a)
    const shape=w=>Math.sign(w)*abs(w)**.74
    const k=1+.088*sin(phase*3.47+3*a)+.043*cos(phase+i*13.77)
    return [x+rx*(shape(cos(a))*k+.088*dv*sin(phase)),
      y+ry*shape(dv)*(dv<0&&!p.backed?max(1.02,k):k)]
  }))
  const turns=wide?returns(p,impact.parts,l,r,outline):[]
  const clip={l:turns.some(q=>q.side<0)?l-3:l,r:turns.some(q=>q.side>0)?r+3:r,b,t}
  const rim=trim(outline,rectangle(clip.l,clip.r,b,t)).filter(([x,y],i,a)=>{
    const [u,v]=a.at(i-1)
    return abs(u-x)+abs(v-y)>.00001
  })
  if(rim.length<3)return
  const pieces=teeth?.pieces.map(poly=>trim(poly,rectangle(clip.l,clip.r,b,t))).filter(a=>a.length>=3)
  if(pieces&&!pieces.length)return
  const panes=[]
  if(wide){
    // Separate panes retain their full outlines. A picture of a continuous
    // glass curtain is divided into local lights by the renderer.
    const all=[...impact.panes||[]]
    for(const q of impact.parts||[])if(q.glazed&&q.pane&&!q.broken&&aligned(p,q)){
      const g=q.pane
      all.unshift({u:across(p,q)+(g.u||0),v:g.sill+g.h/2,w:g.w,h:g.h,front:.02})
    }
    if(p.skin?.shards&&!all.some(q=>abs(q.u-u)<=q.w/2+.1&&abs(q.v-v)<=q.h/2+.1)){
      const w=min(1.46,r-l),h=min(1.82,t-b)
      all.push({u:clamp(u,l+w/2,r-w/2),v:clamp(v,b+h/2,t-h/2),w,h,front:p.skin.front})
    }
    const distance=q=>(q.u-u)**2+(q.v-v)**2
    for(const q of all.sort((a,b)=>distance(a)-distance(b))){
      const left=max(l,q.u-q.w*.5),right=min(r,q.u+q.w*.5)
      const low=max(b,q.v-q.h*.5),top=min(t,q.v+q.h*.5)
      if(right-left<.23||top-low<.32||!(pieces||[rim]).some(poly=>trim(poly,rectangle(left,right,low,top)).length))continue
      const pane={u:(left+right)*.5,v:(low+top)*.5,w:right-left,h:top-low,front:q.front}
      if(!panes.some(a=>abs(a.u-pane.u)<(a.w+pane.w)*.39&&abs(a.v-pane.v)<(a.h+pane.h)*.39))panes.push(pane)
    }
  }
  return {rim,panes,source,color:impact.color,front:p.skin?.front??(p.exterior?.032:p.depth*.5),
    pieces,u,v,limits:bounds(rim),solid:{outline,x,y,rx,ry,clip,turns,sections:teeth?.pieces}}
}

export function loops(f){
  return f.pieces||[f.rim,...f.panes.map(paneLoop)]
}

// Make the cut at the impacted triangle's depth. The bay only provides
// the walkable perimeter and the local frame. Never project a crater onto
// its nominal plane in place of the real mesh.
export function shapeCut(p,loop,scar,index=0){
  const solid=!index&&scar?.solid
  const glass=!!(index||scar?.glass)
  const dent=!!scar?.dent
  const sealed=dent
  const {l,r,b,t}=solid?.clip??bounds(loop)
  const x=solid?solid.x:(l+r)*.5,y=solid?solid.y:(t+b)*.5
  const front=scar?.depth??p.skin?.depth??0
  const inner=max(.01,front+(p.thickness??.153))
  const depth=glass?(sealed?.38:max(inner,p.cutDepth||.8)):
    solid?.depth??max(solid?.rx||0,sealed?.24:inner+.12)
  const outline=(solid?.outline||loop).map(([u,v])=>[u-x,v-y])
  const width=max(...outline.map(q=>abs(q[0]))),height=max(...outline.map(q=>abs(q[1])))
  const turns=solid?.turns?.map(q=>({...q,d:q.a*(x-q.u)+q.b*front}))
  const sections=solid?.sections?.map(poly=>poly.map(([u,v])=>[u-x,v-y]))
  const volume={outline,sections,turns,depth,inner,plane:p.x*p.nx+p.z*p.nz+front,glass:glass||!!scar?.chipGlass,sealed,dent,brick:!!scar?.color,deformation:p.deformation,thickness:p.thickness,
    limits:{l:l-x,r:r-x,b:b-y,t:t-y},nx:p.nx,nz:p.nz,owner:p.id}
  return {x:p.x+p.nz*x+p.nx*front,z:p.z-p.nx*x+p.nz*front,y:p.bottom+y,
    w:width*2,h:height*2,d:2*depth,angle:p.angle,foot:p.bottom,volume}
}

export function dent(p,power,point,skin,detail){
  const glass=p.kind==='window'
  const x=p.u+(p.pane?.u||0),y=p.v
  const rx=(glass?.071:detail.source==='hand'?.096:.114)+power*.102
  const ry=rx*(glass?1:.86)
  const outline=Array.from({length:10},(_,i)=>{
    const a=PI*.2*i+.23*sin(p.x*3.1+y)
    const f=1+.078*cos(3*a+p.z)
    return [x+rx*f*cos(a),y+ry*f*sin(a)]
  })
  const clip=limits(p)
  const d=point?(point.x-p.x)*p.nx+(point.z-p.z)*p.nz:0
  const depth=skin?.depth??d
  return {rim:outline,depth,dent:true,chipGlass:glass,color:detail.color,
    solid:{outline,x,y,rx,ry,depth:glass?.036:min(.142,rx*.74),clip}}
}

// A large strike spans multiple bays. Share one aperture and one physical
// effect. Give each intersected liner the portion it must leave out.
export function connectGaps(list){
  for(const p of list){p.gaps=null;p.lips=null}
  for(const p of list)if(p.scars?.length){
    for(const q of list){
      if(p!==q&&(p.backed||!p.exterior||q.kind==='door'||q.locked))continue
      if(p!==q&&!aligned(p,q)){
        if(q.exterior&&abs(q.bottom-p.bottom)<.015)for(const cut of p.cuts||[]){
          const turn=cut.volume?.turns?.find(t=>t.edge===q.edge)
          if(!turn)continue
          for(const ring of sectionAt(cut,q,turn)||[])(q.gaps??=[]).push(ring)
        }
        continue
      }
      const offset=across(q,p)
      if(abs(offset)>q.width/2+p.width/2+5)continue
      for(const opening of p.scars)for(const [i,poly] of loops(opening).entries()){
        const {l,r}=bounds(poly)
        if(r+offset<=-q.width/2||l+offset>=q.width/2)continue
        const local=offset?poly.map(([x,y])=>[x+offset,y]):poly
        ;(q.gaps??=[]).push(local)
        if(p===q)(p.lips??=[]).push({poly,glass:!opening.pieces&&i>0||opening.glass,color:opening.color})
      }
    }
  }
}

export function fitsGap(p,x,y,z,r=0,h=0){
  if(!p.gaps)return false
  const u=(x-p.x)*p.nz-(z-p.z)*p.nx
  const v=y-p.bottom
  if(!r&&!h)return p.gaps.some(poly=>containsPoint(poly,u,v))
  // Match the small sill step used at doors. Test both sides and the
  // full height of the avatar. A small hole never opens a whole bay.
  const lo=v>=-.19?max(v,.065):v,hi=v+h
  if(p.gaps.some(poly=>
    containsPoint(poly,u-r,lo)&&containsPoint(poly,u+r,lo)&&
    containsPoint(poly,u-r,hi)&&containsPoint(poly,u+r,hi)))return true
  if(p.gaps.length===1)return false
  // At the join of overlapping impacts, each cut may fit only part of
  // the actor. Ensure that no sliver of solid remains inside the union.
  const box=rectangle(u-r,u+r,lo,hi)
  if(!box.every(([a,b])=>p.gaps.some(poly=>containsPoint(poly,a,b))))return false
  return !remainder(box,p.gaps).some(poly=>poly.some((a,i)=>i>1&&abs(signed(poly[0],poly[i-1],a))>1e-6))
}
