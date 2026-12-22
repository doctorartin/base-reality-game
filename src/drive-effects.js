import * as T from 'three'
const {abs,cos,sin,min,max,PI}=Math
// Fixed storage. Paint pairs behind the rear axle only on the paved lane,
// at the road's actual height plus the decal offset. Never bridge two slides.
export function tracks(scene){
  const capacity=96
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(.145,1),
    new T.MeshBasicMaterial({color:0x212224,transparent:true,opacity:.54,depthWrite:false}),capacity)
  mesh.frustumCulled=false
  mesh.count=0
  mesh.visible=false
  scene.add(mesh)
  let count=0,lastX,lastZ,lastYaw
  const stamp=new T.Object3D()
  const stop=()=>{lastX=undefined}
  return {
    mesh,stop,reset(){stop();mesh.visible=false;count=mesh.count=0},
    get count(){return mesh.count},
    add(m,road){
      if(!m.slide||m.bike||!road)return stop()
      const c=cos(m.angle),s=sin(m.angle),x=m.x-c*1.38,z=m.z+s*1.38
      if(z<m.road.edge(x,-1)+1.1||z>m.road.edge(x,1)-1.1||abs(z-m.road.axis(x))<2.1)return stop()
      if(lastX!==undefined){
        if(Math.hypot(x-lastX,z-lastZ)<.23)return
        for(const side of [-.76,.76]){
          const x0=lastX+side*sin(lastYaw),z0=lastZ+side*cos(lastYaw)
          const dx=x+side*s-x0,dz=z+side*c-z0
          stamp.position.set(x0+dx*.5,.017,z0+dz*.5)
          stamp.scale.y=Math.hypot(dx,dz)+.014
          stamp.rotation.set(-PI/2,0,Math.atan2(dx,dz))
          stamp.updateMatrix()
          mesh.setMatrixAt(count++%capacity,stamp.matrix)
        }
        mesh.count=min(count,capacity)
        mesh.visible=true
        mesh.instanceMatrix.needsUpdate=true
      }
      lastX=x;lastZ=z;lastYaw=m.angle
    },
  }
}

export function damage(mesh){
  const dent=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial({color:0x383738}))
  mesh.add(dent)
  dent.visible=false
  return (v,x,z)=>{
    const dx=x-v.x,dz=z-v.z,c=cos(v.angle),s=sin(v.angle)
    const u=dx*c-dz*s,w=dx*s+dz*c
    const side=abs(w)*2.3>abs(u)
    dent.visible=true
    dent.rotation.x=.08
    dent.rotation.z=-.09
    dent.scale.set(side?.73:.15,.173,side?.123:.68)
    dent.position.set(side?max(-1.35,min(1.35,u)):Math.sign(u)*2.143,.55,side?Math.sign(w)*.88:max(-.5,min(.5,w)))
    v.dent=dent
  }
}

// Rotate each affected span in its existing static batch. Only two signs can
// be moving. Once settled they remain on the ground until Reset.
export function tilt(b,k){
  const angle=k*1.55,c=cos(angle),s=sin(angle)
  // Separate immediately along the contact normal, then carry the base
  // forward while the prop clears the moving car to one side.
  const t=k*(b.span||0)
  const height=k<1?max(0,t*((b.up||0)-6.5*t)):0
  const travel=min(k*2.35*max(1,(b.span||0)/.43),1)
  const dx=k&&!b.rail?(b.pushX||0)+(b.dx||0)*travel:0
  const dz=k&&!b.rail?(b.pushZ||0)+(b.dz||0)*travel:0
  if(b.model&&b.kind==='bin'){
    b.model.position.set(b.x+dx,height+.26*s,b.z+dz)
    b.model.rotation.set(angle*(b.fz||0),0,-angle*(b.fx||0))
    return
  }
  for(const {attr,offset,src,disabled} of b.parts){
    if(disabled)continue
    for(let j=0;j<src.length;j+=3){
      const x=src[j]-b.x,y=src[j+1],z=src[j+2]-b.z
      const f=x*b.fx+z*b.fz
      const slide=f*(c-1)+y*s
      attr.setXYZ(offset+j/3,src[j]+dx+b.fx*slide,height+y*c-f*s+(b.rail?-5.8:.11)*k,src[j+2]+dz+b.fz*slide)
    }
    attr.addUpdateRange(offset*3,src.length)
    attr.needsUpdate=true
  }
}
// One small draw for the occupied car. The original unlit lenses stay on parked cars.
export function rearLights(mesh){
  const lamps=new T.InstancedMesh(new T.BoxGeometry(.026,.148,.33),new T.MeshBasicMaterial({color:0xe63422}),2)
  for(let i=0;i<2;i++)lamps.setMatrixAt(i,new T.Matrix4().makeTranslation(-2.201,.64,i?.528:-.528))
  mesh.add(lamps);lamps.visible=false
  return lamps
}
