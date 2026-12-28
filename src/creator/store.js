import {api} from '../community.js'
import {checkPackage} from './contract.js'
import {siteFor,intersectsPlace} from './site.js'
const data=new Map()
export function pack(name){
  if(!data.has(name))data.set(name,(async()=>{
    const r=await fetch('/api/creator/'+name,{cache:'no-cache',signal:AbortSignal.timeout(22000)})
    if(!r.ok||!r.headers.get('content-type')?.includes('gzip'))throw Error('The creator map could not load. Check your connection and retry.')
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
  })().catch(e=>{data.delete(name);throw e}))
  return data.get(name)
}
const query=new URLSearchParams(location.search)
export const draftId=query.get('draft'),buildId=query.get('build')
const safe=s=>typeof s==='string'&&/^[a-z0-9-]{1,48}$/.test(s)
export const classic=location.protocol==='file:'
export const requested=!!(draftId||buildId)
export const startup=query.get('create')
export const route=(id,draft=false,extra='')=>'/?'+(draft?'draft=':'build=')+encodeURIComponent(id)+extra
export const listPlaces=()=>api('creator/catalog')
export const call=(name,body,id)=>api('creator/'+name+(id?'?id='+encodeURIComponent(id):''),body??undefined)
export async function drafts(action='getAll',value){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('base-reality.creator',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('builds',{keyPath:'id'})
    req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result)
  })
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('builds','readwrite'),store=tx.objectStore('builds')
    if(action==='batch'){
      tx.oncomplete=()=>{db.close();resolve()}
      tx.onabort=()=>{db.close();reject(tx.error||Error('Unable to save this draft.'))}
      try{for(const entry of value)store.add(entry)}catch(e){tx.abort();reject(e)}
      return
    }
    const r=value===undefined?store[action]():store[action](value)
    tx.oncomplete=()=>{db.close();resolve(r.result)}
    tx.onabort=()=>{db.close();reject(tx.error)}
  })
}
export async function readBuild(id,draft=false){
  if(!safe(id))throw Error('Invalid build link.')
  const [atlas,res]=await Promise.all([pack('registry'),draft?drafts('get',id):call('play',null,id)])
  if(!res?.package)throw Error('This draft is on the device where you uploaded it.')
  const site=siteFor(atlas,res.package.selection)
  const checked=checkPackage(res.package,site,false)
  const place=draft?{...res.place,name:checked.package.name,detail:checked.package.detail,credit:checked.package.credit,
    id,rev:res.revision,kind:site.kind,selection:site.selection,by:'Your draft',draft:true}:res.place
  return {site,pkg:checked.package,place,draft:draft?res:null}
}
export const conflictOf=(site,places,id)=>places.find(p=>p.id!==id&&intersectsPlace(site,p))
export async function sharePlace(place,copy=false){
  const url=location.origin+route(place.id)
  if(!copy&&navigator.share){
    try{await navigator.share({title:place.name,text:'Play '+place.name+' in Base Reality'+(place.detail==='approximate'?' · Approximate layout':''),url});return ''}
    catch(e){if(e.name==='AbortError')return ''}
  }
  try{await navigator.clipboard.writeText(url);return 'Link copied'}
  catch{window.prompt('Copy the link to '+place.name,url);return ''}
}
