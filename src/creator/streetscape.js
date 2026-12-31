// Supplement a validated street only. Respect the authored cast, the same
// triangle and actor ceilings, solid footprints, drive lanes and door access.
// These are local runtime choices. Never change the package or its pin.
import {budgetsFor,edgeDistance,laneFinish,touches} from './contract.js'
const {abs,floor,hypot,max,min}=Math

// Single rooms and explicitly requested destinations finish immediately.
// Nearby streets use the same generator, spread across idle callbacks.
export function finishStreet(task){
  let step
  do step=task.next()
  while(!step.done)
  return step.value
}

function distance(x,z,a,b,u,v){
  const dx=u-a,dz=v-b
  const p=max(0,min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
  return hypot(x-a-p*dx,z-b-p*dz)
}
export function localWalkers(asset){
  const {pkg,site,stats,blocks,play}=asset,street=pkg.street
  if(!stats?.budget||street?.version!==3||!street.houses.length||!['area','extension'].includes(site.kind))return []
  const cast=pkg.objects.filter(o=>o.mesh==='br/walker@1')
  const cap=budgetsFor(site,pkg.format)
  const room=min(2,cap.actors-cast.length,floor((cap.triangles-stats.triangles)/11000))
  if(room<=0)return []
  const [x0,z0]=asset.here(asset.startX,asset.startZ)
  const [l,t,r,b]=site.bounds,all=[],added=[]
  // A spare pedestrian can otherwise be just behind the starting camera
  // or on the other side of a building. Rank paths by the actual arrival.
  const heading=asset.startYaw-asset.angle
  const forwardX=-Math.sin(heading),forwardZ=-Math.cos(heading)
  const score=(x,z,d)=>{
    const facing=((x-x0)*forwardX+(z-z0)*forwardZ)/max(.01,d)
    return abs(13-d)+max(0,.95-facing)*36
  }
  const roads=street.lanes.filter((_,i)=>laneFinish(pkg,i)==='road')
  const vehicles=play?.vehicles||[],props=play?.props||[]
  const doors=(asset.street?.doors||[]).map(o=>asset.here(o.x,o.z))
  function dry(x,z){
    return x>l+.8&&x<r-.8&&z>t+.8&&z<b-.8&&(!site.joins?.length||z< -9)&&
      (!site.outline||edgeDistance(site.outline,x,z)>.8)&&
      !(site.reserve||[]).some(([a,c,u,v])=>x>a-.6&&x<u+.6&&z>c-.6&&z<v+.6)&&
      !roads.some(q=>distance(x,z,...q)<q[4]/2+.28)&&
      !vehicles.some(o=>hypot(x-o.x,z-o.z)<3.15)&&
      !props.some(o=>hypot(x-o.x,z-o.z)<1.9)&&
      !blocks.some(q=>touches(q,x,z,.59))&&
      !doors.some(([u,v])=>hypot(x-u,z-v)<1.8)&&
      !(street.decks||[]).some(a=>a.ring&&edgeDistance(a.ring,x,z)>-.7)
  }
  for(const [i,[x,z,u,v,width]] of street.lanes.entries()){
    const dx=u-x,dz=v-z,len=hypot(dx,dz)
    if(len<8)continue
    const a=dx/len,c=dz/len,road=laneFinish(pkg,i)==='road'
    if(!road&&width<2)continue
    for(const dir of road?[-1,1]:[1]){
      const offset=road?dir*(width/2+.96):.22
      const start=max(2,min(len-6,(x0-x)*a+(z0-z)*c-2))
      // Sample up and down the same mapped path before falling back to
      // its midpoint. Do not invent a path across a lawn, quay or parcel.
      for(const mid of new Set([start+2,len*.5,min(len-3,start+14),max(3,start-10)])){
        const X=x+mid*a+offset*c,Z=z+mid*c-offset*a
        const d=hypot(X-x0,Z-z0)
        if(d>105)continue
        all.push({x:X,z:Z,a,c,score:score(X,Z,d)})
      }
    }
  }
  for(const {x,z,a,c} of all.sort((p,q)=>p.score-q.score).slice(0,36)){
    const near=o=>hypot(o.x-x,o.z-z)<6
    if(added.some(near)||cast.some(near))continue
    let safe=true
    for(let i=-6;i<=6;++i){
      const X=x+i*a*.36,Z=z+i*c*.36
      if(hypot(X-x0,Z-z0)<3||!dry(X,Z)){safe=false;break}
    }
    if(!safe)continue
    // Include intervening walls. Use the existing per-area index to
    // bound the check, and only sample the first short approach.
    const steps=Math.ceil(hypot(x-x0,z-z0)/.72)
    for(let i=1;i<steps;i++){
      const X=x0+(x-x0)*i/steps,Z=z0+(z-z0)*i/steps
      if(nearbySolids(asset,X,Z,.16).some(q=>q.h>1.3&&touches(q,X,Z,.16))){safe=false;break}
    }
    if(!safe)continue
    const way=added.length===0?1:-1
    added.push({x:x-2.16*a*way,z:z-2.16*c*way,to:[x+2.16*a*way,z+2.16*c*way],
      turn:Math.atan2(a*way,c*way)*180/Math.PI,outfit:[7,9][added.length],ambient:true})
    if(added.length>=room)break
  }
  return added
}

// References only. A broken pane or an opened entrance changes immediately.
// A moving collision shape must never be inserted in this static grid.
const indices=new WeakMap()
export function nearbySolids(asset,x,z,r){
  const {blocks}=asset
  if(blocks.length<40||r>2||r<0)return blocks
  let index=indices.get(asset)
  if(!index||index.count!==blocks.length){
    const cells=new Map(),big=[]
    for(const b of blocks){
      const L=floor((b.x-b.w*.5-2)/12),R=floor((b.x+b.w*.5+2)/12)
      const T=floor((b.z-b.d*.5-2)/12),B=floor((b.z+b.d*.5+2)/12)
      if(!Number.isFinite(L+R+T+B)||(R-L+1)*(B-T+1)>100){big.push(b);continue}
      for(let i=L;i<=R;i++)for(let j=T;j<=B;j++){
        const key=i+2048*j
        if(!cells.has(key))cells.set(key,[])
        cells.get(key).push(b)
      }
    }
    if(big.length)for(const set of cells.values())set.push(...big)
    indices.set(asset,index={cells,big,count:blocks.length})
  }
  return index.cells.get(floor(x/12)+2048*floor(z/12))||index.big
}

// Subtract crossing carriageways from the sidewalk, gutters and curbs.
// Intersect the actual strip centre with oriented road rectangles, including
// T-junctions and oblique junctions. Leave collinear continuations untouched.
export function curbIntervals([x,z,u,v],offset,width,roads){
  const len=hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len
  const X=x-dz*offset,Z=z+dx*offset
  const cuts=[]
  for(const [a,b,e,f,w] of roads){
    const L=hypot(e-a,f-b),c=(e-a)/L,s=(f-b)/L
    const cross=dz*c-dx*s
    if(abs(cross)<.18)continue
    const along=dx*c+dz*s
    let l=0,r=len
    const intersect=(start,speed,lo,hi)=>{
      if(abs(speed)<1e-7)return start>=lo&&start<=hi
      const p=(lo-start)/speed,q=(hi-start)/speed
      l=max(l,min(p,q));r=min(r,max(p,q))
      return r>l
    }
    const pad=width*.5
    if(intersect((Z-b)*c-(X-a)*s,cross,-w/2-abs(along)*pad,w/2+abs(along)*pad)&&
       intersect((X-a)*c+(Z-b)*s,along,-pad-.025,L+pad+.025))cuts.push([l,r])
  }
  const spans=[]
  let at=0
  for(const [lo,hi] of cuts.sort((a,b)=>a[0]-b[0])){
    if(lo-at>.06)spans.push([at,lo])
    at=max(at,hi)
  }
  if(len-at>.06)spans.push([at,len])
  return spans
}
