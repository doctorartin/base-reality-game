import {ACTIVITY} from './catalog.js'
import {scoreText} from './rules.js'

const brief={
  race:'Beat the rival and the clock. Drive through each gate.',
  delivery:'Carry the parcels. Stop inside each gold ring to deliver.',
  stunt:'Accelerate straight over the ramp. Land a clean jump of at least 9 m.',
  hunt:'Search on foot for the lost tokens. Follow the bearing and walk through each find.',
  escape:'Outrun the patrol on foot. Reach every gate before time runs out.',
  parkour:'Run to each ring. Use the loaned grapple to swing through it.',
  contract:'A fictional contract. Reach the marked character and knock them down. Karma and pursuit apply.'
}
const fmt=ms=>Math.floor(ms/60000)+':'+Math.floor(ms/1000%60).toString().padStart(2,'0')
const update=(node,val)=>{if(node.textContent!==val)node.textContent=val}

// Compact, non-modal. Keep the two gesture zones live even underneath
// the readout. Controls exist only when a game is nearby or underway.
export function courseHUD({start,retry,close,share}){
  const style=document.createElement('style')
  style.textContent=`
#activity{position:fixed;left:50%;top:max(18px,env(safe-area-inset-top));transform:translateX(-50%);
 z-index:2;display:grid;grid-template-columns:1fr auto;align-items:center;gap:3px 7px;max-width:min(360px,94vw);
 width:max-content;padding:9px 10px 10px 15px;border-radius:18px;background:#0b202cf0;line-height:1.28;
 font-size:14px;pointer-events:none;box-shadow:0 3px 14px #07172240;font-variant-numeric:tabular-nums}
#activity button{min-height:40px;padding:0 13px;font-size:14px;box-shadow:none;border:0;border-radius:13px;
 background:#244250;color:white;pointer-events:auto}
#activity #activityExit{align-self:start;grid-row:1;grid-column:2;padding:0;width:38px;font:22px system-ui;background:transparent}
#activity #activityStart,#activity #activityRetry{background:var(--mint);color:#082b24}
#activityButtons{display:flex;gap:8px;align-items:center;grid-column:1/-1;margin-top:3px}
#activityButtons span{margin-left:auto;color:#ffdc7c;font-weight:650;padding-right:4px}
#activityTitle{font-size:16px;display:block;letter-spacing:-.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#activityLabel{font-size:12px;font-weight:650;letter-spacing:.3px;color:var(--mint)}
#activityLead{font-size:13px;color:#dfebec;grid-column:1/-1;text-wrap:pretty}
#activity>div{min-width:0}
#activity[data-mode=run]{grid-template-columns:auto 1fr auto;gap:7px;border-radius:16px;padding:5px 5px 5px 12px;max-width:96vw}
#activity[data-mode=run] #activityExit{grid-row:1;grid-column:3;align-self:center}
#activity[data-mode=run] #activityLabel{font-size:13px;letter-spacing:0}
#activity[data-mode=run] #activityTitle{font-size:14px}
#activityNeedle{width:24px;color:var(--mint);transition:transform 85ms linear}
body:has(dialog[open],#picker:not([hidden])) #activity,body:has(#activity:not([hidden])) :is(#momentCue,#walkHint){display:none}
@media(min-width:846px){
 body:has(#activity:not([hidden])) #playLimit:not([hidden]){top:auto;bottom:calc(var(--bottom,10px) + 145px)}
}
@media(min-width:901px) and (max-width:1220px){
 body:has(#buildBadge:not([hidden])) #activity{top:calc(max(14px,env(safe-area-inset-top)) + 57px)}
}
@media(max-width:900px) and (min-height:521px) and (orientation:portrait){
 body:has(#buildBadge:not([hidden])) #activity{top:calc(max(18px,env(safe-area-inset-top)) + 142px)}
}
@media(max-width:900px){
 #activity{top:calc(max(14px,env(safe-area-inset-top)) + 116px)}
 body:has(#activity:not([hidden])) header #place{visibility:hidden}
}
@media(max-width:900px) and (orientation:landscape) and (min-width:590px){
 #activity{top:max(11px,env(safe-area-inset-top));max-width:min(336px,calc(100vw - 338px));left:calc(50% + 24px)}
 #activity[data-mode=run]{max-width:calc(100vw - 338px)}
}
@media(max-height:500px){
 #activity{font-size:13px;line-height:1.15;top:max(8px,env(safe-area-inset-top))}
 #activityTitle{font-size:14px}
 #activityLead{font-size:12px}
 #activity button{min-height:35px}
}
@media(max-height:500px) and (max-width:589px){
 #activity{top:calc(max(8px,env(safe-area-inset-top)) + 88px)}
}
`
  document.head.append(style)
  const box=document.createElement('section')
  box.id='activity';box.hidden=true;box.className='glass'
  box.setAttribute('aria-label','Activity')
  box.innerHTML=`<svg id="activityNeedle" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 21 21 12 16 3 21Z"/></svg>
    <div><div id="activityLabel"></div><strong id="activityTitle"></strong></div>
    <button aria-label="Leave activity" id="activityExit">×</button>
    <div id="activityLead" role="status"></div>
    <div id="activityButtons">
      <button id="activityStart">Start</button><button id="activityRetry">Retry</button>
      <button id="activityShare">Challenge a friend</button><span id="activityPay"></span>
    </div>`
  document.body.append(box)
  const node=key=>box.querySelector('#activity'+key)
  const needle=node('Needle'),title=node('Title'),label=node('Label'),lead=node('Lead'),pay=node('Pay')
  const go=node('Start'),again=node('Retry'),link=node('Share'),buttons=node('Buttons'),end=node('Exit')
  go.onclick=start;again.onclick=retry;link.onclick=share;end.onclick=close
  function panel(mode){
    box.hidden=false
    box.dataset.mode=mode
    // SVG elements don't implement the HTML hidden property.
    needle.style.display=mode==='run'?'':'none'
    lead.hidden=buttons.hidden=mode==='run'
    go.hidden=mode!=='start';again.hidden=mode!=='end';link.hidden=true
  }
  function prompt(route,best,invite){
    panel('start')
    const {reward,label:kind}=ACTIVITY[route.kind]
    update(title,route.name)
    update(label,kind+' · '+route.metres+' m · '+fmt(route.limit*1000))
    update(lead,brief[route.kind]+(invite?' Beat '+scoreText(route,invite.score)+'.':'')+
      (best?' Best '+scoreText(route,best)+'.':''))
    update(pay,route.draft?'Practice':'+$'+reward*(best?1:3)+(best?'':' first'))
  }
  let angle=0
  function progress(run,bearing,metres,rivalLead){
    if(box.dataset.mode!=='run')panel('run')
    const {world:route,index,elapsed}=run,p=route.points[index],distance=Math.round(metres)+' m'
    angle+=Math.atan2(Math.sin(bearing-angle),Math.cos(bearing-angle))
    needle.style.transform='rotate('+angle.toFixed(2)+'rad)'
    const count=index+'/'+(route.points.length-1)
    const leg=route.kind==='race'?'Race':route.kind==='hunt'?'Find':route.kind==='parkour'?'Ring':
      route.kind==='escape'?'Patrol':route.kind==='contract'?'Contract':route.kind==='delivery'?'Parcel':'Jump'
    const action=p.action==='tag'?'Marked character':p.action==='hook'?
      run.cast?'Swinging':metres<2?'Back up for grapple':metres<=16.5?'Tap Grapple':'Run to the ring':
      p.action==='token'?(metres<12?'Collect token':'Search ahead'):p.action==='drop'?(run.stop?'Unloading…':'Stop in gold'):
      p.action==='ramp'?'Accelerate':p.action==='runout'?'Airborne':index===route.points.length-1?'Finish':'Next gate'
    const race=route.kind==='race'
    const info=race?(rivalLead>=0?' · +':' · −')+Math.abs(rivalLead)+'m vs rival':''
    const suffix=route.kind==='stunt'?'': ' · '+count
    update(label,leg+suffix+' · '+fmt(Math.max(0,route.limit*1000-elapsed)))
    update(title,p.action==='runout'?'Airborne · '+((elapsed-run.launch.t)*.001).toFixed(1)+' s':action+' · '+distance+info)
  }
  function finish(run,receipt,invite){
    panel('end')
    const {world:route,result,fail,launch}=run
    const success=!fail&&result,earned=receipt?.reward||0
    const better=success&&invite&&receipt?.verified&&result.score>invite.score
    update(label,success?better?'Friend score beaten':'Completed · '+ACTIVITY[route.kind].label:route.name)
    const time=success&&route.kind==='stunt'?' · '+((result.elapsed-launch.t)/1000).toFixed(2)+' s air':''
    update(title,success?scoreText(route,result.score)+time:'Try again')
    const status=receipt?.first?'First win':receipt?.bonus?'Personal best':earned?'Reward earned':''
    const best=receipt?.best?'Best '+scoreText(route,receipt.best):''
    update(lead,fail||(!receipt?'Checking result…':[status,best,
      receipt.verified?'':route.draft?'Practice only':'Unverified · No challenge link',
      !better&&invite?'Beat '+scoreText(route,invite.score):''].filter(Boolean).join(' · ')))
    lead.hidden=!lead.textContent
    update(pay,earned?'+$'+earned:'')
    link.hidden=!receipt?.verified||!receipt?.link
  }
  return {prompt,progress,finish,hide(){box.hidden=true;box.dataset.mode=''}}
}
