import {privateBuildText} from './creator/feedback-privacy.js'
import {newToken} from './first-play.js'

// Keep drafts in this page only. A guest can close the editor, keep playing
// and finish either message later, even from the other entry point.
export function playerFeedback({send,share,respawn,chooseCity,track}){
  const el=id=>document.getElementById(id)
  const menu=el('knockout'),dialog=el('feedbackDialog'),input=el('feedbackText')
  const submit=el('feedbackSend'),status=el('feedbackStatus'),shared=el('knockoutStatus')
  const drafts={feedback:{text:''},feature:{text:''},builder:{text:'',category:'feedback'}}
  let active,sharing

  function signal(kind,{category,source}){
    // An unavailable metrics service must never affect message delivery.
    if(source==='builder-help')return
    try{track?.(kind,{category,source})?.catch?.(()=>{})}catch{}
  }
  function render(){
    const {category,draft}=active
    const feature=category==='feature',sent=draft.sent,pending=draft.pending
    const sensitive=active.slot==='builder'&&privateBuildText(draft.text)
    const failed=draft.failed&&draft.request.text===draft.text.trim()
    el('feedbackFields').hidden=!!sent
    el('feedbackCount').textContent=draft.text.length+' / 1200'
    input.readOnly=!!(pending||sent)
    el('feedbackKind').disabled=input.readOnly
    submit.disabled=!!pending||sensitive||(!sent&&(!draft.text.trim()||draft.text.length>1200))
    submit.textContent=sent?'Done':pending?'Sending…':failed?'Try again':feature?'Send request':'Send feedback'
    status.dataset.state=sent?'sent':sensitive||failed?'error':''
    status.textContent=sent?(feature?'Thanks! Your request was sent.':'Thanks! Your feedback was sent.'):
      sensitive?'Remove private links, keys or package data before sending.':
      failed?'Couldn’t send. Your draft is still here.':''
  }

  // On mobile the keyboard can shrink only the visual viewport, leaving
  // the dialog centred behind it even when the page uses dvh.
  const viewport=globalThis.visualViewport
  function fit(){
    if(!viewport)return
    dialog.style.setProperty('--room',viewport.height+'px')
    dialog.style.setProperty('--offset',viewport.offsetTop+'px')
  }
  function write(trigger,category,source){
    if(dialog.open)return
    const builder=source==='builder-help',slot=builder?'builder':category
    const draft=drafts[slot]
    if(builder)category=draft.category
    active={trigger,category,source,draft,slot}
    el('builderFeedbackKind').hidden=!builder
    el('feedbackKind').value=category
    el('feedbackNote').textContent=builder?'Leave out names, files and private links.':'Leave out personal details.'
    el('feedbackTitle').textContent=builder?'Builder feedback':category==='feature'?'Request a feature':'Give feedback'
    el('feedbackQuestion').textContent=builder?'What would you like to tell us?':category==='feature'?'What would you like to do in the game?':'What worked well or got in your way?'
    input.value=draft.text
    render()
    fit()
    viewport?.addEventListener('resize',fit)
    viewport?.addEventListener('scroll',fit)
    dialog.showModal()
    dialog.scrollTop=0
    signal('feedback_open',active)
  }
  function close(){
    if(!active)return
    const {trigger}=active
    active=null
    viewport?.removeEventListener('resize',fit)
    viewport?.removeEventListener('scroll',fit)
    dialog.close()
    input.value=''
    trigger.focus?.({preventScroll:true})
  }
  const builderButton=el('builderFeedback')
  builderButton.onclick=()=>write(builderButton,'feedback','builder-help')
  el('feedbackKind').onchange=e=>{
    if(active?.slot!=='builder'||active.draft.pending||active.draft.sent)return
    active.category=active.draft.category=e.target.value
    active.draft.failed=false
    render()
  }
  el('feedbackClose').onclick=close
  dialog.oncancel=e=>{e.preventDefault();close()}
  dialog.onclose=()=>{if(!dialog.open)close()}
  input.oninput=()=>{
    if(!active||active.draft.pending||active.draft.sent)return
    active.draft.text=input.value
    render()
  }
  el('feedbackForm').onsubmit=async e=>{
    e.preventDefault()
    if(!active)return
    const {category,source,draft,slot}=active
    if(draft.sent)return close()
    const text=draft.text.trim()
    if(draft.pending||!text||draft.text.length>1200||slot==='builder'&&privateBuildText(text))return
    if(draft.request?.text!==text||draft.request.source!==source||draft.request.category!==category)
      draft.request={id:newToken(),category,text,source}
    draft.pending=true
    draft.failed=false
    render()
    try{
      draft.sent=(await send(draft.request))?.ok===true
    }catch{draft.sent=false}
    draft.pending=false
    draft.failed=!draft.sent
    if(draft.sent){
      draft.text=''
      draft.request=null
      drafts[slot]=slot==='builder'?{text:'',category:'feedback'}:{text:''}
    }
    signal(draft.sent?'feedback_sent':'feedback_error',{category,source})
    // A slow response must not overwrite another open editor or steal focus.
    if(active?.draft!==draft)return
    if(draft.sent)input.value=''
    render()
    submit.focus?.()
  }
  for(const [prefix,source] of [['guide','help'],['knockout','knockout']]){
    const feedback=el(prefix+'Feedback'),feature=el(prefix+'Feature')
    feedback.onclick=()=>write(feedback,'feedback',source)
    feature.onclick=()=>write(feature,'feature',source)
  }

  function hide(){
    if(active?.source==='knockout')close()
    if(menu.open)menu.close()
    sharing=null
  }
  menu.oncancel=e=>e.preventDefault()
  el('knockoutRespawn').onclick=()=>{hide();respawn()}
  el('knockoutCity').onclick=()=>{hide();chooseCity()}
  const invite=el('knockoutShare')
  invite.onclick=async()=>{
    if(sharing)return
    const attempt=sharing={}
    shared.textContent=''
    let result
    try{result=await share(invite)}catch{result='unavailable'}
    if(sharing!==attempt)return
    sharing=null
    if(result==='copied')shared.textContent='Link copied'
    if(result==='unavailable')shared.textContent='Sharing unavailable'
  }
  return {
    show(){
      if(menu.open)return
      shared.textContent=''
      menu.showModal()
      menu.scrollTop=0
    },
    hide,
    get open(){return menu.open},
    get writing(){return dialog.open}
  }
}
