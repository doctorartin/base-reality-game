// An approximate game layout in the actual game footprint. U runs across
// the stair/lift fronts. +V points back out into their shared lobby.
import {areaOf,edgeDistance} from '../creator/contract.js'
const {abs,min,max,ceil,round,hypot}=Math
const clamp=(x,a,b)=>max(a,min(x,b))
const inset=.43
export function equipment(q,x,z,r){
  const c=Math.cos(q.angle||0),s=Math.sin(q.angle||0),a=x-q.x,b=z-q.z
  return abs(c*a-s*b)<q.w*.5+r&&abs(s*a+c*b)<q.d*.5+r
}
export const fits=(s,x,z,r)=>edgeDistance(s.ring,x,z)>=r&&!(s.holes||[]).some(h=>edgeDistance(h,x,z)>-r)
function frame(x,z,nx,nz){
  const n=hypot(nx,nz)
  nx/=n;nz/=n
  return {
    x,z,nx,nz,angle:Math.atan2(nx,nz),
    world:(u,v)=>({x:x+nz*u+nx*v,z:z-nx*u+nz*v}),
    local:(a,b)=>[(a-x)*nz-(b-z)*nx,(a-x)*nx+(b-z)*nz]
  }
}
const contours=(s,p)=>[s.ring,...s.holes||[]].map(r=>r.map(([x,z])=>p.local(x,z)))
const eachEdge=(rings,hit)=>{
  for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++)if(hit(ring[j],ring[i]))return true
  return false
}
// Separating axes for an entire line segment vs a local rectangle, including
// the short edges of courts and notches that a corner-only test misses.
function crosses([a,b],[c,d],l,t,r,s){
  if(max(a,c)<l||min(a,c)>r||max(b,d)<t||min(b,d)>s)return false
  return abs((l+r-a-c)*(d-b)-(s+t-b-d)*(c-a))<=(r-l)*abs(d-b)+(s-t)*abs(c-a)+1e-8
}
function inside(loops,u,v,l,t,r,s){
  if(eachEdge(loops,(a,b)=>crosses(a,b,l,t,r,s)))return false
  return edgeDistance(loops[0],u,v)>0&&!loops.slice(1).some(h=>edgeDistance(h,u,v)>0)
}
// Protect a shoulder-wide path, not just a point. The circumscribed strip
// deliberately rejects routes that merely graze an inner corner.
function crossesCore(p,a,b,r){
  if(!p.last)return false
  if(crosses(a,b,-p.w-r,-p.depth-r,p.w+r,r))return true
  return p.lift&&crosses(a,b,p.cu-p.shaft/2-r,p.cv-p.shaft/2-r,p.cu+p.shaft/2+r,p.cv+p.shaft/2+r)
}
function clear(loops,p,a,b){
  const [x,z]=a,[u,v]=b,dx=u-x,dz=v-z,D=hypot(dx,dz)
  if(crossesCore(p,a,b,inset))return false
  if(D<1e-6)return true
  const side=([s,t])=>[(s-x)*dx/D+(t-z)*dz/D,(t-z)*dx/D-(s-x)*dz/D]
  return !eachEdge(loops,(c,d)=>crosses(side(c),side(d),-.035,-inset,D+.035,inset))
}
function routes(b,p,ground){
  const loops=contours(ground,p),lobby=[0,1.02],paths=new Map()
  const open=([x,z])=>edgeDistance(loops[0],x,z)>=inset&&!loops.slice(1).some(h=>edgeDistance(h,x,z)>-inset)
  // Populate a small visibility graph lazily. Simple entrances have a
  // direct walk and need no graph. Core corners give the far door a way
  // around. Offset polygon corners give a way around internal courtyards.
  let links
  function path(a){
    if(clear(loops,p,a,lobby))return [a,lobby]
    if(!links){
      const nodes=[]
      for(const u of [-p.w-.54,p.right+.54])for(const v of [1.02,-p.depth-.54])nodes.push([u,v])
      if(p.opposed)for(const u of [p.cu-p.shaft/2-.54,p.cu+p.shaft/2+.54])
        for(const v of [1.02,p.cv+p.shaft/2+.54])nodes.push([u,v])
      for(const r of loops){
        for(let i=0;i<r.length&&nodes.length<84;i++){
          const [x,z]=r[i],normal=([u,v])=>{
            const d=hypot(u-x,v-z)||1
            return [(v-z)/d,(x-u)/d]
          }
          const [ax,az]=normal(r[(i+r.length-1)%r.length]),[bx,bz]=normal(r[(i+1)%r.length])
          const f=1-ax*bx-az*bz
          if(f<.08||f>1.99)continue
          for(const k of [.61/f,-.61/f]){
            const q=[x+k*(ax-bx),z+k*(az-bz)]
            if(open(q))nodes.push(q)
          }
        }
      }
      links=[[lobby]]
      const pending=nodes.filter(open)
      for(let i=0;i<links.length&&pending.length;i++){
        for(let j=pending.length-1;j>=0;j--)if(clear(loops,p,pending[j],links[i][0])){
          links.push([pending[j],...links[i]])
          pending.splice(j,1)
        }
      }
    }
    let via,best=Infinity
    for(const route of links){
      let len=0,q=a
      for(const next of route){len+=hypot(q[0]-next[0],q[1]-next[1]);q=next}
      if(len<best&&clear(loops,p,a,route[0])){best=len;via=route}
    }
    return via&&[a,...via]
  }
  for(const d of b.doors){
    const sill=p.local(d.x,d.z),entry=v=>p.local(d.x-v*d.nx,d.z-v*d.nz)
    const a=entry(.81)
    if(!open(a)||crossesCore(p,sill,a,.46))return
    const width=d.width||1.2,span=width>1.55?width/2:width
    // A turn just behind an open door can clip the end of the leaf on
    // the way back. Reserve a straight approach past the swing whenever
    // possible. Keep a direct narrow route if the lobby is very shallow.
    const lead=entry(span+.54)
    let route=open(lead)&&clear(loops,p,a,lead)&&path(lead)
    if(!route)route=path(a)
    if(!route)return
    paths.set(d.slot,[sill,...route])
  }
  return paths
}

