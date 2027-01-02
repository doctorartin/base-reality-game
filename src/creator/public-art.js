// Immutable native works have site-bound asset handles. The offline verifier,
// game and publication path all derive the one legal transform from the site.
// This catalogue has no effect on geographic partitioning, claims or routes.
export const square=[541.316,1907.844,-.33] // east, south, angle in the Malmö survey
const [east,south,bearing]=square
export const labourId='br/arbetets-ara@1'
export const labourBase=[6.346,4.438]
export const works=[{
  mesh:labourId,name:'Arbetets ära',place:'Möllevångstorget, Malmö',
  center:[12.99891+east/63000,55.60888-south/111320],
  heading:bearing-Math.PI/2,
  size:[...labourBase,6.15,20700,120],
  source:'https://malmo.se/Uppleva-och-gora/Arkitektur-och-kulturarv/Malmos-historia/Platser-och-byggnader/Malmos-torg/Mollevangstorget.html',
  notes:'Axel Ebbe, 1931. Bronze figures carry a rough granite boulder with a city skyline in relief. Original game model based on public views. Estimated dimensions and orientation.'
}]
export const artworks=Object.fromEntries(works.map(q=>[q.mesh,q.size]))
const rounded=n=>Math.round(n*1000)/1000

// Unrotated metre frames only. Rotated city extensions and private rooms
// retain their original scenery. A district's chunks are ordinary areas.
export function inArea(site,q,margin=0){
  if(site.kind!=='area'||!site.geo)return
  const [[lon,lat],[e,n],[w,s]]=site.geo
  if(n!==lat||w!==lon||!(e>lon&&lat>s))return
  const x=rounded((q.center[0]-lon)/(e-lon)),z=rounded((q.center[1]-lat)/(s-lat))
  const [l,t,r,b]=site.bounds
  if(x<l-margin||x>r+margin||z<t-margin||z>b+margin)return
  return {mesh:q.mesh,x,z,turn:rounded(q.heading*180/Math.PI)}
}
export function originalPlacement(site,o){
  const q=works.find(q=>q.mesh===o.mesh),p=q&&inArea(site,q)
  return !!p&&o.x===p.x&&o.z===p.z&&o.turn===p.turn
}
