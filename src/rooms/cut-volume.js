// The volume and its negative surface are one faceted solid. It is
// expressed in metres along the wall, up, and out from the impact.
// No quad, ring or backing is ever placed on the skyline of the building.
import * as T from 'three'
import {finishes} from './deformation.js'
import {subtract} from './solid-cut.js'

const {min,max,sin,cos,abs,PI}=Math
const EPS=1e-6
const formCache=new WeakMap()
const project=(v,m)=>new T.Vector3(v.x,v.y,v.z).applyMatrix4(m)
function trim(poly,[a,b,c,d]){
  const out=[]
  let p=poly.at(-1),v=a*p.x+b*p.y+c*p.z+d
  for(const q of poly){
    const t=a*q.x+b*q.y+c*q.z+d
    if(v>EPS&&t< -EPS||v< -EPS&&t>EPS)out.push(p.clone().lerp(q,v/(v-t)))
    if(t<=EPS)out.push(q)
    v=t;p=q
  }
  return out
}
function clipped(poly,planes){
  for(const plane of planes){
    poly=trim(poly,plane)
    if(poly.length<3)return []
  }
  return poly
}
// Each sector of a splintered rim has two radial boundaries and its own
// outer edge. The spokes partition the subtraction only, and never draw.
function radial(a,b){
  const u=b[1]-a[1],v=a[0]-b[0],n=Math.hypot(u,v)
  return [u/n,v/n,0,0]
}
function planesForEdge(a,b,rings,planes,face,volume){
  const len=Math.hypot(a[1]-b[1],b[0]-a[0])
  if(len<1e-7)return
  const u=(b[1]-a[1])/len,v=(a[0]-b[0])/len,r=a[0]*u+a[1]*v
  const point=([x,y],z,k)=>new T.Vector3(x*k,y*k,z)
  for(let j=1;j<rings.length;j++){
    const [z,s]=rings[j-1],[w,k]=rings[j],slope=r*(s-k)/(w-z)
    planes.push([u,v,slope,-r*s-slope*z])
    if(slope)planes.push([u,v,-slope,-r*s-slope*z])
    const end=volume.sealed||volume.turns?.length?w:min(w,volume.inner)
    if(end<=z+EPS)continue
    const t=s+(k-s)*(end-z)/(w-z)
    const part=[point(a,-z,s),point(b,-z,s),point(b,-end,t)]
    if(t>1e-7)part.push(point(a,-end,t))
    face(part)
    if(volume.turns?.length||volume.deck)face(part.map(p=>new T.Vector3(p.x,p.y,-p.z)).reverse())
  }
}
function form(c){
  const found=formCache.get(c)
  if(found)return found
  const {outline,limits,depth,glass,sealed,dent}=c.volume
  const constraints=[[1,0,0,-limits.r],[-1,0,0,limits.l],[0,1,0,-limits.t],[0,-1,0,limits.b]]
  const bounds=[...constraints,[0,0,1,-depth],[0,0,-1,-depth]]
  const facets=[]
  const face=poly=>{
    const f=clipped(poly,constraints)
    if(f.length>=3)facets.push(f)
  }
  const rings=[[0,1]]
  if(glass||c.volume.deck)rings.push([depth,1])
  else{
    const n=dent?4:7
    if(!sealed)rings.push([min(.16,depth*.13),1])
    for(let i=1;i<=n;i++){
      const a=i*(PI*.5)/n
      rings.push([sin(a)*depth,i===n?0:cos(a)])
    }
  }
  const group=c.volume.sections
  const sets=(group||[outline]).map(loop=>{
    const planes=group?[radial(loop[0],loop[1]),radial(loop.at(-1),loop[0]),...bounds]:bounds.slice()
    for(let i=group?2:0;i<loop.length;i++)planesForEdge(loop.at(i-1),loop[i],rings,planes,face,c.volume)
    return planes
  })
  if(glass&&sealed)face(outline.map(([x,y])=>new T.Vector3(x,y,-depth)))
  const shape={sets,facets}
  formCache.set(c,shape)
  return shape
}
// Intersect this cutter with the adjacent wall. The return is a smaller
// section of the same volume, never a second full-radius strike.
export function sectionAt(c,q,turn){
  const {nx,nz}=c.volume
  const dx=q.x-c.x,dz=q.z-c.z,rx=dx*nz-dz*nx,rz=dx*nx+dz*nz
  const along=(q.x-turn.x)*q.nz-(q.z-turn.z)*q.nx
  const l=turn.lo-along,r=turn.hi-along
  if(l>q.width*.5||r< -q.width*.5||Math.abs(rz)>c.d*.5+q.width*.5+1)return
  const result=[]
  for(const planes of form(c).sets){
    let polygon=[new T.Vector3(l,0),new T.Vector3(r,0),new T.Vector3(r,q.height),new T.Vector3(l,q.height)]
    for(const [x,y,z,w] of planes){
      polygon=trim(polygon,[x*turn.b-z*turn.a,y,0,x*rx+y*(q.bottom-c.y)+z*rz+w])
      if(polygon.length<3)break
    }
    if(polygon.length<3||polygon.every(p=>p.x<=-q.width*.5)||polygon.every(p=>p.x>=q.width*.5))continue
    result.push(polygon.map(p=>[p.x,p.y]))
  }
  return result
}