// A footprint alone does not know about the playable edge, overlapping
// street meshes or raised solids. Sweep the proven route against those
// too. For stacked flights a single vertical query covers all storeys.
function walkable(b,p,paths){
  if(!b.clear)return true
  const bottom=b.base,top=bottom+(b.floors-1)*p.h+1.79
  function lane(points,high){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i]
      const n=max(1,ceil(hypot(u-x,v-z)/.26))
      for(let j=0;j<=n;j++){
        const a=p.world(x+(u-x)*j/n,z+(v-z)*j/n)
        if(!b.clear(a.x,a.z,bottom,.345,high))return false
      }
    }
    return true
  }
  for(const path of paths.values())if(!lane(path,bottom+1.79))return false
  if(p.hatch&&!lane([[0,1.02],[p.hatch.u,1.02],[p.hatch.u,-p.hatch.run-.54]],p.hatch.y+1.79))return false
  if(!p.topFloor)return true
  const m=-(p.run+p.depth)/2,a=p.w/2
  if(!lane([[-a,1.02],[-a,m],[a,m],[a,1.02],[-a,1.02]],top))return false
  return !p.lift||lane([[0,1.02],[p.cu,1.02],[p.cu,p.cv]],top)
}

// A single, narrower service flight takes the last occupied floor to
// a roof landing. Its hole only needs the length occupied by the head and
// shoulders at the top. On a slope, line the opening up to a level kerb.
function roofStair(b,p){
  const u=-p.w/2,w=min(1.13,p.w-.055),run=p.depth-.98
  const point=(x,d)=>p.world(u+x,-run+d)
  const exit=point(0,-.54)
  const base=b.top-p.h
  let y=b.roofY?.(exit.x,exit.z)??b.top
  if(b.roofY&&y<b.top+b.rise){
    for(const x of [-w/2,0,w/2])for(const d of [-.94,0,.7,1.42,2.1]){
      const q=point(x,d)
      y=max(y,b.roofY(q.x,q.z)??b.top)
    }
  }
  const rise=y-base,n=ceil(rise/.204)
  const d=min(run,2.09*run/rise+.26)
  // Older Stockholm meshes also draw a horizontal plate at the eave.
  // Cut that one below the lid where the climbing player's head passes.
  const cut=min(run,(rise-p.h+2.09)*run/rise+.26)
  for(const q of b.plant||[]){
    const [x,z]=p.local(q.x,q.z)
    const a=(q.angle||0)-p.angle,c=Math.cos(a),s=Math.sin(a)
    const dx=x-u,dz=z+run-(cut-.98)/2,W=w/2+.12,D=(cut+.98)/2+.12
    if(abs(dx)<=W+(abs(c)*q.w+abs(s)*q.d)/2&&abs(dz)<=D+(abs(s)*q.w+abs(c)*q.d)/2&&
      abs(dx*c-dz*s)<=q.w/2+abs(c)*W+abs(s)*D&&abs(dx*s+dz*c)<=q.d/2+abs(s)*W+abs(c)*D)return null
  }
  const onCap=b.cap?.some(q=>fits(q,exit.x,exit.z,.41))
  // Also check the step *off* the landing. A boxed-in kerb at the high
  // end of a pitched roof is a poor choice if a clear crossing fits.
  const walkOff=!b.roofY||[[0,-1.08],[w/2+.1,-.54],[-w/2-.1,-.54]].some(([x,z])=>{
    const q=point(x,z)
    return fits(b,q.x,q.z,.4)&&abs(y-b.roofY(q.x,q.z))<.32&&
      !b.plant?.some(e=>equipment(e,q.x,q.z,.32))
  })
  return {u,w,run,y,base,rise,d,cut,n,exit:{...exit,y},onCap,walkOff}
}

