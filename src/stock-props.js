import * as T from 'three'
import details from '../studio/neptunigatan/details.json' with {type:'json'}

// The bundled compiler emits non-indexed, material-batched triangles.
// Retain a separate vertex span per sign, rail and set of signal lamps.
// These offsets are specific to the shipped package, never guest uploads.
export function stockProps(root){
 const streams=new Map(),offsets=new Map()
 root.traverse(o=>{
   if(o.isMesh&&o.name.startsWith('Package · '))streams.set(o.name.slice(10),o.geometry.attributes.position)
 })
 const rows=[]
 function range(key,n,x,z){
   const attr=streams.get(key),offset=offsets.get(key)||0
   if(!attr||offset+n>attr.count)return
   for(let i=offset;i<offset+n;i++){
     if(Math.hypot(attr.getX(i)-x,attr.getZ(i)-z)>2.1)return
   }
   offsets.set(key,offset+n)
   return {attr,offset,indices:Uint32Array.from({length:n},(_,i)=>i),src:attr.array.slice(offset*3,(offset+n)*3)}
 }
 const lengths={sign:72,crossing:399,cycle:1188,rail:396,signal:924,panel1:144}
 for(const o of [{at:details.assets[0].at,kind:'sign',height:1.88},...details.objects]){
   const [x,z]=o.at,parts=[range('solid',lengths[o.kind],x,z)]
   if(o.kind==='signal'){
     for(const key of ['halt','walk','stoplamp','waitlamp','golamp'])
       parts.push(range(key,key==='walk'||key==='halt'?168:54,x,z))
   }
   if(o.kind==='panel1')parts.push(range('tile1',6,x,z))
   if(parts.some(a=>!a||!a.src.length))return []
   const rail=o.kind==='rail',a=(o.yaw||0)*Math.PI/180
   rows.push({x,z,w:rail?Math.max(.16,o.width*Math.abs(Math.cos(a))):.18,
     d:rail?Math.max(.16,o.width*Math.abs(Math.sin(a))):.18,h:o.height,
     kind:rail?'fence':o.kind==='signal'?'lamp':'sign',parts,stockProp:true,rail:rail?1:0,faceYaw:a,signY:o.height-.32})
 }
 signalTrim(root,rows)
 return rows
}

// Retain the shipped crossing layout and its live lamp/push-button channels.
// The projecting cowls and cycle plates share one opaque draw across the street.
function signalTrim(root,rows){
 const xyz=[],rgb=[],ranges=[],tint=new T.Color()
 let n=0
 for(const b of rows){
   if(b.kind!=='lamp')continue
   const c=Math.cos(b.faceYaw),s=Math.sin(b.faceYaw),offset=xyz.length/3
   function quad(color,...points){
     tint.setHex(color)
     for(const i of [0,1,2,2,3,0]){
       const [x,y,z]=points[i]
       xyz.push(b.x-s*x+c*z,y,b.z-c*x-s*z)
       rgb.push(tint.r,tint.g,tint.b)
     }
   }
   for(let j=0;j<3;j++){
     const y=b.h-.19-.27*j
     const edge=(t,z)=>[.125*Math.cos(t),y+.122*Math.sin(t),z]
     for(let i=0;i<14;i++){
       const lo=(i-1)*Math.PI/12,hi=i*Math.PI/12
       quad(0x26373e,edge(lo,.166),edge(hi,.166),edge(hi,.31),edge(lo,.31))
     }
   }
   if(n++%2===0){
     const y=b.h+.113
     for(const z of [.018,.169]){
       quad(z>.1?0x125a99:0x34454d,[-.134,y-.124,z],[.134,y-.124,z],[.134,y+.124,z],[-.134,y+.124,z])
     }
     for(const a of [-1,1])quad(0x2d3e48,[a*.134,y-.124,.018],[a*.134,y+.124,.018],[a*.134,y+.124,.169],[a*.134,y-.124,.169])
     quad(0x485562,[-.134,y+.124,.018],[.134,y+.124,.018],[.134,y+.124,.169],[-.134,y+.124,.169])
     function stroke(x,h,u,v){
       const r=.005/Math.hypot(u-x,v-h),dx=(v-h)*r,dy=(x-u)*r
       quad(0xfafafa,[x-dx,y+h-dy,.172],[x+dx,y+h+dy,.172],[u+dx,y+v+dy,.172],[u-dx,y+v-dy,.172])
     }
     for(const x of [-.062,.062])for(let i=0;i<16;i++){
       const point=t=>[x+.04*Math.cos(t),-.024+.04*Math.sin(t)]
       stroke(...point(i*Math.PI/8),...point((i+1)*Math.PI/8))
     }
     const frame=[[-.062,-.024],[-.03,.04],[0,-.024],[-.062,-.024],[-.027,.023],[.042,.023],[0,-.024],[.042,.023],[.062,-.024],[.03,.058],[.057,.058]]
     for(let i=1;i<frame.length;i++)stroke(...frame[i-1],...frame[i])
     stroke(-.046,.04,-.015,.04)
   }
   ranges.push({b,offset,count:xyz.length/3-offset})
 }
 if(!xyz.length)return
 const g=new T.BufferGeometry(),attr=new T.Float32BufferAttribute(xyz,3)
 g.setAttribute('position',attr)
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 mesh.name='Signal hoods and cycle plates'
 root.add(mesh)
 for(const {b,offset,count} of ranges)b.parts.push({attr,offset,fixture:true,
    indices:Uint32Array.from({length:count},(_,i)=>i),src:attr.array.slice(offset*3,(offset+count)*3)})
}
