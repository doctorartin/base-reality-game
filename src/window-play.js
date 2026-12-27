import {BufferGeometry,DoubleSide,Mesh,MeshBasicMaterial,Vector3} from 'three'
import {detailUV} from './exterior-finishes.js'
import {unobstructed} from './motion.js'

// Inspect the actual bundled inset quads, including the orientation of the
// atlas. Doors, reveals, neighboring elevations and user shells don't qualify.
const glassTiles=['amber','linen'].map(name=>detailUV(name)[0][0])
export function hitJoineryPane(hit){
  if(hit.object.name!=='joinery')return false
  const uv=hit.object.geometry.attributes.uv,i=4*Math.floor(hit.face.a/4)
  if(!uv||i+3>=uv.count||uv.getY(i)<.5)return false
  const u=Math.min(uv.getX(i),uv.getX(i+1))
  return glassTiles.some(tile=>Math.abs(u-tile)<.0001)
}
function panesOf(mesh){
  const {position,normal,uv}=mesh.geometry.attributes
  const windows=[]
  for(let i=0;i<position.count;i+=4){
    const u=Math.min(uv.getX(i),uv.getX(i+1))
    if(!glassTiles.some(tile=>Math.abs(u-tile)<.0001)||uv.getY(i)<.5)continue
    const a=new Vector3().fromBufferAttribute(position,i)
    const across=new Vector3().fromBufferAttribute(position,i+1).sub(a)
    const up=new Vector3().fromBufferAttribute(position,i+3).sub(a)
    const n=new Vector3().fromBufferAttribute(normal,i)
    const point=(u,v)=>a.clone().addScaledVector(across,u).addScaledVector(up,v).addScaledVector(n,.005)
    const mid=point(.5,.5)
    // The glass is recessed 9 cm behind the wall, whose collision is a
    // conservative staircase. Test both rays just outside that lip.
    const lip=mid.clone().addScaledVector(n,.31)
    const geometry=new BufferGeometry().setFromPoints([point(0,0),point(1,0),point(1,1),point(0,1)])
    geometry.setIndex([0,1,2,0,2,3])
    windows.push({mid,n,lip,point,position,i,searchMask:{geometry},broken:false,time:0})
  }
  return windows
}

// The sash and the reveals have disjoint vertices. Remove only the
// selected glass quad and keep its mask available for the repair action.
function paneState(p,broken){
  if(p.broken===broken)return
  const {position,i}=p
  if(broken){
    p.original=position.array.slice(i*3,i*3+12)
    for(let j=1;j<4;j++)position.copyAt(i+j,position,i)
  }else{
    position.array.set(p.original,i*3)
    p.original=null
  }
  position.addUpdateRange(i*3,12)
  position.needsUpdate=true
  p.broken=broken
}
function light(p){
  const points=[]
  for(const x of [.07,.54])for(const y of [.05,.36,.68]){
    const a=p(x,y),b=p(x+.39,y),c=p(x+.39,y+.265),d=p(x,y+.265)
    points.push(a,b,c,a,c,d)
  }
  return new BufferGeometry().setFromPoints(points)
}

export function windowPlay(player,outside){
  let active,lastCamera,lastAim,house,panes=[]
  const projected=new Vector3()
  function focus(camera,equipped,aim){
    lastAim=aim
    lastCamera=camera
    const previous=active
    active=null
    // Dormant on the station side. Street assembly is asynchronous.
    if(Math.abs(player.x-479)>10||Math.abs(player.z+284)>10)return null
    if(!house){
      const street=outside.block.children.find(o=>o.userData.localFleet)
      house=street?.getObjectByName('joinery')
      if(!house)return null
      panes=panesOf(house)
    }
    if(!house.visible||!house.parent?.visible||!outside.block.visible)return null
    let best=.31
    for(const p of panes){
      const {mid,n,lip}=p,dx=player.x-mid.x,dz=player.z-mid.z
      if(dx*n.x+dz*n.z<.3||dx*dx+dz*dz>1.8**2)continue
      if((camera.position.x-mid.x)*n.x+(camera.position.z-mid.z)*n.z<=0)continue
      projected.copy(mid).project(camera)
      if(Math.abs(projected.x)>=1||Math.abs(projected.y)>=1||Math.abs(projected.z)>1)continue
      const score=Math.abs((projected.x-(aim?.x||0))/camera.projectionMatrix.elements[0])-(previous===p?.012:0)
      if(score>=best||!unobstructed(player,lip,outside.boxes)||
        !unobstructed(camera.position,lip,outside.boxes,null,mid.y))continue
      best=score;active=p
    }
    return active
  }
  function act(single,equipped){
    const p=active
    if(!p||focus(lastCamera,equipped,lastAim)!==p)return 'Move closer to the window'
    const repair=!single&&p.broken
    if(!p.fx){
      p.fx=new Mesh(light(p.point),new MeshBasicMaterial({side:DoubleSide,transparent:true,depthWrite:false}))
      p.fx.name='Window response'
      house.parent.add(p.fx)
    }
    const crack=equipped==='bat'||equipped==='crowbar'
    paneState(p,single&&(p.broken||crack))
    p.time=p.duration=single?.45:1.55
    p.fx.material.color.setHex(single?0xc1ebff:0xffb44e)
    p.fx.visible=!p.broken
    p.fx.material.opacity=.62
    return repair?'Window repaired':!single?'A light comes on':p.broken?
      (crack?'Crack!':'Rattle!'):'Knock, knock!'
  }
  function update(dt){
    for(const p of panes)if(p.time>0){
      p.time=Math.max(0,p.time-dt)
      const t=p.time/p.duration
      p.fx.visible=!p.broken&&t>0
      p.fx.material.opacity=t*(.46+.23*Math.cos(t*12))
    }
  }
  function reset(){
    active=lastCamera=null
    for(const p of panes){
      paneState(p,false);p.time=0
      if(p.fx)p.fx.visible=false
    }
  }
  return {focus,act,update,reset}
}
