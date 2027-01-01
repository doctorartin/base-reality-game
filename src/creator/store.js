import {drafts} from './build-saves.js'
import {ownPlaces,savedRight} from './area-owner.js'
export {drafts}
import {handoff} from '../moments.js'
import {api,track,event,journey} from '../community.js'
import {checkPackage} from './contract.js'
import {checkStream} from './stream-validation.js'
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
export let draftId=query.get('draft'),buildId=query.get('build')
export function publishedRoute(id){
  if(!safe(id))throw Error('Missing published area.')
  history.replaceState(history.state,'','/?build='+encodeURIComponent(id))
  draftId=null;buildId=id
}
const safe=s=>typeof s==='string'&&/^[a-z0-9-]{1,48}$/.test(s)
export const classic=location.protocol==='file:'
export const requested=!!(draftId||buildId)
export const startup=query.get('create')
export const route=(id,draft=false,extra='')=>'/?'+(draft?'draft=':'build=')+encodeURIComponent(id)+extra
export async function listPlaces(since){
  const data=await api('creator/catalog'+(Number.isSafeInteger(since)?'?since='+since:''))
  await ownPlaces(data.places)
  return data
}
export async function call(name,body,id,key){
  const scope=name==='notice'?body?.edit:['history','rollback'].includes(name)?id:null
  if(scope&&!key)key=await savedRight(scope)
  return api('creator/'+name+(id?'?id='+encodeURIComponent(id):''),body??undefined,key)
}
export async function readBuild(id,draft=false,approaching=false){
  const failure=(error,step)=>Object.assign(Error(error.message),{name:error.name,step})
  if(!safe(id))throw failure(Error('Invalid build link.'),'preview.invalid')
  const [atlas,res]=await Promise.all([
    pack('registry').catch(e=>{throw failure(e,'preview.registry')}),
    draft?drafts('get',id).catch(e=>{throw failure(e,'preview.storage')}):call('play',null,id)
  ])
  if(!res?.package)throw failure(Error('This draft is on the device where you uploaded it.'),'preview.missing')
  if(draft&&(res.conflict||res.error||res.pending))throw failure(Error('Open this file in Your drafts to check its status.'),'preview.invalid')
  let site,checked
  try{
    site=siteFor(atlas,res.package.selection)
    checked=approaching&&!draft&&site.kind==='area'?await checkStream(res.package,site):checkPackage(res.package,site,false)
  }catch(e){throw failure(e,'preview.invalid')}
  const place=draft?{...res.place,name:checked.package.name,detail:checked.package.detail,credit:checked.package.credit,
    id,rev:res.revision,kind:site.kind,selection:site.selection,ring:site.ring,mark:site.mark,by:'Your draft',draft:true}:res.place
  if(!draft)await ownPlaces([place])
  return {site,pkg:checked.package,place,draft:draft?res:null}
}
export const conflictOf=(site,places,id)=>places.find(p=>p.id!==id&&intersectsPlace(site,p))
export async function sharePlace(place,copy=false,source='map',raw=false){
  if(place.draft||place.study)return raw?'unavailable':'Publish this place to share it.'
  track('share',{source})
  const outcome=await handoff({origin:location.origin,build:place.id,area:'core',title:place.name+(place.detail==='approximate'?' · Approximate layout':''),
    source,copy,autoCopy:true,nav:navigator,manual:url=>window.prompt('Copy the link to '+place.name,url),
    track(stage,token,origin,key){
      journey.link(stage,token,origin,key)
      if(stage==='tap'){event('share_tap',place.id);event('invite_'+origin,place.id)}
      else event(stage==='returned'?'shared':'copied',place.id)
    }})
  track(outcome,{source})
  return raw?outcome:outcome==='copied'?'Link copied':''
}
