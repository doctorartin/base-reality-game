// The walk map, pin picker, export and non-playable scenery use the same
// spatial index. This is reference geometry and never grants a claim.
import {localPoint,geographic} from '../exterior.js'
import {clipContours,rectLoop,bounds2} from './contours.js'
import {local,contains} from './site.js'
export const malmoExtent=[-3900,-8400,9200,6900]
// Keep street kits, overview and the playable floor on the same road query.
// Preserve insertion order across the spatial index and all offline checks.
export function streetIndex(roads,buildings){
  const index = new Map()
  const key = (a, b) => a * 10000 + b
  function subscribe(obj, path) {
    const [l, t, r, b] = bounds2(path)
    for (let i = Math.floor(l / 150); i <= Math.floor(r / 150); i++)
      for (let j = Math.floor(t / 150); j <= Math.floor(b / 150); j++) {
        const id = key(i, j)
        if (!index.has(id)) index.set(id, [])
        index.get(id).push(obj)
      }
  }
  for (const r of roads) subscribe(r, r[3])
  for (const p of buildings) subscribe(p, p)
  function nearby(x, z, d) {
    const set = new Set()
    for (let i = Math.floor((x - d) / 150); i <= Math.floor((x + d) / 150); i++)
      for (let j = Math.floor((z - d) / 150); j <= Math.floor((z + d) / 150); j++)
        for (const obj of index.get(key(i, j)) || []) set.add(obj)
    return [...set]
  }
  return nearby
}
let scene
export const regionalScene=()=>scene
export function registerRegionalMap(source){scene=source}
export function regionAt(ll,source=scene){
  const [x,z]=localPoint(ll),[l,t,r,b]=malmoExtent
  return x>=l&&x<=r&&z>=t&&z<=b?source:null
}
export const roundMetric=n=>Math.round(n*1000)/1000
export function clipped(a,b,[l,t,r,v],precise=false){
  let lo=0,hi=1
  const dx=b[0]-a[0],dz=b[1]-a[1]
  for(const [p,q] of [[-dx,a[0]-l],[dx,r-a[0]],[-dz,a[1]-t],[dz,v-a[1]]]){
    if(p===0){if(q<0)return null;continue}
    if(p>0)hi=Math.min(hi,q/p)
    else lo=Math.max(lo,q/p)
    if(hi<=lo)return null
  }
  return [lo,hi].map(s=>{
    const point=[a[0]+dx*s,a[1]+dz*s]
    return precise?point:point.map(roundMetric)
  })
}
// The order of an OSM layer, file or tile is unrelated to the pin. An
// earlier 1,200-row slice could discard the street being built. Keep
// everything touching the selection, including through streets and large
// outlines with zero vertices in the site. Only rank outer context.
export function focusSurvey(site,vectors,limit=1500){
  const [l,t,r,b]=site.bounds,inside=Math.hypot(Math.max(-l,r),Math.max(-t,b))+3
  const rest=[],centre=[]
  for(const [index,row] of vectors.entries()){
    const points=row.points
    if(!points?.length)continue
    let dist=Infinity,xmin=Infinity,xmax=-Infinity,zmin=Infinity,zmax=-Infinity
    const area=!['street centreline','street label','waterway'].includes(row.geometry)
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i],[u,v]=points[i-1]||(area?points.at(-1):points[i])
      const a=u-x,c=v-z,k=Math.min(1,Math.max(0,-(x*a+z*c)/(a*a+c*c||1)))
      dist=Math.min(dist,(x+a*k)**2+(z+c*k)**2)
      xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);zmin=Math.min(zmin,z);zmax=Math.max(zmax,z)
    }
    dist=area&&xmin<=0&&xmax>=0&&zmin<=0&&zmax>=0&&contains(points,[0,0])?0:Math.sqrt(dist)
    // Keep major roof lines, long roads and water readable from farther away.
    const influence=Math.min(135,Math.max(xmax-xmin,zmax-zmin)*.39+(Number(row.tags?.render_height)||0))
    const weight=row.geometry==='street label'?80:row.geometry==='water edge'?-150:row.geometry==='waterway'?-45:0
    const entry={row,dist,index,priority:dist+weight-influence}
    if(dist<=inside)centre.push(entry)
    else rest.push(entry)
  }
  rest.sort((a,b)=>a.priority-b.priority||a.index-b.index)
  const keep=centre.concat(rest.slice(0,Math.max(0,limit-centre.length))).sort((a,b)=>a.dist-b.dist||a.index-b.index)
  const omitted={}
  for(const {row} of rest.slice(keep.length-centre.length))omitted[row.geometry]=(omitted[row.geometry]||0)+1
  return {vectors:keep.map(q=>q.row),scope:{before:vectors.length,retained:keep.length,
    outsideOmitted:omitted,method:'Keep the full selection first. Only distant context is thinned by distance, extent, water and height hints.'}}
}
export function regionalReference(site,source=scene,radius=site.selection.size/2+68,terrain){
  if(site.kind!=='area'||!regionAt(site.mark,source))return null
  const [x,z]=localPoint(site.mark)
  const list=source.nearby(x,z,radius*1.46+10),vectors=[],bounds=[-radius,-radius,radius,radius]
  for(const o of list){
    const road=!Array.isArray(o[0]),line=road?o[3]:o
    const lonLat=line.map(geographic)
    const points=lonLat.map(ll=>local(site.geo,ll).map(roundMetric))
    if(!points.some(([u,v],i)=>Math.max(Math.abs(u),Math.abs(v))<=radius||(i||!road)&&clipped(points[i-1]||points.at(-1),[u,v],bounds))&&(road||!contains(points,[0,0])))continue
    // Keep both ends of long through segments even when all original nodes
    // lie outside the site. Never snap the pin or replace it with a centroid.
    vectors.push({geometry:road?'street centreline':'building outline',
      ...(road?{way:o[0],width:o[2],name:o[1],...(terrain?.allowed?{atGrade:terrain.allowed.has(o)}:{})}:{}),
      lonLat:lonLat.map(p=>p.map(n=>+n.toFixed(8))),points})
  }
  if(terrain?.vectors.length)vectors.push(...terrain.vectors)
  const shore=[]
  if(radius>=400&&source.land?.length){
    const clip=rectLoop(bounds),convert=p=>local(site.geo,geographic(p)).map(roundMetric)
    for(const ring of source.land){
      const shape=ring.map(convert)
      if(!shape.some(([x,z],i)=>clipped(shape[i-1]||shape.at(-1),[x,z],bounds))){
        if(contains(shape,[0,0]))shore.push(clip)
      }else for(const [part] of clipContours([shape],clip))shore.push(part)
    }
    for(const path of source.canals||[]){
      const points=path.map(convert)
      if(points.some((p,i)=>i&&clipped(points[i-1],p,bounds)))vectors.push({geometry:'waterway',width:27,points,lonLat:path.map(geographic)})
    }
  }
  // Order independent of bucket traversal in the local and exported indexes.
  vectors.sort((a,b)=>(b.width||0)-(a.width||0)||a.way-b.way||a.points[0][1]-b.points[0][1]||a.points[0][0]-b.points[0][0])
  if(!vectors.length&&!(terrain&&source.land?.length))return null
  return {lookup:'regional',...(terrain?.vectors.length?{surveyTiles:terrain.tiles,terrainCredit:'OpenFreeMap · © OpenMapTiles (CC BY 4.0) · © OpenStreetMap contributors (ODbL 1.0)'}:{}),...(radius>=400&&source.land?.length?{shore}:{}),frame:'lonLat = WGS84 longitude, latitude. points = same geometry in site metres [east, south]. Widths are class estimates. Context beyond site.bounds is reference only.',
    source:'Malmö regional snapshot · © OpenStreetMap contributors (ODbL 1.0). Roads 2026-10-20. Simplified building outlines, survey dates unknown.',
    sources:['https://github.com/Mulmen65/vagvis/blob/2ddd4fbf1f0c57f374a4fac67f96b7330e9ec825/kallkod/underlag/osm/vagnat_1280_malmo.json',
      'https://github.com/FredAspBA/uteservering-sol/blob/89d81021a8c788f1d7a8b4406f2c1de9f4d67875/data/buildings.geojson'],
    sparse:!vectors.some(v=>v.width)||!vectors.some(v=>!v.width),...(radius>=400?focusSurvey(site,vectors):{vectors})}
}

