import * as T from 'three'
import {openFrame} from './impact.js'
import {carveGeometry} from './rooms/solid-cut.js'
const {cos,sin,abs,min,max,hypot,sign}=Math
const clip=(v,r=1)=>max(-r,min(r,v))
const glassTint=new T.Color(0x334955)
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
// These folds are authored in vehicle metres. Mirror the end template at
// the rear, or shear the door pillars inward for a T-bone. Keep this car's
// livery and trim, on a private copy only. Only affected corner vertices animate during a wall strike.
function fold(p,zone,amount,total,wheel){
  const {end,dir,s,t}=zone
  const x=p.x,y=p.y,z=p.z
  const along=dir*(end?x:z),offset=(end?z:x)-t
  const falloff=total?(end?1.55:.91):zone.pair?(end?1.18:.78):(end?.91:.64)
  const f=ease(1-(s-along)/falloff)*ease(1-abs(offset)/(total?3.7:zone.pair?2.12:end?1.41:1.75))
  const depth=amount*f
  if(!total&&(wheel||!depth))return
  const ridge=sin(10*along+1.3*offset)-.4*cos(17*offset)
  if(end){
    p.x-=dir*depth*(total?1.09:.48)
    p.z+=depth*(.092*ridge+.08*sign(z))
    p.y+=depth*(.21+ridge*.156)*ease(y*2)
  }else{
    p.z-=dir*depth*(total?.85:.40)
    p.x+=depth*(.118*ridge+.11*sign(x))
    p.y+=depth*(.06+ridge*.09)
  }
  if(total){
    // Buckle the roof toward the impact, without flattening the far sill.
    const top=ease((y-.65)/.81)
    p.y-=top*(.17+.28*ease((along+.73)/1.8)+.052*ridge)
    if(end)p.x+=dir*top*.27
    else p.z-=dir*top*.19
  }
  p.y=max(.023,p.y)
}
function privateBody(m){
  const parts=[]
  const roots=m.bus?[m.front,m.tail]:m.forks?[m.mesh,m.forks]:[m.mesh]
  for(const root of roots)for(const node of root.children){
    if(!node.isMesh||node.isInstancedMesh||node.name==='Focus contour'||node.name==='Ground contact'||!node.visible)continue
    node.updateMatrix()
    const original=node.geometry,g=original.clone()
    node.geometry=g
    node.userData.undamaged=original
    const toCar=node.matrix.clone()
    // Both bus sections use local +Z forward. Work in a straightened
    // body frame, leaving the hinge and lift carriage animations intact.
    if(m.bus){
      toCar.premultiply(new T.Matrix4().makeTranslation(0,0,root.position.z))
      toCar.premultiply(new T.Matrix4().makeRotationY(Math.PI/2))
    }
    const fromCar=toCar.clone().invert()
    parts.push({node,original,g,toCar,fromCar})
  }
  return {parts,rims:m.rims,lamps:new Map(),wear:{power:0,grip:0,steer:0,axles:0,zones:{},panes:0,cuts:0}}
}
function bendFrame(m,zone,amount){
  const {end,dir,t}=zone
  const depth=m.bus?.38:m.boat?.26:m.forklift?.16:.148
  const reach=(end?m.length:m.width)*.5
  const radius=m.bus?(end?1.95:6.25):end?m.width:m.length*.55
  const p=new T.Vector3()
  for(const {g,toCar,fromCar} of m.shell.parts){
    const pos=g.attributes.position
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(toCar)
      const across=(end?p.z:p.x)-t
      const along=(end?p.x:p.z)*dir
      const pressure=ease(1-(reach-along)/min(1.25,reach*1.1))*ease(1-abs(across)/radius)
      const d=pressure*amount*depth
      if(end)p.x-=dir*d
      else p.z-=dir*d
      // Skew forks and wheel arches, but never flatten a submerged keel
      // to the street datum or pull wheels below it.
      p.y+=d*(.29+.14*sin(9*across+5*p.y))
      p.applyMatrix4(fromCar);pos.setXYZ(i,p.x,p.y,p.z)
    }
    pos.needsUpdate=true
    g.computeVertexNormals();g.computeBoundingSphere();g.boundingBox=null
  }
}
function crumple(m,zone,amount,total,glass,detach){
  const p=new T.Vector3(),col=new T.Color()
  const {end,dir,t}=zone
  let broken=false
  for(const {node,toCar,fromCar} of m.shell.parts){
    const g=node.geometry,{position:pos,color}=g.attributes,idx=g.index
    const window=!!node.material.userData?.vehicleGlass
    const cut=new Uint8Array(pos.count)
    let slice=false
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(toCar)
      const reach=(end?p.x:p.z)*dir,side=end?p.z:p.x
      const wheel=abs(p.z)>.594&&hypot(p.x-(p.x>0?1.412:-1.39),p.y-.328)<.342
      const pane=window||color&&col.fromBufferAttribute(color,i).getHex()===glassTint.getHex()
      if(glass&&pane&&reach>(end?(dir>0?.27:.62):.41)&&abs(side-t)<(total?2:1.01)){
        cut[i]=1;broken=slice=true
      }
      if(detach&&!wheel&&p.y>.16&&p.y<(end?.6:.91)&&reach>(end?1.96:.78)&&abs(side)<(end?1.1:.88)){
        cut[i]=2;slice=true
      }
      fold(p,zone,amount,total,wheel)
      p.applyMatrix4(fromCar)
      pos.setXYZ(i,p.x,p.y,p.z)
    }
    if(slice){
      const kept=[]
      for(let j=0;j<(idx?.count||pos.count);j+=3){
        const a=idx?idx.getX(j):j,b=idx?idx.getX(j+1):j+1,c=idx?idx.getX(j+2):j+2
        if(cut[a]===1||cut[b]===1||cut[c]===1||cut[a]&&cut[b]&&cut[c])continue
        kept.push(a,b,c)
      }
      g.setIndex(kept)
    }
    pos.needsUpdate=true
    g.computeVertexNormals();g.computeBoundingSphere();g.boundingBox=null
  }
  return broken
}
export function localZone(m,q){
  const c=cos(m.angle),s=sin(m.angle),dx=q.x-m.x,dz=q.z-m.z
  const u=dx*c-dz*s,w=dx*s+dz*c
  const end=abs(q.nx*c-q.nz*s)>=abs(q.nz*c+q.nx*s)
  const dir=sign(end?u:w)||1
  const scaled=openFrame(m)||m.kind==='truck'||m.kind==='van'
  const t=end?clip(w,scaled?m.width*.44:.85):clip(u,scaled?m.length*.436:1.96)
  const reach=scaled?(end?m.length*.48:m.width*.472):(end?2.16:.91)
  return {end,dir,t,s:reach,key:end?dir<0?'rear':'front':dir<0?'left':'right'}
}
export function bodywork(scene,boxes,stats,glass,ground,free){
  const fragments=[],damaged=new Set(),folds=new Map()
  // Compute one target per affected vertex. No topology changes, mesh
  // cloning or full normal rebuilds in the interpolation loop.
  function beginFold(m,zone,amount){
    finishFold(m)
    const parts=[],p=new T.Vector3()
    for(const {g,toCar,fromCar} of m.shell.parts){
      const pos=g.attributes.position,changes=[]
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(toCar)
        if(zone.dir*p.x<=zone.s-.91||abs(p.z-zone.t)>=1.41)continue
        if(abs(p.z)>.594&&hypot(p.x-(p.x>0?1.412:-1.39),p.y-.328)<.342)continue
        fold(p,zone,amount,false,false)
        p.applyMatrix4(fromCar)
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
        changes.push(i,x,y,z,p.x-x,p.y-y,p.z-z)
      }
      if(changes.length)parts.push({g,pos,changes})
    }
    if(parts.length)folds.set(m,{parts,time:0})
  }
  function finishFold(m,h=.17){
    const active=folds.get(m)
    if(!active)return
    active.time+=h
    const f=ease(active.time/.17)
    for(const {g,pos,changes:a} of active.parts){
      for(let j=0;j<a.length;j+=7)
        pos.setXYZ(a[j],a[j+1]+a[j+4]*f,a[j+2]+a[j+5]*f,a[j+3]+a[j+6]*f)
      pos.needsUpdate=true
      g.boundingBox=null
      if(f===1){g.computeVertexNormals();g.computeBoundingSphere()}
    }
    if(f===1)folds.delete(m)
  }
  function prepare(m){
    if(!m.shell){m.shell=privateBody(m);m.wear=m.shell.wear;damaged.add(m)}
    return m.shell
  }
  // One owner for crash folds, wheel removal and projectile cuts. The
  // visible surface, shadow and next ray all use the same local geometry.
  function cut(m,hit,id){
    if(m.wrecked||m.bike||m.wear?.cuts>=8||!hit)return false
    const {point,object:o,face}=hit
    if(o.userData.distantBody||o.isInstancedMesh&&o!==m.lights)return false
    const p=m.mesh.worldToLocal(point.clone())
    const lamp=o===m.lights||!openFrame(m)&&abs(p.x)>2.06&&abs(p.z)>.29&&abs(p.z)<.81&&
      abs(p.y-(p.x>0?.59:.70))<.14
    const color=o.geometry.attributes.color
    const pane=!lamp&&(o.material.userData?.vehicleGlass||color&&
      new T.Color().fromBufferAttribute(color,face.a).getHex()===glassTint.getHex())
    finishFold(m)
    const existing=m.shell,shell=prepare(m)
    let changed=false
    if(lamp&&(p.x<0||o===m.lights)&&m.lights){
      const rear=m.lights,index=o===rear?hit.instanceId:p.z>0?1:0
      if(!shell.lamps.has(index)){
        const saved=new T.Matrix4()
        rear.getMatrixAt(index,saved)
        rear.setMatrixAt(index,new T.Matrix4().makeScale(0,0,0))
        rear.instanceMatrix.needsUpdate=true
        shell.lamps.set(index,saved)
        changed=true
      }
    }
    // A brake light can be an illuminated instance just ahead of the
    // real lens. Cut its thin coloured skin, preserving the dark housing.
    let surface=hit
    if(o===m.lights&&hit.rayDirection){
      const ray=new T.Raycaster(point,hit.rayDirection,0,.12)
      surface=ray.intersectObjects(shell.parts.map(part=>part.node),false)[0]||hit
    }
    const part=shell.parts.find(q=>q.node===surface.object)
    if(part){
      const {node,g}=part,radius=pane?.172:lamp?.102:id==='vista'||id==='shotgun'?.104:.061
      const tint=g.attributes.color,i=surface.face.a
      const accept=tint&&(lamp||pane&&!node.material.userData?.vehicleGlass)?(_,j)=>
        tint.getX(i)===tint.getX(j)&&tint.getY(i)===tint.getY(j)&&tint.getZ(i)===tint.getZ(j):null
      const next=carveGeometry(g,node.matrixWorld,[{center:surface.point,radius,through:!!(pane||lamp),accept}])
      if(next){
        part.g=node.geometry=next
        g.dispose();changed=true
      }
    }
    if(!changed){if(!existing)restore(m);return false}
    m.wear.cuts++
    return pane||lamp?'glass':'vehicle'
  }
  // Folded bumper skin or torn door panel, matching the original paint.
  // One cheap convex proxy per part. Don't reclaim a slot in the player's view.
  function detach(m,q,zone,loss){
    if(fragments.length>=20)return false
    const {dir,end}=zone
    const c=cos(m.angle),s=sin(m.angle)
    const f=end?dir*1.95:.16,l=end?.28*sign(zone.t):.94*dir
    const x=m.x+c*f+s*l,z=m.z-s*f+c*l
    const panel=new T.BoxGeometry(end?.18:1.2,end?.29:.56,end?1.62:.10,4,1,6)
    const p=panel.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),w=p.getZ(i)
      p.setXYZ(i,end?u-dir*.46*w*w:u,v+.064*sin((w+u)*7),end?w:w-dir*.3*u*u)
    }
    panel.computeVertexNormals()
    const paint=m.shell.parts.find(o=>o.node.material.isMeshPhongMaterial&&!o.node.material.userData?.vehicleGlass)
    const obj=new T.Mesh(panel,new T.MeshStandardMaterial({color:paint?.node.material.color||0x525b65,metalness:.26,roughness:.48,side:T.DoubleSide}))
    obj.name=end?'Detached bumper':'Detached door skin'
    obj.rotation.y=m.angle
    scene.add(obj)
    const cross=sign(zone.t||dir)
    const b={x,z,w:.6,d:.6,h:.33,fragment:true,obj,from:m,age:0,floor:ground(m,x,z),
      y:.55,up:min(5,2+loss*.11),spin:cross*6,
      vx:m.vx*.28-q.nx*2.7-q.nz*cross*3.1,vz:m.vz*.28-q.nz*2.7+q.nx*cross*3.1}
    obj.position.set(x,b.floor+b.y,z)
    fragments.push(b);boxes.push(b)
    stats.parts=fragments.length
    return true
  }
  // Shallow rubs affect the skin of this door only. Keep them separate
  // from permanent mechanical damage, cracked panes and panel loss.
  function scuff(m,q,speed){
    if(openFrame(m)||m.wrecked||m.tumble||folds.has(m))return
    const zone=localZone(m,q)
    if(zone.end)return
    const {wear}=prepare(m)
    const scuffs=wear.scuffs??={}
    const prev=scuffs[zone.key]||0
    const amount=min(.14-prev,.038+speed*.002)
    if(amount<.005)return
    scuffs[zone.key]=prev+amount
    crumple(m,zone,amount,false,false,false)
  }
  // An oblique wall strike folds the leading bumper corner back into the
  // fender. Bound each corner separately so a sustained run along the
  // same barrier cannot strip the whole bumper or disable the drivetrain.
  function corner(m,q,loss){
    if(m.totaled||m.wrecked||loss<2.6)return
    const c=cos(m.angle),s=sin(m.angle),dx=q.x-m.x,dz=q.z-m.z
    const dir=sign(dx*c-dz*s)||1,side=sign(dx*s+dz*c)||1
    const zone={end:true,dir,t:side*m.width*.38,s:m.length*.47}
    const key=(dir>0?'front':'rear')+(side>0?'Right':'Left')
    const {wear}=prepare(m)
    const prev=wear.zones[key]||0,amount=min(.88-prev,.13+(loss-2.6)*.039)
    if(amount<.001)return
    wear.zones[key]=prev+amount
    beginFold(m,zone,amount)
    stats.dents++
    return true
  }
  function mark(m,q,loss,total=false,pair=false){
    if(m.totaled||m.wrecked||loss<2.1)return
    finishFold(m)
    prepare(m)
    const z=localZone(m,q),w=m.wear,{key,end,dir,t}=z
    const prev=w.zones[key]||0
    if(openFrame(m)){
      const amount=min(.86-prev,(loss-1.6)/max(5,min(25,m.spec.top)))
      if(amount<=.001)return
      w.zones[key]=prev+amount
      w.power=min(.4,w.power+amount*.32)
      w.steer=min(.43,w.steer+amount*.33)
      w.grip=min(.38,w.grip+amount*.22)
      bendFrame(m,z,amount)
      stats.dents++
      return true
    }
    if(pair){
      z.pair=true
      z.s=(end?m.length:m.width)*.48
    }
    const level=total?1:min(.86,prev+max(.075,(loss-1.6)/26))
    const amount=level-prev
    if(!amount&&!total)return
    w.zones[key]=level
    const axle=(end?dir>0:t>0)?2:0
    const slot=axle+((end?t:dir)>0?1:0)
    const tyre=level>=.47&&(end?abs(t)>.33:abs(t)>.68)
    if(tyre)w.axles|=1<<slot
    w.power=min(.54,w.power+amount*(end?(dir>0?.46:.23):.09))
    w.steer=min(.43,w.steer+amount*(axle?.24:.08)+(tyre?.095:0))
    w.grip=min(.47,w.grip+amount*(end?.14:.24)+(tyre?.115:0))
    // Give sheet metal more visible travel than the mechanical wear.
    // Bound repeated hits on the same panel and keep the far end intact.
    let crush=amount
    if(pair){
      const panels=w.crush??={}
      const before=panels[key]||0
      crush=min(1-before,amount*1.6+.1)
      panels[key]=before+crush
    }
    const shed=prev<.59&&level>=.59&&detach(m,q,z,loss)
    if(crumple(m,z,total?1:crush,total,level>=.38&&prev<.38,shed)){
      w.panes++;stats.shattered++
      glass.splinters(q,m,ground(m,m.x,m.z))
    }
    if(total){
      m.totaled=m.wrecked=true
      m.crushed=key
      m.lights.visible=false
      stats.totaled++
    }
    stats.dents++
    return true
  }
  function remove(i){
    const b=fragments[i]
    b.obj.removeFromParent();b.obj.geometry.dispose();b.obj.material.dispose()
    const k=boxes.indexOf(b)
    if(k>=0)boxes.splice(k,1)
    fragments.splice(i,1)
    stats.parts=fragments.length
  }
  function kick(b,m){
    if(b.age<.42&&b.from===m||b.delay>0)return
    const speed=hypot(m.vx,m.vz)
    if(speed<.08)return
    b.vx=m.vx*min(1.25,9/speed);b.vz=m.vz*min(1.25,9/speed)
    b.up=min(3,speed*.3);b.spin=speed*.36;b.delay=.16
    stats.kicks++
  }
  function update(h,player){
    for(const m of folds.keys())finishFold(m,h)
    for(let i=fragments.length-1;i>=0;i--){
      const b=fragments[i]
      b.age+=h
      if((player.x-b.x)**2+(player.z-b.z)**2>155**2){remove(i);continue}
      if(b.delay>0)b.delay-=h
      if(!b.up&&!b.vx&&!b.vz&&!b.y)continue
      const x=b.x+h*b.vx,z=b.z+h*b.vz
      if(free(b,x,z)){
        b.x=x;b.z=z;b.floor=ground(b.from,x,z)
      }else{b.vx*=-.26;b.vz*=-.26}
      b.y+=b.up*h;b.up-=h*13
      const r=b.obj.rotation
      r.x+=h*b.spin;r.y+=h*b.spin*.41
      if(b.y<0){
        b.y=0;b.up=abs(b.up)>.9?-b.up*.24:0
        b.spin*=.48
        if(!b.up){
          b.vx*=Math.exp(-h*7);b.vz*=Math.exp(-h*7)
          if(hypot(b.vx,b.vz)<.12)b.vx=b.vz=0
          r.x=Math.PI*Math.round(r.x/Math.PI)
        }
      }
      b.obj.position.set(b.x,b.floor+b.y+.124,b.z)
      const u=abs(sin(r.y)),v=abs(cos(r.y)),end=b.obj.name==='Detached bumper'
      b.w=end?1.53*u+.21*v:1.15*v+.23*u
      b.d=end?1.53*v+.21*u:1.15*u+.23*v
    }
  }
  function restore(m){
    if(!damaged.delete(m))return
    folds.delete(m)
    for(const [index,saved] of m.shell.lamps){
      m.lights.setMatrixAt(index,saved)
      m.lights.instanceMatrix.needsUpdate=true
    }
    for(const {node,g,original} of m.shell.parts){
      node.geometry=original;delete node.userData.undamaged;g.dispose()
    }
    m.rims=m.shell.rims
    if(m.totaled)m.wrecked=false
    m.wear=m.shell=m.crushed=null;m.totaled=false
  }
  function reset(){
    for(const m of damaged)restore(m)
    for(let i=fragments.length-1;i>=0;i--)remove(i)
  }
  return {mark,scuff,corner,cut,prepare,kick,update,reset,restore,get count(){return fragments.length+folds.size}}
}
