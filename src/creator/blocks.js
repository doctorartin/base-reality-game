// A pin selects a real planar face and one visible frontage on each side.
// Extra sections are opt-in. The geographic pin never moves to a centroid.
import {blockSelection,siteFor,intersectsPlace,surveyFrame,blockLimits} from './site.js'
import {areaOf,edgeDistance} from './contract.js'
import {bounds2} from './contours.js'
import {buffer,unite} from './block-geometry.js'
import {streetNetwork,span,bearing,closest} from './street-network.js'
import {frontage,enclose,boundFronts} from './frontage.js'
import {connectedFrame} from './connected.js'
const {abs,min,max,hypot}=Math
export const sides=['north','east','south','west']
const roll=ring=>({roads:[ring],bands:[],roofs:[]})
const side=e=>bearing(e.b[1]-e.a[1],e.a[0]-e.b[0])
const along=e=>bearing(e.b[0]-e.a[0],e.b[1]-e.a[1])
const spanOf=path=>path.reduce((sum,e)=>sum+span(e.a,e.b),0)
const extent=ring=>max(...bounds2(ring).map(abs))
const fits=(net,f)=>f.area<=blockLimits.area&&extent(f.ring)<net.extent-.15
export function combine(rings){
  const res=unite(rings)
  return res.length===1&&abs(areaOf(res[0])-rings.reduce((sum,r)=>sum+abs(areaOf(r)),0))<.05?res[0]:null
}

// Follow an actual road through shape points to the next junction,
// change of route or terminus. No extrapolation at the survey frame.
function stretch(first){
  const line=[],seen=new Set()
  for(let e=first;e&&e.road.width&&!seen.has(e.node);){
    line.push(e);seen.add(e.node)
    const forward=e.node.order.filter(q=>q!==e.twin&&q.road.width)
    // A named through street continues past a short dead-end driveway.
    // Ending here turns a whole-side adjustment into a tiny verge.
    const real=forward.filter(q=>q.road.name||q.node.order.some(v=>v!==q.twin&&v.road.width))
    const next=forward.length===1?forward[0]:
      e.road.name&&real.length===1&&real[0].road.name===e.road.name?real[0]:null
    if(!next)break
    if(e.road.kind!==next.road.kind||e.road.name&&next.road.name&&next.road.name!==e.road.name)break
    e=next
  }
  return line
}
function nearStreet(net){
  let nearest=Infinity,at
  for(const e of net.links)if(e.road.width&&e.road.d<64){
    const d=hypot(...closest(e.a,e.b))
    if(d<nearest){nearest=d;at=e}
  }
  if(!at)return
  const forward=stretch(at),prev=stretch(at.twin).slice(1).reverse().map(e=>e.twin)
  const line=prev.concat(forward)
  if(spanOf(line)<3||line.some(e=>extent([e.a,e.b])>net.extent))return
  return {line,nearest}
}
// A site with no street enclosure follows the nearest group of mapped
// buildings, or the nearest usable geographic edge. When there is no
// geometry at all, make the coordinates-only fallback unmistakable.
function estimate(net){
  const origin=[0,0],close=net.lots.filter(q=>q.distance>=-54)
  // Only for a pin with no enclosing feature. Provide a usable, plainly
  // estimated neighbourhood instead of a tiny sliver down the centreline.
  const shapes=buffer([[origin,[.1,0]]],close.length?36:55,true)
  for(const lot of close){
    const to=lot.edges.map(([a,b])=>closest(a,b)).sort((a,b)=>hypot(...a)-hypot(...b))[0]
    shapes.push(...buffer([[origin,to]],5,true))
  }
  const nearest=net.dividers.find(q=>q.d<62&&!q.width)
  if(nearest){
    const foot=closest(nearest.a,nearest.b),d=hypot(...foot)
    if(d>1)shapes.push(...buffer([[origin,foot]],4,true))
  }
  return unite(shapes)[0]
}
function seed(net){
  const enclosed=net.faces.find(f=>f.distance>=-.001)
  // A pin in a roadway may sit on the side without a closed graph.
  const roadFace=enclosed||net.faces.find(f=>f.distance>=-10&&f.loop.some(e=>
    e.road.width&&hypot(...closest(e.a,e.b))<=e.road.width*.5+.08))
  const plot=net.land.find(q=>q.distance>=0&&q.park&&fits(net,q))
  if(plot&&(!roadFace||plot.area<=roadFace.area+1))
    return {mode:'land',ring:plot.ring,loop:[],name:plot.name}
  if(roadFace&&(fits(net,roadFace)||roadFace.loop.filter(e=>e.road.width).length>=3)){
    const nature=roadFace.loop.some(e=>e.road.kind==='land')
    return {mode:nature?'land':'block',ring:roadFace.ring,loop:roadFace.loop,face:roadFace}
  }
  const parcel=net.land.find(q=>q.distance>=0&&fits(net,q))
  if(parcel)return {mode:'land',ring:parcel.ring,loop:[],name:parcel.name}
  const street=nearStreet(net)
  if(street){
    const {line,nearest}=street
    const toward=closest(net.roads[0].a,net.roads[0].b)
    const root=nearest>1?buffer([[[0,0],toward]],4,true)[0]:null
    return {mode:'frontage',line,ring:root,loop:line.concat(line.slice().reverse().map(e=>e.twin))}
  }
  return {mode:'estimate',ring:estimate(net),loop:[]}
}

