// SPDX-License-Identifier: MIT
// Contact manifold for a falling pedestrian, in world axes, metres relative
// to the start of the fall. Vehicle and city geometry are read-only.
import {Vector3,MathUtils} from 'three'
const {abs,cos,sin,hypot,min,max,sqrt}=Math
const {clamp}=MathUtils
const N=new Vector3(),tangent=new Vector3()
const fixed={vx:0,vz:0}
const up=new Vector3(0,1,0)

// The initial speed is not an impulse applied identically at every joint.
// A low front catches the leading shin first. The shoulder girdle lags,
// then receives a second contact if it meets the bonnet/windscreen.
export function launch(r){
 const {car:m,heading,vx,vz,side}=r.hit
 const c=cos(heading),s=sin(heading)
 const dx=r.ox-r.hit.x,dz=r.oz-r.hit.z
 const off=dx*s+dz*c,near=clamp(abs(off)/(.5*m.width+.23),0,1)
 const speed=hypot(vx,vz)||abs(m.speed)
 const direction=Math.sign(vx*c-vz*s||m.speed||1)
 const f=new Vector3(vx,0,vz).normalize(),g=new Vector3(s,0,c)
 const amount=min(speed,24)*(1-.55*near*near)
 const high=m.bus||direction<0,throwUp=min(4.28,.162*amount+.82)*(high?.52:1)
 const across=(.345+near*.64)*side*min(speed*.33,5.3)
 const kick=(v,loss,extra,turn)=>{
   v.vel.copy(f).multiplyScalar(amount*loss).addScaledVector(g,across*turn)
   v.vel.y=throwUp*extra
 }
 kick(r.hip,high?.87:.65,1,1)
 kick(r.chest,high?.81:.39,.89,.73)
 kick(r.head,high?.65:.26,.76,.53)
 for(const l of r.limbs){
   const lead=l.s*side
   kick(l.root,(high?.88:.67)-.061*lead,1-.115*lead,1.05)
   kick(l.knee,.91-.054*lead,.68-.36*lead,.72)
   kick(l.ankle,.59-.11*lead,.25-.41*lead,.45)
   kick(l.arm,(high?.82:.4)-.092*lead,1-.15*lead,.66)
   kick(l.elbow,.28-.073*lead,.79+lead*.36,.43)
   kick(l.hand,.14,.53+lead*.51,.17)
 }
 r.sweep={x:r.hit.x,z:r.hit.z,yaw:heading}
 r.vehicle={vx:0,vz:0}
}

// Select nearby boxes again as the body travels, including other parked
// vehicles. In the compact original scenes a pole may be a narrow box.
// Exact district boundaries and polygonal obstacles are handled below.
function gather(r,boxes){
 const x=r.ox+r.hip.x,z=r.oz+r.hip.z
 if(r.queryX!=null&&abs(x-r.queryX)+abs(z-r.queryZ)<1.9)return
 r.queryX=x;r.queryZ=z
 const walls=r.walls
 walls.length=0
 const distance=b=>max(abs(x-b.x)-b.w*.5,abs(z-b.z)-b.d*.5)
 for(const b of boxes){
   if(b.broken||b.covered||r.hit?.car&&(b.vehicle===r.hit.car||b.responseUnit===r.hit.car)||
      !(b.w>0&&b.d>0)||distance(b)>4.4)continue
   const bottom=(b.floor??0)-r.oy
   if(bottom>2.65||bottom+(b.h??2.3)<.03)continue
   walls.push(b)
 }
 if(walls.length>14){
   walls.sort((a,b)=>distance(a)-distance(b))
   walls.length=14
 }
}
export function surfaces(r,p,boxes){
 if(!r.driven){r.ox=p.x;r.oz=p.z;r.oy=p.level||0}
 gather(r,boxes)
 if(p.shoeFloor){
   const h=p.level||0
   for(const v of r.nodes){
     const f=p.shoeFloor(r.ox+v.x,r.oz+v.z,h)
     v.floor=Number.isFinite(f)&&abs(f-h)<.34?f-r.oy:0
   }
 }
}
export function chassis(r,remaining,h){
 if(!r.driven)return
 const m=r.hit.car,old=r.sweep,o=r.vehicle
 const tail=r.carry-h
 const x=m.x-(m.vx??0)*tail,z=m.z-(m.vz??0)*tail
 const a=m.angle-old.yaw
 old.yaw+=Math.atan2(sin(a),cos(a))/remaining
 o.vx=clamp(m.vx??(x-old.x)/h,-33,33);o.vz=clamp(m.vz??(z-old.z)/h,-33,33)
 o.x=x-r.ox;o.z=z-r.oz
 o.c=cos(old.yaw);o.s=sin(old.yaw)
 o.w=m.width*.5;o.l=m.length*.5
 o.base=m.alt||0
 o.bus=!!m.bus
 old.x=x;old.z=z
}

