import {anonymous,guestUid,publicationError} from './guest-areas.js'
import {activeAreas,reserveArea,guardGeography,sequence} from './geography.js'
import {survey} from './guides.js'
import {deliveryApi,activityCells} from './delivery.js'
import {cityApi} from './cities.js'
import {bounded} from './scene.js'
import {checkPackage,maxBytes} from '../src/creator/contract.js'
import {project,briefSite,contractOf,intersectsPlace,siteFor,selectionKey,groupOf} from '../src/creator/site.js'
const day=86400000
const postal='MMA-REACH-NEPTUNIGATAN-1'
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store'}})
const bad=(error,status=400)=>json({error},status)
const binary=string=>Uint8Array.from(atob(string),c=>c.charCodeAt(0))
let registry
async function catalog(assets){
  if(!registry){
    const stream=new Blob([binary(assets.registry)]).stream().pipeThrough(new DecompressionStream('gzip'))
    registry=await new Response(stream).json()
  }
  return registry
}
// Rebuild challenge geometry from the currently published, checked package.
// Never trust coordinates or activity templates supplied by a score request.
export async function publishedPlay(q,assets,id){
  if(!validId(id))return null
  const row=await q('SELECT rev,body FROM playable_versions WHERE id=?',id).first()
  const pkg=row?JSON.parse(row.body):assets.approved?.items?.find(i=>i.id===id)?.package
  if(!pkg)return null
  const site=siteFor(await catalog(assets),pkg.selection)
  return {id,site,pkg,play:checkPackage(pkg,site,false).play,rev:row?.rev||0}
}
const raw=async(request,limit=3072)=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bounded(request.body,limit)))
const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,48}$/.test(id)
const select=`SELECT v.id,v.rev,v.created,v.uid,v.meta,p.handle,c.public_id,c.original,c.display_name,
  t.batch,t.links,t.ordinal,b.city cityId,b.scale,b.name buildName
  FROM creator_current v LEFT JOIN profiles p ON v.uid=p.uid
  LEFT JOIN builder_cards c ON c.uid=v.uid LEFT JOIN city_parts t ON t.id=v.id
  LEFT JOIN city_builds b ON b.id=t.batch`
const publicRow=(r,uid)=>({...JSON.parse(r.meta),id:r.id,rev:r.rev,created:r.created,own:!!uid&&uid===r.uid,
  ...(r.public_id?{builder:r.original?'artin':r.public_id}:{}),
  ...(r.batch?{batch:r.batch,links:JSON.parse(r.links),ordinal:r.ordinal,cityId:r.cityId,scale:r.scale,buildName:r.buildName}:{}),
  ...(guestUid(r.uid)?{anonymous:true,by:''}:{by:r.display_name||(r.uid===':sample'?'Base Reality · Example':'@'+(r.handle||'creator'))}),sample:r.uid===':sample'})
const field=async(q,id)=>q('SELECT * FROM creator_current WHERE id=?',id).first()
// Cache only checked marker positions. Scoring still reloads the live course.
const mapPlay=(site,play)=>[...play.shops,...play.routes.filter(q=>!q.hidden)]
  .map(({id,kind,name,x,z})=>({id,kind,name,ll:project(site.geo,[x,z]).map(k=>+k.toFixed(7))}))
export const metadata=(site,pkg,play)=>({...briefSite(site),selection:site.selection,
  ...(play?{play:mapPlay(site,play)}:{}),
  mark:site.mark,name:pkg.name,detail:pkg.detail,credit:pkg.credit,contract:contractOf(site)})
