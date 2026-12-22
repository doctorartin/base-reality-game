import {crossings} from './crossings.js'
import {norrbro} from './norrbro.js'
import {shoppingStreet} from './drottninggatan.js'
import {frontageDetail} from './frontages.js'
import {lineSeven} from './sparvag.js'
import {chart} from './cartography.js'
import {publicSpace} from './public-space.js'
import {historic} from './historic.js'
import {vasastan} from './vasastan.js'
import {ostermalm} from './ostermalm.js'
import {waterfront} from './waterfront.js'
import {landmarks} from './landmarks.js'
import * as T from 'three'
import packed from './district.gz'
import {cut,decode,navigation} from './streets.js'
import {S} from './places.js'
import {surfaces} from './surfaces.js'
import {centralSquare} from './plattan.js'
import {cityFront} from './city-front.js'
import {district,paving} from './district.js'

let tiles
export function getMap(){
  return tiles??=(async()=>{
    const read=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
    const data=decode(await new Response(read).json())
    return {data,map:chart(data)}
  })()
}

export async function makeStockholm(skyMap,observe){
  const {data,map}=await getMap()
  const group=new T.Group()
  group.name='Stockholm · Norrmalm'
  group.position.set(S,0,S)
  const mats=surfaces(skyMap,cut)
  const nav=navigation(data,observe?(poly,lo,h)=>{
    mats.contact(poly,lo,h)
    observe(poly,lo,h)
  }:mats.contact)
  paving(group,mats,data)
  centralSquare(group,mats,nav)
  cityFront(group,mats,nav)
  landmarks(group,mats,nav)
  waterfront(group,mats,nav,data)
  norrbro(group,mats,nav)
  crossings(group,mats,nav)
  ostermalm(group,mats,nav)
  vasastan(group,mats,nav)
  historic(group,mats,nav,data)
  frontageDetail(group,mats)
  shoppingStreet(group,mats,nav)
  const objects=publicSpace(group,mats,nav,data)
  const tram=lineSeven(group,mats,data)
  district(group,mats,data)
  mats.seal(objects)
  const indexed=[]
  for(const mesh of group.children){
    if(!mesh.geometry)continue
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
    const {center,radius}=mesh.geometry.boundingSphere
    indexed.push({mesh,x:center.x,z:center.z,max:(radius+(mesh.userData.range||630))**2})
  }
  group.updateMatrixWorld(true)
  function tick(x,z,dt,player,fixed){
    tram?.tick(x,z,dt,player,fixed)
    mats.clock.value+=dt
    for(const node of indexed)node.mesh.visible=(node.x-x)**2+(node.z-z)**2<node.max
  }
  return {group,mats,nav,data,map,tick,objects,tram}
}
