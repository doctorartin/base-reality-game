// The local connector is an audited path, not an invitation to select
// arbitrary map data. All proposals go through the public block contract.
import source from '../malmo/region-route.json' with {type:'json'}
import trips from '../malmo/trips.json' with {type:'json'}
import corridor from '../malmo/trip-fronts.json' with {type:'json'}
import catalogue from '../malmo/region-fronts.json' with {type:'json'}
import {xz,ll} from '../malmo/places.js'
import {unbuiltStreet} from '../malmo/region-boundary.js'
import {local,siteFor,blockSelection,surveyFrame,intersectsPlace,selectionKey,precision} from './site.js'
import {areaOf,edgeDistance} from './contract.js'
import {bounds2} from './contours.js'
import {relation} from './block-geometry.js'
const {abs,min,max,hypot}=Math
const span=([x,z],[a,b])=>hypot(a-x,b-z)
const point=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
const graph=[]
let total=0
for(const [i,p] of source.route.entries())if(i){
  const a=source.route[i-1],len=span(a,p)
  graph.push({a,p,len,start:total})
  total+=len
}
function projections(pos,lines=graph){
  const [x,z]=pos
  return lines.map(({a,p,len,start})=>{
    const d=min(len,max(0,((x-a[0])*(p[0]-a[0])+(z-a[1])*(p[1]-a[1]))/len))
    const b=point(a,p,d/len)
    return {b,distance:span(pos,b),at:start+d}
  }).sort((a,b)=>a.distance-b.distance)
}
// The route graphs are created only when the player opens Build here.
// Locations are in the same east/south frame as the surveyed pilot. A
// neighbouring street must share a grade-level junction with the drive.
function path(points){
  const legs=[],at=[0]
  for(let i=1;i<points.length;i++){
    const a=points[i-1],p=points[i],len=span(a,p)
    if(len>0)legs.push({a,p,len,start:at.at(-1)})
    at.push(at.at(-1)+len)
  }
  return {legs,at}
}
let routes
function roads(){
  if(!routes)routes=['emporia','ovagen'].map(name=>({name,...path(trips[name].points.map(([e,s])=>[e/100,s/100]))}))
  return routes
}
const direct=pos=>corridor.links.map(({link},i)=>({i,...projections(pos,path(link).legs)[0]}))
export const nearSurveyedStreet=pos=>!!pos&&(projections(pos)[0].distance<=38||direct(pos).some(p=>p.distance<=38))
const at=p=>projections(p)[0].at
const links=catalogue.links.map(({link},i)=>({i,from:at(link[0]),to:at(link.at(-1))}))
function entry(pos,clear,lines=graph){
  if(!pos||!unbuiltStreet(...xz(...pos)))return
  // Reach the continuous drive graph on foot. Don't snap across a wall,
  // water, a closed courtyard, a tunnel or a different elevation.
  for(const {b,distance,at} of projections(pos,lines)){
    if(distance>38)break
    const n=max(1,Math.ceil(distance/.4))
    let safe=true
    for(let i=1;i<=n;i++)if(!clear(...xz(...point(pos,b,i/n)))){safe=false;break}
    if(safe)return at
  }
}
function convert(site,poly){return poly.map(q=>local(site.geo,ll(...q)))}
const lot=ring=>({ring,box:bounds2(ring),edges:ring.map((q,i)=>[q,ring[(i+1)%ring.length]])})
const pin=(offer,db)=>{
  // A common pin for every approach to the same selection. A player
  // returning from the other end gets exactly the same location key.
  const link=db.links[offer.start].link
  return ll(...point(link[0],link.at(-1),.5)).map(precision)
}
export function streetSite(atlas,offer,db=catalogue){
  const mark=pin(offer,db)
  const site=siteFor(atlas,blockSelection(mark,convert(surveyFrame(mark),offer.ring)))
  const section=db.links.slice(offer.start,offer.start+offer.count)
  for(const row of section){
    if(row.sides.length!==2||!row.sides.some(a=>a.length)||row.sides.some(a=>!Array.isArray(a)||a.some(id=>!offer.houses.includes(id))))
      throw Error('Missing street frontage')
    const line=convert(site,row.link)
    for(let i=1;i<line.length;i++){
      // A junction is a flat end, not a circular end cap. Inspect
      // both sidewalk edges through the last cross section.
      const a=line[i-1],b=line[i],len=span(a,b),n=Math.ceil(len)
      const w=(row.width/2+1.65)/len
      for(let j=0;j<=n;j++){
        const [x,z]=point(a,b,j/n)
        for(const t of [-w,0,w])if(edgeDistance(site.outline,x+(b[1]-a[1])*t,z-(b[0]-a[0])*t)<.04)
          throw Error('Incomplete sidewalk')
      }
    }
  }
  for(const id of offer.houses){
    const wall=convert(site,db.roofs[id][0])
    if(relation(site.outline,lot(wall))!==2)throw Error('Cut building')
  }
  // Carry only the selected exterior and court rings into the saved
  // outline. The sparse regional basemap simplifies or omits some roofs.
  const footprints=offer.houses.map(id=>db.roofs[id].map(r=>r.map(q=>ll(...q).map(precision))))
  return {site,section,offer,footprints,regional:db.region===corridor.region,area:areaOf(site.outline),key:selectionKey(site.selection)}
}
// A previous expansion is still this street if that exact verified
// perimeter is among the current proposals. Never match by title, a
// nearby pin, or a centroid which might fall in a different property.
export function streetDraft(choices,rows=[]){
  const eligible=new Map(choices.map((c,i)=>[c.key,i]))
  for(const row of rows){
    if(row.shared||row.stale||row.error||row.pending||row.legacy||row.trial||row.room||row.missingPart||
       row.progress||row.renewCity||!row.selection?.block)continue
    const index=eligible.get(selectionKey(row.selection))
    if(index!=null)return {row,index}
  }
}
export function streetOptions(atlas,live,pos,clear){
  if(!pos||!unbuiltStreet(...xz(...pos)))return null
  const start=entry(pos,clear)
  if(start!=null){
    const queue=links.map(row=>({...row,dist:max(row.from-start,start-row.to,0)}))
    return options(atlas,live,pos,catalogue,queue,(a,n)=>abs(start-(links[a.start].from+links[a.start+n-1].to)/2))
  }
  const queue=new Map()
  function propose(i,dist,side=false){
    if(dist<=165&&dist<(queue.get(i)?.dist??Infinity))queue.set(i,{i,dist,side})
  }
  for(const {distance,i} of direct(pos)){
    if(distance>38)continue
    if(entry(pos,clear,path(corridor.links[i].link).legs)!=null)propose(i,distance)
  }
  for(const {name,legs,at} of roads()){
    const origin=entry(pos,clear,legs)
    if(origin==null)continue
    for(const [i,row] of corridor.links.entries())for(const [key,a,b] of row.routes){
      if(key!==name)continue
      const d=max(at[a]-origin,origin-at[b],0)
      if(d>165||queue.has(i)&&queue.get(i).dist<=d)continue
      // Only offer the next actual junction along the same road. Inspect
      // the approach on foot, including any intervening ownership boundary.
      const end=origin<at[a]?at[a]:origin>at[b]?at[b]:origin
      const l=min(end,origin),r=max(end,origin)
      let open=true
      for(const leg of legs){
        if(leg.start>r)break
        if(leg.start+leg.len<l)continue
        for(let t=max(0,l-leg.start);t<=min(leg.len,r-leg.start);t+=.75){
          const q=xz(...point(leg.a,leg.p,t/leg.len))
          if(!unbuiltStreet(...q)||!clear(...q)){open=false;break}
        }
        if(!open)break
      }
      if(open)propose(i,d,a===b)
    }
  }
  return options(atlas,live,pos,corridor,[...queue.values()],a=>span(pos,corridor.links[a.start].link[0]))
}
function options(atlas,live,pos,db,queue,rank){
  queue.sort((a,b)=>a.dist-b.dist||Number(!!a.side)-Number(!!b.side)||a.i-b.i)
  const checked=new Map()
  function examine(offer){
    if(!checked.has(offer)){
      let choice=null
      try{
        const result=streetSite(atlas,offer,db)
        if(!live.some(p=>intersectsPlace(result.site,p)))choice=result
      }catch{ /* Only offer a complete street and at least one full frontage. */ }
      checked.set(offer,choice)
    }
    return checked.get(offer)
  }
  for(const row of queue){
    const first=examine(db.offers.find(o=>o.count===1&&o.start===row.i))
    if(!first)continue
    const choices=[first]
    for(let n=2;n<=db.links.length;n++){
      const last=choices.at(-1).offer
      const next=db.offers.filter(o=>o.count===n&&(o.start===last.start||o.start+1===last.start))
        .sort((a,b)=>rank(a,n)-rank(b,n))
        .map(examine).find(Boolean)
      if(!next)break
      choices.push(next)
    }
    return {mode:'street',choices,index:0,alternate:row!==queue[0]||db===corridor&&(!!row.side||row.dist>38),here:ll(...pos)}
  }
  return null
}
export function streetReference(map,choice){
  const {site,section,offer}=choice,db=choice.data||(choice.regional?corridor:catalogue),origin=choice.data||(choice.regional?corridor:source)
  const metric=p=>convert(site,p).map(v=>v.map(n=>+n.toFixed(3)))
  const buildings=offer.houses.map(id=>{
    const [outer,...holes]=db.roofs[id]
    return {id,geometry:'building outline',points:metric(outer),lonLat:outer.map(q=>ll(...q).map(precision)),holes:holes.map(metric)}
  })
  const blocks=section.map(({name,way,link,width,sides})=>({name,...(way?{way}:{}),width,points:metric(link),sides}))
  const streetArea={schema:1,source:origin.region,date:origin.date,license:origin.attribution,
    blocks,buildings:offer.houses,scope:'Use site.json for the exact selection. Match the listed frontages to complete building IDs in vectors, including inner courts. An empty side is valid. Keep the existing street, pavements and surroundings continuous. Widths are estimates. Check all entrances and junctions in the game.'}
  // Replace only simplified representations for the same buildings. Leave
  // neighbouring streets and context in the ordinary map reference.
  const walls=buildings.map(b=>lot(b.points))
  const vectors=(map.vectors||[]).filter(v=>v.geometry!=='building outline'||!walls.some(w=>
    v.points.some(p=>edgeDistance(w.ring,...p)>.08)||w.ring.some(p=>edgeDistance(v.points,...p)>.08)))
  return {...map,streetArea,source:(map.source||'')+' · '+origin.attribution,vectors:[...buildings,...vectors]}
}