function occupied(site,list,id=''){
  return list.find(item=>item.id!==id&&intersectsPlace(item,site))
}
// "places" also stores old indexed city builds. Keep them protected even
// when the only user-facing link is the old ?area= destination.
function legacyItem(areas,r){
  const area=Object.hasOwn(areas,r.id)?areas[r.id]:null
  if(!area)return null
  const [lon,lat]=area.ll
  const mx=area.mx||111320*Math.cos(lat*Math.PI/180)
  return {id:r.id,name:r.label,kind:'area',legacy:true,mark:area.ll,
    ring:area.boundary.map(([x,z])=>[lon+x/mx,lat-z/111320])}
}
async function legacy(rows,areas,assets){
  const existing=await rows(`SELECT p.id,p.label,p.status,c.public_id,c.original FROM places p LEFT JOIN builder_cards c ON p.uid=c.uid
    WHERE p.status!='removed' OR p.id='MMA-REACH-NEPTUNIGATAN-1'`)
  const result=existing.map(a=>{
    const item=legacyItem(areas,a)
    if(item&&a.status==='removed')item.protectedOnly=true
    if(item&&a.public_id)Object.assign(item,{builder:a.original?'artin':a.public_id,scale:'district'})
    return item
  }).filter(Boolean)
  // Removing the original package or replacing it disables the stock doors.
  // Never attach an old room to a different entrance with the same ordinal.
  if(existing.some(p=>p.id===postal)){
    const atlas=await catalog(assets)
    for(const key of Object.keys(atlas.cities.malmo.doors))if(key.startsWith(postal+'.entry.')){
      const selection={kind:'interior',city:'malmo',key}
      const site=siteFor(atlas,selection)
      result.push({...briefSite(site),selection,mark:site.mark,id:key,legacy:true,name:'Changed entrance at Neptunigatan'})
    }
  }
  return result
}
export async function legacyGuard(q,rows,areas,id,examples=[],assets,now=Date.now()){
  const seq=await sequence(q)
  const count=(await q('SELECT count(*) n FROM creator_versions').first()).n
  const record=legacyItem(areas,{id})
  const list=count?(await rows('SELECT meta FROM creator_current')).map(i=>JSON.parse(i.meta)):[]
  for(const entry of examples)list.push(entry.place)
  if(record)list.push(...await activeAreas({rows,assets,now}))
  const conflict=id===postal?list.find(p=>p.kind==='interior'&&p.key.startsWith(postal+'.entry.')):record&&occupied(record,list)
  return {count,conflict,seq}
}
export async function creatorReport(rows,from,to){
  const start=Date.parse(from),end=Date.parse(to)+day
  const kits=await rows('SELECT category,count(*) n,sum(downloaded) downloads FROM creator_kits WHERE downloaded>0 AND issued>=? AND issued<? GROUP BY category',start,end)
  const uploads=await rows("SELECT area category,sum(hits) n FROM activity WHERE kind='creator_upload' AND day BETWEEN ? AND ? GROUP BY area",from,to)
  const pubs=await rows("SELECT category,sum(rev=1) n,sum(rev>1 AND source=0) edits,sum(source>0) reverts FROM creator_versions WHERE uid!=':sample' AND created>=? AND created<? GROUP BY category",start,end)
  const reports=await rows(`SELECT r.id,r.rev,r.reason,r.created,substr(v.uid,1,7)=':guest:' guest,h.id IS NOT NULL held FROM creator_reports r
    LEFT JOIN creator_current v ON v.id=r.id LEFT JOIN city_parts t ON t.id=r.id LEFT JOIN creator_holds h ON COALESCE(t.batch,r.id)=h.id
    WHERE r.created>=? AND r.created<? ORDER BY r.created DESC LIMIT 100`,start,end)
  const uncredited=await rows(`SELECT v.id,v.rev,v.created,1 guest,h.id IS NOT NULL held FROM creator_current v
    LEFT JOIN city_parts t ON t.id=v.id LEFT JOIN creator_holds h ON v.id=h.id
    WHERE substr(v.uid,1,7)=':guest:' AND (t.ordinal IS NULL OR t.ordinal=0)
    ORDER BY held DESC,v.created DESC LIMIT 60`)
  return {groups:['area','interior'].map(category=>{
    const k=kits.find(r=>r.category===category),p=pubs.find(r=>r.category===category)
    return {category,kits:k?.n||0,downloads:k?.downloads||0,uploads:uploads.find(r=>r.category===category)?.n||0,
      published:p?.n||0,updates:p?.edits||0,rollbacks:p?.reverts||0}
  }),reports,uncredited}
}
export async function creatorApi(request,{returnsOn=false,batch,digest,assets,areas,q,rows,profile,uid,admin,visitor,now,event,id,write,path,testing}){
  const geo={q,rows,assets,now,account:uid}
  const action=path.slice('creator/'.length)
  if(!write&&action==='activity'){
    // Fixed global query. No search for a particular user, build or spot.
    if(new URL(request.url).search)return bad('Use the map.',400)
    return json({cells:returnsOn?await activityCells(geo):[]})
  }
  if(action==='survey'&&write)return survey(geo,request,raw)
  const guest=await anonymous(request,{q,action,write,id,visitor,now,batch,digest})
  if(guest instanceof Response)return guest
  if(guest){uid=guest.uid;admin=false}
  if(action==='moderate'&&write){
    if(!admin||!validId(id))return bad('Owner access required.',403)
    const {hide}=await raw(request)
    const row=await q('SELECT COALESCE(t.batch,v.id) root,v.uid FROM creator_current v LEFT JOIN city_parts t ON t.id=v.id WHERE v.id=?',id).first()
    if(!row||!guestUid(row.uid)||typeof hide!=='boolean')return bad('Choose an anonymous submission.',400)
    await (hide?q('INSERT OR IGNORE INTO creator_holds VALUES(?,?)',row.root,now):q('DELETE FROM creator_holds WHERE id=?',row.root)).run()
    return json({hidden:hide})
  }
  if(!write&&action==='core'){
    if(!assets.coreGzip)return json(assets.kit)
    // The compressed reference is trusted build output, never user data.
    // Yield the exact same response, without parsing or re-encoding JSON.
    const bytes=Uint8Array.fromBase64?.(assets.coreGzip)??binary(assets.coreGzip)
    return new Response(new Response(bytes).body.pipeThrough(new DecompressionStream('gzip')),
      {headers:{'content-type':'application/json','cache-control':'private, no-store'}})
  }
  if(!write&&['registry','context'].includes(action)){
    if(!assets?.[action])return bad('Creator map unavailable.',503)
    return new Response(binary(assets[action]),{headers:{'Content-Type':'application/gzip','Cache-Control':'public, max-age=0, must-revalidate','X-Content-Type-Options':'nosniff'}})
  }
  const examples=assets?.examples||[]
  const sample=examples.find(r=>r.place.id===id)
  const publiclyVisible=select.replace('FROM creator_current','FROM playable_versions')
  const snapshots=async(publicOnly=false)=>{
    const live=(await rows(publicOnly?publiclyVisible:select)).map(r=>publicRow(r,uid))
    // Preserve the approved footprints even while an import is pending.
    for(const entry of assets.approved?.items||[]){
      if(!live.some(r=>r.id===entry.id)){
        const {id,meta,created,rev,by}=entry
        live.push({...meta,id,created,rev,by,builder:'artin',own:false})
      }
    }
    return [...live,...examples.map(r=>r.place),...await legacy(rows,areas,assets)]
  }
  if(write&&(action==='delivery'||action==='receive'))
    return deliveryApi({...geo,visitor,testing,returnsOn,atlas:()=>catalog(assets),snapshots},request,action==='receive')
  if(write&&['reserve-area','release-area'].includes(action))
    return reserveArea(geo,action,request,raw,await catalog(assets),snapshots)
  if(['builder','cities','reserve','renew','release','publish-city'].includes(action))
    return cityApi({action,write,request,id,uid,admin,assets,q,rows,now,batch,digest,raw,areas,guest,
      account:geo.account,atlas:()=>catalog(assets),snapshots,occupied,metadata})
  if(!write&&action==='catalog'){
    // Read the monotonic revision before the snapshot. A concurrent commit
    // can cause a harmless extra read but can never be missed on refresh.
    const {seq}=await q('SELECT COALESCE(MAX(seq),0) seq FROM map_revision').first()
    const since=new URL(request.url).searchParams.get('since')
    if(since===String(seq))return json({seq,unchanged:true})
    return json({privateReturn:returnsOn?'on':testing?'test':'off',activity:returnsOn,places:await snapshots(true),...(since===null?{reservations:await activeAreas(geo)}:{}),notices:[],now,seq})
  }
  if(!write&&action==='play'&&validId(id)){
    // The isolated guest study is deliberately absent from the catalog,
    // notices, reservations, publishing checks and live map.
    if(assets.study?.place.id===id)return json(assets.study)
    if(assets.comparison?.place.id===id)return json(assets.comparison)
    if(sample)return json(sample)
    if(assets.approved?.items.some(p=>p.id===id))await installApproved({prepare:sql=>q(sql)},assets,areas,id)
    const row=await q(publiclyVisible.replace('v.id,','v.body,v.id,')+' WHERE v.id=?',id).first()
    if(!row){
      const entry=assets.approved?.items.find(i=>i.id===id)
      if(entry?.package)return json({place:{...entry.meta,id,created:entry.created,rev:1,by:entry.by,builder:'artin',own:false},package:entry.package})
      return bad('This place is unavailable.',404)
    }
    return json({place:publicRow(row,uid),package:JSON.parse(row.body)})
  }
  if(!write&&action==='history'&&validId(id)){
    const r=await field(q,id)
    if(!uid||!r||(!admin&&r.uid!==uid))return bad('Open one of your own places.',403)
    return json({versions:(await rows('SELECT rev,created,meta,source FROM creator_versions WHERE id=? ORDER BY rev DESC',id))
      .map(({rev,created,meta,source})=>({rev,created,source,name:JSON.parse(meta).name}))})
  }
  if(!write)return bad('Unknown operation.',404)
  if(action==='report'){
    if(!visitor||!validId(id))return bad('Open a shared build to report it.')
    const {reason,rev}=await raw(request)
    if(!['Obstruction','Misleading place','Inappropriate content','Performance','Rights or credit','Other'].includes(reason)||!Number.isSafeInteger(rev))return bad('Choose a report reason.')
    const r=await q('SELECT id FROM creator_versions WHERE id=? AND rev=?',id,rev).first()
    if(!r&&sample?.place.rev!==rev)return bad('Unknown revision.',404)
    await q('INSERT OR IGNORE INTO creator_reports VALUES(?,?,?,?,?)',id,rev,visitor,reason,now).run()
    return json({ok:true})
  }
  if(action==='notice'){
    if(!visitor)return bad('Open this kit from the map.')
    let data,site
    const atlas=await catalog(assets)
    try{
      // The geographic receipt includes the full inherited perimeter.
      data=await raw(request,24576)
      site=siteFor(atlas,data.selection)
    }catch(e){return bad(e.message||'Choose an available site.')}
    const key=await digest('local-kit/1|'+visitor+'|'+selectionKey(site.selection))
    const current=await snapshots()
    const conflict=occupied(site,current)
    if(conflict&&!(conflict.id===data.edit&&conflict.own))return bad('Already built · '+conflict.name+'. Choose another place.',409)
    const refusal=await guardGeography(geo,atlas,site,current,{revision:!!conflict})
    if(refusal)return refusal
    const when=()=>q('SELECT issued FROM creator_kits WHERE visitor=? AND selection=?',visitor,key).first()
    // Historical slot and abuse counts only. No public interest signal,
    // draft contents, raw coordinates or rights are created by this request.
    const result=await q('INSERT INTO creator_kits SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM creator_kits WHERE visitor=? AND selection=?) OR (SELECT COUNT(*) FROM creator_kits WHERE visitor=? AND issued>?)<80 ON CONFLICT(visitor,selection) DO UPDATE SET downloaded=downloaded+excluded.downloaded, issued=CASE WHEN downloaded=0 AND excluded.downloaded=1 THEN excluded.issued ELSE issued END',
      visitor,key,groupOf(site),'{}',now,testing?0:1,visitor,key,visitor,now-day).run()
    if(!result.meta.changes)return bad('Too many new places today. You can still download an existing kit.',429)
    const received=await when()
    return json({issued:received.issued,until:null,now})
  }
  if(action==='upload'){
    if(!visitor)return bad('Open the map first.')
    const {category}=await raw(request)
    if(!['area','interior'].includes(category))return bad('Choose an area or interior.')
    await event('creator_upload',category).run()
    return json({ok:true})
  }
  if(!['publish','rollback'].includes(action))return bad('Unknown operation.',404)
  if(!uid)return bad('Sign in with ChatGPT to publish.',401)
  if(!guest&&!admin&&!(await profile()))return bad('Choose a public handle to publish.',403)
  const rollback=action==='rollback'
  let input
  try{input=await raw(request,maxBytes+2048)}
  catch{return bad('Upload one .br.json package, no larger than '+maxBytes/1024+' KiB.')}
  if(!input||typeof input!=='object'||(id&&!validId(id))||rollback&&!id)return bad('Check this build link.')
  const atlas=await catalog(assets)
  const publicId=id||guest?.target||crypto.randomUUID()
  for(let attempt=0;attempt<4;attempt++){
    // The trigger advances this monotonic number inside the insert itself.
    // Retry an unrelated concurrent write. Never accept a stale ownership,
    // revision or overlap decision. No check-then-write reservation.
    const {seq}=await q('SELECT COALESCE(MAX(seq),0) seq FROM map_revision').first()
    const previous=id?await field(q,id):null
    if(id&&(!previous||previous.uid!==uid&&!(admin&&rollback)))return bad('Only the original creator can update this place.',403)
    if(guest&&await q('SELECT id FROM creator_holds WHERE id=?',publicId).first())
      return bad('This area is under review. Keep your draft and contact the map owner.',409)
    if(previous&&await q('SELECT batch FROM city_parts WHERE id=?',id).first())
      return bad('This chunk belongs to a connected build. Its seams cannot be changed independently.',409)
    if(previous&&previous.rev!==input.revision)return bad('A newer version is live. Download it before editing again.',409)
    let candidate=input.package
    if(rollback){
      if(!Number.isSafeInteger(input.to)||input.to<1||input.to>=previous.rev)return bad('Choose an older version.')
      const edition=await q('SELECT body FROM creator_versions WHERE id=? AND rev=?',id,input.to).first()
      if(!edition)return bad('That revision is unavailable.',404)
      candidate=JSON.parse(edition.body)
    }
    let site,pkg,play
    try{
      site=siteFor(atlas,candidate?.selection)
      if(previous&&JSON.parse(previous.meta).contract!==contractOf(site))
        return bad('Update refused. Keep the approved footprint, doorway and connections.',409)
      // Any fixed seam must already have been presented in the preview.
      ;({package:pkg,play}=checkPackage(candidate,site,false))
      if(pkg.update){
        if(!previous||pkg.update.id!==id||pkg.update.revision!==previous.rev)
          return bad('Update refused. Use a fresh kit from the original place. Your draft is safe.',409)
        // The base revision describes the upload, never the active scene.
        delete pkg.update
      }
    }catch(e){return bad(e.message||'Check the package.')}
    // A lost response must not make a second guest place or grant access
    // to the current occupant of a different footprint.
    if(guest&&!id){
      const existing=await field(q,publicId)
      if(existing){
        if(existing.uid===uid&&existing.rev===1&&existing.body===JSON.stringify(pkg))
          return json({id:publicId,rev:1,href:'/?build='+publicId})
        return bad('This editing key already belongs to a different submission. Reopen the original area.',409)
      }
    }
    const list=await snapshots()
    const conflict=occupied(site,list,id)
    if(conflict)return bad('Already built · '+conflict.name+'. Your draft is saved. Pick another location and rebase it.',409)
    const refusal=await guardGeography(geo,atlas,site,list,{revision:!!previous})
    if(refusal)return refusal
    const rev=(previous?.rev||0)+1
    let r
    try{r=await q('INSERT INTO creator_versions (id,rev,uid,created,category,meta,body,source) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COALESCE(MAX(seq),0) FROM map_revision)=?',
      publicId,rev,previous?.uid||uid,now,groupOf(site),JSON.stringify(metadata(site,pkg,play)),JSON.stringify(pkg),rollback?input.to:0,seq).run()}catch(e){return publicationError(e)}
    if(r.meta.changes)return json({id:publicId,rev,href:'/?build='+publicId})
  }
  return bad('The map changed during the check. Your draft is safe. Try Publish again.',409)
}