function normal(r,v,n,depth,surface=fixed){
 if(!(depth>0))return
 v.addScaledVector(n,depth)
 if(n.y>.55){
   v.contact=true
   if(surface===fixed)v.supported=true
 }
 const into=(surface.vx-v.vel.x)*n.x-v.vel.y*n.y+(surface.vz-v.vel.z)*n.z
 // Preserve the incoming velocity across every constraint iteration.
 // Friction and restitution are applied ONCE, never once per iteration.
 if(!v.touch||into>v.into){
   v.touch=surface;v.n.copy(n);v.into=into
 }
}
function fixedContact(r,v,b){
 const dx=r.ox+v.x-b.x,dz=r.oz+v.z-b.z,hh=b.w*.5,hd=b.d*.5
 if(abs(dx)>hh+v.rad||abs(dz)>hd+v.rad)return
 const low=(b.floor??0)-r.oy,hi=low+(b.h??2.3)
 if(v.y-v.rad>=hi||v.y+v.rad<low)return
 const x=dx-clamp(dx,-hh,hh),z=dz-clamp(dz,-hd,hd),y=max(0,v.y-hi)
 const gap2=x*x+y*y+z*z
 if(gap2>=v.rad*v.rad)return
 if(gap2>1e-10){
   const gap=sqrt(gap2)
   normal(r,v,N.set(x/gap,y/gap,z/gap),v.rad-gap)
 }else{
   // Signed distance to the nearest side for contact inside a box.
   const ax=hh-abs(dx),az=hd-abs(dz)
   if(hi-v.y<min(ax,az))normal(r,v,up,hi-v.y+v.rad)
   else if(ax<az)normal(r,v,N.set(dx<0?-1:1,0,0),ax+v.rad)
   else normal(r,v,N.set(0,0,dz<0?-1:1),az+v.rad)
 }
}
// Convex body with sloping upper planes. Local X runs along the vehicle.
// A second, narrower envelope describes the glass and roof. The side
// normal at a corner follows its radius instead of flicking 90 degrees.
function hull(r,v,o,x,z,roof){
 const radius=v.rad,y=v.y-o.base
 const length=roof?o.l*.705:o.l-.015,width=o.w-(roof?.145:.009)
 // Curved front and lightly crowned bonnet. A centre hit wraps up
 // over the car. An offset hit carries on over the nearest wing.
 const edge=clamp(abs(z)/width,0,1)
 const round=o.bus?0:.19*edge*edge
 const ax=length-abs(x)-round,az=width-abs(z)
 if(ax<=-radius||az<=-radius)return
 const slope=o.bus?0:roof?(x>0?.77:.52):x>0?.16:.085
 const top=o.bus?2.75:roof?1.46:.93
 const y0=o.bus?top:roof?1.01:x>0?.675:.838
 const h=y0+ax*slope-round*.46,dist=min(top-y,(h-y)/sqrt(1+slope*slope))
 if(dist<=-radius)return
 const dir=x>0?1:-1,lat=z>0?1:-1
 let dep,nx=0,nz=0,ny=0
 if(dist<ax&&dist<az){
   dep=dist;ny=1
   if(h-y<(top-y)*sqrt(1+slope*slope)){nx=dir*slope;nz=(.16+.38*slope)*edge*lat}
 }else if(ax<0&&az<0){
   dep=-hypot(ax,az);nx=-ax*dir;nz=-az*lat
 }else if(ax<az){
   dep=ax;nx=dir;ny=o.bus?0:.12;nz=.38*edge*lat
 }else{dep=az;nz=lat}
 // A reversing/blunt contact can slide sideways. Bound correction when
 // wedged against an immovable wall, which owns the final projection.
 N.set(nx*o.c+nz*o.s,ny,-nx*o.s+nz*o.c).normalize()
 normal(r,v,N,min(.21,dep+radius),o)
}
function project(r,v){
 const o=r.vehicle
 if(o){
   const dx=v.x-o.x,dz=v.z-o.z
   const x=dx*o.c-dz*o.s,z=dx*o.s+dz*o.c
   if(abs(x)<o.l+v.rad&&abs(z)<o.w+v.rad&&v.y>o.base-.03){
     hull(r,v,o,x,z,false)
     if(!o.bus&&v.y>o.base+.79)hull(r,v,o,x,z,true)
   }
 }
 for(const b of r.walls)if(!b.broken&&!b.covered)fixedContact(r,v,b)
 if(v.y<v.floor+v.rad)normal(r,v,up,v.floor+v.rad-v.y)
}
const mid=Object.assign(new Vector3(),{n:new Vector3(),vel:new Vector3()})
const delta=new Vector3()
export function resolve(r,i){
 // A midpoint along the core and each long bone catches slender posts
 // that can fit entirely between the endpoint spheres.
 if(r.walls.length&&(i===1||i===3)){
   for(const [a,b,rad] of r.segments){
     mid.lerpVectors(a,b,.5);mid.vel.lerpVectors(a.vel,b.vel,.5)
     mid.rad=rad;mid.touch=null;mid.contact=false;mid.floor=-Infinity
     delta.copy(mid)
     for(const box of r.walls)if(!box.broken&&!box.covered)fixedContact(r,mid,box)
     if(!mid.touch)continue
     delta.subVectors(mid,delta)
     for(const v of [a,b]){
       v.addScaledVector(delta,2*v.im/(a.im+b.im))
       if(!v.touch||v.into<mid.into){
         v.touch=fixed;v.n.copy(mid.n);v.into=mid.into
       }
     }
   }
 }
 for(const v of r.nodes)project(r,v)
}
export function rebound(r,v,h){
 const velocity=v.vel,s=v.touch
 velocity.subVectors(v,v.prev).multiplyScalar(1/h)
 if(s){
   const n=v.n
   velocity.x-=s.vx;velocity.z-=s.vz
   const speed=velocity.dot(n),closing=max(0,v.into)
   tangent.copy(velocity).addScaledVector(n,-speed)
   const hard=n.y<.51
   const impulse=closing>(hard?.47:1.04)?closing*(hard?.29:s===fixed?.156:.085):0
   // Coulomb-limited friction lets the torso slide at first contact.
   const friction=(hard?.31:s===fixed?.65:.126)*(closing+max(0,speed)*.12)
   const slide=max(0,1-friction/max(.001,tangent.length()))
   velocity.copy(tangent).multiplyScalar(slide).addScaledVector(n,
     max(impulse,min(max(0,speed),max(0,-v.into)+.15)))
   velocity.x+=s.vx;velocity.z+=s.vz
   if(s===fixed&&hard&&impulse>r.reflected)r.reflected=impulse
 }
 const limit=v.im>.3?23:21
 if(velocity.lengthSq()>limit*limit)velocity.setLength(limit)
}

// Some districts supply an exact navigable polygon instead of boxes.
// Sweep the hips at each physics step and conserve tangential motion.
export function stayOnDeck(r){
 if(!r.hit?.onDeck)return
 const {hip,ox,oz}=r
 const x=hip.x+ox,z=hip.z+oz
 if(r.hit.onDeck(x,z,.145))return
 const before=hip.prev
 let dx=before.x-hip.x,dz=before.z-hip.z
 if(r.hit.onDeck(x,before.z+oz,.145))dx=0
 else if(r.hit.onDeck(before.x+ox,z,.145))dz=0
 if(dx*dx+dz*dz<1e-12)return
 N.set(dx,0,dz).normalize()
 for(const v of r.nodes){
   v.x+=dx;v.z+=dz
   const into=-v.vel.dot(N)
   if(into>0)v.vel.addScaledVector(N,1.2*into)
 }
}
