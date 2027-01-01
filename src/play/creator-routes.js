// Shared by the game, reward validator and portable place checker. All
// distances in a place are local to its checked frame, never camera pixels.
import {approach,edgeDistance,laneFinish,touches} from '../creator/contract.js'
import {ACTIVITY} from './catalog.js'

// The same template builds the gates for a surveyed city run and a place.
// Only a landing reached on the loaned cable can clear a grapple gate.
export function makeCourse(meta,line){
  const {kind}=meta,points=[],[x,z]=line[0]
  const race=kind==='race',delivery=kind==='delivery',stunt=kind==='stunt'
  let metres=0
  points.push({x,z,action:'start'})
  for(let i=1;i<line.length;i++){
    const [a,b]=line[i-1],[u,v]=line[i],d=Math.hypot(u-a,v-b)
    const point=(t,action)=>points.push({x:a+(u-a)*t,z:b+(v-b)*t,action})
    metres+=d
    if(stunt){point(34/d,'ramp');point(1,'runout');break}
    // Avoid long blind straights and require the connected road through
    // bends. Deliveries stop at the middle drop and end of the run.
    const n=Math.max(1,Math.ceil(d/(race||delivery?54:kind==='escape'?34:kind==='parkour'?45:90)))
    for(let j=1;j<=n;j++){
      const end=j===n&&(i===line.length-1)
      const stop=delivery&&j===n&&(end||i===Math.ceil((line.length-1)/2))
      point(j/n,kind==='parkour'?'hook':kind==='hunt'?'token':stop?'drop':
        kind==='contract'&&end?'tag':'gate')
    }
  }
  const rival=race?Math.round((metres/11.2+2.6)*1000):0
  const limit=race?Math.ceil(rival/1000):stunt?35:kind==='hunt'?240:
    Math.min(210,Math.max(60,Math.ceil(metres/(delivery?5.8:1.75)+22)))
  return {...meta,x,z,points,metres:Math.round(metres),rival,limit,version:1}
}

