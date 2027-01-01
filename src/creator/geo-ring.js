// A geographic receipt is a frozen contour and an ordered set of public
// cell identities. It can be opened offline. It grants no rights. The
// Worker independently reassembles the cells against the authoritative map.
import {areaOf,edgeDistance} from './contract.js'

export const geoVersion='ug1'
export const workLimit=600
export const geographic=s=>s?.kind==='area'&&typeof s.block==='string'&&s.block.startsWith(geoVersion+':')
export const terrainTypes=['land','street','park','field','forest','sports','square','river','water','shore','island','mountain','path','beach','mixed','sparse']
const {abs,min,max,hypot}=Math
export const nearLon=(x,o)=>x-o>180?x-360:x-o< -180?x+360:x
export const worldLon=x=>x>=180?x-360:x< -180?x+360:x
export const metreAt=lat=>111320*Math.max(.000005,Math.cos(lat*Math.PI/180))
// The whole footprint must be on ONE sheet, even at the opposite
// meridian. Per-vertex wrapping would turn it into a 359-degree polygon.
export const onSheet=(ring,o)=>{
  const x0=ring[0][0]
  let west=Infinity,east=-Infinity
  const line=ring.map(([x,y])=>{
    const u=nearLon(x,x0)
    west=Math.min(west,u);east=Math.max(east,u)
    return [u,y]
  })
  const x=(west+east)/2,shift=nearLon(x,o)-x
  if(shift)for(const p of line)p[0]+=shift
  return line
}
export const boxOf=r=>{
  let l=Infinity,b=l,t=-l,h=t
  for(const [x,y] of r){l=min(l,x);b=min(b,y);t=max(t,x);h=max(h,y)}
  return [l,b,t,h]
}
export const disjoint=(a,b,e=0)=>a[2]<b[0]-e||a[0]>b[2]+e||a[3]<b[1]-e||a[1]>b[3]+e
export const inBox=([x,y],[l,b,r,t],pad=0)=>x>=l-pad&&x<=r+pad&&y>=b-pad&&y<=t+pad
export const lex=(a,b)=>a<b?-1:a>b?1:0
export const compare=(a,b)=>a[0]-b[0]||a[1]-b[1]
export const lift=(r,[lon,lat])=>{
  const k=metreAt(lat)
  return onSheet(r,lon).map(([x,y])=>[(x-lon)*k,(lat-y)*111320])
}
export const lengthOf=r=>r.reduce((n,[x,y],i)=>n+hypot(r.at(i-1)[0]-x,r.at(i-1)[1]-y),0)
export function originOf(r){
  const [l,b,u,t]=boxOf(onSheet(r,r[0][0]))
  return [worldLon(+((l+u)/2).toFixed(9)),+((b+t)/2).toFixed(9)]
}
// WGS84 is clockwise for a positive east/south game polygon. Retain every
// vertex, including collinear points where other units meet this boundary.
export function ordered(r){
  r=r.map(([x,y])=>[worldLon(x),y])
  if(areaOf(lift(r,originOf(r)))<0)r.reverse()
  const i=r.reduce((n,p,j)=>compare(p,r[n])<0?j:n,0)
  return r.slice(i).concat(r.slice(0,i))
}
export function measures(r){
  const origin=originOf(r),local=lift(r,origin)
  const [l,b,u,t]=boxOf(local)
  return {origin,area:abs(areaOf(local)),perimeter:lengthOf(local),width:u-l,depth:t-b,
    size:2*Math.ceil(max(-l,-b,u,t)+.01)}
}

const epsilon=2e-7 // metres, only for floating point reprojection
const side=(p,a,b)=>(b[0]-a[0])*(p[1]-a[1])-(p[0]-a[0])*(b[1]-a[1])
function intersects(a,b,p,q){
  const u=hypot(a[0]-b[0],a[1]-b[1])*epsilon
  const v=hypot(p[0]-q[0],p[1]-q[1])*epsilon
  const s=side(a,p,q),t=side(b,p,q)
  if(!((s< -v&&t>v)||(s>v&&t< -v)))return false
  const m=side(p,a,b),n=side(q,a,b)
  return (m< -u&&n>u)||(m>u&&n< -u)
}
// A vertex on an edge, or a shared wall, is not interior overlap. Also
// check collinear edges with the filled side on the SAME side (identical
// rings, and overlaps with all corners precisely on another boundary).
export function interiorsOverlap(a,b){
  if(!a?.length||!b?.length)return false
  const origin=a[0]
  if(abs(nearLon(b[0][0],origin[0])-origin[0])*metreAt(origin[1])>40000||abs(b[0][1]-origin[1])>.4)return false
  let r=lift(a,origin),s=lift(b,origin)
  if(disjoint(boxOf(r),boxOf(s)))return false
  if(areaOf(r)<0)r.reverse()
  if(areaOf(s)<0)s.reverse()
  for(const p of r)if(edgeDistance(s,...p)>epsilon)return true
  for(const p of s)if(edgeDistance(r,...p)>epsilon)return true
  for(let i=0;i<r.length;i++){
    const u=r[i],v=r.at(i-1)
    const dx=u[0]-v[0],dy=u[1]-v[1],l=hypot(dx,dy)
    if(l<epsilon)continue
    for(let j=0;j<s.length;j++){
      const p=s.at(j-1),q=s[j]
      if(intersects(v,u,p,q))return true
      if(abs(side(p,v,u))>epsilon*l||abs(side(q,v,u))>epsilon*l)continue
      const project=([x,y])=>((x-v[0])*dx+(y-v[1])*dy)/l
      const x=project(p),y=project(q)
      if(y>x&&min(l,y)-max(0,x)>epsilon)return true
    }
    // A diagonal can enter and leave through two existing vertices.
    if(edgeDistance(s,(u[0]+v[0])/2,(u[1]+v[1])/2)>epsilon)return true
  }
  for(let i=0;i<s.length;i++){
    const [x,y]=s[i],[u,v]=s.at(i-1)
    if(edgeDistance(r,(x+u)/2,(y+v)/2)>epsilon)return true
  }
  return false
}
export function commonLength(a,b){
  const r=lift(a,a[0]),s=lift(b,a[0])
  if(disjoint(boxOf(r),boxOf(s),epsilon))return 0
  let total=0
  for(let i=0;i<r.length;i++){
    const u=r[i],v=r.at(i-1),dx=u[0]-v[0],dy=u[1]-v[1],l=hypot(dx,dy)
    if(l<epsilon)continue
    const along=([x,y])=>((x-v[0])*dx+(y-v[1])*dy)/l
    for(let j=0;j<s.length;j++){
      const p=s[j],q=s.at(j-1)
      if(abs(side(p,v,u))>epsilon*l||abs(side(q,v,u))>epsilon*l)continue
      const x=along(p),y=along(q)
      total+=max(0,min(l,max(x,y))-max(0,min(x,y)))
    }
  }
  return total
}

