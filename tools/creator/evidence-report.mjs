// Read only authorized builder_attempts pages on stdin. The aliases are
// used solely to group a kit in memory. Never print rows or parse errors.
import {pathToFileURL} from 'node:url'
import {builderReport} from '../../src/creator/builder-evidence.js'

const total=(rows,test=()=>true)=>rows.reduce((n,r)=>n+(test(r)?r.hits:0),0)
function summary(data){
  const limited=data.partial||!!data.fullDays.length
  const metrics=(n,d)=>({count:n,of:d,percent:d&&!limited?Math.round(1000*n/d)/10:null})
  const breakdown={}
  for(const key of new Set(data.outcomes.map(r=>r.stage))){
    const rows=data.outcomes.filter(r=>r.stage===key),n=total(rows)
    breakdown[key]={}
    for(const result of ['success','failed','canceled','interrupted','abandoned','unknown'])
      breakdown[key][result]=metrics(total(rows,r=>r.result===result),n)
  }
  const kits={},nk=total(data.kits)
  for(const field of ['mature','resumedLater','chooser','chosen','matched','playable','published'])
    kits[field]=metrics(total(data.kits,r=>r[field]),nk)
  const codes=new Map(),navigation={}
  for(const r of data.stages){
    if(r.flow==='navigation')navigation[r.step]=(navigation[r.step]||0)+r.hits
    else if(r.error)codes.set(r.step,(codes.get(r.step)||0)+r.hits)
  }
  return {attempts:total(data.attempts),kits,breakdown,navigation,failures:Array.from(codes).sort((a,b)=>b[1]-a[1])}
}
export function evidenceReport(input,options={}){
  if(!Array.isArray(input))throw Error('Use an array of builder_attempts pages or rows.')
  const pages=input.some(v=>v?.table_name)?input:[]
  if(pages.some(p=>p?.table_name!=='builder_attempts'||!Array.isArray(p?.rows)))throw Error('Unexpected reader table.')
  const partial=!!(pages.length&&(pages[0].offset!==0||pages.at(-1).has_more||
    pages.some((p,i)=>p.model_projection?.truncated||p.model_projection?.truncated_values||
      p.model_projection?.omitted_rows||p.model_projection?.omitted_columns||
      i&&pages[i-1].model_projection?.next_offset!==p.offset)))
  const data=builderReport(pages.length?pages.flatMap(p=>p.rows):input,{...options,partial})
  return {...data,summary:summary(data),
    note:'Voluntary attempts only. ZIP trigger does not confirm delivery. Missing observations are unknown. Times use coarse receipt buckets. A first playable chunk does not establish completion of a whole city.'}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const chunks=[]
    let bytes=0
    for await(const part of process.stdin){
      bytes+=part.length
      if(bytes>24*1024*1024)throw Error()
      chunks.push(part)
    }
    console.log(JSON.stringify(evidenceReport(JSON.parse(Buffer.concat(chunks).toString('utf8'))),null,2))
  }catch{
    console.error('Use authorized builder_attempts rows or pages as a JSON array on stdin.')
    process.exitCode=1
  }
}