// A high dormer can meet a sloping roof well above its local surface.
// Try a short return flight only after the lobby, shop and every entrance
// are fixed. The foot needs clear roof beyond the last tread in both
// directions of travel. Never bridge a courtyard or an occupied bay.
function roofReturn(b,p,a){
  const pitch=.25,width=.84
  for(const [dx,dz] of [[1,0],[-1,0],[0,-1]]){
    const u=a.u+dx*(a.w/2+.03),v=-a.run-.54+dz*.44
    const point=t=>p.world(u+t*dx,v+t*dz)
    let clear=true
    for(let n=1;n<=13&&clear;n++){
      const end=n*pitch,q=point(end),y=b.roofY(q.x,q.z)
      if(!Number.isFinite(y))break
      const rise=(a.y-y)/(n+1)
      if(rise>.2||rise<.11)continue
      // Check the whole run, plus enough real roof to turn around.
      for(let j=0;j<=2*n+4;j++){
        const t=j*pitch/2,r=point(t),h=b.roofY(r.x,r.z)
        const top=a.y-rise*min(n+1,1+Math.floor(t/pitch))
        if(!Number.isFinite(h)||!fits(b,r.x,r.z,width/2+.09)||
          b.plant?.some(e=>equipment(e,r.x,r.z,width/2))||
          b.clear&&!b.clear(r.x,r.z,min(h,top),width/2,max(h,top)+1.79)||
          h>top+.13||t>=end&&abs(h-y)>.18){clear=false;break}
      }
      if(clear)return {u,v,dx,dz,n,pitch,width,rise,exit:point(end+.5)}
    }
  }
}

