// City proposals reuse canonical, decimetre area selections. No uploaded
// geometry is allowed to supply a coordinate frame, spawn or connection.
import {areaOf,edgeDistance} from './contract.js'
import {blockSelection,siteFor,surveyFrame,selectionKey,project,local,precision} from './site.js'
import {centreOutline,followRoofs} from './centre-outline.js'
import {bounds,quarters,survey} from './helsinki.js'
import {bounds2,apart} from './contours.js'
import {vectorExtract} from './extract.js'
import {extractReference} from './reference.js'
import {frontage,enclose,boundFronts} from './frontage.js'
import {streetNetwork,gather} from './street-network.js'
import {unite,buffer,normalize,subtract,relation} from './block-geometry.js'

const {min,max,abs,hypot}=Math
const hel='658225'
const requirePlan=(ok,msg)=>{if(!ok)throw Error(msg)}
const coords=(geo,ring)=>ring.map(p=>project(geo,p).map(precision))
function selection(ring){
  const [l,b,r,t]=bounds2(ring)
  const frame=surveyFrame([(l+r)/2,(b+t)/2]).geo,points=ring.map(p=>local(frame,p))
  let centre=[0,0],best=edgeDistance(points,0,0)
  if(best<3){
    const [l,t,r,b]=bounds2(points)
    for(let i=1;i<12;i++)for(let j=1;j<12;j++){
      const p=[l+(r-l)*i/12,t+(b-t)*j/12],d=edgeDistance(points,...p)
      if(d>best){centre=p;best=d}
    }
  }
  const ll=project(frame,centre).map(precision)
  const geo=surveyFrame(ll).geo
  return blockSelection(ll,ring.map(p=>local(geo,p)))
}
export function cityDistricts(city){
  return city.id===hel?[{id:'Kluuvi',name:'Kluuvi · station quarter'},{id:'Kaartinkaupunki',name:'Kaartinkaupunki · Esplanadi'}]:[]
}
let fixed
const helsinki=()=>fixed??=bounds.map(r=>Object.freeze(selection(r)))
// The compact corridor keeps the station, Ateneum, the shopping streets
// and Esplanadi. The original two kit outlines keep their order and IDs.
const centreSizes=[[0,1,3,4],[0,1,2,3,4],[0,1,2,3,4,5]]
export function cityLimits(id,{scale,district}){
  if(district&&district!=='custom')return [0,0]
  return [-1,id===hel&&scale==='centre'?1:2]
}
// A bigger polygon elsewhere is not an expansion. Verify containment in
// one local frame, allowing for the centimetre rounding of street edges.
export function growsAround(large,small){
  if(large.stats.area<=small.stats.area)return false
  const origin=small.sites[0].geo
  const paths=p=>p.sites.map(s=>s.ring.map(ll=>local(origin,ll)))
  const extra=buffer(paths(large),.22)
  return paths(small).every(r=>!subtract([r],extra).some(q=>areaOf(q)>1))
}

