// Shared by the client and the Worker. Manual import stays independent.
import {geographic,geoVersion,workLimit} from './geo-ring.js'
export const packetLimit=256*1024
export const returnWindow=2*60*60*1000
// siteFor has decoded one canonical geographic selection. Its units form
// ONE scope regardless of how many times the builder pressed +. The Worker
// also reassembles the contour against the current map before issuing a pass.
export const returnArea=site=>!!(geographic(site?.selection)&&site.units?.version===geoVersion&&
  site.units.ids?.length&&Number.isInteger(site.units.minutes)&&site.units.minutes>0&&site.units.minutes<=workLimit)
// A fixed deadline at issuance, never extended by activity. Keep legacy
// deadlines. Larger scopes get up to one hour beyond their verified plan.
export const returnDuration=(site,v2)=>v2&&returnArea(site)&&site.units.minutes>120?
  (site.units.minutes+60)*60000:returnWindow
export const returnStages=['ready','started','checking','received']
export const utf8=s=>new TextEncoder().encode(s)
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('')
export const fingerprint=async a=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof a==='string'?utf8(a):a)))
export const capability=role=>role+'_'+hex(crypto.getRandomValues(new Uint8Array(32)))
export const binding=(site,basis)=>fingerprint(JSON.stringify(['return-1',site.pin,site.selection.block,0,
  basis.source,basis.renderer,basis.schema]))
export const correctBasis=(a,b)=>['source','renderer','schema'].every(k=>typeof a?.[k]==='string'&&
  /^[0-9a-f]{64}$/.test(a[k])&&a[k]===b?.[k])
export function encode(b){
  const u=new Uint8Array(b)
  let s=''
  for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192))
  return btoa(s)
}
export const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
// The kit alone receives the signing key. The server stores only the
// fingerprint of the corresponding public key. Bind acknowledgements to
// this exact service, route, build, stage and payload. The sender shares
// neither an account credential nor the write capability itself over HTTP.
const signing={name:'ECDSA',namedCurve:'P-256'}
export async function senderKeys(){
  const pair=await crypto.subtle.generateKey(signing,true,['sign','verify'])
  const sender=encode(await crypto.subtle.exportKey('raw',pair.publicKey))
  const token='brw_'+encode(await crypto.subtle.exportKey('pkcs8',pair.privateKey))
  return {token,sender,writer:await fingerprint(sender)}
}
export const proofInput=async(origin,scope,stage,raw)=>utf8(JSON.stringify([
  'br-delivery-v1','POST',origin,'/api/creator/receive',scope,stage,await fingerprint(raw)]))
export async function signedReceipt(sender,signature,origin,scope,stage,raw){
  try{
    const code=decode(sender),proof=decode(signature)
    if(code.length!==65||code[0]!==4||encode(code)!==sender||proof.length!==64||encode(proof)!==signature)return false
    const key=await crypto.subtle.importKey('raw',code,signing,false,['verify'])
    return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,proof,
      await proofInput(origin,scope,stage,raw))
  }catch{return false}
}
const rsa={name:'RSA-OAEP',hash:'SHA-256'}
const aes={name:'AES-GCM',length:256}
export async function receiverKeys(){
  // Non-extractable on the originating browser. CryptoKey supports
  // structured cloning to IndexedDB, not URL or JSON transport.
  const pair=await crypto.subtle.generateKey({...rsa,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},
    false,['wrapKey','unwrapKey'])
  return {key:pair.privateKey,publicKey:encode(await crypto.subtle.exportKey('spki',pair.publicKey))}
}
export async function recipient(spki){
  if(typeof spki!=='string'||spki.length>448)throw Error('key')
  const k=await crypto.subtle.importKey('spki',decode(spki),rsa,false,['wrapKey'])
  if(k.type!=='public'||k.algorithm.modulusLength!==2048||String(k.algorithm.publicExponent)!=='1,0,1')throw Error('key')
  return k
}
export async function seal(bytes,spki,scope){
  const key=await crypto.subtle.generateKey(aes,true,['encrypt'])
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const wrapped=await crypto.subtle.wrapKey('raw',key,await recipient(spki),rsa)
  const data=await crypto.subtle.encrypt({name:aes.name,iv,additionalData:utf8(scope)},key,bytes)
  return JSON.stringify([encode(iv),encode(wrapped),encode(data)])
}
export async function unseal(row,secret){
  const [iv,wrapped,data]=JSON.parse(row.packet)
  const key=await crypto.subtle.unwrapKey('raw',decode(wrapped),secret.key,rsa,aes,false,['decrypt'])
  const raw=await crypto.subtle.decrypt({name:aes.name,iv:decode(iv),additionalData:utf8(secret.scope)},key,decode(data))
  if(raw.byteLength>packetLimit||await fingerprint(raw)!==row.checksum)throw Error('Return verification failed.')
  return new Uint8Array(raw)
}

