// Trusted pieces shared by the client and the validator. Ordinary manual
// packages, including combined areas and revisions, need none of this.
import {areaOf} from './contract.js'
import {geographic} from './geo-ring.js'
export const packetLimit=256*1024
export const returnWindow=2*60*60*1000
export const pilot=s=>!!(geographic(s?.selection)&&s.units?.ids.length===1&&s.units.minutes<=120&&
  s.selection.block.length<21000&&Math.abs(areaOf(s.outline))<=25000)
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
