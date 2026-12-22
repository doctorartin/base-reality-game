import * as T from 'three'
import { stairs } from './crowd.js'

const {sin,cos,atan2,PI,min,max,hypot}=Math
const wrap=a=>atan2(sin(a),cos(a))
const clamp=T.MathUtils.clamp
const TAU=2*PI

// One original sable-and-cream dog. All dimensions in metres, nose along +Z.
// Rings follow the spine or a limb. Each moving span is recorded at assembly
// so the paws, tail and leash can share the body draw without a shadow pass.
function companion(){
  const v=[],colors=[],idx=[],legs=[]
  const sable=0x95532f,gold=0xb77942,cream=0xead6b5,dark=0x583023,ink=0x261d1e
  const offset=()=>v.length/3
  function tube(rows,spine=false,n=9){
    const base=offset()
    for(const [x,y,z,w,d,c] of rows){
      const start=offset(),tint=new T.Color(c)
      for(let j=0;j<n;j++){
        const a=TAU*j/n,k=start+j,l=start+(j+1)%n
        const rise=cos(a),tone=spine?.93+.19*rise:1+.07*rise
        if(spine)v.push(x+w*sin(a),y+d*rise,z)
        else v.push(x+w*sin(a),y,z+d*rise)
        // Dark saddle, fading to warm flanks rather than a hard paint stripe.
        const fur=spine&&base===0?max(0,rise)**2*.67:0
        colors.push(tint.r*tone*(1-fur),tint.g*tone*(1-.83*fur),tint.b*tone*(1-.54*fur))
        if(start>base){
          if(spine)idx.push(k-n,k,l-n,l-n,k,l)
          else idx.push(k-n,l-n,k,l-n,l,k)
        }
      }
    }
  }
  function oval(c,x,y,z,w,h,d,n=7){
    const ring=[]
    for(let i=0;i<=4;i++){
      const a=i*PI/4
      ring.push([x,y-h*cos(a),z,w*sin(a),d*sin(a),c])
    }
    tube(ring,false,n)
  }
  tube([
    [0,.332,-.32,0,0,dark],[0,.331,-.281,.094,.102,sable],
    [0,.339,-.21,.124,.133,sable],[0,.348,-.102,.109,.116,gold],
    [0,.329,.024,.114,.137,sable],[0,.328,.13,.142,.156,sable],
    [0,.336,.215,.132,.157,gold],[0,.338,.282,.088,.109,cream],
    [0,.365,.303,0,0,cream],
  ],true,14)
  tube([[0,.275,.165,.088,.089,cream],[0,.353,.19,.131,.119,gold],
    [0,.435,.223,.118,.114,gold],[0,.512,.265,.083,.086,sable],
    [0,.575,.285,.051,.056,dark]],false,12)
  // Cream bib, woven teal collar and pewter buckle.
  tube([[0,.211,.216,0,0,cream],[0,.298,.264,.063,.041,cream],
    [0,.397,.291,.058,.043,cream],[0,.47,.304,.03,.033,cream],
    [0,.498,.31,0,0,cream]])
  tube([[0,.445,.229,.116,.115,0x114343],[0,.452,.232,.119,.118,0x23726d],
    [0,.471,.242,.112,.111,0x246764],[0,.474,.244,.107,.107,0x123734]],false,14)
  oval(0xcba25f,0,.444,.353,.016,.019,.005)
  // Broad brow narrows into a long muzzle, with a separate dark muzzle line.
  tube([[0,.555,.183,0,0,dark],[0,.557,.232,.091,.092,sable],
    [0,.56,.295,.12,.115,gold],[0,.569,.361,.102,.091,gold],
    [0,.56,.396,.079,.062,sable],[0,.535,.431,.064,.043,cream],
    [0,.529,.485,.053,.041,cream],[0,.529,.506,.031,.023,cream],
    [0,.53,.515,0,0,ink]],true,14)
  oval(ink,0,.501,.448,.058,.019,.057)
  oval(cream,0,.488,.445,.048,.017,.05)
  oval(ink,0,.548,.504,.043,.025,.025,10)
  for(const s of [-1,1]){
    tube([[s*.125,.438,.26,0,0,dark],[s*.14,.458,.27,.019,.031,dark],
      [s*.139,.523,.304,.033,.059,0x89431d],[s*.113,.603,.305,.039,.061,dark],
      [s*.082,.647,.284,.024,.033,sable],[s*.068,.65,.274,0,0,sable]])
    oval(0x5b3122,s*.064,.587,.385,.026,.021,.015)
    oval(ink,s*.064,.586,.391,.016,.014,.013)
    oval(0xfff0cc,s*.064+.003,.59,.403,.003,.003,.003,5)
    oval(0xb67841,s*.066,.605,.371,.024,.009,.014)
    oval(0x171313,s*.021,.545,.524,.008,.005,.004,5)
  }
  const tail=offset()
  tube([[0,.39,-.253,.041,.039,sable],[.012,.393,-.321,.05,.058,sable],
    [.03,.361,-.407,.045,.054,gold],[.037,.327,-.489,.034,.04,gold],
    [.048,.318,-.552,.023,.024,cream],[.052,.329,-.607,0,0,cream]],true,8)
  for(const s of [-1,1])for(const front of [true,false]){
    const x=s*.083,z=front?.176:-.19,start=offset()
    // Back hocks angle behind the knee. The forepaw has a straighter cannon.
    tube([[x,.037,z,.027,.028,cream],[x,.08,z-.008,.024,.026,cream],
      [x,.126,z-(front?.008:.055),.026,.028,gold],
      [x,.174,z-(front?.006:.041),.029,.033,gold],
      [x,.22,z+(front?-.022:.025),.04,front?.04:.052,sable],
      [x,.281,z+(front?-.017:.024),.058,.075,gold],
      [x,.35,z,.063,.08,sable],[x,.394,z,0,0,sable]],false,8)
    oval(cream,x,.032,z+.016,.039,.031,.054,8)
    legs.push({start,end:offset(),diagonal:front?s:-s})
  }
  const leash=offset()
  tube(Array.from({length:9},()=>[0,0,0,0,0,0x343135]),false,5)
  const geometry=new T.BufferGeometry()
  const position=new T.Float32BufferAttribute(v,3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.45,0),2.6)
  const model=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  model.receiveShadow=true
  model.name='Station dog'
  const contact=new T.CircleGeometry(1,14)
  const tint=new T.BufferAttribute(new Float32Array(contact.attributes.position.count*4),4)
  for(let i=0;i<tint.count;i++)tint.setXYZW(i,1,1,1,i===0?1:0)
  contact.setAttribute('color',tint)
  const shadow=new T.Mesh(contact,new T.MeshBasicMaterial({
    transparent:true,opacity:.48,color:0x211c24,depthWrite:false,vertexColors:true,
  }))
  shadow.rotation.x=-PI/2
  shadow.scale.set(.245,.401,1)
  shadow.position.y=.018
  model.add(shadow)
  return {model,rest:position.array.slice(),position,legs,tail,leash,wrist:new T.Vector3()}
}

