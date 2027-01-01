import * as T from 'three'
import {edgeDistance as gap} from '../creator/contract.js'
import {edge,xz} from '../malmo/places.js'
import {S} from '../stockholm/places.js'
import {edgeDistance} from '../stockholm/streets.js'
import {advance} from '../motion.js'
import {boxContact,contact} from '../impact.js'
import {afloat,automaticBerth,berthHint,coastalBerth,moorings,shoreTest,watercraft} from './coast.js'
import {waterNetwork,sameWater} from '../creator/geo-travel.js'
import {boardingSteps} from './garage.js'

const {cos,sin,abs,min,max,PI,hypot,atan2}=Math
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const interpolate=(a,b,t)=>a+(b-a)*t
const hiddenByHull=(m,x,z,r)=>{
  const c=cos(m.angle),s=sin(m.angle),u=x-m.x,v=z-m.z
  return abs(u*c-v*s)<m.length*.5+r&&abs(u*s+v*c)<m.width*.5+r
}

// A hull stays inside a single independently navigable body of water.
// Malmö's 'closed' polygons already subtract road and bridge decks. The
// original channel was cut out for the old swim controller, so reconnect
// the two exact end edges without joining *through* the crossing itself.
function nativeWaters(city,stock){
  const basins=[]
  const ships=stock?(city.data.moorings||[]).map(q=>({...q,x:q.x+S,z:q.z+S})):[]
  const piers=stock?[]:city.data.houses.filter(q=>q.id===720229||q.id===77375)
    .map(q=>q.ring.map(p=>xz(...p)))
  const rows=stock?city.data.water:city.data.ground.closed
  for(const [index,polygon] of rows.entries()){
    if(polygon[0].length>256)continue
    const [ring,...holes]=polygon.map(path=>path.map(p=>stock?[p[0]+S,p[1]+S]:xz(...p)))
    let channel=0
    if(!stock)for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length]
      if(abs(abs(u-x)-28)>.15||abs(z-v)>.15||abs((x+u)*.5-85)>.1)continue
      if(abs(z+43)<.1)channel=-1
      if(abs(z-59)<.1)channel=1
      if(!channel)continue
      const end=channel<0?11.2:33.55
      ring.splice(i+1,0,[x<85?71.45:98.55,end],[u<85?71.45:98.55,end])
      break
    }
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
    const dx=max(...xs)-min(...xs),dz=max(...zs)-min(...zs)
    if(!channel&&(min(dx,dz)<24||max(dx,dz)<86))continue
    // Keep swimmers on the actual canal datum. Elevated ornamental ponds,
    // the historic moat and the open-water horizon are deliberately absent.
    if(!stock&&Object.keys(city.data.levels).some(i=>{
      const r=city.data.ground.water[i][0]
      return polygon[0].some(p=>gap(r,...p)>=-.2)
    }))continue
    const boundary=stock?(x,z)=>edgeDistance(x-S,z-S):edge
    const wet=(x,z,r)=>gap(ring,x,z)>=r&&boundary(x,z)>=r&&
      holes.every(h=>gap(h,x,z)<=-r)&&
      !ships.some(b=>hiddenByHull(b,x,z,r))&&piers.every(ring=>gap(ring,x,z)<=-r)
    const y=stock?-1.62:channel?-4.21:-4.297
    basins.push({ring,index,wet,channel,y,stock,boundary})
  }
  return basins
}