export function geographicSelection(ids,ring,minutes,terrain){
  const {origin:[lon,lat],size}=measures(ring)
  return {kind:'area',lon,lat,size,block:geoVersion+':'+JSON.stringify([ids,minutes,terrain,ring])}
}
// A compact representative point for concave and crescent-shaped sites.
// This is an arrival candidate, never the source of a boundary or claim.
export function clearPoint(r){
  const [l,b,u,t]=boxOf(r)
  let best=-Infinity,at
  const assess=(x,y)=>{
    const score=edgeDistance(r,x,y)
    if(score>best){best=score;at=[x,y]}
  }
  assess((l+u)/2,(b+t)/2)
  if(best<4){
    for(let j=0;j<13;j++)for(let i=0;i<13;i++)assess(l+(u-l)*(i+.5)/13,b+(t-b)*(j+.5)/13)
    for(let step=max(u-l,t-b)/20;step>.04&&best<4;step/=2){
      const [x,y]=at
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)assess(x+i*step,y+j*step)
    }
  }
  return {at,best}
}
export function decodeGeographic(selection,geo){
  const fault=()=>{throw Error('This geographic selection is incomplete or changed. Reopen the original kit or select the area again.')}
  const {block,lon,lat,size}=selection
  if(!geographic(selection)||block.length>21800||!Number.isInteger(size)||size<=0||size>1800)fault()
  let data
  try{data=JSON.parse(block.slice(4))}catch{fault()}
  if(!Array.isArray(data)||data.length!==4)fault()
  const [ids,minutes,terrain,ring]=data
  if(!Array.isArray(ids)||!ids.length||ids.length>48||new Set(ids).size!==ids.length||
    ids.some(id=>typeof id!=='string'||!/^[a-zA-Z0-9._-]{3,48}$/.test(id))||
    !Number.isInteger(minutes)||minutes<1||minutes>workLimit||!terrainTypes.includes(terrain)||
    !Array.isArray(ring)||ring.length<3||ring.length>512||ring.some(p=>!Array.isArray(p)||p.length!==2||
      !Number.isFinite(p[0])||!Number.isFinite(p[1])||abs(p[0])>180||abs(p[1])>90))fault()
  const expected=geographicSelection(ids,ordered(ring),minutes,terrain)
  if(block!==expected.block||size!==expected.size||lon!==expected.lon||lat!==expected.lat)fault()
  const outline=ring.map(([x,y])=>[(nearLon(x,lon)-lon)/(geo[1][0]-lon),(y-lat)/(geo[2][1]-lat)])
  const area=areaOf(outline)
  if(!Number.isFinite(area)||area<1||area>180000||outline.some(([x,y])=>max(abs(x),abs(y))>size/2))fault()
  const corners=new Set()
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline.at(i-1)
    if(corners.has(a.join()))fault()
    corners.add(a.join())
    for(let j=0;j<i-1;j++){
      if(!j&&i===outline.length-1)continue
      const p=outline[j],q=outline.at(j-1)
      if(intersects(a,b,p,q))fault()
      const on=(v,s,t)=>inBox(v,boxOf([s,t]),epsilon)&&abs(side(v,s,t))<=epsilon*hypot(s[0]-t[0],s[1]-t[1])
      if(on(a,p,q)||on(b,p,q)||on(p,a,b)||on(q,a,b))fault()
    }
  }
  const {at,best}=clearPoint(outline)
  if(best<.4)fault()
  return {outline,ring,spawn:[...at,0],units:{ids,minutes,terrain,version:geoVersion}}
}