// Match common edges in metres, including unequal vertex spacing and the
// small rounding difference between two independently projected frames.
export function sharedEdges(a,b){
  const segments=[],other=b.ring.map(p=>local(a.geo,p))
  for(let i=0;i<a.outline.length;i++){
    const [x,y]=a.outline[i],[s,t]=a.outline.at(i-1),len=hypot(s-x,t-y)
    if(len<1.8)continue
    const u=(s-x)/len,v=(t-y)/len
    const along=([l,h])=>(l-x)*u+(h-y)*v,off=([l,h])=>(l-x)*v-(h-y)*u
    for(let j=0;j<other.length;j++){
      const p=other[j],q=other.at(j-1)
      if(max(abs(off(p)),abs(off(q)))>.19)continue
      const start=max(0,along(q)),end=min(len,along(p))
      if(end-start>=1.8)segments.push(coords(a.geo,[[x+start*u,y+start*v],[x+end*u,y+end*v]]))
    }
  }
  return segments
}
function intrudes(a,b){
  if(edgeDistance(b.outline,0,0)>.2&&edgeDistance(a.outline,...local(a.geo,b.mark))>.2)return true
  const outline=b.ring.map(q=>local(a.geo,q))
  for(let i=0;i<outline.length;i++){
    const p=outline[i],r=outline.at(i-1)
    if(edgeDistance(a.outline,...p)>.2||edgeDistance(a.outline,(p[0]+r[0])/2,(p[1]+r[1])/2)>.2)return true
    for(let j=0;j<a.outline.length;j++){
      const q=a.outline[j],s=a.outline.at(j-1)
      const dx=r[0]-p[0],dy=r[1]-p[1],u=s[0]-q[0],v=s[1]-q[1]
      const d=dx*v-dy*u
      if(abs(d)<1e-8)continue
      const x=q[0]-p[0],y=q[1]-p[1],f=(x*v-y*u)/d,g=(x*dy-y*dx)/d
      if(min(f,1-f)*abs(d)>.2*hypot(u,v)&&min(g,1-g)*abs(d)>.2*hypot(dx,dy))return true
    }
  }
  return false
}
export function verifyPlan(atlas,plan){
  requirePlan(plan&&Object.keys(plan).sort().join(' ')==='chunks cityId name scale'&&
    typeof plan.cityId==='string'&&/^[1-9]\d{0,11}$/.test(plan.cityId)&&['centre','district'].includes(plan.scale)&&
    typeof plan.name==='string'&&plan.name.trim().length>0&&plan.name.length<=100&&!/[<>\x00-\x1f]/.test(plan.name),
    'Choose a city and build scale on the map.')
  const centre=plan.scale==='centre'
  requirePlan(Array.isArray(plan.chunks)&&plan.chunks.length>=(centre?2:1)&&plan.chunks.length<=12,'Keep the full, connected selection in the kit.')
  let vertices=0
  const sites=plan.chunks.map(c=>{
    requirePlan(c?.kind==='area'&&typeof c.block==='string','Use real block outlines for each chunk.')
    const site=siteFor(atlas,c)
    requirePlan((vertices+=site.outline.length)<=1500,'The combined boundary is too complex.')
    return site
  })
  requirePlan(new Set(plan.chunks.map(selectionKey)).size===sites.length,'City chunks overlap. Each location must be unique.')
  const total=sites.reduce((sum,s)=>sum+areaOf(s.outline),0)
  requirePlan(total>=(centre?90000:6000),'This selection is too small. Start with a district or block.')
  if(plan.cityId===hel&&centre){
    const required=helsinki().map(selectionKey)
    requirePlan(centreSizes.some(ids=>ids.length===sites.length&&ids.every((n,i)=>selectionKey(plan.chunks[i])===required[n])),
      'Keep the complete Helsinki centre, including the railway station and Esplanadi.')
  }
  const links=sites.map(()=>[])
  for(let i=0;i<sites.length;i++)for(let j=0;j<i;j++){
    const a=sites[i],b=sites[j]
    requirePlan(!intrudes(a,b)&&!intrudes(b,a),'City chunks overlap. Keep the shared street edge from the kit.')
    if(sharedEdges(a,b).length){links[i].push(j);links[j].push(i)}
  }
  const connected=new Set([0])
  for(const i of connected)for(const j of links[i])connected.add(j)
  requirePlan(connected.size===sites.length,'Connect every chunk along a shared street edge.')
  return {sites,plan}
}

