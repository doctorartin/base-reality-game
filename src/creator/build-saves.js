import {samePlan} from './check-file.js'
import {selectionKey} from './site.js'

// Keep the V60 database and its original string keys. V60's Drafts menu
// skips rows tagged shared; the flag is on the envelope, never the draft.
// A receipt is small. Its ZIP is a different row in the same transaction.
const indexKey=id=>'saved/index/'+id
const zipKey=build=>'~zip/'+build
const keySlot=build=>'~zip/receive/'+build
const kitKey=build=>'saved/'+build
const validBuild=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)
export const newBuildId=()=>crypto.randomUUID().replaceAll('-','')
const indexRange=()=>IDBKeyRange.bound('saved/','saved0',false,true)
const envelope=(id,summary)=>({id,shared:true,summary})
const request=req=>new Promise((resolve,reject)=>{
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
})

async function access(mode,run){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('base-reality.creator',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('builds',{keyPath:'id'})
    let blocked=false
    req.onblocked=()=>{blocked=true;reject(Error('Close other tabs using this map before retrying.'))}
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      if(blocked)return req.result.close()
      req.result.onversionchange=()=>req.result.close()
      resolve(req.result)
    }
  })
  try{
    const tx=db.transaction('builds',mode)
    const done=new Promise(resolve=>{
      tx.oncomplete=()=>resolve()
      tx.onabort=()=>resolve(tx.error||Error('Unable to save this draft.'))
    })
    let result
    try{result=await run(tx.objectStore('builds'))}
    catch(e){
      // A synchronous error midway through a batch must roll it all back.
      try{tx.abort()}catch{}
      await done
      throw e
    }
    const error=await done
    if(error)throw error
    return result
  }finally{db.close()}
}

// Do not copy raw files, parsed packages, scene data, or survey evidence
// arrays into the menu. City plans and IDs have at most 12 selections.
const fields=['id','build','attempt','resumed','kit','date','lastWorked','until','scope','area','ring','pin','region',
  'name','filename','restoredFrom','engine','version','release','basis','mapPin','selection','expectedPlan','cityPlan','ids',
  'edit','revision','revisionOf','room','evidence','trial','renewCity','progress','shared','sharedRev','playable',
  'combined','pending','canAddRoom','error','step','conflict','status',
  'ticket','street','publicLabel','footprints','engineIndex','estimated','district','zipConfirmed','aiOpen','returnStage','returnTime','returnEnd','returnMark','direct',
  'navigation','fileStamp','reporting','signal','report','manualOnly','returnFailed','returnProtocol','cleanupPending','startedAt','checkedAt','targetMinutes','cityLabel','route']
function describe(row){
  const meta={}
  for(const key of fields)if(row[key]!==undefined)meta[key]=row[key]
  if(typeof meta.evidence!=='string')delete meta.evidence
  if(!meta.build)meta.legacy=true
  if(!meta.date&&meta.kit&&meta.until)meta.date=meta.until-86400000
  if(row.package){
    meta.selection??=row.package.selection
    meta.basis??=row.package.basis
    meta.mapPin??=row.package.pin
    meta.version??=row.package.format
  }
  return meta
}
function indexDraft(store,row){
  if(!row.cityRoot)store.put(envelope(indexKey(row.id),describe(row)))
}

// Save a manual backup and stop fetching its matching inbox in the same
// transaction. Revocation can be retried after a network loss or a tab
// close. Never retire a different kit, including a pass renewed elsewhere.
async function closeForManual(store,kit,draft){
  if(!kit?.kit||!validBuild(kit.build)||kit.id!==kitKey(kit.build)||
     !draft?.package||draft.pending||draft.error||draft.build!==kit.build)return false
  const [entry,record]=await Promise.all([request(store.get(kit.id)),request(store.get(keySlot(kit.build)))])
  const r=entry?.summary,key=record?.secret
  if(!key||key.saved||key.mark!==kit.returnMark||r?.returnMark!==key.mark||r.shared||
     r.navigation!==draft.navigation||!matchesKit(r,draft.package))return false
  key.saved='manual'
  r.returnStage='saved'
  r.cleanupPending=true
  r.report=null
  store.put(record)
  store.put(entry)
  return true
}

