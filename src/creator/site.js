// Public site contract. Use the same signed outline, frames and connection
// identifiers in the picker, local check, live claim and game. No user frames.
import {areaOf,edgeDistance,roomEnvelope} from './contract.js'
import {geographic,decodeGeographic,interiorsOverlap,metreAt,worldLon} from './geo-ring.js'
export const cityNames={malmo:'Malmö',stockholm:'Stockholm'}
export const modes={area:'New area',extension:'Street extension',infill:'Outdoor addition',interior:'Interior'}
export const groupOf=site=>site.kind==='interior'?'interior':'area'
export const precision=n=>+n.toFixed(7)
export const wrap=lon=>((lon+180)%360+360)%360-180
const fail=message=>{throw Error(message)}
export function project([o,u,v],[a,b]){
  return [o[0]+(u[0]-o[0])*a+(v[0]-o[0])*b,o[1]+(u[1]-o[1])*a+(v[1]-o[1])*b]
}
export function local([o,u,v],[a,b]){
  const x=a-o[0],z=b-o[1],xx=u[0]-o[0],xz=u[1]-o[1],zx=v[0]-o[0],zz=v[1]-o[1]
  return [(x*zz-z*zx)/(xx*zz-zx*xz),(z*xx-x*xz)/(xx*zz-zx*xz)]
}
export function delta(origin,q){
  return [wrap(q[0]-origin[0])*111320*Math.cos(origin[1]*Math.PI/180),(origin[1]-q[1])*111320]
}
export const mDist=(a,b)=>Math.hypot(...delta(a,b))
export const atCity=(a,ll)=>Object.keys(a.cities).find(k=>{
  const c=a.cities[k]
  return mDist(c.geo[0],ll)<4800&&contains(c.outline,local(c.geo,ll))
})
export function contains(r,[x,z]){
  let hit=false
  for(let i=0,j=r.length-1;i<r.length;j=i++){
    const [a,b]=r[j],[c,d]=r[i]
    if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))hit=!hit
  }
  return hit
}
const dist2=(p,a,b)=>{
  const u=b[0]-a[0],v=b[1]-a[1],x=p[0]-a[0],z=p[1]-a[1]
  const f=Math.min(1,Math.max(0,(x*u+z*v)/(u*u+v*v||1)))
  return (x-f*u)**2+(z-f*v)**2
}
const side=(p,a,b)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
// Both directions, including containment, edge-to-edge crosses, collinear
// contacts, concave outlines and a clearance for player shoulders.
export function overlaps(a,b,margin=.52){
  if(contains(a,b[0])||contains(b,a[0]))return true
  const gap=margin*margin
  for(let i=0;i<a.length;i++){
    const p=a[i],q=a[(i+1)%a.length]
    for(let k=0;k<b.length;k++){
      const r=b[k],s=b[(k+1)%b.length]
      if(dist2(p,r,s)<=gap||dist2(r,p,q)<=gap||
         side(p,r,s)*side(q,r,s)<0&&side(r,p,q)*side(s,p,q)<0)return true
    }
  }
  return false
}
export function geoOverlap(a,b){
  if(!a?.length||!b?.length)return false
  // Unwrap each complete ring around its first point. Unwrapping individual
  // vertices around the other area would turn a footprint half a world away
  // into a strip that falsely blocks a site at the opposite meridian.
  const k=111320*Math.cos(a[0][1]*Math.PI/180)
  function projectRing(ring){
    const x=wrap(ring[0][0]-a[0][0])
    return ring.map(p=>[(x+wrap(p[0]-ring[0][0]))*k,(a[0][1]-p[1])*111320])
  }
  return overlaps(projectRing(a),projectRing(b))
}
export function intersectsPlace(a,b){
  if(a.kind==='interior'||b.kind==='interior')
    return a.kind===b.kind&&a.city===b.city&&a.key===b.key
  if(a.units||b.units||geographic(a.selection)||geographic(b.selection))
    return interiorsOverlap(a.ring,b.ring)
  return geoOverlap(a.ring,b.ring)
}
const frame=[[0,0],[1,0],[0,1]]
const standalone=[[18000,18000],[18001,18000],[18000,18001]]
const geoFrame=(lon,lat)=>[[lon,lat],[lon+1/metreAt(lat),lat],[lon,lat-1/111320]]
// Fetch nearby geometry before a boundary exists. This reference frame is
// never a selection and cannot be submitted to the kit or publication API.
export function surveyFrame([lon,lat]){
  // Keep the entire query neighbourhood, even when a large first-row
  // building or an adjacent section extends beyond the initial block.
  const size=900
  return {kind:'area',mark:[lon,lat],geo:geoFrame(lon,lat),bounds:[-450,-450,450,450],selection:{size}}
}
function axes(o,[x,z]){return [o,[o[0]+x,o[1]+z],[o[0]-z,o[1]+x]]}
export const permittedSize=[36,60,96,120]
const exact=(sel,keys)=>{
  if(Object.keys(sel).sort().join(' ')!==keys)fail('Use the selection saved in site.json, including the original keys.')
}
// Optional compact polygon. Integer decimetres make every device, ZIP
// checker and publish transaction agree on the exact selected boundary.
export function blockSelection([lon,lat],points){
  let units=points.map(p=>p.map(x=>Math.round(x*10)))
  if(areaOf(units)<0)units.reverse()
  const start=units.reduce((i,p,j)=>p[0]<units[i][0]||p[0]===units[i][0]&&p[1]<units[i][1]?j:i,0)
  units=units.slice(start).concat(units.slice(0,start))
  const size=2*Math.ceil(Math.max(...units.flat().map(Math.abs))/10)
  return {kind:'area',lon:precision(wrap(lon)),lat:precision(lat),size,block:units.join(';')}
}
// Limits bound validation work, never the default size of a chosen block.
export const blockLimits={extent:450,area:180000,vertices:512}
function decodeBlock(sel){
  const fault=()=>fail('Choose a smaller, connected street block without gaps or crossings.')
  const {block,size,lon,lat}=sel
  // Rotating the same survey into seam axes can increase an axis span
  // up to its diagonal. The playable surface and vertex caps do not grow.
  const extent=sel.kind==='extension'?Math.ceil(Math.SQRT2*blockLimits.extent)+34:blockLimits.extent
  if(typeof block!=='string'||block.length>6144||!/^-?\d{1,4},-?\d{1,4}(;-?\d{1,4},-?\d{1,4}){2,511}$/.test(block)||!Number.isInteger(size)||size>2*extent)fault()
  const ring=block.split(';').map(s=>s.split(',').map(n=>Number(n)/10))
  if(ring.flat().some(v=>!Number.isFinite(v)||Math.abs(v)>extent))fault()
  const exact=blockSelection([lon,lat],ring),area=areaOf(ring)
  if(exact.size!==size||exact.block!==block||area<90||area>blockLimits.area||edgeDistance(ring,0,0)<-.08)fault()
  const n=ring.length
  for(let i=0;i<n;i++){
    const p=ring[i],q=ring[(i+1)%n]
    if(Math.hypot(q[0]-p[0],q[1]-p[1])<.099)fault()
    for(let j=0;j<n;j++){
      if(j===i||j===(i+n-1)%n)continue
      const u=ring[j],v=ring[(j+1)%n]
      if(dist2(p,u,v)<.0064||side(p,u,v)*side(q,u,v)<0&&side(u,p,q)*side(v,p,q)<0)fault()
    }
  }
  if(sel.kind==='extension')return {outline:ring}
  // Prefer a south-facing approach near the pin, with a safe fallback
  // inside asymmetric / L-shaped footprints. Street lanes refine it later.
  let spawn,score=-Infinity
  const h=size/2
  for(let j=0;j<21;j++)for(let i=0;i<21;i++){
    const x=Math.round(h*(i-10))/10,z=Math.round(h*(10-j))/10
    const d=edgeDistance(ring,x,z),s=Math.min(d,4)-Math.hypot(x,z)*.042+z*.035
    if(d>=2&&s>score){score=s;spawn=[x,z,0]}
  }
  if(!spawn){
    // Long asymmetric sites can have a much smaller centre than their
    // extent suggests. Look near the pin without moving the pin itself.
    for(let d=0;!spawn&&d<25;d+=2)for(let k=0;k<16;k++){
      const x=Math.round(d*Math.cos(k*Math.PI/8)),z=Math.round(d*Math.sin(k*Math.PI/8))
      if(edgeDistance(ring,x,z)>=2){spawn=[x,z,0];break}
    }
  }
  if(!spawn)fault()
  return {outline:ring,spawn}
}
export const selectionKey=s=>s.kind==='area'?[s.kind,s.lon,s.lat,s.size,...(s.block?[s.block]:[])].join(':'):
  [s.kind,s.city,s.key,...(s.depth?[s.depth]:s.block?[s.block]:[])].join(':')
