// Optional return for new geographic kits. All control operations
// require the original browser, independently of the write-only ZIP.
import {returnBinding,origins as hosts,validReport,capability,senderKeys,packetLimit,returnArea,receiverKeys,returnStages,unseal} from './delivery-protocol.js'
import {changeReturn,receiver,newBuildId,matchesKit} from './build-saves.js'
import {checkPackage} from './contract.js'
import {api} from '../community.js'

export function offerReturn(model,site){
  return !!(model.privateReturn&&!model.edit&&!model.room&&returnArea(site)&&
    hosts.includes(location.origin)&&globalThis.indexedDB&&globalThis.crypto?.subtle)
}
const manage=(secret,action,payload)=>api('creator/delivery',{action,...payload},null,secret.reader)
export const destroy=secret=>manage(secret,'revoke')

export async function makePass({selection,pin,site,basis,navigation,reporting=true,signal=false}){
  if(!hosts.includes(location.origin)||!returnArea(site))throw Error('Use manual upload.')
  const {key,publicKey}=await receiverKeys()
  const {token,writer}=await senderKeys()
  const policy=navigation?{navigation,reporting}:{}
  const version=navigation?2:1,origin=location.origin
  const secret={key,reader:capability('brr'),scope:await returnBinding(site,basis,{...policy,origin}),mark:newBuildId(),
    version,reporting}
  const show=signal&&!!navigation&&reporting
  const data={selection,pin,basis,publicKey,writer,...policy,...(show?{signal:true}:{})}
  try{
    const {scope,expires,now,signal:visible}=await manage(secret,'open',data)
    if(scope!==secret.scope||!Number.isSafeInteger(expires)||!Number.isSafeInteger(now)||expires<=now)throw Error()
    secret.opened=now
    secret.expires=expires
    secret.signal=show&&visible===true
    return {pass:{origin,token,scope,expires,...(navigation?{...policy,version}:{})},secret}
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
export async function silence(row){
  const secret=await receiver(row)
  if(!secret||row.returnMark!==secret.mark||!(await manage(secret,'silence'))?.ok)
    throw Error('Could not confirm the change. Reopen this kit and try again.')
  await changed(row,'silence')
}
export async function hideSignal(row){
  const secret=await receiver(row)
  if(!secret||row.returnMark!==secret.mark||!(await manage(secret,'hide'))?.ok)
    throw Error('Could not hide this marker. Reopen your kit and try again.')
  await changed(row,'hide')
}
export async function endReturn(row){
  const secret=await receiver(row)
  if(!secret)return
  if(row.returnMark!==secret.mark)throw Error('Reopen this kit to use its latest pass.')
  // A lost acknowledgement mustn't strand a later deletion. Revocation
  // is idempotent even after the Worker has swept an expired receipt.
  const acknowledge=secret.saved===true&&secret.version===2&&Date.now()<secret.expires
  const answer=acknowledge?await manage(secret,'collected'):await destroy(secret)
  if(!answer?.ok)throw Error('Unconfirmed revocation.')
  await changed(row,'release')
}
export async function renew(row,site){
  if(!row.kit||row.mapPin!==site.pin||row.shared||row.stale||!['expired','revoked'].includes(row.returnStage))
    throw Error('Reopen your original kit.')
  const {pass,secret}=await makePass({pin:site.pin,selection:site.selection,basis:row.basis,site,
    navigation:row.returnProtocol===2?row.navigation:null,reporting:row.reporting!==false})
  try{await changed(row,'renew',{secret})}
  catch(e){await destroy(secret).catch(()=>{});throw e}
  return pass
}
export const waiting=row=>row?.kit&&returnStages.includes(row.returnStage)
export async function checkReturn(row,notify){
  if(!waiting(row)&&!row.cleanupPending)return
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
  if(answer.scope!==secret.scope||!returnStages.includes(answer.state)||answer.expires!==secret.expires||
     answer.report!=null&&!validReport(answer.report)||!Number.isSafeInteger(answer.updated))
    throw Error('Wrong private delivery.')
  const stage=row.returnStage,priorReport=row.report
  if(await changed(row,'observe',answer)){
    // Do not infer a start from a returned file. Actual stage stamps
    // survive the app being backgrounded while the assistant works.
    if(!priorReport&&row.report)notify('delivery.report')
    if(stage==='ready'&&answer.started)notify('delivery.started',answer.opened,answer.started)
    if(['ready','started'].includes(stage)&&answer.checking)notify('delivery.checking',answer.started,answer.checking)
    if(stage!=='received'&&answer.state==='received')notify('delivery.available',answer.started,answer.updated)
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
  return {raw,pkg,checksum:data.checksum,updated:data.updated,checked:site=>checkPackage(pkg,site,false)}
}
export async function storeReturn(row,draft){
  await changed(row,'receive',{draft})
  // If a response is lost, the validated local record still exists. The
  // encrypted copy is unreadable after expiry regardless of cleanup timing.
  // Step 3 does not have to wait for another round trip. A pending
  // acknowledgement is durable and will also be retried on reopen.
  endReturn(row).catch(()=>{})
}
