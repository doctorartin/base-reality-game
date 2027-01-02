// Player clearance is independent of the driving and pedestrian proxies.
// Keep the broad phase cheap. Only a nearby damaged panel needs a fit
// test and only a deliberate climb needs the vehicle's rendered surface.
import {Raycaster} from 'three'
import {throughPane} from './rooms/surfaces.js'
const {abs,min,max,hypot,sin,cos}=Math
const low=1.22,radius=.23
const car=m=>m&&!m.bike&&!m.boat&&!m.bus&&!m.forklift&&m.length>2&&m.width>1&&Number.isFinite(m.angle)
const parked=m=>car(m)&&!m.retired&&m.mesh?.visible&&!m.pilot&&!m.flight&&!m.stunt&&!m.tumble&&
  !m.airTime&&!m.inverted&&hypot(m.vx||0,m.vz||0)<.16&&abs(m.yawRate||0)<.05
const near=(b,x,z,r)=>!b.broken&&abs(x-b.x)<b.w*.5+r&&abs(z-b.z)<b.d*.5+r
// Signed distance to the oriented body. A diagonal row of rectangular
// driving slices otherwise fills both empty corners beside the bumper.
export function carDistance(m,x,z,cx=m.x,cz=m.z,angle=m.angle){
  const c=cos(angle),s=sin(angle),dx=x-cx,dz=z-cz
  const u=abs(dx*c-dz*s)-m.length*.5,v=abs(dx*s+dz*c)-m.width*.5
  return u<=0||v<=0?max(u,v):hypot(u,v)
}
export function occupied(boxes,x,z,duck=0,ignore=null,proxies=null,from=null){
  for(const b of boxes){
    if(!near(b,x,z,.3))continue
    const m=b.vehicle||b.responseUnit
    if(ignore&&m===ignore||proxies?.has(b))continue
    if(!car(m))return true
    const gap=carDistance(m,x,z)
    if(gap>=.3-(.3-radius)*duck)continue
    // A wreck or a wall can prevent a patrol from backing out. Let an
    // already trapped pedestrian step out, never further into the car.
    if(from&&b.responseUnit&&gap>=carDistance(m,from.x,from.z)&&
      hypot(x-m.x,z-m.z)>hypot(from.x-m.x,from.z-m.z))continue
    return true
  }
  return false
}

// Do not aim the close shoulder camera through the car behind the cut.
export function besideCar(fleet,p,opaque){
  const nearby=fleet?.filter(m=>car(m)&&m.mesh?.visible&&carDistance(m,p.x,p.z)<4)
  if(!nearby?.length)return opaque
  return (x,z,y,r)=>opaque(x,z,y,r)||nearby.some(m=>
    y<m.mesh.position.y+(m.wall?.h??1.55)+r&&carDistance(m,x,z)<r)
}

export function footStep(homes,p,x,z){
  const k=p.crouch||0
  return homes.step(x,z,p.level,.29-(.29-radius)*k,p.x,p.z,true,1.77-(1.77-low)*k*k*(3-2*k))
}

// Look ahead along the player's input. Centre the shoulders only within a
// short reach of the intended line. Every actual step still goes through
// the swept shell, active partitions, stairs, street and parked bodies.
export function squeeze(p,dx,dz,dt,homes,boxes){
  const length=hypot(dx,dz),k=p.crouch||0
  let duck=k&&occupied(boxes,p.x,p.z)&&!occupied(boxes,p.x,p.z,1),guide,cars
  if(homes.nearby)for(const a of homes.active.values()){
    if(homes.inside&&a!==homes.inside)continue
    for(const panel of a.panels.breaches){
      if(abs(p.level-panel.bottom)>.42||panel.exterior&&panel.storey)continue
      const {x,z,nx,nz}=panel,across=(p.x-x)*nz-(p.z-z)*nx,depth=(p.x-x)*nx+(p.z-z)*nz
      const push=nx*dx+nz*dz,side=nz*dx-nx*dz
      const toward=push*depth<0&&abs(push)>.48*length
      if(abs(depth)>(toward?1.06:.48)||abs(across)>panel.width*.5+.7)continue
      const fit=(u,r,h)=>throughPane(panel,x+u*nz,panel.bottom,z-u*nx,r+.047,h)
      if(k&&abs(depth)<.47&&fit(across,0,low))duck=true
      if(!toward)continue
      const aim=across+side*min(4,abs(depth/push))
      if(!cars){
        cars=[]
        for(const b of boxes)if(near(b,p.x,p.z,1.7)&&car(b.vehicle)&&!cars.includes(b.vehicle))cars.push(b.vehicle)
      }
      const clear=(u,r)=>cars.every(m=>{
        const X=x+u*nz,Z=z-u*nx
        return carDistance(m,X,Z)>=r&&carDistance(m,X+.36*nx,Z+.36*nz)>=r&&carDistance(m,X-.36*nx,Z-.36*nz)>=r
      })
      // A broken bay may be split across multiple streamed panel records.
      // Test the connected outline. Intact masonry and backed cuts never
      // become destinations just because the vehicle is in the way.
      for(let i=0;i<=18;i++){
        const delta=Math.ceil(i/2)*(i%2?.061:-.061),u=aim+delta
        if(guide&&abs(delta)>=abs(guide.delta))break
        if(!clear(u,radius+.009)||!fit(u,radius,low))continue
        const rubble=panel.rubble
        const debris=rubble&&abs((rubble.x-x)*nz-(rubble.z-z)*nx-u)<rubble.r+.31
        if(!delta&&!debris&&clear(u,.3)&&fit(u,.29,1.77))break
        guide={nx,nz,push,side,delta,depth}
        break
      }
    }
  }
  p.crouch=duck||guide?min(1,k+dt*6.4):max(0,k-dt*3.8)
  if(!p.crouch)return
  const speed=1-.55*p.crouch
  if(guide?.delta){
    const {nx,nz,push,side,delta,depth}=guide
    // Trade some forward travel for a small side-step, without adding
    // speed, teleporting or rotating the player's view.
    const slide=side+delta*length/max(.12,abs(depth)-.29)
    const m=speed*length/hypot(push,slide)
    return {dx:(nx*push+nz*slide)*m,dz:(nz*push-nx*slide)*m}
  }
  return {dx:dx*speed,dz:dz*speed}
}

