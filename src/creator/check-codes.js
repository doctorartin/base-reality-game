// Only keys in this table cross the diagnostics boundary. The strings are
// local repair advice and owner-facing labels, never uploaded error text.
export const outcomes={
  'chooser.open':['File picker opened'],
  'chooser.cancel':['Canceled by builder'],
  'chooser.selected':['File selected'],
  'file.zip':['ZIP selected','Send the Builder Kit ZIP to your assistant. Choose the finished .br.json it returns.'],
  'file.extension':['Wrong file type','Choose the finished .br.json file. Renaming a ZIP, image or model will not convert it.'],
  'file.empty':['Empty file','Download the finished file again. If it is still empty, ask your assistant to rerun the kit checks.'],
  'file.too_large':['Over 16 MiB','Keep this file. Ask your assistant to reduce geometry in the largest chunks and run the kit again. A combined build must fit 16 MiB.'],
  'file.place_limit':['Place over 1 MiB','Ask your assistant to simplify the largest meshes and run node finish.mjs work.json again. A single place must fit 1 MiB.'],
  'file.legacy_limit':['Legacy place over 96 KiB','Reduce the checked place to 96 KiB or start with a current kit for this site.'],
  'file.read':['Could not read file','Save the file to this device first. Then choose that local copy.'],
  'json.invalid':['Invalid JSON','Ask your assistant for the actual .br.json file, without Markdown, comments or other text.'],
  'json.parsed':['JSON parsed'],
  'package.contract':['Not a build package','Choose the finished .br.json from the kit checker. A map, site description or chat transcript cannot be played.'],
  'package.version':['Unsupported format version','Download a current kit for the same area and move your work into it. Keep the format supplied by that kit.'],
  'package.missing':['Missing required section','Restore the missing section from the original kit and rerun its checks.'],
  'package.selection':['Different site or kit','Choose the file made for this exact selection. To test a different site, use Upload on the main map.'],
  'package.pin':['Map version mismatch','Download a fresh kit for this site and reapply the edits to its work.json. Keep its original pin.'],
  'package.schema':['Place failed checks','Fix the highlighted check in work.json. Run node finish.mjs work.json and return the checked file.'],
  'package.interrupted':['File check interrupted','Keep the original file. Reload the game and choose it again. If the check stops again, share the check code.'],
  'package.plan':['City plan mismatch','Restore the exact plan from the original ZIP. Recheck the chunks against that plan.'],
  'package.missing_chunk':['Incomplete city or district','Ask your assistant to check every chunk and run node city.mjs finish. Use progress files only for renewal.'],
  'package.chunk_site':['Duplicate or misplaced chunk','Use each selection from plan.json once. Recheck changed chunks, then combine them again.'],
  'package.chunk':['Chunk failed checks','Fix the indicated chunk. Run node city.mjs check N with its number, then finish the combined file.'],
  'package.seam':['City connections or coverage failed','Fix the reported coverage or crossing between chunks. Check each edited chunk before combining.'],
  'package.valid':['Place validated'],
  'package.combined':['Combined build validated'],
  'renew.valid':['Checkpoint validated'],
  'registry.unavailable':['Map check unavailable','Reconnect and retry this file. You do not need to rebuild it.'],
  'registry.ready':['Map loaded'],
  'site.overlap':['Location already built','Use Update for your own place or choose another location and get a new kit.'],
  'site.stale':['Update is out of date','Open the latest published version, get its update kit and apply your edits there.'],
  'storage.saved':['Draft saved'],
  'storage.batch':['All chunks saved together'],
  'storage.unavailable':['Browser storage blocked','Keep the original file. Allow site storage in this browser or open the game in a regular browser and try again.'],
  'storage.full':['Device storage full','Keep the original file. Free space on the device without clearing this site’s drafts, then retry.'],
  'storage.batch_failed':['Could not save all chunks','Keep the combined file. Allow site storage and free space on this device before retrying. No partial build was saved.'],
  'storage.batch_full':['No space for all chunks','Keep the combined file. Free space without clearing this site’s drafts, then retry the whole file.'],
  'preview.requested':['Opening private preview'],
  'preview.opened':['Draft loaded into the game'],
  'preview.playable':['First playable frame'],
  'preview.first_chunk':['First chunk playable'],
  'preview.registry':['Preview map unavailable','Reconnect and retry the preview. Keep this tab or reopen your draft on this device.'],
  'preview.storage':['Preview storage blocked','Allow site storage in this browser and retry the preview.'],
  'preview.missing':['Draft missing on this device','Use the original browser and device or choose the original .br.json again.'],
  'preview.invalid':['Saved draft failed recheck','Choose the original file again for a detailed repair check.'],
  'preview.startup':['3D preview failed to start','Enable WebGL 2, close other 3D tabs and retry the preview in this browser.'],
  'signin.required':['Sign-in needed'],
  'signin.opened':['Sign-in opened'],
  'signin.returned':['Signed in and back at draft'],
  'signin.incomplete':['Returned signed out','Sign in with ChatGPT in this browser, then reopen your saved draft.'],
  'signin.unavailable':['Account check unavailable','Reconnect, reload the saved preview and try Publish again. Your draft stays private.'],
  'signin.profile':['Public profile needed'],
  'signin.profile_failed':['Profile could not be saved','Check the profile details and retry. Your draft stays private.'],
  'publish.started':['Publication requested'],
  'publish.auth':['Sign-in or access issue','Sign in with the account that owns this build or reservation. Retry from your draft.'],
  'publish.conflict':['Publication conflict','Refresh the map and check coverage, active reservations and the latest version before retrying.'],
  'publish.validation':['Publication rejected','Fix the reported issue and check the file again before publishing.'],
  'publish.limited':['Publication limit reached','Keep the draft and retry after the submission limit resets.'],
  'publish.network':['Publication unconfirmed','Reconnect and check your published places before retrying. Your local draft is safe.'],
  'publish.complete':['Publication confirmed'],
  'renew.started':['Renewal requested'],
  'renew.complete':['Reservation renewed'],
  'renew.auth':['Renewal needs sign-in','Sign in with the account holding this reservation and try again.'],
  'renew.rejected':['Progress rejected','Check that this reservation is active and supply new checked progress from its kit.'],
  'renew.network':['Renewal unconfirmed','Reconnect and check your reservation before retrying the checkpoint.'],
  'publish.unverified':['Publication saved, map check incomplete','Check the map again. Do not send another copy.']
}
export const flows=['import','retry','renew','publish']
export const scopes=['unknown','block','interior','centre','district']
export const files=['unknown','br_json','json','zip','other']
export const sizes=['unknown','empty','to96k','to1m','to16m','over16m']
export const versions=['unknown','place1','place2','place3','city1','unsupported']
export const failure=step=>Object.hasOwn(outcomes,step)&&!!outcomes[step][1]
export function validCheck(row){
  return row&&typeof row==='object'&&Object.keys(row).length===6&&typeof row.step==='string'&&
    Object.hasOwn(outcomes,row.step)&&flows.includes(row.flow)&&scopes.includes(row.scope)&&
    files.includes(row.file)&&sizes.includes(row.size)&&versions.includes(row.version)&&
    (row.step.startsWith('renew.')?row.flow==='renew':/^(publish|signin)\./.test(row.step)?row.flow==='publish':
      row.flow==='publish'?/^(registry\.unavailable|storage\.(full|unavailable)|preview\.storage)$/.test(row.step):
      row.flow!=='renew'||!row.step.startsWith('preview.'))
}

