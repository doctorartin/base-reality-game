import {lifeRules,validLife} from './life-rules.js'
import {artLimit,unpackArt} from './mesh-load.js'
import {meshGuide,pack,artFiles} from './mesh-kit.js'
import photoGate from './photo-review.js'
import {intersects,validate} from './layout.js'
import {blockFiles} from './kit-names.js'
import {storeZip} from './world-kits.js'
import {readScene} from '../worker/scene.js'

const landing={x:4,z:4.75,w:5,d:2.5}
const access=['stairs','lift']
export function genericInterior(slot){
  return {version:1,slot,access:[...access],items:[
    {id:'bench',x:.65,z:2.2,rotation:90},
    {id:'bench',x:7.35,z:2.2,rotation:270},
    {id:'planter',x:.68,z:4.79,rotation:0},
    {id:'planter',x:7.32,z:4.79,rotation:0},
    {id:'bin',x:1.55,z:.58,rotation:0},
    {id:'sign',x:6.25,z:.52,rotation:180}
  ]}
}

// Existing renderer consumes the same strict three-field layout. Check the
// roof commitment before removing it, plus rotated footprints after parsing.
function roomRaw(data,slot){
  if(!data||typeof data!=='object'||data.slot!==slot)throw Error('This package belongs to a different entrance.')
  if(JSON.stringify(data.access)!==JSON.stringify(access))
    throw Error('Include both fixed roof routes in access, stairs first and lift second.')
  const {access:_,...layout}=data
  const raw=JSON.stringify(layout)
  if(Object.keys(layout).length!==3||layout.version!==1||!Array.isArray(layout.items))
    throw Error('Use exactly version 1, slot, access and items as shown in room.json.')
  const {boxes}=validate(raw,slot)
  const i=boxes.findIndex(b=>intersects(b,landing))
  if(i>=0)throw Error('Item '+(i+1)+' blocks the stairs or lift. Leave the entire rear landing clear.')
  return raw
}

export async function readInterior(bytes,slot){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>artLimit)
    throw Error('Choose a 3D Package ZIP up to 8 MiB.')
  let data
  try{
    data=await readScene(new Request('https://local.invalid/',{
      method:'POST',headers:{'Content-Type':'application/zip'},body:bytes
    }),true)
  }catch{
    throw Error('Use the returned 3D Package ZIP with only scene.json inside. The Build Kit cannot be played.')
  }
  if(data&&Object.hasOwn(data,'art')){
    const {art,life,...layout}=data
    if(Object.hasOwn(data,'life')&&!validLife(life))throw Error('Restore the street life profile with the original exporter.')
    const raw=roomRaw(layout,slot)
    const group=unpackArt(art,[0,0,8,6],true)
    const walls=[]
    for(const m of group.children){
      const b=m.geometry.boundingBox
      if(b.max.y+m.position.y<.14||b.min.y+m.position.y>1.98)continue
      const box={x:(b.min.x+b.max.x)/2+m.position.x,z:(b.min.z+b.max.z)/2+m.position.z,w:b.max.x-b.min.x,d:b.max.z-b.min.z}
      if(box.w<.04||box.d<.04)continue
      if(intersects(box,{x:0,z:.9,w:1.75,d:4.2})||intersects(box,{x:0,z:-1.75,w:5,d:2.5}))
        throw Error('Separate furniture meshes and leave the centre aisle and lift clear.')
      walls.push(box)
    }
    return {raw,group,walls}
  }
  return roomRaw(data,slot)
}

export function buildInteriorKit(door){
  const files=blockFiles(door.label+' interior')
  const example=genericInterior(door.slot)
  const prompt=[
    'Before creating a custom room, request permitted photos or stills from the contributor’s own interior footage. Request opposite views, a 360° sequence where available and close-ups of distinctive furniture, fittings and materials. Inventory incoming batches and wait for the contributor to explicitly confirm all images are attached and you may build. Do not start early or offer a generic substitute. If a video is unsupported ask for stills. Keep pictures out of the ZIP.',
    'Design a small playable interior for '+door.label+'. Read the attached Build Kit and return a downloadable file named '+files.model+'.',
    'Use original.json as described in ART.md. Build each object as its own mesh with original textures. Read PLAY.md. Assign an animated mischief single tap and an animated kind double tap to every prop. Keep the 8 m × 6 m shell and station access clear. X is 0–8 from the left. Z is 0–6 from entry toward the rear. Y is height 0–3.5. Reserve x=3.1..4.9 z=0..4.2 and x=1.5..6.5 z=3.5..6 for travel. Group each furniture collider separately. Use separate thin surface treatments for other materials.',
    'Require at least two opposite views. After explicit completion only, write photo-review.json with confirmed true, views as an array of distinct descriptions and activity quiet, everyday or busy. Run python export.py to bake the meshes, textures, and action rules. No other files in the result. The game supplies the working exit, lift and stairs on eligible roofs.',
    meshGuide
  ].join('\n\n')
  const exporter=`${photoGate}
import json,zipfile
from pathlib import Path
${pack}
scene=json.loads(Path('room.json').read_text(encoding='utf-8'))
scene['life']=${JSON.stringify(lifeRules)}
scene['art']=compile_art(dict(tiles=[],assets=[],objects=[],paths=[]),[],[],[])
save_scene(scene,${JSON.stringify(files.model)})
`
  return {prompt,filename:files.kit,bytes:storeZip({...artFiles,'PROMPT.md':prompt,'room.json':JSON.stringify({...example,items:[]}),'export.py':exporter})}
}

