// Evidence is local to the chosen site. A road in the surrounding extract,
// a nearby photo result and a checked package are not facade observations.
import {clipped,roundMetric} from './reference.js'
import {local,contains,project} from './site.js'
import {overlaps} from './site.js'
import {blockIntervals,streetLimits,blockBudget} from './contract.js'

const municipal=[
  {title:'Malmö city · building polygons',url:'https://opendata.malmo.se/@malmo/byggnader-primarkarta',
    license:'CC0 1.0',limits:'Coverage incomplete. Includes planned buildings. Verify existence before using.'},
  {title:'Malmö city · walls, fences and foundations',url:'https://opendata.malmo.se/@malmo/markdetaljer_pk',
    license:'CC0 1.0',limits:'Incomplete linework. No surface appearance or heights established.'}
]
const intersects=(path,rect)=>{
  if(path.length<3)return false
  const [l,t,r,b]=rect
  return path.some(([x,y],i)=>x>=l&&x<=r&&y>=t&&y<=b||
    clipped(path[(i||path.length)-1],path[i],rect))||contains(path,[l,t])
}
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const between=(a,b,t)=>a.map((v,j)=>roundMetric(v+(b[j]-v)*t))
const sources={
  unavailable:'Street details unavailable',
  outline:'Approximate area · check streets and buildings',
  installed:'Installed game geometry',
  helsinki:'Helsinki · OpenStreetMap snapshot',
  regional:'Malmö · OpenStreetMap snapshot',
  local:'Bundled OpenStreetMap extract',
  openfreemap:'OpenFreeMap · OpenMapTiles / OSM'
}
export function evidence(site,map){
  const sections=[],footprints=[]
  let paths=0,metres=0,corners=0,heights=0,sectionCount=0,enclosed=false
  function add(q){
    // A bounded, readable index. The full source stays in map.json.
    if(++sectionCount>80)return
    const midpoint=q.from&&site.geo?project(site.geo,between(q.from,q.to,.5)).map(c=>+c.toFixed(6)):undefined
    sections.push({id:'S'+sectionCount,...q,midpoint,ground:'unverified'})
  }
  function path(points,name,ref){
    let hit=false
    for(let k=1;k<points.length;k++){
      const edge=clipped(points[k-1],points[k],site.bounds)
      if(!edge||distance(...edge)<.01)continue
      for(const [a,b] of blockIntervals(site.outline,...edge)){
        hit=true
        metres+=distance(a,b)
        const n=Math.ceil(distance(a,b)/24)
        for(let i=0;i<n;i++)add({name:name||'Unnamed path',ref,from:between(a,b,i/n),to:between(a,b,(i+1)/n)})
      }
    }
    if(hit)paths++
  }
  function outline(points,ref,height){
    if(!intersects(points,site.bounds)||site.outline&&!overlaps(points,site.outline,.01))return
    const estimate=Number.isFinite(height)&&height>0
    if(estimate)heights++
    corners+=Math.max(0,points.length-4)
    footprints.push({ref,...(estimate?{estimatedHeight:height}:{})})
  }
  const entry=site.entry||map.room
  if(entry)add({name:'Doorway and room',slot:entry.slot})
  else if(map.lookup==='installed'){
    const convert=p=>local(site.cityFrame,p).map(roundMetric)
    map.roads.forEach(([,name,p],i)=>path(p.map(convert),name,'roads/'+i))
    map.solids.forEach(([kind,,,rings],i)=>{if(kind==='house')outline(rings[0].map(convert),'solids/'+i)})
  }else (map.vectors||[]).forEach((v,i)=>{
    const p=v.points||v.lonLat.map(q=>local(site.geo,q).map(roundMetric))
    if(v.geometry==='street centreline')path(p,v.name||v.tags?.name,'vectors/'+i)
    if(v.geometry==='building outline'){
      const holes=v.holes||v.innerLonLat?.map(h=>h.map(q=>local(site.geo,q)))||[]
      outline(p,'vectors/'+i,v.tags?.render_height)
      // A street-facing exterior needs space outside the building.
      // Warn before download only when the whole selection is enclosed.
      if(site.kind==='area'&&p.length>=3&&!(v.tags?.render_min_height>1)&&
         contains(p,[site.bounds[0],site.bounds[1]])&&
         !p.some((q,i)=>clipped(q,p[(i+1)%p.length],site.bounds))&&
         !holes.some(ring=>intersects(ring,site.bounds)))enclosed=true
    }
  })
  if(!sections.length)for(const {ref} of footprints)add({name:'Building outline',ref})
  if(!sections.length)add({name:'Selected footprint',bounds:site.bounds})
  const capacity=(site.outline?blockBudget:streetLimits.area).frontages
  const failed=map.lookup==='unavailable'
  const status=failed?'unavailable':entry?'doorway':map.lookup==='installed'?'installed':
    !paths&&!footprints.length?'no lines or outlines here':!paths||!footprints.length||map.sparse?'limited':'layout only'
  const source=sources[map.lookup]
  const regional=site.city==='malmo'||map.lookup==='regional'
  return {
    source,status,provenance:map.source,license:map.license,...(map.scope?{surroundings:map.scope}:{}),
    ...(!failed&&site.kind==='area'&&footprints.length>capacity?
      {densityWarning:'This selection crosses '+footprints.length+' outlines. A street can hold up to '+capacity+' buildings. A smaller area may give a better result.'}:{}),
    ...(enclosed&&!failed?{approachWarning:'An outline covers the whole selection. For a visible exterior, include the building edge and some of the street.'}:{}),
    scope:'Selected footprint only. Ref indexes map.json from zero. Segment endpoints use local site metres. Midpoints are WGS84 [lon, lat]. Paths may be split features. Outlines may be clipped or generalized. No claim of completeness.',
    lines:failed?null:paths,outlines:failed?null:footprints.length,
    streetMetres:failed?null:Math.round(metres),extraCorners:failed?null:corners,
    heights:{measured:0,renderHints:heights},aerial:{verified:0},ground:{verified:0},
    inferred:entry?'Room finishes, lighting and furnishings':failed?'Street layout, buildings, heights and façades':
      'Street widths, unmeasured heights, roof shapes, windows, finishes and planting',
    sections,remainingSections:sectionCount-sections.length,footprints:footprints.slice(0,100),
    remainingOutlines:Math.max(0,footprints.length-100),
    // Catalog links are optional research leads, never evidence of a match.
    leads:map.room?[]:[...(regional?municipal:[]),{title:'Wikimedia Commons · nearby media',
      url:'https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search='+encodeURIComponent('nearcoord:0.2km,'+site.mark[1]+','+site.mark[0]),
      license:'Check each file and author',limits:'Search only. Neither position nor distance establishes a usable view.'}]
  }
}
export function evidenceCounts(e){
  if(e.status==='unavailable')return 'Unknown coverage · coordinates only'
  if(e.status==='doorway')return 'Installed doorway and protected routes'
  return e.lines+' road / path '+(e.lines===1?'line':'lines')+' · '+e.outlines+' building '+(e.outlines===1?'outline':'outlines')
}