function helSurvey(){
  const geo=surveyFrame([24.945,60.17]).geo
  const vectors=survey.map(([id,g,name,k,ps,n])=>{
    const lonLat=[]
    for(let i=0;i<ps.length;i+=2)lonLat.push(project(geo,[ps[i]/10,ps[i+1]/10]).map(precision))
    const geometry=g==='b'?'building outline':g==='r'?'street centreline':k==='water'?'water edge':'park'
    return {id:'way/'+id,geometry,lonLat,tags:{class:k,...(name?{name}:{}),...(n&&Number(n)?{render_height:+n*3.25}:{})}}
  })
  return {vectors,lookup:'helsinki',sparse:false,source:'https://github.com/pyrosm/pyrosm/blob/26eadfadab4fe1d82768dd5879302a6384aa5590/pyrosm/data/Helsinki.osm.pbf',
    license:'© OpenStreetMap contributors (ODbL 1.0, https://www.openstreetmap.org/copyright). District classification adapted to central street blocks from City of Helsinki, City Survey Services (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/).',
    districtSource:'https://github.com/natgo/districts/blob/f8a9d010051e327cb16a06dff8d3cf7bc7c343c0/app/src/assets/kaupunginosat.json'}
}
export function helsinkiReference(site){
  if(site.kind!=='area')return null
  const [x,y]=local(surveyFrame([24.945,60.17]).geo,site.mark)
  if(abs(x)>450||abs(y)>500||!bounds.some(r=>edgeDistance(r.map(p=>local(site.geo,p)),0,0)>=-35))return null
  const source=helSurvey()
  const vectors=source.vectors.map(row=>({...row,points:row.lonLat.map(p=>local(site.geo,p).map(n=>+n.toFixed(3)))}))
  return {...source,vectors,bbox:bounds2(bounds.flat()),frame:'WGS84 longitude / latitude. Points are east and south in site metres.'}
}
function crossesStreet(points,outline){
  const side=([x,z],[a,b],[u,v])=>(a-x)*(v-z)-(u-x)*(b-z)
  for(let i=0;i<points.length;i++){
    const p=points[i],q=points[i-1]
    if(edgeDistance(outline,...p)>=-.15)return true
    if(i)for(let j=0;j<outline.length;j++){
      const a=outline[j],b=outline.at(j-1)
      if(side(p,q,a)*side(p,q,b)<0&&side(a,b,p)*side(a,b,q)<0)return true
    }
  }
  return false
}
function mapped(site,source,names,houses){
  const [l,t,r,b]=bounds2(site.outline),extent=[l-70,t-70,r+70,b+70]
  const vectors=[]
  for(const [index,row] of source.vectors.entries()){
    const points=row.lonLat.map(p=>local(site.geo,p).map(n=>+n.toFixed(3)))
    const box=bounds2(points)
    if(apart(box,extent))continue
    if(!apart(box,[l,t,r,b])){
      if(row.geometry==='building outline'&&points.some(q=>edgeDistance(site.outline,...q)>=-.15))houses.add(row.id||index)
      const street=row.tags?.name||row.name
      if(row.geometry.startsWith('street ')&&street&&!names.has(street)&&crossesStreet(points,site.outline))names.add(street)
    }
    const holes=row.innerLonLat?.map(r=>r.map(p=>local(site.geo,p).map(n=>+n.toFixed(3))))
    vectors.push({...row,points,...(holes?{holes}:{})})
  }
  return {...source,vectors,frame:'WGS84 longitude / latitude. Points are east and south in site metres.',bbox:bounds2(site.ring)}
}
// A custom district inside the offline survey starts on the tapped block
// and grows along real shared streets, independent of administrative names.
function centralDistrict(atlas,point,adjust){
  const pool=helsinki().map(c=>siteFor(atlas,c))
  const distance=s=>edgeDistance(s.outline,...local(s.geo,point))
  pool.sort((a,b)=>distance(b)-distance(a))
  if(distance(pool[0])< -40)return
  const chosen=[pool.shift()]
  while(chosen.length<min(4,max(1,2+adjust))){
    const i=pool.findIndex(s=>chosen.some(t=>sharedEdges(s,t).length))
    if(i<0)break
    chosen.push(pool.splice(i,1)[0])
  }
  return chosen.map(s=>s.selection)
}
// The growth order starts at the surveyed centre. Trim only at a real
// shared street, keeping the seed and a connected, valid centre. Re-running
// the street search with a smaller budget can select a different seed.
function compactCentre(atlas,base){
  let area=base.stats.area
  for(let n=base.sites.length-1;n>=2;n--){
    area-=areaOf(base.sites[n].outline)
    if(area<90000)break
    if(area>base.stats.area*.92)continue
    const chunks=base.plan.chunks.slice(0,n)
    try{
      verifyPlan(atlas,{...base.plan,chunks})
      return chunks
    }catch{} // A later street may have joined two previously separate faces.
  }
}
export async function proposeCity(atlas,city,{scale='centre',district,point,adjust=0}={},extracts={},base=null){
  const districts=cityDistricts(city)
  const named=scale==='district'&&districts.find(d=>d.id===district||!district&&!point)
  let chunks,source
  if(city.id===hel&&scale==='district'&&!named)chunks=centralDistrict(atlas,point||[24.945,60.17],adjust)
  if(chunks)source=helSurvey()
  else if(city.id===hel&&(scale==='centre'||named)){
    const ids=named?quarters[named.id]:centreSizes[1+max(-1,min(1,adjust))]
    chunks=ids.map(i=>helsinki()[i])
    source=helSurvey()
  }else if(base?.estimated){
    return estimatedCity(atlas,city,{scale,point,adjust},base.detail)
  }else if(adjust&&scale==='centre'){
    base??=await proposeCity(atlas,city,{scale},extracts)
    if(base.estimated)return estimatedCity(atlas,city,{scale,point,adjust},base.detail)
    source=base.source
    if(adjust<0)chunks=compactCentre(atlas,base)
    chunks??=cityBlocks(source,city.ll,scale,adjust)
  }else if(base){
    source=base.source
    chunks=cityBlocks(source,point||city.ll,scale,adjust)
  }else ({chunks,source}=await fromNetwork(city,scale,point,adjust,extracts))
  if(!chunks?.length)return estimatedCity(atlas,city,{scale,point,adjust},source)
  return proposal(atlas,city,scale,chunks,source,named)
}