// The two regular flights share one core. Try a progressively tighter
// fit, finally moving the car across the lobby on a long narrow plot.
function search(b,h,last,lift,attempts,mode,extend){
  if(!attempts.remaining||extend&&!attempts.extended)return null
  const compact=mode>0,offset=mode>=2,tight=mode>=3,opposed=mode===4
  const n=ceil(h/.365),run=last?n*(tight?.192:compact?.248:.29):0
  const w=last?(tight?.92:offset?1.13:compact?1.31:1.67):1.17,landing=tight?1.03:compact?1.36:1.79
  // For a taller attic give the service flight a longer run before
  // trying a steeper fit. The normal landings then have extra clearance.
  const length=extend?.98+(h+attempts.rise)*.66:0
  if(extend&&length<=run+landing)return null
  const depth=last?max(run+landing,length):.84,side=tight?.108:offset?.16:compact?.25:.92
  const shaft=lift?(tight?1.41:offset?1.83:compact?2.16:2.49):0,right=w+(lift&&!opposed?shaft+.11:0)
  const cu=opposed?0:right-shaft/2,cv=opposed?2.04+shaft/2:-shaft/2
  const front=opposed?cv+shaft/2+side:tight?1.49:compact?1.72:2.08
  const ground=b.section?.(0)||b
  // Search near the entrance first, then across the body of the building.
  // A shallow lot can take a sideways stair facing a cross corridor.
  for(const d of attempts.doors){
    for(const [nx,nz] of [[d.nx,d.nz],[-d.nz,d.nx],[d.nz,-d.nx],[-d.nx,-d.nz]]){
      const origin=frame(d.x,d.z,nx,nz),loops=contours(b,origin)
      let l=Infinity,r=-l,t=l,s=r
      for(const [x,z] of loops[0]){l=min(x,l);r=max(x,r);t=min(z,t);s=max(z,s)}
      l+=w+side;r-=right+side;t+=depth+side;s-=front
      if(l>r||t>s)continue
      const candidates=(lo,hi,values)=>{
        if(offset)values.push(lo+(hi-lo)/6,hi-(hi-lo)/6)
        return new Set([...values,(lo+hi)/2,lo,hi].map(a=>clamp(a,lo,hi)))
      }
      // Prefer a usable level crown over a dormer on a slope. Put the
      // *exit*, not the centre of a much larger core, onto the cap.
      const caps=last===b.floors?attempts.caps.map(q=>origin.local(...q)):[]
      const us=candidates(l,r,[...caps.map(([x])=>x+w/2),last?w/2:0,(w-right)/2,-right-2.2,w+2.2])
      const vs=candidates(t,s,[...caps.map(([,z])=>z+depth-.44),last?-3.8:-2.7,-2.14,-7])
      for(const v of vs)for(const u of us){
        // A lift is shallower than the stair beside it. In tight layouts
        // reserve both complete rectangles and the common front aisle,
        // leaving the unused corner behind the cab for existing roof art.
        if(!inside(loops,u,v,u-w-side,v-depth-side,u+(offset?w:right)+side,v+front))continue
        if(offset&&lift&&!opposed&&!inside(loops,u+w+.24,v,u+w+.05,v-shaft-.095,u+right+side,v+front))continue
        const {x,z}=origin.world(u,v)
        const p={...frame(x,z,nx,nz),last,topFloor:b.floors-1,lift,n,h,w,landing,run,depth,right,shaft,cu,cv,opposed}
        // A crown can sit entirely outside the playable edge. Reject a
        // clipped flight before it consumes a full collision sweep attempt.
        // Every point below is also visited by walkable() on a valid plan.
        if(b.boundary&&last){
          const inBounds=(u,v)=>{
            const q=p.world(u,v)
            return b.boundary(q.x,q.z)>=.345
          }
          if(!inBounds(0,1.02)||last===b.floors&&!inBounds(-w/2,-depth+.44)||
            p.topFloor&&(!inBounds(w/2,-(run+depth)/2)||!inBounds(-w/2,-(run+depth)/2)||lift&&!inBounds(cu,cv)))continue
        }
        if(last===b.floors){
          p.hatch=roofStair(b,p)
          if(!p.hatch||!p.hatch.walkOff&&attempts.reserve)continue
        }
        const paths=routes(b,p,ground)
        if(paths){
          if(walkable(b,p,paths)){
            // At a seeded shop, check the existing browsing aisle before
            // committing the stair position. Keep a safe plan in reserve.
            if(b.acceptPlan&&!b.acceptPlan(b,{...p,paths,approach:d=>paths.get(d.slot).map(q=>p.world(...q))})){
              attempts.alt??={...p,paths}
              if(++attempts.rejected>=48)return attempts.reserve||attempts.alt
              continue
            }
            if(!p.hatch||p.hatch.walkOff&&(b.acceptPlan||!b.cap?.length||p.hatch.onCap))return {...p,paths}
            // A short dormer is still better than losing the route if
            // the flat crown is smaller than the stair or off-centre.
            if(!attempts.reserve||!attempts.reserve.hatch.walkOff&&p.hatch.walkOff)attempts.reserve={...p,paths}
            if(p.hatch.walkOff&&++attempts.tried>=5)return attempts.reserve
            continue
          }
          if((extend?--attempts.extended:--attempts.remaining)<=0)return null
        }
      }
    }
  }
}