// Keep each source vertex's barycentric coordinates through a union of
// narrow wedges. A miss returns null to preserve the original triangles.
export function excise(poly,tool){
  if(!tool.sets)return subtract(poly,tool.planes)
  let pieces=null
  for(const planes of tool.sets){
    if(!pieces){
      pieces=subtract(poly,planes)
    }else{
      const next=[]
      for(const face of pieces){
        const part=subtract(face,planes)
        if(part)next.push(...part)
        else next.push(face)
      }
      pieces=next
    }
    if(pieces?.length===0)break
  }
  return pieces
}
export function carved(c,m,box){
  const body=form(c),e=m.elements
  const all=body.sets.map(set=>set.map(([u,v,w,d])=>[
    e[0]*u+e[1]*v+e[2]*w,e[4]*u+e[5]*v+e[6]*w,e[8]*u+e[9]*v+e[10]*w,e[12]*u+e[13]*v+e[14]*w+d
  ]))
  const sets=all.length>1?all:null,planes=all[0]
  const reverse=m.clone().invert()
  // A real, thin closed object must never acquire a back deeper than
  // its source. A single architectural sheet has no stored thickness.
  const sides=[],f=reverse.elements
  if(box)for(const [i,axis] of ['x','y','z'].entries()){
    const l=box.min[axis],r=box.max[axis]
    if(r-l<.0001)continue
    for(const s of [-1,1]){
      const a=s*f[i],b=s*f[i+4],d=s*f[i+8],t=s*(f[i+12]-(s<0?l:r))
      if(t+.5*(abs(a)*c.w+abs(b)*c.h+abs(d)*c.d)>EPS)sides.push([a,b,d,t])
    }
  }
  return {planes,sets,facets:body.facets,m,reverse,sides,volume:c.volume}
}

// Project a real cut triangle into the tool frame. Intersect the inward
// facets with that triangle's prism. A hit beside a window or at the very
// end of a wall cannot generate a lip over empty air.
function prism(a,b,c,volume){
  const normal=T.Triangle.getNormal(a,b,c,new T.Vector3())
  for(const {a:u,b:v,d} of volume.turns||[]){
    const cos=abs(normal.x*u+normal.z*v)
    if(cos<.85||cos<=abs(normal.z))continue
    const to=p=>new T.Vector3(v*p.x-u*p.z,p.y,u*p.x+v*p.z+d)
    const span=prism(to(a),to(b),to(c),{depth:volume.depth,inner:volume.thickness??.153})
    return span?.map(([x,y,z,t])=>[x*v+z*u,y,z*v-x*u,t+d*z])
  }
  if(abs(normal.z)<.43)return null
  const sign=Math.sign(normal.z)
  if(sign<0)normal.negate()
  const side=(a,b)=>{
    const dx=(b.y-a.y)*sign,dy=(a.x-b.x)*sign
    return [dx,dy,0,-dx*a.x-dy*a.y]
  }
  const front=normal.dot(a)
  // Ignore a second wall across a gap, and cut very thin trims clear
  // rather than growing a new visible solid out of an isolated strip.
  if(!volume.deck&&(front< -min(.26,volume.depth*.65)||front>min(.57,volume.depth*1.1)))return null
  const bounds=[side(a,b),side(b,c),side(c,a),[normal.x,normal.y,normal.z,-front]]
  if(volume.deck){
    // Extrude down from the walking surface, never from the ceiling below.
    if(front<-.085)return null
    bounds.push([-normal.x,-normal.y,-normal.z,front-.151])
  }else if(!volume.sealed)bounds.push([0,0,-1,-volume.inner])
  return bounds
}