// Keep the chosen footprint and its ZIP identical even offline. Only
// geographic guidance is estimated. No invented streets or building counts.
export function estimatedCity(atlas,city,options={},detail){
  const outline=centreOutline(city,options,detail)
  const {geo,source,parts}=outline
  const finish=rings=>proposal(atlas,city,options.scale||'centre',
    rings.map(r=>selection(coords(geo,r))),source)
  let result
  if(detail?.vectors?.length){
    try{
      const adjusted=followRoofs(outline)
      if(adjusted){
        const net=gather(detail,geo)
        const tidy=boundFronts(net,adjusted,52)
        if(tidy!==adjusted)try{result=finish(tidy)}catch{} // Keep the original measured fit below.
        result??=finish(adjusted)
      }
    }catch{} // Detailed work must resolve any ambiguous roof or crossing.
  }
  result??=finish(parts)
  result.estimated=true
  result.detail=detail
  result.source.guide.outline=result.ring
  return result
}
// A copied map link brings a checked geometry, never a scene or package.
// Reuse current public reference data without recalculating the perimeter.
export function linkedProposal(atlas,city,link,reference){
  const {plan,district,estimated}=link
  const named=district?cityDistricts(city).find(d=>d.id===district):null
  if(district&&!named||city.id!==plan.cityId||city.founder)throw Error('Map changed')
  const result=proposal(atlas,city,plan.scale,plan.chunks,reference.source,named)
  if(estimated||reference.estimated){
    result.estimated=true
    result.detail=reference.detail
    if(result.source.guide)result.source.guide.outline=result.ring
  }
  return result
}
function proposal(atlas,city,scale,chunks,source,named){
  const districts=cityDistricts(city)
  const custom=!named&&scale==='district'
  const name=named?named.name:city.name+(custom?' · Custom district':' centre')
  const {plan,sites}=verifyPlan(atlas,{cityId:city.id,scale,name,chunks})
  const names=new Set(),houses=new Set()
  const maps=sites.map(s=>mapped(s,source,names,houses))
  const area=Math.round(sites.reduce((n,s)=>n+areaOf(s.outline),0))
  const hours=max(scale==='centre'?10:2,Math.ceil(area/(source.guide?24000:42000)+houses.size/42))
  const stats={area,streets:names.size,buildings:houses.size,hours}
  const ring=cityFootprint(sites)
  return {plan,sites,maps,stats,districts,ring,custom,source}
}
// Keep resumed and imported outlines identical to the kit the builder saw.
export function cityFootprint(sites){
  const origin=sites[0].geo
  const outlines=sites.map(site=>site.ring.map(p=>local(origin,p)))
  const merged=buffer(buffer(outlines,.22),-.22)
  return merged[0]?coords(origin,merged[0]):sites[0].ring
}

