// Keep the roof sampler on the same triangles as the visible roof. Evaluate
// heights lazily, after converting the player's position to the source frame.
import * as T from 'three'
import {inside} from '../stockholm/streets.js'

// Each court is outside the roof. If the upper inset surrounds a court,
// the inner slope has its own outside contour. Otherwise it belongs to
// the outer slope: clipping just the top face would span the courtyard.
export function hipFaces(poly,hip,top,rise){
  const inner=hip.flatMap(q=>q.slice(1))
  const rings=[[poly[0],...hip.map(p=>p[0])],...inner.map(r=>[r])]
  const low=new Set(poly),faces=[]
  for(const hole of poly.slice(1)){
    const k=inner.findIndex(r=>inside(r,...hole[0]))
    rings[k+1].push(hole)
  }
  for(const polygon of rings){
    const coords=polygon.map(r=>r.map(([x,z])=>new T.Vector2(x,z)))
    const vertices=polygon.flatMap(r=>r.map(([x,z])=>[x,low.has(r)?top:top+rise,z]))
    for(const f of T.ShapeUtils.triangulateShape(coords[0],coords.slice(1))){
      faces.push(f.map(k=>vertices[k]))
    }
  }
  return faces
}

const member=(poly,x,z)=>inside(poly[0],x,z)&&!poly.some((r,i)=>i&&inside(r,x,z))
function height(faces,x,z){
  for(const [[a,y,b],[c,h,d],[e,k,f]] of faces){
    const den=(c-a)*(f-b)-(e-a)*(d-b)
    if(Math.abs(den)<1e-8)continue
    const u=((x-a)*(f-b)-(z-b)*(e-a))/den
    if(u<-.00001||u>1.00001)continue
    const v=((c-a)*(z-b)-(d-b)*(x-a))/den
    if(v>=-.00001&&u+v<=1.00001)return y+u*(h-y)+v*(k-y)
  }
  return null
}

// Both native Malmö and creator streets use the same inset hip polygons.
export function hipRoof(q,world,here){
  if(!q.rise||!q.hip?.length)return {rise:0}
  const convert=r=>r.map(([x,z])=>world(x,z))
  const cap=q.hip.map(([ring,...holes])=>({ring:convert(ring),holes:holes.map(convert)}))
  return {rise:q.rise,cap,roofY(x,z){
    const [u,v]=here(x,z)
    if(!member(q.poly,u,v))return null
    if(q.hip.some(p=>member(p,u,v)))return q.h+q.rise
    return height(q.faces??=hipFaces(q.poly,q.hip,q.h,q.rise),u,v)
  }}
}

// Stockholm draws a shallow pitch from every eave to a 69% inset plateau.
// Match district.js even at non-rectangular corners.
export function ridgeRoof(ring,top,ridge){
  if(!ridge)return {rise:0}
  const {x,z,peak}=ridge
  const rim=ring.map(([a,b])=>[.69*a+.31*x,.69*b+.31*z])
  const faces=[]
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const p=(r,k,y)=>[r[k][0],y,r[k][1]]
    const a=p(ring,j,top),b=p(ring,i,top),c=p(rim,i,peak),d=p(rim,j,peak)
    faces.push([a,b,c],[a,c,d])
  }
  return {rise:peak-top,cap:[{ring:rim,holes:[]}],roofY(u,v){
    return inside(rim,u,v)?peak:height(faces,u,v)
  }}
}