// One bounded strip of spray. Each stamp moves in the water's frame after
// emission so the wake bends round turns and dies away when power is cut.
function wash(scene){
  // One soft, porous crest shared across all craft. Feathering avoids a
  // chain of overlapping opaque discs, at two triangles per stamp.
  const size=64,pixels=new Uint8Array(size*size*4)
  let seed=12385
  for(let i=0;i<size*size;i++){
    const u=((i%size)+.5)/32-1,v=((i>>6)+.5)/32-1
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=seed/4294967296
    const x=u+sin(v*12+u*5)*.045,y=v+sin(u*9)*.081+cos(u*17-v*7)*.04
    const edge=max(0,1-x*x-y*y)
    const lace=sin(x*14+y*7)*cos(y*18+x*5)*.18+.82
    const alpha=min(1,Math.sqrt(edge)*lace*(.15+1.35*noise))
    pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=255
    pixels[i*4+3]=alpha*255
  }
  const map=new T.DataTexture(pixels,size,size)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2),
    new T.MeshBasicMaterial({map,color:0xe4faf9,transparent:true,opacity:.58,depthWrite:false}),64)
  mesh.visible=mesh.frustumCulled=false;mesh.name='Surface wake';mesh.count=0
  scene.add(mesh)
  const mark=new T.Object3D(),pool=Array.from({length:64},()=>({life:0}))
  let last=0,n=0
  function reset(){
    for(const s of pool)s.life=0
    mesh.visible=false;mesh.count=0
  }
  function update(dt,boat,swimmer){
    const p=boat||swimmer
    if(!p&&!mesh.count)return
    const speed=p&&(boat?abs(boat.speed):swimmer.pace*2.7)
    last-=dt
    if(p&&speed>.4&&last<=0){
      last=boat?.047:.121
      const a=boat?boat.angle:swimmer.angle-PI/2,c=cos(a),s=sin(a)
      const trail=boat?boat.length*.39*Math.sign(boat.speed):.14
      for(const side of [-1,1]){
        const spread=side*(boat?boat.width*.38:.219)+.044*sin(n*5.31)
        Object.assign(pool[n++%64],{x:p.x-c*trail+s*spread,z:p.z+s*trail+c*spread,
          y:p.basin.y+.078,a,life:1,side,wide:boat?.212+.038*sin(n*6.87):.089,drift:min(2.4,.31+speed*.134+.18*sin(n*4.92))})
      }
    }
    let count=0
    for(const f of pool){
      if(f.life<=0||(f.life-=dt*.814)<=0)continue
      const age=1-f.life,w=f.wide*(1+age*3.1)*f.life
      const side=f.side*f.drift*age
      mark.position.set(f.x+sin(f.a)*side,f.y,f.z+cos(f.a)*side)
      mark.rotation.set(-PI/2,f.a+f.side*.34,0,'YXZ')
      mark.scale.set(2.58*w,w*(1.34+.5*age),1);mark.updateMatrix()
      mesh.setMatrixAt(count++,mark.matrix)
    }
    mesh.count=count;mesh.visible=!!count
    if(count)mesh.instanceMatrix.needsUpdate=true
  }
  return {update,reset}
}