// Keep an extract only for the current edit. Adjustments need exactly the
// same surveyed intersections and must not re-download every map tile.
let previous
async function fromNetwork(city,scale,point,adjust,extracts){
  const centre=scale==='centre',ll=centre?city.ll:point||city.ll
  const geo=surveyFrame(ll).geo
  // A fixed km around a high-latitude city could span more than four
  // vector tiles. Keep the existing request limit even near the poles.
  const extent=min(500,1100*Math.cos(ll[1]*Math.PI/180))
  const region=bounds2(coords(geo,[[-extent,-extent],[extent,extent]]))
  const id=region.join(',')
  let source
  if(city.id===hel&&hypot(...local(geo,[24.945,60.17]))<230)source=helSurvey()
  else if(previous?.id===id)source=previous.source
  else{
    const offline=extractReference(surveyFrame(ll),extracts,515)
    if(offline&&!offline.sparse){
      offline.license='© OpenStreetMap contributors (ODbL 1.0).'
      let chunks
      try{chunks=cityBlocks(offline,ll,scale,adjust)}catch{} // incomplete extracts can still need a wider survey
      if(chunks)return {source:offline,chunks}
    }
    try{source=await vectorExtract(region)}
    catch{return {source:offline}}
    previous={id,source}
  }
  try{return {source,chunks:cityBlocks(source,ll,scale,adjust)}}
  catch{return {source}}
}

