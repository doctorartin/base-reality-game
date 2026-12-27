// One transient pool across rooms and street impacts. Static broken edges,
// rubble and collision live on the owning surface, never on flying pieces.
import * as T from 'three'
import {turbulence} from '../car-flare.js'
import {chips} from './surface-art.js'

const {min,max,abs,hypot,PI}=Math
const limit=24,glassLimit=120
const clamp=(x,a,b)=>max(a,min(b,x))
// Arcade motion in the panel frame. Cars sweep sideways and low, the
// pulse lifts a broad fan, taps dislodge a slower cascade at the contact.
const motion={
  hand: {out:.69,spread:.45,lift:.43,spin:4,delay:.32},
  pop:  {out:1.53,spread:.81,lift:.83,spin:7,delay:.24},
  burst:{out:1.78,spread:1.08,lift:1.02,spin:8,delay:.21},
  vista:{out:2.07,spread:.94,lift:1.18,spin:9,delay:.19},
  car:  {out:1.39,spread:2.85,lift:.82,spin:6,delay:.14},
  puff: {out:2.83,spread:2.04,lift:2.75,spin:9,delay:.16}
}

function stone(){
  const g=new T.CylinderGeometry(.87,1.05,1.5,5)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    p.setXYZ(i,x+.21*y,y+.18*x-.16*y*z,z-.16*y)
  }
  g.computeVertexNormals()
  return g
}

// A, B and C of the unit triangle are mapped to the three measured
// points of each sliver by its instance matrix. Both batches pivot at
// that triangle's centre. Only the leading fissure AB gets a bright lip.
function wedge(crack){
  const g=new T.BufferGeometry()
  const a=crack?[0,0,0, 1,0,0, .62,.052,0, 0,.012,0]:
    [0,0,0, 1,0,0, 0,1,0, 0,0,-.5, 1,0,-.5, 0,1,-.5, 0,0,.5, 1,0,.5, 0,1,.5]
  g.setAttribute('position',new T.Float32BufferAttribute(a,3))
  g.translate(-1/3,-1/3,0)
  g.setIndex(crack?[0,1,2,2,3,0]:[0,1,2, 3,4,7,7,6,3, 4,5,8,8,7,4, 5,3,6,6,8,5])
  g.computeVertexNormals()
  return g
}

