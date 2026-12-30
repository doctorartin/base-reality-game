// Historical import fixture for the pre-migration owner reports only.
// This function has no HTTP route. Seed V59's old records in isolated SQLite.
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {validPacket} from '../../worker/insights.js'
export async function historical(db,record,device){
  const payload=typeof record==='string'?JSON.parse(record):record
  assert(validPacket(payload))
  const q=(sql,...args)=>()=>db.prepare(sql).run(...args)
  const batch=tasks=>tasks.forEach(task=>task()),prune=()=>[],now=Date.now()
  const digest=s=>createHash('sha256').update(s).digest('hex')
  const visitor=digest(device)
  const {run,part:index,cleared,detail,platform,city,source,campaign,creative,previous,elapsed,status,progress,events}=payload
  const session=(await digest('session:'+visitor+':'+run)).slice(0,32)
  const player=detail?(await digest('play:'+visitor)).slice(0,32):''
  // Immutable chunks plus a monotone snapshot. An older delivery can fill
  // a gap, but cannot undo a revocation or roll counters backwards.
  const statements=[q(`INSERT INTO journey_runs
    (id,started,updated,player,platform,city,source,campaign,creative,previous,elapsed,status,part,cleared,progress)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET updated=excluded.updated,player=excluded.player,
      elapsed=excluded.elapsed,status=excluded.status,part=excluded.part,
      cleared=max(journey_runs.cleared,excluded.cleared),progress=excluded.progress
    WHERE excluded.part>journey_runs.part`,
    session,now-elapsed,now,player,platform,city,source,campaign,creative,+previous,elapsed,status,index,cleared,JSON.stringify(progress))]
  if(cleared)statements.push(q('DELETE FROM journey_packets WHERE session=? AND part<=?',session,cleared))
  if(detail&&events.length)statements.push(q(`INSERT OR IGNORE INTO journey_packets(session,part,data)
    SELECT id,?,? FROM journey_runs WHERE id=? AND player<>'' AND cleared<?`,index,JSON.stringify(events),session,index))
  if(index===1)statements.push(...prune())
  await batch(statements)
}
