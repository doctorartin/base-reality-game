// Preserve package bytes and collision. Remove exact duplicate triangles
// in the double-sided atlas and partition coincident exterior box faces in
// each rigid mesh. A small inset badge keeps its colour against a larger
// panel. Surfaces at different heights and separate moving parts stay put.
const {min,max,round}=Math
const unit=x=>round(x*1e6)
const coord=p=>p.slice(0,3).map(unit).join(',')
export function visibleTriangles({vertices,faces}){
  const points=vertices.map(coord),last=new Map()
  for(const f of faces)last.set([points[f[0]],points[f[1]],points[f[2]]].sort().join('|'),f)
  return last.size===faces.length?faces:Array.from(last.values())
}

function subtract(out,[l,t,r,b],q){
  const x=max(l,q[0]),y=max(t,q[1]),u=min(r,q[2]),v=min(b,q[3])
  if(x>=u-1e-7||y>=v-1e-7){out.push([l,t,r,b]);return false}
  if(x>l+1e-7)out.push([l,t,x,b])
  if(u<r-1e-7)out.push([u,t,r,b])
  if(y>t+1e-7)out.push([x,t,u,y])
  if(v<b-1e-7)out.push([x,v,u,b])
  return true
}

const extent=([x,y,u,v])=>(u-x)*(v-y)
export function visibleParts(parts){
  const planes=new Map(),unique=new Map(),cuts=new Map()
  for(const p of parts){
    if(p.rz||p.bone)return parts
    unique.set([p.shape,...p.center.map(unit),...p.size.map(unit)].join('/'),p)
  }
  const list=unique.size===parts.length?parts:Array.from(unique.values())
  for(const p of list){
    if(p.shape!=='box')continue
    const a=p.center.map((x,k)=>x-p.size[k]/2),b=p.center.map((x,k)=>x+p.size[k]/2)
    for(let n=0;n<3;n++)for(const side of [-1,1]){
      const h=side===1?b[n]:a[n],i=(n+1)%3,j=(n+2)%3
      const key=[n,side,unit(h)].join('/')
      if(!planes.has(key))planes.set(key,[])
      planes.get(key).push({p,n,side,h,rect:[a[i],a[j],b[i],b[j]]})
    }
  }
  let extra=0
  for(const rows of planes.values()){
    if(rows.length===1)continue
    rows.sort((a,b)=>extent(b.rect)-extent(a.rect))
    for(let i=0;i<rows.length-1;i++){
      const {p,n,side,rect}=rows[i]
      let patches=[rect],changed=false
      for(let j=i+1;j<rows.length&&patches.length;j++){
        const next=[]
        for(const patch of patches)if(subtract(next,patch,rows[j].rect))changed=true
        patches=next
        if(patches.length>48)return list
      }
      if(!changed)continue
      extra+=max(0,patches.length-1)
      if(extra>parts.length*3)return list
      if(!cuts.has(p))cuts.set(p,{...p,faces:new Map()})
      cuts.get(p).faces.set(n*2+(side===1?1:0),patches)
    }
  }
  return cuts.size?list.map(p=>cuts.get(p)||p):list
}

// Local coordinates and winding of the uncovered part(s) of a box face.
export function emitBox(p,vertex){
  for(let n=0;n<3;n++)for(const side of [-1,1]){
    const i=(n+1)%3,j=(n+2)%3
    const patches=p.faces.get(n*2+(side===1?1:0))||
      [[p.center[i]-p.size[i]/2,p.center[j]-p.size[j]/2,p.center[i]+p.size[i]/2,p.center[j]+p.size[j]/2]]
    const v=[0,0,0]
    v[n]=side/2
    for(const [l,t,r,b] of patches){
      for(const k of side===1?[0,1,2,0,2,3]:[0,2,1,0,3,2]){
        v[i]=((k===0||k===3?l:r)-p.center[i])/p.size[i]
        v[j]=((k<2?t:b)-p.center[j])/p.size[j]
        vertex(v,n,side)
      }
    }
  }
}
