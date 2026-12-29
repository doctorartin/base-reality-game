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
  'renew.network':['Renewal unconfirmed','Reconnect and check your reservation before retrying the checkpoint.']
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