// Additional stages require the separate, versioned permission. Never add
// these to outcomes or validCheck: that would silently widen V60 consent.
export const linkPermission='builder-link-1'
const navigationSteps={
  'ghost.ready':'Unbuilt street layer ready','ghost.failed':'Street detail unavailable',
  'ghost.enter':'Entered unbuilt street','ghost.leave':'Returned to authored street',
  'authored.ready':'Authored approach ready','street.shown':'Build here shown',
  'street.tap':'Build here tapped','street.found':'Street fit verified',
  'street.blocked':'No eligible street','interior.kit':'Interior building opened',
  'draft.list':'Your drafts viewed','draft.open':'Version opened','draft.delete':'Delete tapped',
  'draft.confirm':'Delete confirmed','draft.cancel':'Delete cancelled','draft.failed':'Local deletion failed',
  'draft.deleted':'Version deleted','reservation.failed':'Reservation check or release unconfirmed',
  'reservation.released':'Reservation released','hud.build':'HUD changed to Build','hud.resume':'HUD changed to Resume build'
}
export const linkedSteps={
  ...navigationSteps,
  'build.open':'Build opened',
  'area.selected':'Area selected',
  'area.resized':'Area resized',
  'kit.requested':'Builder Kit requested',
  'kit.prepared':'ZIP prepared',
  'kit.saved':'ZIP saved in this browser',
  'kit.storage_failed':'Could not save kit on device',
  'kit.triggered':'ZIP download triggered',
  'kit.prepare_failed':'ZIP preparation failed',
  'kit.download_failed':'Download trigger failed',
  'kit.interrupted':'Kit preparation interrupted',
  'kit.again':'Download again requested',
  'kit.resumed':'Saved kit reopened',
  'kit.instructions':'Instructions shown',
  'kit.help':'Help requested',
  'help.no_file':"AI didn’t produce a file",
  'help.download':"Couldn’t download AI output",
  'help.instructions':"Didn’t know how to use AI",
  'help.time':'Took too long',
  'help.other':'Other',
  'package.matched':'Matched saved kit',
  'package.unmatched':'No saved kit match',
  'upload.interrupted':'Import interrupted',
  'draft.recovered':'Draft reopened',
  'publish.attempt':'Publish tapped',
  'build.abandoned':'Build explicitly abandoned',
  // Append only. Existing replay packets encode positions in this list.
  'kit.confirmed':'Builder reports having the ZIP',
  'kit.handoff':'External browser requested',
  'kit.copied':'Build link copied',
  'kit.info':'Opened the building guide'
}
export const browserClasses=['chromium','firefox','safari','other','unknown']
export const returnTimes=['2to5m','5to15m','15to30m','30to60m','60to120m','over2h']
export const latencyBuckets=['under1s','1to5s','5to30s','30to120s','over120s','unknown']
export const alias=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value)
export const linkedFailure=step=>failure(step)||['ghost.failed','draft.failed','reservation.failed','kit.storage_failed','kit.prepare_failed','kit.download_failed'].includes(step)
export function linkedStage(step,flow,scope){
  if(typeof step!=='string'||!Object.hasOwn(linkedSteps,step)||!scopes.includes(scope))return false
  if(Object.hasOwn(navigationSteps,step))return flow==='navigation'&&scope==='unknown'
  if(step==='publish.attempt')return flow==='publish'
  return flow==='import'||flow==='retry'||flow==='publish'&&step==='draft.recovered'
}
export const helpAnswer=step=>typeof step==='string'&&step.startsWith('help.')&&Object.hasOwn(linkedSteps,step)
export function replayStage(step,flow,scope){
  return linkedStage(step,flow,scope)&&!step.startsWith('help.')
}
// A new, voluntary disclosure is required for these diagnostics. Keep
// new dimensions out of the old tab counters and of replay packets.
export const inputGrant='builder-input-1'
export const suffixes=['br_json','json','zip','double','other']
export const detections=['empty','zip','json','json_like','binary','text','image','pdf','html','unknown']
export const validInput=v=>Array.isArray(v)&&v.length===2&&suffixes.includes(v[0])&&detections.includes(v[1])
// Only an existing channel class may survive an intentional handoff. No
// referring URL, ad ID, free-form campaign, click ID or player identity.
export const referralChannels='friend meta instagram facebook google tiktok youtube reddit x snapchat bing newsletter linkedin'.split(' ')
// These legacy pickers have their own validation and a first-draw gate.
// An original ZIP is only a restoration, never a playable world.
export const archiveKinds=['archive.original','archive.room','archive.exterior']
export const archiveOutcomes=['accepted','restored','extension','empty','limit','read','container','schema','stale',
  'life','clearance','placement','render','mismatch','model','occupied','interrupted','storage','registry'].map(k=>'archive.'+k)
