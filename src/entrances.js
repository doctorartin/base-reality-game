import {slot,brief,example} from './layout.js'

// Normals point out to the public side. Some existing collision planes
// sit in front of the rendered glass. Test the approach at that plane.
export function entry(label,x,z,nx,nz,width=1.8,height=2.8,lip=.25,sill=.06){
  return {label,x,z,nx,nz,width,height,lip,sill}
}
export function localEntrance(scene,...args){
  const list=scene.userData.entrances??=[]
  list.push(entry(...args))
}
export function cityEntrances(){
  const doors=[]
  const station=(...args)=>doors.push(entry('Malmö C',...args))
  const exchange=(...args)=>doors.push(entry('Börshuset',...args))
  station(0,1.15,0,1,3.06,3.38,.05,.91)
  doors[0].slot=slot
  // Skeppsbron shop fronts, end pavilions and doors beside the steps.
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++)station(s*13.35+i*3.14,.13,0,1,2.44,4.14,.96,.59)
    for(const x of [22.9,26.3])station(s*x,.54,0,1,2.44,4.14,.56,.59)
    station(s*3.05,.9,0,1,1.85,3.46,.21,1.015)
    if(s<0)for(let i=0;i<4;i++)station(-28.13,-6+(i-1.5)*3.09,-1,0,2.44,4.14,.06,.59)
  }
  station(30.98,-11.04,1,0,2.86,3.1)
  station(31,-23.48,1,0,3.04,3.45,.3,.31)
  for(const z of [-14,-29.4])station(-57.27,z,-1,0,2.17,3.9)
  for(const z of [-76.42,-74.68])station(31.55,z,1,0,1.46,3.72,.55,.44)
  for(let i=0;i<8;i++)station(31.88,-80-3.72*i,1,0,1.76,3.9,.26,.23)
  for(const z of [-52.71,-49,-45.29])station(-57.1,z,-1,0,2.6,4.4)
  for(const z of [-66.7,-62.3])doors.push(entry('Glashallen',-97.12,z,-1,0,3.25,2.89))
  for(const s of [-1,1])doors.push(entry('Glashallen',-82,-64+s*9.12,0,s,3.9,2.94))
  // The Börshuset model is rotated by pi around (15,37). The north
  // canopy is recessed 1.2 m behind the quay collision boundary.
  exchange(-26,54.95,-1,0,2.25,3.92,1.12)
  exchange(54.97,54.95,1,0,2.25,3.92,2.14)
  exchange(51.92,67.65,1,0,2.25,3.92,5.18)
  for(const u of [-35.08,-15.28,-11.25,-7.22,9.6,16.43,22.47,32.2]){
    const glass=u>12&&u<24
    exchange(15-u,glass?37.02:37.07,0,-1,glass?1.66:2.26,glass?2.55:3.98,.31)
  }
  exchange(37.15,72.72,0,1,2.26,3.98,.32)
  exchange(19.7,72.93,0,1,2.26,3.98,.16)
  for(const d of doors)d.slot??='city.'+d.x+'.'+d.z
  return doors
}

// Intersect the actual shoulder camera ray with the full door leaf. The
// shoulder offset means this ray does not originate at the player's feet.
export function sightDoor(doors,player,eye,dir,clear){
  let nearest=22,hit=null
  for(const d of doors){
    const dx=eye.x-d.x,dz=eye.z-d.z
    if(Math.abs(dx)>nearest+3||Math.abs(dz)>nearest+3)continue
    const facing=-(dir.x*d.nx+dir.z*d.nz)
    if(facing<.19)continue
    const depth=dx*d.nx+dz*d.nz
    const t=depth/facing
    if(t<=0||t>=nearest)continue
    const y=eye.y+t*dir.y
    if(y<d.sill||y>d.sill+d.height)continue
    const side=(dx+t*dir.x)*d.nz-(dz+t*dir.z)*d.nx
    if(Math.abs(side)>d.width*.5)continue
    if((player.x-d.x)*d.nx+(player.z-d.z)*d.nz<-.05)continue
    const k=Math.max(0,t-(d.lip+.1)/facing)
    if(!clear(eye,{x:eye.x+dir.x*k,z:eye.z+dir.z*k},eye.y+dir.y*k))continue
    nearest=t;hit=d
  }
  return hit
}
export function closestDoor(doors,p,yaw,clear,aim=null){
  const sx=Math.sin(yaw),sz=Math.cos(yaw)
  let best=null,rank=Infinity
  for(const d of doors){
    const dx=p.x-d.x,dz=p.z-d.z
    if(Math.abs(dx)>9||Math.abs(dz)>9)continue
    const front=dx*d.nx+dz*d.nz,side=Math.abs(dx*d.nz-dz*d.nx)
    const legacy=d.slot===slot
    if(legacy){
      if(p.z>1&&Math.hypot(p.x,p.z-1)<2.85)return d
      continue
    }
    if(front<0||front>d.lip+3.1||side>d.width*.5+(d.packageDoor?1.12:.65))continue
    const facing=sx*d.nx+sz*d.nz
    if(facing<.34)continue
    const score=aim?aim(d)+side*.002:side+.25*front+1-facing
    if(score>=rank)continue
    const offset=Math.min(d.lip,Math.max(0,front-.05))
    if(!clear(p,{x:d.x+offset*d.nx,z:d.z+offset*d.nz}))continue
    best=d;rank=score
  }
  return best
}

export function interiorFor(d){
  const original=d.slot===slot
  return {example:{...example,slot:d.slot},brief:original?brief:brief
    .replace('Malmö Central waiting bay with wooden benches','entry room for '+d.label+' with a clear passage')
    .replace(slot,d.slot)}
}
