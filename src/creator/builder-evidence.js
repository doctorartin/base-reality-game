// Shared by the owner endpoint and the in-memory Sites table reader.
// Projections contain only allowlisted counts. No aliases leave this code.
import {platforms} from '../input-context.js'
import {validLinkedCheck,linkedFailure,alias,browserClasses,linkedSteps} from './check-codes.js'

export const perDay=256
const minute=60000,day=86400000
const utc=t=>new Date(t).toISOString().slice(0,10)
const parse=value=>{
  try{
    const obj=typeof value==='string'?JSON.parse(value):value
    if(obj&&typeof obj==='object'&&!Array.isArray(obj))return obj
  }catch{}
}
const first=(steps,keys)=>keys.find(key=>Object.hasOwn(steps,key))
const valid=['package.valid','package.combined'],saved=['storage.saved','storage.batch']
const playable=['preview.playable','preview.first_chunk']
// A stage's denominator is an observed entry into that stage. An offline
// response or lost follow-up cannot fill in a missing attempt or success.
const transitions=[
  ['open',['build.open'],['area.selected'],/^$/],
  ['kit',['kit.requested'],['kit.triggered'],/^kit\.(prepare|download)_failed$/],
  ['prepare',['kit.requested'],['kit.prepared'],/^kit\.prepare_failed$/],
  ['kitSave',['kit.prepared'],['kit.saved'],/^kit\.storage_failed$/],
  ['trigger',['kit.prepared'],['kit.triggered'],/^kit\.download_failed$/],
  ['again',['kit.again'],['kit.triggered'],/^kit\.download_failed$/],
  ['picker',['chooser.open'],['chooser.selected'],/^$/],
  ['validation',['chooser.selected'],valid,/^(file|json|package|registry)\./],
  ['save',valid,saved,/^(site|storage)\./],
  ['confirm',saved,['preview.requested'],/^preview\./],
  ['preview',['preview.requested'],playable,/^preview\./],
  ['loaded',['preview.requested'],['preview.opened'],/^preview\./],
  ['playable',['preview.opened'],playable,/^preview\./],
  ['recovery',['draft.recovered'],playable,/^preview\./],
  ['publish',['publish.attempt'],['publish.complete'],/^(publish|signin)\./],
  ['submission',['publish.started'],['publish.complete'],/^publish\./]
]
const interruptions=['upload.interrupted','package.interrupted']
function outcome(steps,key,targets,errors){
  if(first(steps,targets))return 'success'
  if(key==='picker'&&first(steps,['chooser.cancel']))return 'canceled'
  if(Object.keys(steps).some(k=>errors.test(k)&&linkedFailure(k)&&
    !['package.interrupted','publish.network'].includes(k)))return 'failed'
  if(['kit','prepare','kitSave','trigger','again'].includes(key)&&first(steps,['kit.interrupted'])||
      ['picker','validation','save'].includes(key)&&first(steps,interruptions))return 'interrupted'
  if(first(steps,['build.abandoned']))return 'abandoned'
  return 'unknown'
}
function totals(){
  const groups=new Map()
  return {
    add(record){
      const key=JSON.stringify(record)
      const current=groups.get(key)
      if(current)current.hits++
      else groups.set(key,{...record,hits:1})
    },
    rows:()=>Array.from(groups.values()).sort((a,b)=>b.hits-a.hits)
  }
}
function unpack(row,now){
  if(!row||!alias(row.attempt)||!alias(row.build)||typeof row.release!=='string'||
     !/^(?:local|[0-9a-f]{12})$/.test(row.release)||!platforms.includes(row.platform)||
     !browserClasses.includes(row.browser)||![0,1].includes(row.resumed))return
  const steps=parse(row.steps),times=parse(row.latency)
  if(!steps||!times||!Object.keys(steps).length||Object.keys(times).some(k=>!Object.hasOwn(steps,k)))return
  const {release,platform,browser,resumed,scope,file,size,version,flow}=row
  for(const [step,t] of Object.entries(steps)){
    if(!Number.isSafeInteger(t)||t<Math.floor(row.slot/perDay)*1440||t>Math.floor(now/minute)||
      !validLinkedCheck({step,flow,scope,file,size,version,build:row.build,attempt:row.attempt,
        resumed:!!resumed,latency:times[step]??'unknown',count:false}))return
  }
  return {steps,times,group:{release,platform,browser,scope,resumed},file,size,version,flow,build:row.build}
}
const gap=(before,after)=>after==null?'unknown':after-before<5?'under5m':after-before<60?'5to60m':
  after-before<1440?'1to24h':'over24h'
