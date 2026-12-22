// One canvas, Mercator viewport and pin. Switching tools changes the controls and overlays.
import {streetTiles} from './street-tiles.js'
import {regionalScene,regionAt,regionalMatches,exactCoordinates} from './reference.js'
import {regionalLayer} from '../map-layers.js'
import countries from '../atlas.gz'
import neighbourhoods from '../city-maps.gz'
import towns from '../places.gz'
import capitals from '../capitals.json' with {type:'json'}
import {Viewport} from '../viewport.js'
import {buildingOf,pinRing} from './picker.js'
import {cityNames,wrap,mDist,project,selectionKey,siteFor,atCity,intersectsPlace} from './site.js'
const inflate=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
let earth,surveyed
// Share the existing licensed extracts with the walk map. Do not fetch
// screenshots or include raster imagery in a creation kit.
export const cityExtracts=()=>surveyed??=inflate(neighbourhoods).catch(e=>{surveyed=null;throw e})
export async function globe(){
  return earth??=Promise.all([inflate(countries),inflate(towns),cityExtracts()]).then(([[regions],places,extracts])=>({regions,places,extracts})).catch(e=>{earth=null;throw e})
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
const keyOf=s=>s?.kind?selectionKey(s):''
const get=id=>document.getElementById(id)
const rounded=(c,x,y,w,h,r,ink)=>{
  c.fillStyle=ink;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
const cityCentre={malmo:[12.9935,55.6062],stockholm:[18.0703,59.3277]}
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
      ll:project(c.geo,o.o),label:c.connections[key].name||cityNames[city]+' · Street end',selection:{city,key,kind:'extension'}})
    for(const [key,p] of Object.entries(c.pads))marks.infill.push({
      ll:project(c.geo,p),label:cityNames[city]+' · Outdoor site',selection:{city,key,kind:'infill'}})
  }
  const database=[
    ...Object.entries(cityCentre).map(([city,ll])=>({city,ll,label:cityNames[city]})),
    ...marks.extension.filter(m=>!m.label.endsWith('end')),
    ...compact(marks.interior.filter(m=>m.label!=='Malmö')),
    ...capitals.map(([,town,country,x,y])=>({label:town+' · '+country,ll:[x,y]})),
    ...places.map(([name,x,y,,country])=>({label:name+' · '+country,ll:[x,y]}))
  ].map(item=>({...item,terms:searchTerm(item.label)}))
  return {marks,
    find(input,live){
      const term=searchTerm(input)
      if(!term)return []
      const numeric=exactCoordinates(term)
      if(numeric)return [{label:'Coordinates · '+term,ll:numeric,exact:true}]
      const builds=live.filter(q=>!q.legacy&&searchTerm(q.name).includes(term)).map(item=>({label:item.name,ll:item.mark,place:item}))
      const hits=database.filter(o=>o.terms.includes(term)).sort((a,b)=>a.terms.indexOf(term)-b.terms.indexOf(term))
      // Keep the exact, eligible doorway or street end above a less
      // specific road midpoint. The latter can be hundreds of metres away.
      const exact=hits.filter(o=>o.terms===term)
      return compact([...builds,...exact,...regionalMatches(term),...hits]).slice(0,8)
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
function tag(c,x,y,label,bg='#153c37',fg='#ffffff'){
  c.font='650 12px system-ui';c.textAlign='center';c.textBaseline='middle'
  const w=Math.min(208,c.measureText(label).width+24)
  c.save()
  c.shadowColor='#172e3252';c.shadowBlur=10;c.shadowOffsetY=3
  rounded(c,x-w/2,y-14,w,28,8,bg)
  c.restore();c.fillStyle=fg;c.fillText(label,x,y,w-15)
}
function pin(c,x,y,color,picked=false){
  c.save()
  if(picked){c.fillStyle='#05847130';c.beginPath();c.arc(x,y,21,0,Math.PI*2);c.fill()}
  c.fillStyle=color;c.strokeStyle='#fff';c.lineWidth=picked?2.75:1.75
  c.beginPath();c.arc(x,y,picked?8:5.8,0,Math.PI*2);c.fill();c.stroke()
  if(picked){c.fillStyle='white';c.beginPath();c.arc(x,y,2.4,0,Math.PI*2);c.fill()}
  c.restore()
}
function country(c,earth,v){
  c.fillStyle='#c2dfeb';c.fillRect(0,0,v.w,v.h)
  const scale=v.metres
  for(const [,a,b,path] of earth.regions){
    if(scale<1800&&Math.abs(b-v.center[1])>42)continue
    for(const shift of [0,-360,360]){
      if(Math.abs(a+shift-v.x)>v.scale*v.w/2+180)continue
      shape(c,path.map(([u,z])=>v.project([u+shift,z],false)),'#f2f1e8','#c0cbc1',1)
    }
  }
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
function locationPin(c,x,y){
  c.save();c.translate(x,y)
  c.shadowColor='#05221855';c.shadowOffsetY=3;c.shadowBlur=6
  c.fillStyle='#b63821';c.strokeStyle='white';c.lineWidth=2.4
  c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-4,-5,-14,-14,-14,-22)
  c.arc(0,-22,14,Math.PI,Math.PI*2);c.bezierCurveTo(14,-14,4,-5,0,1)
  c.closePath();c.fill();c.stroke()
  c.shadowBlur=0;c.shadowOffsetY=0;c.fillStyle='white'
  c.beginPath();c.arc(0,-22,5,0,Math.PI*2);c.fill();c.restore()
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
  for(const [k,,,rings] of c.solids)add(k==='house'?'houses':k==='fixture'?'props':'water',rings[0])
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
function fallback(c,v,{earth}){
  const {w,h}=v
  if(v.metres>=72&&earth.regions.length){
    country(c,earth,v)
    return 'Natural Earth'
  }
  grid(c,v)
  const corners=[[0,0],[0,h],[w,h],[w,0]].map(p=>v.at(p))
  const region=regionalScene()
  if(region&&regionalLayer(c,v,region,true))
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
  const frame=raster.frame(v,invalidate,settled)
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
export function chart(canvas,model,pick){
  const c=canvas.getContext('2d'),contacts=new Map()
  let v,frame=0,down,handle,moved=false,visible=[],waitTiles=0
  function go(p,m){
    v.go([wrap(p[0]),p[1]],m);invalidate()
  }
  function fit(city){
    const area=model.atlas?.cities[city]
    if(!area)return go(cityCentre[city],6)
    const x=area.outline.map(p=>p[0]),z=area.outline.map(p=>p[1])
    go(project(area.geo,[(Math.max(...x)+Math.min(...x))/2,(Math.max(...z)+Math.min(...z))/2]),
      Math.max((Math.max(...x)-Math.min(...x))/v.w,(Math.max(...z)-Math.min(...z))/v.h)*1.24)
  }
  const showWorld=()=>go([8,26],Infinity)
  function size(){
    const {width:w,height:h}=canvas.getBoundingClientRect()
    if(!w||!h)return false
    const scale=Math.min(2,devicePixelRatio||1)
    v.size(w,h)
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
    c.setTransform(scale,0,0,scale,0,0)
    invalidate();return true
  }
  function invalidate(){if(!frame)frame=requestAnimationFrame(paint)}
  function paint(){
    frame=0
    if(!get('creatorMap').open)return
    const {atlas,lookup,context,mode,live,notices}=model
    const site=model.drag?null:model.site||model.proposal
    const point=model.drag||model.point
    const w=v.w,h=v.h
    c.lineJoin=c.lineCap='round'
    visible=[]
    const {source,status,failed,district}=referenceMap(c,v,model,invalidate,!contacts.size&&!waitTiles)
    if(get('atlasCoverage').textContent!==source)get('atlasCoverage').textContent=source
    get('atlasFallback').hidden=!status
    if(get('atlasStatus').textContent!==status)get('atlasStatus').textContent=status
    get('tileRetry').hidden=!failed
    for(const [k,a] of Object.entries(atlas.cities)){
      if(v.metres<65&&district&&district[0]!==k)continue
      if(v.metres>64){
        const [x,y]=v.project(a.geo[0])
        if(inside(x,y,w,h,4)){
          const label=cityNames[k]
          tag(c,x,y+(k==='stockholm'?-22:18),label)
          visible.push({x,y:y+(k==='stockholm'?-22:18),city:k,range:32})
        }
      }else border(c,a.outline.map(p=>project(a.geo,p)),v,'#16846712','#267868',2)
    }
    for(const r of notices){
      if(r.ring&&v.metres<20){c.setLineDash([5,4]);border(c,r.ring,v,'#d2674511','#bd552f',2);c.setLineDash([])}
    }
    const taken=[]
    for(const p of live){
      const [x,y]=v.project(p.mark)
      if(!inside(x,y,w,h,52))continue
      if(v.metres<8)border(c,p.ring,v,'#6a519e22','#68518d',1.8)
      if(p.legacy)continue
      const title=p.name+(p.detail==='approximate'?' · Approx.':'')
      if(taken.some(([u,z])=>Math.abs(u-x)<36&&Math.abs(y-z)<32))continue
      pin(c,x,y,'#67558b')
      if(v.metres<4&&!taken.some(([u,z])=>Math.abs(u-x)<174&&Math.abs(y-z)<68))
        tag(c,x,y-24,title,'#51416e')
      taken.push([x,y]);visible.push({x,y,place:p,range:18})
    }
    const kinds=['extension']
    if(district&&v.metres<1.15)kinds.push('interior','infill')
    if(!site&&v.metres<58)for(const kind of kinds){
      const occupied=new Set(live.filter(q=>q.kind===kind).map(q=>keyOf(q.selection)))
      const cells=new Set()
      for(const row of lookup.marks[kind]){
        const [x,y]=v.project(row.ll)
        if(!inside(x,y,w,h,4)||occupied.has(keyOf(row.selection)))continue
        const cell=Math.floor(x/22)+'_'+Math.floor(y/22)
        if(cells.has(cell)&&v.metres>.35)continue
        cells.add(cell)
        if(kind==='extension'){
          const q=siteFor(atlas,row.selection)
          if(live.some(p=>intersectsPlace(p,q)))continue
          if(v.metres<3)border(c,q.ring,v,'#11705820','#117058',1.2)
        }
        pin(c,x,y,kind==='interior'?'#ae542a':kind==='extension'?'#007463':'#5480a4')
        visible.push({x,y,row,range:kind==='extension'?15:10})
      }
    }
    if(site){
      const [x,y]=v.project(site.mark)
      const house=buildingOf(site,context)
      if(house)border(c,house.map(p=>project(atlas.cities[site.city].geo,p)),v,'#e8aa5238','#ae542a',2)
      border(c,site.ring,v,'#11987932','#006e5c',2.4)
      if(!point||site.kind!=='area'){
        pin(c,x,y,'#005442',true)
        if(inside(x,y,w,h,-20))tag(c,Math.min(w-92,Math.max(92,x)),y<66?y+42:y-41,model.name||site.label)
      }
      if(site.joins.length&&v.metres<2){
        const edge=[site.ring[3],site.ring[2]].map(q=>v.project(q))
        shape(c,edge,null,'#fff',8,true)
        shape(c,edge,null,'#bb531c',4,true)
        for(const j of site.source){
          const [u,z]=v.project(j.lonLat)
          pin(c,u,z,'#c14e14')
        }
      }
    }
    if(point){
      proposedPin(c,v,point,model.size,!!site)
      if(model.drag)get('pinCoords').textContent=coord(point)
    }
    const unit=10**Math.floor(Math.log10(v.metres*75))
    const metric=unit*([5,2,1].find(n=>unit*n<=v.metres*75)||1)
    get('atlasScale').textContent=metric>=1000?metric/1000+' km':metric+' m'
    get('atlasScale').style.width=metric/v.metres+'px'
    get('atlasCoords').textContent=coord(v.center)
  }
  const loc=e=>{const q=canvas.getBoundingClientRect();return [e.clientX-q.left,e.clientY-q.top]}
  const midpoint=()=>{
    const [a,b]=contacts.values()
    return b?[[(a[0]+b[0])/2,(a[1]+b[1])/2],Math.max(10,Math.hypot(a[0]-b[0],a[1]-b[1]))]:[a,0]
  }
  function select([x,y]){
    let best,d=Infinity
    for(const q of visible){
      const distance=Math.hypot(q.x-x,q.y-y)
      if(distance<=q.range&&distance<d){best=q;d=distance}
    }
    const [lon,lat]=v.at([x,y])
    if(best?.city){fit(best.city);return}
    pick({ll:[wrap(lon),lat],metres:v.metres,place:best?.place,row:best?.row})
  }
  const inputNames=['onpointerdown','onpointermove','onpointerup','onpointercancel','onlostpointercapture','onwheel','onkeydown']
  const handlers=()=>Object.fromEntries(inputNames.map(k=>[k,canvas[k]]))
  const walkLabel=canvas.getAttribute('aria-label')
  let walkHandlers=null
  function mount(view){
    v=view||new Viewport(640,480,cityCentre.malmo,5)
    if(!walkHandlers)walkHandlers=handlers()
    get('atlasMap').append(canvas)
    canvas.tabIndex=0
    canvas.setAttribute('aria-label','Tap to place a pin. Drag the pin to adjust or drag the map to pan. Pinch or scroll to zoom. Use arrows and Enter to place.')
    canvas.onpointerdown=e=>{
      if(e.button!==0)return
      const p=loc(e)
      canvas.setPointerCapture(e.pointerId)
      if(!contacts.size){
        down=p;moved=false;handle=null
        if(model.point){
          const [x,y]=v.project(model.point),dx=p[0]-x,dy=p[1]-y
          if(Math.hypot(dx,dy+15)<28||Math.hypot(dx,dy)<16)handle=[dx,dy]
        }
      }else{
        moved=true;handle=null;model.drag=null
        if(model.point)get('pinCoords').textContent=coord(model.point)
      }
      contacts.set(e.pointerId,p)
    }
    canvas.onpointermove=e=>{
      if(!contacts.has(e.pointerId))return
      const [before,d]=midpoint(),p=loc(e)
      contacts.set(e.pointerId,p)
      if(!moved&&Math.hypot(p[0]-down[0],p[1]-down[1])<5)return
      moved=true
      if(handle){
        const [lon,lat]=v.at([p[0]-handle[0],p[1]-handle[1]])
        model.drag=[wrap(lon),Math.max(-85.05,Math.min(85.05,lat))]
        invalidate();return
      }
      const [after,r]=midpoint()
      v.move(d?d/r:1,after,before)
      invalidate()
    }
    canvas.onpointerup=e=>{
      if(!contacts.delete(e.pointerId))return
      if(!contacts.size){
        if(handle&&model.drag)pick({ll:model.drag,metres:v.metres,drag:true})
        else if(!moved&&!handle)select(loc(e))
        handle=null;model.drag=null;invalidate()
      }
    }
    canvas.onlostpointercapture=canvas.onpointercancel=e=>{
      if(!contacts.delete(e.pointerId))return
      handle=null;model.drag=null;moved=true
      if(model.point)get('pinCoords').textContent=coord(model.point)
      invalidate()
    }
    canvas.onwheel=e=>{e.preventDefault()
      clearTimeout(waitTiles);waitTiles=setTimeout(()=>{waitTiles=0;invalidate()},180)
      v.move(Math.exp(Math.max(-.8,Math.min(.8,e.deltaY*.0025))),loc(e));invalidate()}
    canvas.onkeydown=e=>{
      if(e.code==='Enter'||e.code==='Space'){e.preventDefault();select(v.mid);return}
      const d={ArrowLeft:[72,0],ArrowRight:[-72,0],ArrowUp:[0,72],ArrowDown:[0,-72]}[e.code]
      if(d){e.preventDefault();v.move(1,v.mid,[v.mid[0]-d[0],v.mid[1]-d[1]]);invalidate()}
    }
    size()
  }
  function unmount(){
    if(!walkHandlers)return
    contacts.clear();handle=model.drag=down=null;visible=[]
    clearTimeout(waitTiles);waitTiles=0
    Object.assign(canvas,walkHandlers);walkHandlers=null
    canvas.removeAttribute('tabindex');canvas.setAttribute('aria-label',walkLabel)
    get('picker').prepend(canvas)
  }
  const resize=new ResizeObserver(()=>{if(get('creatorMap').open)size()})
  resize.observe(canvas)
  get('tileRetry').onclick=raster.retry
  return {mount,unmount,size,fit,showWorld,go,invalidate,get center(){return v.center},get metres(){return v.metres},
    frame(ll,span){go(ll,Math.min(2,span/Math.max(90,Math.min(v.w-105,v.h-190,280))))},
    pickCenter:()=>select(v.mid),zoom:k=>{v.move(k);invalidate()}}
}

export function proposedPin(c,v,point,size,chosen=false){
  const [x,y]=v.project(point)
  if(!chosen){
    c.setLineDash([7,4])
    border(c,pinRing(point,size),v,'#07876d20','#006654',2.4)
    c.setLineDash([])
  }
  locationPin(c,x,y)
}