// The site may grow into a measured polygon beyond the protected
// approach. The registry alone supplies its origin, bearing and width.
export function extensionSelection({city,key},ring){
  const {size,block}=blockSelection([0,0],ring)
  return {kind:'extension',city,key,size,block}
}
// A new + is only a single unbuilt point outside the surveyed mouth.
// Pixel scale never changes the point. Keep edgePin for old signed ZIPs.
export function streetMouth(city,key){
  const {o,right}=city.extensions[key]
  return project(city.geo,[o[0]+right[1]*3,o[1]-right[0]*3])
}
export const edgePin=site=>project(site.geo,[0,-34]).map((v,i)=>precision(i?v:wrap(v)))
function extensionOutline(c,cityFrame,half,selection){
  const fault=()=>fail('This block cannot meet the protected street end. Try another +.')
  const {outline:r}=decodeBlock({...selection,lon:0,lat:0})
  const n=r.length,i=r.findIndex(([x,z])=>x===half&&!z)
  // The only city-side edge must be the complete approved mouth.
  if(i<0||r[(i+1)%n][0]!==-half||r[(i+1)%n][1]||
    r[(i+n-1)%n][0]!==half||r[(i+2)%n][0]!==-half||
    r.some((p,k)=>p[1]>-8.5&&k!==i&&k!==(i+1)%n)||
    areaOf(r)<1650||edgeDistance(r,0,-34)<-.01)fault()
  const exposed=r.map(([x,z])=>project(cityFrame,[x,Math.min(-.12,z)]))
  if(overlaps(exposed,c.outline,.045))fault()
  return r
}
export function siteFor(atlas,selection){
  if(!selection||typeof selection!=='object'||Array.isArray(selection))fail('Choose a place on the map first.')
  const {kind,key,city,lon,lat,size}=selection
  let outline,cityFrame=frame,game=frame,geo,bounds,label,entry,spawn,joins=[],source=[],reserve=[],mark
  let frozen,units
  if(kind==='area'){
    const custom=Object.hasOwn(selection,'block')
    exact(selection,custom?'block kind lat lon size':'kind lat lon size')
    if(!Number.isFinite(lon)||!Number.isFinite(lat)||lon< -180||lon>180||Math.abs(lat)>(geographic(selection)?90:89.95)||!custom&&!permittedSize.includes(size))
      fail('Use a valid map point and a supported site size.')
    const h=size/2
    geo=geoFrame(lon,lat);game=standalone;bounds=[-h,-h,h,h];spawn=[0,h-4,0]
    if(geographic(selection))({outline,spawn,units,ring:frozen}=decodeGeographic(selection,geo))
    else if(custom)({outline,spawn}=decodeBlock(selection))
    label='New area'
  }else{
    // Retain already-issued rectangular sites and existing links.
    const connected=kind==='extension'&&Object.hasOwn(selection,'block')
    exact(selection,connected?'block city key kind size':kind==='extension'&&selection.depth===24?'city depth key kind':'city key kind')
    if(typeof city!=='string'||!Object.hasOwn(atlas.cities,city)||typeof key!=='string'||key.length>100)fail('Unknown city or entry.')
    const c=atlas.cities[city]
    if(kind==='extension'){
      if(!Object.hasOwn(c.extensions,key))fail('This connection has no safe continuation. Choose a marked street end.')
      const {half,o,right,links}=c.extensions[key]
      cityFrame=axes(o,right);bounds=[-half,-(selection.depth||48),half,0]
      if(connected){
        outline=extensionOutline(c,cityFrame,half,selection)
        bounds=[-size/2,Math.min(...outline.map(p=>p[1])),size/2,0]
      }
      spawn=[0,-3.3,0]
      label=c.connections[key].name||cityNames[city]+' street'
      for(const [index,x,u,v] of links){
        const j=c.connections[index]
        if(j.status!=='open')fail('The street end has closed. Select a different join.')
        joins.push({id:city+'.'+index,kind:j.kind,x,z:0,dx:u,dz:v,width:j.width,level:j.y,grade:j.grade})
        source.push(j)
      }
    }else if(kind==='infill'){
      if(!Object.hasOwn(c.pads,key))fail('Choose a surveyed, empty outdoor space.')
      cityFrame=axes(c.pads[key],[1,0]);bounds=[-4,-4,4,4]
      spawn=[0,2.4,0]
      label=cityNames[city]+' · Open space'
    }else if(kind==='interior'){
      if(!Object.hasOwn(c.doors,key))fail('Choose a mapped, eligible doorway.')
      const [name,e,s,x,z,nx,nz,width,height,lip,sill]=c.doors[key]
      cityFrame=axes([e,s],[1,0])
      label=name
      entry={slot:key,label:name,x,z,nx,nz,width,height,lip,sill}
      ;({bounds,spawn,reserve}=roomEnvelope())
    }else fail('Choose an area, street, open space or interior.')
    if(!entry)game=cityFrame.map(p=>project(c.game,p))
    geo=cityFrame.map(p=>project(c.geo,p))
  }
  const [l,t,r,b]=bounds
  const ring=frozen||(outline||[[l,t],[r,t],[r,b],[l,b]]).map(p=>project(geo,p).map((n,i)=>precision(i?n:wrap(n))))
  if(kind==='area'){
    const a=ring.map(p=>delta(geo[0],p))
    for(const c of Object.values(atlas.cities)){
      if(mDist(c.geo[0],geo[0])>5500)continue
      const visited=c.outline.map(p=>delta(geo[0],project(c.geo,p)))
      if(units?interiorsOverlap(ring,c.outline.map(p=>project(c.geo,p))):overlaps(a,visited,1.25))
        fail('Inside the playable map. Choose a building or a marked street end.')
    }
  }
  mark=kind==='extension'&&outline?edgePin({geo}):project(geo,[(l+r)/2,(t+b)/2]).map((n,i)=>precision(i?n:wrap(n)))
  if(units)mark=project(geo,spawn).map((n,i)=>i?n:worldLon(n))
  return {selection,kind,city,key,label,...(outline?{outline}:{}),...(units?{units}:{}),bounds,spawn,entry,joins,source,reserve,ring,geo,mark,cityFrame,game,pin:atlas.pin}
}
export function contractOf(site){
  return JSON.stringify([site.selection.kind,selectionKey(site.selection),site.ring,site.joins,site.entry])
}
export const briefSite=s=>({kind:s.kind,city:s.city,key:s.key,ring:s.ring,...(s.units?{units:s.units}:{})})
