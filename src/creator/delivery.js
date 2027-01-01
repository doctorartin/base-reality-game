// Optional return for new, small exterior kits. All control operations
// require the original browser, independently of the write-only ZIP.
import {binding,capability,senderKeys,packetLimit,pilot,receiverKeys,returnStages,unseal} from './delivery-protocol.js'
import {changeReturn,receiver,newBuildId,matchesKit} from './build-saves.js'
import {checkPackage} from './contract.js'
import {api} from '../community.js'

const hosts=['https://playbasereality.com','https://base-reality-hud.claynoodle64.chatgpt.site']
export function offerReturn(model,site){
  return !!(model.privateReturn&&!model.edit&&!model.room&&pilot(site)&&
    hosts.includes(location.origin)&&globalThis.indexedDB&&globalThis.crypto?.subtle)
}
const manage=(secret,action,payload)=>api('creator/delivery',{action,...payload},null,secret.reader)
export const destroy=secret=>manage(secret,'revoke')

export async function makePass({selection,pin,site,basis}){
  if(!hosts.includes(location.origin)||!pilot(site))throw Error('Use manual upload.')
  const {key,publicKey}=await receiverKeys()
  const {token,writer}=await senderKeys()
  const secret={key,reader:capability('brr'),scope:await binding(site,basis),mark:newBuildId()}
  const data={selection,pin,basis,publicKey,writer}
  try{
    const {scope,expires,now}=await manage(secret,'open',data)
    if(scope!==secret.scope||!Number.isSafeInteger(expires)||!Number.isSafeInteger(now)||expires<=now)throw Error()
    secret.opened=now
    secret.expires=expires
    return {pass:{origin:location.origin,token,scope,expires},secret}
  }catch(e){
    await destroy(secret).catch(()=>{})
    throw e
  }
}
async function changed(row,mode,data){
  const next=await changeReturn(row,mode,data)
  if(next)Object.assign(row,next)
  return !!next
}
export async function endReturn(row){
  const secret=await receiver(row)
  if(!secret)return
  if(row.returnMark!==secret.mark)throw Error('Reopen this kit to use its latest pass.')
  const answer=await destroy(secret)
  if(!answer?.ok)throw Error('Unconfirmed revocation.')
  await changed(row,'release')
}
export async function renew(row,site){
  if(!row.kit||row.mapPin!==site.pin||row.shared||row.stale||!['expired','revoked'].includes(row.returnStage))
    throw Error('Reopen your original kit.')
  const {pass,secret}=await makePass({pin:site.pin,selection:site.selection,basis:row.basis,site})
  try{await changed(row,'renew',{secret})}
  catch(e){await destroy(secret).catch(()=>{});throw e}
  return pass
}
export const waiting=row=>row?.kit&&returnStages.includes(row.returnStage)
export async function checkReturn(row,notify){
  if(!waiting(row))return
  const secret=await receiver(row)
  if(!secret||secret.mark!==row.returnMark)throw Error('Reopen the original kit.')
  if(secret.saved){await endReturn(row);return}
  let answer
  try{answer=await manage(secret,'check')}
  catch(e){
    if(e.status!==403)throw e
    // A framework or network denial is not proof of expiration.
    if(Date.now()<secret.expires)throw e
    await changed(row,'release',{expired:true})
    notify('delivery.expired')
    return
  }
  if(answer.scope!==secret.scope||!returnStages.includes(answer.state)||answer.expires!==secret.expires)
    throw Error('Wrong private delivery.')
  const stage=row.returnStage
  if(await changed(row,'observe',answer)){
    // Do not infer a start from a returned file. Actual stage stamps
    // survive the app being backgrounded while the assistant works.
    if(stage==='ready'&&answer.started)notify('delivery.started',answer.opened,answer.started)
    if(['ready','started'].includes(stage)&&answer.checking)notify('delivery.checking',answer.started,answer.checking)
    if(answer.state==='received')notify('delivery.available',answer.started,answer.updated)
  }
  if(answer.state!=='received')return
  const data=await manage(secret,'take')
  if(!data.packet||secret.scope!==data.scope||data.state!=='received')throw Error('Missing receipt.')
  const bytes=await unseal(data,secret)
  if(bytes.length>packetLimit)throw Error('File too large.')
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  const pkg=JSON.parse(raw)
  if(!matchesKit(row,pkg))throw Error('Use the original kit.')
  // Recheck local package, occupancy and scope again in the browser.
  return {raw,pkg,updated:data.updated,checked:site=>checkPackage(pkg,site,false)}
}
export async function storeReturn(row,draft){
  await changed(row,'receive',{draft})
  // If a response is lost, the validated local record still exists. The
  // encrypted copy is unreadable after expiry regardless of cleanup timing.
  await endReturn(row).catch(()=>{})
}