export function marina(outside,p,notify){
  const boats=[],docks=[],foam=wash(outside.scene)
  const fixedSteps=new Map()
  function clear(m,x,z,a){
    if(!afloat(m.kind,x,z,a,m.basin.wet))return false
    return !boats.some(b=>b!==m&&sameWater(b.basin,m.basin)&&dist(b,{x,z})<6&&boxContact(m,x,z,a,b.wall))
  }
  // Only for a rejected high-speed step. Probe the failed hull disc to
  // estimate the bank normal. A play limit never counts as a solid bank.
  function strike(m,x,z,a){
    for(const b of boats)if(b!==m&&sameWater(b.basin,m.basin)&&hypot(b.x-x,b.z-z)<6){
      const q=boxContact(m,x,z,a,b.wall)
      if(q)return {q,other:b}
    }
    const {wet,boundary}=m.basin
    let hit
    afloat(m.kind,x,z,a,(u,v,r)=>{
      if(wet(u,v,r))return true
      if((boundary?.(u,v)??m.place?.clearance?.(u,v)??Infinity)<r+.015)return false
      let nx=0,nz=0
      for(let j=0;j<12;j++){
        const c=cos(j*PI/6),s=sin(j*PI/6)
        if(!wet(u+c*.30,v+s*.30,r)){nx+=c;nz+=s}
      }
      const len=hypot(nx,nz)
      if(len>.1)hit={q:contact(m,nx/len,nz/len,u-x,v-z,r)}
      return false
    })
    return hit
  }
  function empty(x,z,r=.37){
    for(const b of outside.boxes){
      if(b.broken||b.channel||b.h<.11||abs(b.x-x)>b.w*.5+r||abs(b.z-z)>b.d*.5+r)continue
      // The centre of the old channel is marked impassable to vehicles,
      // but does not close either of its dry quays.
      if(b.x===85&&b.w>=27)continue
      return false
    }
    return !outside.people.some(o=>o.g?.visible&&hypot(o.x-x,o.z-z)<r+.34)
  }
  function valid(d){
    return d.basin.dry(d.x,d.z,.39)&&empty(d.x,d.z)
  }
  function add(m){
    boats.push(m)
    const {basin,landing:d}=m,key=Math.round(10*basin.y)
    if(!fixedSteps.has(key))fixedSteps.set(key,boardingSteps(basin.y))
    const steps=fixedSteps.get(key).clone()
    steps.position.set(d.edgeX,0,d.edgeZ)
    steps.rotation.y=atan2(-d.nx,-d.nz)
    steps.name='Quay ladder'
    outside.scene.add(steps)
    Object.assign(d,{steps,basin,m})
    docks.push(d)
  }
  function remove(m){
    const i=boats.indexOf(m)
    if(i<0)return
    m.landing.steps.removeFromParent()
    docks.splice(i,1);boats.splice(i,1)
  }
  function native(city,stock,install){
    const waters=nativeWaters(city,stock)
    const occupied=(x,z)=>docks.some(d=>hypot(d.x-x,d.z-z)<6)
    for(const b of waters)b.dry=(x,z,r)=>stock?city.street(x-S,z-S,r):
      city.nav.safe(x,z,0,r)&&city.nav.ground(x,z)==null
    if(!stock){
      const basin=waters.find(b=>b.channel===-1)
      if(basin){
        for(const [kind,z] of [['speedboat',6.5],['jetski',-1.09]]){
          const landing={x:70.51,z,nx:-1,nz:0,edgeX:71.45,edgeZ:z}
          if(!basin.dry(landing.x,z,.4)||!empty(landing.x,z))continue
          install(kind,{x:kind==='jetski'?73.21:73.58,z,angle:PI/2-.305,id:'Central-'+kind,basin,landing})
        }
      }
    }
    // Rank nearby eligible reaches once. No atlas, network or procedural
    // placement work in the active steering loop.
    const origins=stock?[[45,447],[-604,277],[405,723],[-401,727]]:[[70,37],[-138,83],[131,398]]
    const centre=stock?S:0
    for(const [i,[u,v]] of origins.entries()){
      const x=u+centre,z=v+centre,kind=i%2?'speedboat':'jetski'
      const candidates=[]
      for(const b of waters){
        if(!stock&&i===0&&b.channel!==1)continue
        if(abs(gap(b.ring,x,z))>135)continue
        const safe=(a,c,r)=>b.dry(a,c,r)&&empty(a,c,r)&&!occupied(a,c)
        for(const q of moorings(kind,b.ring,b.wet,safe)){
          if(dist(q,{x,z})>146)continue
          candidates.push({...q,basin:b})
        }
      }
      candidates.sort((a,b)=>dist(a,{x,z})-dist(b,{x,z}))
      for(const q of candidates){
        if(install(kind,{...q,stock,id:(stock?'STO':'MMA')+'-quay-'+i}))break
      }
    }
  }

  const addWater=waterNetwork()
  function creator(asset,install,rows){
    const {pkg,site,world,here,blocks}=asset
    const patches=pkg.street?.patches||[]
    if(!patches.some(p=>p.surface==='water'))return
    const launches=rows.filter(q=>watercraft(q.kind))
    const occupied=(x,z,r)=>docks.some(d=>hypot(d.x-x,d.z-z)<r)
    if(!launches.length&&!asset.play){
      const obstacles=blocks.slice()
      for(const m of outside.fleet){
        if(m.place!==asset||m.boat)continue
        for(const o of m.spans||m.sections||[]){
          const [x,z]=here(o.x,o.z)
          const c=abs(cos(asset.angle)),s=abs(sin(asset.angle))
          obstacles.push({x,z,w:o.w*c+o.d*s,d:o.w*s+o.d*c})
        }
      }
      const auto=automaticBerth(pkg,site,rows,obstacles,here(asset.startX,asset.startZ),q=>{
        const [x,z]=world(q.x,q.z)
        return !occupied(x,z,5.5)&&empty(x,z)
      })
      if(auto)launches.push(auto)
    }
    const waters=new Map()
    let count=0
    for(const q of launches){
      const d=q.access||coastalBerth(pkg,site,q,blocks)
      if(!d)continue
      const {index}=d
      if(!waters.has(index)){
        const {wet,dry}=shoreTest(site,patches[index].ring,blocks,patches[index].holes)
        waters.set(index,{y:asset.street?.depth?-asset.street.depth:(site.kind==='area'?-.012:.0025)+index*.00005,place:asset,
          wet:(x,z,r)=>wet(...here(x,z),r),dry:(x,z,r)=>dry(...here(x,z),r)})
      }
      const [x,z]=world(q.x,q.z),[a,b]=world(d.x,d.z),[X,Z]=world(d.edgeX,d.edgeZ)
      if(occupied(a,b,2.1))continue
      const D=hypot(a-X,b-Z)
      const landing={x:a,z:b,nx:(a-X)/D,nz:(b-Z)/D,edgeX:X,edgeZ:Z}
      if(install(q.kind,{id:q.id,x,z,angle:asset.angle+q.turn*PI/180,basin:waters.get(index),landing,place:asset}))count++
    }
    asset.berthHint=count?null:berthHint
    const patch=patches[0]
    if(!site.units||!patch?.holes)return
    if(!waters.has(0)){
      const {wet,dry}=shoreTest(site,patch.ring,blocks,patch.holes)
      waters.set(0,{y:-asset.street.depth,place:asset,wet:(x,z,r)=>wet(...here(x,z),r),dry:(x,z,r)=>dry(...here(x,z),r)})
    }
    return addWater(asset,waters.get(0),patch)
  }

  function wetPath(b,x,z,u,v,ignore=null){
    const n=Math.ceil(hypot(x-u,z-v)/.24)
    for(let i=1;i<=n;i++){
      const X=interpolate(x,u,i/n),Z=interpolate(z,v,i/n)
      if(!b.wet(X,Z,.16)||boats.some(o=>sameWater(o.basin,b)&&o!==ignore&&hiddenByHull(o,X,Z,.16)))return false
    }
    return true
  }
  function nearest(q,limit=Infinity,basin=q.basin){
    let best
    for(const d of docks){
      if(basin&&!sameWater(basin,d.basin))continue
      const r=hypot(q.x-d.edgeX,q.z-d.edgeZ)
      if(r>=limit)continue
      if(!basin&&dist(q,d)>1.49)continue
      best=d;limit=r
    }
    return best
  }
  function atDock(){
    if(p.dive||p.climb||!p.swimming&&abs(p.level)>.47)return null
    const d=nearest(p,p.swimming?2.16:2.41,p.swimming?p.basin:null)
    if(!d||!valid(d))return null
    if(p.swimming){
      if(!wetPath(d.basin,p.x,p.z,d.edgeX-d.nx*.42,d.edgeZ-d.nz*.42))return null
    }else{
      for(const t of [.33,.67])if(!empty(interpolate(p.x,d.x,t),interpolate(p.z,d.z,t),.29))return null
    }
    return d
  }
  function canBoard(m){
    if(m.wrecked||p.dive||p.climb)return false
    if(p.swimming)return sameWater(p.basin,m.basin)&&hiddenByHull(m,p.x,p.z,1.51)&&
      wetPath(m.basin,p.x,p.z,m.x,m.z,m)
    const d=atDock()
    return !!d&&sameWater(d.basin,m.basin)&&docking(m,d)
  }
  function docking(m,d){
    return hypot(m.x-d.edgeX,m.z-d.edgeZ)<3.15&&valid(d)&&
      wetPath(m.basin,m.x,m.z,d.edgeX-.42*d.nx,d.edgeZ-.42*d.nz,m)
  }
  function swimFree(b,x,z){
    return b.wet(x,z,.37)&&!boats.some(o=>sameWater(o.basin,b)&&hiddenByHull(o,x,z,.27))
  }
  function egress(m){
    const d=nearest(m,3.15)
    if(d&&docking(m,d))return {dock:d,x:d.x,z:d.z,level:0,angle:atan2(d.nx,d.nz)}
    for(const side of [-1,1])for(const offset of [0,.62,-.62]){
      const r=(m.width*.5+.62)*side,c=cos(m.angle),s=sin(m.angle)
      const x=m.x+r*s+offset*c,z=m.z+r*c-offset*s
      if(swimFree(m.basin,x,z)&&wetPath(m.basin,m.x,m.z,x,z,m))
        return {x,z,level:m.basin.y-1.29,swimming:true,angle:atan2(m.x-x,m.z-z)}
    }
    notify('Move away from the bank to step off',1200)
    return null
  }
  function climb(d){
    if(!d||d!==atDock())return false
    const leaving=p.swimming,b=d.basin
    let x=d.x,z=d.z
    if(!leaving){
      for(const spread of [0,.5,-.5,.9,-.9]){
        x=d.edgeX-d.nx*.526+d.nz*spread;z=d.edgeZ-d.nz*.526-d.nx*spread
        if(swimFree(b,x,z))break
      }
      if(!swimFree(b,x,z)){notify('Move the boat clear of the ladder',950);return false}
    }
    p.climb={fromX:p.x,fromZ:p.z,fromY:p.level,x,z,level:p.level,toY:leaving?0:b.y-1.29,t:0,leaving,d}
    Object.assign(p,{swimming:true,dive:0,entrySpeed:1.75,basin:b,angle:atan2(d.nx,d.nz),bridgeSide:0})
    return true
  }
  function swim(dx,dz,dt){
    if(!p.swimming)return false
    if(!p.basin){
      // Original walk-in gaps and bridge dives stay live.
      p.basin=docks.find(d=>d.basin.channel&&d.basin.wet(p.x,p.z,.12))?.basin
      if(!p.basin)return false
    }
    if(p.dive>0){
      const step=min(dt,p.dive)
      p.dive=max(0,p.dive-step)
      advance(p,p.bridgeSide?0:step*2.45,(p.bridgeSide||0)*step*1.5,[],dt,(x,z)=>swimFree(p.basin,x,z))
      return true
    }
    const a=p.climb
    if(a){
      const t=a.t=min(1,a.t+dt/(.47+abs(a.toY-a.fromY)*.099)),k=t*t*(3-2*t)
      const v=a.leaving?k:1-k
      const toe=min(1,2.4*v),reach=max(0,(v-.68)/.32)
      const d=a.d
      p.x=interpolate(a.leaving?a.fromX:a.x,d.edgeX-.416*d.nx,toe)+reach*d.nx*1.316
      p.z=interpolate(a.leaving?a.fromZ:a.z,d.edgeZ-.416*d.nz,toe)+reach*d.nz*1.316
      a.level=interpolate(a.fromY,a.toY,k)
      if(t===1){
        if(a.leaving&&!valid(d)){p.x=d.edgeX-.46*d.nx;p.z=d.edgeZ-.46*d.nz}
        else {p.x=a.x;p.z=a.z;p.swimming=!a.leaving}
        p.climb=null
      }
      return true
    }
    const b=p.basin
    advance(p,dx,dz,[],dt,(x,z)=>swimFree(b,x,z))
    if(b.channel&&p.x<=72.13&&dx<0&&abs((p.z+41)%3.8-1.9)<1.25&&p.z>=-3&&p.z<=56){
      if(b.dry(70,p.z,.41)&&empty(70,p.z)){
        p.swimming=false;p.x=70;p.bridgeSide=0;p.basin=null
      }
    }
    return true
  }
  function hint(yaw,q=p){
    if(p.climb)return p.climb.leaving?'Climbing out…':'Entering water…'
    const d=nearest(q)
    if(!d)return ''
    const dx=d.edgeX-q.x,dz=d.edgeZ-q.z
    const angle=atan2(-dx,-dz)-yaw
    const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(angle*4/PI)+8)&7]
    return (q.boat?'Ladder':'Swimming · Ladder')+' '+Math.ceil(hypot(dx,dz))+' m '+arrow
  }
  function protect(cam,boat){
    // On the high quay a normal shoulder view points through the deck.
    // Looking down over the ladder must show the boat below the lip.
    if(!boat&&!p.swimming&&abs(p.level)<.48){
      const d=nearest(p,2.4,null)
      if(!d||d.basin.y>-.6)return
      const x=cam.x-p.x,z=cam.z-p.z,arm=hypot(x,z)||.01
      const toward=(d.nx*x+d.nz*z)/arm
      const k=T.MathUtils.smoothstep(toward,.51,.94)*(1-T.MathUtils.smoothstep(dist(d,p),.41,1.48))
      if(k>0){
        const back=min(arm,.92)
        cam.x=interpolate(cam.x,p.x+x*back/arm,k);cam.z=interpolate(cam.z,p.z+z*back/arm,k)
        const height=3.94-.46*d.basin.y
        cam.pitch=interpolate(cam.pitch,-atan2(height+.6,back+1.23),k)
        cam.y=interpolate(cam.y,height,k)
      }
      return
    }
    const b=boat?.basin||p.swimming&&p.basin
    if(!b||p.dive||boat&&!b.wet(p.x,p.z,.13))return
    const dx=cam.x-p.x,dz=cam.z-p.z,len=hypot(dx,dz)
    if(len<.01)return
    const origin=p.climb?p.level+1.5:b.y+(boat?.97:.21)
    // Keep an overhead view as the shoulders clear the coping. Near the
    // bottom, the normal water boom takes over without crossing the quay.
    const climbing=p.climb&&b.y<-.6?T.MathUtils.smoothstep(p.level,b.y-1.29,-.45):0
    const clear=t=>b.wet(p.x+dx*t/len,p.z+dz*t/len,.32)
    let arm=0
    while(arm<len){
      const t=min(len,arm+.24)
      if(!clear(t)){
        // Keep the last clear sample, including the near-plane margin.
        // Stepping back a constant distance from the *first blocked*
        // sample could leave the lens buried inside the wall or ladder.
        if(clear(arm))for(const step of [.12,.06,.03])if(arm+step<t&&clear(arm+step))arm+=step
        break
      }
      arm=t
    }
    if(arm>=len&&!climbing)return
    let rise=cam.y+max(0,(boat?4:2)-arm)*.37
    if(climbing){
      const d=p.climb.d
      const back=T.MathUtils.smoothstep((dx*d.nx+dz*d.nz)/len,.35,.92)
      const over=back*T.MathUtils.smoothstep(p.level,-1.7,-.45)
      rise=interpolate(rise,max(rise,3.94-.46*b.y),climbing)
      arm=interpolate(arm,.92,over)
    }
    cam.x=p.x+arm*dx/len;cam.z=p.z+arm*dz/len;cam.y=rise
    cam.pitch=-atan2(rise-origin,arm)
  }
  function update(dt,show,v){
    for(const d of docks)d.steps.visible=show&&abs(p.x-d.x)<152&&abs(p.z-d.z)<152
    if(!p.swimming){p.basin=null;p.climb=null}
    if(show)foam.update(dt,v?.boat?v:null,p.swimming&&p.basin&&!p.climb?p:null)
    else foam.reset()
  }
  function reset(){p.basin=p.climb=null;foam.reset()}
  return {native,creator,add,remove,atDock,valid,canBoard,swim,climb,egress,clear,strike,protect,update,reset,hint,docks}
}