// A median, tiny traffic island or turn pocket cannot make an
// independently explorable street. Only if the complete starting face
// is that small, merge the neighbour across its longest public boundary.
// Sealed parcels and open countryside have no trustworthy adjacent block.
function complete(net,root){
  if(!root.face||root.face.area>=740)return root
  const neighbours=new Map()
  for(const e of root.loop){
    const f=e.twin.face
    if(!e.road.width||!f||!fits(net,f)||f.area<740)continue
    neighbours.set(f,(neighbours.get(f)||0)+span(e.a,e.b))
  }
  for(const [f] of [...neighbours].sort((a,b)=>b[1]-a[1])){
    const [ring,other]=unite([root.ring,f.ring])
    if(!ring||other)continue
    const loop=[...root.loop,...f.loop].filter(e=>e.twin.face!==root.face&&e.twin.face!==f)
    return {...root,ring,loop,merged:f}
  }
  return root
}

// Prefer a whole neighbour. When a single perimeter wraps around two
// sides of a superblock, follow a real adjoining street to its junction
// instead. Walking one street never automatically selects a second row.
function neighbours(net,root){
  const tracks=sides.map(()=>[]),used=new Set([root.face,root.merged])
  const perimeter=new Set(root.loop.flatMap(e=>[e,e.twin]))
  const first=new Map()
  for(const e of root.loop){
    const f=e.twin.face
    if(!f||used.has(f)||!e.road.width||!fits(net,f))continue
    if(!first.has(f))first.set(f,[0,0,0,0])
    first.get(f)[sides.indexOf(side(e))]+=span(e.a,e.b)
  }
  for(const [f,lengths] of first){
    if(lengths.filter(u=>u>6).length>1||f.area>max(root.face?.area*2.7||0,16000))continue
    const i=lengths.indexOf(max(...lengths))
    tracks[i].push({face:f})
  }
  const arms=sides.map(()=>[])
  for(const e of root.loop)for(const link of e.node.order){
    if(!link.road.width||perimeter.has(link)||e.face&&link.face===root.face)continue
    const path=stretch(link),end=path.at(-1),length=spanOf(path)
    if(length<2||path.some(q=>perimeter.has(q)||extent([q.a,q.b])>net.extent-.1))continue
    const i=sides.indexOf(bearing(end.b[0]-link.a[0],end.b[1]-link.a[1]))
    // A branch at a T junction must project away from the pin.
    if(hypot(...end.b)<=hypot(...link.a))continue
    arms[i].push({line:path,length})
  }
  for(const [i,track] of tracks.entries()){
    if(track.length){
      track.sort((a,b)=>b.face.area-a.face.area)
      for(const q of track)used.add(q.face)
      continue
    }
    const branches=arms[i].sort((a,b)=>
      (a.line[0].road.kind==='path')-(b.line[0].road.kind==='path')||a.length-b.length)
    if(branches.length)track.push(branches[0])
  }
  // An additional press advances by a further independent, connected
  // section in that direction, without jumping over any unselected one.
  for(const [i,track] of tracks.entries()){
    const walked=new Set(perimeter)
    for(let n=0;n<net.faces.length+net.links.length&&track.length;n++){
      const {line,face}=track.at(-1)
      if(face){
        const next=face.loop.find(e=>e.road.width&&side(e)===sides[i]&&e.twin.face&&
          !used.has(e.twin.face)&&fits(net,e.twin.face))
        if(!next)break
        used.add(next.twin.face)
        track.push({face:next.twin.face})
      }else{
        for(const e of line){walked.add(e);walked.add(e.twin)}
        const e=line.at(-1),link=e.node.order.find(q=>q.road.width&&along(q)===sides[i]&&!walked.has(q))
        if(!link)break
        const path=stretch(link)
        if(path.some(q=>walked.has(q)||extent([q.a,q.b])>net.extent-.1)||spanOf(path)<2)break
        track.push({line:path})
      }
    }
  }
  // A minor crossing can occur within the same junction apron. Combine
  // that connector with the next reach of the same street. A press should
  // reach the next address, not add a few metres of road between kerbs.
  for(const track of tracks)for(let i=0;i<track.length-1;){
    const first=track[i].line,next=track[i+1].line
    if(first&&next&&first.at(-1).road.name===next[0].road.name&&
      spanOf(first)<(first[0].road.width+4.2)*2){
      track.splice(i,2,{line:first.concat(next)})
    }else i++
  }
  return tracks
}
function parcels(net,root,tracks){
  if(root.mode!=='land')return
  // Plots which meet along a real boundary provide rural adjustments.
  const [l,t,r,b]=bounds2(root.ring)
  for(const q of net.land){
    if(q.ring===root.ring||q.distance>=0||!fits(net,q))continue
    const [x,z,u,v]=q.box
    if(x>r+.9||l>u+.9||z>b+.9||t>v+.9)continue
    if(q.ring.filter(p=>abs(edgeDistance(root.ring,...p))<.8).length<2)continue
    const row=tracks[sides.indexOf(bearing(x+u-l-r,z+v-t-b))]
    if(!row.length)row.push({face:{ring:q.ring,loop:[]}})
  }
}

