// Check the local reader in this browser. No navigation reference ever
// reaches the API. One loop handles the game, map, background/resume and
// tab races. Hidden pages and browsers without a pending kit do no polling.
import {recentBuilds} from './build-saves.js'
import {waiting,checkReturn} from './delivery.js'

export function watchReturns({focused,report,collect,changed}){
  let timer,running=false,queued=false
  const checked=new Map()
  function schedule(delay=250,reconnected=false){
    // Give a failed check another chance when a device comes back online.
    // Keep the normal per-kit minimum interval even across rapid flaps.
    if(reconnected)for(const state of checked.values())if(state.failed)state.resume=true
    clearTimeout(timer)
    if(!document.hidden)timer=setTimeout(scan,delay)
  }
  async function scan(){
    if(document.hidden)return
    if(running){queued=true;return}
    running=true
    let again=0
    try{
      // A publication in another tab must not hide an outstanding
      // acknowledgement for an already collected file.
      const rows=await recentBuilds({all:true})
      const kits=rows.filter(row=>!row.shared&&waiting(row)||row.cleanupPending)
      const focus=focused()
      for(const id of checked.keys())if(!kits.some(k=>k.id===id))checked.delete(id)
      // Select the foreground kit first. Rotate older requests without
      // issuing a burst when a browser has several unfinished projects.
      // Expiry uses wall time. Throttling and order use a monotonic
      // clock so correcting a phone clock cannot stall the next receipt.
      const last=r=>checked.get(r.id)?.tick||0
      kits.sort((a,b)=>Number(b.id===focus)-Number(a.id===focus)||last(a)-last(b))
      let budget=3
      for(const row of kits){
        if(document.hidden)break
        const now=Date.now(),state=checked.get(row.id)
        const tick=performance.now(),elapsed=tick-last(row),active=row.id===focus
        const current=state?.mark===row.returnMark
        const cutoff=row.returnEnd+300000
        if(cutoff<now&&current&&state?.time>=row.returnEnd&&!state.resume)continue
        const gap=current&&state?.failed&&!state.resume?60000:active||row.cleanupPending||state?.resume?6200:20000
        if(current&&elapsed<gap){
          again=Math.min(again||60000,active||row.cleanupPending||state?.resume?Math.max(8000,gap-elapsed):30000)
          continue
        }
        if(budget--<=0){again=5000;break}
        checked.set(row.id,{time:now,tick,mark:row.returnMark})
        const old=[row.returnTime,row.returnStage,row.reporting,row.signal].join('/')
        const notify=(step,from,to)=>report(row,step,from,to)
        try{
          const answer=await checkReturn(row,notify)
          if(answer)await collect(row,answer)
          if(old!==[row.returnTime,row.returnStage,row.reporting,row.signal].join('/')||state?.failed){
            await changed(row)
          }else if(active)await changed(row,null,true)
        }catch(e){
          checked.get(row.id).failed=true
          if(!state?.failed&&!row.cleanupPending)notify('delivery.failed')
          await changed(row,e)
        }
        // Prioritize clearing an encrypted copy after a lost response.
        // An offline retry backs off and never fetches the package twice.
        if(row.cleanupPending)again=Math.min(again||60000,checked.get(row.id).failed?60000:12000)
        else if(waiting(row))again=Math.min(again||60000,active?30000:60000)
      }
      if(focus&&!kits.some(r=>r.id===focus))await changed(null)
    }catch{
      // Do not turn unavailable local storage into an empty or ready draft.
      if(focused())again=60000
    }finally{
      running=false
      if(queued||again)schedule(queued?300:again)
      queued=false
    }
  }
  return schedule
}
