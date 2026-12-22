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
export function clipContours(subject,clip,subtract=false){
  if(apart(bounds2(subject[0]),bounds2(clip)))return subtract?[subject]:[]
  const edges=new Map()
  const keep=p=>contains(subject[0],p)&&!subject.slice(1).some(q=>contains(q,p))&&(contains(clip,p)!==subtract)
  // Split each edge at crossings (including the end of a shared edge).
  // Keep only boundaries of the result, with the filled side on the left.
  function trace(ring,others){
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)
      if(l<1e-6)continue
      const times=[0,1],add=t=>{if(t>0&&t<1)times.push(t)}
      for(const row of others)for(let j=0;j<row.length;j++){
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
  trace(clip,subject)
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
    if(a>.003)parts.push([outline])
    else if(a<-.003)courts.push(outline)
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
