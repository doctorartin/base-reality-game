import * as T from 'three'
import {localEntrance} from './entrances.js'

// Older kits described one official entrance even when the artwork had
// several ground-floor door leaves, handles and separate call buttons.
// Recover those bays in package coordinates before applying the city transform.
export function registerDoors(scene,art,rings){
  const doors=scene.userData.entrances??=[]
  for(const d of doors)d.packageDoor=true
  if(!art)return
  const edges=[]
  for(const ring of rings){
    const sign=T.ShapeUtils.isClockWise(ring.map(q=>new T.Vector2(...q)))?1:-1
    ring.forEach(([x,z],i)=>{
      const [a,b]=ring[(i+1)%ring.length],l=Math.hypot(a-x,b-z)
      if(l<.5)return
      const u=(a-x)/l,v=(b-z)/l
      edges.push({x,z,u,v,l,nx:-v*sign,nz:u*sign})
    })
  }
  function edgeAt(x,z,limit){
    let best
    for(const e of edges){
      const dx=x-e.x,dz=z-e.z
      const t=dx*e.u+dz*e.v,d=dx*e.nx+dz*e.nz
      if(t<-.2||t>e.l+.2||d<-.5||Math.abs(d)>limit)continue
      best={e,t,d};limit=Math.abs(d)
    }
    return best
  }
  function add(edge,w,h){
    const {e,t,d}=edge
    const x=e.x+e.u*t+e.nx*Math.max(.1,d),z=e.z+e.v*t+e.nz*Math.max(.1,d)
    const prior=doors.find(o=>Math.hypot(x-o.x,z-o.z)<Math.max(.63,(o.width+w)*.35)&&o.nx*e.nx+o.nz*e.nz>.68)
    if(prior){prior.width=Math.max(prior.width,w);return prior}
    if(doors.length>=96)return
    localEntrance(scene,'',x,z,e.nx,e.nz,w,h,.58)
    return doors.at(-1)
  }
  const buttons=[]
  art.updateWorldMatrix(true,true)
  const pts=Array.from({length:3},()=>new T.Vector3())
  art.traverse(m=>{
    if(!m.isMesh)return
    const rule=m.userData.rule
    if(rule){
      if(/door|entrance|intercom|bell|buzzer|knocker|keypad|button|lobby|call panel|porttelefon|knapp|dörr|entré|ringklocka/i.test(rule.name)&&rule.tap!=='request')
        buttons.push(m)
      return
    }
    const p=m.geometry.attributes.position
    for(let i=0;i<p.count;i+=3){
      const [a,b,c]=pts
      for(let j=0;j<3;j++)pts[j].fromBufferAttribute(p,i+j).applyMatrix4(m.matrixWorld)
      const low=Math.min(a.y,b.y,c.y),top=Math.max(a.y,b.y,c.y)
      if(low>.095||top<1.6||top>4.7)continue
      const pair=Math.abs(a.y-b.y)<.02?[a,b]:Math.abs(b.y-c.y)<.02?[b,c]:Math.abs(c.y-a.y)<.02?[c,a]:null
      if(!pair)continue
      const [u,v]=pair,w=u.distanceTo(v)
      if(w<.58||w>5)continue
      const edge=edgeAt((u.x+v.x)/2,(u.z+v.z)/2,.75)
      if(!edge||Math.abs((u.x-v.x)*edge.e.nx+(u.z-v.z)*edge.e.nz)>.055)continue
      add(edge,w,top)
    }
  })
  for(const m of buttons){
    const p=m.getWorldPosition(new T.Vector3())
    if(p.y>2.65)continue
    let door=doors.filter(d=>Math.hypot(d.x-p.x,d.z-p.z)<d.width/2+1.06)
      .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
    if(!door){
      const edge=edgeAt(p.x,p.z,1.3)
      if(edge)door=add(edge,1.9,2.52)
    }
    if(door){
      door.width=Math.max(door.width,Math.hypot(door.x-p.x,door.z-p.z)*2+.22)
      m.userData.entrancePanel=true
    }
  }
  for(const d of doors){d.packageDoor=true;d.lip=Math.max(d.lip,.68)}
}
