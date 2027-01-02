// One map for play, building selection, street extensions and kit handoff.
import {paintCoverage,previewOutline} from './coverage-map.js'
import {mapNames} from './geo-labels.js'
import {paintContext} from './geo-context.js'
import {previewName} from './build-path.js'
import {activityCell,cellPoint,recentBuild} from './build-activity.js'
import {density} from './city-index.js'
import {showBearing,locationPin} from './player-marker.js'
import {playSymbols} from '../play/symbols.js'
import {blockHandles,cityHandle,cityArea,streetBadge} from './area-controls.js'
import {streetTiles} from './street-tiles.js'
import {regionalScene,regionAt,regionalMatches,exactCoordinates} from './reference.js'
import {crossingOf} from '../malmo/links.js'
import {regionalLayer} from '../map-layers.js'
import {indexLocalities} from './locality.js'
import countries from '../atlas.gz'
import neighbourhoods from '../city-maps.gz'
import towns from '../places.gz'
import capitals from '../capitals.json' with {type:'json'}
import {Viewport} from '../viewport.js'
import {pinRing} from './picker.js'
import {bounds2} from './contours.js'
import {cityNames,wrap,mDist,project,selectionKey,contains,delta,atCity,local,streetMouth} from './site.js'
const inflate=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
let earth,surveyed,borders
// Share the existing licensed extracts with the walk map. Do not fetch
// screenshots or include raster imagery in a creation kit.
export const cityExtracts=()=>surveyed??=inflate(neighbourhoods).catch(e=>{surveyed=null;throw e})
export function gazetteer(){
  return borders??=Promise.all([inflate(countries),inflate(towns)]).then(([[regions],places])=>{
    indexLocalities(regions,places)
    return {regions,places}
  }).catch(e=>{borders=null;throw e})
}
export async function globe(){
  return earth??=Promise.all([gazetteer(),cityExtracts()]).then(([hints,extracts])=>({...hints,extracts})).catch(e=>{earth=null;throw e})
}
const cityCache=new WeakMap()
function clip(row){
  if(!cityCache.has(row)){
    const [,,,lon,lat]=row.row
    cityCache.set(row,{
      geo:[[lon,lat],[lon+1/row.mx,lat],[lon,lat-1/111320]],
      solids:[...row.lots.map(p=>['house',0,0,[p]]),...row.water.map(r=>['water',0,0,r])],
      roads:row.roads.map(([name,p])=>[6,name,p]),banks:[],streets:[]
    })
  }
  return cityCache.get(row)
}
const get=id=>document.getElementById(id)
const rounded=(c,x,y,w,h,r,ink)=>{
  c.fillStyle=ink;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
const cityCentre={malmo:[12.9935,55.6062],stockholm:[18.0703,59.3277]}
const priorities=['core','MMA-TURNING-TORSO','ebba','MMA-TRIANGELN','STO-SERGELS-TORG','STO-CENTRALSTATION','STO-SLUSSEN','STO-KARLAPLAN','STO-STADSHUSET']
export function tagPriority(id){
  const index=priorities.indexOf(id)
  return index<0?15:index
}
const searchTerm=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim()
const inside=(x,y,w,h,p=0)=>x>=-p&&y>=-p&&x<=w+p&&y<=h+p
const coord=([lon,lat])=>lat.toFixed(7)+', '+lon.toFixed(7)
const compact=items=>{
  const taken=new Set()
  return items.filter(q=>{
    const key=q.label+'#'+q.ll.map(n=>Math.round(n*250)).join()
    if(taken.has(key))return false
    taken.add(key);return true
  })
}
export function lookup(atlas,places){
  const marks={extension:[],infill:[],interior:[]}
  for(const [city,c] of Object.entries(atlas.cities)){
    for(const [key,d] of Object.entries(c.doors))marks.interior.push({
      ll:project(c.geo,[d[1],d[2]]),label:d[0],selection:{city,key,kind:'interior'}})
    for(const [key,o] of Object.entries(c.extensions))marks.extension.push({
      ll:streetMouth(c,key),label:c.connections[key].name||cityNames[city]+' · Street end',selection:{city,key,kind:'extension'}})
  }
  const database=[
    ...mapNames,
    ...Object.entries(cityCentre).map(([city,ll])=>({city,ll,label:cityNames[city]})),
    ...marks.extension.filter(m=>!m.label.endsWith('end')),
    ...compact(marks.interior.filter(m=>m.label!=='Malmö'&&!m.selection.key.startsWith('facade.'))),
    ...capitals.map(([,town,country,x,y])=>({label:town+' · '+country,ll:[x,y]})),
    ...places.map(([name,x,y,,country])=>({label:name+' · '+country,ll:[x,y]}))
  ].map(item=>({...item,terms:searchTerm(item.label)}))
  return {marks,
    find(input,live,available,landmarks=[]){
      const term=searchTerm(input)
      if(!term)return []
      const numeric=exactCoordinates(term)
      if(numeric)return [{label:'Coordinates · '+term,ll:numeric,exact:true}]
      const builds=live.filter(q=>!q.legacy&&searchTerm(q.name).includes(term)).map(item=>({label:item.name,ll:item.mark,place:item}))
      const visits=landmarks.filter(m=>[m.label,...(m.stop.aliases||[])].some(label=>searchTerm(label).includes(term)))
      const hits=database.filter(o=>o.terms.includes(term)&&(!o.selection||available?.has(selectionKey(o.selection)))).sort((a,b)=>a.terms.indexOf(term)-b.terms.indexOf(term))
      // Keep the exact, eligible doorway or street end above a less
      // specific road midpoint. The latter can be hundreds of metres away.
      const exact=hits.filter(o=>o.terms===term)
      return compact([...builds,...visits.filter(v=>searchTerm(v.label)===term),...exact,...visits,...regionalMatches(term),...hits]).slice(0,8)
    }
  }
}
function shape(c,points,fill,edge,width=1,open=false){
  if(points.length<2)return
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  if(!open)c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
}
function border(c,ll,v,fill,stroke,w=1){
  const p=ll.map(pt=>v.project(pt))
  if(p.some((q,i)=>i&&Math.abs(q[0]-p[i-1][0])>180/v.scale))return
  shape(c,p,fill,stroke,w)
}
function savedBorder(c,v,ring,kit){
  if(kit)return border(c,ring,v,'#ffcb264a','#dca000',2.6)
  border(c,ring,v,'#bdffe9a8')
  previewOutline(c,()=>border(c,ring,v))
}
export function placeLabel(model,ll){
  const city=atCity(model.atlas,ll)
  const ctx=model.context?.[city]
  if(!ctx)return ''
  let label='',distance=55
  const p=local(model.atlas.cities[city].geo,ll)
  const scan=(name,path)=>{
    if(!name)return
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z
      const t=Math.max(0,Math.min(1,((p[0]-x)*dx+(p[1]-z)*dz)/(dx*dx+dz*dz||1)))
      const d=Math.hypot(p[0]-x-t*dx,p[1]-z-t*dz)
      if(d<distance){label=name;distance=d}
    }
  }
  for(const [,name,path] of ctx.roads)scan(name,path)
  if(!label)for(const [name,path] of ctx.streets||[])scan(name,path)
  return label
}
function country(c,earth,v,labels=true){
  c.fillStyle='#c2dfeb';c.fillRect(0,0,v.w,v.h)
  const scale=v.metres
  for(const [,a,b,path] of earth.regions){
    if(scale<1800&&Math.abs(b-v.center[1])>42)continue
    for(const shift of [0,-360,360]){
      if(Math.abs(a+shift-v.x)>v.scale*v.w/2+180)continue
      shape(c,path.map(([u,z])=>v.project([u+shift,z],false)),'#f2f1e8','#c0cbc1',1)
    }
  }
  // During building, the tappable city labels replace duplicate names
  // printed on the fallback basemap. Query and small-town selection stay available.
  if(!labels)return
  const drawn=[]
  for(const [name,x,y,rank] of earth.places){
    if(drawn.length>48||scale>16000&&rank>2.8||scale>1800&&rank>5.2)continue
    const [u,z]=v.project([x,y])
    if(!inside(u,z,v.w,v.h)||drawn.some(([a,b])=>Math.abs(a-u)<93&&Math.abs(b-z)<26))continue
    drawn.push([u,z])
    c.textAlign='center';c.font='600 12px system-ui';c.textBaseline='middle';c.fillStyle='#4b6568';c.strokeStyle='#f9fbf8';c.lineWidth=3
    c.strokeText(name,u,z);c.fillText(name,u,z)
  }
}
// A measured coordinate grid remains useful when a street image is blocked.
// It is deliberately distinct from a surveyed street or building outline.
function grid(c,v){
  const step=10**Math.floor(Math.log10(v.metres*92))
  const metres=step*([5,2,1].find(n=>step*n<=v.metres*92)||1)
  const pitch=metres/v.metres
  c.fillStyle='#edf3ee';c.fillRect(0,0,v.w,v.h)
  c.strokeStyle='#cbdcd4';c.lineWidth=1;c.beginPath()
  for(let x=(v.w/2-v.x/v.scale)%pitch;x<v.w;x+=pitch){c.moveTo(x,0);c.lineTo(x,v.h)}
  for(let y=(v.h/2-v.y/v.scale)%pitch;y<v.h;y+=pitch){c.moveTo(0,y);c.lineTo(v.w,y)}
  c.stroke()
  c.font='500 11px system-ui';c.fillStyle='#526f69';c.textAlign='left';c.textBaseline='top'
  for(let y=v.h/2-49;y<v.h-50;y+=112)c.fillText(v.at([0,y])[1].toFixed(5)+'°',9,y)
}
const cacheCity=new WeakMap()
function index(c){
  if(cacheCity.has(c))return cacheCity.get(c)
  const group={roads:[],houses:[],water:[],parks:[],props:[],labels:[]}
  const add=(to,path,width=0,name='')=>{
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
    for(const [x,z] of path){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z)}
    group[to].push({l,r,t,b,path,width,name})
  }
  for(const [k,,,rings] of c.solids)if(['house','fixture','basin','bank'].includes(k))add(k==='house'?'houses':k==='fixture'?'props':'water',rings[0])
  for(const [path] of c.banks)add('parks',path)
  for(const [w,n,p] of c.roads){add('roads',p,w);if(n)add('labels',p,w,n)}
  for(const [name,p] of c.streets)add('labels',p,3,name)
  cacheCity.set(c,group);return group
}
function streets(c,ctx,v,frame){
  const src=index(ctx)
  const [a,b]=v.project(frame[0]),kx=v.project(frame[1])[0]-a,kz=v.project(frame[2])[1]-b
  const west=-a/kx,east=(v.w-a)/kx,north=-b/kz,south=(v.h-b)/kz
  const draw=([x,z])=>[a+kx*x,b+kz*z]
  const seen=q=>q.r>west-7&&q.l<east+7&&q.b>north-7&&q.t<south+7
  for(const [rows,fill,stroke,width] of [[src.parks,'#bddfc4'],[src.water,'#a5cfdf'],[src.houses,'#dcd9d1','#c9c6be',.75]]){
    for(const q of rows)if(seen(q))shape(c,q.path.map(draw),fill,stroke,width)
  }
  const roads=src.roads.filter(seen)
  for(const s of [true,false])for(const q of roads){
    const w=Math.max(.55,q.width*kx)
    shape(c,q.path.map(draw),null,s?'#d8d6ca':'#fff',w+(s?1.5:0),true)
  }
  if(v.metres<.68)for(const q of src.props)if(seen(q))shape(c,q.path.map(draw),'#aec2b8')
  const labels=[]
  for(const q of src.labels)if(seen(q)&&labels.length<42){
    const i=Math.floor(q.path.length/2)
    if(!i)continue
    const [u,z]=draw(q.path[i])
    if(!inside(u,z,v.w,v.h)||labels.some(([x,y,n])=>Math.abs(x-u)<(q.name===n?185:135)&&Math.abs(y-z)<47))continue
    const [x,y]=draw(q.path[i-1])
    let angle=Math.atan2(z-y,u-x)
    if(Math.cos(angle)<0)angle+=Math.PI
    c.save();c.translate(u,z);c.rotate(angle)
    c.textAlign='center';c.textBaseline='middle';c.font='540 11px system-ui'
    c.strokeStyle='#faf9f2';c.lineWidth=3;c.strokeText(q.name,0,0);c.fillStyle='#526c72';c.fillText(q.name,0,0)
    c.restore()
    labels.push([u,z,q.name])
  }
}
// A snapshot is a geographically clipped underlay for a missing tile set.
// Its boundary must never decide which tiles are requested or where a
// player can build. Never turn a nearby installed city into a basemap.
const raster=streetTiles()
function fallback(c,v,{earth,building,cityLabels}){
  const {w,h}=v
  if(v.metres>=72&&earth.regions.length){
    country(c,earth,v,!(building&&cityLabels?.length))
    return 'Natural Earth'
  }
  grid(c,v)
  const corners=[[0,0],[0,h],[w,h],[w,0]].map(p=>v.at(p))
  const region=regionalScene()
  if(region&&regionalLayer(c,v,region,true,building?paintContext:null))
    return corners.every(p=>regionAt(p))?'Malmö · OSM snapshot':'Partial Malmö map'
  if(v.metres<14){
    // Retain a local extract while dragging *out* of its surveyed bounds.
    // Clip to the extract, not a circle around the current viewport.
    for(const row of Object.values(earth.extracts)){
      const [,,,x,y]=row.row
      const [l,t]=v.project([x-500/row.mx,y+500/111320])
      const [r,b]=v.project([x+500/row.mx,y-500/111320])
      if(l>w||r<0||t>h||b<0||r<l)continue
      c.save();c.beginPath();c.rect(l,t,r-l,b-t);c.clip()
      c.fillStyle='#efeee6';c.fillRect(0,0,w,h)
      streets(c,clip(row),v,clip(row).geo)
      c.restore()
      return l<=0&&r>=w&&t<=0&&b>=h?'Local extract':'Partial local map'
    }
  }
  return 'Coordinates'
}
export function referenceMap(c,v,model,invalidate,settled){
  const {w,h}=v,{atlas,context}=model
  c.lineJoin=c.lineCap='round'
  const district=Object.entries(atlas.cities).find(([,a])=>v.metres<24&&mDist(v.center,a.geo[0])<4800+v.metres*Math.hypot(w,h)/2)
  const frame=model.privateView?{paint(){}}:raster.frame(v,invalidate,settled)
  let source='OpenStreetMap'
  if(!frame.covered)source=fallback(c,v,model)
  else if(Math.abs(v.y)+v.scale*h/2>180){
    c.fillStyle='#dce8ed';c.fillRect(0,0,w,h)
  }
  frame.paint(c)
  // The official outline and interaction markers are painted on top by
  // both tools. Without street tiles the built world can add detail only
  // inside its real playable polygon, never across the whole viewport.
  if(district&&context?.[district[0]]&&!frame.covered&&source==='Coordinates'){
    const [city,a]=district
    c.save();c.beginPath()
    for(const p of a.outline)c.lineTo(...v.project(project(a.geo,p)))
    c.closePath();c.clip()
    streets(c,context[city],v,a.geo)
    c.restore()
    if(atCity(atlas,v.center))source='Playable overlay'
  }
  if(frame.partial)source=frame.failed?'Partial street map':'OpenStreetMap'
  const unavailable=!!frame.failed&&source==='Coordinates'
  const status=frame.retrying?'Retrying map…':frame.failed?
    (unavailable?'Map unavailable · use coordinates':frame.covered?'Showing saved streets':
      source.startsWith('Partial')?'Partial coverage · use coordinates':'Street tiles unavailable')
    :frame.loading&&!frame.covered?'Loading streets…':''
  return {source,unavailable,status,failed:frame.failed,district}
}
// Keep just the geographic surface in the canvas. Pins that take an
// action are actual keyboard- and touch-accessible buttons above it.
const svgPaths={
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  ...playSymbols,
  door:'M4 21h16M6 20V4h12v16M6 4l8 3v13M11 13v1'
}
function mapButton(kind){
  const button=document.createElement('button'),span=document.createElement('span')
  button.type='button';button.className='map-'+kind;button.append(span)
  if(svgPaths[kind]){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),s=document.createElementNS(ns,'path')
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
    s.setAttribute('d',svgPaths[kind]);svg.append(s);span.append(svg)
  }
  if(kind==='door')button.append(document.createElement('em'))
  return button
}
const geometry=new WeakMap()
function housePath(q){
  if(geometry.has(q))return geometry.get(q)
  const path=new Path2D()
  for(const ring of q.rings){
    path.moveTo(...ring[0])
    for(let i=1;i<ring.length;i++)path.lineTo(...ring[i])
    path.closePath()
  }
  geometry.set(q,path)
  return path
}
function buildings(c,v,model,city){
  const rows=model.buildings?.cities[city]
  if(!rows||v.metres>12)return
  const {geo}=model.atlas.cities[city]
  const [x,z]=local(geo,v.center),a=project(geo,[x,z])
  const [u,s]=v.project(a),[r,t]=v.project(project(geo,[x+1,z])),[p,b]=v.project(project(geo,[x,z+1]))
  const rad=v.metres*Math.hypot(v.w,v.h)*.54+2
  c.save();c.translate(u,s);c.transform(r-u,t-s,p-u,b-s,0,0);c.translate(-x,-z)
  c.lineWidth=v.metres*(v.metres<1?1.1:.65)
  const selected=model.drag?null:model.house
  c.fillStyle=v.metres>4?'#b8b7a89c':'#d2cabe'
  c.strokeStyle=v.metres>4?'#acae9d75':'#9f998d'
  for(const q of rows){
    const [l,h,r,b]=q.box
    if(q===selected||l>x+rad||r<x-rad||h>z+rad||b<z-rad||v.metres>2&&q.area<v.metres*v.metres*1.1)continue
    const path=housePath(q)
    c.fill(path,'evenodd')
    if(v.metres<3)c.stroke(path)
  }
  c.restore()
}
function highlight(c,v,model){
  const {house,atlas,site}=model
  if(house){
    const frame=house.geo||atlas.cities[house.city].geo
    c.beginPath()
    for(const ring of house.rings){
      c.moveTo(...v.project(project(frame,ring[0])))
      for(const q of ring)c.lineTo(...v.project(project(frame,q)))
      c.closePath()
    }
    const gold=(site?.entry||model.room)&&!model.published
    c.fillStyle=gold?'#ffdc5cc7':'#6acb9d91';c.fill('evenodd')
    c.lineWidth=4;c.strokeStyle='#fffef4d4';c.stroke()
    c.lineWidth=2.3;c.strokeStyle=gold?'#e4aa02':'#057357';c.stroke()
  }
  if(site&&!site.entry&&!model.room&&!model.published){
    border(c,site.ring,v,'#ffdb4e66','#fffff7',4)
    border(c,site.ring,v,null,'#ecb316',2.4)
    if(site.kind==='extension')
      shape(c,(site.outline?site.outline.filter(p=>p[1]===0).map(p=>project(site.geo,p)):site.ring.slice(2))
        .map(p=>v.project(p)),null,'#006955',3.3,true)
  }
}
export function chart(canvas,model,pick){
  const c=canvas.getContext('2d'),contacts=new Map(),buttons=new Map()
  const marks=get('placeMarks'),host=get('atlasMap'),modal=get('creatorMap'),sheet=get('mapSheet')
  let v,framed,frame=0,down,handle,moved=false,waitTiles=0,flight,clicked,restore
  function layout(){
    const mobile=!sheet.hidden&&sheet.offsetWidth>v.w*.85
    const bottom=mobile?sheet.offsetHeight:0
    const left=mobile||sheet.hidden?0:sheet.offsetLeft+sheet.offsetWidth
    const px=bottom+'px'
    if(modal.style.getPropertyValue('--sheet')!==px)modal.style.setProperty('--sheet',px)
    const w=v.w-left,h=Math.max(85,v.h-bottom)
    // The receipt can leave less height than a column of three controls.
    // Use the exposed map, including the sheet, rather than screen height.
    const short=h<208
    if(short!==!!modal.dataset.shortMap){
      if(short)modal.dataset.shortMap='1'
      else delete modal.dataset.shortMap
    }
    return {w,h,left,bottom,short,mid:[left+w/2,h/2]}
  }
  function landed(){flight=null;delete modal.dataset.flying}
  function stop(){framed=null;landed()}
  // Interpolate logarithmic scale. A nearby tap stays visible throughout,
  // even when zooming several orders of magnitude from the world view.
  function go(p,m,smooth=true,offset=true){
    if(!v)return
    const end=new Viewport(v.w,v.h,p,m)
    if(offset)end.move(1,layout().mid,end.mid)
    const dx=wrap(end.x-v.x),dy=end.y-v.y
    stop()
    if(smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      flight={x:v.x,y:v.y,scale:v.scale,ratio:end.scale/v.scale,dx,dy,start:performance.now(),
        anchored:Math.hypot(dx,dy)/v.scale<Math.hypot(v.w,v.h)*1.8&&end.scale<v.scale}
      modal.dataset.flying='true'
    }else{v.x=end.x;v.y=end.y;v.scale=end.scale}
    invalidate()
  }
  function buildOverview(smooth=true){
    // Leave room for both Malmö and a yellow city, even on a short phone.
    // City anchors and geography are untouched. Only the viewport changes.
    const {h}=layout()
    const scale=Math.min(2450,Math.max(470,245000/Math.max(110,h-105)))
    go([12.93,56.67],scale,smooth)
  }
  function fit(city,animate=true){
    const a=model.atlas.cities[city]
    if(!a)return go(cityCentre[city],6,animate)
    const pts=a.outline.map(p=>project(a.geo,p)),[l,t,r,b]=bounds2(pts)
    const scale=Math.max(mDist([l,t],[r,t])/Math.max(120,v.w-85),mDist([l,t],[l,b])/Math.max(100,v.h-146))
    go([(l+r)/2,(t+b)/2],scale*1.03,animate,false)
  }
  function showWorld(smooth=true){go([10,27],Infinity,smooth,false)}
  function frameSite(points,p,minSpan=74,animate=true){
    if(!points?.length)return go(p,.4,animate)
    const [l,t,r,b]=bounds2(points.map(q=>delta(p,q)))
    const {w,h}=layout(),wide=(r-l),tall=(b-t)
    const centre=(point,scale)=>{
      go(point,scale,animate)
      // Track an untouched selection across orientation and panel changes.
      // Panning, zooming and navigating elsewhere clear this camera lock.
      if(model.building)framed={points,p,minSpan,w,h,stage:model.stage}
    }
    if(model.stage==='build'&&model.areaPlan?.mode==='geographic'){
      // Leave space for a pinned, stable size control, provider credit and
      // the pin head. On short screens use the width beside the control.
      const k=Math.max(.56,111320*Math.cos(p[1]*Math.PI/180))
      const short=h<208
      // Keep a band beyond the yellow edge for map additions. Leave
      // the full attribution visible even when it wraps on a narrow phone.
      const grows=(model.areaPlan.options?.length||0)>0
      const width=w-(short?0:64),bottom=h-(grows&&h>=190?65:34)
      const top=short?49:55,space=Math.max(56,bottom-top)
      const roomy=short&&w>=354
      const m=Math.max((wide+10)/Math.max(88,width-32),
        (tall+8)/space,minSpan/Math.max(112,Math.min(width-26,h-57,465)),
        // Even a pin exactly at the top corner must have a clear head.
        roomy?Math.max(-l/179,r/130):b/Math.max(45,bottom-95))
      const pinY=Math.max(roomy?top:Math.min(95,bottom-10),(bottom+top)/2-(t+b)/(2*m))
      const middle=width/2-(l+r)/(2*m)
      const pinX=roomy&&pinY<95?Math.max(201,Math.min(w-152,middle)):middle
      return centre([p[0]-(pinX-w/2)*m/k,p[1]+(pinY-h/2)*m/111320],m)
    }
    const m=Math.max((wide+12)/Math.max(115,w-106),(tall+19)/Math.max(110,h-115),minSpan/Math.max(155,Math.min(w-78,h-65,465)))
    centre([p[0]+(l+r)/2/(111320*Math.cos(p[1]*Math.PI/180)),p[1]-(t+b)/2/111320],m)
  }
  function size(){
    if(!v||!modal.open)return
    const {width:w,height:h}=canvas.getBoundingClientRect()
    if(!w||!h)return
    const ratio=Math.min(2,devicePixelRatio||1)
    const lock=framed
    if(w!==v.w||h!==v.h)stop()
    v.size(w,h)
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
    }
    c.setTransform(ratio,0,0,ratio,0,0)
    const room=layout()
    if(lock&&lock.stage===model.stage&&!contacts.size&&(lock.w!==room.w||lock.h!==room.h))
      frameSite(lock.points,lock.p,lock.minSpan,false)
    invalidate()
  }
  function invalidate(){if(!frame)frame=requestAnimationFrame(()=>paint())}
  // The sheet can change while requestAnimationFrame is paused in a
  // background tab. Retire the old status and input targets immediately,
  // including the accessible label. Reposition on the next map paint.
  function sheetChanged(){
    const label=buttons.get('saved-area')
    if(label&&label.dataset.stage!==model.stage){
      label.classList.remove('working')
      label.setAttribute('aria-label',label.textContent)
      label.dataset.stage=model.stage
    }
    if(model.stage!=='build'&&model.stage!=='city'){
      for(const [key,button] of buttons)if(key==='city-size'||button.classList.contains('grow-unit')){
        button.remove();buttons.delete(key)
      }
    }
    invalidate()
  }
  function setMarkers(area){
    const {w,h}=v,drawn=new Set(),occupied=[],localCities=new Set()
    const now=Date.now()+(model.serverDelta||0)
    const marker=model.gameMarker?.(),position=marker&&v.project(marker.ll)
    showBearing(get('atlasPlayer'),position,marker?.heading)
    if(position&&v.metres<4)occupied.push([...position,12,false])
    const widths=new Map()
    const labelWidth=(text,city)=>{
      const key=(city?'c':'l')+text
      if(!widths.has(key)){
        c.font=city?'680 12px system-ui':'680 13px system-ui'
        const measured=c.measureText?.(text)?.width||text.length*7
        widths.set(key,Math.min(105,w*.26,Math.ceil(measured/2)+(city?12:15)))
      }
      return widths.get(key)
    }
    const put=(id,kind,ll,label,action,text='',force=false)=>{
      const [x,y]=v.project(ll)
      if(!force&&!inside(x,y,w,area.h,-9))return false
      const working=recentBuild(action.localDraft,now)
      const wide=kind==='label'?labelWidth(text,!!action.globalCity)+(working?10:0):21
      const labelMark=kind==='label'
      const shift=labelMark?Math.max(wide+5,Math.min(w-wide-5,x))-x:0
      // Landmarks can share a corner with a real street end. Place the
      // caption on the free side, keeping both geographic anchors exact.
      let below=labelMark&&!action.globalCity&&model.stage==='browse'&&y<area.h-70&&model.marks?.extension.some(row=>{
        const [u,s]=v.project(row.ll)
        return s>25&&s<y-28&&s>y-68&&Math.abs(u-x-shift)<wide+23
      })
      // Keep the city or draft dot at its geographic coordinate. When the
      // arrow is on that dot, give just the caption a little more room.
      let gap=0
      if(labelMark&&position&&Math.abs(position[0]-x-shift)<wide+21&&Math.abs(position[1]-y)<63){
        // The centre of a caption must also clear the player exclusion
        // below, including when a built edge is one step away.
        const margin=model.vicinity&&model.stage==='browse'?23:18
        const up=Math.max(0,margin+y-position[1]),down=Math.max(0,margin+position[1]-y)
        if(y+down+61<area.h&&(below||down<up||y-up<40))below=true
        else if(y-up>=40)below=false
        gap=below?down:up
      }
      const cy=labelMark?y+(below?22+gap:-22-gap):y
      if(!force){
        if(!inside(x,y,w,area.h,-9)||!labelMark&&(x<wide||x>w-wide)||y<(labelMark?44:14)||y>area.h-25||
          area.left>0&&x<area.left+wide&&y>h-sheet.offsetHeight-60||x>w-65&&y>area.h-190)return false
        if(occupied.some(([u,s,g,tag])=>Math.abs(u-x-shift)<wide+g+4&&
          Math.abs(s-cy)<(tag&&labelMark?41:44)))return false
      }
      if(area.short&&x+shift+wide>w-130&&cy<76&&!force)return false
      occupied.push([x+shift,cy,wide,labelMark])
      let button=buttons.get(id)
      if(!button){button=mapButton(kind);marks.append(button);buttons.set(id,button)}
      if(kind==='label'&&button.firstChild.textContent!==text)button.firstChild.textContent=text
      if(action.globalCity)button.dataset.status=action.globalCity.status
      if(action.place&&!action.place.sample&&!action.place.protectedOnly)button.dataset.status='Published'
      if(action.localDraft){
        button.dataset.status=action.localDraft.kit?'Started':'Private'
        button.classList.toggle('working',working)
      }
      if(kind==='door'){
        if(id==='door')button.setAttribute('aria-current','location')
        button.lastChild.hidden=!text
        if(button.lastChild.textContent!==text)button.lastChild.textContent=text
      }
      if(labelMark){
        button.style.setProperty('--shift',shift+'px')
        button.style.setProperty('--caption-gap',gap+'px')
        button.classList.toggle('below',!!below)
      }
      button.style.left=x.toFixed(2)+'px';button.style.top=y.toFixed(2)+'px'
      button.setAttribute('aria-label',label);button.title=label
      button.onclick=e=>{if(!e.detail)pick(action)}
      button.action=action
      drawn.add(id)
      return true
    }
    if(!model.drag&&!model.busy){
      // Name the nearest playable place only in the expanded Play map.
      // Resolve public names from the new catalog, never a draft or old key.
      const near=model.stage==='browse'&&!model.building&&model.vicinity
      if(near&&v.metres<35){
        if(!near.id)put('near-town','label',near.point,'Explore Malmö',{city:'malmo'},'Malmö')
        else{
          const place=model.live.find(row=>row.id===near.id&&!row.legacy&&row.mark)
          if(place)put('shared-'+place.id,'label',place.mark,'Play '+place.name,{place},place.name)
        }
      }
      // A saved area wins over its own yellow city suggestion. Match the
      // verified city ID, never a translated name or a guessed distance.
      if(model.stage==='browse'&&!model.spawn&&model.local){
        for(const row of model.local.pins){
          const id=(row.cityPlan||row.expectedPlan)?.cityId
          if(id&&localCities.has(id)&&v.metres>55)continue
          if(v.metres>=3000&&(!id||!model.cityLabels?.some(c=>c.id===id&&density(c,v.metres))))continue
          const text=previewName(row)
          const active=recentBuild(row,now)
          if(put('private-'+row.id,'label',row.pin,text+(active?' · Building':row.kit?' · Saved kit':' · Private preview'),
            {localDraft:row},text+(active?' · Building':row.kit?' · Kit':' · Preview'))&&id)localCities.add(id)
        }
      }
      if(model.stage==='browse'&&!model.spawn&&model.signals?.length&&v.metres<=90){
        // Anonymous hints have no hit target. Tapping the map always selects
        // the actual place. Never replace the player's own exact marker.
        const ours=new Set((model.local?.pins||[]).filter(r=>r.signal&&r.kit).map(r=>String(activityCell(r.pin))))
        for(const cell of model.signals){
          if(ours.has(String(cell)))continue
          const [x,y]=v.project(cellPoint(cell))
          if(!inside(x,y,w,area.h,-23)||x<area.left+22||y>area.h-44||
             x>w-84&&y>area.h-230||area.short&&x>w-145&&y<78||
             position&&Math.hypot(x-position[0],y-position[1])<42||
             occupied.some(([u,s,g])=>Math.abs(x-u)<g+21&&Math.abs(y-s)<39))continue
          const key='nearby-work-'+cell
          let hammer=buttons.get(key)
          if(!hammer){
            hammer=document.createElement('span')
            hammer.className='map-signal'
            hammer.setAttribute('role','img')
            hammer.setAttribute('aria-label','Recent build activity nearby. This does not reserve the area.')
            marks.append(hammer);buttons.set(key,hammer)
          }
          hammer.style.left=x+'px';hammer.style.top=y+'px'
          drawn.add(key)
          occupied.push([x,y,17,false])
        }
      }
      if(model.buildArea?.ring?.length){
        const id='saved-area',box=model.buildArea
        const [l,t,r,b]=bounds2(box.ring.map(ll=>v.project(ll)))
        const x=(l+r)/2,y=(t+b)/2
        if(inside(x,y,w,area.h,-9)&&x>area.left&&Math.max(b-t,r-l)>35){
          let label=buttons.get(id)
          if(!label){
            label=document.createElement('output')
            label.className='saved-area'
            marks.append(label);buttons.set(id,label)
          }
          label.dataset.stage=model.stage
          const working=model.stage==='downloaded'&&recentBuild(box,now)
          label.classList.toggle('working',working)
          const [left,top]=streetBadge(box.footprints,v,area,x,y,working?68:59,null,22,position)
          label.style.left=left+'px';label.style.top=top+'px'
          const output=cityArea(box.area,box.selection)
          label.setAttribute('aria-label',working?'Building · '+output:output)
          if(label.textContent!==output)label.textContent=output
          drawn.add(id)
        }
      }
      if(model.stage==='city'&&model.cityStep==='preview'||model.stage==='build'&&['street','geographic'].includes(model.areaPlan?.mode)){
        cityHandle(area,v,model,marks,buttons,drawn,pick,position)
      }else if(model.stage==='build'&&model.areaPlan?.directional){
        blockHandles(area,v,model,marks,buttons,drawn,pick)
      }else if((model.site?.entry||model.room)&&!model.published){
        put('door','door',model.point,model.doorLabel,{door:model.door},model.stage==='entrances'?'':model.doorLabel,true)
        if(model.stage==='entrances')for(const [i,d] of model.doors.entries())
          if(d!==model.door)put('door'+i,'door',d.ll,d.caption,{door:d})
      }else if(model.stage==='browse'&&v.metres>8){
        // Keep verified public destinations visible at regional zoom.
        // Draft labels and occupied rectangles still win collisions.
        if(v.metres<=34&&!model.building)for(const item of model.live){
          if(!item.mark||!crossingOf(item))continue
          put('shared-'+item.id,'label',item.mark,'Play '+item.name,{place:item},item.name.split(' · ')[0])
        }
        if(!model.cityLabels?.length){
          for(const [city,a] of Object.entries(model.atlas.cities))put(city,'label',a.geo[0],cityNames[city],{city},cityNames[city])
        }else for(const priority of [true,false])for(const globalCity of model.cityLabels){
          if(model.spawn&&!globalCity.founder&&!globalCity.built.length)continue
          if((globalCity.status!=='Unfounded'||density(globalCity,v.metres))!==priority)continue
          const {name,country,id,ll,status}=globalCity
          if(!globalCity.founder&&localCities.has(id))continue
          const action=globalCity.founder?'Play':globalCity.built.length?'Play or build':'Build'
          put('city-'+id,'label',ll,name+', '+country+' · '+action,{globalCity},name)
        }
      }else if(model.stage==='browse'){
        for(const q of model.landmarks){
          if(v.metres>3&&tagPriority(q.stop.id)>10)continue
          const label=q.stop.id==='MMA-TRIANGELN'?'Triangeln':q.label
          put(q.stop.id,'label',q.ll,'Play '+q.label,{stop:q.stop,ll:q.ll},label)
        }
        for(const item of model.live){
          if(!item.mark||item.legacy||item.sample&&v.metres>3&&!crossingOf(item))continue
          const label=item.name+(item.detail==='approximate'?' · Approx.':'')
          put('shared-'+item.id,'label',item.mark,'Play '+label,{place:item},label)
        }
        let plus=0
        for(const row of model.marks?.extension||[]){
          if(model.spawn||plus>=5)break
          const {ll}=row
          if(atCity(model.atlas,ll)||model.reservations?.some(p=>!p.own&&p.expires>Date.now()+(model.serverDelta||0)&&contains(p.ring,ll)))continue
          if(put('join-'+selectionKey(row.selection),'plus',ll,'Expand at '+row.label,{row,ll}))plus++
        }
        // Keep the existing collision/overlap mask for labels, joins and
        // real touch targets. Only reveal nearby detail as scale allows.
        if(v.metres<12&&model.opportunities){
          const limit=v.metres>5?2:v.metres>2?3:w<650?4:8
          const used={shop:0,race:0}
          for(const q of model.opportunities){
            if(used[q.poi]>=limit)continue
            if(put('play-'+q.token,q.poi,q.ll,q.label+' · '+q.sub,q))used[q.poi]++
          }
        }
      }
    }
    for(const [key,n] of buttons)if(!drawn.has(key)){n.remove();buttons.delete(key)}
  }
  function paint(){
    frame=0
    if(!modal.open)return
    if(flight){
      const f=flight,dt=Math.min(1,(performance.now()-f.start)/440),t=dt*dt*(3-2*dt)
      const ratio=f.ratio**t,progress=f.anchored?(1-ratio)/(1-f.ratio):t
      v.x=f.x+f.dx*progress;v.y=f.y+f.dy*progress;v.scale=f.scale*ratio
      if(dt===1)landed()
      else invalidate()
    }
    // Integer zoom only. Never pass a centre, a tile, a query or a site.
    model.trace?.mapZoom?.(Math.max(0,Math.min(22,Math.round(Math.log2(360/(v.scale*256))))))
    const area=layout(),{w,h}=v,{atlas,live,stage}=model
    const {source,status,failed,unavailable,district}=referenceMap(c,v,model,invalidate,!contacts.size&&!waitTiles&&!flight)
    const overview=source==='Natural Earth'
    const tile=source==='OpenStreetMap'||source==='Partial street map'
    // Keep the licensed basemap continuous at every zoom, temper busy
    // colours beneath the playable layer and draw real footprints above it.
    if(tile){
      c.save();c.globalCompositeOperation='saturation';c.fillStyle='#eeeeee8a';c.fillRect(0,0,w,h);c.restore()
      c.fillStyle='#fffcf556';c.fillRect(0,0,w,h)
    }
    const sourceLabel=overview?'Natural Earth':source==='OpenStreetMap'?'':source.replace('Malmö · OSM snapshot','Malmö snapshot')
    if(get('atlasCoverage').textContent!==sourceLabel)get('atlasCoverage').textContent=sourceLabel
    const warning=unavailable||source.startsWith('Partial')||status.startsWith('Showing saved')||status.startsWith('Retrying')
    get('atlasFallback').hidden=!warning||!status
    const message=unavailable&&(model.buildArea||model.proposal||model.site)?'Street tiles unavailable':status
    if(get('atlasStatus').textContent!==message)get('atlasStatus').textContent=message
    get('tileRetry').hidden=!failed
    const retry=stage==='build'&&model.areaPlan?.mode==='geographic'||model.buildArea?'Retry map':'Retry'
    if(get('tileRetry').textContent!==retry)get('tileRetry').textContent=retry
    get('tileRetry').setAttribute('aria-describedby','atlasStatus')
    const city=v.metres>55?'world':Object.keys(atlas.cities).find(k=>mDist(v.center,atlas.cities[k].geo[0])<6000)||'world'
    model.viewRegion=city
    for(const k of ['malmo','stockholm','world'])get('atlas'+k[0].toUpperCase()+k.slice(1)).setAttribute('aria-pressed',String(city===k))
    for(const [k,a] of Object.entries(atlas.cities)){
      if(v.metres>55||district&&district[0]!==k||mDist(v.center,a.geo[0])>5000+v.metres*Math.hypot(w,h))continue
      buildings(c,v,model,k)
    }
    paintCoverage(c,v,atlas,live)
    if(model.building&&v.metres<25){
      c.save();c.setLineDash([5,4])
      for(const row of model.reservations||[]){
        if(row.expires<=Date.now()+(model.serverDelta||0))continue
        border(c,row.ring,v,'#51534c22','#626a66',1.65)
        if(row.building&&v.metres<3){
          const [l,b,r,t]=row.ring.map(v.project.bind(v)).reduce(([l,b,r,t],[x,y])=>
            [Math.min(l,x),Math.min(b,y),Math.max(r,x),Math.max(t,y)],[Infinity,Infinity,-Infinity,-Infinity])
          const x=(l+r)/2,y=(b+t)/2
          if(!inside(x,y,w,h)||Math.max(r-l,t-b)<42)continue
          rounded(c,x-33,y-11,66,22,10,'#4e5e5b')
          c.font='600 12px system-ui';c.fillStyle='#fff';c.textAlign='center'
          c.fillText('Building',x,y+4)
        }
      }
      c.restore()
    }
    if(!model.building&&stage==='browse')regionalScene()?.guide?.chart(c,v)
    const plan=model.areaPlan
    if(stage==='build'&&model.survey&&!model.busy&&!model.adjusting&&!model.edit&&plan?.mode==='geographic'&&v.metres<8){
      c.save();c.setLineDash([5,5])
      for(const u of plan.options||[]){
        const target=buttons.get('grow-'+u.id)
        const preview=target?.matches(':hover,:focus-visible')||clicked?.unit===u.id&&!moved
        if(!preview)border(c,u.ring,v,null,'#a471158a',1.2)
        else border(c,u.ring,v,'#ffda3d42','#976700',1.9)
      }
      c.restore()
    }
    if(!model.drag)highlight(c,v,model)
    if(model.stage==='city'&&model.proposal){
      // A kit must still be inspectable when street tiles are unavailable.
      if(!tile){
        const drawn=new Set()
        for(const map of model.proposal.maps)for(const feature of map.vectors){
          if(drawn.has(feature.lonLat))continue
          drawn.add(feature.lonLat)
          const line=feature.geometry==='street centreline'
          const fill=({'building outline':'#d7cfc2','water edge':'#94d4e5',park:'#b8dfbe'})[feature.geometry]
          if(line||fill)shape(c,feature.lonLat.map(p=>v.project(p)),fill,line?'#fff':'#ada99c',line?2:.7,line)
        }
      }
      // A single outline describes the player's selection. Internal kit
      // divisions are not roads and belong in the download only.
      for(const site of model.proposal.sites)border(c,site.ring,v,'#ffcb264a',null,0)
      if(model.proposal.ring?.length)border(c,model.proposal.ring,v,null,'#e1a100',2.6)
    }
    if(stage==='browse'&&!model.spawn&&model.local&&v.metres<55){
      // Labels test playable first. Paint in reverse so a coincident old
      // receipt can't turn a private preview yellow.
      for(let i=model.local.pins.length-1;i>=0;i--){
        const row=model.local.pins[i]
        if(!row.ring?.length||mDist(v.center,row.pin)>2000+v.metres*Math.hypot(w,h))continue
        savedBorder(c,v,row.ring,row.kit)
      }
    }
    if(model.buildArea?.ring?.length){
      const kit=stage==='downloaded'
      savedBorder(c,v,model.buildArea.ring,kit)
    }
    const geo=model.areaPlan?.mode==='geographic'
    const street=geo||model.areaPlan?.mode==='street'
    if(geo&&model.stage==='build'&&model.chosen.units.length>1){
      c.save();c.setLineDash([4,4])
      for(const part of model.chosen.units)border(c,part.ring,v,null,'#a9820b91',1)
      c.restore()
    }
    const roofs=model.buildArea?.footprints||(street&&model.chosen?.footprints)
    if(roofs?.length&&v.metres<5){
      c.save()
      c.fillStyle='#be87296e';c.strokeStyle='#805b13de';c.lineWidth=1.3
      for(const rings of roofs){
        c.beginPath()
        for(const ring of rings){
          c.moveTo(...v.project(ring[0]))
          for(let i=1;i<ring.length;i++)c.lineTo(...v.project(ring[i]))
          c.closePath()
        }
        c.fill('evenodd');c.stroke()
      }
      c.restore()
    }
    if(street&&!model.buildArea&&(!model.gameMarker?.()||mDist(model.gameMarker().ll,model.areaPlan.here)>v.metres*16)){
      const [x,y]=v.project(model.areaPlan.here)
      if(geo)locationPin(c,x,y,'#e6b000',0,model.gameMarker?.()&&v.project(model.gameMarker().ll))
      else{
        c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fillStyle='#dca600';c.fill()
        c.lineWidth=2;c.strokeStyle='#fff';c.stroke()
      }
    }
    const point=street||model.buildArea||model.proposal||model.cityStep==='custom'?null:model.drag||model.point
    if(point&&(!model.site?.entry&&!model.room||model.published)){
      const [x,y]=v.project(point)
      const player=model.gameMarker?.(),pose=player&&v.project(player.ll)
      if(model.landing?.ll){
        const [u,t]=v.project(model.landing.ll)
        c.save();c.strokeStyle='#006a50';c.lineWidth=3;c.setLineDash([2,5]);c.lineCap='round'
        c.beginPath();c.moveTo(x,y);c.lineTo(u,t);c.stroke();c.setLineDash([])
        c.fillStyle='#809994';c.strokeStyle='#fff';c.lineWidth=2
        c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();c.stroke();c.restore()
        // Keep the tip on the exact landing. For short southbound moves
        // the upright teardrop would cover the requested dot entirely.
        const lean=t>y&&Math.abs(u-x)<20&&t-y<45?Math.sign(u-x||1)*1.05:0
        locationPin(c,u,t,'#006a50',lean,pose)
      }else if(inside(x,y,w,h,50))locationPin(c,x,y,model.drag||stage==='pending'?'#485a55':stage==='play'?'#006a50':'#e6b000',0,pose)
    }
    if(model.areaPlan||model.buildArea){
      area.creditHeight=get('atlasCredits').offsetHeight
      area.retry=!get('atlasFallback').hidden
    }
    setMarkers(area)
    const unit=10**Math.floor(Math.log10(v.metres*62))
    const metric=unit*([5,2,1].find(n=>unit*n<=v.metres*74)||1)
    get('atlasScale').textContent=metric>=1000?metric/1000+' km':metric+' m'
    get('atlasScale').style.width=metric/v.metres+'px'
    const pointer=v.at(layout().mid)
    canvas.title=coord([wrap(pointer[0]),pointer[1]])
  }
  const loc=e=>{const q=canvas.getBoundingClientRect();return [e.clientX-q.left,e.clientY-q.top]}
  const midpoint=()=>{
    const [a,b]=contacts.values()
    return b?[[(a[0]+b[0])/2,(a[1]+b[1])/2],Math.max(10,Math.hypot(a[0]-b[0],a[1]-b[1]))]:[a,0]
  }
  function select(point){
    const [lon,lat]=v.at(point)
    pick({ll:[wrap(lon),lat],metres:v.metres})
  }
  function zoom(k,p=layout().mid){
    stop();const end=new Viewport(v.w,v.h,v.center,v.metres)
    end.move(k,p)
    go(end.center,end.metres,true,false)
  }
  function mount(view){
    v=view||new Viewport(640,480,cityCentre.malmo,5)
    if(!restore){
      const keys=['onpointerdown','onpointermove','onpointerup','onpointercancel','onlostpointercapture','onwheel','onkeydown']
      const old=Object.fromEntries(keys.map(k=>[k,canvas[k]])),label=canvas.getAttribute('aria-label')
      for(const k of keys)canvas[k]=null
      restore=()=>{
        Object.assign(canvas,old)
        canvas.removeAttribute('tabindex');canvas.setAttribute('aria-label',label)
        get('picker').prepend(canvas)
      }
    }
    host.prepend(canvas);canvas.tabIndex=0
    canvas.setAttribute('aria-label','Tap a building or location to play or build. Drag to pan, pinch or scroll to zoom. Use arrows, plus, minus and Enter to choose the centre.')
    let zoomGesture=false
    host.onpointerdown=e=>{
      if(e.button!==0||model.busy||e.target.closest('.area-step'))return
      model.autoFit=false
      stop()
      const p=loc(e)
      host.setPointerCapture(e.pointerId)
      if(!contacts.size){
        zoomGesture=false
        down=p;moved=false;handle=null;clicked=e.target.closest('button')?.action
        if(!clicked&&model.point&&model.canDrag){
          const [x,y]=v.project(model.point),dx=p[0]-x,dy=p[1]-y
          if(Math.hypot(dx,dy+15)<24||Math.hypot(dx,dy)<12)handle=[dx,dy]
        }
      }else{
        zoomGesture=true
        moved=true;clicked=handle=null;model.drag=null
      }
      contacts.set(e.pointerId,p)
    }
    host.onpointermove=e=>{
      if(!contacts.has(e.pointerId))return
      const [before,d]=midpoint(),p=loc(e)
      contacts.set(e.pointerId,p)
      if(!moved&&Math.hypot(p[0]-down[0],p[1]-down[1])<6)return
      moved=true
      if(handle){
        const [lon,lat]=v.at([p[0]-handle[0],p[1]-handle[1]])
        model.drag=[wrap(lon),Math.max(-85.05,Math.min(85.05,lat))]
      }else{
        const [after,r]=midpoint()
        v.move(d?d/r:1,after,before)
      }
      invalidate()
    }
    host.onpointerup=e=>{
      if(!contacts.delete(e.pointerId))return
      if(!contacts.size){
        if(model.trace?.enabled?.()){
          const fraction=(n,size)=>Math.min(1000,Math.max(0,Math.round(1000*n/size)))
          model.trace('map_gesture',{gesture:zoomGesture?'zoom':!moved?'tap':handle?'pin':'pan',
            x:fraction(e.clientX,innerWidth),y:fraction(e.clientY,innerHeight)})
        }
        const next=handle&&model.drag?{ll:model.drag,drag:true}:!moved&&clicked
        handle=clicked=model.drag=null
        if(next)pick(next)
        else if(!moved)select(loc(e))
        invalidate()
      }
    }
    host.onlostpointercapture=host.onpointercancel=e=>{
      if(!contacts.delete(e.pointerId))return
      handle=clicked=model.drag=null;moved=true;invalidate()
    }
    host.onwheel=e=>{
      e.preventDefault();stop()
      clearTimeout(waitTiles);waitTiles=setTimeout(()=>{waitTiles=0;invalidate()},180)
      v.move(Math.exp(Math.max(-.8,Math.min(.8,e.deltaY*.0025))),loc(e));invalidate()
    }
    canvas.onkeydown=e=>{
      const mid=layout().mid
      if(e.target.closest('.area-step'))return
      if(e.code==='Enter'||e.code==='Space'){e.preventDefault();select(mid);return}
      if(e.key==='+'||e.key==='-'||e.key==='='){e.preventDefault();zoom(e.key==='-'?2:.5);return}
      const d={ArrowLeft:[72,0],ArrowRight:[-72,0],ArrowUp:[0,72],ArrowDown:[0,-72]}[e.code]
      if(d){e.preventDefault();stop();v.move(1,mid,[mid[0]-d[0],mid[1]-d[1]]);invalidate()}
    }
    size()
  }
  function unmount(){
    stop();contacts.clear();handle=clicked=model.drag=down=null
    if(frame)cancelAnimationFrame(frame);frame=0
    clearTimeout(waitTiles);waitTiles=0
    marks.replaceChildren();buttons.clear()
    restore?.();restore=null
  }
  const resize=new ResizeObserver(()=>{if(modal.open)size()})
  resize.observe(canvas);resize.observe(sheet)
  get('tileRetry').onclick=raster.retry
  return {mount,unmount,size,fit,showWorld,buildOverview,go,invalidate,sheetChanged,frameSite,zoom,
    save:()=>[v.center,v.metres],reset:([p,m])=>go(p,m,true,false),
    get center(){return v.center},get metres(){return v.metres}}
}

export function proposedPin(c,v,point,size,chosen=false,protectedArea=false){
  const [x,y]=v.project(point)
  if(!chosen){
    c.setLineDash([7,4])
    border(c,pinRing(point,size),v,protectedArea?'#ffcd5f28':'#07876d20',protectedArea?'#98572c':'#006654',2.4)
    c.setLineDash([])
  }
  locationPin(c,x,y)
}