function span(edge){return hypot(edge.a[0]-edge.b[0],edge.a[1]-edge.b[1])}
// Grow through public road edges only. Never let a municipal bounding box,
// coastline, tile border, median or compound wall become a playable seam.
export function cityBlocks(source,ll,scale,adjust=0){
  const geo=surveyFrame(ll).geo,centre=scale==='centre'
  const pin=centre?0:1
  const district=(centre?180000:66000)+min(2,max(-1,adjust))*(centre?48000:26000)
  const vectors=source.vectors.filter(row=>{
    if(row.geometry==='street centreline')return !['path','footway','driveway','service','cycleway','steps','track'].includes(row.tags?.class)
    return ['building outline','water edge','waterway'].includes(row.geometry)
  })
  const net=streetNetwork({vectors},geo)
  // Parks constrain new ground without turning every park path or edge
  // into a street along which another chunk can be selected.
  net.land=gather({vectors:source.vectors.filter(v=>['park','land cover','land use'].includes(v.geometry))},geo).land
  const anchors=source.vectors.filter(row=>row.lonLat?.length&&(
    row.tags?.name&&['park','street area','building outline'].includes(row.geometry)||
    ['retail','commercial','civic','museum','university','railway','townhall'].includes(row.tags?.class)
  )).map(row=>local(geo,row.lonLat[0]))
  const candidates=net.faces.filter(f=>f.area<144000&&f.loop.length<=256&&
    f.loop.some(e=>e.road.width)&&f.box.every(n=>abs(n)<428)&&
    !net.lots.some(q=>!apart(f.box,q.box)&&relation(f.ring,q,.12)===1))
  const allowed=new Set(candidates)
  for(const f of candidates){
    const buildings=net.lots.filter(q=>!apart(q.box,f.box)).length
    const landmarks=anchors.filter(p=>edgeDistance(f.ring,...p)>-25).length
    const junctions=f.loop.filter(e=>e.node.order.length>=3).length
    const urban=min(5,landmarks)*15+min(buildings,15)*3+min(12,junctions)*4
    f.rank=(centre?urban:0)+min(1,f.area/4400)*32+min(0,f.distance)*(1+pin*4)
  }
  const score=(a,b)=>b.rank-a.rank
  const seeds=candidates.filter(f=>f.area>=1200&&f.distance>-(centre?190:65)).sort(score)
  const error='No more connected blocks here.'
  // A dual carriageway, complex intersection or airport may strand the
  // nearest seed. Try nearby measured alternatives without shrinking the
  // minimum coverage or generating an approximate square.
  // Dense grids hit the section cap before the area target. Leave room
  // for two expansions within 12 parts. Retain the previous 10-part
  // fallback for places where eight sections cannot form a full centre.
  const limit=centre?8+2*min(2,max(-1,adjust)):10
  for(const cap of limit===8?[8,10]:[limit])for(const seed of seeds.slice(0,4)){
    if(!centre&&seed.distance<min(0,seeds[0].distance)-15)continue
    const chunks=grow(net,geo,seed,allowed,score,district,scale,cap)
    if(chunks)return chunks
  }
  throw Object.assign(Error(error),{boundary:true})
}
function grow(net,geo,seed,allowed,score,district,scale,limit){
  const selected=new Set(),pending=new Set([seed]),groups=[]
  let total=0
  while(pending.size&&groups.length<limit&&(total<district||groups.length<2)){
    const group={faces:[],area:0}
    const next=new Set([[...pending].sort(score)[0]])
    while(next.size&&group.area<47000&&selected.size<200){
      const f=[...next].sort(score)[0]
      next.delete(f)
      if(group.area+f.area>132000||selected.has(f))continue
      const rings=unite([...group.faces.map(v=>v.ring),f.ring])
      if(rings.length!==1||areaOf(rings[0])>group.area+f.area+2)continue
      if(rings[0].length>240)continue
      group.faces.push(f);group.area+=f.area;group.ring=rings[0]
      selected.add(f);pending.delete(f)
      for(const e of f.loop){
        const q=e.twin.face
        if(allowed.has(q)&&!selected.has(q)&&e.road.width&&span(e)>2){
          next.add(q);pending.add(q)
        }
      }
      if(total+group.area>=district&&groups.length>0&&group.area>=8500)break
    }
    if(!group.faces.length)break
    groups.push(group)
    total+=group.area
  }
  if(!groups.length||scale==='centre'&&(groups.length<2||total<90000))return
  // Shared streets are fixed by the graph. Only exposed edges receive
  // a first row of frontages. Retain the full survey beyond those edges.
  const rings=groups.map(g=>g.ring)
  for(const [i,g] of groups.entries()){
    const sides=g.faces.flatMap(f=>f.loop.filter(e=>e.road.width&&!selected.has(e.twin.face)))
    const extra=sides.map(e=>frontage(net,e))
    const result=enclose(net,[{roads:[g.ring],bands:[],roofs:[]},...extra])
    if(!result)continue
    const clipped=subtract([result.ring],rings.filter((_,k)=>k!==i))
    if(clipped.length!==1||areaOf(clipped[0])>178000||clipped[0].length>290)continue
    if(net.lots.some(q=>relation(clipped[0],q)===1))continue
    rings[i]=clipped[0]
  }
  const feasible=chunks=>{
    try{
      const {sites}=verifyPlan({cities:{}},{chunks,scale,cityId:'1',name:'Survey'})
      return sites.every(s=>{
        const outline=s.ring.map(p=>local(geo,p))
        return !net.lots.some(q=>relation(outline,q)===1)
      })
    }catch{return false}
  }
  function bounded(parts){
    // Keep the same seed, coordinate frame and precise street seams.
    // Moving the centre of an asymmetric section can strand its pin
    // outside the playable ground, even when only adding land.
    const raw=parts.map(r=>selection(coords(geo,normalize(r,.04))))
    if(!feasible(raw))return
    const tidy=boundFronts(net,parts,52)
    if(tidy===parts)return raw
    const improved=tidy.map((r,i)=>{
      if(r===parts[i])return raw[i]
      const pin=[raw[i].lon,raw[i].lat],frame=surveyFrame(pin).geo
      return blockSelection(pin,coords(geo,normalize(r,.04)).map(ll=>local(frame,ll)))
    })
    return feasible(improved)?improved:raw
  }
  // Dense intersections can make a verge unsafe at decimetre precision.
  // Keep the street faces and their real horizon, without enlarging a
  // playable parcel through the adjoining wall.
  return bounded(rings)??bounded(groups.map(g=>g.ring))
}