// Every candidate is reconstructed from the original survey. Never scale
// yesterday's polygon or silently trim it around an occupied address.
export function streetPlan(atlas,pin,map,places=[],issue={},join=null){
  const net=streetNetwork(map,surveyFrame(pin).geo),root=complete(net,seed(net))
  const name=root.name||net.name
  const tracks=neighbours(net,root)
  parcels(net,root,tracks)
  const cache=new Map(),base=[]
  const row=e=>e.front??=frontage(net,e)
  if(root.ring)base.push(roll(root.ring))
  // A complete street belongs to the immutable seed. Controls only add
  // neighbours, or undo additions. Neither side of the street is optional.
  for(const e of root.loop)if(e.road.width)base.push(row(e))
  function include(parts,section){
    if(section.face){
      parts.push(roll(section.face.ring))
      for(const e of section.face.loop)if(e.road.width)parts.push(row(e))
    }else for(const e of section.line)parts.push(row(e),row(e.twin))
  }
  const problem='No safe continuous outline here. Try a nearby street or a different side.'
  const large='This whole section is too large for one kit. Pick a smaller neighbouring block.'
  const protectedArea='That section overlaps a playable area. Pick another street or a marked connection.'
  function compose(levels,fault){
    const k=levels.join()
    if(cache.has(k)){
      const answer=cache.get(k)
      if(answer.message){fault.message=answer.message;return}
      return answer
    }
    const fail=message=>{fault.message=message;cache.set(k,{message})}
    if(root.face&&!fits(net,root.face))return fail(large)
    const parts=base.slice()
    for(const [i,n] of levels.entries()){
      for(let j=0;j<n;j++)include(parts,tracks[i][j])
    }
    const result=enclose(net,parts)
    if(!result)return fail(problem)
    const [tidy]=boundFronts(net,[result.ring])
    // Keep an otherwise legal selection if a gap belongs to an existing
    // place or if the new boundary would change a protected connection.
    function fitBoundary(ring){
      if(extent(ring)>net.extent||areaOf(ring)>blockLimits.area||ring.length>blockLimits.vertices)return {message:large}
      try{
        const fit=join?.select({...result,ring},net)
        if(fit?.short)return {message:problem,short:true}
        const site=siteFor(atlas,fit?.selection||blockSelection(pin,ring))
        if(places.some(p=>intersectsPlace(site,p)))return {message:protectedArea}
        return {site,levels,inside:fit?.inside||result.inside,area:areaOf(site.outline)}
      }catch(error){return {message:error.message.includes('playable')?protectedArea:join?error.message:problem}}
    }
    let value=fitBoundary(tidy)
    if(value.message&&tidy!==result.ring)value=fitBoundary(result.ring)
    if(value.short)fault.short=true
    if(value.message)return fail(value.message)
    cache.set(k,value)
    return value
  }
  let initial=compose([0,0,0,0],issue)
  if(!initial&&!issue.short)return null
  // A dangling path or an incomplete enclosure may otherwise claim just
  // a few metres of verge. Absorb the surrounding landscape, snapping
  // around all known roofs. Do not silently drop streets on conflict.
  if(!initial||initial.area<1650){
    delete issue.short;delete issue.message
    base.push(roll(estimate(net)))
    root.mode='estimate'
    cache.clear()
    initial=compose([0,0,0,0],issue)
    if(!initial)return null
  }
  function targets(current,side,remove){
    // The inverse of an all-sides operation restores even an asymmetric
    // starting selection with some directions at the edge of coverage.
    const last=current.last
    if(last&&last.side===side&&last.remove!==remove)return last.levels
    return current.levels.map((n,i)=>side==='all'||sides[i]===side?
      remove?max(0,n-1):min(tracks[i].length,n+1):n)
  }
  function change(current,levels,remove){
    if(!levels.some((v,i)=>v!==current.levels[i]))return
    const next=compose(levels,{})
    if(!next||(next.area-current.area)*(remove?-1:1)<.25)return
    const [small,large]=remove?[next,current]:[current,next]
    if(small.inside.some(index=>!large.inside.includes(index)))return
    return next
  }
  function step(current,{side,remove},fault={}){
    let levels=targets(current,side,remove)
    let next=change(current,levels,remove)
    if(!next&&side==='all'){
      // If the city, another claim or the survey edge blocks one direction,
      // advance only the remaining whole sections. Never clip a house to fit.
      levels=current.levels.slice()
      for(const [i,n] of targets(current,side,remove).entries())if(n!==levels[i]){
        const attempt=levels.slice()
        attempt[i]=n
        const part=change(current,attempt,remove)
        if(part){next=part;levels=attempt}
      }
    }
    if(!next){fault.message='No more complete sections on this side.';return}
    return {...next,last:{side,remove,levels:current.levels}}
  }
  // The actual, verified candidates drive the enabled states. Results are
  // memoized by street levels and the next tap uses that same geometry.
  function options(current){
    const choices=[]
    for(const side of [...sides,'all'])for(const remove of [true,false]){
      const next=step(current,{side,remove})
      if(next)choices.push({side,remove,levels:next.levels,next})
    }
    return choices
  }
  const controls=options
  return {name,initial,options,controls,step,directional:true,mode:root.mode,partial:net.partial}
}
export function connectedPlan(atlas,mouth,map,places,issue={},installed){
  const frame=connectedFrame(mouth)
  const plan=streetPlan(atlas,frame.pin,map,places,issue,frame)
  if(plan)plan.map=frame.survey(map,installed)
  return plan
}