// A broken pane or an impact above the pavement can leave a low sill.
// Use the actual cut for the tucked body. Keep both feet on the same
// storey and require a clear landing, including when leaving the room.
export function sillStep(p,dx,dz,homes,boxes,street){
  const length=hypot(dx,dz)
  if(!length||!homes.nearby)return
  const ux=dx/length,uz=dz/length
  for(const a of homes.active.values()){
    const base=a.b.base
    if(homes.inside&&a!==homes.inside||abs(base-p.level)>.19||a.falling)continue
    for(const panel of a.panels.breaches){
      if(!panel.exterior||panel.storey||abs(base-panel.bottom)>.11)continue
      const {x,z,nx,nz}=panel,along=ux*nx+uz*nz
      if(abs(along)<.58)continue
      const depth=(x-p.x)*nx+(z-p.z)*nz
      if(depth*along<=0||abs(depth)<.14||abs(depth)>.58+min(.18,length))continue
      const across=(p.x-x)*nz-(p.z-z)*nx,aim=across+(ux*nz-uz*nx)*depth/along
      if(abs(aim)>panel.width*.5+.29)continue
      // A jagged opening can be offset from the centre of the bay. Guide
      // a small correction toward the cut, never past an intact jamb.
      const shoulders=[aim]
      if(panel.gaps){
        for(const poly of panel.gaps){
          let l=Infinity,r=-Infinity
          for(const q of poly){l=min(l,q[0]);r=max(r,q[0])}
          if(r-l>.55)shoulders.push((l+r)/2)
        }
        shoulders.push(aim+.11,aim-.11,aim+.22,aim-.22)
      }else shoulders.push(panel.pane.u||0)
      for(const u of shoulders){
        if(abs(u-aim)>.28||abs(u-across)>abs(depth)*.86||abs(u)>panel.width*.5+.02)continue
        const px=x+u*nz,pz=z-u*nx
        const fits=h=>throughPane(panel,px,base+h,pz,radius+.048,low+.016)
        if(fits(0))break // the ordinary floor route already fits
        const upper=min(1.39,a.plan.h-low-.12)
        let lift=panel.pane&&!panel.gaps?panel.pane.sill+.008:.026
        while(lift<=upper&&!fits(lift))lift+=.021
        if(lift>upper)continue
        const factor=1+.61/abs(depth)
        const vx=(px-p.x)*factor,vz=(pz-p.z)*factor,span=hypot(vx,vz)
        if(span>1.78||ux*vx+uz*vz<span*.68)continue
        const endX=p.x+vx,endZ=p.z+vz
        if(a.within(endX,endZ,base)===!!homes.inside)continue
        const level=homes.inside?street(endX,endZ,base+lift):base
        if(level==null||abs(level-base)>.19)continue
        const crossed=a.step(endX,endZ,base,radius,p.x,p.z,!!homes.inside,low+.016,lift)
        if(crossed!==base||a.step(endX,endZ,base,.29,endX,endZ,true)!==base)continue
        if(!a.b.clear(p.x,p.z,base,radius,base+low+lift))continue
        let clear=true
        const n=Math.ceil(span/.09)
        for(let j=0;j<=n;j++){
          if(occupied(boxes,p.x+vx*j/n,p.z+vz*j/n,j===n?0:1,null,a.b.proxies)){clear=false;break}
        }
        if(clear)return {x:endX,z:endZ,level,rail:base+lift-level,transfer:true,sill:true,duck:true}
      }
    }
  }
}

