// City actions operate in game metres. Bake the same furniture into a
// single world-space batch per material, with a removable vertex range
// per prop for the native focus outline, split bench and pane helpers.
import * as T from 'three'
import {Batch,from} from '../stockholm/geometry.js'
import {bench} from '../malmo/furniture.js'
import {tree} from '../malmo/lund.js'
import {paneState} from '../glass.js'
import {cityProps,streetBox,touches} from './contract.js'
import {local} from './site.js'
const {abs,cos,sin,PI}=Math

function draw(b,kind,i){
  if(kind==='bench')return bench(b,0,0,0,i%3===0?0x876142:0x366351)
  if(kind==='tree')return tree(b,{x:0,z:0,h:5.46+(i%4)*.39,i:i+5,garden:true},true)
  if(kind==='lamp'){
    b.post(0,.006,0,.64,.124,0x525552,7,.098)
    b.post(0,.65,0,4.165,.081,0x777e80,7,.047)
    b.link([0,4.71,0],[0,4.9,.78],.048,0x72777b,6)
    b.box(0,4.87,.78,.3,.128,.669,0x55595b)
    b.box(0,4.792,.78,.246,.054,.538,0xebe9d8)
  }else if(kind==='bollard'){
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
export function furniture(pkg,site,group,blocks,mats,world){
  const built=new Batch(mats),items=[],root=new T.Group()
  const angle=group.rotation.y
  let index=0
  for(const o of pkg.objects){
    if(!Object.hasOwn(cityProps,o.mesh))continue
    const a=streetBox(o),[x,z]=world(o.x,o.z),yaw=angle+o.turn*PI/180
    const [w,d]=cityProps[o.mesh],kind=o.mesh.split('/')[1].split('@')[0]
    const b={creatorId:o.id,kind,x,z,w:w*abs(cos(yaw))+d*abs(sin(yaw)),d:d*abs(cos(yaw))+w*abs(sin(yaw)),h:a.h}
    Object.defineProperty(b,'broken',{enumerable:true,get:()=>!!a.broken,set:v=>{a.broken=v}})
    if(kind==='bench')b.seat=yaw
    if(kind==='tree')b.tree=true
    if(kind==='sign')Object.assign(b,{faceYaw:yaw,signY:1.66,inkWidth:.665,inkHeight:.56,inkOffset:.078})
    const parts=[],single=new Batch(mats)
    draw(single,kind,index++)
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
      if(key!=='leaf')parts.push({src,offset,key,indices:buf.idx})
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
export function resetFurniture(items){
  for(const b of items)if(b.pane&&b.broken)paneState(b,false)
}
