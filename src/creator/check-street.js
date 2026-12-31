// Isolated browser worker. Input is a PUBLIC body and a locally rebuilt
// site. No origin fetch, browser storage, user pose or draft is needed.
import {checkPackage} from './contract.js'
self.onmessage=({data:{id,release,body,site}})=>{
  if(release!==__GAME_RELEASE__)return self.postMessage({id,stale:true})
  try{
    const checked=checkPackage(body,site,false)
    self.postMessage({id,checked})
  }catch{self.postMessage({id,invalid:true})}
}
