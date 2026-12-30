// Offline companion to the owner's Sites table reader. Pipe in only
// replay_sessions rows. No network, files, identities, proof or payloads.
import {aggregate,projectedSummary,builderPath,ending} from '../../src/replay/evidence.js'
import {campaigns,platforms} from '../../src/play-events.js'
import {pathToFileURL} from 'node:url'

const read=x=>{try{return typeof x==='string'?JSON.parse(x):x}catch{}}
const live=7*86400000
const snippets=s=>Array.isArray(s?.steps)?s.steps.filter(e=>Array.isArray(e)&&e.length===3&&
  Number.isSafeInteger(e[0])&&e[0]>=0&&e[0]<=1800000&&e.slice(1).every(k=>typeof k==='string'&&/^[a-z_.0-9]{1,42}$/i.test(k))):[]
export function report(input,{now=Date.now(),release,platform,source,examples=0}={}){
  const rows=Array.isArray(input)?input:[input]
  const pages=rows.some(x=>x?.table_name)?rows:[]
  if(pages.some(x=>x?.table_name!=='replay_sessions'||!Array.isArray(x.rows)))throw Error('Expected replay_sessions')
  const selected=pages.length?pages.flatMap(x=>x.rows):rows
  const partial=!!(pages.length&&(pages[0].offset||pages.at(-1).has_more||
    pages.some((p,i)=>i&&pages[i-1].model_projection?.next_offset!==p.offset)))
  const ids=new Set(),bySource=new Map(),history=[],visits=[],pagesInScope=[]
  let grants=0,emptyGrants=0,skipped=0,short=0,duplicates=0,lost=0,unreadable=0
  for(const row of selected){
    // Test pages never contribute even as prior pages or duplicate counts.
    const ownerTest=row?.source==='owner_qa'
    if(ownerTest!==(source==='owner_qa'))continue
    if(!row||row.v!==1||!Number.isSafeInteger(row.started)||row.started<=now-live||row.started>now||
       typeof row.release!=='string'||!/^[a-f0-9]{12}$/.test(row.release)||!platforms(row.platform)||(!ownerTest&&!campaigns(row.source))||
       !/^[a-f0-9]{32}$/.test(row.id)||!Number.isSafeInteger(row.part)||row.part<0||row.part>48){skipped++;continue}
    if((release&&row.release!==release)||(platform&&row.platform!==platform))continue
    const matches=!source||row.source===source
    if(ids.has(row.id)){duplicates++;continue}
    ids.add(row.id);if(matches)grants++
    if(!row.part){if(matches)emptyGrants++;continue}
    const compact=read(row.outline)
    let s=read(row.summary)
    if(s?.v!==1||!s.features||!s.signals){
      s=projectedSummary(row.stages)
      if(!s){if(matches)unreadable++;continue}
      if(compact?.ending==='exit')s.lifecycle='leave'
      if(compact?.ending==='hidden')s.lifecycle='hidden'
      if(compact?.ending==='open')s.lifecycle='open'
      if(compact?.gap===true)s.gaps=1
      if(matches)short++
    }
    const {id,prior,via,started,release:build}=row
    const record={id,prior,via,started,release:build,summary:s,lost:row.lost}
    pagesInScope.push(record)
    if(!matches)continue
    const group=[row.release,row.platform,row.source].join('/')
    const cohort=bySource.get(group)||[]
    cohort.push({summary:s,lost:row.lost})
    bySource.set(group,cohort)
    visits.push(record)
    if(s.gaps||row.lost)lost++
    if(!examples)continue
    const diag=s.projected?compact:s
    const steps=snippets(diag)
    if(steps.length){
      history.push({group,start:row.started,steps:steps.length>12?[...steps.slice(0,3),...steps.slice(-9)]:steps,
        omitted:(Number.isSafeInteger(diag.omitted)?diag.omitted:0)+Math.max(0,steps.length-12),
        ending:ending(s),partial:!!(s.projected||s.gaps||row.lost||ending(s)!=='exit')})
    }
  }
  const sample=history.sort((a,b)=>b.start-a.start).slice(0,Math.max(0,Math.min(5,examples)))
    .map(({start,...example})=>example)
  const cohorts=[...bySource].map(([group,visits])=>{
    const {rows,bottlenecks,totals,capture}=aggregate(visits)
    const active=visits.map(r=>r.summary.signals.activeAtPulseMs).filter(Number.isFinite)
    const performance={visitsWithPulse:active.length,avgActiveAtLastPulseMs:active.length?
      Math.round(active.reduce((a,b)=>a+b,0)/active.length):null,
      fpsSamples:totals.fpsSamples||0,meanSampledFps:totals.fpsSamples?Math.round(totals.fpsSum/totals.fpsSamples):null}
    return {group,visits:visits.length,performance,signals:totals,capture,
      unresolved:bottlenecks.slice(0,4).map(r=>[r.key,r.failedAfterAttempt,r.attempted]),
      featureCounts:rows.filter(r=>r.attempted||r.shown).map(r=>[r.key,r.shown,r.attempted,r.succeededAfterAttempt,r.noOutcome])}
  })
  return {schema:'br-evidence-1',partial,grants,emptyGrants,skipped,duplicates,unreadable,short,lost,
    note:'Consented visits only. Gaps and missing results are unknown. Short rows contribute flags only. Times are page milliseconds. Active at last pulse is a lower bound among visits with pulses. FPS is sampled.',
    cohortFormat:'release/device/channel · feature, shown, tried, completed, unknown · errors, unresolved, tried',
    ...aggregate(visits),builder:builderPath(visits,pagesInScope),cohorts,sample}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const options={}
    for(const arg of process.argv.slice(2)){
      const match=/^--(examples|release|platform|source)=([a-z0-9]+|owner_qa)$/.exec(arg)
      if(!match||(match[2]==='owner_qa'&&match[1]!=='source'))throw Error()
      options[match[1]]=match[1]==='examples'?Number(match[2]):match[2]
    }
    const buffers=[]
    let size=0
    for await(const part of process.stdin){
      size+=part.length
      if(size>32*1024*1024)throw Error()
      buffers.push(part)
    }
    const input=JSON.parse(Buffer.concat(buffers).toString('utf8'))
    console.log(JSON.stringify(report(input,options),null,2))
  }catch{
    console.error('Use replay_sessions rows or reader pages as JSON on stdin. Optional --platform=mobile --source=x --release=… --examples=3.')
    process.exitCode=1
  }
}
