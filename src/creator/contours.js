// Conservative local metres. Keep disjoint pieces and actual inner
// contours when a pin or an adjoining claim clips a concave outline.
// This is for reference and starter construction, never the ownership test.
import {contains} from './site.js'
const {min,max,abs,hypot}=Math
const cross=(x,z,u,v)=>x*v-z*u
const interp=(a,b,t)=>a.map((v,k)=>v+t*(b[k]-v))
const key=p=>p.map(x=>Math.round(x*1e5)).join(',')
export const rectLoop=([l,t,r,b])=>[[l,t],[r,t],[r,b],[l,b]]
export const signed=loop=>loop.reduce((a,p,i)=>a+cross(...p,...loop[(i+1)%loop.length]),0)/2
export const bounds2=loop=>{
  let l=Infinity,r=-Infinity,t=l,b=r
  for(const [x,z] of loop){l=min(l,x);r=max(r,x);t=min(t,z);b=max(b,z)}
  return [l,t,r,b]
}
export const apart=([l,t,r,b],[x,z,u,v])=>l>=u||x>=r||t>=v||z>=b
export function clipContours(subject,clip,subtract=false,narrow=false,areaTolerance=.003){
  const outer=bounds2(subject[0]),cut=bounds2(clip)
  if(apart(outer,cut))return subtract?[subject]:[]
  // A road can have hundreds of strips. In a narrow intersection only
  // edges which span the strip's vertical interval can affect a ray cast.
  // Leave their original coordinates and crossing order unchanged.
  let rows,windowEdges
  if(narrow&&subject.length===1){
    const l=outer[0]-.0001,t=outer[1]-.0001,r=outer[2]+.0001,b=outer[3]+.0001
    rows=[]
    if(subtract)windowEdges=[]
    let touches=false
    for(let i=0,j=clip.length-1;i<clip.length;j=i++){
      const a=clip[j],c=clip[i]
      if(max(a[1],c[1])<t||min(a[1],c[1])>b||max(a[0],c[0])<l)continue
      rows.push(a,c)
      if(min(a[0],c[0])<=r){touches=true;windowEdges?.push(j)}
    }
    const ring=subject[0]
    if(!touches){
      if(subtract)return contains(clip,ring[0])?[]:[subject]
      if(!contains(clip,ring[0]))return []
      // A regular clockwise/anticlockwise rectangle with no clip edge
      // in its bounds cannot lose a corner or contain an inner cut.
      if(ring.length===4&&signed(ring)>.003&&ring.every(([x,z],i)=>{
        const [u,v]=ring[(i+1)%4],[a,b]=ring[(i+2)%4]
        return cross(u-x,v-z,a-u,b-v)>.003&&hypot(u-x,v-z)>.001
      }))return [subject]
    }
  }
  function insideClip(p){
    if(!rows)return contains(clip,p)
    const [x,z]=p
    // Trace also tests the midpoint of longer clip edges which extend
    // beyond the strip. Only use the index in its proved interval.
    if(x<outer[0]-.0001||z<outer[1]-.0001||z>outer[3]+.0001)return contains(clip,p)
    let hit=false
    for(let i=0;i<rows.length;i+=2){
      const [a,b]=rows[i],[c,d]=rows[i+1]
      if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))hit=!hit
    }
    return hit
  }
  const edges=new Map()
  const keep=p=>contains(subject[0],p)&&(subject.length===1||!subject.slice(1).some(q=>contains(q,p)))&&(insideClip(p)!==subtract)
  // Split each edge at crossings (including the end of a shared edge).
  // Keep only boundaries of the result, with the filled side on the left.
  function trace(ring,others,window){
    // In a narrow subtraction the subject is confined to its bounds.
    // Distant clip edges only affect ray parity, never an intersection.
    const clipRows=window&&windowEdges
    for(let step=0;step<(clipRows?clipRows.length:ring.length);step++){
      const i=clipRows?clipRows[step]:step
      const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)
      if(l<1e-6)continue
      // Only a narrow street strip opts in. A long enclosing edge
      // outside its whole box cannot contribute to this intersection.
      if(window&&(max(a[0],b[0])<window[0]-.0001||min(a[0],b[0])>window[2]+.0001||
        max(a[1],b[1])<window[1]-.0001||min(a[1],b[1])>window[3]+.0001))continue
      const times=[0,1],add=t=>{if(t>0&&t<1)times.push(t)}
      const span=!window&&windowEdges
      for(const row of others)for(let k=0;k<(span?span.length:row.length);k++){
        const j=span?span[k]:k
        const c=row[j],d=row[(j+1)%row.length],u=d[0]-c[0],v=d[1]-c[1],den=cross(dx,dz,u,v)
        const x=c[0]-a[0],z=c[1]-a[1]
        if(abs(den)<1e-9){
          if(abs(cross(x,z,dx,dz))<1e-8){
            add((x*dx+z*dz)/(l*l))
            add(((x+u)*dx+(z+v)*dz)/(l*l))
          }
          continue
        }
        const t=cross(x,z,dx,dz)/den
        if(t>=-1e-8&&t<=1+1e-8)add(cross(x,z,u,v)/den)
      }
      times.sort((a,b)=>a-b)
      for(let j=1;j<times.length;j++){
        const lo=times[j-1],hi=times[j]
        if((hi-lo)*l<1e-5)continue
        const [x,z]=interp(a,b,(lo+hi)/2),s=1e-6/l
        const left=keep([x-dz*s,z+dx*s]),right=keep([x+dz*s,z-dx*s])
        if(left===right)continue
        const p=interp(a,b,left?lo:hi),q=interp(a,b,left?hi:lo)
        if(key(p)!==key(q))edges.set(key(p)+'/'+key(q),{p,q})
      }
    }
  }
  for(const ring of subject)trace(ring,[clip])
  trace(clip,subject,narrow?outer:null)
  const next=new Map(),parts=[],courts=[]
  for(const {p,q} of edges.values()){
    const k=key(p)
    if(!next.has(k))next.set(k,[])
    next.get(k).push({p,q})
  }
  for(const row of next.values())while(row.length){
    const first=row.pop(),start=key(first.p),outline=[first.p]
    let end=key(first.q)
    while(end!==start){
      const edge=next.get(end)?.pop()
      if(!edge)return [] // Ambiguous or degenerate cut. Do not invent a join.
      outline.push(edge.p)
      end=key(edge.q)
    }
    const a=signed(outline)
    if(a>areaTolerance)parts.push([outline])
    else if(a< -areaTolerance)courts.push(outline)
  }
  for(const hole of courts)parts.find(p=>contains(p[0],hole[0]))?.push(hole)
  return parts.sort((p,q)=>signed(q[0])-signed(p[0]))
}

// Cyclic and orientation-independent for the same source vertices. An
// index is for provenance / deduplication only, never for authorization.
export function featureKey(kind,points){
  const coords=points.map(p=>p.map(v=>Math.round(v*1e7)).join(':'))
  if(coords[0]===coords.at(-1))coords.pop()
  const first=coords.reduce((i,x,j)=>x<coords[i]?j:i,0)
  const ordered=coords.slice(first).concat(coords.slice(0,first))
  if(ordered[1]>ordered.at(-1))ordered.splice(1,ordered.length-1,...ordered.slice(1).reverse())
  let h=2166136261
  for(const ch of ordered.join('|')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}
  return kind+'-'+(h>>>0).toString(36)
}
