import {bounded} from './scene.js'
import {platforms} from '../src/input-context.js'
import {outcomes,validCheck,failure} from '../src/creator/check-codes.js'

const day=t=>new Date(t).toISOString().slice(0,10)
const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&day(Date.parse(s))===s
const fields='release,platform,mode,flow,scope,step,file,size,version'

// This route runs before visitor/analytics identity lookup in api(). Auth
// is used only for owner read access and exclusion, never as a grouping key.
export async function buildChecksApi(request,{admin,testing,write,url,now,source,q,rows,batch,json,bad}){
  const today=day(now),start=day(now-29*86400000)
  const expire=()=>q('DELETE FROM builder_checks WHERE day<?',start)
  if(!write){
    if(!admin)return bad('Owner access required.',403)
    const from=url.searchParams.get('from')??start,to=url.searchParams.get('to')??today
    if(!date(from)||!date(to)||from>to)return bad('Check the date range.')
    await expire().run()
    const results=await rows(`SELECT ${fields},sum(hits) hits FROM builder_checks
      WHERE day BETWEEN ? AND ? GROUP BY ${fields} ORDER BY hits DESC,step LIMIT 2001`,from,to)
    return json({outcomes,rows:results.slice(0,2000),truncated:results.length>2000,start})
  }
  if(testing)return json({excluded:true})
  const refuse=()=>bad('Invalid check report.')
  if(url.search||request.headers.get('content-type')!=='application/json')return refuse()
  let data
  try{data=JSON.parse(new TextDecoder().decode(await bounded(request.body,4096)))}catch{return refuse()}
  if(!data||Object.keys(data).sort().join(' ')!=='checks mode platform'||
      !platforms.includes(data.platform)||!['optin','once'].includes(data.mode)||
      !Array.isArray(data.checks)||!data.checks.length||data.checks.length>16||!data.checks.every(validCheck)||
      data.mode==='once'&&(data.checks.length!==1||!failure(data.checks[0].step)))return refuse()
  const release=/^[a-f0-9]{64}$/.test(source)?source.slice(0,12):'local'
  // The day and deployed source fingerprint come from the Worker.
  await batch([expire(),...data.checks.map(r=>q(`INSERT INTO builder_checks(day,${fields},hits)
    VALUES(?,?,?,?,?,?,?,?,?,?,1) ON CONFLICT DO UPDATE SET hits=hits+1`,
    today,release,data.platform,data.mode,r.flow,r.scope,r.step,r.file,r.size,r.version))])
  return json({ok:true})
}
