import * as T from 'three'
const {abs,cos,sin,min,max,PI}=Math
// Pair stamps on the paths of the actual rear contact patches, including
// the difference in radius through a turn. Low, depth-tested tyre haze is
// emitted here only, never from an exhaust. Both pools are fixed-size.
export function tracks(scene,ground){
  const capacity=288
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(.172,1),
    new T.MeshBasicMaterial({color:0x171719,transparent:true,opacity:.66,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,depthWrite:false}),capacity)
  mesh.frustumCulled=mesh.visible=false
  mesh.count=0;mesh.name='Tyre contact patches'
  const cloud=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v; varying float alpha;
      void main(){
        v=uv-.5;
        vec4 centre=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        centre.xy+=position.xy*instanceMatrix[0][0];
        alpha=instanceMatrix[1][1];
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`varying vec2 v; varying float alpha;
      void main(){
        float r=length(v)+.028*sin(v.x*18.+v.y*8.)*cos(22.*v.y);
        gl_FragColor=vec4(.84,.86,.87,alpha*(1.-smoothstep(.02,.48,r)));
      }`
  }),40)
  cloud.name='Sliding tyre haze';cloud.frustumCulled=cloud.visible=false
  cloud.count=0
  scene.add(mesh,cloud)
  const patches=Array.from({length:capacity},()=>({})),puffs=Array.from({length:40},()=>({ttl:0}))
  let written=0,lastX,lastZ,lastYaw,lastY,t=0,lastSmoke=0,cursor=0,clean=0
  const stamp=new T.Object3D(),empty=new T.Matrix4().makeScale(0,0,0)
  const stop=()=>{lastX=undefined}
  return {
    mesh,cloud,stop,
    reset(){stop();mesh.visible=cloud.visible=false;written=mesh.count=cloud.count=0
      for(const p of puffs)p.ttl=0
      for(const p of patches)p.live=false},
    get count(){return mesh.count},
    add(m){
      if(!m.slide||m.bike||m.tumble||m.airTime||m.inverted||m.wrecked)return stop()
      const c=cos(m.angle),s=sin(m.angle),x=m.x-c*1.39,z=m.z+s*1.39,y=ground(m,x,z)
      if(lastX!==undefined){
        if(Math.hypot(x-lastX,z-lastZ)<.32)return
        const emit=t-lastSmoke>.103-.071*m.skid
        if(emit)lastSmoke=t
        for(const side of [-.79,.79]){
          const x0=lastX+side*sin(lastYaw),z0=lastZ+side*cos(lastYaw)
          const u=x+side*s,v=z+side*c,dx=u-x0,dz=v-z0
          const length=Math.hypot(dx,dz)
          if(length>1.3)continue
          stamp.position.set(x0+dx*.5,(y+lastY)*.5+.023,z0+dz*.5)
          stamp.scale.set(.78+.36*m.skid,length+.026,1)
          stamp.rotation.set(-PI/2+Math.atan2(y-lastY,length),Math.atan2(-dx,-dz),0,'YXZ')
          stamp.updateMatrix()
          const slot=written++%capacity
          mesh.setMatrixAt(slot,stamp.matrix)
          Object.assign(patches[slot],{x:u,z:v,t,live:true})
          if(emit){
            const life=.51+.51*m.skid
            Object.assign(puffs[cursor++%puffs.length],{x:u,z:v,y,ttl:life,life,
              power:m.skid,dx:.13*m.vx+side*s*1.46,dz:.13*m.vz+side*c*1.46})
          }
        }
        mesh.count=min(written,capacity)
        mesh.visible=true;mesh.instanceMatrix.needsUpdate=true
      }
      lastX=x;lastZ=z;lastYaw=m.angle;lastY=y
    },
    advance(dt,player){
      t+=dt
      let n=0
      for(const p of puffs){
        if(p.ttl<=dt){p.ttl=0;continue}
        const k=1-(p.ttl-=dt)/p.life
        p.x+=p.dx*dt;p.z+=p.dz*dt
        const size=.42+.31*p.power+k*(1.41+1.11*p.power)
        stamp.matrix.makeScale(size,(.11+.53*p.power)*(1-k)**1.64,1)
          .setPosition(p.x,p.y+.22+k*1.17,p.z)
        cloud.setMatrixAt(n++,stamp.matrix)
      }
      cloud.count=n;cloud.visible=!!n
      if(n)cloud.instanceMatrix.needsUpdate=true
      if(t<clean||!mesh.count)return
      clean=t+.7
      let live=0
      for(let i=0;i<mesh.count;i++){
        const p=patches[i]
        if(!p.live)continue
        if(t-p.t>33||(p.x-player.x)**2+(p.z-player.z)**2>94**2){
          p.live=false;mesh.setMatrixAt(i,empty);mesh.instanceMatrix.needsUpdate=true
        }else live++
      }
      if(!live)written=mesh.count=0
    }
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
  for(const {attr,offset,src,disabled,cut} of b.parts){
    if(cut)cut.boundingSphere=cut.boundingBox=null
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
// Brake and reversing lenses share one draw per moving vehicle. Never
// overwrite the matrices which the existing broken-reflector action hides.
export function rearLights(mesh,bus=false,kind){
  const wagon=kind==='police'||kind==='estate',box=kind==='van'||kind==='truck'
  const lamps=new T.InstancedMesh(new T.BoxGeometry(...(bus?[.24,.15,.04]:[.036,.138,.33])),
    new T.MeshBasicMaterial(),4)
  lamps.name='Brake and reverse lamps'
  lamps.userData.tall=wagon||box
  for(let i=0;i<4;i++){
    const side=(i%2?1:-1)*(i<2?1:.54)
    const matrix=new T.Matrix4()
    if(i>1)matrix.makeScale(.52,.61,.52)
    if(bus)matrix.setPosition(side*1.03,.82,-7.325)
    else if(wagon||box){
      const sign=i%2?1:-1
      if(box){
        matrix.makeScale(.55,i<2?1.69:.38,.39)
        matrix.setPosition(-2.2,i<2?.751:.566,sign*.772)
      }else{
        matrix.makeScale(.49,i<2?.43:.15,i<2?.93:.54)
        matrix.setPosition(-2.2,i<2?.756:.675,sign*.557)
      }
    }else matrix.setPosition(-2.2,i>1?.58:.648,side*.54)
    lamps.setMatrixAt(i,matrix)
    lamps.setColorAt(i,new T.Color(i<2?0xa51012:0xf7faff))
  }
  mesh.add(lamps);lamps.visible=false
  return lamps
}
const red=new T.Color(0xff3529),dim=new T.Color(0x9c0e0b)
export function tailSignal(m,active){
  const l=m.lights
  if(!l)return
  l.visible=!m.wrecked&&(active||!!(m.pilot&&m.braking))&&!(m.wear?.zones.rear>.45)
  if(!l.visible)return
  l.count=m.speed<-.16?4:2
  if(m.braking!==l.userData.stop){
    l.userData.stop=m.braking
    for(let i=0;i<2;i++)l.setColorAt(i,m.braking?red:dim)
    l.instanceColor.needsUpdate=true
    l.scale.y=m.braking?1.26:1
    l.position.y=m.braking?(l.userData.tall?-.195:-.16):0
  }
}
