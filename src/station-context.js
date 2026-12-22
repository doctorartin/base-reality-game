// Intersections of the eligible main and rail-hall polygons with the two
// authored scenic panels. Coordinates are district-local metres.
const cards = [
  {axis:'X', plane:-86, along:'Z', start:-85, end:-7, low:0, high:20, cut:[-73,-55]},
  {axis:'Z', plane:-88, along:'X', start:-16, end:70, low:-.1, high:19.9, cut:[-16,31.344262295082]},
]
const near=(a,b)=>Math.abs(a-b)<.0001

function matches(mesh,card){
  const pos=mesh.geometry?.attributes.position
  if(!mesh.isMesh || !mesh.material?.isMeshBasicMaterial || mesh.material.alphaTest!==.4 ||
     !mesh.material.map || pos?.count!==4) return false
  const corners=new Set()
  for(let i=0;i<4;i++){
    const along=pos['get'+card.along](i), y=pos.getY(i)
    if(!near(pos['get'+card.axis](i),card.plane) ||
       !(near(along,card.start)||near(along,card.end)) ||
       !(near(y,card.low)||near(y,card.high)))return false
    corners.add(Number(near(along,card.end))+2*Number(near(y,card.high)))
  }
  return corners.size===4
}

export function attachStationContext(block){
  const found=cards.map(card=>block.children.filter(mesh=>matches(mesh,card)))
  if(found.some(matches=>matches.length!==1))return false
  for(let i=0;i<cards.length;i++){
    const mesh=found[i][0], card=cards[i]
    if(mesh.userData.stationBackdrop)continue
    // Retain original proxy vertices/indices for the transactional street
    // swap, but move the two planes out of the pickup court and the hall.
    if(card.axis==='X')mesh.position.x=-69
    else mesh.position.z=-43
    const material=mesh.material.clone()
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying float stationAlong;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nstationAlong=position.'+card.along.toLowerCase()+';')
      shader.fragmentShader='varying float stationAlong;\n'+shader.fragmentShader.replace(
        '#include <alphatest_fragment>', '#include <alphatest_fragment>\nif(stationAlong >= '+card.cut[0].toFixed(8)+
        ' && stationAlong <= '+card.cut[1].toFixed(8)+') discard;')
    }
    material.customProgramCacheKey=()=>'station-background-'+card.axis
    mesh.material=material
    mesh.userData.stationBackdrop=true
    if(block.userData.connected)mesh.visible=false
  }
  return true
}