export function floorPlan(b){
  if(!Array.isArray(b?.doors)||!Number.isInteger(b.floors)||b.floors<1||!Number.isFinite(b.base+b.top))return null
  const h=(b.top-b.base)/b.floors
  if(h<2.39||!b.ring||abs(areaOf(b.ring))<8||[b.ring,...b.holes||[]].some(r=>r.length<3||r.some(([x,z])=>!Number.isFinite(x+z))))return null
  if(b.doors.some(d=>!Number.isFinite(d.x+d.z+d.nx+d.nz)||abs(hypot(d.nx,d.nz)-1)>.005))return null
  const ground=b.section?.(0)||b
  if(b.doors.some(d=>!fits(ground,d.x-d.nx*.81,d.z-d.nz*.81,inset)))return null
  // Keep the frame stable when the same set of door anchors is discovered
  // in a different order after a neighbourhood has streamed out.
  const doors=b.doors.slice().sort((a,b)=>a.slot<b.slot?-1:a.slot>b.slot?1:0).slice(0,8)
  // A wall breach may be a shell's first entrance. Its longest edges
  // give stable orientation candidates without inventing door slots.
  if(!doors.length){
    const edges=b.ring.map(([x,z],i)=>{
      const [a,c]=b.ring[(i+1)%b.ring.length],len=hypot(a-x,c-z)
      return {x:(x+a)/2,z:(z+c)/2,nx:(c-z)/len,nz:(x-a)/len,len}
    })
    doors.push(...edges.filter(e=>e.len>.1).sort((a,b)=>b.len-a.len).slice(0,3))
  }
  const caps=(b.cap||[]).slice(0,2).map(({ring})=>
    ring.reduce(([x,z],[a,c])=>[x+a/ring.length,z+c/ring.length],[0,0]))
  // Other wings may have a much taller ridge than the usable roof deck.
  const rise=caps.length?max(...caps.map(q=>(b.roofY?.(...q)??b.top)-b.top)):b.rise
  const anchors={doors,caps,rise,remaining:12,extended:3,tried:0,rejected:0}
  const generic=b.generic!==false
  const lift=b.floors>1&&(generic||!!b.lift)
  let p
  for(const last of generic||b.roof?[b.floors,b.floors-1]:[b.floors-1]){
    for(let mode=0;mode<=(lift?4:3)&&!p;mode++){
      if(last===b.floors&&rise>1)p=search(b,h,last,lift,anchors,mode,true)
      p??=search(b,h,last,lift,anchors,mode,false)
    }
    p??=anchors.reserve||anchors.alt
    if(p)break
  }
  if(!p)return null
  const {world,h:dy,run,depth,w,cu,cv,last,hatch}=p
  if(hatch&&!hatch.walkOff&&b.roofY){
    hatch.steps=roofReturn(b,p,hatch)
    if(hatch.steps)hatch.walkOff=true
  }
  const roof=!!hatch,floor=k=>roof&&k===last?hatch.y:b.base+dy*k
  const point=([u,v],k=0)=>({...world(u,v),y:floor(k)})
  const approach=d=>p.paths.get(d.slot??d)?.map(a=>point(a))||[]
  function route(k){
    if(k<0||k>=last)return []
    if(hatch&&k===p.topFloor)return [point([0,1.02],k),point([hatch.u,1.02],k),
      point([hatch.u,0],k),hatch.exit]
    const mid=-(depth+run)/2,a=w/2
    return [point([0,1.02],k),point([-a,1.02],k),point([-a,0],k),point([-a,-run],k+.5),
      point([-a,mid],k+.5),point([a,mid],k+.5),point([a,-run],k+.5),point([a,0],k+1),
      point([a,1.02],k+1),point([0,1.02],k+1)]
  }
  function locate(x,z,y=b.base){
    const [u,v]=p.local(x,z),level=clamp(round((y-b.base)/h),0,last)
    let zone=roof&&level===last?'roof':'hall'
    if(hatch&&y>=hatch.base-.1&&abs(u-hatch.u)<w/2&&v<0&&v>-hatch.run)zone='stairs'
    else if(zone!=='roof'&&last&&v<=0&&v>=-depth&&abs(u)<w)zone=v<-run?'landing':'stairs'
    else if(zone!=='roof'&&lift&&abs(u-cu)<p.shaft/2&&abs(v-cv)<p.shaft/2)zone='lift'
    return {u,v,level,zone}
  }
  return Object.assign(p,{floor,approach,route,locate,roof,lobby:world(0,1.02),
    cab:lift?world(cu,cv):null,call:lift?world(cu,p.opposed?1.49:1.02):null})
}

