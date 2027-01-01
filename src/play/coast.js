// Shared by the package validator and the live renderer. All coordinates
// in this file are metres in the caller's frame. Never infer water from
// context geometry or from the atlas.
import {edgeDistance,touches,waterBox} from '../creator/contract.js'
import {doorPath} from '../creator/directions.js'
import {vehicleSizes} from './catalog.js'
const {cos,sin,hypot,PI,atan2}=Math

export const watercraft=kind=>kind==='speedboat'||kind==='jetski'

// Five overlapping discs enclose the entire beam at the bow and stern too.
// A point inside the ring alone would permit clipping narrow banks/islands.
export function afloat(kind,x,z,a,wet){
  const [length,beam]=vehicleSizes[kind],q=length*.2
  const c=cos(a)*q,s=sin(a)*q,r=hypot(q,beam)*.5+.035
  for(let i=-2;i<=2;i++)if(!wet(x+c*i,z-s*i,r))return false
  return true
}

function launchable(kind,x,z,a,wet){
  if(!afloat(kind,x,z,a,wet))return false
  // Need room to make way, and at least one side clear for turning
  // and a swimmer. A reflecting pool or decorative channel is not a dock.
  const c=cos(a),s=sin(a),span=kind==='speedboat'?12:9
  for(let i=1;i<=span;i++)if(!afloat(kind,x+c*i,z-s*i,a,wet))return false
  return [1,-1].some(k=>wet(x+c*4+k*s*3,z-s*4+k*c*3,3.55))
}

function alongside(ring,x,z,dry){
  let nearest=Infinity,landing
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [u,v]=ring[j],[p,q]=ring[i],dx=p-u,dz=q-v,L=hypot(dx,dz)
    if(L<2.1)continue
    const t=((x-u)*dx+(z-v)*dz)/L
    if(t<.82||t>L-.82)continue
    const X=u+dx*t/L,Z=v+dz*t/L,d=hypot(x-X,z-Z)
    if(d>2.65||d<.55||d>=nearest)continue
    const nx=(X-x)/d,nz=(Z-z)/d
    if(![.5,.9,1.5].every(n=>dry(X+nx*n,Z+nz*n,.41)))continue
    nearest=d
    landing={x:X+nx*.9,z:Z+nz*.9,nx,nz,edgeX:X,edgeZ:Z}
  }
  return landing
}

// Enumerate safe suggestions once at load. Only real shoreline edges are
// candidates. Exposed bends and holes remain part of the navigation test.
export function* moorings(kind,ring,wet,dry){
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [x,z]=ring[j],[u,v]=ring[i],L=hypot(u-x,v-z)
    if(L<9)continue
    const c=(u-x)/L,s=(z-v)/L
    for(const n of [.5,.23,.77])for(const side of [-1,1]){
      const d=vehicleSizes[kind][1]*.5+.91
      const p=x+c*n*L+s*d*side,q=z-s*n*L+c*d*side
      if(!wet(p,q,1.13))continue
      const landing=alongside(ring,p,q,dry)
      if(!landing)continue
      for(const dir of [1,-1]){
        const a=atan2(dir*s,dir*c)-dir*side*.155
        if(launchable(kind,p,q,a,wet)){
          yield {x:p,z:q,angle:a,landing}
          break
        }
      }
    }
  }
}

export function shoreTest(site,ring,blocks,islets){
  const [l,t,r,b]=site.bounds
  const inside=(x,z,gap)=>x>l+gap&&x<r-gap&&z>t+gap&&z<b-gap&&
    (!site.outline||edgeDistance(site.outline,x,z)>=gap)
  const dry=(x,z,gap)=>inside(x,z,gap)&&(edgeDistance(ring,x,z)<=-gap||!!islets?.some(r=>edgeDistance(r,x,z)>=gap))&&
    !(site.reserve||[]).some(([a,b,c,d])=>x>a-gap&&x<c+gap&&z>b-gap&&z<d+gap)&&
    !blocks.some(o=>touches(o,x,z,gap))
  const wet=(x,z,gap)=>inside(x,z,gap)&&edgeDistance(ring,x,z)>=gap&&!islets?.some(r=>edgeDistance(r,x,z)>-gap)
  return {wet,dry}
}

// Return the real reachable *land* endpoint, for inclusion in the
// package's normal flood-fill reachability check. Never a spawn over water.
export function coastalBerth(pkg,site,vehicle,blocks=[]){
  const {kind,x,z,turn}=vehicle
  if(!watercraft(kind)||!Number.isFinite(x+z+turn))return null
  for(const [index,p] of (pkg.street?.patches||[]).entries()){
    if(p.surface!=='water')continue
    const {wet,dry}=shoreTest(site,p.ring,blocks,p.holes)
    if(!launchable(kind,x,z,turn*PI/180,wet))continue
    const landing=alongside(p.holes?.[0]||p.ring,x,z,dry)
    if(landing)return {...landing,index}
  }
  return null
}

export const berthHint='Keep a clear, reachable bank and at least 9 m of open water with room to turn.'

// Supply the same walk blockers the current package validator uses,
// including any parked cars. Optional runtime filtering handles occupied
// landings across neighbouring builds. No local state or map requests.
export function automaticBerth(pkg,site,rows=[],blocks=[],arrival=site.spawn,eligible=()=>true,deferred=false){
  if(rows.some(q=>watercraft(q.kind)))return null
  const patches=pkg.street?.patches||[]
  if(!patches.some(q=>q.surface==='water'))return null
  const [l,t,r,b]=site.bounds
  if(!deferred&&(!arrival||(r-l)*(b-t)>20000))return null
  const obstacles=blocks.slice()
  for(const [index,p] of patches.entries())if(p.surface==='water'){
    const a=waterBox(p,index)
    if(!obstacles.some(o=>o.id===a.id))obstacles.push(a)
  }
  let probes=0
  for(const [index,p] of patches.entries()){
    if(p.surface!=='water')continue
    const {wet,dry}=shoreTest(site,p.ring,obstacles,p.holes),kind='jetski'
    for(const q of moorings(kind,p.holes?.[0]||p.ring,wet,dry)){
      const access={...q.landing,index}
      if(!eligible(access))continue
      // An island or enclosed basin may have a perfectly dry but unreachable
      // edge. Bound the total number of floods per package at load time.
      if(++probes>3)return null
      // A caller which already owns the full package flood can defer
      // *only* this final reachability check and test access itself.
      if(!deferred&&!doorPath(site,obstacles,arrival,[access.x,access.z]))continue
      return {id:'quay-'+index,kind,x:q.x,z:q.z,turn:q.angle*180/PI,access}
    }
  }
  return null
}