const stone=finishes.stone.tones,brick=finishes.brick.tones
const pane=[0x42545b,0x39464b,0x425159,0x43545c]
// One neutral, tileable aggregate shared by the actual fractured faces.
// UVs in cutter space keep the grain fixed as a new impact clips an old one.
export function aggregate(){
  const n=128,pixels=new Uint8Array(n*n*4)
  let seed=807
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
  const noise=Float32Array.from({length:n*n},rand)
  const at=(x,y)=>(x&(n-1))+n*(y&(n-1))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=at(x,y),g=noise[i]
    const patch=noise[at(x>>2,y>>2)]*.6+noise[at(x>>1,y>>1)]*.4
    const l=g<.047?91+68*patch:min(255,154+68*g+59*patch)
    pixels[4*i]=pixels[4*i+1]=pixels[4*i+2]=l
    pixels[4*i+3]=255
  }
  const map=new T.DataTexture(pixels,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
export function sections(boxes){
  const tint=new T.Color()
  const solids=boxes.filter(t=>t.volume)
  for(const tool of solids){
    const next=boxes.filter(o=>o!==tool&&o.bounds.intersectsBox(tool.bounds))
    tool.pending=next.length!==tool.others?.length||next.some((v,i)=>v!==tool.others[i])
    if(tool.pending){
      tool.others=next
      tool.vertices=[];tool.colors=[];tool.uv=[]
    }
  }
  function emit(polygon,{vertices,colors,uv,m,volume:{sealed}},tone,shade){
    for(let i=2;i<polygon.length;i++){
      const a=polygon[0],b=polygon[i-1],c=polygon[i]
      const n=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a))
      if(n.lengthSq()<1e-16)continue
      for(const q of [a,b,c]){
        vertices.push(q.x,q.y,q.z)
        const e=m.elements
        const x=e[0]*q.x+e[4]*q.y+e[8]*q.z+e[12]
        const y=e[1]*q.x+e[5]*q.y+e[9]*q.z+e[13]
        const z=e[2]*q.x+e[6]*q.y+e[10]*q.z+e[14]
        uv.push(x+.47*z,y+.71*z)
        // A deep, enclosed break receives much less sky light than its
        // open edge. Thin exposed sections stay brighter on both sides.
        const light=.98-(sealed?.84:.56)*min(1,max(0,shade(q)))
        colors.push(tone.r*light,tone.g*light,tone.b*light)
      }
    }
  }
  function inside(tool,source){
    const {m,reverse,facets,volume}=tool
    const [a,b,c]=source.map(q=>project(q,m))
    const bounds=prism(a,b,c,volume)
    if(!bounds)return
    bounds.push(...tool.sides)
    const turned=volume.turns?.length
    const left=turned?-Infinity:min(a.x,b.x,c.x),right=turned?Infinity:max(a.x,b.x,c.x)
    const low=min(a.y,b.y,c.y),high=max(a.y,b.y,c.y)
    const shade=q=>{
      const e=m.elements
      return -(e[2]*q.x+e[6]*q.y+e[10]*q.z+e[14])/(volume.sealed?volume.depth:volume.inner)
    }
    const tones=volume.glass?pane:finishes[volume.deformation]?.tones||(volume.brick?brick:stone)
    for(let i=0;i<facets.length;i++){
      const poly=facets[i]
      if(poly.every(p=>p.x<left)||poly.every(p=>p.x>right)||poly.every(p=>p.y<low)||poly.every(p=>p.y>high))continue
      const part=clipped(poly,bounds)
      if(!part.length)continue
      // Remove overlaps in three dimensions. In particular a newer
      // opening may take away only the back half of an earlier one.
      let pieces=[part.map(p=>project(p,reverse))]
      for(const other of tool.others){
        const {min:l,max:r}=other.bounds
        if(pieces.length===1){
          const p=pieces[0]
          if(p.every(v=>v.x<l.x)||p.every(v=>v.x>r.x)||p.every(v=>v.y<l.y)||p.every(v=>v.y>r.y)||
             p.every(v=>v.z<l.z)||p.every(v=>v.z>r.z))continue
        }
        const next=[]
        for(const piece of pieces){
          const out=excise(piece,other)
          if(out)next.push(...out)
          else next.push(piece)
        }
        pieces=next
        if(!pieces.length)break
      }
      tint.setHex(tones[(i*13+(i>>2))%tones.length])
      for(const piece of pieces)emit(piece,tool,tint,shade)
    }
  }
  function finish(material){
    const n=solids.reduce((sum,t)=>sum+t.vertices.length,0)
    if(!n)return null
    const vertices=new Float32Array(n),colors=new Float32Array(n),uv=new Float32Array(n/3*2),ranges=[]
    let cursor=0
    for(const t of solids)if(t.vertices.length){
      vertices.set(t.vertices,cursor);colors.set(t.colors,cursor);uv.set(t.uv,cursor/3*2)
      cursor+=t.vertices.length
      ranges.push({volume:t.volume,end:cursor/3})
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(vertices,3))
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    g.setAttribute('uv',new T.BufferAttribute(uv,2))
    g.computeVertexNormals()
    const o=new T.Mesh(g,material)
    o.name='Shell · exposed material'
    o.userData.sections=ranges
    return o
  }
  return {inside,finish}
}
