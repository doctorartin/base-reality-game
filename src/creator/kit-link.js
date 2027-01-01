// The fragment reopens a public selection. It is not a credential and
// cannot read a draft, carry a file, make a claim or start a download.
// Never forward the current URL, a filename, a user label or a draft ID.
import {referralChannels} from './check-codes.js'
import {selectionKey,siteFor} from './site.js'
import {verifyPlan} from './city-plan.js'

const prefix='#kit1-',limit=24576
export const isBuildLink=hash=>!!hash?.startsWith(prefix)
const base64=data=>btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
export const localTicket=()=>base64(crypto.getRandomValues(new Uint8Array(12)))
export const portableKit=row=>!!(row?.kit&&!row.edit&&!row.room&&!row.trial&&!row.stale&&!row.legacy&&
  (row.expectedPlan||row.selection&&row.selection.kind!=='infill'&&(row.selection.kind!=='extension'||row.selection.block)))

export function browserRoute(ua='',ref=''){
  const android=/Android/i.test(ua)
  const social=/Twitter|XAndroid|TwitterAndroid|LinkedInApp|Instagram|FBAN|FBAV|TikTok|MicroMessenger|Snapchat|Line\//i.test(ua)
  const webview=/;\s*wv\b|\bWebView\b|Android.*Version\/4\.0.*Chrome/i.test(ua)||
    /iPhone|iPad|iPod/i.test(ua)&&!/Safari|CriOS|FxiOS|EdgiOS/i.test(ua)
  let viaX=false
  try{
    const source=new URL(ref)
    viaX=/(^|\.)(x\.com|twitter\.com|t\.co)$/.test(source.hostname)||
      source.protocol==='android-app:'&&source.hostname==='com.twitter.android'
  }catch{}
  return {android,embedded:social||webview||android&&viaX}
}
export function externalTarget(url,android){
  const u=new URL(url)
  if(u.protocol!=='https:'||u.origin!==location.origin||!isBuildLink(u.hash))throw Error('Use Copy build link.')
  // Android uses the last #Intent as the intent descriptor. A handler
  // may decline it. Keep the ordinary HTTPS copy available beside it.
  return android?'intent://'+u.host+'/'+u.search+u.hash+'#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.android.chrome;end':u.href
}
function selection(s){
  if(s.kind==='area')return {kind:'area',lon:s.lon,lat:s.lat,size:s.size,...(s.block?{block:s.block}:{})}
  return {kind:s.kind,city:s.city,key:s.key,...(s.block?{size:s.size,block:s.block}:{})}
}
async function transcode(bytes,mode){
  const stream=new Blob([bytes]).stream().pipeThrough(mode)
  const reader=stream.getReader(),out=new Uint8Array(limit)
  let size=0
  for(;;){
    const {value,done}=await reader.read()
    if(done)return out.slice(0,size)
    if(size+value.length>limit){await reader.cancel();throw Error('Build link too large')}
    out.set(value,size)
    size+=value.length
  }
}
const publicLabelId=value=>Number.isSafeInteger(value)&&value>0&&value<=0xffffffff
export async function buildLink(row,qa=false,source=''){
  if(!portableKit(row))return null
  const p=row.expectedPlan
  const city=p?[p.cityId,p.scale,p.chunks.map(selection),row.district??null,!!row.estimated]:null
  const data=[city,city?null:selection(row.selection),row.street||null,row.engineIndex===1?1:0,row.ticket||'']
  const sourceClass=!qa&&referralChannels.includes(source)?source:null
  // Public vector lookup only. A personal title, player position and
  // creator pass must never travel with a map handoff.
  const label=!city&&!row.street&&row.selection?.block?.startsWith('ug1:')&&publicLabelId(row.publicLabel)
  if(label)data.push(sourceClass,row.publicLabel)
  else if(sourceClass)data.push(sourceClass)
  let raw=new TextEncoder().encode(JSON.stringify(data))
  if(raw.byteLength>limit)throw Error('Build link too large')
  let kind='u'
  if(raw.length>380&&typeof CompressionStream!=='undefined'){
    raw=await transcode(raw,new CompressionStream('deflate'))
    kind='d'
  }
  return location.origin+'/?create=area'+(qa?'&qa=owner':'')+prefix+kind+base64(raw)
}
const reject=()=>{throw Error('This build link has changed or is incomplete. Copy the full link again from the original kit.')}
export async function readLink(hash,atlas){
  if(!isBuildLink(hash)||hash.length>limit*1.4)reject()
  const kind=hash[prefix.length],payload=hash.slice(prefix.length+1)
  if(!['u','d'].includes(kind)||!/^[a-zA-Z0-9_-]+$/.test(payload))reject()
  let bytes=Uint8Array.from(atob(payload.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
  if(kind==='d')bytes=await transcode(bytes,new DecompressionStream('deflate'))
  if(bytes.length>limit)reject()
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
  if(!Array.isArray(data)||data.length<5||data.length>7)reject()
  const [city,s,street,engine,ticket,channel,publicLabel]=data
  if(data.length===6&&!referralChannels.includes(channel))reject()
  if(data.length===7&&(city!==null||street!==null||!publicLabelId(publicLabel)||
      typeof s?.block!=='string'||!s.block.startsWith('ug1:')||channel!==null&&!referralChannels.includes(channel)))reject()
  if(typeof ticket!=='string'||ticket&&!/^[a-zA-Z0-9_-]{16}$/.test(ticket)||![0,1].includes(engine))reject()
  if(city){
    if(s!==null||street!==null||!Array.isArray(city)||city.length!==5)reject()
    const [cityId,scale,chunks,district,estimated]=city
    if(district!==null&&!(typeof district==='string'&&/^[a-z0-9_-]{1,60}$/i.test(district))||typeof estimated!=='boolean')reject()
    const {plan,sites}=verifyPlan(atlas,{cityId,scale,chunks,name:'Build'})
    return {ticket,engine,plan,sites,district,estimated,...(channel?{channel}:{})}
  }
  if(street!==null&&(!Array.isArray(street)||street.length!==2||!street.every(Number.isSafeInteger)||
    street[0]<0||street[1]<0||street[1]>3||s?.kind!=='area'||!s.block))reject()
  if(!s||!['area','extension','interior'].includes(s.kind)||s.kind==='extension'&&!s.block)reject()
  const site=siteFor(atlas,s)
  if(selectionKey(s)!==selectionKey(site.selection))reject()
  return {ticket,engine,street,site,...(channel?{channel}:{}),...(publicLabel?{publicLabel}:{})}
}
