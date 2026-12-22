import * as T from 'three'
import {sound} from './soundscape.js'
const {cos,sin,PI,min,max}=Math
const TAU=2*PI,smooth=T.MathUtils.smoothstep

// Loose theatrical bills surround the existing one-time case. The particles
// are never collectibles, score, or an invitation reward.
export function banknotes(parent){
  const count=51
  const p=document.createElement('canvas');p.width=256;p.height=110
  const c=p.getContext('2d')
  c.fillStyle='#e2edbc';c.fillRect(0,0,256,110)
  c.strokeStyle=c.fillStyle='#2c784e';c.lineWidth=6;c.strokeRect(8,8,240,94)
  c.lineWidth=2;c.strokeRect(14,14,228,82)
  c.beginPath();c.ellipse(128,55,43,47,0,0,TAU);c.fill()
  c.font='900 30px Georgia,serif';c.textAlign='center'
  for(const x of [51,205])c.fillText('100',x,65)
  c.fillStyle='#eaf3c3';c.font='bold 72px Georgia,serif';c.fillText('$',128,79)
  const map=new T.CanvasTexture(p);map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide})
  const bills=new T.InstancedMesh(new T.PlaneGeometry(.276,.119,4,1),mat,count)
  const attr=bills.geometry.attributes.position
  for(let i=0;i<attr.count;i++)attr.setZ(i,.019*sin(attr.getX(i)*27))
  bills.instanceMatrix.setUsage(T.DynamicDrawUsage)
  bills.frustumCulled=bills.visible=false
  parent.add(bills)
  let time=0
  const n=new T.Object3D()
  return {start(p){
    time=0;bills.visible=true
    bills.position.set(p.x,p.level||0,p.z)
    sound.play('swish',p,.61,1.4)
  },stop(){bills.visible=false},
  tick(dt){
    if(!bills.visible)return
    time+=dt
    if(time>4.5){bills.visible=false;return}
    for(let i=0;i<count;i++){
      const a=i*2.39996,u=(i*17%23)/23,t=max(0,time-.51*u)
      const reach=(.83+2.32*u)*(1-Math.exp(-1.73*t))
      const ceiling=.84+u*1.58
      const y=1.02+ceiling*(1-Math.exp(-4.3*t))-.767*t*t
      const landed=y<.075,flutter=sin(i*4+t*8)
      n.position.set(cos(a)*reach+.09*flutter,max(.066+i*.0004,y)+.046*flutter*(landed?0:1),sin(a)*reach+.119*sin(i+t*2))
      n.rotation.set(landed?PI/2:cos(i*3+t*4.9)*1.32,landed?0:a+t*4.2,landed?a:.62*flutter,'YXZ')
      n.scale.setScalar(smooth(t,0,.065)*(1-smooth(t,3.38,3.98)))
      n.updateMatrix();bills.setMatrixAt(i,n.matrix)
    }
    bills.instanceMatrix.needsUpdate=true
  }}
}

