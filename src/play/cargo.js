import {Vector3,MathUtils,Matrix4} from 'three'
import {carveGeometry} from '../rooms/solid-cut.js'
import {grip} from '../gestures.js'
import {PROPS} from './catalog.js'
import {gearModel} from './gear-art.js'
import {action,choice} from '../interaction.js'
import {sound} from '../soundscape.js'
import {unobstructed} from '../motion.js'

const {cos,sin,abs,hypot,atan2,min,max,ceil,exp,PI}=Math
const {smoothstep:ease,lerp}=MathUtils
// The bar runs across the back of the basket (see gear-art). Both the
// walking body and the basket need space, including during a tight turn.
const barHeight=1.005,barZ=-.488,handleDistance=.996
const mass={light:1,medium:2.5,heavy:5}
const strength=id=>id==='football'?1.5:1
const maxActive=12,cell=36
const tile=(x,z)=>Math.floor(x/cell)+':'+Math.floor(z/cell)
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const grounded=(a,b)=>abs((a.level||0)-(b.level||0))<.67
const remove=(list,b)=>{const i=list.indexOf(b);if(i!==-1)list.splice(i,1)}
const stopped=b=>b.broken||b.lifted||b.taken||b.riding
const solid=b=>!b.broken&&!b.taken&&!b.fragment
const occupies=(b,x,z,w,d)=>abs(b.x-x)<(b.w+w)*.5&&abs(b.z-z)<(b.d+d)*.5