// One first observed ZIP trigger per alias. A bare unmatched upload never
// implies a kit conversion, even if a different kit is open in this tab.
function kitReach(list,now){
  let origin,start=Infinity
  for(const row of list){
    const t=row.steps['kit.triggered']
    if(t<start){origin=row;start=t}
  }
  if(!origin)return
  const evidence=list.filter(r=>!Object.hasOwn(r.steps,'package.unmatched'))
  function after(t,...names){
    if(t==null)return
    let time
    for(const row of evidence)for(const step of names){
      const seen=row.steps[step]
      if(seen>=t&&(time==null||seen<time))time=seen
    }
    return time
  }
  const chooser=after(start,'chooser.open')
  const picked=after(start,'chooser.selected')
  const matched=after(picked,'package.matched')
  const played=after(matched,...playable)
  const published=after(played,'publish.complete')
  return {...origin.group,mature:Math.floor(now/minute)-start>=1440,
    resumedLater:after(start,'kit.resumed')!=null,chooser:chooser!=null,
    chosen:picked!=null,matched:matched!=null,playable:played!=null,published:published!=null,
    toPicker:gap(start,chooser),toFile:gap(start,picked),toPlayable:gap(start,played),
    fileToPlay:gap(picked,played),playToPublish:gap(played,published)}
}
export function builderReport(rows,{now=Date.now(),from='',to='',partial=false}={}){
  const min=utc(now-6*day),max=utc(now)
  const start=from>min?from:min,end=to&&to<max?to:max
  const stages=totals(),outcomes=totals(),kits=totals(),attempts=totals()
  const byBuild=new Map(),seen=new Set(),full=new Set()
  let skipped=0,duplicates=0
  for(const row of rows){
    if(!Number.isSafeInteger(row?.slot)||row.slot<0||row.slot>Math.floor(now/day)*perDay+perDay-1||
        row.day!==utc(Math.floor(row.slot/perDay)*day)){skipped++;continue}
    if(row.day<start||row.day>end)continue
    const data=unpack(row,now)
    if(!data){skipped++;continue}
    const id=row.attempt+row.flow
    if(seen.has(id)){duplicates++;continue}
    seen.add(id)
    if(row.slot%perDay===perDay-1)full.add(row.day)
    const {steps,times,group,flow,file,size,version}=data
    if(flow!=='navigation')attempts.add({...group,flow})
    for(const step of Object.keys(steps))stages.add({...group,flow,step,file,size,version,
      latency:times[step]||'unknown',error:linkedFailure(step)&&!['package.interrupted','publish.network'].includes(step)})
    for(const [key,entry,targets,errors] of transitions){
      if(first(steps,entry))outcomes.add({...group,flow,stage:key,result:outcome(steps,key,targets,errors)})
    }
    if(!byBuild.has(data.build))byBuild.set(data.build,[])
    byBuild.get(data.build).push(data)
  }
  for(const group of byBuild.values()){
    // Preparing a kit intentionally starts a new attempt on the same
    // build. Limit this one transition to the same selection alias.
    const requests=group.map(r=>r.steps['kit.requested']).filter(Number.isInteger)
    for(const row of group)if(first(row.steps,['area.selected'])){
      const success=requests.some(t=>t>=row.steps['area.selected'])
      outcomes.add({...row.group,flow:row.flow,stage:'area',result:success?'success':
        first(row.steps,['build.abandoned'])?'abandoned':'unknown'})
    }
    const reach=kitReach(group,now)
    if(reach)kits.add(reach)
  }
  return {schema:'builder-evidence-1',start,end,perDay,fullDays:[...full].sort(),
    partial:!!(partial||skipped||duplicates),skipped,duplicates,labels:linkedSteps,
    attempts:attempts.rows(),stages:stages.rows(),outcomes:outcomes.rows(),kits:kits.rows()}
}
