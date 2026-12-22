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
    windows.push({mid,n,lip,point,searchMask:{geometry},broken:false,time:0})
  }
  return windows
}

// Six panes match the original painted sash. Keep the star inside one
// pane and leave the timber rails, collision and source mesh untouched.
function motif(p,crack){
  const points=[]
  function quad(a,b,c,d){points.push(a,b,c,a,c,d)}
  if(crack){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4+.14,r=i%2?.13:.17
      const x=Math.cos(a),y=.6*Math.sin(a)
      const left=p(.282-y*.046,.5+x*.009),right=p(.282+y*.046,.5-x*.009)
      const kink=p(.282+x*.074+y*.06,.5+y*.074-x*.013)
      const bend=p(.282+x*.074+y*.06+.012*y,.5+y*.074-x*.021)
      const tip=p(.282+x*r,.5+y*r)
      quad(left,right,bend,kink)
      points.push(kink,bend,tip)
    }
  }else{
    for(const x of [.07,.54])for(const y of [.05,.36,.68])
      quad(p(x,y),p(x+.39,y),p(x+.39,y+.265),p(x,y+.265))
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
      p.star=motif(p.point,true)
      p.glow=motif(p.point,false)
      p.fx=new Mesh(p.glow,new MeshBasicMaterial({side:DoubleSide,transparent:true,depthWrite:false}))
      p.fx.name='Window response'
      house.parent.add(p.fx)
    }
    p.broken=single&&(p.broken||equipped==='bat')
    p.time=p.duration=single?.45:1.55
    p.fx.geometry=p.broken?p.star:p.glow
    p.fx.material.color.setHex(p.broken?0xeaffff:single?0xc1ebff:0xffb44e)
    p.fx.visible=true
    p.fx.material.opacity=p.broken?1:.62
    return repair?'Window repaired':!single?'A light comes on':p.broken?
      (equipped==='bat'?'Crack!':'Rattle!'):'Knock, knock!'
  }
  function update(dt){
    for(const p of panes)if(p.time>0){
      p.time=Math.max(0,p.time-dt)
      const t=p.time/p.duration
      p.fx.visible=p.broken||t>0
      p.fx.material.opacity=p.broken?.88+.12*t:t*(.46+.23*Math.cos(t*12))
    }
  }
  function reset(){
    active=lastCamera=null
    for(const p of panes){
      p.broken=false;p.time=0
      if(p.fx)p.fx.visible=false
    }
  }
  return {focus,act,update,reset}
}
