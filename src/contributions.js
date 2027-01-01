import {populateShared,offerSubmission,event} from './community.js'
import {requireMatch,StreetRepair} from './street-repair.js'
import {loadStudio} from './studio-load.js'
import {studioLimit,sha} from './static-profile.js'
import {inspectPackage,twoFiles} from '../worker/studio.js'
import {strictJSON} from '../worker/scene.js'
import {checkFrontageDraft} from './frontage-draft.js'
import {streets,pilot,frontageAtId} from './areas.js'
import {displayName} from './blocks.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {LoadingManager,Mesh,MeshLambertMaterial,BufferGeometry,Float32BufferAttribute} from 'three'
import {centralplanStrips,clipCentralplanTriangle,underRoofPaving,centralplanGround} from './centralplan-join.js'
import {streetSurfaceTextures,lanePaint} from './world.js'
import sample from '../studio/quay/proof/astra/3D-Package-Borshuset-Quay-A.zip'
const el=id=>document.getElementById(id)
const failure={
 render:'Could not render the street safely. Your previous world is unchanged. Return to the game or try the 3D Package again.',
 placement:'Restore the exact boundary, fixtures and joins.',
 model:'Choose the returned 3D Package ZIP for this area.',
 zip:'Choose the 3D Package ZIP. The Build Kit goes to your AI.',
 artSize:'Choose a 3D Package ZIP up to 8 MiB.',
 size:'Choose a 3D Package ZIP up to 2 MiB.',
 wrong:'Choose the 3D Package for the selected area.',
 occupied:'Already built in this tab.'
}
// Never pass unverified bytes to a decoder. Only the exact first-party
// street meshes for this block, profile and colourway are supported.
export async function checkStreet(unit,bytes){
 const [meta,glb]=twoFiles(bytes)
 const m=strictJSON(meta)
 const location=unit.label+' at X/Z '+unit.center.join(', ')+' m'
 requireMatch(unit.id,m?.blockId,location+' · blockId')
 if(typeof m.finish!=='string'||!Object.hasOwn(unit.hashes,m.finish)||typeof m.contributorDisplayName!=='string')throw Error('model')
 const by=displayName(m.contributorDisplayName),hash=unit.hashes[m.finish]
 const revision=Object.hasOwn(m,'neighborContextRevision')?{neighborContextRevision:unit.contextRevision}:{}
 requireMatch({...unit.contract,...revision,finish:m.finish,contributorDisplayName:by,sha256:hash},m,location+' · manifest')
 requireMatch(hash,await sha(glb),location+' · block.glb digest')
 const loader=new GLTFLoader(new LoadingManager().setURLModifier(()=>{throw Error('model')}))
 const {scene}=await loader.parseAsync(glb.slice().buffer,'')
 if(scene.children.length!==1||!scene.children[0].isMesh)throw Error('model')
 if(!Object.hasOwn(m,'neighborContextRevision')){
   scene.children[0].receiveShadow=true
   return {scene,by}
 }
 // Geometry is the exact signed legacy mesh. Its verified exporter writes
 // contiguous groups of pavers, roadway and trim with constant vertex colours.
 const original=scene.children[0],geometry=original.geometry
 const position=geometry.attributes.position,color=geometry.attributes.color
 const palette={
   granite:[166,67,202],sandstone:[188,71,220],slate:[141,60,189],
 }[m.finish].map(r=>Math.round((r/255)**2.2*255))
 const sections=[[],[],[]]
 for(let i=0;i<position.count;i++){
   const section=palette.indexOf(color.array[i*color.itemSize])
   if(section<0)throw Error('model')
   sections[section].push(position.getX(i),position.getY(i),position.getZ(i))
 }
 const {pavement,roadMap,granite}=streetSurfaceTextures
 const authoredJoin=unit.id==='MMA-CENTRALPLAN'&&m.neighborContextRevision===unit.contextRevision&&!!unit.contextRevision
 for(const [index,raw] of sections.entries()){
   const xyz=authoredJoin?[]:raw
   if(authoredJoin)for(let i=0;i<raw.length;i+=9)xyz.push(...clipCentralplanTriangle([raw.slice(i,i+3),raw.slice(i+3,i+6),raw.slice(i+6,i+9)]))
   if(!xyz.length)continue
   const geo=new BufferGeometry(),uv=[],scale=[4.8,7.2,3][index]
   // Centralplan meets the station approach slab at z=-43. Its authored
   // top face starts at x=30.5 and ends at z=-3 (world.js).
   for(let i=0;i<xyz.length;i+=3)uv.push((xyz[i]-30.5)/scale,(-3-xyz[i+2])/scale)
   geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
   geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
   geo.computeVertexNormals()
   const material=new MeshLambertMaterial({map:[pavement,roadMap,granite][index]})
   const part=new Mesh(geo,material)
   part.receiveShadow=true
   scene.add(part)
 }
 if(authoredJoin){
   const batches=new Map()
   for(const {kind,xyz,uv} of [...centralplanStrips(),...underRoofPaving()]){
     if(!batches.has(kind))batches.set(kind,{xyz:[],uv:[]})
     batches.get(kind).xyz.push(...xyz)
     batches.get(kind).uv.push(...uv)
   }
   for(const [kind,{xyz,uv}] of batches){
     const geo=new BufferGeometry()
     geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
     geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
     geo.computeVertexNormals()
     const mat=kind==='paint'?lanePaint.clone():new MeshLambertMaterial({map:streetSurfaceTextures[kind]})
     const part=new Mesh(geo,mat)
     part.receiveShadow=true
     scene.add(part)
   }
 }
 scene.remove(original)
 geometry.dispose()
 original.material.dispose()
 return {scene,by,groundRing:authoredJoin?centralplanGround.combinedGroundXZ:null}
}
export async function contributions({resolve,probeArchive,install,addStreet,checkShellPlacement,enter,notify}){
 const submit=el('commitQuay'), file=el('quayFile'),terms=el('quayTerms'),
   status=el('transferStatus'), demo=el('tryQuay'),hud=el('quayHud'),guide=el('guide'),empty=el('emptySlot')
 let busy=false,active=false
 function update(){
   submit.disabled=busy||!terms.checked
   terms.disabled=busy
   hud.hidden=!active
   empty.hidden=!active
   demo.textContent=active?'Enter Börshuset Quay A':'Load Quay A sample'
 }
 async function load(chosen=null,initial=false){
   if(busy)return
   const id=location.hash.split('/')[1]
   const target=chosen?streets.find(u=>u.id===id):null
   const frontage=chosen?frontageAtId(id):null
   const report=chosen&&probeArchive?.(chosen,'exterior')
   const note=chosen?status:el('sampleStatus')
   busy=true
   update()
   note.classList.remove('bad')
   note.textContent='Checking package…'
   el('picker').inert=guide.inert=true
   try{
     if(target?.cityReach)event('upload',id)
     if(chosen&&(!/\.zip$/i.test(chosen.name)||!chosen.size||chosen.size>(target?.cityReach?8388608:studioLimit)))throw Error(target?.cityReach?'artSize':'size')
     if(chosen&&!target&&!frontage&&id!==pilot.id)throw Error('wrong')
     target?.checkOwnership?.()
     if(target?.shellScope&&target.loaded)throw new StreetRepair(target.label+' at X/Z '+target.center.join(', ')+' m · Expected an empty parcel, found an installed exterior.')
     if(target?target.loaded:!frontage&&active)throw Error('occupied')
     const bytes=chosen?new Uint8Array(await chosen.arrayBuffer()):sample
     if(frontage){
       await checkFrontageDraft(frontage,bytes)
       throw Error('placement')
     }
     if(target){
       if(target.loadReach){
         const {scene,barriers}=await target.loadReach(bytes)
         addStreet(target,scene,null,barriers)
       }else if(target.shellScope){
         checkShellPlacement(target)
         const {scene,barriers}=await target.loadShell(bytes)
         addStreet(target,scene,null,barriers)
       }else{
         const {scene,by,groundRing}=await checkStreet(target,bytes)
         addStreet(target,scene,groundRing)
         target.by=by
       }
     }else{
       const studio=await loadStudio(await inspectPackage(bytes))
       install(studio.scene,studio)
       active=true
     }
     if(guide.open)guide.close()
     if(!el('picker').hidden)el('resume').click()
     note.textContent=''
     if(!initial){
       enter(false,target?.center)
       report?.('accepted')
       if(target?.cityReach)await offerSubmission(target,bytes)
       else if(target?.catalog)notify(target.report,6000)
       else notify((target?.label||'Quay A')+' · This tab only',2600)
     }
   }catch(e){
     if(initial)throw e
     if(chosen)report?.(!chosen.size?'empty':!/\.zip$/i.test(chosen.name)?'extension':e instanceof StreetRepair?'placement':e)
     if(target?.cityReach)event("invalid",id)
     note.classList.add('bad')
     note.textContent=e instanceof StreetRepair?e.message:e.repair||failure[e.message]||failure.model
   }finally{
     busy=false
     el('picker').inert=guide.inert=false
     file.value=''
     update()
   }
 }
 terms.onchange=update
 submit.onclick=()=>{if(!busy&&terms.checked)file.click()}
 file.onchange=()=>{if(file.files[0]&&terms.checked)load(file.files[0])}
 demo.onclick=()=>{if(active){guide.close();enter()}else load()}
 hud.onclick=()=>{if(active)enter()}
 empty.onclick=()=>{
   if(!active||busy)return
   guide.close();install(null);active=false;update();enter(true)
   el('globe').click()
 }
 // Game-owned, pinned in the static build. No file picker, URL, tab
 // storage or provider can supply the default. Stage before opening Map.
 for(const unit of streets)if(unit.bundled){
   if(!unit.wholeBlock||await sha(unit.bundled)!=='edbd8b6db9f44fe19728133de5a5cdaa9f574aec6cd0deeee4d0e9486066b6eb')
     throw Error('Default street revision changed')
   checkShellPlacement(unit)
   const {scene,barriers}=await unit.loadShell(unit.bundled)
   addStreet(unit,scene,null,barriers)
 }
 // Reopen the unoccupied pilot slot only when returning to its specific kit.
 if(!location.hash.startsWith('#return/'+pilot.id+'/'))await load(null,true)
 await populateShared(resolve,addStreet,enter,notify)
 update()
}
