import {checkPackage} from './contract.js'

// Two in-flight places share one short-lived worker. The only thing
// downloaded by the worker is first-party validation code for this build.
let thread,serial=0,shutdown,unavailable=false
const pending=new Map(),receipts=new WeakMap()
function finish(id,result){
  const job=pending.get(id)
  if(!job)return
  pending.delete(id)
  clearTimeout(job.timer)
  job.resolve(result)
  if(!pending.size)shutdown=setTimeout(stop,30000)
}
function stop(){
  thread?.terminate()
  thread=null
  for(const id of pending.keys())finish(id,null)
  clearTimeout(shutdown)
}
function background(body,site){
  if(unavailable||typeof Worker==='undefined'||location.protocol!=='https:')return null
  const release=document.querySelector('meta[name="br-replay-release"]')?.content
  if(!/^[a-f0-9]{12}$/.test(release))return null
  if(!thread){
    try{
      const w=thread=new Worker('/check-street.js?v='+release)
      w.onmessage=({data})=>{
        if(w!==thread)return
        if(data.stale){unavailable=true;stop()}
        else finish(data.id,data)
      }
      w.onerror=w.onmessageerror=()=>{
        if(w===thread){unavailable=true;stop()}
      }
    }catch{unavailable=true;return null}
  }
  clearTimeout(shutdown)
  const id=++serial
  return new Promise(resolve=>{
    pending.set(id,{resolve,timer:setTimeout(()=>{
      if(!pending.has(id))return
      // A stalled worker must never stall progress on the low-detail road.
      for(const token of pending.keys())finish(token,{timeout:true})
      stop()
    },7000)})
    try{thread.postMessage({id,release,body,site})}catch{finish(id,null)}
  })
}
export async function checkStream(body,site){
  const result=await background(body,site)
  if(result?.timeout)throw Error('Street validation timed out.')
  if(result?.invalid)throw Error('The saved street did not pass the place checks.')
  // Old tabs and restricted browsers use the very same local checker.
  const validated=result?.checked||checkPackage(body,site,false)
  receipts.set(validated.package,{site,validated})
  return validated
}
// Reuse only once, for the exact in-memory result and signed footprint.
// Projecting to Malmö replaces game coordinates but retains these objects.
// No serialized property or claim from a package can skip the checker.
export function consumeCheck(site,pkg){
  const saved=receipts.get(pkg)
  if(!saved)return
  receipts.delete(pkg)
  if(saved.site.selection===site.selection&&saved.site.ring===site.ring&&saved.site.geo===site.geo&&
      saved.site.pin===site.pin&&saved.site.outline===site.outline)return saved.validated
}
