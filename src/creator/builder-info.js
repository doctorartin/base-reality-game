// One information surface for all steps. Local preferences contain only
// booleans. A change here never alters a kit that was already issued.
import providers from './assistants.json' with {type:'json'}
import {endReturn,renew,waiting,silence,hideSignal} from './delivery.js'
import {replacementKey,privateTestOrigin} from './delivery-protocol.js'
import {kitBytes} from './build-saves.js'

// Only the fixed user-visible text may go to a composer. Never append a
// filename, navigation reference, place, ZIP URL, or return credential.
export const starter="I'll attach a Base Reality Builder Kit ZIP. Please unzip it and follow its instructions to build the area. If enabled, send progress and return the finished file to my private preview. Reply with just the preview link on success."
export const assistantURL=name=>name==='claude'?
  providers.claude.href+'code/new?q='+encodeURIComponent(starter).replaceAll("'","%27"):providers[name].href
const preferenceKey='br.builder.return.2'
const el=id=>document.getElementById(id)
const add=(parent,tag,text)=>{
  const element=document.createElement(tag)
  element.textContent=text
  parent.append(element)
  return element
}
let choice
export function onPreferenceChange(update){
  window.addEventListener('storage',e=>{
    if(e.key!==preferenceKey&&e.key!==null)return
    choice=undefined
    const prefs=preferences()
    const automatic=el('infoAutomatic'),reports=el('infoReports')
    if(automatic&&reports){
      automatic.checked=prefs.automatic
      reports.checked=prefs.reporting
      reports.disabled=!prefs.automatic
      const signal=el('infoSignal')
      if(signal){
        signal.checked=prefs.signal
        signal.disabled=!prefs.automatic||!prefs.reporting
      }
    }
    update()
  })
}
export function preferences(){
  if(!choice){
    let value
    try{value=JSON.parse(localStorage.getItem(preferenceKey))}catch{}
    choice={automatic:value?.automatic!==false,reporting:value?.reporting!==false,signal:value?.signal!==false}
  }
  return choice
}

