// City actions operate in game metres. Bake the same furniture into a
// single world-space batch per material, with a removable vertex range
// per prop for the native focus outline, split bench and pane helpers.
import * as T from 'three'
import {Batch,from} from '../stockholm/geometry.js'
import {stopFurniture} from '../malmo/hallplats.js'
import {A} from '../malmo/materials.js'
import {bench} from '../malmo/furniture.js'
import {tree} from '../malmo/lund.js'
import {paneState} from '../glass.js'
import {installed,cityProps,streetBox,touches} from './contract.js'
import {local} from './site.js'
import {locality} from './locality.js'
import {removable} from './displacement.js'
import {elevation} from '../malmo/detail.js'
import {busStop,streetLamp,signal,produceTable} from './street-details.js'
const {abs,cos,sin,PI}=Math

// The stop and seat are the same Malmö models. Do not invent a real
// route, stop name or departures for a shelter placed by a builder.
function draw(b,kind,i,site){
  if(kind==='signal')return signal(b,locality(site).streets)
  if(kind==='produce')return produceTable(b,elevation(b,[-1.09,0],[1.09,0]),2.18,0,i)
  if(kind==='shelter')return stopFurniture(b,busStop(site))
  if(kind==='fence'){
    for(const x of [-1.23,1.23])b.post(x,0,0,1.08,.063,0x293d3c,6)
    for(const y of [.15,.965])b.box(0,y,0,2.5,.061,.079,0x465854,0,A.cast)
    for(let j=-6;j<=6;j++)b.box(j*.175,.56,0,.026,.81,.032,0x394b48)
    return
  }
  if(kind==='umbrella'){
    b.post(0,0,0,.11,.26,0x5d5c59,10)
    b.post(0,.1,0,2.63,.036,0x746047,7)
    const rim=j=>[cos(j*PI/6)*1.21,2.26,sin(j*PI/6)*1.21]
    for(let j=0;j<12;j++){
      const a=rim(j),d=rim(j+1),tint=j%2?0xede4c9:0x9a3931
      b.face([0,2.735,0],d,a,null,tint)
      b.face(a,d,[d[0],2.14,d[2]],[a[0],2.14,a[2]],tint)
      b.link([0,2.677,0],a,.011,0x604e3c,4)
    }
    return
  }
  if(kind==='bench')return bench(b,0,0,0,i%3===0?0x876142:0x366351)
  if(kind==='tree')return tree(b,{x:0,z:0,h:5.46+(i%4)*.39,i:i+5,garden:true},true)
  if(kind==='lamp')return streetLamp(b,locality(site).streets)
  if(kind==='bollard'){
    b.post(0,0,0,.44,.137,0x354344,12,.11)
    b.post(0,.44,0,.047,.114,0xe7e1d7,12)
    b.post(0,.487,0,.066,.135,0x293637,12,.124)
  }else if(kind==='sign'||kind==='directory'){
    b.post(0,0,0,2.1,.048,0x637773,7)
    b.box(0,1.66,0,.76,.66,.126,0x283739)
    b.box(0,1.66,0,.715,.614,.13,0xe0e2d4)
    for(const d of [1,-1]){
      b.box(0,1.66,d*.067,.64,.542,.007,0x336887)
      b.box(0,1.674,d*.073,.067,.187,.007,0xeeecdd)
      b.box(0,1.816,d*.073,.071,.061,.007,0xeeecdd)
      b.box(0,1.57,d*.073,.146,.039,.007,0xeeecdd)
    }
  }else if(kind==='glass'){
    b.box(0,1.09,0,1.56,2.18,.047,0xbbd8e2,0,'glass')
    for(const y of [.12,1.18,2.14])b.box(0,y,0,1.56,.032,.054,0x819297)
  }
}
function bindRail(b,a,blocks,site,group,world){
  b.rail=true
  b.railShape={ring:a.ring.map(([x,z])=>world(x,z)),holes:[]}
  // Only this collider can be omitted from a vault's clearance sweep.
  b.railBlock=a
  b.railClear=(x,z,y,r,head)=>{
    if(!group.visible||!group.parent||a.broken)return false
    const [u,v]=local(site.game,[x,z])
    return !blocks.some(q=>q!==a&&!(q.h<y+.12||q.base>head)&&touches(q,u,v,r))
  }
}
export const livingTree=(o,pkg)=>o.mesh==='br/tree@1'&&pkg.street.version===3
export function furniture(pkg,site,group,blocks,mats,world){
  const built=new Batch(mats),items=[],root=new T.Group()
  const angle=group.rotation.y
  let index=0
  for(const o of pkg.objects){
    if(!Object.hasOwn(cityProps,o.mesh)&&!livingTree(o,pkg))continue
    const a=streetBox(o),[x,z]=world(o.x,o.z),yaw=angle+o.turn*PI/180
    const [w,d]=installed[o.mesh],kind=o.mesh.split('/')[1].split('@')[0]
    const b={creatorId:o.id,kind,x,z,w:w*abs(cos(yaw))+d*abs(sin(yaw)),d:d*abs(cos(yaw))+w*abs(sin(yaw)),h:a.h}
    Object.defineProperty(b,'broken',{enumerable:true,get:()=>!!a.broken,set:v=>{a.broken=v}})
    if(kind==='bench'||kind==='shelter')b.seat=yaw
    if(kind==='fence')bindRail(b,a,blocks,site,group,world)
    if(kind==='umbrella')b.fold=folded=>{
      // Stay in the shared vertex batch. Do not allocate a mesh per toggle.
      for(const q of b.parts){
        const {src,offset,attr}=q
        for(let i=0;i<src.length;i+=3){
          const X=src[i],Y=src[i+1],Z=src[i+2]
          if(Y<2.1||Math.hypot(X-b.x,Z-b.z)<.2)continue
          attr.setXYZ(offset+i/3,folded?b.x+(X-b.x)*.13:X,folded?Y-.62:Y,folded?b.z+(Z-b.z)*.13:Z)
        }
        attr.needsUpdate=true
      }
      b.folded=folded
      b.releaseMask?.();b.releaseMask=null
    }
    if(kind==='tree')b.tree=true
    if(kind==='signal')b.post=true
    if(kind==='produce')b.produce={yaw,w,d}
    if(kind==='sign')Object.assign(b,{faceYaw:yaw,signY:1.66,inkWidth:.665,inkHeight:.56,inkOffset:.078})
    const parts=[],single=new Batch(mats)
    draw(single,kind,index++,site)
    for(const [key,buf] of single.bins){
      if(!buf.idx.length)continue
      const dest=built.buffer(key),offset=dest.p.length/3,src=new Float32Array(buf.p.length)
      for(let j=0;j<src.length;j+=3){
        const [u,v]=from(o.x,o.z,yaw-angle,buf.p[j],buf.p[j+2])
        const [p,q]=world(u,v)
        src[j]=p;src[j+1]=buf.p[j+1];src[j+2]=q
        dest.p.push(p,src[j+1],q)
      }
      for(const field of ['c','uv','tile'])for(const val of buf[field])dest[field].push(val)
      for(const k of buf.idx)dest.idx.push(k+offset)
      parts.push({src,offset,key,indices:buf.idx})
    }
    if(kind==='glass')b.pane=parts
    else b.parts=parts
    b.canStand=(u,v)=>{
      const [x,z]=local(site.game,[u,v]),[l,t,r,d]=site.bounds
      return x>l+.32&&z>t+.32&&x<r-.32&&z<d-.32&&!blocks.some(other=>touches(other,x,z,.315))
    }
    b.reachable=p=>{
      if(!group.visible||Math.abs(p.level||0)>.44||b.broken||b.taken)return false
      const [px,pz]=local(site.game,[p.x,p.z])
      const steps=Math.ceil(Math.hypot(px-o.x,pz-o.z)/.12)
      for(let i=1;i<=steps;i++){
        const f=i/steps,u=px+(o.x-px)*f,v=pz+(o.z-pz)*f
        if(blocks.some(other=>other!==a&&touches(other,u,v,.285)))return false
      }
      return true
    }
    removable(a,{parts,kind,x,z})
    items.push(b);blocks.push(a)
  }
  if(!items.length)return items
  // The parent carries the claim transform. The native parts above and
  // their focus masks are already in world space, including rotated joins.
  group.updateMatrix()
  root.matrix.copy(group.matrix).invert()
  root.matrixAutoUpdate=false
  group.add(root)
  const keys=[...built.bins.keys()]
  built.finish(root,'City objects')
  for(const b of items){
    for(const part of b.parts||b.pane)part.attr=root.children[keys.indexOf(part.key)].geometry.attributes.position
  }
  return items
}
// Reconstruct the selected object's mask lazily just like a native
// street target. Indexed and primitive custom details both expand to
// contiguous triangles in the local batch.
export function customTarget(site,group,blocks,world,a,kind,o,box,part){
  const [x,z]=world(a.x,a.z),yaw=group.rotation.y+o.turn*PI/180
  const b={x,z,h:a.h,w:a.w,d:a.d,creatorId:o.id,kind,get broken(){return !!a.broken},
    reachable(p){
      if(!group.visible||Math.abs(p.level||0)>.44||a.broken)return false
      const [u,v]=local(site.game,[p.x,p.z])
      const n=Math.ceil(Math.hypot(a.x-u,a.z-v)/.15)
      for(let i=0;i<n;i++)if(blocks.some(block=>block!==a&&touches(block,u+(a.x-u)*i/n,v+(a.z-v)*i/n,.25)))return false
      return true
    },
    maskParts(){
      const data=part.attr.array,start=part.offset*3
      const src=new Float32Array(part.length),indices=[]
      for(let j=0;j<part.length;j+=3){
        const [e,s]=world(data[start+j],data[start+j+2])
        src[j]=e;src[j+1]=data[start+j+1];src[j+2]=s;indices.push(j/3)
      }
      return [{src,indices}]
    }}
  if(kind==='produce')b.produce={yaw,w:box.width,d:box.depth}
  if(kind==='tree')b.tree=true
  if(kind==='rail')bindRail(b,a,blocks,site,group,world)
  return b
}
export function resetFurniture(items){
  for(const b of items){
    if(b.pane&&b.broken)paneState(b,false)
    if(b.folded)b.fold(false)
    if(b.produce)b.restock=0
  }
}