export function interiorKit(editor,preview,probeArchive){
  const el=id=>editor.querySelector('#'+id)
  const input=el('roomFile'),error=el('error'),intro=el('roomChoices'),result=el('roomReturn')
  let kit,slot,saved,epoch=0
  function enter(raw,generic=false){
    epoch++
    preview(raw,null,generic)
  }
  function choices(){
    epoch++
    intro.hidden=false;result.hidden=true
    el('fallback').hidden=true
    error.textContent=''
    editor.scrollTop=0
  }
  function download(){
    const a=document.createElement('a')
    try{
      a.href=URL.createObjectURL(new Blob([kit.bytes],{type:'application/zip'}))
      a.download=kit.filename
      document.body.append(a)
      a.click()
      el('roomZip').textContent='Build Kit requested. Check Downloads.'
    }catch{el('roomZip').textContent='Download unavailable. Retry the Build Kit.'}
    finally{
      a.remove()
      if(a.href)setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    }
  }
  async function copy(){
    const current=epoch
    const status=el('roomStatus')
    status.textContent='Prompt included in PROMPT.md.'
    try{
      await navigator.clipboard.writeText(kit.prompt)
      if(current===epoch)status.textContent='Prompt copied. Also in PROMPT.md.'
    }catch{
      if(current!==epoch)return
      status.textContent='Copy unavailable. Use PROMPT.md or copy below.'
      el('fallback').value=kit.prompt
      el('fallback').hidden=false
    }
  }
  for(const [id,title,url,mark] of [
    ['roomCodex','Codex','https://chatgpt.com/codex','chatgptMark'],
    ['roomClaude','Claude Code','https://claude.ai/code','claudeMark']
  ]){
    const button=el(id)
    button.onclick=()=>{
      if(intro.hidden)return
      intro.hidden=true;result.hidden=false;error.textContent=''
      const link=el('roomLaunch')
      link.href=url;link.textContent='Open '+title+' again'
      copy()
      download()
      try{link.click()}catch{/* A direct link remains in the dialog. */}
      editor.scrollTop=0
    }
    const icon=button.querySelector('img')
    // Use the same bundled official marks as the map, never a remote URL.
    button.dataset.mark=mark
    icon.alt=''
  }
  el('roomSave').onclick=download
  el('roomBack').onclick=choices
  el('try').onclick=()=>enter(roomRaw(genericInterior(slot),slot),true)
  el('roomResume').onclick=()=>{if(saved)enter(saved)}
  el('roomUpload').onclick=()=>input.click()
  input.onchange=async()=>{
    const file=input.files[0]
    input.value=''
    if(!file)return
    const current=++epoch
    const report=probeArchive?.(file,'room')
    error.textContent=''
    try{
      if(!/\.zip$/i.test(file.name)||file.size>artLimit)throw Error('Choose a 3D Package ZIP up to 8 MiB.')
      const raw=await readInterior(new Uint8Array(await file.arrayBuffer()),slot)
      if(current!==epoch||!editor.open)return report?.('interrupted')
      enter(raw)
      report?.(editor.open?'schema':'accepted')
    }catch(e){
      report?.(!file.size?'empty':!/\.zip$/i.test(file.name)?'extension':file.size>artLimit?'limit':e)
      if(current===epoch&&editor.open)error.textContent=e.message
    }
  }
  editor.addEventListener('close',()=>epoch++)
  return {open(door,savedRaw){
    choices()
    slot=door.slot;kit=buildInteriorKit(door)
    saved=null
    if(savedRaw){
      try{saved=savedRaw.group?savedRaw:roomRaw({...JSON.parse(savedRaw),access},slot)}catch{/* No incompatible legacy resume. */}
    }
    el('roomResume').hidden=!saved
    el('roomName').textContent=door.label+' · This tab'
    for(const button of editor.querySelectorAll('[data-mark]')){
      const icon=button.querySelector('img'),src=document.getElementById(button.dataset.mark)?.src
      icon.hidden=!src?.startsWith('data:')
      if(!icon.hidden)icon.src=src
    }
    editor.showModal()
  }}
}