export function drafts(action='getAll',value,replacePending,manualKit){
  const mode=action==='get'||action==='getAll'?'readonly':'readwrite'
  return access(mode,async store=>{
    if(action==='batch'){
      for(const row of value){
        store.add(row)
        indexDraft(store,row)
      }
      // Only a Retry of the same file consumes its pending copy, and only
      // if the replacement and all of its chunks commit together.
      if(replacePending&&(await request(store.get(replacePending)))?.pending){
        store.delete(replacePending)
        store.delete(indexKey(replacePending))
      }
      if(manualKit)return closeForManual(store,manualKit,value[0])
      return
    }
    if(action==='getAll'){
      const rows=await request(store.getAll(IDBKeyRange.upperBound('~zip/',true)))
      return rows.filter(r=>!r.summary||r.summary.id===r.id).map(r=>r.summary||r)
    }
    const req=value===undefined?store[action]():store[action](value)
    if(action==='put'||action==='add')indexDraft(store,value)
    if(action==='delete')store.delete(indexKey(value))
    const row=await request(req)
    // Keep the paired ZIP recoverable after a late conflict, but never
    // send Resume back to its AI screen. This write and the blocked draft
    // commit together. Don't change a different revision or a pending pass.
    if(action==='put'&&value.status==='blocked'&&value.conflict&&!value.edit&&
       value.package&&validBuild(value.build)){
      const kit=await request(store.get(kitKey(value.build)))
      const r=kit?.summary
      if(r?.kit&&!r.shared&&r.returnStage==='saved'&&r.navigation===value.navigation&&matchesKit(r,value.package)){
        r.returnBlocked=true
        store.put(kit)
      }
    }
    return action==='get'&&row?.summary?row.summary:row
  })
}

export async function saveKit(meta,bytes,secret){
  const build=meta.build??newBuildId()
  if(!validBuild(build))throw Error('Invalid local build ID.')
  if(!ArrayBuffer.isView(bytes)&&!(bytes instanceof ArrayBuffer)&&!(bytes instanceof Blob))throw Error('Missing ZIP data.')
  const zip=new Blob([bytes],{type:'application/zip'})
  if(!zip.size)throw Error('The ZIP is empty. Prepare the kit again.')
  const id=kitKey(build)
  const receipt=describe({...meta,id,build,kit:true,date:meta.date??Date.now()})
  return access('readwrite',store=>{
    if(secret){
      store.add({id:keySlot(build),shared:true,secret})
      Object.assign(receipt,grantMetadata(secret))
    }
    store.add(envelope(id,receipt))
    store.add({id:zipKey(build),shared:true,zip})
    return receipt
  })
}
export async function kitBytes(meta){
  const zip=validBuild(meta?.build)&&await access('readonly',async store=>
    (await request(store.get(zipKey(meta.build))))?.zip)
  if(!zip?.size)throw Error('The original ZIP is unavailable on this device. Choose this area again to get a new kit.')
  return zip
}

export async function recentBuilds({all=false}={}){
  const missing=[]
  const rows=await access('readonly',async store=>{
    const [keys,notes]=await Promise.all([request(store.getAllKeys()),request(store.getAll(indexRange()))])
    const present=new Set(keys),seen=new Set(),rows=[],published=new Map()
    function visit(meta){
      seen.add(meta.id)
      for(const id of meta.ids||[])seen.add(id)
      if(meta.ids?.some(id=>!present.has(id))){meta.stale=true;meta.playable=false;meta.missingPart=true}
      // Recovery also offers past trial/renewal files and the ZIP from
      // published work. Published drafts never become local previews.
      if(meta.shared&&meta.build&&!meta.kit)published.set(meta.build,Math.max(published.get(meta.build)||0,meta.date||0))
      if(meta.shared&&!(all&&meta.kit))return
      if(all||!meta.trial&&!meta.renewCity&&(meta.kit||meta.progress!==true))rows.push(meta)
    }
    for(const {summary} of notes)if(summary&&present.has(summary.id))visit(summary)
    // V60 used indistinguishable UUIDs for roots and chunks. Inspect only
    // unknown rows, one at a time, then cache metadata, never rewrite them.
    for(const id of keys){
      if(typeof id!=='string'||seen.has(id)||id.startsWith('saved/')||id.startsWith('~zip/'))continue
      const row=await request(store.get(id))
      if(row.cityRoot)continue
      const meta=describe(row)
      visit(meta)
      missing.push(meta)
    }
    // After publishing, older revisions from the same kit stay available in
    // All drafts. Do not send a returning builder back to an old revision.
    return all?rows:rows.filter(r=>!published.has(r.build)||(r.date||0)>published.get(r.build))
  })
  // This cache is optional even when storage is full. add() avoids
  // overwriting a different tab's more recent progress or a publishing step.
  if(missing.length)await access('readwrite',store=>{
    for(const meta of missing)store.add(envelope(indexKey(meta.id),meta))
  }).catch(()=>{})
  // Last activity is local navigation metadata, not a new revision. Never
  // change the issue timestamp used for publication or matching receipts.
  return rows.sort((a,b)=>(b.lastWorked||b.date||0)-(a.lastWorked||a.date||0))
}

