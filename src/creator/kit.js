import {addSender} from './delivery-kit.js'
import {conciergeKit} from './concierge.js'
import {buildingOptions,buildingSchedule,exampleBuilding} from './construction.js'
import {workPlan,directions,formatGuide,testGuide} from './brief.js'
export {pinPlan,effort,footprint,workPlan} from './brief.js'
import {portableContext} from './surround.js'
import {works,inArea} from './public-art.js'
import {nativePlan} from './native-plan.js'
import {backdropFor} from './street-plan.js'
import {checkPackage,edgeDistance,installed,districts,streetAssets,capabilities,budgetsFor,legacyBytes,styles,finishes,surfaces,paving,effects,terraceFinishes,roofDetailKinds,patterns,panelMaterials,backdropKinds,maxBytes,motions,prefabs,strip,
  occupancyVersion,maxLocalRooms,surfaceRules,roomEnvelope,limits,currentFormat,localDoorSlot,threshold,maxStoreys,maxExteriorHeight} from './contract.js'
import {PLAY_VERSION,vehicleSizes,EQUIPMENT,PROPS,ACTIVITY,SHOPS} from '../play/catalog.js'
import {playLimits} from '../play/placement.js'
import {sampleSelections,examples,pavilion,rehearsal,wing,wingTrace,waterfront} from './examples.js'
import {cityNames,mDist,project,siteFor,local} from './site.js'
import {library,clips} from './library.js'
import {helsinkiReference} from './city-plan.js'
import {regionalReference,extractReference,focusSurvey,roundMetric} from './reference.js'
import {terrainContext} from './geo-context.js'
import {vectorExtract} from './extract.js'
import {reviewViews} from './survey.js'
import {evidence,evidenceCounts} from './evidence.js'
import {locality,shopGuide} from './locality.js'
import {directionsForWorld} from './region-guide.js'
import {storeZip} from '../world-kits.js'
const offline = [
 "import {readFileSync as file,writeFileSync as save,existsSync as exists} from 'node:fs'",
 "import {isDeepStrictEqual as same} from 'node:util'",
 "import {checkPackage,panelDiagnostics,buildingSchedule,reviewStreet} from './contract.mjs'",
 "import {createHash} from 'node:crypto'",
 "const read=p=>JSON.parse(file(p,'utf8'))",
 "const name=process.argv[2]||'work.json'",
 "const site=read(process.argv[3]||'site.json')",
 "const input=read(name)",
 "if(!process.argv[3]&&exists('manifest.json')&&read('manifest.json').parts[0]?.explore&&input.play?.autoActivities!==false)",
 "  throw Error('Restore play.autoActivities to false in work.json. No activity is necessary.')",
 "const res=checkPackage(input,site)",
 "if(site.roomTask){",
 "  const {house,id,entrance,index,doors}=site.roomTask,all=res.package.street?.houses,h=all?.[house]",
 "  if(h?.id!==id||h?.occupancy?.rooms?.[index]?.entrance!==entrance)throw Error('Restore the selected interior and the original door order from the kit.')",
 "  const held=all.map((q,i)=>[q.id||null,q.ring,q.doors||q.entry||null,(q.occupancy?.rooms||[]).filter((_,j)=>i!==house||j!==index)])",
 "  if(!same(held,doors))throw Error('Keep all original entrances and authored rooms unchanged. Edit only the selected room.')",
 "}",
 "for(const line of res.repairs)console.info('Snapped',line)",
 "if(res.play){const p=res.play;console.info('Shared play',p.vehicles.map(o=>o.kind),p.props.map(o=>o.kind),p.items.map(o=>o.kind),p.shops.map(o=>o.kind),p.routes.map(o=>[o.kind,o.x,o.z]));for(const q of p.diagnostics)console.warn('Omitted',q)}",
 "const output=JSON.stringify(res.package)",
 "for(const message of panelDiagnostics(res.package.street))console.warn('Inspect',message)",
 "checkPackage(JSON.parse(output),site,false)",
 "save('place.br.json',output)",
 "checkPackage(read('place.br.json'),site,false)",
 "if(res.package.street?.version===3){",
 "  const review=reviewStreet(res,site,exists('map.json')&&!process.argv[3]?read('map.json'):{},exists('references.json')&&!process.argv[3]?read('references.json').locality:null)",
 "  save('street.review.json',JSON.stringify(review,null,2))",
 "  for(const t of review.tasks)console.warn('Review',t.code,t.action)",
 "  const buildings=res.package.street.houses.map(buildingSchedule)",
 "  save('buildings.review.json',JSON.stringify(buildings,null,2))",
 "  console.info('Check',buildings.length,'wings in buildings.review.json. Return only the finished .br.json.')",
 "}",
 "console.info('SHA-256',createHash('sha256').update(file('place.br.json')).digest('hex'))",
 "if(res.arrival)console.info('Street arrival [x,z,yaw radians]',res.arrival)",
 "console.info('Checked place.br.json',res.stats)"
].join('\n')
export const engines=['GPT-6.3 Astra (Persistent)','Claude Opus 5.6']
// Small, checkable demonstration of local geometry and common gameplay.
// This example never appears in a new pin's starter.
function quayExample(recipe){
  const vertices=[],faces=[]
  for(const [height,radius] of [[0,.33],[.74,.23],[.814,.185]]){
    for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])
      vertices.push([x*radius,height,z*radius,(x+1)/2,height])
  }
  for(let i=0;i<8;i++){
    const j=i%4===3?i-3:i+1
    faces.push([i,i+4,j,'granite','#dfd2c0'],[j,i+4,j+4,'granite','#dfd2c0'])
  }
  vertices[10][4]=vertices[11][4]=0
  faces.push([8,10,9,'granite','#f0e2c8'],[8,11,10,'granite','#f0e2c8'])
  recipe.meshes.push({id:'mooring',vertices,faces})
  recipe.street.ground='cobble'
  recipe.street.patches=[{surface:'water',ring:[[7,-30],[30,-30],[30,30],[7,30]]}]
  recipe.objects=[{id:'quay',mesh:'mooring',x:5.8,z:12,turn:-12},
    {id:'local',mesh:'br/walker@1',x:2,z:11,turn:90,to:[2,-9],outfit:7}]
  recipe.credit='Example study only · Invented quay and resident, no surveyed harbour geometry.'
}
const pp=point=>point[1].toFixed(7)+', '+point[0].toFixed(7)
export const nearbyPlaces=(site,places)=>places.filter(p=>mDist(p.mark,site.mark)<960)
    .map(p=>({kind:p.kind,ring:p.ring,mark:p.mark,name:p.name,door:p.kind==='interior'?p.key:undefined}))
