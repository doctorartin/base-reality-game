import {buildId,isProduction,tokenPattern,moments,cityForMoment} from '../src/moment-catalog.js'
import {campaigns,tag} from '../src/play-events.js'
import {platforms} from '../src/input-context.js'

const arms=['opening','classic','friend','fallback','other']
const steps=['arrival','ready','move','action','prompt','tap','returned','copied']
const sources=['interaction','guide','map','player','published','knockout','find','escape','roof']
const verbs=new Set([
  ...Object.keys(moments),'attack','hug','plead','shoot','grapple','slide','dodge','inspect','pet','kick','vault',
  'climb','drop','take','search','return','roof','enter','drive','bus','bike','switch off','light up','request',
  'open','close','repair','disable','break','tag','slam','clean','polish','smash','sit','fruit','branch',
  'spin','draw','wave','knock','rattle','splash','touch'
])

// No account suffix, new persistent ID, URL, contact, free text or user agent
// is stored here. A tag is random for each tap. An anonymous browser key is
// the same hash already used by the controls report.
export async function recordStep(q,request,entry,visitor,day,now,testing=false){
  if(!entry||typeof entry!=='object'||Array.isArray(entry))return false
  const u=new URL(request.url)
  if(!isProduction(u.origin)||u.search||
    /bot\b|spider|crawler|headless|preview|lighthouse|prerender|facebookexternalhit/i.test(request.headers.get('user-agent')||''))return false
  const {run,step,seq,city,platform,build,arm,ms,previous,verb='',source='',moment='',link=''}=entry
  if(![run,verb,source,moment,link].every(v=>typeof v==='string')||!tokenPattern.test(run)||
    !steps.includes(step)||!platforms.includes(platform)||!arms.includes(arm)||!['malmo','stockholm'].includes(city)||
    (build!==buildId&&build!=='push5.preview1')||!Number.isInteger(ms)||ms<0||ms>86400000||!Number.isInteger(seq)||seq<1||seq>10000)return false
  const share=['tap','returned','copied'].includes(step),arrival=step==='arrival'
  if((moment&&(!Object.hasOwn(moments,moment)||arrival&&cityForMoment(moment)!==city))||
      (step==='action'?!verbs.has(verb):verb!=='')||
      (share?!sources.includes(source)||!tokenPattern.test(link)||source==='interaction'&&!moment:!!source)||
      (!share&&!arrival&&!!link)||(!share&&!arrival&&step!=='prompt'&&!!moment)||
      (step==='prompt'&&!moment)||arrival!==(seq===1))return false
  if(arrival&&(typeof previous!=='boolean'||(link&&!tokenPattern.test(link))||!!moment!==(arm==='friend')))return false
  const ch=entry.channel
  if(ch!==undefined&&(step!=='tap'||!campaigns(ch?.source)||!tag(ch?.campaign)||!tag(ch?.creative)))return false
  if(testing)return true
  const detail=share?link:verb
  // Immutable inserts make network retries harmless. Client sequence gives
  // causality even if the native UI suspends the tab and requests race.
  await q(`INSERT OR IGNORE INTO loop_steps
     (visitor,run,day,created,city,platform,build,arm,step,seq,ms,detail,link,source,moment,fresh)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,visitor,run,day,now,city,platform,build,arm,step,seq,
     ms,detail,link,source,moment,Number(arrival&&!previous)).run()
  if(ch)await q(`INSERT OR IGNORE INTO journey_invites(link,created,source,campaign,creative)
    SELECT link,created,?,?,? FROM loop_steps WHERE step='tap' AND link=? AND visitor=? AND run=?`,
    ch.source,ch.campaign,ch.creative,link,visitor,run).run()
  return true
}

// UTC attribution is anchored to the initiating page load. Follow its later
// stages across midnight. For outgoing links we follow recipients even when
// they arrive on a later day. Also report inbound visits in their own segment.
// Keep only aggregates in the response. A repeated link, sign-in or reload
// cannot create a second new browser. Count distinct verbs, not targets.
export function loopReport(rows,from,to,now){
  return rows(`WITH
  cohort AS (
    SELECT * FROM loop_steps WHERE step='arrival' AND day BETWEEN ? AND ?
  ),
  taps AS (
    SELECT t.*,o.step AS outcome FROM cohort c
    JOIN loop_steps t ON t.visitor=c.visitor AND t.run=c.run AND t.step='tap'
    LEFT JOIN loop_steps o ON o.visitor=t.visitor AND o.run=t.run AND o.link=t.link
      AND o.step IN ('copied','returned') AND o.seq>t.seq AND o.moment=t.moment AND o.source=t.source
  ),
  friends AS (
    SELECT a.* FROM taps t JOIN loop_steps a ON a.step='arrival' AND a.link<>'' AND a.link=t.link
    WHERE a.visitor<>t.visitor AND a.moment=t.moment AND a.arm<>'fallback'
  ),
  relevant AS (
    SELECT * FROM cohort UNION SELECT * FROM friends
  ),
  visits AS (
    SELECT a.visitor,a.run,a.day,a.city,a.platform,a.build,a.arm,a.link,a.moment,
      r.created AS readyAt,r.seq AS readySeq,
      min(CASE WHEN e.step IN ('move','action') THEN e.seq END) AS activeSeq,
      min(CASE WHEN e.step='action' THEN e.ms END) AS firstAction,
      count(DISTINCT CASE WHEN e.step='action' AND e.ms<=180000 THEN e.detail END) AS verbs,
      min(CASE WHEN e.step='prompt' THEN e.seq END) AS promptSeq,
      max(CASE WHEN e.step='prompt' THEN e.moment END) AS offered,
      max(CASE WHEN e.step='tap' THEN e.seq END) AS lastTap,
      CASE WHEN a.link<>'' AND a.arm<>'fallback' AND EXISTS (
        SELECT 1 FROM loop_steps t WHERE t.step='tap' AND t.link=a.link AND t.visitor<>a.visitor AND t.moment=a.moment
      ) THEN 1 ELSE 0 END AS referred,
      CASE WHEN a.link<>'' AND a.fresh=1 AND a.run=(
        SELECT f.run FROM loop_steps f WHERE f.step='arrival' AND f.visitor=a.visitor
        ORDER BY f.created,f.rowid LIMIT 1
      ) AND NOT EXISTS (
        SELECT 1 FROM activity h WHERE h.kind='visit' AND h.day<a.day AND substr(h.visitor,1,64)=a.visitor
      ) THEN 1 ELSE 0 END AS firstSeen
    FROM relevant a LEFT JOIN loop_steps r ON r.visitor=a.visitor AND r.run=a.run AND r.step='ready' AND r.seq>a.seq
    LEFT JOIN loop_steps e ON e.visitor=a.visitor AND e.run=a.run AND e.seq>r.seq
    GROUP BY a.visitor,a.run
  ),
  -- First roll up by tag so a group chat can create multiple new browsers
  -- without multiplying taps or returns. Never require a sheet return to
  -- acknowledge a genuine arrival (e.g. manual copy or a delayed promise).
  links AS (
    SELECT t.visitor,t.run,t.link,t.outcome,t.seq,
      CASE WHEN t.source='interaction' AND t.seq>s.promptSeq AND t.moment=s.offered THEN 1 ELSE 0 END AS viaCue,
      count(f.run)>0 AS landed,count(f.readyAt)>0 AS played,count(f.activeSeq)>0 AS active,
      max(CASE WHEN f.lastTap>f.activeSeq THEN 1 ELSE 0 END) AS reshared,
      count(DISTINCT CASE WHEN f.firstSeen AND f.activeSeq IS NOT NULL AND t.seq>s.activeSeq THEN f.visitor END) AS newcomers
    FROM taps t JOIN visits s ON s.visitor=t.visitor AND s.run=t.run AND t.seq>s.readySeq
    LEFT JOIN visits f ON f.link=t.link AND f.referred=1 AND f.moment=t.moment AND f.visitor<>t.visitor
    GROUP BY t.link
  ),
  outgoing AS (
    SELECT visitor,run,count(*) AS taps,sum(outcome='copied') AS copies,sum(outcome='returned') AS returns,
      sum(landed) AS linked,sum(newcomers) AS newcomers,
      max(viaCue) AS hit,max(viaCue AND outcome IS NOT NULL) AS complete,
      max(viaCue AND outcome IS NOT NULL AND landed) AS opened,
      max(viaCue AND outcome IS NOT NULL AND played) AS played,
      max(viaCue AND outcome IS NOT NULL AND active) AS activated,
      max(viaCue AND outcome IS NOT NULL AND reshared) AS reshare
    FROM links GROUP BY visitor,run
  ),
  totals AS (
    SELECT v.*,v.readyAt<=? AS mature,coalesce(o.taps,0) AS taps,coalesce(o.returns,0) AS returns,
      coalesce(o.copies,0) AS copies,coalesce(o.linked,0) AS linked,coalesce(o.newcomers,0) AS newcomers,
      coalesce(o.hit,0) AS hit,coalesce(o.complete,0) AS complete,coalesce(o.opened,0) AS opened,
      coalesce(o.played,0) AS played,coalesce(o.activated,0) AS activated,coalesce(o.reshare,0) AS reshare,
      CASE WHEN rollup=1 THEN '' ELSE v.city||'/'||v.platform||'/'||v.build||'/'||v.arm END AS bucket
    FROM visits v JOIN cohort c ON v.visitor=c.visitor AND v.run=c.run
    LEFT JOIN outgoing o ON o.visitor=v.visitor AND o.run=v.run
    CROSS JOIN (SELECT 0 AS rollup UNION ALL SELECT 1)
  ),
  ranked AS (
    SELECT *,row_number() OVER (PARTITION BY bucket ORDER BY firstAction IS NULL,firstAction) AS rn,
      count(firstAction) OVER (PARTITION BY bucket) AS n
    FROM totals
  )
  SELECT bucket,count(*) AS visits,count(readyAt) AS ready,count(activeSeq) AS active,
    count(DISTINCT CASE WHEN activeSeq IS NOT NULL THEN visitor END) AS browsers,
    sum(newcomers) AS newcomers,count(firstAction) AS interacted,
    avg(CASE WHEN rn IN ((n+1)/2,(n+2)/2) THEN firstAction END) AS medianMs,
    coalesce(sum(mature),0) AS mature,count(CASE WHEN mature AND verbs>=3 THEN 1 END) AS triple,
    count(promptSeq) AS prompted,sum(hit) AS tapped,sum(complete) AS completed,sum(opened) AS opened,
    sum(played) AS played,sum(activated) AS activated,sum(reshare) AS reshared,
    sum(taps) AS taps,sum(copies) AS copies,sum(returns) AS sheetReturns,sum(linked) AS linked,
    sum(referred) AS arrivals,count(CASE WHEN referred THEN readyAt END) AS friendReady,
    count(CASE WHEN referred THEN activeSeq END) AS friendActive,
    count(CASE WHEN referred AND lastTap>activeSeq THEN 1 END) AS friendReshare
  FROM ranked GROUP BY bucket ORDER BY bucket`,from,to,now-180000)
}