// Opening a saved area only needs to reorder the menu. Update the small
// index entry without reading or rewriting the package, including V60 rows.
// Shared status and revision numbers remain on the authoritative record.
export function rememberDraft(id){
  return access('readwrite',async store=>{
    const index=await request(store.get(indexKey(id)))
    if(!index?.summary||index.summary.shared)return
    index.summary.lastWorked=Date.now()
    index.summary.resumed=true
    store.put(index)
  })
}

// Apply only progress to the current row in one serialized transaction.
// A late acknowledgment must never clear a successful preview or share.
export function markBuild(id,patch){
  return access('readwrite',async store=>{
    const row=await request(store.get(id))
    if(!row)return null
    const item=row.summary||row
    if(patch.playable||patch.resumed)item.lastWorked=Date.now()
    if(patch.playable)item.playable=true
    if(patch.resumed)item.resumed=true
    if(patch.progress)item.progress=patch.progress
    if(item.kit&&patch.zipConfirmed===true)item.zipConfirmed=true
    if(item.kit&&typeof patch.aiOpen==='boolean')item.aiOpen=patch.aiOpen
    if(patch.receipt&&!item.shared)item.receipt=patch.receipt
    if(patch.status&&!item.shared)item.status=patch.status
    if(patch.shared&&(!item.shared||item.shared===patch.shared&&patch.sharedRev>(item.sharedRev||0))){
      item.shared=patch.shared
      item.sharedRev=patch.sharedRev
      delete item.receipt
    }
    store.put(row)
    if(!row.summary)indexDraft(store,row)
    return describe(item)
  })
}

// The caller must validate the package and map first. A local match is
// provenance for resuming, never authority to accept or publish a file.
function sameFields(a,b){
  return !!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k])
}
function matchesPart(meta,selection,pkg){
  if(!sameFields(selection,pkg?.selection))return false
  if(meta.mapPin!=null&&meta.mapPin!==pkg.pin)return false
  if(meta.basis&&!sameFields(meta.basis,pkg.basis))return false
  return meta.edit?meta.edit===pkg.update?.id&&meta.revision===pkg.update.revision:!pkg.update
}
export function matchesKit(meta,pkg){
  if(!meta||!pkg)return false
  const plan=meta.expectedPlan||meta.cityPlan
  if(!plan&&!pkg.plan)return matchesPart(meta,meta.selection,pkg)
  if(!plan||!pkg.plan||plan.name!==pkg.plan.name||!samePlan(plan,pkg.plan))return false
  // checkCityPackage orders the checked parts by the verified plan.
  // Never infer identity from the first chunk alone.
  return pkg.chunks?.length===plan.chunks.length&&plan.chunks.every((selection,i)=>
    sameFields(selection,pkg.plan.chunks[i])&&matchesPart(meta,selection,pkg.chunks[i]))
}
export async function matchKit(pkg,preferredBuild,navigation,unique=false){
  return access('readonly',async store=>{
    // Limit this lookup to receipts. Uploading an unrelated package must
    // not require indexing or decoding existing V60 drafts first.
    const rows=await request(store.getAll(IDBKeyRange.bound('saved/','saved/g',false,true)))
    const kits=rows.map(r=>r.summary).filter(m=>m?.kit&&!m.trial&&matchesKit(m,pkg))
    if(navigation)return kits.find(m=>m.navigation===navigation)
    const preferred=preferredBuild&&kits.find(m=>m.build===preferredBuild)
    // A generic upload cannot identify which of several identical kits
    // produced the file. Do not stop a different private return by guesswork.
    if(unique&&!preferred&&kits.length>1)return null
    if(kits.length)return preferred||kits.sort((a,b)=>b.date-a.date)[0]
    const old=pkg.selection&&await request(store.get('kit/'+selectionKey(pkg.selection)))
    return old?.kit&&matchesKit(old,pkg)?describe(old):null
  })
}

