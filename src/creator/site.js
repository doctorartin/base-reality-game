// Public site contract. Use the same signed outline, frames and connection
// identifiers in the picker, local check, live claim and game. No user frames.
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
  return geoOverlap(a.ring,b.ring)
}
const frame=[[0,0],[1,0],[0,1]]
const standalone=[[18000,18000],[18001,18000],[18000,18001]]
const geoFrame=(lon,lat)=>[[lon,lat],[lon+1/(111320*Math.cos(lat*Math.PI/180)),lat],[lon,lat-1/111320]]
function axes(o,[x,z]){return [o,[o[0]+x,o[1]+z],[o[0]-z,o[1]+x]]}
export const permittedSize=[36,60,96,120]
const exact=(sel,keys)=>{
  if(Object.keys(sel).sort().join(' ')!==keys)fail('Use the selection saved in site.json, including the original keys.')
}
export const selectionKey=s=>s.kind==='area'?[s.kind,s.lon,s.lat,s.size].join(':'):[s.kind,s.city,s.key].join(':')
export function siteFor(atlas,selection){
  if(!selection||typeof selection!=='object'||Array.isArray(selection))fail('Choose a place on the map first.')
  const {kind,key,city,lon,lat,size}=selection
  let cityFrame=frame,game=frame,geo,bounds,label,entry,spawn,joins=[],source=[],reserve=[],mark
  if(kind==='area'){
    exact(selection,'kind lat lon size')
    if(!Number.isFinite(lon)||!Number.isFinite(lat)||lon< -180||lon>180||Math.abs(lat)>89.95||!permittedSize.includes(size))
      fail('Use a valid map point and a supported site size.')
    const h=size/2
    geo=geoFrame(lon,lat);game=standalone;bounds=[-h,-h,h,h];spawn=[0,h-4,0]
    label='New area'
  }else{
    exact(selection,'city key kind')
    if(typeof city!=='string'||!Object.hasOwn(atlas.cities,city)||typeof key!=='string'||key.length>100)fail('Unknown city or entry.')
    const c=atlas.cities[city]
    if(kind==='extension'){
      if(!Object.hasOwn(c.extensions,key))fail('This connection has no safe continuation. Choose a marked street end.')
      const {half,o,right,links}=c.extensions[key]
      cityFrame=axes(o,right);bounds=[-half,-48,half,0]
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
      cityFrame=axes([e,s],[1,0]);bounds=[-4,-3,4,3]
      label=name
      entry={slot:key,label:name,x,z,nx,nz,width,height,lip,sill}
      spawn=[0,.42,0]
      // Existing lobby, central aisle, entrance, stairs and lift. Areas in
      // local XZ are excluded even if the package claims they are empty.
      reserve=[[-1.02,-.75,1.02,3,'entry aisle'],[-2.41,-3,-.25,-.40,'stairs'],
        [.05,-3,2.66,-1.84,'lift'],[-1.81,-2.16,1.89,-.34,'landing']]
    }else fail('Choose an area, street, open space or interior.')
    if(!entry)game=cityFrame.map(p=>project(c.game,p))
    geo=cityFrame.map(p=>project(c.geo,p))
  }
  const [l,t,r,b]=bounds
  const ring=[[l,t],[r,t],[r,b],[l,b]].map(p=>project(geo,p).map((n,i)=>precision(i?n:wrap(n))))
  if(kind==='area'){
    const a=ring.map(p=>delta(geo[0],p))
    for(const c of Object.values(atlas.cities)){
      if(mDist(c.geo[0],geo[0])>5500)continue
      const visited=c.outline.map(p=>delta(geo[0],project(c.geo,p)))
      if(overlaps(a,visited,1.25))fail('Inside the playable map. Use an empty space, doorway or a marked street end.')
    }
  }
  mark=project(geo,[(l+r)/2,(t+b)/2]).map((n,i)=>precision(i?n:wrap(n)))
  return {selection,kind,city,key,label,bounds,spawn,entry,joins,source,reserve,ring,geo,mark,cityFrame,game,pin:atlas.pin}
}
export function contractOf(site){
  return JSON.stringify([site.selection.kind,selectionKey(site.selection),site.ring,site.joins,site.entry])
}
export const briefSite=s=>({kind:s.kind,city:s.city,key:s.key,ring:s.ring})