// One-time import of the two approved public places. A production profile is
// bound by its verified digest, never by a user-supplied handle or visitor ID.
// Scope this to the production bundle. Never overwrite an update or rollback.
const previewOrigin='https://base-reality-first-three.claynoodle64.chatgpt.site'
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('')
async function approvedBody(item){
  if(item.package)return item.package
  // Fetch only the public, signed-out revision. Forward no cookies or headers.
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5500)
  try{
    const response=await fetch(previewOrigin+'/api/creator/play?id='+item.id,{redirect:'error',signal:controller.signal})
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('Release source unavailable')
    const {place,package:pkg}=await raw(response,maxBytes+8192)
    if(place.id!==item.id||place.rev!==item.rev||place.by!==item.by||place.created!==item.created||
        await sha(JSON.stringify(pkg).slice(0,1600))!==item.prefixHash)throw Error('Release revision changed')
    return pkg
  }finally{clearTimeout(timer)}
}
export async function installApproved(db,assets,areas,requested){
  const approval=assets.approved
  if(!approval)return
  const q=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql)
  const rows=async(...args)=>(await q(...args).all()).results
  const existing=new Set((await rows('SELECT id FROM creator_versions WHERE rev=1 AND id IN (?,?)',...approval.items.map(i=>i.id))).map(i=>i.id))
  for(const item of approval.items){
    if(existing.has(item.id)||requested&&item.id!==requested)continue
    try{
      const owner=await q('SELECT uid FROM profiles WHERE handle=?',item.by.slice(1)).first()
      if(!owner||await sha('push5-v17:'+owner.uid)!==approval.profileCheck)throw Error('Release owner unavailable')
      const data=await approvedBody(item),atlas=await catalog(assets)
      const site=siteFor(atlas,item.meta.selection)
      const pkg=checkPackage(data,site,false).package
      const meta=JSON.stringify(metadata(site,pkg))
      if(meta!==JSON.stringify(item.meta)||pkg.update)throw Error('Changed footprint or credit')
      const {seq}=await q('SELECT COALESCE(MAX(seq),0) seq FROM map_revision').first()
      const current=(await rows('SELECT id,meta FROM creator_current')).map(r=>({...JSON.parse(r.meta),id:r.id}))
      if(current.some(r=>r.id===item.id))continue
      if(occupied(site,[...current,...await legacy(rows,areas,assets)]))throw Error('Location occupied')
      const result=await q('INSERT OR IGNORE INTO creator_versions (id,rev,uid,created,category,meta,body,source) SELECT ?,1,?,?,?,?,?,0 WHERE (SELECT COALESCE(MAX(seq),0) FROM map_revision)=?',
        item.id,owner.uid,item.created,groupOf(site),meta,JSON.stringify(pkg),seq).run()
      if(!result.meta.changes&&!await field(q,item.id))throw Error('Map changed')
    }catch(error){
      console.warn('Approved place pending',item.id,String(error).slice(0,100))
      if(requested===item.id&&!item.package)return previewOrigin+'/?build='+item.id
    }
  }
}