export function creatorRoutes({id,site,pkg,blocks,diagnose=()=>{}}){
  const street=pkg?.street
  if(!street||!['area','extension'].includes(site?.kind))return []
  const {lanes}=street,routes=[],explicit=pkg.play?.activities||[]
  if(!Array.isArray(blocks)){
    diagnose('auto','Missing checked street colliders. Revalidate the package.')
    return []
  }
  const [l,t,r,b]=site.bounds,extension=site.kind==='extension'
  const start=!extension&&lanes.length?approach(site,lanes[0]):site.spawn
  const roads=lanes.filter((q,i)=>laneFinish(pkg,i)==='road')
  const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
  function clear(x,z,w,walkUp=false){
    return x>=l+w&&x<=r-w&&z>=t+w&&z<=b-w&&
      (walkUp||!extension||z<=-8-w)&&(!site.outline||edgeDistance(site.outline,x,z)>=w)&&
      !(site.reserve||[]).some(([a,b,c,d])=>!walkUp&&x>a-w&&x<c+w&&z>b-w&&z<d+w)&&
      !blocks.some(a=>touches(a,x,z,w))
  }
  function road(x,z,w){
    return roads.some(([a,b,u,v,width])=>{
      const dx=u-a,dz=v-b,f=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
      return width>=w*2&&Math.hypot(x-a-dx*f,z-b-dz*f)<=width/2-w+.12
    })
  }
  function open(p,q,w,driving=false,walkUp=false){
    const d=gap(p,q),n=Math.ceil(d/.42)||1
    // Sweep past the centre at both ends to include bonnet, boot and the
    // neighbouring race lane. The last check leaves space to stop.
    const end=driving?Math.ceil(2.42*n/d):0
    for(let j=-end;j<=n+end;j++){
      const [x,z]=mix(p,q,j/n)
      if(!clear(x,z,w,walkUp)||driving&&!road(x,z,w))return false
    }
    return true
  }
  // The key changes when the route actually changes, not when a place
  // receives a paint fix. Include the pin to disambiguate identical streets.
  function key(text){
    let h=2166136261
    for(let j=0;j<text.length;j++)h=Math.imul(h^text.charCodeAt(j),16777619)
    return (h>>>0).toString(36)
  }
  const minimum={race:84,delivery:50,stunt:94,parkour:32,hunt:23,escape:65,contract:35}
  const approaches=new Map()
  function reachable(p){
    const k=p.join(',')
    if(!approaches.has(k))approaches.set(k,open(start,p,.46,false,true))
    return approaches.get(k)
  }
  function check(kind,line,auto){
    if(!Object.hasOwn(ACTIVITY,kind)||!Array.isArray(line)||line.length<2||line.length>12||
      line.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))
      return 'Use a catalogue activity and 2–12 local [x,z] points.'
    const drive=['race','delivery','stunt'].includes(kind),radius=drive?kind==='race'?2.78:1.42:.58
    if(kind==='stunt'&&line.length!==2)return 'Give the jump exactly two points on one straight.'
    if(kind==='hunt'&&line.length<4)return 'Use a start and at least three different finds.'
    if(kind==='parkour'&&line.length<3)return 'Provide at least two grapple landings.'
    if(routes.some(row=>gap([row.x,row.z],line[0])<8))return 'Move the start at least 8 m from the other activity.'
    const metres=line.slice(1).reduce((sum,q,i)=>sum+gap(line[i],q),0),limit=drive?1200:315
    if(metres<minimum[kind]||metres>limit)return 'Keep the route between '+minimum[kind]+' and '+limit+' m.'
    if(auto&&!reachable(line[0]))return 'No clear approach from the street arrival.'
    for(let i=1;i<line.length;i++){
      const p=line[i-1],q=line[i],d=gap(p,q)
      const min=drive?14:kind==='parkour'?14:kind==='hunt'?6:4
      if(d<min||d>320)return 'Space consecutive points '+min+'–320 m apart.'
      if(kind==='hunt'&&line.slice(0,i).some(other=>gap(other,q)<5))return 'Separate every find by at least 5 m.'
      if(drive&&i>1){
        const prev=line[i-2]
        if((p[0]-prev[0])*(q[0]-p[0])+(p[1]-prev[1])*(q[1]-p[1])<.63*gap(p,prev)*d)
          return 'Ease sharp corners using a series of connected bends.'
      }
      if(!open(p,q,radius,drive))
        return 'Segment '+i+' needs '+(drive?'connected road paving and ':'')+(2*radius).toFixed(2)+' m of clear width. Avoid walls, parked vehicles, water, reserves and seams.'
    }
  }
  function offer(kind,line,source){
    const error=check(kind,line,!source)
    if(error){if(source)diagnose(source,error);return false}
    const stamp=key(JSON.stringify([kind,line]))
    const route=makeCourse({kind,place:id,city:'creator',auto:!source,source:source||null,
      id:'area.'+key(JSON.stringify([site.mark,site.kind]))+'.'+kind+'.'+stamp,
      name:pkg.name+' · '+(kind==='contract'?'Rook':ACTIVITY[kind].label),hidden:false},line)
    routes.push(route)
    return true
  }
  for(const a of explicit)offer(a.kind,a.points,a.id)
  // Older published returns retain their original routes and IDs. New kit
  // streets have no generated courses. Explicit routes still get every
  // approach, obstacle, paving and full-width check above.
  if(pkg.play?.autoActivities===false)return routes
  // A mapped road is often split at every junction. Try the straightest
  // connected continuation, including lanes with reverse digitisation.
  // Never infer a route across a gap in the paving. Every candidate still
  // goes through the full body sweep, even after removing a redundant node.
  function joinRoads(){
    const candidates=roads.slice().sort((p,q)=>gap(q,q.slice(2))-gap(p,p.slice(2))).slice(0,12)
    for(const lane of candidates)for(const rev of [false,true]){
      const line=[lane.slice(0,2),lane.slice(2,4)],seen=new Set([lane])
      if(rev)line.reverse()
      for(let j=0;j<20&&line.length<12;j++){
        const a=line.at(-2),b=line.at(-1)
        let best=.68,last,road
        for(const candidate of roads){
          if(seen.has(candidate))continue
          const c=candidate.slice(2,4)
          const end=gap(candidate,b)<.31?c:gap(c,b)<.31?candidate.slice(0,2):null
          if(!end)continue
          const dot=((b[0]-a[0])*(end[0]-b[0])+(b[1]-a[1])*(end[1]-b[1]))/(gap(a,b)*gap(end,b))
          if(dot>best){best=dot;last=end;road=candidate}
        }
        if(!last)break
        seen.add(road)
        if(best>.9997&&gap(a,last)<300)line.pop()
        line.push(last)
      }
      if(seen.size===1)continue
      const a=line[0],b=line.at(-1),v=line.at(-2)
      if(gap(a,line[1])<=5.6||gap(v,b)<=5.6)continue
      line[0]=mix(a,line[1],5.6/gap(a,line[1]));line[line.length-1]=mix(b,v,5.6/gap(v,b))
      if(line.length===2){
        if(offer('race',line))return
        line.splice(1,0,mix(line[0],line[1],.5))
      }else if(offer('race',line))return
      if(offer('delivery',line))return
    }
  }
  // Limit automatic discoveries to one on foot and one on wheels per
  // place. Long clear lanes qualify first. Never grow the world to fit.
  const sorted=lanes.slice().sort((a,b)=>Math.hypot(b[2]-b[0],b[3]-b[1])-Math.hypot(a[2]-a[0],a[3]-a[1])).slice(0,10)
  const foot=['hunt','parkour','contract','escape'],drive=['delivery','stunt','race']
  const seed=parseInt(key(String(site.mark)),36)
  for(const group of [drive,foot]){
    if(routes.some(row=>group.includes(row.kind)))continue
    for(const lane of sorted){
      const a=lane.slice(0,2),z=lane.slice(2,4),d=gap(a,z)
      if(d<(group===drive?59:30))continue
      // An existing parked car or a marked start can occupy either end.
      // Try both orientations and a second inset before rejecting the lane.
      const inset=group===drive?4:2
      let done=false
      for(const [p,q] of [[a,z],[z,a]]){
        for(const [near,far] of [[inset,inset],[inset,14],[14,inset]]){
          const u=mix(p,q,near/d),v=mix(p,q,1-far/d),span=gap(u,v)
          if(span<23||!clear(...u,.58)||!clear(...v,.58))continue
          for(let i=0;i<group.length;i++){
            const kind=group[(i+seed)%group.length]
            const n=kind==='hunt'?4:kind==='parkour'?Math.max(2,Math.ceil(span/34)):kind==='delivery'?2:1
            const from=kind==='race'&&near<5.6?mix(p,q,5.6/d):u
            const to=kind==='race'&&far<5.6?mix(p,q,1-5.6/d):v
            if(offer(kind,Array.from({length:n+1},(_,j)=>mix(from,to,j/n)))){done=true;break}
          }
          if(done)break
        }
        if(done)break
      }
      if(done)break
    }
    if(group===drive&&roads.length>1&&!routes.some(r=>drive.includes(r.kind)))joinRoads()
    // A parked car can split a small place down the middle. Follow three
    // clear spokes from its checked arrival instead of crossing the car.
    if(group===foot&&!routes.some(r=>foot.includes(r.kind))&&(lanes.length||street.houses?.length)){
      const path=[start.slice(0,2)]
      for(let j=0;j<24&&path.length<5;j++){
        const a=(seed%24+j*7)*Math.PI/12
        for(const d of [22,13,8]){
          const p=[start[0]+Math.cos(a)*d,start[1]+Math.sin(a)*d]
          if(path.some(prev=>gap(prev,p)<7)||!clear(...p,.58)||!open(path.at(-1),p,.58))continue
          path.push(p);break
        }
      }
      if(path.length>=4)offer('hunt',path)
    }
    if(!routes.some(row=>group.includes(row.kind)))diagnose(group===drive?'auto-drive':'auto-walk',
      group===drive?'No connected open road long enough for a vehicle activity. Check paving width, obstacles and the approach.':
        'No clear route between distinct finds or landing sites. Leave more accessible open ground.')
  }
  return routes
}
