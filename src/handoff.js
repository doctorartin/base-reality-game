import {guidedKit} from './world-kits.js'
import {event} from './community.js'
import checklist from './view-checklist.md'
import referenceGuide from './reference-guide.md'
import studioKit from '../studio/quay/Build-Kit-Borshuset-Quay-A.zip'
import providerPrompt from '../studio/quay/CONTRACT.md'
import { geographic } from './exterior.js'
import { kitMetadata } from './kit-metadata.js'
import chatgptMark from './brand/chatgpt-blossom-white.svg'
import claudeMark from './brand/claude.svg'
import { pilot,stationPart } from './areas.js'
import { visit } from './playtest.js'
const el=id=>document.getElementById(id)
const providers={chatgpt:['Codex','https://chatgpt.com/codex'],claude:['Claude Code','https://claude.ai/code']}
function instruction(contract,surface,frontage=false){
  const scope=frontage ? 'Return the evidence draft as specified by the frontage contract. Identify missing exterior measurements.' : surface
    ? 'Street surface only. Choose granite, sandstone or slate and optional contributor credit. No new geometry.'
    : 'Edit only the options in design.json allowed by CATALOG.md.'
  return ['Use the attached Build Kit. Read PROMPT.md before editing.',contract,scope,referenceGuide].join('\n\n')
}
// Only curated IDs and the launch choice go in the local fragment. Never
// forward private prompts, manifests, location, files or the referring page.
export function handoff(){
  el('chatgptMark').src=chatgptMark
  el('claudeMark').src=claudeMark
  let kit=studioKit,contract=providerPrompt,prompt=instruction(providerPrompt,false)
  let area,generation=0,returned=false,blob
  // Touch buttons fire on pointerup. A delayed native click can land on
  // a different control after layout changes. Only consume that echo.
  let ignoreUntil=0
  const panel=el('unit')
  panel.addEventListener('pointerdown',()=>{ignoreUntil=0},true)
  panel.addEventListener('click',e=>{
    if(e.isTrusted&&e.detail>0&&performance.now()<ignoreUntil){
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },true)
  function save(hash){
    if(location.protocol.startsWith('http'))history.replaceState(null,'',location.pathname+location.search+hash)
  }
  function close(){
    generation++
    if(returned)save('')
    area=null;returned=false;blob=null
    el('unit').hidden=true
    el('availability').hidden=false
    el('draft').classList.remove('unit')
    el('quayTerms').checked=false
    el('quayFile').value=''
    el('commitQuay').disabled=true
    el('transferStatus').textContent=''
  }
  function select(unit){
    close()
    ignoreUntil=performance.now()+550
    area=unit.prepare?.()||unit
    const live=area===pilot||area.contract||area.frontageDraft||area.shellScope||area.cityReach||area.catalog
    kit=area.kit?Uint8Array.from(atob(area.kit),c=>c.charCodeAt(0)):studioKit
    kit=guidedKit(kit)
    contract=area.prompt||providerPrompt
    const metadata=live&&!area.spawn&&!area.review?kitMetadata(area):null
    prompt=area.shellScope?[
      'Use the attached Build Kit with file and Python tools. Return 3D Package – Ebbas hus.zip using its export.py. Leave the fixed street and all boundary coordinates unchanged.',
      'Use the exact museum scope fields, wallHeight 2.4–12 m and roof rise 0.25–4 m. Keep features within each wall without overlaps. Read the remaining rules in PROMPT.md.',
      contract].join('\n\n'):instruction(contract,!!area.contract,area.frontageDraft)
    if(area.cityReach||area.catalog)prompt=contract
    prompt+='\n\nRead STREET-LIFE.md for the shared traffic, pedestrian and mobile detail requirements.'
    if(!prompt.includes('PLAY.md'))prompt+='\n\nKeep every permitted route walkable across seams and stairs. Preserve clear vault approaches, roof slopes, short climbs up to 3 m and grapple landings above that. Keep mischief single taps and kind double taps animated wherever the supplied format supports props. For locked surfaces keep all existing interaction and collision geometry intact. Build every background house as a closed, solid volume with a rear wall, side returns and roof. Respect the scope of this kit.'
    if(metadata){
      const streetView='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+encodeURIComponent(metadata.coordinates)
      prompt=[checklist,metadata.name,metadata.description,metadata.coordinates,metadata.mapsUrl,streetView,
        prompt.replace(checklist.trim(),'')].filter(Boolean).join('\n')
    }
    el('unit').hidden=false
    el('availability').hidden=true
    el('draft').classList.add('unit')
    const central=stationPart(area)
    el('areaLabel').textContent=central?'Centralplan':area.label
    const coordinates=metadata?.coordinates||(area.ll||geographic(area.spawn||area.center)).slice().reverse().map(value=>value.toFixed(6)).join(', ')
    const locationLink=el('areaLocation')
    locationLink.href=metadata?.mapsUrl||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(coordinates)
    locationLink.textContent=coordinates
    locationLink.setAttribute('aria-label','Open '+coordinates+' in Google Maps')
    el('kitNotes').open=false
    el('kitNotes').hidden=!metadata
    el('stationNotes').hidden=!central
    el('areaDescription').hidden=!metadata
    el('areaDescription').textContent=metadata?.description||''
    el('quayUpload').querySelector('small').textContent=(area.cityReach?'8 MiB ZIP · 16 MiB unpacked':area.shellScope||area.catalog?'24 KiB':'2 MiB')+' max · Preview locally, then sign in to publish a full block.'
    el('surfaceScope').hidden=!(area.contract||area.surfaceTest)
    el('surfaceDetail').textContent=central?
      (area.id==='MMA-CENTRALPLAN'?'Station approach':'North approach')+' only. Roofs and canal are references.':'Paving only, no buildings.'
    el('areaType').textContent=area.spawn?(area.surfaceTest?'Paving in this tab':'Built in 3D'):area.frontageDraft?'Evidence only · No placement':live?'Build here':'Mapped frontage'
    if(area.subset)el('surfaceDetail').textContent='Legacy paving only. This does not complete the street.'
    if(area.cityReach)el('areaType').textContent=area.spawn?'Playable area':area.world?'Buildable area · '+area.city:'Street + two exteriors · This tab'
    if(area.wholeBlock)el('areaType').textContent=area.bundled?'Snapperupsgatan · Separate playable street':area.spawn?'Snapperupsgatan · In this tab':'Snapperupsgatan · 3 exteriors + 45 m street'
    el('providers').hidden=!metadata
    el('spawn').hidden=!area.spawn
    el('unitIntro').hidden=!!area.spawn
    el('unitResult').hidden=true
    const builder=!!metadata&&!area.frontageDraft&&!area.catalog
    el('unit').classList.toggle('builder',builder)
    el('instruction').hidden=builder
    el('instruction').textContent=area.frontageDraft?'Return an evidence draft for checking only.':'This frontage needs more evidence.'
    if(area.catalog||area.review){
      el('areaType').textContent=area.review?'Reference only · No placement':area.spawn?'Complete fixture · This tab':'Street fixture · This tab'
      el('instruction').textContent=area.summary
    }
    el('draft').scrollTop=0
    if(area===pilot)visit.selection('')
  }
  function backToGame(provider){
    returned=true
    save('#return/'+area.id+'/'+provider)
    el('unitIntro').hidden=true
    el('unitResult').hidden=false
    el('areaType').textContent='Return to Malmö'
    el('kitNotes').open=false
    el('kitGuide').textContent=area.frontageDraft?'Check the returned draft ZIP here. It cannot be placed.':'Open the existing legacy ZIP for this return link.'
    el('commitQuay').textContent=area.frontageDraft?'Check draft':'Open legacy ZIP'
    el('quayUpload').hidden=false
    el('textKit').hidden=true
    if(provider==='claude')offerText()
    const [name,url]=providers[provider]
    el('launchAgain').href=url
    el('launchAgain').textContent='Open '+name+' again'
    el('unitSave').hidden=el('unitCopy').hidden=true
    el('zipStatus').textContent=''
    el('copyStatus').textContent='Prompt included in the ZIP.'
    el('draft').scrollTop=0
  }
  const textUrls=new Map()
  // Only the bundled, first-party Build Kit is decoded here. The upload
  // path never feeds this reader. Keep exactly the same source documents.
  async function offerText(){
    const selected=area,studioKit=kit,providerPrompt=contract,instruction=prompt
    try{
      const cache=selected.kit||selected.id
      let textUrl=textUrls.get(cache)
      if(!textUrl){
        const files={},decode=new TextDecoder()
        const view=new DataView(studioKit.buffer,studioKit.byteOffset,studioKit.byteLength)
        for(let i=0;view.getUint32(i,true)===0x04034b50;){
          const n=view.getUint16(i+26,true),start=i+30+n+view.getUint16(i+28,true)
          const key=decode.decode(studioKit.subarray(i+30,i+30+n))
          const end=start+view.getUint32(i+18,true)
          const stream=new Blob([studioKit.subarray(start,end)]).stream()
          const file=new Response(view.getUint16(i+8,true)===0?stream:stream.pipeThrough(new DecompressionStream('deflate-raw')))
          if(key.endsWith('.jpg')){
            const bytes=new Uint8Array(await file.arrayBuffer())
            let binary=''
            for(let j=0;j<bytes.length;j+=8192)binary+=String.fromCharCode(...bytes.subarray(j,j+8192))
            files[key]={base64:btoa(binary)}
          }else files[key]=await file.text()
          i=end
        }
        if(!files['export.py']||files[selected.shellScope?'PROMPT.md':'CONTRACT.md']!==providerPrompt)throw Error()
        const instructions=instruction+' Recreate files from this JSON in your own workspace. Decode the JPEG base64 fields. All other files are UTF-8 text.'
        textUrl=URL.createObjectURL(new Blob([JSON.stringify({instructions,files})],{type:'application/json'}))
        textUrls.set(cache,textUrl)
      }
      if(area!==selected||!returned)return
      const link=el('textKit')
      link.href=textUrl
      link.download=selected.files.kit.replace(/zip$/,'json')
      link.hidden=false
    }catch{el('textKit').hidden=true}
  }
  async function copy(){
    const key=++generation
    el('unitCopy').hidden=true
    try{
      await navigator.clipboard.writeText(prompt)
      if(key===generation)el('copyStatus').textContent='Prompt copied · Also in PROMPT.md.'
    }catch{
      if(key!==generation)return
      el('copyStatus').textContent='Copy unavailable. Use PROMPT.md in the ZIP or retry.'
      el('unitCopy').hidden=false
    }
  }
  function download(){
    const a=document.createElement('a')
    try{
      blob??=new Blob([kit],{type:'application/zip'})
      a.href=URL.createObjectURL(blob)
      a.download=area.files.kit
      document.body.append(a)
      visit.add('export_prepared')
      a.click()
      el('unitSave').hidden=true
      el('zipStatus').textContent='Build Kit requested · Check Downloads.'
      visit.add('export_triggered')
    }catch{
      el('zipStatus').textContent='Build Kit download could not start.'
      el('unitSave').hidden=false
      visit.add('export_failed')
    }finally{
      a.remove()
      if(a.href)setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    }
  }
  for(const provider of Object.keys(providers))el(provider).onclick=()=>{
    if(!area?.files||returned||el('providers').hidden)return
    ignoreUntil=performance.now()+550
    event('kit',area.id)
    backToGame(provider)
    // Invoke every activation-sensitive operation before yielding. Plain
    // HTTPS only. Query links can auto-submit or require a Code account.
    copy()
    download()
    try{el('launchAgain').click()}catch{/* keep the direct link for a manual launch */}
  }
  el('unitCopy').onclick=copy
  el('unitSave').onclick=download
  return {select,close,backToGame,get area(){return area},get returned(){return returned}}
}
