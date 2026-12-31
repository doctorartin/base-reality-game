// Pure geographic admission shared by the Worker, checked browser batches
// and regional client. The inverse of places.ll uses east/south metres.
// The field's collision mask still decides land, water and obstructions.
export const coverage=[-5840,-1360,2800,6160]
export function regionalFootprint(meta){
  if(!meta||meta.kind!=='area'||meta.study||meta.legacy||meta.selection?.kind!=='area'||
    !meta.mark||!Array.isArray(meta.ring)||meta.ring.length<3||meta.ring.length>512)return false
  const [l,t,r,b]=coverage
  return meta.ring.every(([lon,lat])=>{
    const e=(lon-12.99891)*63000,s=(55.60888-lat)*111320
    return e>=l&&e<=r&&s>=t&&s<=b
  })
}
