// A different random editing right for each anonymous submission. This
// database is deliberately outside drafts, portable kits and telemetry.
// Deleting a local preview must never discard an existing public right.
const scope=/^p-[0-9a-f]{32}$/
const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
const unavailable=()=>Error('This browser could not save the editing key. Keep your draft. Allow site storage or sign in for credit.')
async function keys(write,run){
  let db
  try{
    db=await new Promise((ok,fail)=>{
      const req=indexedDB.open('br.area-rights.v1',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('scopes')
      req.onerror=req.onblocked=()=>fail(unavailable())
      req.onsuccess=()=>ok(req.result)
    })
    return await new Promise((ok,fail)=>{
      const tx=db.transaction('scopes',write?'readwrite':'readonly')
      tx.onabort=tx.onerror=()=>fail(unavailable())
      const result=run(tx.objectStore('scopes'))
      tx.oncomplete=()=>ok(result?.result)
    })
  }catch{throw unavailable()}finally{db?.close()}
}
const publicId=async key=>'p-'+hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('area-link-v1:'+key)))).slice(0,32)
export async function savedRight(id){
  if(!scope.test(id))return
  const key=await keys(false,s=>s.get(id))
  if(key&&await publicId(key)===id)return key
}
export async function retainRight(d){
  if(d.edit){
    const value=await savedRight(d.edit)
    if(!value)throw Error('Use the browser that published this anonymous area to edit it.')
    return value
  }
  if(!d.id||!crypto.subtle)throw unavailable()
  const pending='pending/'+d.id
  // A concurrent tab must use the same pending right. Persist both
  // addresses in one transaction before making any network request.
  const key=hex(crypto.getRandomValues(new Uint8Array(32))),id=await publicId(key)
  const previous=await keys(true,s=>{
    const old=s.get(pending)
    old.onsuccess=()=>{
      if(!old.result){s.add(key,id);s.add(id,pending)}
    }
    return old
  })
  const value=await savedRight(previous||id)
  if(!value)throw unavailable()
  return value
}
export async function ownPlaces(places){
  if(!places?.some(p=>p.anonymous&&!p.batch))return
  try{
    const local=new Set(await keys(false,s=>s.getAllKeys()))
    for(const p of places)if(p.anonymous&&!p.batch&&scope.test(p.id)&&local.has(p.id))p.own=true
  }catch{} // Public browsing remains available with storage disabled.
}