export const inputSteps={
  ...Object.fromEntries([...archiveKinds,...archiveOutcomes,'archive.playable'].map(k=>[k,'Legacy ZIP · '+k.slice(8)])),
  ...Object.fromEntries(referralChannels.flatMap(k=>[['channel.'+k,'Source · '+k],['transfer.'+k,'Build link · '+k]])),
  'input.playable':'Original upload reached a playable frame after return',
  'assistant.codex':'Codex link tapped',
  'assistant.claude':'Claude link tapped',
  'delivery.opted':'Enabled private delivery manually',
  'delivery.enabled':'Kit has private delivery',
  'delivery.report':'First AI estimate received',
  'delivery.started':'Assistant reported starting',
  'delivery.checking':'Assistant reported validation',
  'delivery.available':'Validated delivery available',
  'delivery.received':'File retrieved in the issuing browser',
  'delivery.playable':'Private return reached a playable frame',
  'delivery.failed':'Delivery unavailable',
  'delivery.expired':'Delivery expired',
  'delivery.revoked':'Delivery revoked',
  'delivery.renewed':'Delivery access renewed',
  'world.mounted':'Published geometry mounted'
}
export function inputStage(step,flow,scope){
  if(typeof step!=='string'||!Object.hasOwn(inputSteps,step)||!scopes.includes(scope))return false
  if(step.startsWith('archive.'))return flow==='import'
  return step==='world.mounted'?flow==='publish':flow==='import'||flow==='retry'
}
export function validLinkedCheck(check,detail=false){
  if(!check||typeof check!=='object'||Array.isArray(check))return false
  const {step,flow,scope,file,size,version,build,attempt,resumed,latency,count}=check
  const probed=Object.hasOwn(check,'input')
  if(probed&&(!detail||!['import','retry','renew'].includes(flow)||!validInput(check.input)||
    !/^(?:chooser\.selected|upload\.|file\.|json\.|package\.|registry\.|storage\.|site\.|renew\.|archive\.)/.test(step)))return false
  if(Object.keys(check).length!==(probed?12:11)||!alias(build)||!alias(attempt)||attempt===build||
     typeof resumed!=='boolean'||typeof count!=='boolean'||!(latencyBuckets.includes(latency)||detail&&step?.startsWith?.('delivery.')&&returnTimes.includes(latency))||
     flow==='renew'&&!probed||!files.includes(file)||!sizes.includes(size)||!versions.includes(version))return false
  if(flow==='navigation'&&(resumed||file!=='unknown'||size!=='unknown'||version!=='unknown'))return false
  if(inputStage(step,flow,scope))return detail&&!count&&(probed===step.startsWith('archive.'))
  if(linkedStage(step,flow,scope))return !count
  return validCheck({step,flow,scope,file,size,version})
}
