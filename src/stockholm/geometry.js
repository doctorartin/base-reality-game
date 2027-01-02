import * as T from 'three'
import {M} from './surfaces.js'
const {hypot,cos,sin,atan2,PI,min,max}=Math
export const tau=PI*2
export const yaw=(a,b)=>atan2(b[1]-a[1],a[0]-b[0])
export const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
export const from=(x,z,a,u,v=0)=>[x+cos(a)*u+sin(a)*v,z-sin(a)*u+cos(a)*v]
export function oval(x,z,rx,rz,n=36,k=2){
  const f=t=>Math.sign(t)*Math.pow(Math.abs(t),2/k)
  return Array.from({length:n},(_,i)=>[x+rx*f(cos(i*tau/n)),z+rz*f(sin(i*tau/n))])
}
export function quad(x,z,w,d,a=0){
  return [from(x,z,a,-w/2,-d/2),from(x,z,a,w/2,-d/2),from(x,z,a,w/2,d/2),from(x,z,a,-w/2,d/2)]
}
export function bounds(r){
  let x=Infinity,z=x,X=-x,Z=X
  for(const [u,v] of r){x=min(x,u);z=min(z,v);X=max(X,u);Z=max(Z,v)}
  return [x,z,X,Z]
}
export function loops(r,cb){
  for(let i=0;i<r.length;i++)cb(r[i],r[(i+1)%r.length],i)
}
export function lineMap(line,cb){
  for(let j=1;j<line.length;j++)cb(line[j-1],line[j],j)
}
const white=0xffffff,full=[0,0,1,1]
const tones=new Map()
function rgb(code){
  if(typeof code==='object')return code
  if(!tones.has(code))tones.set(code,new T.Color(code))
  return tones.get(code)
}
export function tint(code,k){
  const c=rgb(code)
  return {r:c.r*k,g:c.g*k,b:c.b*k}
}
// Indexed geometry, with one normal per hard face. No Object3D per window,
// paving slab, step, fin, streetlight, letter or roof. One immutable mesh
// for each material in a spatial group.
class Buffer{
  constructor(){
    this.p=[];this.c=[];this.uv=[];this.tile=[];this.idx=[]
  }
  vertex(x,y,z,color,tile,u,v){
    this.p.push(x,y,z);this.c.push(color.r,color.g,color.b);this.tile.push(tile);this.uv.push(u,v)
  }
  finish(mat){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    // Linear colours, tile numbers and normals need fewer than 32 bits.
    // Keep positions and tiled UV coordinates at full precision.
    const colors=new Uint8Array(this.c.length)
    for(let i=0;i<colors.length;i++)colors[i]=Math.min(255,Math.round(255*Math.max(0,this.c[i])))
    g.setAttribute('color',new T.BufferAttribute(colors,3,true))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    if(mat.onBeforeCompile!==T.Material.prototype.onBeforeCompile)g.setAttribute('tileId',new T.Int8BufferAttribute(this.tile,1))
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere()
    const normals=g.attributes.normal.array,n=new Int8Array(normals.length)
    for(let i=0;i<n.length;i++)n[i]=Math.round(normals[i]*127)
    g.setAttribute('normal',new T.BufferAttribute(n,3,true))
    return new T.Mesh(g,mat)
  }
}
export class Batch{
  constructor(materials){
    this.materials=materials
    this.bins=new Map()
  }
  buffer(tile){
    const mode=typeof tile==='string'?tile:'ink'
    let b=this.bins.get(mode)
    if(!b){b=new Buffer();this.bins.set(mode,b)}
    return b
  }
  face(a,b,c,d,color=white,tile=-1,uv=full,shade=1){
    const buf=this.buffer(tile),i=buf.p.length/3,hi=rgb(color),lo=shade===1?hi:tint(hi,shade)
    buf.vertex(...a,lo,tile,uv[0],uv[1])
    buf.vertex(...b,lo,tile,uv[2],uv[1])
    buf.vertex(...c,hi,tile,uv[2],uv[3])
    buf.idx.push(i,i+1,i+2)
    if(d){
      buf.vertex(...d,hi,tile,uv[0],uv[3])
      buf.idx.push(i,i+2,i+3)
    }
  }
  // [x,z] points, positive z points towards Brunkebergstorg. The front
  // vector of a zero yaw panel is +z. Height arguments start at the foot.
  wall([x,z],[u,v],y,h,color=white,tile=-1,uv=full,shade=1){
    this.face([x,y,z],[u,y,v],[u,y+h,v],[x,y+h,z],color,tile,uv,shade)
  }
  panel(x,y,z,w,h,ang,color=white,tile=-1,uv=full,shade=1){
    this.wall(from(x,z,ang,-w/2),from(x,z,ang,w/2),y,h,color,tile,uv,shade)
  }
  sign(x,y,z,w,h,a,text,bg='#192c34',fg='#ffffff',style,size){
    const uv=this.materials.letter(text,bg,fg,w/h,style,size)
    if(uv)this.panel(x,y,z,w,h,a,white,'label',uv)
    return !!uv
  }
  flat(x,y,z,w,d,a=0,color=white,tile=-1,uv=full){
    const r=quad(x,z,w,d,a)
    this.face(...[3,2,1,0].map(i=>[r[i][0],y,r[i][1]]),color,tile,uv)
  }
  strip(a,b,y,w,color,tile=-1,scale=3){
    const d=length(a,b)
    if(d<.002)return
    this.flat((a[0]+b[0])*.5,y,(a[1]+b[1])*.5,d,w,-atan2(b[1]-a[1],b[0]-a[0]),color,tile,[0,0,d/scale,w/scale])
  }
  // Static prisms are y-centred; the other helpers use finished floor.
  box(x,y,z,w,h,d,color,angle=0,tile=-1,scale=4,bottom=false){
    const r=quad(x,z,w,d,angle),base=y-h/2,top=y+h/2
    for(let i=0;i<4;i++){
      const u=(i+1)%4
      this.wall(r[u],r[i],base,h,color,tile,[0,0,(i%2?d:w)/scale,h/scale],h>1?.84:1)
    }
    const p=(j,y)=>[r[j][0],y,r[j][1]]
    const uv=[0,0,w/scale,d/scale]
    this.face(p(3,top),p(2,top),p(1,top),p(0,top),color,tile,uv)
    if(bottom)this.face(p(0,base),p(1,base),p(2,base),p(3,base),color,tile,uv)
  }
  rail(a,b,y,height,width,color,tile=-1,bottom=false){
    const d=length(a,b)
    if(d<.003)return
    this.box((a[0]+b[0])/2,y,(a[1]+b[1])/2,d,height,width,color,-atan2(b[1]-a[1],b[0]-a[0]),tile,4,bottom)
  }
  surface(rings,y,color=white,tile=-1,sx=5,sz=sx,origin=this.surfaceOrigin||[0,0]){
    const buf=this.buffer(tile),i=buf.p.length/3,tone=rgb(color)
    const coords=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z)))
    const faces=T.ShapeUtils.triangulateShape(coords[0],coords.slice(1))
    for(const ring of coords)for(const {x,y:z} of ring)
      buf.vertex(x,y,z,tone,tile,(x-origin[0])/sx,(origin[1]-z)/sz)
    for(const [a,b,c] of faces)buf.idx.push(i+a,i+c,i+b)
  }
  extrude(r,y,h,color,tile=-1,scale=4,top=color,cap=true){
    loops(r,(a,b)=>this.wall(b,a,y,h,color,tile,[0,0,length(a,b)/scale,h/scale],.8))
    if(cap)this.surface([r],y+h,top,tile,scale)
  }
  post(x,y,z,h,r,color,n=8,R=r,cap=true){
    for(let j=0;j<n;j++){
      const a=j*tau/n,b=(j+1)*tau/n
      const u=[x+r*cos(a),y,z+r*sin(a)],v=[x+r*cos(b),y,z+r*sin(b)]
      const w=[x+R*cos(b),y+h,z+R*sin(b)],s=[x+R*cos(a),y+h,z+R*sin(a)]
      this.face(v,u,s,R>0?w:null,color)
      if(cap && R>0)this.face(s,[x,y+h,z],w,null,color)
    }
  }
  link(a,b,r,color,n=5){
    const A=new T.Vector3(...a),B=new T.Vector3(...b)
    const axis=B.clone().sub(A).normalize()
    const right=axis.clone().cross(Math.abs(axis.y)<.8?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize().multiplyScalar(r)
    const up=axis.clone().cross(right)
    const edge=(p,j)=>p.clone().addScaledVector(right,cos(j*tau/n)).addScaledVector(up,sin(j*tau/n)).toArray()
    for(let j=0;j<n;j++)this.face(edge(A,j),edge(A,j+1),edge(B,j+1),edge(B,j),color)
  }
  // Record subranges without splitting a batch or copying vertex data.
  // The impact solver only saves the original positions on first contact.
  mark(){
    const before=new Map()
    for(const buf of this.bins.values())before.set(buf,buf.p.length)
    return ()=>{
      const parts=[]
      for(const buf of this.bins.values()){
        const start=before.get(buf)||0
        if(buf.p.length===start)continue
        const part={offset:start/3,length:buf.p.length-start}
        ;(buf.contacts??=[]).push(part)
        parts.push(part)
      }
      return parts
    }
  }
  finish(parent,name,cast=true,receive=true,limit=0){
    for(const [key,buf] of this.bins){
      if(!buf.idx.length)continue
      const m=buf.finish(this.materials[key])
      if(buf.contacts)for(const q of buf.contacts)q.attr=m.geometry.attributes.position
      m.name=(this.materials.city||'Stockholm')+' · '+name
      m.castShadow=cast&&key==='ink'
      m.receiveShadow=receive&&key==='ink'
      if(limit)m.userData.range=limit
      if(key==='glass'){m.renderOrder=3;m.userData.windowPane=true}
      if(key==='label')m.renderOrder=1
      parent.add(m)
    }
    this.bins.clear()
  }
}
export function trim(b,r,y,w,h,color,tile=M.solid){
  loops(r,(a,c)=>b.rail(a,c,y,h,w,color,tile))
}