// Intersect a partition line with the full footprint including its courts.
// Reserve the lobby and every proven door route on all stories. Bound both
// the number of pieces and their length so damage stays local.
export function partitions(p,loops){
  const out=[]
  function cut(vertical,at,gap){
    const ts=[],idx=vertical?0:1,xy=(a,b)=>vertical?[a,b]:[b,a]
    eachEdge(loops,(a,b)=>{
      if((a[idx]>at)!==(b[idx]>at))ts.push(a[1-idx]+(b[1-idx]-a[1-idx])*(at-a[idx])/(b[idx]-a[idx]))
    })
    ts.sort((a,b)=>a-b)
    for(let i=1;i<ts.length;i+=2){
      const lo=max(ts[i-1]+.04,gap-12),hi=min(ts[i]-.04,gap+12)
      if(hi-lo<3.6||gap<lo||gap>hi)continue
      for(const side of [-1,1]){
        const end=side<0?lo:hi,start=gap+side*1.04,len=abs(end-start)
        if(len<1.38||side*(end-start)<0)continue
        const count=ceil(len/2.85),width=len/count
        for(let j=0;j<count&&out.length<24;j++){
          const [u,v]=xy(at,start+side*(j+.5)*width)
          const a=vertical?.066:width/2,b=vertical?width/2:.066
          // A stepped or oblique frontage can approach either end of
          // this bay. Keep a usable aisle along both complete faces.
          const span=vertical?1.31:a,reach=vertical?b:1.31
          if(!inside(loops,u,v,u-span,v-reach,u+span,v+reach))continue
          if(out.some(q=>abs(q.u-u)<a+q.a+.025&&abs(q.v-v)<b+q.b+.025&&(q.vertical!==vertical)))continue
          let reserved=false
          for(const path of p.paths.values())for(let k=1;k<path.length;k++){
            if(crosses(path[k-1],path[k],u-a-.61,v-b-.61,u+a+.61,v+b+.61))reserved=true
          }
          if(!reserved)out.push({u,v,a,b,vertical,width})
        }
      }
    }
  }
  // Only divide bays that have usable room on the other side.
  for(const [edge,dir] of [[-p.w,-1],[p.right,1]]){
    const at=edge+2.15*dir
    if(inside(loops,at+dir*1.1,1,at+min(0,dir*2.15),-.55,at+max(0,dir*2.15),2.55))cut(true,at,1.02)
  }
  for(const [at,dir] of [[-p.depth-2.03,-1],[3.3,1]]){
    if(p.opposed&&dir>0)continue
    if(inside(loops,0,at+dir*1.1,-1.7,at+min(0,dir*2.18),1.7,at+max(0,dir*2.18)))cut(false,at,0)
  }
  return out
}

export const localSection=(s,p)=>contours(s,p)