export async function collectMap(site,atlas,context,places,settlements,extracts={}){
  const [lon,lat]=site.mark
  const nearby=nearbyPlaces(site,places)
  const towns=settlements.filter(([,a,b])=>Math.abs(lon-a)<3&&Math.abs(lat-b)<2)
    .sort((a,b)=>mDist(site.mark,a.slice(1,3))-mDist(site.mark,b.slice(1,3))).slice(0,4)
  const data={license:'© OpenStreetMap contributors · ODbL 1.0. Natural Earth populated places · public domain.',nearby,towns}
  if(site.city){
    const c=context[site.city]
    const center=site.cityFrame[0]
    const radius=site.kind==='extension'?80:46
    const here=([x,z])=>Math.abs(center[0]-x)<=radius&&Math.abs(center[1]-z)<=radius
    const hits=p=>{
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
      for(const q of p){if(here(q))return true;l=Math.min(l,q[0]);r=Math.max(r,q[0]);t=Math.min(t,q[1]);b=Math.max(b,q[1])}
      return l<=center[0]+radius&&r>=center[0]-radius&&t<=center[1]+radius&&b>=center[1]-radius
    }
    const cut=p=>p.filter((q,i)=>here(q)||i>0&&hits([p[i-1],q])||i+1<p.length&&hits([q,p[i+1]]))
    const roads=c.roads.filter(([,n,path])=>hits(path)).map(([w,n,p])=>[w,n,cut(p)])
    const solids=c.solids.filter(v=>hits(v[3][0]))
    const streets=c.streets.filter(([,p])=>hits(p)).map(([n,p])=>[n,cut(p)])
    return {...data,frame:'City east/south metres. Roads [width, name, line], solids [kind, low, high, rings, ID].',
      outline:atlas.cities[site.city].outline,solids,roads,streets,joins:site.source,protected:site.reserve,
      strips:site.joins.map(strip),source:'Installed city geometry and protected routes',lookup:'installed',sparse:site.kind==='extension'}
  }
  const regional=regionalReference(site,undefined,Math.max(515,site.units?site.selection.size/2+68:0),await terrainContext(site))
  if(regional)return {...data,...regional}
  const hel=helsinkiReference(site)
  if(hel)return {...data,...hel}
  // Same bounded, user-requested tile download. Keep a wider slice of
  // the available data, without introducing any play-time provider access.
  const delta=Math.min(265,1700*Math.cos(lat*Math.PI/180)*.48)/111320,dx=delta/Math.cos(lat*Math.PI/180)
  const bbox=[lon-dx,lat-delta,lon+dx,lat+delta].map(v=>+v.toFixed(7))
  const base={...data,frame:'WGS84 longitude / latitude',bbox}
  const offline=extractReference(site,extracts,475)
  if(offline?.vectors.length)return {...base,...offline}
  try{
    const extract=await vectorExtract(bbox)
    for(const v of extract.vectors){
      const convert=ll=>ll.map(p=>local(site.geo,p).map(roundMetric))
      v.points=convert(v.lonLat)
      if(v.innerLonLat)v.holes=v.innerLonLat.map(convert)
    }
    return {...base,...extract,...focusSurvey(site,extract.vectors),frame:'lonLat in WGS84 longitude, latitude. points in site metres [east, south]. Widths and building heights may be estimated.'}
  }
  catch{
    // No response or an incomplete tile set tells us nothing about density.
    return {...base,vectors:[],lookup:'unavailable',source:'Pin coordinates only · vector lookup did not complete.',sparse:null}
  }
}
// No partial or online-only ZIPs. The cache holds compressed verified
// bytes from the current page only. A reload or a new release invalidates it.
const payload=['index.html','style.css','game.js','registry']
// A restricted preview gates even these static bytes. Use the browser's
// site session only on this origin. Never follow a sign-in redirect.
const viewerRequest={mode:'same-origin',credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer'}
let verified
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('')
async function viewerPart(name,i,[,,length,digest]){
  let reason='network error',denied
  for(let n=0;n<2;n++){
    try{
      const response=await fetch('/api/creator/bytes/'+digest+'/'+name+'/'+i,{
        ...viewerRequest,cache:n?'reload':'default',signal:AbortSignal.timeout(60000)})
      if(response.status===401||response.status===403){denied=response.status;break}
      if(!response.ok){reason='HTTP '+response.status;continue}
      const bytes=await response.arrayBuffer()
      if(bytes.byteLength!==length||await sha(bytes)!==digest){reason='file did not match this release';continue}
      return bytes
    }catch(error){reason=error.name==='TimeoutError'?'download timed out':'network error'}
  }
  if(denied)throw Object.assign(Error('Open this preview in another tab, sign in if prompted, then retry the download here.'),{status:denied})
  throw Error('Could not verify the offline game ('+name+', part '+(i+1)+', '+reason+'). Retry Download kit. No incomplete ZIP was saved.')
}
export async function viewerSnapshot(core,progress=()=>{}){
  if(!core.parts||!core.hashes||!globalThis.CompressionStream||!globalThis.crypto?.subtle)
    throw Error('The offline game needs a current browser and a matching game release. Reload the page and retry.')
  const stamp=JSON.stringify(core.basis)
  if(verified?.stamp===stamp)return verified.files
  const files={}
  let done=0
  const total=payload.reduce((s,n)=>s+core.sizes[n],0)
  for(const name of payload){
    const ranges=core.parts[name],parts=[]
    // Chrome already downloaded the game to play. Reuse an exact browser
    // cache hit without making a second full transfer. Missing, stale or
    // transformed bytes always take the versioned-chunk path.
    if(name==='game.js'&&typeof window!=='undefined'){
      try{
        const cached=await fetch('/game.js',{...viewerRequest,cache:'only-if-cached'})
        if(cached.ok){
          const bytes=await cached.arrayBuffer()
          if(bytes.byteLength===core.sizes[name]&&await sha(bytes)===core.hashes[name]){
            parts.push(bytes);done+=bytes.byteLength;progress(Math.round(100*done/total))
          }
        }
      }catch{} // Streaming and uncached hosts use the same verified fallback.
    }
    // Limit peak memory on phones. Retry individual chunks, including the shell.
    for(let i=parts.length?ranges.length:0;i<ranges.length;i+=2){
      const pair=await Promise.all(ranges.slice(i,i+2).map((range,j)=>viewerPart(name,i+j,range)))
      for(const bytes of pair){parts.push(bytes);done+=bytes.byteLength}
      progress(Math.round(100*done/total))
    }
    const blob=new Blob(parts)
    if(blob.size!==core.sizes[name]||await sha(await blob.arrayBuffer())!==core.hashes[name])
      throw Error('The game changed while downloading '+name+'. Retry Download kit.')
    files['viewer/'+name+'.gz']=new Uint8Array(await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
  }
  verified={stamp,files}
  return files
}
// A local room is an edit to the street, never a new pin or a city claim.
// Describe its existing opening in street metres and use the same local
// lobby starter as an installed city door. Do not send the draft to a lookup.
export function interiorMap(site,{pkg,house,entrance}){
  const h=pkg.street.houses[house]
  const at=(h.doors||[h.entry])[entrance]
  const {x,z,nx,nz,angle}=threshold(h.ring,at)
  const room={house,entrance,slot:localDoorSlot(site,house,entrance),at,
    mark:project(site.geo,[x,z]),approach:[x+nx*1.08,z+nz*1.08,angle].map(n=>+n.toFixed(5))}
  return {room,lookup:'installed',license:pkg.credit,source:'Selected doorway in the supplied street. No verified room plan.'}
}
function roomStarter(original,room){
  const work=structuredClone(original)
  // Only an explicitly requested copy moves to place/3 for occupancy.
  // The original file and old play and upload paths keep their versions.
  work.format=currentFormat
  work.street.version=3
  const {house,entrance,slot}=room,h=work.street.houses[house]
  if(!h.id){
    let n=house+1
    while(work.street.houses.some(q=>q.id==='wing-'+n))n++
    h.id='wing-'+n
  }
  const occupancy=h.occupancy??={version:occupancyVersion}
  const rooms=occupancy.rooms??=[]
  if(rooms.some(r=>r.entrance===entrance))throw Error('This door already has an authored room.')
  const {meshes,objects}=nativePlan({...roomEnvelope(),kind:'interior',entry:{slot},joins:[]},{},work.name)
  // Keep the existing room records in the ZIP only. The offline checker
  // catches accidental edits to another door before producing the return.
  const doors=work.street.houses.map(q=>[q.id||null,q.ring,q.doors||q.entry||null,[...q.occupancy?.rooms||[]]])
  const task={...room,id:h.id,index:rooms.length,doors}
  rooms.push({entrance,meshes,objects})
  work.detail='approximate'
  return {work,task}
}
export function makeKit(options){
  return storeZip(addSender(kitFiles(options),options.pass))
}
// City workspaces share a single copy of the exact offline engine, assets,
// checker and examples. Geometry, surveys and build records stay per site.
// Re-use an existing surveyed native model when a new starter actually
// contains it. Never move a crossing, redraw a unit, replace a previous
// build or put a monument through a lane just to make the example fit.
function landmarks(site,work,original,references){
  for(const q of works){
    const radius=Math.hypot(q.size[0],q.size[1])/2+.15
    const p=inArea(site,q,radius)
    if(!p)continue
    const {x,z}=p
    const gap=site.outline?edgeDistance(site.outline,x,z):
      Math.min(x-site.bounds[0],site.bounds[2]-x,z-site.bounds[1],site.bounds[3]-z)
    if(gap<=-radius)continue
    const row={name:q.name,place:q.place,notes:q.notes,source:q.source,point:[x,z]}
    ;(references.landmarks??=[]).push(row)
    // A shared fixture may straddle the boundary. Supply clearance on
    // both sides without asking either author to own the other side.
    if(gap<radius){
      row.shared='Existing regional landmark near the edge. Keep the intersecting apron clear. Never duplicate, move or clip it.'
      row.clearRadius=roundMetric(radius)
      continue
    }
    if(work.street?.version!==3)continue
    row.placement={id:'public-art-'+references.landmarks.length,...p}
    if(original||work.street.lanes.some(([a,b,c,d,w])=>{
      const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
      return Math.hypot(x-a-u*t,z-b-v*t)<radius+w/2
    }))continue
    const objects=[...work.objects,row.placement]
    try{checkPackage({...work,objects},site,false)}catch{continue}
    work.objects=objects
    row.inStarter=true
  }
}
export function kitFiles({site,atlas,core,map,snapshot,engine,deadline,name,original,edit,scope,onFormat,world,navigation,pass,origin},chunkOnly=false){
  if(original&&edit)site={...site,update:{id:edit.id,revision:edit.rev}}
  if(map.publicFeatures?.length&&!map.room){
    // Multi-part ZIPs can share a source tile. Keep only local leads,
    // in this chunk's coordinate frame, with the owning catalogue intact.
    const [l,t,r,b]=site.bounds
    const publicFeatures=[]
    for(const row of map.publicFeatures){
      const [x,z]=local(site.geo,row.lonLat).map(roundMetric)
      if(site.outline?edgeDistance(site.outline,x,z)<0:x<l||x>r||z<t||z>b)continue
      publicFeatures.push({...row,point:[x,z]})
    }
    map={...map,publicFeatures}
  }
  const point=map.room?.mark||site.mark,[lon,lat]=point,output={},audit=evidence(site,map)
  const profile=locality(site)
  const references={coordinates:pp(point),locality:profile,...(map.streetArea?{streetArea:true}:{}),
    summary:audit.source+' · '+evidenceCounts(audit)+'. No verified aerial or street-level views or measured heights supplied.'+
      (audit.heights.renderHints?' '+audit.heights.renderHints+' estimated rendering heights.':''),
    approachWarning:audit.approachWarning,densityWarning:audit.densityWarning,
    manifest:'coverage.json',lookup:map.lookup,sparse:map.sparse,remoteUnavailable:map.remoteUnavailable,
    ...(map.lookup==='openfreemap'?{schema:'https://openmaptiles.org/schema/',credit:map.license}:{}),
    // Keep imported street names and private doorway coordinates out of
    // outbound search links. The actual location is in the kit itself.
    ...(!map.room?{map:'https://www.openstreetmap.org/#map=19/'+lat+'/'+lon,
      imagery:'https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search='+encodeURIComponent(name+' '+(cityNames[site.city]||''))}:{}),
    source:'https://www.openstreetmap.org/copyright',license:'https://opendatacommons.org/licenses/odbl/1-0/',
    data:map.source,...(map.terrainCredit?{terrainCredit:map.terrainCredit,terrainSources:map.surveyTiles}:{}),referenceOnly:'Optional leads only. Verify access, license and location for each view. No images included.'}
  if(map.guide){
    references.area=map.guide
    references.summary='Estimated build area. Check real streets, shorelines, building footprints and heights before modeling.'
    references.credit=map.license
    references.citySource='https://www.geonames.org/'
    references.regionSource='https://www.naturalearthdata.com/'
  }
  const coverage={}
  if(map.room){
    const {work,task}=roomStarter(original,map.room)
    original=work
    site={...site,roomTask:task}
  }
  const work=original?{...original,...(site.update?{update:site.update}:{})}:nativePlan(site,map,name,coverage)
  if(!original&&work.street?.version===3)
    work.play={version:PLAY_VERSION,...work.play,autoActivities:false}
  if(!original&&work.street?.version===3)for(const h of work.street.houses)
    h.construction??={version:buildingOptions.version,deformation:'auto',thickness:buildingOptions.thickness.default}
  onFormat?.(work.format)
  if(core.basis)work.basis=core.basis
  const backdrop=!original&&(work.street?.version===3?portableContext(site,map,work,coverage):backdropFor(site,map))
  if(backdrop){
    if(work.street)work.street.context=backdrop
    else references.streetContext=backdrop
  }
  if(map.room){
    references.limits='Only the target doorway and street geometry are supplied. Interior materials, furnishings and lighting need independent evidence or a labeled approximation.'
  }else if(work.street){
    references.street=true
    if(!original){const {inventory,...summary}=coverage;references.coverage=summary}
    references.limits='Road widths and all exterior finishes, roof forms, driveways, openings, vegetation, parked car and gameplay props are estimates. Survey data covers lines and outlines only. No private images or textures are included.'
    references.typology='Select finishes, storeys, landscaping and curb detail from independent local evidence. The working example estimates these. Verify actual function and any traffic or access restrictions.'
  }
  if(!map.room&&(site.kind==='area'||site.outline)){
    references.plan=workPlan(site,audit,scope)
    references.streets=[...new Set(audit.sections.filter(s=>s.from&&s.name!=='Unnamed path').map(s=>s.name)
      .concat((map.vectors||[]).filter(o=>o.geometry==='street centreline'||o.geometry==='street label').map(o=>o.name||o.tags?.name).filter(Boolean)))].slice(0,14)
    if(site.units&&coverage.terrain)references.terrain=coverage.terrain
    references.starter=site.units&&!original?(coverage.terrain?.arrival||'Geographic starter. Match the terrain, approaches and any complete structures to the available evidence. No building or street is required.'):work.street?(work.street.houses.length?'Mapped outlines with approximate finishes':'Street lines only. No buildings prefilled. Verify missing frontage independently.'):original?'Previous revision':'Generic scale example only. It does not describe the selected place. Replace the scene using independent evidence.'
  }
  if(!original&&(map.lookup==='openfreemap'||map.terrainCredit))work.credit='OpenFreeMap · © OpenMapTiles (CC BY 4.0) · © OpenStreetMap contributors (ODbL 1.0)'
  if(!map.room&&work.street)landmarks(site,work,original,references)
  const checked=checkPackage(work,site,false)
  if(!map.room)references.review=reviewViews(site,map,work,coverage)
  if(checked.arrival)references.approach=checked.arrival
  const put=(name,data,pretty=false)=>{output[name]=typeof data==='string'?data:JSON.stringify(data,null,pretty?2:undefined)}
  if(world&&!map.room){
    map={...map,world:world.reference}
    references.world=world.reference
    if(!chunkOnly)Object.assign(output,world.files)
  }
  put('BUILD.md',directions(site,engine,deadline,name,references,!!original,work)+(references.world?'\n\n## Connected streets\n\n'+directionsForWorld+'\n':''))
  put('FORMAT.md',formatGuide(site,work))
  put('TESTING.md',testGuide)
  if(work.street?.version===3){
    put('buildings.json',{version:buildingOptions.version,units:'metres',edit:'Edit only street.houses in work.json. All indices start at zero.',
      shared:surfaceRules,construction:buildingOptions,houses:work.street.houses.map(buildingSchedule)},true)
    put('examples/building.json',exampleBuilding,true)
  }
  put('PLAY.json',{version:PLAY_VERSION,limits:playLimits,vehicles:vehicleSizes,items:EQUIPMENT,
    props:PROPS,shops:shopGuide(profile,SHOPS),activities:{race:ACTIVITY.race,delivery:ACTIVITY.delivery},
    guidance:'Optional only. Preserve existing activity IDs on an update. Leave play.autoActivities as supplied. Never add a road or remove a landmark to fit an activity.'},true)
  put('site.json',references.plan?{...site,plan:references.plan}:site,!map.room)
  put('map.json',map)
  put('coverage.json',{...audit,...(coverage.inventory?{inventory:coverage.inventory}:{})},true)
  put('references.json',references,true)
  put('work.json',work,true)
  if(chunkOnly)return output
  const meshes=library(),dimensions={...prefabs}
  // Retain old display models on updates, but don't offer them as
  // replacements for native buildings, vegetation or residents.
  if(!original)for(const id of ['keeper','spruce','linden','warehouse','townhouse','kiosk']){
    delete meshes[id];delete dimensions[id]
  }
  put('assets.json',{units:'metres',axis:'XYZ',meshes,motions,effects,clips,dimensions,finishes,styles,surfaces,paving,
    ...(['area','extension'].includes(site.kind)?{street:{version:work.street?.version||1,fields:['width','depth','height','triangles','parts','primary','alternate'],
      installed:work.street?.version===3?installed:work.street?.version===2?districts:streetAssets,
      ...(work.street?.version===3?{terraceFinishes,roofDetailKinds,patterns,panelMaterials,backdropKinds,maxExteriorHeight,maxStoreys,
        construction:buildingOptions,occupancy:{version:occupancyVersion,maxLocalRooms,surfaces:surfaceRules,room:{...roomEnvelope(),budget:limits.interior,maxBytes:legacyBytes}}}:{}),
      actions:capabilities(work.format),budget:budgetsFor(site,work.format),maxBytes:work.street?.version===3?maxBytes:legacyBytes}}:{})})
  if(core.basis){
    for(const n of payload)if(!(snapshot?.['viewer/'+n+'.gz'] instanceof Uint8Array)||!snapshot['viewer/'+n+'.gz'].length)
      throw Error('Incomplete offline game ('+n+'). Retry Download kit.')
    put('release.json',{origin:globalThis.location?.origin||'https://playtest.invalid',basis:core.basis,hashes:core.hashes,sizes:core.sizes,offline:true},true)
    for(const [name,flag] of [['preflight','--preflight'],['test-draft','--interactions']])
      put(name+'.py',"import runpy, sys\nsys.argv.insert(1, '"+flag+"')\nrunpy.run_path('view-draft.py',run_name='__main__')\n")
    put('view-draft.py',core.inspect)
    put('reference/THREE-LICENSE.txt',core.engineLicense)
    for(const [key,value] of Object.entries(core.reference))put('reference/'+key,value)
    Object.assign(output,snapshot)
  }
  if(core.district){
    put('examples/malmo.site.json',core.district.site)
    put('examples/malmo.json',core.district.example,true)
  }
  put('contract.mjs',core.source)
  put('finish.mjs',offline)
  put('LICENSE.txt',core.license+'\nMap database © OpenStreetMap contributors under ODbL 1.0. Keep database and credits with redistributions. Natural Earth is public domain.'+
    (map.lookup==='openfreemap'||map.terrainCredit?'\nVector references from OpenFreeMap https://openfreemap.org/ · filtered and reprojected to WGS84.\n© OpenMapTiles https://openmaptiles.org/schema/ (CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).\n© OpenStreetMap contributors https://www.openstreetmap.org/copyright':''))
  for(const [key,alias] of Object.entries({pildammsvagen:'street','turning-torso':'interior','garden-radio':'interactive',husavik:'animation'})){
    const demo=siteFor(atlas,sampleSelections[key])
    const recipe=nativePlan(demo,{},examples[key])
    if(alias==='animation')quayExample(recipe)
    checkPackage(recipe,demo,false)
    put('examples/'+alias+'.site.json',demo)
    put('examples/'+alias+'.json',recipe,true)
  }
  const quay=siteFor(atlas,{...sampleSelections.husavik,lon:-17.34597,size:120})
  const exercise=nativePlan(quay,{},'Quayside · local practice')
  waterfront(exercise)
  checkPackage(exercise,quay,false)
  put('examples/play.site.json',quay)
  put('examples/play.json',exercise,true)
  const practice=siteFor(atlas,{...sampleSelections.husavik,size:36})
  const demo=nativePlan(practice,{},'Pavilion · local practice')
  pavilion(demo)
  checkPackage(demo,practice,false)
  put('examples/pavilion.site.json',practice)
  put('examples/pavilion.json',demo,true)
  for(const mode of ['desktop','mobile'])put('examples/'+mode+'.steps.json',rehearsal(mode==='mobile'))
  const hall=siteFor(atlas,{...sampleSelections.husavik,lon:-17.34557,size:36})
  const test=nativePlan(hall,{},'Connected entrances · practice')
  wing(test)
  checkPackage(test,hall,false)
  put('examples/wing.site.json',hall)
  put('examples/wing.json',test,true)
  put('examples/wing.steps.json',wingTrace())
  conciergeKit(output,{name,editing:!!original,navigation,pass,origin})
  return output
}
