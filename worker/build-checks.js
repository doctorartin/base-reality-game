import {bounded} from './scene.js'
import {platforms} from '../src/input-context.js'
import {inputGrant,outcomes,validCheck,failure,helpAnswer,validLinkedCheck,linkPermission,browserClasses} from '../src/creator/check-codes.js'
import {builderReport,perDay} from '../src/creator/builder-evidence.js'

const day=t=>new Date(t).toISOString().slice(0,10)
const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&day(Date.parse(s))===s
const fields='release,platform,mode,flow,scope,step,file,size,version'
const counter=`INSERT INTO builder_checks(day,${fields},hits) SELECT ?,?,?,?,?,?,?,?,?,?,1`
const increment=' ON CONFLICT DO UPDATE SET hits=hits+1'

// One summary row per attempt, no persistent event stream. Allocate a
// bounded slot within the current UTC day in the same SQL statement.
// Updates at the daily limit can finish previously admitted work. The
// first observation of each stage wins even if a packet arrives twice.
const store=`WITH room(id) AS (
  SELECT coalesce((SELECT slot FROM builder_attempts WHERE attempt=? AND flow=?),max(slot)+1,?)
  FROM builder_attempts WHERE slot BETWEEN ? AND ?
)
INSERT INTO builder_attempts(slot,day,release,platform,browser,build,attempt,flow,scope,resumed,file,size,version,suffix,detected,steps,latency)
SELECT id,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? FROM room WHERE id<=?
ON CONFLICT(attempt,flow) DO UPDATE SET
  build=CASE WHEN coalesce(json_extract(excluded.steps,'$."package.matched"'),
                           json_extract(excluded.steps,'$."package.unmatched"')) IS NOT NULL
             THEN excluded.build ELSE builder_attempts.build END,
  scope=CASE WHEN excluded.scope='unknown' THEN builder_attempts.scope ELSE excluded.scope END,
  resumed=CASE WHEN coalesce(json_extract(excluded.steps,'$."package.matched"'),
                              json_extract(excluded.steps,'$."package.unmatched"')) IS NOT NULL
               THEN excluded.resumed
               WHEN coalesce(json_extract(builder_attempts.steps,'$."package.matched"'),
                             json_extract(builder_attempts.steps,'$."package.unmatched"')) IS NOT NULL
               THEN builder_attempts.resumed ELSE max(builder_attempts.resumed,excluded.resumed) END,
  file=CASE WHEN excluded.file='unknown' THEN builder_attempts.file ELSE excluded.file END,
  size=CASE WHEN excluded.size='unknown' THEN builder_attempts.size ELSE excluded.size END,
  version=CASE WHEN excluded.version='unknown' THEN builder_attempts.version ELSE excluded.version END,
  suffix=COALESCE(builder_attempts.suffix,excluded.suffix),
  detected=COALESCE(NULLIF(builder_attempts.detected,'unknown'),excluded.detected,builder_attempts.detected),
  steps=json_patch(excluded.steps,builder_attempts.steps),
  latency=json_patch(excluded.latency,builder_attempts.latency)
WHERE EXISTS (SELECT 1 FROM json_each(excluded.steps) AS s
              WHERE json_extract(builder_attempts.steps,'$."'||s.key||'"') IS NULL)`

function prepareLinked(data,ctx){
  const {q,now,today,release,first}=ctx
  const groups=new Map(),counts=[]
  for(const row of data.checks){
    const {attempt,flow,step}=row,key=attempt+flow
    let current=groups.get(key)
    if(!current){
      current={...row,steps:{},times:{}}
      groups.set(key,current)
    }
    if(Object.hasOwn(current.steps,step))continue
    if(row.input&&(!current.input||current.input[1]==='unknown'))current.input=row.input
    for(const field of ['scope','file','size','version'])if(row[field]!=='unknown')current[field]=row[field]
    // The global chooser starts without a kit. Adopt the real alias
    // only after metadata validation, including a standalone upload
    // selected from a different kit's receipt.
    if(step==='package.matched'||step==='package.unmatched'){
      current.build=row.build
      current.resumed=row.resumed
    }else if(!('package.matched' in current.steps||'package.unmatched' in current.steps))current.resumed||=row.resumed
    current.steps[step]=Math.floor(now/60000)
    if(row.latency!=='unknown')current.times[step]=row.latency
    if(row.count)counts.push(q(counter+` WHERE NOT EXISTS(
      SELECT 1 FROM builder_attempts WHERE attempt=? AND flow=? AND json_extract(steps,?) IS NOT NULL)`+increment,
      today,release,data.platform,'optin',flow,row.scope,step,row.file,row.size,row.version,attempt,flow,'$."'+step+'"'))
  }
  // The old optional counts are authorized independently. A linked-only
  // report cannot create a V60 count. The check and merge are atomic.
  const limit=first+perDay-1
  return [...counts,...Array.from(groups.values(),r=>q(store,
    r.attempt,r.flow,first,first,limit,today,release,data.platform,data.browser,
    r.build,r.attempt,r.flow,r.scope,+r.resumed,r.file,r.size,r.version,
    r.input?.[0]??null,r.input?.[1]??null,JSON.stringify(r.steps),JSON.stringify(r.times),limit))]
}