// The player's normal movement, lifts and vehicles keep their own simulation.
// Sleepers have no tick. Only local bodies join the existing collision lists.
// A held object and its ground collider are two states of one prop.
export function cargo({outside,player:p,pavements,safe,visible,notify,seat,onHit,fx,perform,vehicle,blockers=()=>outside.boxes}){
  const {scene,boxes}=outside
  const cells=new Map(),placed=new Map(),moving=new Set(),advancing=[],candidates=[]
  const nearby=outside.cargo=new Set()
  const extracted=new Set(),nudged=new Map()
  const palm=new Vector3(),target=new Vector3()
  let ballFrame
  let held=null,ridden=null,speed=0,braking=false,approach=false,recoil=0,swivel=0
  let lastX=Infinity,lastZ=Infinity,lastY=Infinity,dirty=false
  function reindex(b){
    const key=tile(b.x,b.z)
    if(key===b.cell)return
    if(b.cell&&cells.get(b.cell)?.delete(b)&&!cells.get(b.cell).size)cells.delete(b.cell)
    if(!cells.has(key))cells.set(key,new Set())
    cells.get(key).add(b);b.cell=key
    dirty=true
  }
  // Gear prototypes are shared across the city. Keep only a handful of
  // local contacts when the prop leaves the streamed neighbourhood.
  const identity=new Matrix4()
  function recut(b,cuts){
    const m=b.mesh,source=b.intact||m.geometry
    const next=carveGeometry(source,identity,cuts)
    if(!next)return
    if(b.intact)m.geometry.dispose()
    b.cuts=cuts;b.intact=source
    m.geometry=next
  }
  function restore(b){
    if(!b.intact)return
    b.mesh.geometry.dispose()
    b.mesh.geometry=b.intact
    b.intact=null
  }
  function attach(b){
    if(nearby.has(b))return
    nearby.add(b)
    b.mesh=gearModel(b.id)
    if(b.cuts)recut(b,b.cuts)
    scene.add(b.mesh)
    boxes.push(b)
    if(pavements!==boxes)pavements.push(b)
    pose(b)
  }
  function detach(b){
    if(!nearby.delete(b))return
    remove(boxes,b);remove(pavements,b)
    restore(b)
    b.mesh.removeFromParent()
    if(b.mesh.isMesh)b.mesh.material.dispose()
    b.mesh=null
  }
  function bounds(b){
    const {w,d}=PROPS[b.id],c=abs(cos(b.yaw)),s=abs(sin(b.yaw))
    b.w=w*c+d*s;b.d=w*s+d*c
    if(b.id==='bench')b.seat=b.yaw
  }
  function pose(b){
    const m=b.mesh
    if(!m)return
    if(b===held){
      if(m.parent!==p.trunk)p.trunk.add(m)
      const ball=b.id==='football'
      m.position.set(0,ball?.25:-.054,ball?.372:.489)
      m.rotation.set(ball?0:-.18,ball?b.yaw:PI/2,0)
      m.visible=p.g.visible
      return
    }
    if(m.parent!==scene)scene.add(m)
    const ball=b.id==='football'
    m.position.set(b.x,b.level+(b.rise||0)+(ball?.135:0),b.z)
    if(b.scatter){
      const t=min(1,b.age/.92),f=b.scatter
      m.position.x+=f.dx*t*(2-t);m.position.z+=f.dz*t*(2-t)
      m.position.y+=t*(1-t)*f.lift
      m.rotation.set(t*2.78*f.sign,b.yaw+t*1.1,t*1.49,'YXZ')
      m.scale.setScalar(min(1,(1-t)*6))
      return
    }
    m.rotation.set(ball?b.roll:0,b.yaw,ball?b.spin:0,'YXZ')
  }
  function sync(force=false){
    // Re-evaluate only after actual travel, a level change or a placement.
    if(!force&&!dirty&&abs(p.x-lastX)+abs(p.z-lastZ)<3&&abs((p.level||0)-lastY)<.75)return
    lastX=p.x;lastZ=p.z;lastY=p.level||0;dirty=false
    const list=[]
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=cells.get(tile(p.x+i*cell,p.z+j*cell))
      if(group)for(const b of group){
        if(!grounded(b,p)||b.destroyed||distance(p,b)>31)continue
        list.push(b)
      }
    }
    list.sort((a,b)=>distance(a,p)-distance(b,p))
    const keep=new Set(list.slice(0,16))
    for(const b of nearby)if(!keep.has(b)&&b!==held&&b!==ridden&&!b.lifted&&!b.taken&&!moving.has(b))detach(b)
    for(const b of keep)attach(b)
    for(const b of nearby){
      // A legacy room editor may rebuild the tail of these arrays.
      if(!boxes.includes(b))boxes.push(b)
      if(!pavements.includes(b))pavements.push(b)
    }
  }
  function stop(b){
    moving.delete(b)
    b.vx=b.vy=b.vz=b.rise=0;b.struck=null
    reindex(b);pose(b)
    dirty=true
  }
  function envClear(b,x,z,ignoreActor=false,from=b){
    if(!safe(x,z,from.level,from.x,from.z))return false
    const w=b.w,d=b.d
    if(!ignoreActor&&grounded(p,from)&&occupies(pad,x,z,w,d))return false
    return !blockers().some(a=>a!==b&&solid(a)&&occupies(a,x,z,w,d))
  }
  const pad={get x(){return p.x},get z(){return p.z},w:.47,d:.47}
  function releasePoint(b){
    // Try both sides before falling back to the last place it stood.
    const dist=.49+hypot(b.w,b.d)*.5
    for(const offset of [0,.71,-.71,1.52,-1.52,PI]){
      const x=p.x+dist*sin(p.angle+offset),z=p.z+dist*cos(p.angle+offset)
      if(envClear(b,x,z,false,p)&&unobstructed(p,{x,z},blockers()))return {x,z,level:p.level||0}
    }
    return null
  }
  function launch(b,vx,vz,vy=0,rise=0){
    if(stopped(b)||b.anchored||!Number.isFinite(vx+vy+vz))return false
    if(!moving.has(b)&&moving.size>=maxActive)return false
    const k=min(1,13*strength(b.id)/max(1,hypot(vx,vz)))/mass[b.weight]
    b.vx=vx*k;b.vy=vy;b.vz=vz*k;b.rise=rise;b.age=0;b.struck=null
    moving.add(b)
    return true
  }
  function cleared(b){
    moving.delete(b);b.scatter=null;b.broken=b.destroyed=true
    b.mesh.visible=false;b.mesh.scale.setScalar(1);dirty=true
  }
  function place({id,x,z,level=0,yaw=0,key}){
    if(!Object.hasOwn(PROPS,id)||![x,z,level,yaw].every(Number.isFinite))return ()=>{}
    const source=key||[id,x,z,level].join(':')
    if(placed.has(source))return ()=>{}
    const b={id,...PROPS[id],x,z,level,yaw,home:{x,z,level,yaw},roll:0,spin:0,cargo:true,kind:'cargo',
      get liftable(){return !stopped(this)&&!this.anchored&&this.weight!=='light'},
      lift(x,y,z){
        if((!this.lifted&&!this.liftable)||![x,y,z].every(Number.isFinite))return false
        if(!this.lifted)stop(this)
        this.lifted=this.broken=true
        this.x=x;this.z=z;this.rise=y
        pose(this)
        return true
      },
      release(x,y,z){
        if(!this.lifted||![x,y,z].every(Number.isFinite))return false
        this.lifted=this.broken=false
        this.x=x;this.z=z;this.rise=0
        if(y>.01)launch(this,0,0,0,y)
        reindex(this);pose(this)
        return true
      },
      strikeCar(vx,vz){
        if(this===ridden)return this.push(vx,vz)
        const v=hypot(vx,vz)
        if(id==='vending'||!this.mesh||stopped(this)||!Number.isFinite(v)||v<.001)return false
        // Keep the normal push/throw pool bounded. Clear a previous
        // impact if an entire terrace is swept in one frame.
        if(!moving.has(this)&&moving.size>=maxActive){
          const taken=[...moving].find(q=>q.scatter)
          if(taken)cleared(taken)
          else{fx.scatter(this,this.material);cleared(this);return true}
        }
        const sign=sin(this.x*53+this.z*37)<0?-1:1,span=min(5.5,2+v*.194)/v
        this.age=0;this.vx=this.vz=0;this.broken=true
        this.scatter={sign,dx:(.69*vx+sign*.72*vz)*span,dz:(.69*vz-sign*.72*vx)*span,lift:min(6.5,2.9+v*.213)}
        moving.add(this)
        return true
      },
      push(vx,vz){
        if(this===ridden){
          cartBump(this,vx,vz);return true
        }
        if(!launch(this,vx,vz,0,this.rise||0))return false
        if(id==='cart')this.spin=max(-5,min(5,(vx*cos(this.yaw)-vz*sin(this.yaw))*.78))
        return true
      }
    }
    Object.defineProperty(b,'wall',{value:b})
    bounds(b)
    placed.set(source,b);reindex(b)
    return ()=>{
      if(placed.get(source)!==b)return
      if(b===held)held=null
      if(b===ridden)ridden=null
      b.broken=b.destroyed=true;b.lifted=false
      moving.delete(b);detach(b)
      if(cells.get(b.cell)?.delete(b)&&!cells.get(b.cell).size)cells.delete(b.cell)
      placed.delete(source);dirty=true
    }
  }
  function select(centre,aim){
    let best=null,angle=aim?.115:.26
    for(const b of nearby){
      if(stopped(b)||!grounded(p,b)||!b.mesh?.visible)continue
      const d=distance(p,b)
      if(d>2.42+max(b.w,b.d)*.4||!visible(b))continue
      const h=b.level+b.h/2+(b.rise||0)
      const score=centre(b,h,b.h*.5)+d*.002
      if(!Number.isFinite(score)||score>angle)continue
      // Local bodies can themselves block sight. Don't test against the
      // target's own box, even for tall fixtures.
      if(!unobstructed(p,b,blockers().filter(o=>o!==b)))continue
      best=b;angle=score
    }
    return best?{b:best,angle}:null
  }
  function menu(b){
    if(held)return choice(held,action('useHeld',held.id==='football'?'Kick ball':'Throw chair'),action('dropHeld','Drop'))
    if(ridden)return choice(ridden,action('leaveCart','Let go'),action('brakeCart','Brake'))
    if(!b||stopped(b))return null
    if(b.weight==='light')return choice(b,action('carry','Pick up '+(b.id==='chair'?'chair':'ball')),
      action('push',b.id==='football'?'Kick':'Push'))
    if(b.id==='cart')return choice(b,action('push','Push cart'),action('rideCart','Steer cart'))
    if(b.id==='vending')return choice(b,action('vend','Press button'),action('rattle','Rattle'))
    if(b.id==='sign')return choice(b,action('rattle','Tap sign'),action('breakFixture','Bend sign',-1))
    if(b.id==='bench')return choice(b,action('sitHere','Sit'),action('push','Push bench'))
    return choice(b,action('push','Push '+b.label.toLowerCase()),action('rattle','Knock'))
  }
  function dismount(){
    const b=ridden
    if(!b)return false
    b.riding=false;ridden=null;speed=swivel=recoil=0;p.pace=0
    bounds(b);stop(b)
    return true
  }
  function putDown(toss,force=false){
    const b=held
    if(!b)return false
    const spot=releasePoint(b)
    if(!spot&&!force){notify('No room here',850);return false}
    held=null;b.broken=false
    Object.assign(b,spot||b.home)
    if(!toss||!launch(b,9*sin(p.angle),9*cos(p.angle),3.7,1.04))stop(b)
    pose(b)
    sound.play(toss?'swish':'click',p)
    return true
  }
  function hit(b,dx,dz,force=8,breakable=false,contact=null){
    if(!b||stopped(b))return false
    const ball=b.id==='football'
    if(!ball&&contact&&contact.object===b.mesh&&b.mesh.isMesh&&!(b.anchored&&breakable)&&!(b.cuts?.length>=6)){
      const center=b.mesh.worldToLocal(contact.point.clone())
      recut(b,[...(b.cuts||[]),{center,radius:force>=14?.123:.064}])
    }
    const k=force/(hypot(dx,dz)||1)
    if(b.anchored){
      if(!breakable||b.destroyed)return false
      b.destroyed=b.broken=true
      fx.scatter(b,b.material)
      b.mesh.visible=false
      dirty=true
    }else if(!launch(b,k*dx,k*dz,ball?4.6:b.weight==='light'?1.1:0))return false
    sound.play(ball?'thud':b.material==='wood'?'wood':'metal',b,.8,ball?1.35:1)
    return true
  }
  // Keep the ground collider until the hands arrive. A roll-away, interruption
  // or blocked approach cannot silently transfer a distant prop into the hand.
  function football(b,pickup){
    const volley=b===held
    const point=volley?{x:p.x+.50*sin(p.angle),z:p.z+.50*cos(p.angle)}:{x:b.x,z:b.z}
    const free=()=>envClear(b,point.x,point.z,false,p)&&unobstructed(p,point,blockers())
    if(volley&&!free()){notify('No room to kick here',850);return false}
    const frame={b,pickup,volley,point}
    return perform(pickup?'touch':'kick',point,()=>{
      if(!nearby.has(b)||!b.mesh||b.destroyed||p.swimming)return
      if(volley){
        if(held!==b||!free()||moving.size>=maxActive)return
        Object.assign(b,point,{level:p.level||0,broken:false})
        held=null
      }else if(stopped(b)||held||ridden||!visible(b)||!grounded(p,b)||distance(point,b)>.145||
        distance(p,b)>.6||b.rise>.14)return
      if(pickup){
        stop(b);held=b;b.broken=true
        sound.play('cloth',p);pose(b)
      }else if(hit(b,b.x-p.x,b.z-p.z,12)&&volley)b.rise=.11
    },{
      distance:.47,reach:.56,stationary:volley,duration:pickup?.82:.68,
      step:(x,z)=>safe(x,z,p.level||0,p.x,p.z)&&!outside.people.some(o=>o.g.visible&&grounded(o,p)&&hypot(o.x-x,o.z-z)<.59),
      pose(t){frame.t=t;ballFrame=frame}
    })!==false
  }
  function cradle(b,w=1){
    b.mesh.getWorldPosition(target)
    for(const l of p.limbs){
      palm.copy(target)
      palm.x+=cos(p.angle)*l.s*.132;palm.z-=sin(p.angle)*l.s*.132
      grip(l,palm,w);l.grip?.(.44*w)
    }
  }
  function ballPose({b,pickup,volley,t,point}){
    if(!b.mesh?.visible||p.action)return
    const w=ease(t,0,.42)*(1-ease(t,.53,1))
    if(pickup){
      // Fold both legs, reach to the ball and raise it from its actual
      // position without changing the model or the underlying inventory.
      p.body.position.y-=.40*w
      p.trunk.rotation.set(.99*w,0,0)
      for(const l of p.limbs){
        l.hip.rotation.set(-1.04*w,0,l.s*.12*w)
        l.knee.rotation.x=2.06*w
        if(l.foot)l.foot.rotation.x=-1.02*w
      }
      if(held===b){
        target.set(b.x,b.level+.135,b.z)
        b.mesh.position.lerp(p.trunk.worldToLocal(target),1-ease(t,.48,.94))
      }
      cradle(b,ease(t,0,.43))
      return
    }
    // Plant, swing through low at contact (.48), then let the kicking
    // foot continue the arc. A ball in hand first falls into the swing.
    const kick=ease(t,.31,.64)*(1-ease(t,.69,1))
    const wind=ease(t,0,.29)*(1-ease(t,.3,.49))
    const weight=ease(t,0,.29)*(1-ease(t,.7,1))
    p.trunk.rotation.x+=.12*wind-.22*kick
    p.trunk.rotation.y+=.31*wind-.34*kick
    for(const l of p.limbs){
      if(l.s<0){
        l.hip.rotation.set(.29*wind-1.11*kick,0,.10*weight)
        l.knee.rotation.x=.075+1.12*wind+.19*kick
        if(l.foot)l.foot.rotation.x=.28*weight
      }
      l.arm.rotation.z+=l.s*.52*weight
      l.arm.rotation.x+=l.s*(.73*wind-.85*kick)
    }
    if(volley&&held===b){
      target.set(point.x,(p.level||0)+.245,point.z)
      b.mesh.position.lerp(p.trunk.worldToLocal(target),min(1,(t/.48)**2))
      cradle(b,1-ease(t,.06,.33))
    }
  }
  function takeChair(b,carry){
    if(held||ridden||!b?.extractChair||distance(p,b)>3.22||b.taken||!visible(b)||
      !b.extractChair())return false
    const release=place({id:'chair',x:b.x,z:b.z,yaw:b.seat||0,level:p.level||0,key:b})
    extracted.add(release)
    const chair=placed.get(b)
    attach(chair)
    return act(carry?'carry':'push',chair)
  }
  // Existing searchable bins retain their search identity, body, lid and
  // reward. District fixtures use their own batched knock-over animation.
  function pushBin(b){
    if(!b||b.kind!=='bin'||b.broken||distance(p,b)>2.49||!visible(b))return false
    const angle=atan2(b.x-p.x,b.z-p.z)
    if(b.knock)return b.knock(sin(angle)*4,cos(angle)*4)
    if(!b.model)return false
    if(!nudged.has(b))nudged.set(b,{x:b.x,z:b.z})
    const state=nudged.get(b)
    b.level=0
    state.dx=sin(angle);state.dz=cos(angle);state.left=.46
    return true
  }
  function nudge(dt){
    for(const [b,s] of nudged){
      if(b.broken||!s.left)continue
      const d=min(.16,dt*s.left*6)
      const x=b.x+s.dx*d,z=b.z+s.dz*d
      s.left=max(0,s.left-dt)
      if(!envClear(b,x,z)){s.left=0;continue}
      b.x=x;b.z=z;b.model.position.set(x,0,z)
    }
  }
  function act(id,b){
    if(ridden){
      if(id==='leaveCart')return dismount()
      if(id==='brakeCart'){braking=true;speed=0;return true}
      return false
    }
    if(held?.id==='football'&&id==='useHeld')return football(held,false)
    if(held)return (id==='dropHeld'||id==='useHeld')&&putDown(id==='useHeld')
    if(id==='takeChair'||id==='pushChair')return takeChair(b,id==='takeChair')
    if(!b||!nearby.has(b)||stopped(b)||distance(p,b)>3.22||!visible(b))return false
    if(b.id==='football'&&(id==='carry'||id==='push'))return football(b,id==='carry')
    if(id==='carry'&&b.weight==='light'){
      held=b;stop(b);b.broken=true
      sound.play('cloth',p);pose(b);return true
    }
    if(id==='rideCart'&&b.id==='cart'){
      // Turn the handle towards the player, then walk to it. Never move
      // the player through the basket, even from its original front.
      const old=b.yaw
      b.yaw=atan2(b.x-p.x,b.z-p.z);bounds(b)
      const x=b.x-handleDistance*sin(b.yaw),z=b.z-handleDistance*cos(b.yaw)
      const n=max(1,ceil(hypot(p.x-x,p.z-z)/.1))
      const blocked=()=>{b.yaw=old;bounds(b);notify('Approach the cart from a clear side',900);return false}
      if(!grounded(b,p)||!envClear(b,b.x,b.z,true))return blocked()
      for(let i=1;i<=n;i++)if(!standing(b,lerp(p.x,x,i/n),lerp(p.z,z,i/n)))return blocked()
      stop(b);ridden=b;b.riding=true;speed=swivel=recoil=0;braking=false
      p.angle=b.yaw;approach=true;p.reverse=false
      sound.play('metal',b,.53);return true
    }
    if(id==='push')return hit(b,b.x-p.x,b.z-p.z,8)
    if(id==='sitHere')return seat.sit(b,pavements,outside.people)
    if(id==='breakFixture')return hit(b,0,0,0,true)
    if(id==='vend'||id==='rattle'){
      b.wobble=.41
      sound.play(id==='vend'?'chime':b.material==='wood'?'wood':'metal',b)
      if(id==='vend')fx.vend(b)
      return true
    }
    return false
  }
  function standing(b,x,z){
    return safe(x,z,p.level||0,p.x,p.z)&&
      !blockers().some(o=>o!==b&&solid(o)&&occupies(o,x,z,.56,.56))&&
      !outside.people.some(o=>o.g.visible&&grounded(o,p)&&hypot(o.x-x,o.z-z)<.59)
  }
  function cartBump(b,vx,vz,obstacle){
    const force=hypot(vx,vz),s=sin(b.yaw),c=cos(b.yaw)
    if(recoil||force<1){speed=0;return}
    const side=obstacle?(obstacle.x-b.x)*c-(obstacle.z-b.z)*s:vx*c-vz*s
    recoil=min(.46,force*.083)
    swivel=(Math.sign(side)||1)*min(4.5,force*.6)
    speed=-min(2.4,force*.36)
    sound.play('metal',b,min(.96,.18+force*.14),1.1)
  }
  function pushPose(b){
    const w=1-ease(distance(p,b),handleDistance,1.43)
    p.trunk.rotation.set(.11+.12*p.pace,0,0)
    for(const l of p.limbs){
      palm.set(l.s*.204,barHeight,barZ)
      grip(l,b.mesh.localToWorld(palm),w);l.grip?.(.93*w)
    }
  }
  function drive(dt,x,z){
    if(!ridden)return false
    const b=ridden,want=min(1,hypot(x,z)/(dt*2.7||1))
    const startX=p.x,startZ=p.z
    if(approach){
      const tx=b.x-handleDistance*sin(b.yaw),tz=b.z-handleDistance*cos(b.yaw)
      const k=min(1,dt*3.1/(hypot(p.x-tx,p.z-tz)||.001))
      const x=lerp(p.x,tx,k),z=lerp(p.z,tz,k)
      if(!standing(b,x,z))return dismount()
      p.x=x;p.z=z;p.pace=k<1?.62:0;p.stride+=hypot(x-startX,z-startZ)*3.25
      approach=k<1
      return true
    }
    if(want<.1)braking=false
    const angle=atan2(x,z)-b.yaw
    const yaw=dt*(swivel+(want>.01&&!recoil?max(-4.3,min(4.3,atan2(sin(angle),cos(angle))*6.2)):0))
    speed+=((braking||recoil?0:want*5.8)-speed)*(1-exp(-dt*(want?3.5:1.75)))
    recoil=max(0,recoil-dt);swivel*=exp(-dt*4.6)
    const count=max(1,ceil((abs(speed)*dt+abs(yaw)*handleDistance)/.11))
    for(let i=0;i<count;i++){
      const previous=b.yaw
      b.yaw+=yaw/count;bounds(b)
      const s=sin(b.yaw),c=cos(b.yaw),vx=s*speed,vz=c*speed
      const x=b.x+vx*dt/count,z=b.z+vz*dt/count
      const u=x-handleDistance*s,v=z-handleDistance*c
      const hit=blockers().find(o=>o!==b&&solid(o)&&occupies(o,x,z,b.w,b.d))
      if(hit||!safe(x,z,b.level,b.x,b.z)||!standing(b,u,v)||
        outside.people.some(o=>o.g.visible&&grounded(o,p)&&hypot(o.x-x,o.z-z)<.83)){
        b.yaw=previous;bounds(b)
        if(hit?.vehicle)vehicle?.cartStrike?.(b,hit.vehicle,vx,vz)
        else if(hit?.cargo)hit.push(vx*.53,vz*.53)
        if(hit)cartBump(b,vx,vz,hit)
        else speed=swivel=0
        break
      }
      b.x=x;b.z=z;p.x=u;p.z=v;p.angle=b.yaw;b.level=p.level||0
    }
    const step=hypot(p.x-startX,p.z-startZ)
    p.pace=min(1,step/(dt*5||1));p.stride+=step*3.25
    return true
  }
  function integrate(b,dt){
    if(b.scatter){
      b.age+=dt
      if(b.age>=.92)cleared(b)
      return
    }
    const ball=b.id==='football'
    const steps=max(1,ceil(dt*hypot(b.vx,b.vz)/.115)),step=dt/steps
    b.age+=dt
    for(let j=0;j<steps;j++){
      const x=b.x+step*b.vx,z=b.z+step*b.vz
      const turn=b.id==='cart'&&b.spin*step
      if(turn){b.yaw+=turn;bounds(b);b.spin*=exp(-step*2.4)}
      b.rise+=(b.vy-=step*12.2)*step
      if(b.rise<0){
        if(b.vy< -2.35)sound.play(ball?'thud':b.material==='wood'?'wood':'metal',b,.36,ball?1.52:1)
        b.rise=0;b.vy=b.vy<-.74?-b.vy*(ball?.7:.18):0
      }
      const obstacle=candidates.find(o=>o!==b&&b.rise<(o.h??3)&&occupies(o,x,z,b.w,b.d))
      if(obstacle||!safe(x,z,b.level,b.x,b.z)){
        if(turn){b.yaw-=turn;bounds(b);b.spin*=-.42}
        if(obstacle?.cargo&&obstacle!==b.struck&&hypot(b.vx,b.vz)>.85){
          obstacle.push(b.vx*.79,b.vz*.79)
          b.struck=obstacle
        }
        const bounce=ball?.63:.16
        b.vx*=-bounce;b.vz*=-bounce
      }else{
        b.x=x;b.z=z
        if(ball){b.roll+=step*b.vz/.135;b.spin-=step*b.vx/.135}
      }
    }
    if(b.struck===null&&hypot(b.vx,b.vz)>2.7){
      const actor=outside.people.find(o=>o.g.visible&&!o.bump&&!o.action&&grounded(o,b)&&distance(o,b)<.45&&b.rise<1.6)
      if(actor){
        b.struck=actor
        onHit(actor,'prop',b)
        b.vx*=-.4;b.vz*=-.4
      }
    }
    const drag=exp(-dt*(b.rise?.32:ball?.86:b.id==='cart'?1.48:3.26))
    b.vx*=drag;b.vz*=drag
    if(b.age>4||!b.rise&&!b.vy&&hypot(b.vx,b.vz)<.14)stop(b)
  }
  function update(dt,draw=true){
    if((held||ridden)&&(p.swimming||!draw||p.action==='down')){dismount();putDown(false,true)}
    sync()
    if(nudged.size)nudge(dt)
    // Transfer momentum for the next step. A contact can wake a sleeping
    // neighbour or remove a stopped body, so iterating the live Set here
    // could process a touching pair repeatedly within one phone frame.
    if(moving.size){
      // Collect the swept neighbourhood once, outside the per-body
      // substeps. The fastest local body is a kicked ball (19.5 m/s).
      let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
      for(const b of moving){
        advancing.push(b)
        const w=b.w*.5+20*dt,d=b.d*.5+20*dt
        west=min(west,b.x-w);east=max(east,b.x+w)
        north=min(north,b.z-d);south=max(south,b.z+d)
      }
      for(const b of blockers()){
        if(!solid(b)||b.x+b.w*.5<west||b.x-b.w*.5>east||
          b.z+b.d*.5<north||b.z-b.d*.5>south)continue
        candidates.push(b)
      }
      for(const b of advancing)integrate(b,dt)
      advancing.length=candidates.length=0
    }
    if(held?.id==='chair'){
      for(const limb of p.limbs){
        limb.arm.rotation.x=-.96;limb.elbow.rotation.x=-1
      }
    }
    for(const b of nearby){
      b.mesh.visible=draw&&!b.destroyed
      if(!b.mesh.visible)continue
      if(b===held||b===ridden||moving.has(b)||b.wobble>0){
        pose(b)
        if(b.wobble>0)b.mesh.rotation.z+=sin((b.wobble=max(0,b.wobble-dt))*32)*.055
      }
    }
    if(ridden)pushPose(ridden)
    if(ballFrame){ballPose(ballFrame);ballFrame=null}
    else if(held?.id==='football')cradle(held)
  }
  function reset(){
    ballFrame=held=ridden=null;speed=0
    for(const remove of extracted)remove()
    extracted.clear()
    for(const [b,{x,z}] of nudged){b.x=x;b.z=z;b.model.position.set(x,0,z)}
    nudged.clear()
    moving.clear()
    for(const b of placed.values()){
      restore(b);b.cuts=null
      if(b.scatter){b.scatter=null;b.mesh?.scale.setScalar(1)}
      Object.assign(b,b.home,{taken:false,destroyed:false,lifted:false,riding:false,broken:false,roll:0,spin:0,wobble:0})
      bounds(b);stop(b);pose(b)
    }
    dirty=true
  }
  return {place,select,menu,act,update,drive,hit,sync,reset,pushBin,
    get riding(){return ridden},get held(){return held},get active(){return moving.size}}
}