export function fragments(scene){
  const pieces=[],glass=[],pose=new T.Object3D(),color=new T.Color()
  function batch(name,geometry,material,n){
    const m=new T.InstancedMesh(geometry,material,n)
    m.name='Rooms · '+name
    m.visible=false;m.frustumCulled=false;m.count=0
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    material.forceSinglePass=true
    scene.add(m)
    return m
  }
  const rock=batch('fragments',stone(),new T.MeshLambertMaterial({flatShading:true}),limit)
  const sheet=batch('shards',wedge(false),new T.MeshPhongMaterial({
    transparent:true,opacity:.66,depthWrite:false,side:T.DoubleSide,
    flatShading:true,specular:0xf1ffff,shininess:38
  }),glassLimit)
  const seams=batch('fissures',wedge(true),new T.MeshBasicMaterial({
    color:0xe8fcff,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide
  }),glassLimit)
  seams.renderOrder=1
  // A soft, short burst of mortar dust stays close to the visible chips.
  // Reuse the game's procedural cloud texture. No photos or extra assets.
  const mist=batch('dust',new T.PlaneGeometry(),new T.ShaderMaterial({
    uniforms:{field:{value:null}},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 q;
      varying vec3 fade;
      void main(){
        q=uv*2.-1.;
        fade=instanceColor;
        vec4 p=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        p.xy+=q*instanceMatrix[0].x;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 q;
      varying vec3 fade;
      uniform sampler2D field;
      void main(){
        float n=texture2D(field,q*.38+vec2(fade.y,fade.x*.22)).r;
        float d=length(q)+.74*(.51-n);
        float k=(1.-smoothstep(.06,1.,d))*(1.-smoothstep(.09,1.,fade.x));
        vec3 tone=mix(vec3(.77,.74,.68),vec3(.76,.52,.36),fade.z);
        gl_FragColor=vec4(tone*(.69+.55*n),.34*k);
      }`
  }),limit)
  mist.renderOrder=2
  function ready(mesh,n){
    mesh.count=n;mesh.visible=n>0
    if(!n)return
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
  function draw(){
    let clouds=0
    for(let i=0;i<pieces.length;i++){
      const q=pieces[i],s=q.r*min(1,(q.life-q.age)*3.9)
      pose.position.set(q.x,q.y,q.z)
      pose.rotation.set(q.pitch,q.yaw,q.roll,'YXZ')
      pose.scale.set(q.width*s,s,q.depth*s)
      pose.updateMatrix()
      rock.setMatrixAt(i,pose.matrix)
      rock.setColorAt(i,color.setHex(q.tone).multiplyScalar(q.shade))
      if(q.dust&&q.age>q.delay&&q.age<q.delay+.69){
        const t=(q.age-q.delay)/.69
        const reach=q.r*(.82+3.45*Math.sqrt(t))
        pose.scale.setScalar(reach)
        pose.rotation.set(0,0,0)
        pose.position.lerp(q.dust,.58)
        pose.position.y+=t*.18
        pose.updateMatrix()
        mist.setMatrixAt(clouds,pose.matrix)
        mist.setColorAt(clouds++,color.setRGB(t,i*.271,q.warm))
      }
    }
    if(clouds)mist.material.uniforms.field.value??=turbulence()
    ready(mist,clouds)
    ready(rock,pieces.length)
    let lines=0
    for(let i=0;i<glass.length;i++){
      const q=glass[i],s=min(1,(q.life-q.age)*3.9)
      pose.position.set(q.x,q.y,q.z)
      pose.rotation.set(q.pitch,q.yaw,q.roll,'YXZ')
      pose.scale.setScalar(s)
      pose.updateMatrix()
      const m=pose.matrix.multiply(q.shape),e=m.elements
      // Rest on the lowest vertex as the shard rolls onto its flat side.
      const support=(e[1]+e[5])/3-min(0,e[1],e[5])+.5*abs(e[9])
      if(q.age>q.delay)e[13]=max(e[13],q.floor+support)
      sheet.setMatrixAt(i,m)
      const glint=min(1,abs(e[9])/.009)
      sheet.setColorAt(i,color.setHex(q.age<q.crack?0x79a8bd:q.tone).multiplyScalar(.92+glint*.76))
      if(q.age>=q.crack)seams.setMatrixAt(lines++,m)
    }
    ready(sheet,glass.length)
    ready(seams,lines)
  }
  function burst(owner,p,side,source='hand',floor=p.floor??p.bottom){
    const {nx,nz}=p,angle=Math.atan2(nx,nz),f=p.fracture,style=motion[source]||motion.hand
    const rim=f?.glass?null:f?.rim,window=p.kind==='window'&&!rim?.length
    const front=f?.front??p.skin?.front??0
    const hit=f?.u??(window?p.pane?.u||0:0)+p.u,high=f?.v??p.v
    let seed=(p.x*4371+p.z*1329+hit*817+high*373)|0
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    function launch(u,v,d,delay,scale){
      const x=u-hit,y=v-high,len=hypot(x,y)+.14
      const dv=side*style.out*(.51+.72*rnd())*scale
      const du=style.spread*(x/len+.67*(rnd()-.5))*scale
      const speed=style.spin*scale
      return {owner,x:p.x+u*nz+d*nx,y:p.bottom+v,z:p.z-u*nx+d*nz,
        vx:du*nz+dv*nx,vy:style.lift*(.2+.76*rnd()+.29*y/len)*scale,vz:-du*nx+dv*nz,
        pitch:0,yaw:angle,roll:0,dx:(rnd()-.5)*2*speed,dy:(rnd()-.5)*2*speed,dz:(rnd()-.5)*1.5*speed,
        age:0,delay,life:1.26+.32*rnd(),floor:floor+.013}
    }

    // Subdivide each cone from the impact to the perimeter. The same
    // jittered ring points are shared by neighbours, including corners.
    // The untouched sheet therefore covers the exact rectangle, even
    // when the hit is off-centre or a second light lies beyond this bay.
    function pane({u=0,v,w,h,front:d=front},count){
      const x=clamp(hit,u-.46*w,u+.46*w),y=clamp(high,v-.46*h,v+.46*h)
      const center=[x,y],edge=[],inner=[],middle=[]
      // Share the fixed pool across all measured lights. A densely
      // divided shopfront still loses whole panes at the perimeter.
      const budget=Math.floor(glassLimit/count)
      const steps=count===1?4:budget>=24?2:budget>=12?1:Math.floor(budget/4)
      const corners=[[u-w/2,v-h/2],[u+w/2,v-h/2],[u+w/2,v+h/2],[u-w/2,v+h/2]]
      const mix=([a,b],[c,e],k)=>[a+k*(c-a),b+k*(e-b)]
      for(let j=0;j<4;j++)for(let i=0;i<steps;i++){
        const end=mix(corners[j],corners[(j+1)%4],i?(i+.64*(rnd()-.5))/steps:0)
        edge.push(end)
        inner.push(mix(center,end,.12+.23*rnd()))
        middle.push(mix(center,end,.49+.32*rnd()))
      }
      function shard(a,b,c,band){
        const U=(a[0]+b[0]+c[0])/3,V=(a[1]+b[1]+c[1])/3
        const wave=.62*band+.38*min(1,1.6*hypot(U-hit,V-high)/max(w,h))
        const crack=band===0?0:.014+.092*wave+.022*rnd()
        const q=launch(U,V,d+side*.012,.082+style.delay*(wave+.25*rnd()),1.12-.43*wave)
        q.crack=crack
        q.tone=[0x89b8cf,0x6799ac,0xb7dfe6,0xabcdd1,0x74a7bc][Math.floor(rnd()*5)]
        q.shape=new T.Matrix4().set(b[0]-a[0],c[0]-a[0],0,0,
          b[1]-a[1],c[1]-a[1],0,0, 0,0,.009,0, 0,0,0,1)
        if(glass.length===glassLimit)glass.shift()
        glass.push(q)
      }
      function ring(A,B,i,j,band){
        const a=A[i],b=A[j],c=B[j],d=B[i]
        if(rnd()<.5){shard(a,d,c,band);shard(c,b,a,band)}
        else{shard(a,d,b,band);shard(b,d,c,band)}
      }
      if(budget<4){
        shard(corners[0],corners[1],corners[2],.24)
        shard(corners[2],corners[3],corners[0],.72)
        return
      }
      for(let i=0;i<edge.length;i++){
        const j=(i+1)%edge.length
        if(budget<12){shard(center,edge[i],edge[j],.7*rnd());continue}
        shard(center,inner[i],inner[j],0)
        if(count>3)ring(inner,edge,i,j,.83)
        else{ring(inner,middle,i,j,.44);ring(middle,edge,i,j,.93)}
      }
    }
    if(p.broken){
      if(f?.panes?.length){
        for(const light of f.panes)pane(light,f.panes.length)
      }else if(window&&p.pane)pane({...p.pane,v:(p.pane.sill||0)+p.pane.h/2},1)
    }

    const tones=chips(rim?.length?{kind:'wall',deformation:p.deformation}:p),small=!p.broken||window
    const n=!p.broken?4:window?7:source==='puff'||source==='car'?22:16
    let cu=0,cv=0
    if(rim?.length)for(const [x,y] of rim){cu+=x/rim.length;cv+=y/rim.length}
    while(pieces.length+n>limit)pieces.shift()
    for(let i=0;i<n;i++){
      let u=hit+.19*(rnd()-.5),v=high+.19*(rnd()-.5)
      const grit=small||i%3===2
      if(!small&&rim?.length){
        const a=rim[i%rim.length],b=rim[(i+1)%rim.length],t=rnd(),k=grit?.22*rnd():.4+.49*rnd()
        u=cu+k*(a[0]+(b[0]-a[0])*t-cu)
        v=cv+k*(a[1]+(b[1]-a[1])*t-cv)
      }else if(!small){
        u=clamp(u+p.width*.66*(rnd()-.5),-.46*p.width,.46*p.width)
        v=clamp(v+p.height*.48*(rnd()-.5),.05*p.height,.95*p.height)
      }
      const q=launch(u,v,front+side*(small?.06:.12),grit?0:rnd()*style.delay,grit?1.27:.82)
      if(p.slab){
        q.x=p.x+u;q.y=p.bottom-.045;q.z=p.z+v
        q.vy=.17*q.vy-.85;q.vx*=.29;q.vz*=.29
      }
      q.r=grit?.013+.026*rnd():.066+.097*rnd()
      q.width=1.05+rnd()*(window?2.45:.69)
      q.depth=window?.17:.61+.45*rnd()
      if(!window&&!grit){
        if(p.deformation==='timber'){q.width*=1.53;q.depth*=.54}
        if(p.deformation==='metal'){q.width*=1.28;q.depth*=.23}
        if(p.deformation==='plaster')q.depth*=.65
      }
      q.roll=(rnd()-.5)*1.33
      q.floor+=q.r
      q.y=max(q.y,q.floor)
      q.tone=(!p.deformation&&!grit&&i%3===0?f?.color:null)??tones[i%tones.length]
      if(rim&&!grit&&i%2===0){
        q.dust=new T.Vector3(q.x,q.y,q.z)
        q.warm=f.color?.68:.12
      }
      q.shade=.67+.52*rnd()
      pieces.push(q)
    }
    draw()
  }
  function advance(pool,owner,dt){
    let n=0,moved=false
    for(let i=0;i<pool.length;i++){
      const q=pool[i]
      if(q.owner===owner){
        moved=true
        q.age+=dt
        if(q.age>=q.life)continue
        const t=min(dt,q.age-q.delay)
        if(t>0){
          q.x+=q.vx*t;q.y+=(q.vy-5.3*t)*t;q.z+=q.vz*t
          q.vy-=10.6*t
          q.pitch+=q.dx*t;q.yaw+=q.dy*t;q.roll+=q.dz*t
          if(q.y<=q.floor){
            q.y=q.floor;q.vy=max(0,-q.vy*.22)
            q.vx*=.58;q.vz*=.58;q.dx*=.32;q.dy*=.46;q.dz*=.32
            q.landed=true
          }
          if(q.landed&&q.shape){
            const k=min(1,t*17)
            q.pitch+=((Math.round(q.pitch/PI-.5)+.5)*PI-q.pitch)*k
          }
        }
      }
      pool[n++]=q
    }
    pool.length=n
    return moved
  }
  function update(owner,dt){
    if(!pieces.length&&!glass.length)return
    const a=advance(pieces,owner,dt),b=advance(glass,owner,dt)
    if(a||b)draw()
  }
  function transfer(from,to){
    for(const pool of [pieces,glass])for(const q of pool)if(q.owner===from)q.owner=to
  }
  return {burst,update,transfer,remove:owner=>update(owner,Infinity),dispose(){
    pieces.length=glass.length=0
    mist.material.uniforms.field.value?.dispose()
    for(const mesh of [rock,sheet,seams,mist]){
      mesh.removeFromParent()
      mesh.geometry.dispose();mesh.material.dispose();mesh.dispose()
    }
  }}
}
