// The survey and the four arrow directions stay in east/south axes.
// Only the final ring and kit vectors rotate into the approved seam axes.
import {extensionSelection,local,project,surveyFrame,edgePin} from './site.js'
import {areaOf,edgeDistance} from './contract.js'
import {rectLoop,bounds2} from './contours.js'
import {buffer,edges,intersect,normalize,relation,subtract,unite} from './block-geometry.js'
import {intact} from './frontage.js'

export function connectedFrame(mouth){
  const half=mouth.bounds[2],pin=edgePin(mouth),from=surveyFrame(pin).geo
  const rotate=p=>local(mouth.geo,project(from,p)).map(v=>Math.round(v*1000)/1000)
  const here=points=>points.map(rotate)
  let lots
  function select(result,net){
    const fail=reason=>{throw Error('This street end '+reason+'. Try another marked connection.')}
    const patch=intersect(here(result.ring),rectLoop([-1100,-1100,1100,-9]))
      .find(r=>edgeDistance(r,0,-34)>=-.1)
    if(!patch)fail('has no full block')
    lots??=net.lots.map(q=>{
      const ring=here(q.ring)
      return {ring,edges:edges(ring),box:bounds2(ring),index:q.index}
    })
    // The full first eight metres are immutable. Never cut a roof that
    // straddles the city boundary or build over an existing approach.
    const avoid=lots.filter(l=>l.box[3]>-9.25&&l.box[1]<-8.9&&relation(patch,l,.3))
    const resultParts=avoid.length?subtract([patch],buffer(avoid.map(q=>q.ring),.45)):[patch]
    const main=resultParts.find(r=>edgeDistance(r,0,-34)>=-.1)
    if(!main)fail('has no room beyond the protected approach')
    const joined=unite([main,rectLoop([-half,-35,half,0])])
    if(joined.length!==1)fail('is not connected to the nearest block')
    const outline=normalize(joined[0],.07)
    if(areaOf(outline)<1650)return {short:true}
    if(outline.length<4||!intact(outline,lots))fail('would cut through a building')
    const inside=lots.filter(l=>relation(outline,l)===2).map(l=>l.index)
    return {selection:extensionSelection(mouth,outline),inside}
  }
  function survey(map,installed){
    const vectors=map.vectors.map(q=>({...q,points:q.points?here(q.points):q.lonLat.map(p=>local(mouth.geo,p)),
      ...(q.holes?{holes:q.holes.map(here)}:{})}))
    return {...map,vectors,installed,frame:'Vectors in site metres. X lies along the connection, negative Z points outward. Use site.geo for WGS84. installed uses city metres, convert with site.cityFrame. Preserve its entire approach.'}
  }
  return {pin,select,survey}
}
