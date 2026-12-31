import {beyondPilot} from './malmo/region-boundary.js'
import {DriveSample} from './drive-sample.js'
import {approachHint,atGate,driveOrigin} from './malmo/street-test.js'
import {keepaliveFetch} from './keepalive.js'

// One opt-in per private run. The ordinary owner's exclusion and all other
// analytics switches remain unchanged. DOM and measurement bins are lazy.
export function driveCheck(releaseInput,guide){
  const dialog=document.createElement('dialog'),badge=document.createElement('button')
  dialog.id='streetTrial';dialog.setAttribute('aria-labelledby','trialHeading')
  badge.id='trialStatus';badge.hidden=true;badge.type='button'
  badge.setAttribute('aria-label','View drive results or stop test')
  badge.innerHTML='<span></span><b></b>'
  const [route,progress]=badge.children
  document.body.append(dialog,badge)
  const release=document.querySelector('meta[name="br-replay-release"]')?.content
  const key=crypto.randomUUID().replaceAll('-','')
  const minutes=guide?10:3
  let mode='offer',seq=0,next=0,display=0,stamp=0,ack=0,pending=0,error=false,final=0,lastRetry=0
  let sample,view,back=false,parked=false,previous=0,frames=0,fps=null
  function screen(title,description,actions){
    releaseInput()
    dialog.replaceChildren()
    const label=document.createElement('small'),h=document.createElement('h2'),p=document.createElement('p')
    label.textContent='Private drive · Excluded from campaigns';h.id='trialHeading';h.textContent=title;p.textContent=description
    dialog.append(label,h,p)
    for(const [text,fn,kind] of actions){
      const b=document.createElement('button')
      b.type='button';b.textContent=text;b.className=kind||''
      b.onclick=fn
      dialog.append(b)
    }
    if(!dialog.open)dialog.showModal()
  }
  function navigateOnly(){
    mode='off';view=null;badge.hidden=!guide
    if(guide){
      badge.setAttribute('aria-label','Route guidance')
      badge.setAttribute('inert','')
      badge.classList.add('routeOnly')
      route.textContent=guide.label
      progress.textContent=''
    }
  }
  function status(){
    if(mode==='offer'||mode==='off')return
    const ms=sample.stats.all.ms
    const receipt=mode==='erase'?(error?'Delete failed · Retry':'Deleting…'):
      mode==='done'&&ack===final&&final?'Saved':error?(ack?'Part saved · Retry':'Unsaved · Retry'):
      ack?(mode==='done'?'Saving…':'Synced'):pending?'Sending…':'Starting…'
    const title=(mode==='run'?(parked?'Paused':fps==null?'Test':fps+' FPS'):'Results')+' · '+receipt
    if(progress.textContent!==title)progress.textContent=title
    badge.dataset.sync=error?'error':ack?'saved':'waiting'
    if(view){
      const a=sample.stats.all.summary()
      const info=!a.length?'No driving frames yet.':Math.round(ms/1000)+' s · '+a[2]/10+' FPS · p95 '+(a[4]===5000?'≥500':a[4]/10)+' ms\n'+a[8]+' stalls of 250 ms or longer · '+(a[9]===a[10]?a[9]:a[9]+'–'+a[10])+'% scale\n'+sample.entries+' into unbuilt · '+sample.exits+' into built'+(sample.stats.return.n?'\nInto built · '+Math.round(sample.stats.return.n*1000/sample.stats.return.ms)+' FPS':'')+(sample.stats.beyond.n?'\nPast the old edge · '+Math.round(sample.stats.beyond.n*1000/sample.stats.beyond.ms)+' FPS':'')
      view.textContent=info+'\n'+(mode==='done'&&ack===final&&final?'Saved to the private test report.':error?'Your latest results haven’t synced. Check your connection and retry.':receipt)
      for(const b of dialog.querySelectorAll('.trialRetry'))b.hidden=!error
    }
  }
  async function send(state){
    if(mode==='off'||mode==='erase'&&state!=='delete'||!sample.stats.all.n)return
    if(seq>=64){error=true;status();return}
    const n=++seq
    if(state==='done')final=n
    const body={grant:'drive-summary-1',release,key,seq:n,state,...(state==='delete'?{}:sample.report())}
    pending++
    try{
      const data=await keepaliveFetch('/drive-summary',{method:'POST',credentials:'same-origin',cache:'no-store',
        redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8500),
        headers:{'X-Junction':'16','X-BR-Test':'1','Content-Type':'application/json'},body:JSON.stringify(body)},
        async r=>r.ok?r.json():null)
      if(!data||data.saved!==n||data.state!==state)throw Error()
      if(mode==='off'||n<ack)return
      ack=n
      if(n===seq)error=false
      if(state==='delete'){
        navigateOnly()
        screen('Test deleted','The live report was cleared. You can keep driving without sending measurements.',[['Keep driving',close]])
      }
    }catch{if(n===seq)error=true}
    finally{pending--;status()}
  }
  function close(){
    view=null;sample?.pause();previous=frames=0
    dialog.close()
  }
  function finish(){
    if(mode!=='run')return
    sample.pause()
    if(!sample.stats.all.n){mode='off';badge.hidden=true;close();return}
    mode='done';route.dataset.turn='';route.textContent='Drive complete'
    send('done');status()
    if(dialog.open)results()
  }
  function erase(){
    if(!sample.stats.all.n){mode='off';badge.hidden=true;close();return}
    mode='erase';route.dataset.turn='';route.textContent='Stopped';error=false
    send('delete');results()
  }
  function retry(){
    const t=performance.now()
    if(t-lastRetry<1000||pending)return
    lastRetry=t
    if(seq>=63){view.textContent='Request limit reached. Earlier measurements may remain saved.';return}
    error=false;send(mode==='erase'?'delete':mode==='run'?'pause':'done');status()
  }
  function results(){
    sample.pause()
    const choices=mode==='run'?[['Continue test',close],['Finish test',finish,'light']]:[['Keep driving',close]]
    choices.push(['Retry',retry,'trialRetry'])
    if(mode!=='erase')choices.push([mode==='done'?'Delete report':'Stop and delete test',erase,'light'])
    screen(mode==='run'?'Test paused':mode==='erase'?'Delete test':'Drive results','',choices)
    view=dialog.querySelector('p');status()
  }
  function start(){
    mode='run';sample=new DriveSample(true)
    close();route.textContent=guide?.label||'Follow Friisgatan';badge.hidden=false;status()
  }
  function decline(){navigateOnly();close()}
  badge.onclick=results
  dialog.oncancel=e=>{e.preventDefault();if(mode==='offer')decline();else close()}
  function offer(){
    const directions=guide?'Follow the blue line on the minimap. Take the first right in 30 m. Tap the map to see the route.':'Go straight past the first turn to test the old boundary. For the return route, follow both right turns.'
    screen(guide?.label||'Drive through Malmö',directions+'\n\nShare frame times, resolution, graphics load and crossing counts for up to '+minutes+' minutes of driving? No GPS or replay. At most 12 private reports. They expire after 7 days. Tap FPS to finish or delete.',[
      ['Start test',start],['Drive without sharing',decline,'light']])
  }
  function pause(reason){
    if(mode!=='run')return
    sample.pause();previous=frames=0
    if(reason&&seq<50&&sample.stats.all.n>stamp){
      stamp=sample.stats.all.n
      send(reason)
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('pause')})
  window.addEventListener('pagehide',()=>pause('closed'))
  function relocate(){
    if(guide&&mode==='off'){badge.hidden=true;return}
    if(!sample||mode!=='run')return
    sample.pause();sample.ghost=null
    back=false;previous=frames=0;fps=null
    if(!parked){parked=true;route.dataset.turn='';route.textContent='Get in to resume';status()}
  }
  function frame(now,cpu,scale,canvas,render,vehicle,ghost){
    if(!vehicle.driving||dialog.open||document.hidden){pause();return}
    const {x,z,angle}=vehicle.occupied,gate=guide?-1:atGate(x,z)
    if(guide&&now>=display){
      display=now+200
      badge.hidden=false
      const cue=guide.hint(x,z,angle)
      if(route.textContent!==cue){
        route.textContent=cue
        route.dataset.turn=cue.startsWith('Right')?'right':cue.startsWith('Left')?'left':''
      }
      status()
    }
    if(mode!=='run')return
    parked=false
    sample.add(now,cpu,scale,canvas,render,vehicle.speed,ghost,gate,ghost&&beyondPilot(x,z))
    if(sample.stats.all.ms>=minutes*60000||seq>=50||sample.stats.all.n>=84000){finish();return}
    if(!previous)previous=now
    else if(++frames&&now-previous>=1000){fps=Math.round(frames*1000/(now-previous));previous=now;frames=0}
    if(sample.stats.all.ms>=next&&sample.stats.all.n&&pending<2){
      next=sample.stats.all.ms+(guide?15000:5000)
      stamp=sample.stats.all.n
      send('active')
    }
    if(now>=display){
      display=now+200
      if(gate===1&&sample.exits&&!ghost)back=true
      if(gate===0&&sample.exits&&back&&!ghost)route.textContent='Back at Friisgatan'
      else if(back&&gate===1&&!ghost&&Math.cos(angle-driveOrigin.angle)<0)route.textContent='Turn around when safe'
      else route.textContent=approachHint(x,z,back)
      status()
    }
  }
  return {offer,frame,pause,relocate,
    get active(){return mode==='run'||!!guide&&(mode==='off'||mode==='done')},
    loss(){if(mode==='run'){sample.losses++;pause('pause')}},
    get open(){return dialog.open},get recording(){return mode==='run'}}
}