// This route runs before visitor/analytics identity lookup in api(). Auth
// is used only for owner read access and exclusion, never as a grouping key.
export async function buildChecksApi(request,{admin,testing,write,url,now,source,q,rows,batch,json,bad}){
  const today=day(now),start=day(now-29*86400000),first=Math.floor(now/86400000)*perDay
  const expire=()=>q('DELETE FROM builder_checks WHERE day<?',start)
  const purge=()=>q('DELETE FROM builder_attempts WHERE slot<?',first-6*perDay)
  if(!write){
    if(!admin)return bad('Owner access required.',403)
    const from=url.searchParams.get('from')??start,to=url.searchParams.get('to')??today
    if(!date(from)||!date(to)||from>to)return bad('Check the date range.')
    await expire().run()
    const results=await rows(`SELECT ${fields},sum(hits) hits FROM builder_checks
      WHERE day BETWEEN ? AND ? AND mode!='reason' GROUP BY ${fields} ORDER BY hits DESC,step LIMIT 2001`,from,to)
    const reasons=await rows(`SELECT release,step,sum(hits) hits FROM builder_checks
      WHERE day BETWEEN ? AND ? AND mode='reason' GROUP BY release,step ORDER BY hits DESC`,from,to)
    let evidence=null
    try{
      await purge().run()
      const attempts=await rows(`SELECT * FROM builder_attempts
        WHERE day BETWEEN ? AND ? ORDER BY slot DESC LIMIT 513`,from,to)
      evidence=builderReport(attempts.slice(0,512),{now,from,to,partial:attempts.length>512})
    }catch{} // A missing migration must not hide the historical report.
    return json({outcomes,rows:results.slice(0,2000),truncated:results.length>2000,start,evidence,reasons})
  }
  if(testing||request.headers.get('dnt')==='1'||request.headers.get('sec-gpc')==='1')return json({excluded:true})
  const refuse=()=>bad('Invalid check report.')
  if(url.search||request.headers.get('content-type')!=='application/json')return refuse()
  let data
  try{data=JSON.parse(new TextDecoder().decode(await bounded(request.body,4096)))}catch{return refuse()}
  if(!data)return refuse()
  const release=/^[a-f0-9]{64}$/.test(source)?source.slice(0,12):'local'
  const keys=Object.keys(data).sort().join(' ')
  if(data.mode==='reason'){
    if(keys!=='mode step'||!helpAnswer(data.step)||request.headers.has('x-visit')||request.headers.has('referer'))return refuse()
    await batch([expire(),q(counter+increment,today,release,'unknown','reason','import','unknown',data.step,
      'unknown','unknown','unknown')])
    return json({ok:true})
  }
  if(!platforms.includes(data.platform)||!Array.isArray(data.checks)||!data.checks.length)return refuse()
  if(data.mode==='linked'){
    const detail=data.detail===inputGrant
    if(keys!==(detail?'browser checks detail mode permission platform':'browser checks mode permission platform')||data.permission!==linkPermission||
       !browserClasses.includes(data.browser)||data.checks.length>12||!data.checks.every(r=>validLinkedCheck(r,detail))||
       request.headers.has('x-visit')||request.headers.has('referer'))return refuse()
    try{
      await batch([expire(),purge(),...prepareLinked(data,{q,now,today,release,first})])
      return json({ok:true})
    }catch{return bad('Builder evidence unavailable.',503)}
  }
  if(keys!=='checks mode platform'||!['optin','once'].includes(data.mode)||
      data.checks.length>16||!data.checks.every(validCheck)||
      data.mode==='once'&&(data.checks.length!==1||!failure(data.checks[0].step)))return refuse()
  // The day and deployed source fingerprint come from the Worker.
  await batch([expire(),...data.checks.map(r=>q(counter+increment,
    today,release,data.platform,data.mode,r.flow,r.scope,r.step,r.file,r.size,r.version))])
  return json({ok:true})
}