// Navigation is intentionally independent of receiver keys, sender keys and
// draft IDs. A fragment cannot retrieve a package, read status or publish.
// The salt separates two kits for the same site, and the proof lets another
// browser reject an unrelated manual upload without a public draft lookup.
export const privateTestOrigin='https://base-reality-hud.claynoodle64.chatgpt.site'
export const origins=['https://playbasereality.com',privateTestOrigin]
export const gameOrigin=origin=>origins.includes(origin)?origin:origins[0]
const sorted=o=>Object.keys(o).sort().map(k=>[k,o[k]])
export async function makeNavigation(sites,basis,edit,room,salt=hex(crypto.getRandomValues(new Uint8Array(16)))){
  const signature=await fingerprint(JSON.stringify(['br-area-2',salt,
    sites.map(s=>[s.pin,sorted(s.selection)]),basis?.source,basis?.renderer,basis?.schema,
    edit?.id,edit?.revision??edit?.rev]))
  const door=room?'.'+await fingerprint(JSON.stringify(['door',salt,room.house,room.entrance])):''
  return salt+'.'+signature+door
}
export const validNavigation=s=>typeof s==='string'&&/^[a-f0-9]{32}\.[a-f0-9]{64}(?:\.[a-f0-9]{64})?$/.test(s)
// A renewed pass replaces just the opaque key file. The header carries
// its expiry, progress setting and bound scope. Keep every text file safe
// to inspect without disclosing signing material, including after renewal.
export function replacementKey({expires,reporting,scope,token}){
  const key=decode(token.slice(4))
  const bytes=new Uint8Array(45+key.length)
  bytes.set(utf8('BRR2'))
  new DataView(bytes.buffer).setFloat64(4,expires)
  bytes[12]=Number(reporting)
  bytes.set(scope.match(/../g).map(b=>parseInt(b,16)),13)
  bytes.set(key,45)
  return bytes
}
export const returnBinding=(site,basis,target)=>target?.navigation?
  binding(site,basis).then(v=>fingerprint(JSON.stringify(['return-2',v,target.navigation,target.reporting,gameOrigin(target.origin)]))):binding(site,basis)
export const fileStamp=(navigation,checksum)=>fingerprint('receipt-2|'+navigation+'|'+checksum)
export function buildUrl(origin,navigation,stamp){
  if(!validNavigation(navigation)||stamp!=null&&!/^[a-f0-9]{64}$/.test(stamp))throw Error('Invalid build link.')
  return gameOrigin(origin)+'/?create=area#br-'+(stamp?'preview-':'import-')+navigation+(stamp?'/'+stamp:'')
}
export function readBuildUrl(hash){
  const found=/^#br-(import|preview|kit)-([a-f0-9.]{97,162})(?:\/([a-f0-9]{64}))?$/.exec(hash)
  if(!found||!validNavigation(found[2])||(found[1]==='preview')!==!!found[3])return null
  return {kind:found[1],navigation:found[2],stamp:found[3]}
}
export async function acceptsBuild({navigation,stamp},pkg,bytes){
  if(!validNavigation(navigation)||stamp&&await fileStamp(navigation,await fingerprint(bytes))!==stamp)return false
  const [salt,digest,slot]=navigation.split('.')
  const parts=pkg?.chunks||[pkg],first=parts[0]
  if(!Array.isArray(parts)||!parts.length||parts.some(p=>!p?.selection))return false
  if(await makeNavigation(parts,first.basis,first.update,null,salt)!==salt+'.'+digest)return false
  if(!slot)return true
  const houses=first.street?.houses||[]
  for(const [house,h] of houses.entries())for(const {entrance} of h.occupancy?.rooms||[]){
    if(await fingerprint(JSON.stringify(['door',salt,house,entrance]))===slot)return true
  }
  return false
}

// Only structured estimates, no free text or unbounded history. A percentage
// can be revised down after testing. It never advances a file to received.
export const reportPhases=['started','researching','planning','modelling','detailing','interactions',
  'rendering','testing','refining','validating','delivering']
export function validReport(data){
  const amount=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max
  return !!data&&Object.keys(data).sort().join(' ')==='at confidence elapsedSeconds minutes percent phase stage'&&
    data.stage==='progress'&&reportPhases.includes(data.phase)&&amount(data.percent,100)&&
    (data.minutes===null||amount(data.minutes,1440))&&amount(data.elapsedSeconds,86400)&&
    ['low','medium','high'].includes(data.confidence)&&Number.isSafeInteger(data.at)&&data.at>0
}
export const reportLimit=60,reportInterval=15000
