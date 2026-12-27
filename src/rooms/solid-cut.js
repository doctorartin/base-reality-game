// Convex subtraction in object space. Faces and new interior facets use
// exactly the same inscribed sphere, even on a non-uniformly scaled child.
import * as T from 'three'
const {abs,min,max}=Math
const eps=1e-8
const unit=[]
{
  const g=new T.IcosahedronGeometry(1,1)
  for(let i=0;i<g.attributes.position.count;i+=3){
    const tri=[0,1,2].map(n=>new T.Vector3().fromBufferAttribute(g.attributes.position,i+n))
    const n=T.Triangle.getNormal(...tri,new T.Vector3())
    unit.push({tri,n,plane:[n.x,n.y,n.z,-n.dot(tri[0])]})
  }
  g.dispose()
}
const planes=unit.map(q=>q.plane)
function mix(a,b,f){
  return {x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y),z:a.z+f*(b.z-a.z),
    s:a.s==null?0:a.s+f*(b.s-a.s),t:a.t==null?0:a.t+f*(b.t-a.t)}
}
// Keep the outside, carry the inside forward. Additional attributes are
// interpolated from source vertices only at the eventual triangle corners.
export function subtract(input,halfspaces,contact){
  const outside=[]
  let face=input
  for(let j=0;j<halfspaces.length;j++){
    const h=halfspaces[j],u=h[0],v=h[1],w=h[2],d=h[3],n=face.length
    let lo=Infinity,hi=-Infinity
    for(let i=0;i<n;i++){
      const b=face[i],t=b.x*u+b.y*v+b.z*w+d
      if(t<lo)lo=t
      if(t>hi)hi=t
    }
    if(lo>=-eps)return null
    if(hi<=eps)continue
    let a=face[n-1],da=a.x*u+a.y*v+a.z*w+d
    const keep=[],clip=[]
    for(let i=0;i<n;i++){
      const b=face[i],db=b.x*u+b.y*v+b.z*w+d
      if((da>eps&&db< -eps)||(da< -eps&&db>eps)){
        const t=mix(a,b,da/(da-db))
        keep.push(t);clip.push(t)
      }
      if(db>=-eps)keep.push(b)
      if(db<=eps)clip.push(b)
      a=b;da=db
    }
    if(clip.length<3)return null
    if(keep.length>2)outside.push(keep)
    face=clip
  }
  if(contact)contact(face)
  return outside
}
function partition(poly,plane,out){
  let a=poly.at(-1),da=plane.distanceToPoint(a)
  const left=[],right=[]
  for(const b of poly){
    const db=plane.distanceToPoint(b)
    if((da<-eps&&db>eps)||(da>eps&&db<-eps)){
      const q=a.clone().lerp(b,da/(da-db))
      left.push(q);right.push(q)
    }
    if(db<=eps)left.push(b)
    if(db>=-eps)right.push(b)
    a=b;da=db
  }
  if(left.length>2)out.push(left)
  if(right.length>2&&right.some(v=>plane.distanceToPoint(v)>eps))out.push(right)
}
function winding(faces,pt,axis){
  // A true volume has an exit in both directions. An open sheet gets
  // a through-cut, never an invented back floating behind its edge.
  const a=axis===0?'y':'x',b=axis===2?'y':'z',h=['x','y','z'][axis]
  const x=pt[a],y=pt[b]
  let above=0,below=0
  for(const {a:p,b:q,c:r} of faces){
    if(x<min(p[a],q[a],r[a])||y<min(p[b],q[b],r[b])||
       x>max(p[a],q[a],r[a])||y>max(p[b],q[b],r[b]))continue
    const u=q[a]-p[a],v=q[b]-p[b],s=r[a]-p[a],t=r[b]-p[b],det=u*t-v*s
    if(abs(det)<1e-10)continue
    const m=((x-p[a])*t-(y-p[b])*s)/det,n=(u*(y-p[b])-v*(x-p[a]))/det
    if(m<0||n<0||m+n>1)continue
    const z=p[h]+(q[h]-p[h])*m+(r[h]-p[h])*n
    if(z>pt[h])above+=Math.sign(det)
    else below+=Math.sign(det)
  }
  return above*below<0
}
function endFaces(faces,sections,append,reverse){
  // Divide each inward-facing facet only at source triangles incident on
  // that facet. Concave pieces, narrow rails and previous holes stay open.
  const mid=new T.Vector3()
  for(const {tri,n,plane} of unit){
    let patches=[tri]
    for(const s of sections){
      if(!s.edge.some(q=>abs(q.x*n.x+q.y*n.y+q.z*n.z+plane[3])<1e-6))continue
      const next=[]
      for(const poly of patches)partition(poly,s.plane,next)
      patches=next
      if(patches.length>96)break
    }
    for(const poly of patches){
      mid.set(0,0,0)
      for(const v of poly)mid.add(v)
      mid.multiplyScalar(1/poly.length)
      if(!winding(faces,mid,2)||!winding(faces,mid,0)||!winding(faces,mid,1))continue
      let nearest,d=Infinity
      for(const s of sections){
        const dist=s.tri.closestPointToPoint(mid,s.test).distanceToSquared(mid)
        if(dist<d){nearest=s;d=dist}
      }
      append(nearest,reverse?poly:[...poly].reverse(),n)
    }
  }
}
function carve(g,world,{center,radius,accept,through=false}){
  const pos=g.attributes.position
  if(!pos||pos.itemSize!==3||!center||!(radius>0)||!Number.isFinite(radius))return null
  const to=new T.Matrix4().makeTranslation(-center.x,-center.y,-center.z).multiply(world)
  to.premultiply(new T.Matrix4().makeScale(1/radius,1/radius,1/radius))
  const from=to.clone().invert()
  const attrs=Object.entries(g.attributes).map(([name,a])=>({name,a,size:a.itemSize,values:[]}))
  if(attrs.some(({a})=>a.isInterleavedBufferAttribute||a.count!==pos.count||a.isFloat16BufferAttribute))return null
  const faces=[],sections=[],groups=[],indices=[],src=g.index?.array,vertices=[]
  const end=min(src?.length??pos.count,g.drawRange.start+g.drawRange.count)
  let changed=false,count=pos.count
  function group(id){
    if(!g.groups.length)return
    if(groups.at(-1)?.materialIndex!==id)groups.push({start:indices.length,count:0,materialIndex:id})
  }
  function triangle(i,j,k){
    if(i===j||j===k||i===k)return
    indices.push(i,j,k)
    if(groups.length)groups.at(-1).count+=3
  }
  function point(index){return vertices[index]??=new T.Vector3().fromBufferAttribute(pos,index).applyMatrix4(to)}
  const normalMatrix=new T.Matrix3().getNormalMatrix(from)
  const location=new T.Vector3(),normal=new T.Vector3(),axis=['x','y','z']
  function add(face,q,n){
    const {i,j,k}=face
    if(n){
      location.copy(q).applyMatrix4(from)
      normal.copy(n).negate().applyMatrix3(normalMatrix).normalize()
    }
    for(const {a,size,name,values} of attrs){
      for(let d=0;d<size;d++){
        const array=a.array,v=array[i*size+d]
        const x=n?name==='position'?location[axis[d]]:name==='normal'?
          normal[axis[d]]*(a.normalized?2**(array.BYTES_PER_ELEMENT*8-1)-1:1):name==='color'&&d<3?v*.58:v:
          v+q.s*(array[j*size+d]-v)+q.t*(array[k*size+d]-v)
        values.push(array instanceof Float32Array||array instanceof Float64Array?x:Math.round(x))
      }
    }
    return count++
  }
  function emit(face,poly,n){
    if(poly.length<3)return
    group(face.material)
    const a=add(face,poly[0],n)
    let b=add(face,poly[1],n)
    for(let i=2;i<poly.length;i++){
      const c=add(face,poly[i],n)
      triangle(a,b,c);b=c
    }
  }
  const corner=(v,s,t)=>({x:v.x,y:v.y,z:v.z,s,t})
  for(let offset=g.drawRange.start;offset+2<end;offset+=3){
    const i=src?src[offset]:offset,j=src?src[offset+1]:offset+1,k=src?src[offset+2]:offset+2
    const material=g.groups.find(a=>offset>=a.start&&offset<a.start+a.count)?.materialIndex??0
    group(material)
    if(i===j||i===k||j===k||accept&&!accept(offset,i,j,k)){triangle(i,j,k);continue}
    const a=point(i),b=point(j),c=point(k)
    const face={a,b,c,i,j,k,material}
    const ox=min(a.x,b.x,c.x)>1||max(a.x,b.x,c.x)<-1,
      oy=min(a.y,b.y,c.y)>1||max(a.y,b.y,c.y)<-1,
      oz=min(a.z,b.z,c.z)>1||max(a.z,b.z,c.z)<-1
    if(!through&&+ox+oy+oz<2)faces.push(face)
    if(ox||oy||oz){triangle(i,j,k);continue}
    const out=subtract([corner(a,0,0),corner(b,1,0),corner(c,0,1)],planes,edge=>{
      if(through)return
      const tri=new T.Triangle(a,b,c)
      if(tri.getArea()>eps)sections.push({...face,edge,tri,test:new T.Vector3(),plane:tri.getPlane(new T.Plane())})
    })
    if(!out){triangle(i,j,k);continue}
    changed=true
    for(const poly of out)emit(face,poly)
  }
  if(!changed)return null
  if(!through&&sections.length)endFaces(faces,sections,emit,to.determinant()<0)
  const result=new T.BufferGeometry()
  // Keep old vertex IDs stable for the game's wheel and bodywear bindings.
  for(const {a,size,name,values} of attrs){
    const array=new a.array.constructor(a.array.length+values.length)
    array.set(a.array);array.set(values,a.array.length)
    const attr=new T.BufferAttribute(array,size,a.normalized)
    attr.gpuType=a.gpuType
    result.setAttribute(name,attr)
  }
  result.setIndex(indices)
  result.groups=groups.filter(g=>g.count>0)
  return result
}

export function carveGeometry(geometry,matrixWorld,cuts){
  let g=geometry
  for(const cut of cuts){
    const next=carve(g,matrixWorld,cut)
    if(!next)continue
    if(g!==geometry)g.dispose()
    g=next
  }
  return g===geometry?null:g
}