export function explain({row,eligible,publicMap,context,again,transfer,zip,save,site,onReturn,report,target}){
  const info=el('builderInfo')
  if(info.open)return
  const body=el('infoBody'),options=el('infoOptions'),actions=el('infoTransfer')
  const sheet=el('mapSheet'),top=sheet.scrollTop,previous=document.activeElement
  const view=globalThis.visualViewport
  const fit=()=>{
    if(!view)return
    info.style.setProperty('--room',view.height+'px')
    info.style.setProperty('--offset',view.offsetTop+'px')
  }
  const link=(host,label,run,id)=>{
    const button=add(host,'button',label)
    button.type='button'
    if(id)button.id=id
    button.onclick=async()=>{
      if(button.disabled)return
      button.disabled=true
      try{await run(button)}catch{say('That didn’t work. Check your connection and try again. Your saved files are unchanged.')}
      finally{button.disabled=false}
    }
    return button
  }
  el('infoCodex').href=providers.codex.href
  el('infoClaude').href=providers.claude.href
  options.replaceChildren()
  actions.replaceChildren()
  if(context)add(options,'p',context)
  const controls=add(options,'div','')
  const state=add(options,'p','')
  const say=text=>{state.textContent=text;state.hidden=false}
  state.hidden=true
  state.setAttribute('role','status')
  const choices=()=>{
    if(!state.isConnected)return
    controls.replaceChildren()
    const canHide=eligible&&publicMap||row?.signal&&waiting(row)&&row.reporting!==false&&row.returnStage!=='received'
    el('hammerGuide').hidden=!publicMap&&!canHide
    el('hammerSetting').hidden=!canHide
    if(eligible){
      add(controls,'h3','New kits in this browser')
      if(location.origin===privateTestOrigin)add(controls,'p','This test site requires its own access. An outside AI may be unable to report or return the file. Use manual upload and never share your sign-in or site credentials.')
      const toggle=(key,text,id)=>{
        const label=add(controls,'label',''),input=add(label,'input','')
        input.type='checkbox'
        input.id=id
        input.checked=preferences()[key]
        add(label,'span',text)
        input.onchange=()=>{
          const prefs=preferences()
          prefs[key]=input.checked
          try{localStorage.setItem(preferenceKey,JSON.stringify(prefs))}catch{say('This choice applies in this tab only.')}
          reports.disabled=!prefs.automatic
          if(signal)signal.disabled=!prefs.automatic||!prefs.reporting
        }
        return input
      }
      toggle('automatic','Automatically return the checked file','infoAutomatic')
      const reports=toggle('reporting','Allow AI progress reports','infoReports')
      reports.disabled=!preferences().automatic
      const signal=publicMap&&toggle('signal','Show a nearby hammer to other players','infoSignal')
      if(signal)signal.disabled=!preferences().automatic||!preferences().reporting
    }
    if(!row?.kit)return
    if(waiting(row)){
      add(controls,'h3','Private return for this ZIP')
      add(controls,'p','Available until '+new Date(row.returnEnd).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'})+'.')
      if(row.signal&&row.reporting!==false&&row.returnStage!=='received')link(controls,'Hide public hammer',async()=>{
        await hideSignal(row)
        choices()
        say('Hidden. Other maps refresh within a minute. Private progress stays on.')
      },'hideSignal')
      if(row.reporting!==false)link(controls,'Stop progress reports',async()=>{
        await silence(row)
        choices()
        say('Progress reports stopped. The checked file can still return.')
      },'stopReports')
      link(controls,'Revoke pass',()=>{
        controls.replaceChildren()
        add(controls,'p','Stop return and delete the uncollected file? Your ZIP, saved drafts and published work stay unchanged.')
        link(controls,'Confirm revoke',async()=>{
          await endReturn(row)
          report('delivery.revoked')
          choices()
          say('Revoked. You can still upload the finished file manually.')
        },'confirmRevoke')
        link(controls,'Cancel',choices,'keepReturn')
        el('confirmRevoke').focus()
      },'revokeReturn')
    }else if(['expired','revoked'].includes(row.returnStage)){
      add(controls,'h3',row.returnStage==='expired'?'Pass expired':'Pass revoked')
      const legacy=row.returnProtocol!==2
      const filename=legacy?'delivery.json':'return.key'
      add(controls,'p','Upload the completed file yourself or replace '+filename+' in the same project and ask your AI to resend the checked file. Keep this pass private.')
      link(controls,'Get new pass',async()=>{
        const replacement=await renew(row,site())
        report('delivery.renewed')
        choices()
        if(legacy)save(filename,'application/json',JSON.stringify(replacement))
        else save(filename,'application/octet-stream',replacementKey(replacement))
        say('Check Downloads for '+filename+'. If missing, revoke and get a new pass or upload manually.')
      },'renewReturn')
    }
  }
  choices()
  if(row?.kit){
    link(actions,'Download ZIP again',()=>again(row),'infoRedownload')
    if(!row.shared&&!row.stale)transfer(row,actions)
    // Only offer the OS chooser when it can receive the actual saved ZIP.
    // OS handoff is never recorded as receipt by an assistant.
    if(navigator.share&&navigator.canShare)Promise.resolve(zip||kitBytes(row)).then(bytes=>{
      if(!info.open||!state.isConnected||!bytes?.size)return
      const data={files:[new File([bytes],row.filename||'Builder kit.zip',{type:'application/zip'})]}
      if(!navigator.canShare(data))return
      const withPrompt={...data,text:starter}
      let payload=data
      try{if(navigator.canShare(withPrompt))payload=withPrompt}catch{}
      const result=add(actions,'p','Choose a trusted AI that accepts ZIPs. Check both the attachment and request before sending.')
      link(actions,payload===data?'Share ZIP…':'Share ZIP and prompt…',async()=>{
        try{
          await navigator.share(payload)
          result.textContent='Check your AI conversation. Add any missing ZIP or prompt before sending.'
        }catch(e){
          result.textContent=e.name==='AbortError'?'Sharing cancelled. Your ZIP is still here.':'Sharing unavailable. Download your ZIP and attach it manually.'
        }
      },'shareKit')
    }).catch(()=>{})
  }
  // A native close event is queued for a later frame. Restore the
  // disclosure and scroll position before another tap can start a kit.
  // Ignore an earlier dialog's event if the guide has reopened.
  const finish=()=>{
    if(info.open||info.onclose!==finish)return
    view?.removeEventListener('resize',fit)
    view?.removeEventListener('scroll',fit)
    // Release any private Blob references as soon as the page is dismissed.
    actions.replaceChildren()
    options.replaceChildren()
    el('infoClose').onclick=el('infoBack').onclick=info.oncancel=info.onclose=null
    onReturn()
    sheet.scrollTop=top
    const focus=previous?.isConnected?previous:el('howToBuild')
    focus?.focus({preventScroll:true})
  }
  const close=()=>{info.close();finish()}
  el('infoClose').onclick=el('infoBack').onclick=close
  info.oncancel=e=>{e.preventDefault();close()}
  info.onclose=finish
  fit()
  view?.addEventListener('resize',fit)
  view?.addEventListener('scroll',fit)
  info.showModal()
  body.scrollTop=0
  if(target)el(target).scrollIntoView({block:'start'})
}