const normal=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
export function regionalMatches(term){
  if(term.length<3||!scene?.roads)return []
  // Search named centrelines, never cadastral polygons. Use the middle of
  // the longest represented stretch. Taps and lat/lon always bypass this.
  const hits=new Map()
  for(const [id,name,,pts] of scene.roads){
    if(!name||!normal(name).includes(term))continue
    for(let i=1;i<pts.length;i++){
      const [x,z]=pts[i-1],[u,v]=pts[i],len=Math.hypot(u-x,v-z)
      if(!(len>(hits.get(name)?.len??0)))continue
      hits.set(name,{label:name+' · Malmö street',ll:geographic([(x+u)*.5,(z+v)*.5]),len,street:true})
    }
  }
  return [...hits.values()].sort((a,b)=>a.label.length-b.label.length).slice(0,5)
}
export function exactCoordinates(term){
  const q=term.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/)
  if(q&&Math.abs(+q[1])<=90&&Math.abs(+q[2])<=180)return [+q[2],+q[1]]
}


// The installed off-city extracts use a different local metre scale in
// each town. Always use that extract's frame, then return to WGS84 first.
export function extractAt(ll,extracts={}){
  return Object.values(extracts).find(({row,mx})=>
    Math.abs(ll[0]-row[3])*mx<=500&&Math.abs(ll[1]-row[4])*111320<=500)
}
// Some installed extracts have no type tags and put closed paving
// outlines in the road list. A ring sharing a wall cannot be a driving
// centreline. Retain the survey points and label the surface as inferred.
// Closed roads without such evidence (e.g. roundabouts) remain lines.
const edgesByExtract=new WeakMap()
function pavingAgainstWall(row,line){
  if(line.length<4||line[0][0]!==line.at(-1)[0]||line[0][1]!==line.at(-1)[1])return false
  let edges=edgesByExtract.get(row)
  const key=(a,b)=>a[0]<b[0]||a[0]===b[0]&&a[1]<=b[1]?a+'|'+b:b+'|'+a
  if(!edges){
    edges=new Set()
    for(const lot of row.lots)for(let i=0;i<lot.length;i++){
      const a=lot[i],b=lot[i+1]||lot[0]
      if(Math.hypot(a[0]-b[0],a[1]-b[1])>=.8)edges.add(key(a,b))
    }
    edgesByExtract.set(row,edges)
  }
  return line.some((p,i)=>i&&edges.has(key(p,line[i-1])))
}
export function extractReference(site,extracts,radius=site.selection.size/2+42){
  const row=site.kind==='area'&&extractAt(site.mark,extracts)
  if(!row)return
  const [code,,,lon,lat]=row.row,vectors=[],box=[-radius,-radius,radius,radius]
  const x0=(site.mark[0]-lon)*row.mx,z0=(lat-site.mark[1])*111320
  const limit=radius*1.07
  function emit(geometry,path,name){
    const paving=radius>=400&&geometry==='street centreline'&&pavingAgainstWall(row,path)
    if(paving)geometry='street area'
    const area=geometry!=='street centreline'
    if(radius<400&&vectors.length>=1200||!(area&&contains(path,[x0,z0]))&&!path.some(([x,z],i)=>{
      const [u,v]=path[i-1]||path[i]
      return Math.min(x,u)<=x0+limit&&Math.max(x,u)>=x0-limit&&Math.min(z,v)<=z0+limit&&Math.max(z,v)>=z0-limit
    }))return
    const lonLat=path.map(([x,z])=>[lon+x/row.mx,lat-z/111320])
    const points=lonLat.map(p=>local(site.geo,p).map(roundMetric))
    if(!points.some(([x,z],i)=>Math.max(Math.abs(x),Math.abs(z))<=radius||(i||area)&&clipped(points[i-1]||points.at(-1),[x,z],box))&&!(area&&contains(points,[0,0])))return
    vectors.push({extract:code,geometry,...(paving?{inferredPaving:'Closed transport outline shares a wall. Check paving and public access.'}:{}),...(name?{name}:{}),...(geometry==='street centreline'?{width:6}:{}),lonLat,points})
  }
  for(const [name,path] of row.roads)emit('street centreline',path,name)
  for(const path of row.lots)emit('building outline',path)
  for(const rings of row.water)for(const ring of rings)emit('water edge',ring)
  return {lookup:'local',source:'Bundled OpenStreetMap reference extract · check current details independently.',
    frame:'lonLat in WGS84 longitude, latitude. points in site metres [east, south]. Street widths are 6 m estimates. Extract dates, building heights, finishes and traffic restrictions are unknown.',
    ...(radius>=400?focusSurvey(site,vectors):{vectors}),sparse:vectors.length<9||!vectors.some(o=>o.width)||!vectors.some(o=>o.geometry==='building outline')}
}
