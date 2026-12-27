import * as T from 'three'
import {gearModel} from './gear-art.js'

const {cos,sin,min,max,PI}=Math
const paint=[0xff4b8a,0xffcd38,0x33ebde,0x9752ec,0xf06e20]
const front=new T.Vector3(0,0,1),up=new T.Vector3(0,1,0)

// The whole set of sprays, shards and sparks shares a single bounded draw.
// Contact stickers follow the original actor/prop without modifying its
// material or becoming part of the controller's hit-test geometry.
export function gearEffects(scene){
  const sparks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial({transparent:true,opacity:.83,depthWrite:false}),64)
  const cable=new T.Mesh(new T.CylinderGeometry(.012,.012,1,6),
    new T.MeshBasicMaterial({color:0xd9a331}))
  cable.name='Grapple line'
  const ring=new T.Mesh(new T.TorusGeometry(.224,.036,6,16),new T.MeshPhongMaterial({
    color:0xff8a1b,emissive:0x552412,shininess:23}))
  ring.name='Rappel ring';ring.rotation.x=PI/2;ring.visible=false
  scene.add(ring)
  function post(anchor){
    ring.visible=!!anchor
    if(anchor)ring.position.copy(anchor)
  }
  sparks.frustumCulled=sparks.visible=cable.visible=false
  sparks.name='Water, foam and sparks'
  scene.add(sparks,cable)
  const tmp=new T.Object3D(),color=new T.Color(),origin=new T.Vector3(),v=new T.Vector3()
  const q=new T.Quaternion(),pieces=[],marks=[],arrows=[]
  const ink=new T.CircleGeometry(1,24)
  const points=ink.attributes.position
  for(let i=1;i<points.count;i++){
    const r=i%2?.91+.19*cos(2*i):.65
    points.setXY(i,points.getX(i)*r,points.getY(i)*r)
  }
  let cursor=0,paintIndex=0,arrowIndex=0,spray=null,flare=null
  function burst(pos,tint,r=.055,n=12){
    for(let i=0;i<n;i++){
      const piece=pieces[cursor]??={}
      cursor=(cursor+1)%24
      const angle=i*2.4,speed=1.1+.92*cos(i*3.1)
      Object.assign(piece,{x:pos.x,y:pos.y,z:pos.z,color:tint,t:0,r,
        dx:sin(angle)*speed,dz:cos(angle)*speed,dy:1.04+.391*(i%7)})
    }
  }
  function scatter(b,material){
    burst({x:b.x,z:b.z,y:(b.level||0)+(b.h||.14)/2},
      material==='glass'?0xb3ebe7:material==='wood'?0xd99353:0x9ca8af,.098,18)
  }
  function vend(b){
    const pos={x:b.x+.43*sin(b.yaw),y:b.level+.36,z:b.z+.43*cos(b.yaw)}
    burst(pos,0xffaa44,.044,6)
  }
  function flash(at){
    flare={point:at.clone(),t:0}
  }
  function stream(from,to,water,continuous=false){
    // Re-aim an existing stream without restarting its leading edge.
    if(continuous&&spray?.water===water&&spray.continuous){
      spray.from.copy(from);spray.to.copy(to);spray.until=spray.t+.18
    }else spray={from:from.clone(),to:to.clone(),water,t:0,continuous,until:continuous?.18:.47}
  }
  function sticker(id,point,normal,dir,host,start,actor=null,pin=null){
    if(id!=='paintball'&&id!=='bow')return
    const bow=id==='bow'
    let item
    if(bow){
      if(!arrows[arrowIndex]){
        const mesh=gearModel('arrow')
        scene.add(mesh);arrows.push({mesh})
      }
      item=arrows[arrowIndex++];arrowIndex%=5
      if(item.pin)item.pin.released=true
    }else{
      if(!marks[paintIndex]){
        const mesh=new T.Mesh(ink,new T.MeshBasicMaterial({polygonOffset:true,polygonOffsetFactor:-2,
          polygonOffsetUnits:-2,side:T.DoubleSide,transparent:true,depthWrite:false}))
        mesh.name='Washable colour'
        scene.add(mesh);marks.push({mesh})
      }
      item=marks[paintIndex++];paintIndex%=12
      item.mesh.material.color.setHex(paint[paintIndex%paint.length])
      burst(point,paint[paintIndex%paint.length],.041,7)
    }
    const position=point.clone(),rotation=new T.Quaternion().setFromUnitVectors(front,bow?dir:normal)
    if(!bow)position.addScaledVector(normal,actor?.02:.012)
    else if(actor)position.addScaledVector(dir,.19)
    if(host){
      host.worldToLocal(position)
      rotation.premultiply(host.getWorldQuaternion(q).invert())
    }
    Object.assign(item,{position,rotation,host,actor,pin,test:.35,start:bow&&start?.clone(),
      t:0,ttl:pin||actor&&!bow?Infinity:bow?3.2:11})
  }
  function line(from,to){
    if(!to){cable.visible=false;return}
    v.subVectors(to,from)
    cable.visible=true
    cable.position.lerpVectors(from,to,.5)
    cable.scale.y=v.length()
    cable.quaternion.setFromUnitVectors(up,v.normalize())
  }
  function update(dt,draw=true,nozzle=null){
    let n=0
    function add(x,y,z,r,stretch,c){
      tmp.position.set(x,y,z)
      tmp.rotation.set(n*1.52,n*.47,n*.31)
      tmp.scale.set(r,r*stretch,r*.78)
      tmp.updateMatrix()
      sparks.setMatrixAt(n,tmp.matrix)
      sparks.setColorAt(n++,color.setHex(c))
    }
    if(spray){
      const {from,to,water}=spray
      if(spray.continuous&&nozzle)from.copy(nozzle)
      const t=spray.t+=dt
      // Fill the gap between droplets at full reach with a narrow jet
      // in the same instanced draw. Its tail clears on release.
      if(water){
        const a=max(0,(t-spray.until)/.246),b=min(1,t/.246)
        if(a<b){
          v.subVectors(to,from)
          tmp.position.lerpVectors(from,to,(a+b)*.5)
          tmp.scale.set(.047,v.length()*(b-a)*.53,.047)
          tmp.quaternion.setFromUnitVectors(up,v.normalize())
          tmp.updateMatrix()
          sparks.setMatrixAt(n,tmp.matrix)
          sparks.setColorAt(n++,color.setHex(0xbce8fa))
        }
      }
      for(let j=0;j<40;j++){
        const time=(t-j*.008)%.32
        const f=time/(water?.246:.309)
        if(f<0||f>1||t-time>spray.until)continue
        origin.lerpVectors(from,to,f)
        const a=j*2.4,r=f*(water?.127:.442)*(.8+.24*cos(j))
        add(origin.x+sin(a)*r,origin.y+(water?.056:0)*sin(PI*f)+cos(a)*r,origin.z+r*cos(j*2.18),
          (water?.066:.077)+f*(water?.073:.18),water?1.52:1,water?j%3?0x79cbff:0xbce8fa:0xf6f5dd)
      }
      if(t>spray.until+.32)spray=null
    }
    if(flare){
      const {x,y,z}=flare.point
      const scale=max(0,1-flare.t/.09)
      if(n<40)add(x,y,z,.114*scale,1.52,0xffcb50)
      if((flare.t+=dt)>.09)flare=null
    }
    for(const o of pieces){
      if(o.t>.67)continue
      const t=o.t+=dt
      add(o.x+t*o.dx,o.y+t*o.dy-5.8*t*t,o.z+t*o.dz,o.r*max(0,1-t/.67),.39,o.color)
    }
    sparks.visible=draw&&n>0
    sparks.count=n
    if(n)sparks.instanceMatrix.needsUpdate=sparks.instanceColor.needsUpdate=true
    function advance(a){
      const {mesh,host,actor,pin}=a
      if(a.t>=a.ttl)return
      const t=a.t+=dt
      if(pin&&!pin.released&&t>=a.test){
        a.test=t+.5
        if(!pin.solid())pin.released=true
      }
      if(pin?.released&&a.ttl===Infinity)a.ttl=t+2
      const ttl=a.ttl
      if(t>=ttl||host&&!host.parent||actor&&!actor.g.parent||
         pin&&(actor.action!=='fall'||actor.playImpact?.pin!==pin&&actor.ragdoll?.pin!==pin)){
        if(pin)pin.released=true
        mesh.visible=false;a.t=ttl;a.host=a.actor=a.pin=null;return
      }
      mesh.visible=draw&&(!actor||actor.g.visible)&&(!host||host.visible)
      if(!mesh.visible)return
      mesh.position.copy(a.position)
      mesh.quaternion.copy(a.rotation)
      if(pin&&!pin.released){
        mesh.position.lerpVectors(pin.at,pin.point,pin.progress)
        mesh.quaternion.setFromUnitVectors(front,pin.dir)
      }else if(host){
        host.localToWorld(mesh.position)
        mesh.quaternion.premultiply(host.getWorldQuaternion(q))
      }
      if(a.start){
        if(t<.096)mesh.position.lerp(a.start,1-t/.096)
        mesh.scale.setScalar(min(1,(ttl-t)*4))
      }else{
        mesh.material.opacity=min(1,(ttl-t)*.87)
        mesh.scale.setScalar((host?.143:.213)*min(1.11,t*17))
      }
    }
    for(const a of marks)advance(a)
    for(const a of arrows)advance(a)
  }
  function reset(){
    pieces.length=cursor=0
    spray=flare=null
    for(const a of [...marks,...arrows]){
      if(a.pin)a.pin.released=true
      a.mesh.visible=false;a.t=a.ttl;a.host=a.actor=a.pin=null
    }
    sparks.visible=cable.visible=ring.visible=false
  }
  return {sticker,stream,flash,scatter,vend,burst,line,post,update,reset}
}