// Four tapered pressure jets and a bounded, world-space trail. The trail is
// independent of chassis orientation once emitted, so the roll draws an arc.
export function exhaust(world,car,ports){
  // Two crossed strips per nozzle anchor the high-pressure core to the
  // rolling chassis. The detached particles below expand independently.
  const xyz=[],tex=[],indices=[]
  for(const [x,z] of ports)for(const axis of [0,1]){
    const i=xyz.length/3
    for(const v of [0,1])for(const u of [-1,1]){
      const r=u*(.144+.31*v)
      xyz.push(x+x*.081*v+(axis?r:0),.15-2.43*v,z+z*.31*v+(axis?0:r))
      tex.push(u,v)
    }
    indices.push(i,i+1,i+2,i+1,i+3,i+2)
  }
  const wake=new T.BufferGeometry()
  wake.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  wake.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  wake.setIndex(indices)
  const time={value:0},thrust={value:0}
  const fire=new T.Mesh(wake,new T.ShaderMaterial({
    uniforms:{time,thrust},side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:[
      'uniform float thrust,time;varying vec2 v;',
      'void main(){v=uv;vec3 p=position;',
      'p.y=.15+(p.y-.15)*thrust*(.96+.04*sin(time*42.+p.z*5.));',
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}'
    ].join(''),
    fragmentShader:[
      'varying vec2 v;uniform float time;',
      'void main(){float edge=abs(v.x+.082*v.y*sin(25.*v.y-time*24.));',
      'float q=(1.-smoothstep(.0,.97,edge))*(1.-smoothstep(.1,1.,v.y));',
      'float core=1.-smoothstep(.18,.84,edge+v.y);',
      'gl_FragColor=vec4(mix(vec3(.045,.446,1.),vec3(.78,1.,1.),core),q*.94);',
      '#include <colorspace_fragment>','}'
    ].join('\n')
  }))
  fire.visible=false;fire.name='Air jets'
  car.mesh.add(fire)
  const count=ports.length*32
  const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const fade=new T.BufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',position);geo.setAttribute('age',fade)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:[
      'attribute float age;varying float t;',
      'void main(){t=age;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;',
      'gl_PointSize=clamp((92.+598.*age)/max(1.,-p.z),1.,91.);}'
    ].join(''),
    fragmentShader:[
      'varying float t;void main(){float a=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));',
      'vec3 col=mix(vec3(.23,.77,1.),vec3(.93,.975,1.),smoothstep(.1,.45,t));',
      'gl_FragColor=vec4(col,a*(1.-t)*(.89-t*.72));',
      '#include <colorspace_fragment>','}'
    ].join('\n')
  })
  const smoke=new T.Points(geo,material)
  smoke.frustumCulled=smoke.visible=false
  world.scene.add(smoke)
  const trail=Array.from({length:count},()=>({age:1,p:new T.Vector3(),v:new T.Vector3()}))
  const p=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4(),old=new T.Matrix4()
  const q0=new T.Quaternion(),q1=new T.Quaternion(),to=new T.Vector3()
  let quiet=1,index=0,flying=false,carry=0
  return {reset(){fire.visible=smoke.visible=flying=false;quiet=1;carry=0;for(const f of trail)f.age=1},tick(dt){
    if(!car.stunt&&quiet>=1)return
    fire.visible=!!car.stunt
    if(car.stunt){
      time.value=car.stunt.t
      thrust.value=.17+.83*smooth(car.alt,.04,1.72)
      car.mesh.updateMatrix()
      m.copy(car.mesh.matrix)
      if(!flying){
        old.copy(m)
        sound.play('swish',car,.94,.46)
        sound.play('puff',car,.58,.67)
      }
      flying=true;quiet=0;carry+=dt*41
      const n=Math.floor(carry)
      carry-=n
      q0.setFromRotationMatrix(old);q1.setFromRotationMatrix(m);to.setFromMatrixPosition(m)
      for(let j=1;j<=n;j++){
        q.slerpQuaternions(q0,q1,j/n)
        p.setFromMatrixPosition(old).lerp(to,j/n)
        for(const [x,z] of ports){
          const f=trail[index++%count]
          f.age=0;f.p.set(x,.154,z).applyQuaternion(q).add(p)
          f.v.set(x*.37,-8.25,z*.78).applyQuaternion(q)
        }
      }
      old.copy(m)
    }else{
      if(flying)sound.play('land',car,.73,.68)
      flying=false;quiet+=dt
    }
    smoke.visible=quiet<.78&&car.mesh.visible
    for(let i=0;i<count;i++){
      const f=trail[i]
      f.age=min(1,f.age+dt*1.34)
      if(f.age<1){
        f.p.addScaledVector(f.v,dt)
        f.v.multiplyScalar(Math.exp(-dt*2.2))
        f.p.y=max(.089+.047*sin(i*3),f.p.y)
        f.p.x+=.016*sin(i+12*f.age)
        position.setXYZ(i,f.p.x,f.p.y,f.p.z)
      }
      fade.setX(i,f.age)
    }
    position.needsUpdate=fade.needsUpdate=true
  }}
}