export function createDog(p,scene){
  if(p.dog)return p.dog.model
  const dog=companion()
  dog.hand=p.limbs.find(l=>l.s===-1).elbow
  dog.model.visible=false
  dog.atHome=false
  p.dog=dog
  scene.add(dog.model)
  return dog.model
}

// No feedback into player collision, steering, proximity selection or NPC AI.
function clear(x,z,boxes){
  for(const b of boxes){
    if(b.broken||Math.abs(x-b.x)>b.w*.5+.29)continue
    if(Math.abs(z-b.z)<b.d*.5+.29)return false
  }
  return true
}
function animate(d,p,dt,speed,held){
  const {model,rest:r,position,legs,wrist,hand,tail,leash}=d
  const a=position.array
  d.phase+=speed*dt*TAU/.72
  d.blend+=(min(speed,1)-d.blend)*(1-Math.exp(-dt*13))
  d.wag=max(0,(d.wag||0)-dt)
  const bob=.011*d.blend*sin(2*d.phase)+(d.wag>1.45?.072*Math.abs(sin(d.time*11)):0)
  d.time+=dt
  const swing=d.wag?.205*sin(21*d.time):.104*sin(5*d.time)+.039*sin(8*d.time)
  for(let i=0;i<legs[0].start*3;i+=3){
    a[i+1]=r[i+1]+bob
    if(i>=tail*3){
      const w=max(0,(-r[i+2]-.26)/.35)
      a[i]=r[i]+swing*w
      a[i+1]+=.065*w*(1-d.blend)
    }
  }
  for(const {start,end,diagonal} of legs){
    const forward=.115*d.blend*diagonal*sin(d.phase)
    const lift=.059*d.blend*max(0,diagonal*cos(d.phase))
    for(let j=start*3;j<end*3;j+=3){
      const t=clamp((.335-r[j+1])/.26,0,1)
      a[j+1]=r[j+1]+lift*t+bob*(1-t)
      a[j+2]=r[j+2]+forward*t
    }
  }
  // Wrist and collar in the same model frame. Collapse the strip when the
  // walker falls or is no longer actively holding it, without a new draw.
  if(held){
    hand.localToWorld(wrist.set(0,-.32,.004))
    model.worldToLocal(wrist)
    if(wrist.lengthSq()>4)held=false
  }
  const x=held?wrist.x-.1:0,y=held?wrist.y-.46-bob:0,z=held?wrist.z-.229:0
  const sag=min(.096,.074/max(.3,hypot(x,y,z)))
  const angle=atan2(x,z)
  for(let j=0;j<=8;j++){
    const t=j/8
    for(let k=0;k<5;k++){
      const i=3*(leash+5*j+k),u=k*TAU/5
      a[i]=.1+t*x+.006*cos(u)*cos(angle)
      a[i+1]=.46+bob+t*y-(held?4*sag*t*(1-t):0)+.006*sin(u)
      a[i+2]=.229+t*z-.006*cos(u)*sin(angle)
    }
  }
  position.needsUpdate=true
}

