// Clip a point in chassis-local coordinates to the expanded car rectangle.
// Transform both endpoints so steering contributes even during a very slow turn.
const {abs,sin,cos,min,max,hypot,sign}=Math
export function cast(m,x,z,a,b,out){
  const c=cos(m.angle),s=sin(m.angle),u=cos(a),w=sin(a)
  const dx=b.x-m.x,dz=b.z-m.z
  const p=dx*c-dz*s,q=dx*s+dz*c
  const dp=(b.x-x)*u-(b.z-z)*w-p,dq=(b.x-x)*w+(b.z-z)*u-q
  const margin=b.kind==='sign'?.37:.055
  const l=(m.length+abs(u)*b.w+abs(w)*b.d)*.5+margin
  const r=(m.width+abs(w)*b.w+abs(u)*b.d)*.5+margin
  if(abs(p)>l+abs(dp)||abs(q)>r+abs(dq))return false
  const i=dp?(-l-p)/dp:-Infinity,j=dp?(l-p)/dp:Infinity
  const k=dq?(-r-q)/dq:-Infinity,h=dq?(r-q)/dq:Infinity
  const entry=max(0,min(i,j),min(k,h))
  if(entry>min(1,max(i,j),max(k,h)))return false
  const front=l-abs(p+entry*dp)<r-abs(q+entry*dq)
  const nx=front?sign(p)||1:0,nz=front?0:sign(q)||1
  if((nx*dp+nz*dq)>=0)return false
  out.t=entry;out.fx=nx*u+nz*w;out.fz=-nx*w+nz*u
  out.offset=q
  return true
}
export function bumpPath(p,m,side,clear){
  const speed=hypot(m.vx||0,m.vz||0)||abs(m.speed)
  const heading=m.speed?m.angle:Math.atan2(-m.vz,m.vx)
  const c=cos(heading),s=sin(heading)
  const near=abs((p.x-m.x)*s+(p.z-m.z)*c)
  const head=1-min(1,near/1.26)
  const power=min(1,speed/16)
  p.gentle=speed<3
  p.tumble=p.gentle?0:power*(.48+.52*head)
  p.side=side;p.bx=p.x;p.bz=p.z;p.tx=p.x;p.tz=p.z
  const push=p.gentle?0:sign(m.speed||1)*(.65+power*4.1*head)
  const across=p.gentle?1.88:2.18+power*(1.15-head)
  for(const choice of [side,-side]){
    const x=c*push+s*(across*choice-side*near)
    const z=-s*push+c*(across*choice-side*near)
    const n=Math.ceil(hypot(x,z)/.28)
    let j=0
    while(j<n&&clear(p.x+x*(j+1)/n,p.z+z*(j+1)/n))j++
    if(j>0){p.side=choice;p.tx+=x*j/n;p.tz+=z*j/n;break}
  }
  p.spin=sign(m.speed||1)*head
  // A full-size chassis can keep touching the limbs after the initial
  // strike. The existing traced route remains available to distant actors,
  // gentle nudges and the escape roll (which has no vehicle dimensions).
  p.vehicleHit=!p.gentle&&m.width>0&&m.length>0&&!p.guest?
    {car:m,x:m.x,z:m.z,heading,side,vx:m.vx??c*m.speed,vz:m.vz??-s*m.speed}:null
  p.bump=.62
}
