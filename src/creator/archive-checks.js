// Separate the original package ZIP and restoration pickers from the
// .br.json funnel. A demo, auto-install or generic room is never a picker.
import {startAttempt} from './build-path.js'
import {archiveProbe} from './check-file.js'
const cause={
  wrong:'mismatch',occupied:'occupied',placement:'placement',zip:'container',
  model:'model',render:'render',size:'limit',artSize:'limit'
}
// Only the label is returned. Never copy a parser or contributor string.
export function archiveError(e){
  const text=typeof e?.message==='string'?e.message:''
  if(Object.hasOwn(cause,text))return cause[text]
  if(/^This (package belongs to a different entrance|ZIP belongs to another area)/.test(text))return 'mismatch'
  if(text.startsWith('This kit uses an older map.'))return 'stale'
  if(text.startsWith('Restore the street life'))return 'life'
  if(text.startsWith('Use the returned 3D Package ZIP')||text.startsWith('Choose the original Builder Kit ZIP'))return 'container'
  if(text.startsWith('Separate furniture')||text.includes('blocks the stairs'))return 'clearance'
  if(e?.name==='NotReadableError')return 'read'
  return 'schema'
}
export function archiveAttempt(checks,file,kind,scope,afterDraw){
  if(!file||!checks?.inspection?.())return
  let ctx
  try{ctx={...startAttempt({scope}),probe:true}}catch{return}
  const submit=reason=>{
    try{checks.record('archive.'+reason,ctx)}catch{}
  }
  const enabled=()=>checks.recorded(ctx)
  const pending=archiveProbe(file,ctx).catch(()=>{})
  submit(kind)
  let ended=false
  return code=>{
    if(ended||!enabled())return
    ended=true
    // Add the outcome to the same attempt, even if the package verifier
    // finished before the bounded prefix read.
    const reason=typeof code==='string'?code:archiveError(code)
    pending.then(()=>{if(enabled())submit(reason)})
    if(reason==='accepted'&&afterDraw)afterDraw(()=>{
      if(enabled())submit('playable')
    })
  }
}