export function releaseLead(p,released){
  const d=p.dog
  d.model.children[0].visible=!released
  if(released){
    d.wag=d.blend=d.startle=0
    animate(d,p,0,0,false)
  }else d.atHome=false
}

export function walkDog(p,dt,boxes,player){
  const d=p.dog
  if(!d)return
  const {model}=d
  model.visible=p.g.visible||!!p.distant?.visible
  if(!model.visible){d.atHome=false;return}
  if(d.paused&&d.atHome){
    const toward=atan2(player.x-model.position.x,player.z-model.position.z)
    d.angle+=clamp(wrap(toward-d.angle),-dt*5,dt*5)
    model.rotation.y=d.angle
    if(d.startle>0){
      const arc=sin(PI*(1-d.startle/.42))
      model.position.y=stairs(model.position.x,model.position.z)+.19*arc
      const x=model.position.x-.78*dt*sin(d.angle),z=model.position.z-.78*dt*cos(d.angle)
      if(clear(x,z,boxes))model.position.set(x,model.position.y,z)
      d.startle=max(0,d.startle-dt)
    }
    animate(d,p,dt,0,true)
    return
  }
  const reset=!d.atHome||p.stride<d.stride-.01||hypot(p.x-d.px,p.z-d.pz)>2
  d.px=p.x; d.pz=p.z; d.stride=p.stride
  dt=clamp(dt,0,.09)
  const stop=!!(p.action||p.angry||p.bump>0)
  if(reset){
    d.phase=d.time=d.blend=0
    d.angle=d.side=p.angle
    d.atHome=true
  }
  const angle=stop?d.side:p.angle
  d.side+=clamp(wrap(angle-d.side),-3.1*dt,3.1*dt)
  const lateral=.86,forward=stop?0:.32
  const x0=p.x-lateral*cos(d.side)+forward*sin(d.side)
  const z0=p.z+lateral*sin(d.side)+forward*cos(d.side)
  let x=x0,z=z0
  if(player){
    const dist=hypot(x-player.x,z-player.z)
    if(dist<.05){
      x+=.86*sin(d.side)
      z+=.86*cos(d.side)
    }else if(dist<.9){
      const shift=(.9-dist)/dist
      x+=(x-player.x)*shift
      z+=(z-player.z)*shift
    }
  }
  // Do not let a player sidestep move the dog into the walker's legs.
  if(hypot(x-p.x,z-p.z)<.55){
    x=x0;z=z0
  }
  if(!clear(x,z,boxes)){
    x=p.x-.54*cos(d.side)-.16*sin(d.side)
    z=p.z+.54*sin(d.side)-.16*cos(d.side)
    if(!clear(x,z,boxes)){
      x=p.x-.68*sin(d.side)
      z=p.z-.68*cos(d.side)
      if(!clear(x,z,boxes)){
        if(reset){model.visible=false;d.atHome=false;return}
        x=model.position.x;z=model.position.z
      }
    }
  }
  if(reset)model.position.set(x,stairs(x,z),z)
  const oldX=model.position.x,oldZ=model.position.z
  const dx=x-oldX,dz=z-oldZ,gap=hypot(dx,dz)
  const k=min(1-Math.exp(-dt*10),dt*3.6/max(.001,gap))
  const nx=oldX+dx*k,nz=oldZ+dz*k
  if(clear(nx,oldZ,boxes)&&Math.abs(stairs(nx,oldZ)-model.position.y)<.2)model.position.x=nx
  if(clear(model.position.x,nz,boxes)&&Math.abs(stairs(model.position.x,nz)-model.position.y)<.2)model.position.z=nz
  const moved=hypot(model.position.x-oldX,model.position.z-oldZ)
  const target=moved>dt*.16?atan2(model.position.x-oldX,model.position.z-oldZ):angle
  d.angle+=clamp(wrap(target-d.angle),-5*dt,5*dt)
  model.rotation.y=d.angle
  model.position.y=stairs(model.position.x,model.position.z)
  if(p.far||!p.g.visible){
    if(d.simplified)return
    d.blend=0
    d.simplified=true
    animate(d,p,0,0,false)
  }else{
    d.simplified=false
    animate(d,p,dt,moved/max(.001,dt),!stop)
  }
}