// Sample the actual bonnet, windscreen and roof once at takeoff. Sampling
// the centreline also avoids accessories, mirrors and the thin door leaves.
// The short profile makes each subsequent foot and ankle probe constant time.
const ray=new Raycaster(),decks=new WeakMap()
ray.ray.direction.set(0,-1,0)
function carDeck(m,clear){
  const {x,z,angle,length,width}=m,c=cos(angle),s=sin(angle)
  const shape=m.shell?.parts?.[0]?.g.attributes.position,version=shape?.version
  const cached=decks.get(m)
  if(cached?.valid()&&cached.clear===clear&&shape===cached.shape&&cached.version===version)return cached
  const half=length*.5-.34,side=width*.5-.37
  const heights=[],n=16,base=m.mesh.position.y
  m.mesh.updateWorldMatrix(true,true)
  for(let i=0;i<=n;i++){
    const u=half*(2*i/n-1)
    ray.ray.origin.set(x+c*u,base+3,z-s*u)
    const hit=ray.intersectObject(m.mesh,true).find(h=>h.object.visible&&!h.object.userData.distantBody&&
      h.object.name!=='Focus contour'&&h.point.y>base+.4)
    heights.push(hit&&hit.point.y<=base+2.7?hit.point.y+.018:null)
  }
  const valid=()=>parked(m)&&abs(m.x-x)+abs(m.z-z)<.15&&abs(m.angle-angle)<.08
  function sole(X,Z){
    const u=(X-x)*c-(Z-z)*s,v=(X-x)*s+(Z-z)*c
    if(abs(u)>half||abs(v)>side)return null
    const f=(u/half+1)*n*.5,i=min(n-1,Math.floor(f))
    if(heights[i]==null||heights[i+1]==null)return null
    return heights[i]+(heights[i+1]-heights[i])*(f-i)
  }
  function tread(X,Z,y,reach){
    const h=sole(X,Z)
    return h!=null&&abs(h-y)<=reach&&clear(X,Z,h,h+1.79)?h:null
  }
  const deck={car:m,shape,version,clear,valid,sole,tread,district:true,platform:true,mantle:true,supports:(u,v)=>sole(u,v)!=null}
  decks.set(m,deck)
  return deck
}

// A bumper can touch the wall. Require the whole crossing to fit from
// the floor up to the crouched head at the highest part of the transfer.
// The room query replaces the owning building's filled street collider.
function sweep(p,q,clear,boxes,m,room){
  if(room){
    const base=room.b.base,height=q.level-base+low+.11
    if(!room.panels.breaches.length||!room.within(p.x,p.z,base)||room.within(q.x,q.z,base)||height>room.plan.h-.14||
      room.step(p.x,p.z,base,radius,q.x,q.z,false,height)!==base)return false
  }
  const n=Math.ceil(hypot(q.x-p.x,q.z-p.z)/.086)
  const head=max(p.level,q.level)+1.87
  for(let i=0;i<=n;i++){
    const x=p.x+(q.x-p.x)*i/n,z=p.z+(q.z-p.z)*i/n
    if(occupied(boxes,x,z,0,m,room?.b.proxies)||!room&&!clear(x,z,i?q.level:p.level,head))return false
  }
  return true
}

export function vehicleStep(p,dx,dz,{high,boxes,clear,street,homes}){
  const d=hypot(dx,dz)
  if(!d)return
  const ux=dx/d,uz=dz/d
  if(high?.car){
    if(high.sole(p.x+dx,p.z+dz)!=null)return
    const m=high.car
    for(let k=.43;k<=1.55;k+=.09){
      const x=p.x+k*ux,z=p.z+k*uz
      if(carDistance(m,x,z)<.325)continue
      const level=street(x,z,p.level,m)
      if(level!=null&&p.level>level+.16&&sweep({x,z,level},p,clear,boxes,m))
        return {x,z,level,down:true,vehicle:true}
      for(const a of homes.active.values()){
        const base=a.b.base
        if(p.level>base+.16&&sweep({x,z,level:base},p,clear,boxes,m,a))
          return {x,z,level:base,down:true,vehicle:true,duck:true}
      }
    }
    return
  }
  const aheadX=p.x+dx,aheadZ=p.z+dz
  for(const b of boxes){
    if(!near(b,aheadX,aheadZ,.35))continue
    const m=b.vehicle
    if(!parked(m))continue
    const gap=carDistance(m,p.x,p.z)
    if(gap>d+.36||carDistance(m,aheadX,aheadZ)>gap-d*.57)continue
    const deck=carDeck(m,clear)
    for(let k=.45;k<1.6;k+=.075){
      const x=p.x+k*ux,z=p.z+k*uz,level=deck.sole(x,z)
      if(level==null||level<p.level+.25||level>p.level+2.7)continue
      const q={x,z,level}
      if(!sweep(p,q,clear,boxes,m,homes.inside))return
      return {...q,vehicle:true,duck:!!homes.inside,high:{...deck,...q}}
    }
    return
  }
}
