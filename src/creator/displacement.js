// Only trusted renderer-created records enter the contact callback.
// Validation, spawn, camera, pedestrian, route and placement probes have
// no impulse. A vehicle can clear only the object its body actually hits.
import * as T from 'three'
const {min,sin,cos,hypot}=Math

export function propContact(block,impact){
  return !!(block.debris&&typeof impact==='function'&&impact(block.debris))
}

// Preserve the resting world as one batch. Keep spans, not a second set
// of vertices per object. A copy is needed only for a real hit and reset.
// The copy is scoped to the streamed asset. It dies on ordinary unload.
export function removable(a,{kind,parts,root,owner,angle=0,x=a.x,z=a.z}){
  const body={kind,parts,root,owner,angle,x,z,a}
  Object.defineProperty(a,'debris',{value:body})
  return body
}
const axis=new T.Vector3()
function frame(q,k){
  const {root,x,z,dx,dz,vx,vz}=q
  const travel=k*(2-k),y=q.lift*k*(1-k),turn=q.roll*k
  // Settle out of the physical world. Never leave a full upright mesh
  // beside an already cleared collider. Keep masonry untouched.
  const size=min(1,(1-k)*5),tx=x+dx*travel,tz=z+dz*travel
  if(root){
    root.position.set(tx,y,tz)
    root.quaternion.setFromAxisAngle(axis.set(vz,0,-vx),turn).multiply(q.pose)
    root.scale.copy(q.scale).multiplyScalar(size)
    root.visible=k<1
    return
  }
  const c=cos(turn),s=sin(turn)
  for(const {attr,offset,src} of q.saved){
    const start=offset*3,p=attr.array
    for(let i=0;i<src.length;i+=3){
      const u=src[i]-x,v=src[i+2]-z,h=src[i+1]
      const f=u*vx+v*vz,shift=f*(c-1)+h*s
      p[start+i]=tx+size*(u+vx*shift)
      p[start+i+1]=y+size*(h*c-f*s)
      p[start+i+2]=tz+size*(v+vz*shift)
    }
    attr.addUpdateRange?.(start,src.length)
    attr.needsUpdate=true
  }
}
function restore(q){
  if(!q?.hit)return
  q.hit=false
  q.a.broken=false
  if(q.root){
    q.root.position.copy(q.position);q.root.quaternion.copy(q.pose)
    q.root.scale.copy(q.scale);q.root.visible=true
  }else for(const {attr,src,offset} of q.saved){
    attr.array.set(src,offset*3)
    attr.addUpdateRange?.(offset*3,src.length)
    attr.needsUpdate=true
  }
  if(q.owner&&q.owner.broken===q.disabled)q.owner.broken=null
  q.saved=null
}
export function resetStruck(blocks){
  for(const a of blocks)if(a.debris?.hit)restore(a.debris)
}
export function movingFixtures(){
  const flying=[]
  function strike(q,vx,vz){
    if(q.hit||q.a.broken||!Number.isFinite(vx+vz)||hypot(vx,vz)<.001)return false
    if(q.root){
      q.position=q.root.position.clone();q.pose=q.root.quaternion.clone();q.scale=q.root.scale.clone()
      if(q.owner){
        q.owner.ink?.reset()
        q.disabled=q.owner.broken={update(){},reset:()=>restore(q)}
      }
    }else{
      if(!q.parts?.length||q.parts.some(p=>!p.attr))return false
      q.saved=q.parts.map(({attr,offset,src,length})=>({attr,offset,
        src:attr.array.slice(3*offset,3*offset+(length??src.length))}))
    }
    const pending=flying.indexOf(q)
    if(pending!==-1)flying.splice(pending,1)
    if(flying.length>=14){
      const old=flying.shift()
      if(old.hit)frame(old,1)
    }
    const speed=hypot(vx,vz),c=cos(q.angle),s=sin(q.angle)
    const x=(c*vx-s*vz)/speed,z=(s*vx+c*vz)/speed
    const sign=sin(q.x*37+q.z*83)<0?1:-1
    const span=min(6,2.1+.17*speed)
    q.vx=x*.6+z*.8*sign;q.vz=z*.6-x*.8*sign
    q.dx=q.vx*span;q.dz=q.vz*span
    const tall=q.a.h>2.4
    q.roll=tall?1.7:2.1+min(3,speed*.094)
    q.lift=min(tall?3.6:6.1,2.7+speed*.15)
    q.time=0;q.hit=true;q.a.broken=true
    flying.push(q)
    return true
  }
  return {strike,get count(){return flying.length},
    step(dt){
      for(let i=flying.length-1;i>=0;i--){
        const q=flying[i]
        if(q.hit)frame(q,min(1,(q.time+=dt)/.91))
        if(!q.hit||q.time>=.91)flying.splice(i,1)
      }
    },
    reset(){for(const q of flying)restore(q);flying.length=0}}
}
