import {format,districtFormat,currentFormat,maxBytes,legacyBytes} from './contract.js'
import {cityFormat,maxCityBytes} from './city-contract.js'
import {selectionKey} from './site.js'
import {outcomes} from './check-codes.js'

const versionOf=new Map([[format,'place1'],[districtFormat,'place2'],[currentFormat,'place3'],[cityFormat,'city1']])
export const versionBucket=value=>versionOf.get(value)||(value?'unsupported':'unknown')
const sizeOf=n=>!n?'empty':n<=legacyBytes?'to96k':n<=maxBytes?'to1m':n<=maxCityBytes?'to16m':'over16m'
const extension=f=>/\.br\.json$/i.test(f.name)?'br_json':/\.json$/i.test(f.name)?'json':
  /\.zip$/i.test(f.name)?'zip':f.type==='application/json'&&!f.name.includes('.')?'json':'other'
// Only a finite label leaves this classifier. .br.json itself is one
// expected suffix. Do not count punctuation inside a place name as a suffix.
export function suffixOf(name){
  const n=String(name||'').trim().toLowerCase()
  const tail=n.match(/\.(br\.json|json|zip)$/)
  const base=tail?n.slice(0,tail.index):n.replace(/\.[^./\\\s]{1,14}$/,'')
  if(base!==n&&/\.(?:json|zip|pdf|txt|html?|exe|docx?|png|jpe?g|br\.json)(?: ?\(\d+\))?$/.test(base))return 'double'
  return tail?tail[1].replace('.','_'):'other'
}
function detect(b,complete){
  if(!b.length)return 'empty'
  if(b[0]===80&&b[1]===75&&[3,5,7].includes(b[2])&&b[3]===b[2]+1)return 'zip'
  if(b[0]===37&&b[1]===80&&b[2]===68&&b[3]===70)return 'pdf'
  if(b[0]===0x89&&b[1]===80&&b[2]===78&&b[3]===71||b[0]===255&&b[1]===216&&b[2]===255)return 'image'
  let s
  try{s=new TextDecoder('utf-8',{fatal:true}).decode(b,{stream:!complete}).trimStart()}
  catch{return 'binary'}
  if(!s)return complete?'empty':'unknown'
  if(/^(?:<!doctype\s+html|<html\b|<body\b)/i.test(s))return 'html'
  if(/^[\[{]/.test(s))return 'json_like'
  return s.includes('\0')?'binary':'text'
}
// The legacy ZIP paths keep their own validators. Read only a prefix and
// only after the current technical diagnostics disclosure was accepted.
export async function archiveProbe(file,ctx){
  ctx.file=extension(file);ctx.size=sizeOf(file.size)
  ctx.suffix=suffixOf(file.name);ctx.detected=file.size?'unknown':'empty'
  if(file.size){
    const b=new Uint8Array(await file.slice(0,512).arrayBuffer())
    ctx.detected=detect(b,b.length===file.size)
  }
}
const scale=s=>!s?'unknown':s.kind==='interior'?'interior':'block'
export function checkContext(known,retry=false){
  return {flow:known?.renewCity?'renew':retry?'retry':'import',
    scope:known?.renewCity?'centre':known?.expectedPlan?.scale||scale(known?.selection),trial:!!known?.trial}
}
export function stepOf(error,fallback){
  return typeof error?.step==='string'&&Object.hasOwn(outcomes,error.step)?error.step:fallback
}
export function storageStep(e,batch=false){
  const full=e?.name==='QuotaExceededError'
  return batch?full?'storage.batch_full':'storage.batch_failed':full?'storage.full':'storage.unavailable'
}
export function publicationStep(e,renew=false){
  if([401,403].includes(e?.status))return renew?'renew.auth':'publish.auth'
  if(!e?.status||e.status>=500||e.status===408)return renew?'renew.network':'publish.network'
  if(renew)return 'renew.rejected'
  return e.status===409?'publish.conflict':e.status===429?'publish.limited':'publish.validation'
}
export function samePlan(a,b){
  return a.cityId===b.cityId&&a.scale===b.scale&&a.chunks.length===b.chunks.length&&
    a.chunks.every((c,i)=>selectionKey(c)===selectionKey(b.chunks[i]))
}

// This is format triage only. The existing shared map and package validators
// remain authoritative. Never put the filename, JSON or exceptions in context.
export async function inspectFile(file,ctx,record){
  ctx.file=extension(file);ctx.size=sizeOf(file.size)
  ctx.suffix=suffixOf(file.name);ctx.detected=file.size?'unknown':'empty'
  record('chooser.selected',ctx)
  if(!file.size)return {step:'file.empty'}
  const rejected=ctx.file==='zip'?'file.zip':ctx.file==='other'?'file.extension':
    file.size>maxCityBytes?'file.too_large':null
  if(rejected){
    // Avoid loading a large or unrelated file. Only a permitted diagnostic
    // uses the short prefix of a file already rejected by the normal gates.
    if(ctx.probe&&file.slice)try{
      const b=new Uint8Array(await file.slice(0,512).arrayBuffer())
      ctx.detected=detect(b,b.length===file.size)
    }catch{}
    return {step:rejected}
  }
  let bytes
  try{bytes=new Uint8Array(await file.arrayBuffer())}catch{return {step:'file.read'}}
  ctx.detected=detect(bytes.subarray(0,512),file.size<=512)
  if(ctx.detected==='zip')return {step:'file.zip'}
  let raw,pkg
  // Retain the BOM and any invalid bytes for byte-exact recovery.
  try{raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
  catch{ctx.detected='binary';return {step:'json.invalid',raw:bytes}}
  try{pkg=JSON.parse(raw.replace(/^\uFEFF/,''))}
  catch{return {raw,step:raw.trim()?'json.invalid':'file.empty'}}
  ctx.detected='json'
  ctx.version=versionBucket(pkg?.format)
  if(ctx.scope==='unknown'){
    if(pkg?.format===cityFormat&&['centre','district'].includes(pkg.plan?.scale))ctx.scope=pkg.plan.scale
    else if(pkg?.selection?.kind)ctx.scope=scale(pkg.selection)
  }
  record('json.parsed',ctx)
  if(!pkg||Array.isArray(pkg)||typeof pkg!=='object'||(!pkg.format&&!pkg.selection&&!pkg.chunks))
    return {raw,step:'package.contract'}
  if(ctx.version==='unsupported')return {raw,step:'package.version'}
  const combined=pkg.format===cityFormat
  if(!combined&&(ctx.flow==='renew'||['centre','district'].includes(ctx.scope)))return {raw,step:'package.selection',
    detail:ctx.flow==='renew'?'Choose progress.br.json from this centre’s kit.':'This selection needs the combined file from node city.mjs finish.'}
  if(combined&&['block','interior'].includes(ctx.scope))return {raw,step:'package.selection'}
  if(!combined&&file.size>maxBytes)return {raw,step:'file.place_limit'}
  if(combined&&(!Object.hasOwn(pkg,'chunks')||Array.isArray(pkg.chunks)&&!pkg.chunks.length))
    return {raw,step:'package.missing_chunk'}
  const required=combined?['plan','name','chunks']:['format','selection','pin','name','detail','credit','joins','meshes','objects']
  const missing=required.filter(k=>!Object.hasOwn(pkg,k))
  if(missing.length)return {raw,step:'package.missing',detail:'Missing · '+missing.join(', ')+'.'}
  if(combined&&!Array.isArray(pkg.chunks))return {raw,step:'package.contract',detail:'The combined file needs a list of chunks.'}
  return {raw,pkg}
}
