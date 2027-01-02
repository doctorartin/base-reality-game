// Only the small, explicitly constructed check context goes to diagnostics.
// The location, name, private draft and the browser's storage keys stay local.
import {inProgress,recentBuild} from './build-activity.js'
import {areaOf} from './contract.js'
import {cityFootprint} from './city-plan.js'
import {siteFor} from './site.js'
import {newBuildId} from './build-saves.js'

export const startAttempt=(row={},flow='import')=>({
  build:row.build||newBuildId(),attempt:newBuildId(),resumed:!!row.resumed,
  scope:row.scope||'unknown',flow,trial:!!row.trial
})
// A kit can suggest a file without limiting what the builder imports.
// An explicit revision is always constrained to the verified original.
// Construct it from trusted metadata, never an old picker's preferredOnly
// flag, repair state or filename carried by a previous release.
export function revisionTarget(row){
  const plan=row.cityPlan||row.expectedPlan
  return {revisionOf:row.revisionOf||row.id,build:row.build,resumed:row.resumed,scope:row.scope,
    expectedPlan:plan,selection:plan?undefined:row.selection||row.package?.selection}
}
export function locationFor(sites,scope,region){
  const site=sites[0]
  const area=Math.round(sites.reduce((n,s)=>{
    const [l,t,r,b]=s.bounds
    return n+(s.outline?areaOf(s.outline):(r-l)*(b-t))
  },0))
  const ring=sites.length>1?cityFootprint(sites):site.ring
  const pin=sites.length>1?ring.reduce(([x,y],[a,b])=>[x+a/ring.length,y+b/ring.length],[0,0]):site.mark
  return {area,ring,pin,region,scope}
}
export function localLocation(row,atlas){
  if(row.pin&&row.area&&row.ring)return row
  const plan=row.cityPlan||row.expectedPlan,scope=plan?.scale||(row.selection?.kind==='interior'?'interior':'block')
  const sites=(plan?.chunks||[row.selection]).map(s=>siteFor(atlas,s))
  return {...row,...locationFor(sites,scope,row.name)}
}

// A failed revision cannot displace the last known playable entry. An older
// revision remains accessible in All drafts, including its original file.
export function groupDrafts(rows){
  const restored=new Set(rows.filter(d=>d.restoredFrom).map(d=>d.restoredFrom))
  const playable=rows.filter(d=>(d.playable||d.verifiedLegacy)&&!d.stale&&!d.kit)
  const ready=new Set(playable.map(d=>d.build).filter(Boolean))
  const links=new Set(rows.filter(d=>!d.kit&&d.build&&!d.pending&&!d.error&&!d.stale&&!d.offline).map(d=>d.build))
  // A door kit reopens a particular entrance. Its returned file plays the
  // whole street. Keep both actions in the list and count them consistently.
  const choices=rows.filter(d=>!restored.has(d.id)&&(!d.kit||d.room||d.shared||!links.has(d.build)))
  const newest=choices.find(d=>!d.stale&&!d.error&&!d.pending&&(d.playable||d.verifiedLegacy||!ready.has(d.build)))||choices[0]
  const seen=new Set()
  const unique=d=>{
    const ref=d.build||d.id
    if(seen.has(ref)||!d.pin)return false
    seen.add(ref);return true
  }
  const markers=playable.filter(unique)
  // Receipts have a yellow outline, but are never playable markers. Keep
  // published entries and receipts superseded by a package out of this set.
  const started=choices.filter(d=>d.kit&&!d.shared&&!d.stale&&!d.legacy&&d.ring?.length&&unique(d))
  return {choices,newest,markers,started}
}
// Only a committed, checked local package can become a preview. The kit
// can remain in the index after its return was deleted or superseded.
export const validLocal=d=>!d.kit&&!d.shared&&!d.pending&&!d.error&&!d.stale&&!d.offline&&!d.trial&&!d.progress&&!d.missingPart&&!d.conflict
export function exactBuild(rows,target){
  if(!target)return
  const same=rows.find(r=>r.id===target.id&&!r.shared)
  if(!target.kit||!target.build)return same
  // Resolve the single return of this kit if it finished between the
  // pointer press and the storage read. Never follow a different revision.
  return rows.find(r=>!r.revisionOf&&!r.edit&&r.build===target.build&&r.navigation===target.navigation&&
    (validLocal(r)||!r.kit&&r.conflict&&r.error&&!r.shared))||same
}
export function hudBuild(local,pinned,now){
  if(!local)return
  const picked=exactBuild(local.rows,pinned)
  const active=r=>r.kit&&!r.stale&&!r.shared&&(recentBuild(r,now)||r.returnStage==='received')
  if(picked&&(active(picked)||validLocal(picked)&&!picked.playable))return picked
  return local.choices.find(active)||picked||local.newest||local.choices[0]
}
export function buildStatus(row,now,failed=false){
  if(!row)return {state:'idle',label:'Build'}
  const stopped=label=>({state:'attention',label})
  if(row.conflict||row.returnBlocked)return stopped('Area taken')
  if(row.error||row.pending||row.missingPart||row.offline)return stopped('Check build')
  if(row.stale)return stopped('Needs update')
  if(!row.kit){
    if(row.playable||row.verifiedLegacy)return {state:'review',label:'Review build'}
    if(validLocal(row)&&row.mapPin&&!row.legacy&&['matched','standalone'].includes(row.status))
      return {state:'ready',label:'Preview ready'}
    return stopped('Check build')
  }
  const stage=row.returnStage
  if(stage==='revoked')return stopped('Return off')
  if(stage==='saved')return stopped('Saved ZIP')
  if(stage==='expired'||row.returnEnd<=now)return stopped('Pass expired')
  if(failed||row.returnFailed)return stopped('Check return')
  if(stage==='received')return {state:'checking',label:'Checking file'}
  if(inProgress(row)){
    const value=row.report?.percent
    const part=Number.isInteger(value)&&value>=0&&value<=100?' '+value+'%':''
    if(!recentBuild(row,now))return stopped(part?'Last'+part:'No update')
    if(value===100)return {state:'waiting',label:'Awaiting file'}
    return {state:'building',label:'Building'+part}
  }
  if(row.startedAt||row.checkedAt||stage==='started'||stage==='checking')return stopped('Reports off')
  return {state:'resume',label:'Resume build'}
}
export function previewName(row){
  const name=row.buildName||row.region||row.name||'your build'
  const label=name.replace(/(?: · | )(?:(?:city )?centre|block|custom district)$/i,'')||name
  if(row.kit&&Number.isInteger(row.room?.house)&&Number.isInteger(row.room.entrance))
    return label+' · Building '+(row.room.house+1)+' · Door '+(row.room.entrance+1)
  return label
}

// Group by the complete submitted selection, including the entrance and
// original perimeter. Names, approximate centres and file names are not IDs.
const ordered=value=>value&&typeof value==='object'&&!Array.isArray(value)?
  Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])):value
export function areaVersions(rows){
  const groups=new Map()
  for(const d of rows){
    const plan=d.cityPlan||d.expectedPlan
    const site=plan?.chunks?.length?[plan.cityId,plan.scale,plan.chunks.map(ordered)]:
      d.selection?[ordered(d.selection),d.room?.house,d.room?.entrance]:null
    const key=site&&!d.error&&!d.pending&&!d.stale&&!d.shared&&!d.renewCity&&!d.trial?
      JSON.stringify([site,d.ring]):'single:'+d.id
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(d)
  }
  return [...groups.values()].map(group=>group.sort((a,b)=>
    Number(!!a.kit)-Number(!!b.kit)||(b.date||0)-(a.date||0)))
}