// A list entry is a snapshot, not authority to delete. Recheck the root
// inside the same transaction that removes its private parts and index.
export async function removeVersion(meta){
  return access('readwrite',async store=>{
    const reject=()=>{throw Error('This draft changed. Reopen Your drafts before deleting.')}
    const row=await request(store.get(meta.id))
    const d=row?.summary||row
    if(!d||d.id!==meta.id||d.shared||d.cityRoot||d.build!==meta.build||
       !!d.kit!==!!meta.kit||describe(d).date!==meta.date||JSON.stringify(d.ids)!==JSON.stringify(meta.ids))reject()
    if(row.summary){
      if(!d.kit||!validBuild(d.build)||row.id!==kitKey(d.build))reject()
      // A stale tab must never delete a newly renewed private pass.
      if(await request(store.get(keySlot(d.build))))reject()
      store.delete(zipKey(d.build))
    }else{
      if(d.id.startsWith('saved/')||d.id.startsWith('~zip/'))reject()
      if(d.ids){
        if(!Array.isArray(d.ids)||d.ids.length>12||!d.cityPlan)reject()
        for(const [i,id] of d.ids.entries()){
          const part=await request(store.get(id))
          if(!part)continue
          if(part.cityRoot!==d.id||part.place?.batch!==d.id||part.place.ordinal!==i||part.shared)reject()
          store.delete(id)
        }
      }
      store.delete(indexKey(d.id))
    }
    store.delete(d.id)
  })
}

// Private read keys never enter menu metadata, replays or transfer links.
// State and a version stamp let two tabs safely compare-and-set. The
// non-extractable decryption key never leaves IndexedDB and Web Crypto.
function grantMetadata(secret){
  return {returnStage:'ready',returnTime:secret.opened,returnEnd:secret.expires,returnMark:secret.mark,
    returnProtocol:secret.version||1,reporting:secret.reporting!==false,signal:secret.signal===true,report:null,startedAt:null,checkedAt:null}
}
export async function receiver(row){
  if(!row?.kit||!validBuild(row.build)||row.id!==kitKey(row.build))return
  return access('readonly',async store=>(await request(store.get(keySlot(row.build))))?.secret)
}
export async function changeReturn(row,mode,change={}){
  return access('readwrite',async store=>{
    const reject=()=>{throw Error('This pass changed. Reopen this saved kit.')}
    if(!row?.kit||!validBuild(row.build)||row.id!==kitKey(row.build))reject()
    const [entry,record]=await Promise.all([request(store.get(row.id)),request(store.get(keySlot(row.build)))])
    const r=entry?.summary,key=record?.secret
    if(!r?.kit||r.shared&&!(mode==='release'&&key?.saved)||r.returnMark!==row.returnMark||key&&key.mark!==row.returnMark)reject()
    if(mode==='renew'){
      if(key||!['expired','revoked'].includes(r.returnStage))reject()
      store.add({id:keySlot(row.build),shared:true,secret:change.secret})
      Object.assign(r,grantMetadata(change.secret))
    }else{
      if(!key)reject()
      if(mode==='receive'){
        if(key.saved||!matchesKit(r,change.draft.package)||row.build!==change.draft.build)reject()
        // Never allow late, simultaneous or repeated delivery to overwrite a
        // working package, even a manual upload made in a different tab.
        const rows=await request(store.getAll(indexRange()))
        if(rows.some(({summary:m})=>m?.build===row.build&&!m.kit&&!m.error&&!m.pending))reject()
        store.add(change.draft)
        indexDraft(store,change.draft)
        key.saved=true
        store.put(record)
        r.returnStage='saved'
        // A superseded kit is a backup, even after the file is removed.
        if(change.draft.conflict&&change.draft.step==='site.overlap')r.returnBlocked=true
        r.cleanupPending=true
      }else if(mode==='release'){
        store.delete(record.id)
        r.cleanupPending=false
        r.returnStage=key.saved?'saved':change.expired?'expired':'revoked'
        r.report=null
      }else if(mode==='hide'){
        r.signal=false
      }else if(mode==='silence'){
        if(key.saved)reject()
        r.signal=false
        r.reporting=false
        r.report=null
      }else if(mode==='observe'){
        const stages=['ready','started','checking','received']
        if(key.saved||!stages.includes(change.state)||stages.indexOf(change.state)<stages.indexOf(r.returnStage))return false
        // Same stage can contain many estimates. A slower response or a
        // different tab must never roll progress back or unmute a reader.
        if(change.updated<r.returnTime)return false
        const hidden=r.signal&&change.signal===0
        if(!hidden&&r.returnStage===change.state&&r.returnTime===change.updated&&
          (!change.silenced||!r.reporting)&&(!change.report||!r.reporting||change.report.at<=r.report?.at))return false
        if(change.silenced)r.reporting=false
        if(hidden||change.silenced||change.state==='received')r.signal=false
        r.report=r.reporting===false?null:change.report||null
        r.startedAt=change.started
        r.checkedAt=change.checking
        r.returnStage=change.state
        r.returnTime=change.updated
      }else reject()
    }
    store.put(entry)
    return r
  })
}
