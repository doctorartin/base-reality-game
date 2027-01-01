import {portable} from './creator/portable.mjs'
import {execFileSync} from 'node:child_process'
import {readFileSync as file,writeFileSync,mkdirSync,cpSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {gunzipSync,gzipSync} from 'node:zlib'
import {localCandidates} from '../src/generation.js'
import {localZone,cityPlan} from '../src/world-atlas.js'
import {zones,addMalmoAreas} from '../src/districts.js'
addMalmoAreas(JSON.parse(gunzipSync(file('src/malmo-areas.gz'))))
const stock=JSON.parse(gunzipSync(file('src/stockholm.gz')))
const maps=JSON.parse(gunzipSync(file('src/city-maps.gz')))
const extra=localCandidates(JSON.parse(gunzipSync(file('src/infill.gz'))))
const areas={}
for(const z of [...[...zones.slice(2),...extra].map(localZone),...Object.values(maps).flatMap(m=>cityPlan(m.row,stock,maps).areas),...JSON.parse(file('src/capitals.json')).flatMap(row=>cityPlan(row,stock).areas)]){
 const {id,label,ll,mx,boundary,building,frontages}=z
 if(Object.hasOwn(areas,id))throw Error("Duplicate project "+id)
 areas[id]={id,label,ll,mx,boundary,building,...(frontages?.length?{frontages}:{})}
}
// Distribute the BSD notices with the client that decodes kit references.
const notices=['@mapbox/vector-tile/LICENSE.txt','@mapbox/point-geometry/LICENSE','pbf/LICENSE']
  .map(n=>n+'\n'+file('node_modules/'+n,'utf8')).join('\n')
const game=file('dist/game.js','utf8').split('/* Base Reality vector decoder notices')[0]
writeFileSync('dist/game.js',game+'/* Base Reality vector decoder notices\n'+notices.replaceAll('*/','* /')+'*/\n')
const assets={}
const region=JSON.parse(file('src/malmo/region-route.json'))
const cells=JSON.parse(file('src/malmo/region-cells.json'))
for(const {hash,bytes} of region.cells){
  const content=cells[hash]
  if(!content||Buffer.byteLength(content)!==bytes||createHash('sha256').update(content).digest('hex')!==hash)
    throw Error('Recompile the pinned region')
  assets['/regions/'+region.region+'/'+hash+'.json']=['application/json',content,'"'+hash+'"']
}
await build({entryPoints:['src/replay/desk.js'],bundle:true,minify:true,outfile:'dist/admin-replay.js',target:'es2022'})
const preview=process.env.BR_CREATOR_PREVIEW==='1'
const pilot=preview&&process.env.BR_KEEP_TRIALS==='1'&&process.env.BR_PILOT_FRAMES==='1'
if(preview)writeFileSync('dist/index.html',file('web/index.html','utf8').replace('<body>',pilot?'<body data-creator-preview data-pilot>':'<body data-creator-preview>'))
// The title images are licensed separately and never bundled into game.js or source.zip.
// A checkout without the artwork gets the same progress UI with a text title.
const covers={}
if(['wide','tall'].every(orientation=>existsSync('covers/'+orientation+'.webp'))){
 for(const shape of ['wide','tall'])covers[shape]=file('covers/'+shape+'.webp').toString('base64')
}
for(const f of ['index.html','game.js','style.css','three-license.txt','admin.html','admin.js','admin-insights.js','admin-replay.js','admin-player.css','admin.css']){
 const mime={js:'text/javascript',html:'text/html',css:'text/css',txt:'text/plain'}[f.split('.').pop()]
 const body=file('dist/'+f,'utf8')
 assets['/'+f]=[mime,body,'"'+createHash('sha256').update(body).digest('hex')+'"']
}
// Optional, local recordings for the owner review. No media or review routes
// in a normal build, the game bundle, the Builder Kit or a production deploy.
if(preview&&process.env.BR_CHARACTER_PROOF){
  for(const [route,name,mime] of [['/people','index.html','text/html'],['/people.js','view.js','text/javascript']]){
    const body=file(process.env.BR_CHARACTER_PROOF+'/'+name,'utf8')
    assets[route]=[mime,body,'"'+createHash('sha256').update(body).digest('hex')+'"']
  }
}
const source=JSON.parse(execFileSync('python3',['tools/source.py'],{maxBuffer:12*1024*1024}))
// Pin a consenting page to the actual renderer and asset release. A tab
// left open across deployments must not replay against a newer scene.
{
  const page=assets['/index.html']
  page[1]=page[1].replace('</head>','<meta name="br-replay-release" content="'+source.hash.slice(0,12)+'"></head>')
  page[2]='"'+createHash('sha256').update(page[1]).digest('hex')+'"'
  writeFileSync('dist/index.html',page[1])
}
// A reviewed synthetic owner demonstration is optional in private builds.
// It never enters the player app, source archive, D1 or production output.
if(preview&&process.env.BR_REPLAY_SAMPLE){
  const {validateChunk}=await import('../src/replay/wire.js')
  const {chunks,release:recorded}=JSON.parse(file(process.env.BR_REPLAY_SAMPLE,'utf8'))
  if(recorded!==source.hash.slice(0,12)||!Array.isArray(chunks)||!chunks.length||chunks.length>48||
    !chunks.every(({part,...c},i)=>part===i+1&&validateChunk(c)))throw Error('Check owner sample')
  const release=source.hash.slice(0,12)
  const session={v:1,release,part:chunks.length,start:chunks[0].start,end:chunks.at(-1).end,
    lost:chunks.reduce((n,c)=>n+c.lost,0)}
  const body=JSON.stringify({session,chunks,release})
  if(body.length>350000)throw Error('Owner sample too large')
  const page=assets['/admin.html']
  page[1]=page[1].replace('</head>','<meta name="br-owner-sample" content="synthetic"></head>')
  writeFileSync('dist/admin.html',page[1])
  assets['/admin-replay-example.json']=['application/json',body]
}
// The same verified Neptunigatan package already ships in game.js. Reuse
// that range like source.zip instead of duplicating 969 KB in the Worker.
const kit=file('studio/neptunigatan/junction.zip').toString('base64')
const start=assets['/game.js'][1].indexOf(kit)
if(start<0)throw Error('Missing built-in Neptunigatan package')
const stockRange=';export const stockData=assets["/game.js"][1].slice('+start+','+(start+kit.length)+')'
const atlas=Object.fromEntries(['registry','context'].map(k=>[k,file('src/creator/'+k+'.gz').toString('base64')]))
atlas.cityIndex=file('src/creator/cities.gz').toString('base64')
// Reference-only, loaded on Build here. Use the same bytes in source.zip.
atlas.streetOffers=file('src/malmo/street-offers.gz').toString('base64')
atlas.geography=file('src/creator/geographic-guides.gz').toString('base64')
if(preview){
  const {previewPlaces,streetStudy}=await import('./creator/fixtures.mjs')
  atlas.examples=previewPlaces()
  atlas.study=streetStudy()
}
// In the restricted drive build only, mirror these exact published
// revisions as read-only catalog items. Never seed the private database.
// The production game continues to use the live public catalog.
if(pilot){
  // Optional signed-out, read-only response for private regression runs.
  // Never imported into D1, source.zip, the offline kit or the public game.
  if(process.env.BR_PUBLIC_READBACK){
    const raw=file(process.env.BR_PUBLIC_READBACK)
    if(createHash('sha256').update(raw).digest('hex')!=='a5cb5e9bb4f439fc2c856f5c3f6aa3685947fae3ad0870bfdf7846f0b1b037bc')
      throw Error('Confirm the signed-out published snapshot before staging.')
    const proof=JSON.parse(raw)
    if(proof.place.own!==false||proof.place.rev!==1)throw Error('Use the unmodified public edition.')
    atlas.readback=proof
  }
  const {items}=JSON.parse(file('worker/approved-places.json','utf8'))
  const pinned=[
    ['emporia-entrance',file('worker/emporia.br.json'),'74e45eccbab590633e987fc96367168984d6ed49813ad89ac19c9135ef308617'],
    ['349a4d15-34eb-41a1-a09d-a9a20621a309',gunzipSync(file('worker/ovagen.br.json.gz')),'f7d1fb728ce2cd6a3c01492a5255a4976ef47cb8459aa58645b447bc306e8c17']
  ]
  for(const [id,body,sha] of pinned){
    const {meta,by,rev,created}=items.find(row=>row.id===id)
    const pkg=JSON.parse(body)
    if(rev!==1||createHash('sha256').update(JSON.stringify(pkg)).digest('hex')!==sha)throw Error('Recheck the public street before staging.')
    atlas.examples.push({place:{...meta,id,rev,by,created,own:false,sample:true},package:pkg})
  }
}
// Approved public content is independent of demo fixtures and private studies.
// Omit the site-specific account binding and release records from source.zip.
if(!preview&&existsSync('worker/approved-places.json')){
  atlas.approved=JSON.parse(file('worker/approved-places.json','utf8'))
  atlas.approved.items.find(p=>p.id==='emporia-entrance').package=JSON.parse(file('worker/emporia.br.json','utf8'))
}
atlas.kit={source:portable,license:file('LICENSE','utf8')}
// A reviewed subset of the same allowlist as /source.zip. No Git token,
// user state, authoring account, private photography or publishing API.
const reviewed=new Set(file('tools/source-files.txt','utf8').split('\n'))
const reference=['malmo/facades','malmo/addresses','malmo/roofs','malmo/access','malmo/materials',
  'malmo/lund','malmo/streetcraft','malmo/life','malmo/paving','malmo/flow','malmo/furniture',
  'stockholm/geometry','stockholm/public-space','stockholm/surfaces','people','central/field-motion',
  'motion','interaction','ride','boarding','evasion','prop-play','creator/living','creator/street-scene',
  'creator/quality','creator/streetscape','creator/quay','malmo/hallplats','creator/scene','creator/cladding','creator/horizon','creator/surround','creator/survey','creator/contours','creator/decks','creator/furniture','creator/directions','creator/native-plan','creator/contract','creator/site','creator/runtime','creator/city-stream','creator/street-surfaces',
  'malmo/model','malmo/detail','malmo/housing','malmo/parking','stockholm/model','stockholm/streets',
  'commuter','commuter-finish','seat','entrances','central/crowd-pass','game',
  'creator/construction','creator/window-rows','creator/house','rooms/balconies','rooms/break-ring','rooms/cut-volume',
  'rooms/deformation','rooms/slab-breaks','rooms/envelope','rooms/legacy','rooms/shell-view','play/line-range','play/facade-lines','play/roof-lines',
  'malmo/torso-profile','creator/occupancy','rooms/facade','rooms/city','rooms/walk-in','rooms/levels','rooms/level-plan',
  'rooms/shoulder-camera','lift-picker','ledges','parapets','play/roof-pickups',
  'rooms/level-art','rooms/surfaces','rooms/surface-art','rooms/surface-cuts','rooms/fracture','rooms/fragments','car-flare','rooms/strike-ray','rooms/contacts',
  'play/catalog','play/placement','play/creator-routes','play/coast','play/counter-plan','play/rules',
  'daily','crowd','station-locals','human/contact','human/falls','human/grip','human/groom','human/identity','human/impact','human/notice','human/recovery','human/routines','human/state','human/surface','human/traverse','human/wardrobe']
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
atlas.kit.basis={source:source.hash,renderer:digest(assets['/game.js'][1]),schema:digest(atlas.kit.source)}
// Same-origin lazy validation for the travelling client only. Offline
// viewers and browsers that block workers use their local copy.
{
  const bundle=await build({entryPoints:['src/creator/check-street.js'],bundle:true,minify:true,write:false,
    target:'es2022',define:{__GAME_RELEASE__:JSON.stringify(source.hash.slice(0,12))}})
  const js=bundle.outputFiles[0].text
  assets['/check-street.js']=['text/javascript',js,'"'+digest(js)+'"']
  writeFileSync('dist/check-street.js',js)
}
if(preview){
  const {guide}=await import('./play/guide.mjs')
  const body=guide(process.env.BR_PLAY_COVER)
  assets['/play']=['text/html',body,'"'+digest(body)+'"']
}
const driveLab=preview&&process.env.BR_DRIVE_LAB==='1'
if(driveLab){
  const bundle=await build({entryPoints:['tools/drive-lab/main.js'],bundle:true,minify:true,write:false,target:'es2022'})
  const styles=file('web/style.css','utf8').split('/* drive pads */')[1].split('/* end drive pads */')[0]
  const html=file('tools/drive-lab/index.html','utf8').replace('/* insert stick styles */',()=>styles+'\n'+file('tools/drive-lab/sticks.css','utf8'))
  const js=bundle.outputFiles[0].text
  assets['/drive']=['text/html',html,'"'+digest(html)+'"']
  assets['/drive.js']=['text/javascript',js,'"'+digest(js)+'"']
}
if(preview&&process.env.BR_ROOM_PROOF){
  const {tour}=await import('./rooms/guide.mjs')
  for(const [route,mime,body] of tour(process.env.BR_ROOM_PROOF,atlas.kit.basis))
    assets[route]=[mime,body,'"'+digest(body)+'"']
}
{
  const {survey}=await import('./creator/district-sample.mjs')
  const {sample,site}=survey()
  if(preview)atlas.comparison=sample
  sample.package.basis=atlas.kit.basis
  atlas.kit.district={site,example:sample.package}
}
atlas.kit.inspect=file('tools/creator/inspect-draft.py','utf8')
atlas.kit.engineLicense=assets['/three-license.txt'][1]
atlas.kit.reference=Object.fromEntries(reference.map(k=>{
  const name='src/'+k+'.js'
  if(!reviewed.has(name))throw Error('Reference not reviewed for source export: '+name)
  return [name,file(name,'utf8')]
}))
for(const doc of ['docs/characters.md','docs/creator-occupancy.md']){
  if(!reviewed.has(doc))throw Error('Missing reviewed reference '+doc)
  atlas.kit.reference[doc]=file(doc,'utf8')
}
atlas.kit.hashes=Object.fromEntries(['index.html','style.css','game.js'].map(f=>[f,digest(assets['/'+f][1])]))
atlas.kit.hashes.registry=digest(file('src/creator/registry.gz'))
// The web host can wrap HTML or vary a cached document. Export signed-out,
// same-origin *bytes* of exactly this client, with no second bundled game.
const viewerParts={}
const viewerLengths={}
for(const [name,hash] of Object.entries(atlas.kit.hashes)){
  const binary=name==='registry'
  const raw=binary?file('src/creator/registry.gz'):assets['/'+name][1]
  viewerLengths[name]=Buffer.byteLength(raw)
  const ranges=[]
  for(let i=0;i<raw.length;){
    let end=Math.min(i+1536000,raw.length)
    if(!binary&&end<raw.length&&raw.charCodeAt(end-1)>=0xd800&&raw.charCodeAt(end-1)<=0xdbff)end--
    const part=raw.slice(i,end)
    ranges.push([i,end,Buffer.byteLength(part),digest(part)])
    i=end
  }
  viewerParts[name]=ranges
}
atlas.kit.parts=viewerParts
atlas.kit.sizes=viewerLengths
atlas.kit.inspect=atlas.kit.inspect.replace('# STAMP RELEASE HERE','STAMP = '+JSON.stringify({
  basis:atlas.kit.basis,hashes:atlas.kit.hashes,sizes:viewerLengths
}))
// Keep the full builder reference out of JS compilation at Worker startup.
// Only the kit response needs it. Pin its bytes before serving the stream.
{
 const body=Buffer.from(JSON.stringify(atlas.kit))
 const zip=gzipSync(body,{level:9})
 if(!gunzipSync(zip).equals(body))throw Error('Builder reference differs')
 atlas.coreGzip=zip.toString('base64')
 const {basis,parts,sizes,hashes}=atlas.kit
 atlas.kit={basis,parts,sizes,hashes}
 console.log('PASS builder reference bytes',body.length,'compressed',zip.length)
}
// Preserve authenticated owner access for the separate dashboard. Never
// embed the production identifier, admin email or account records in a preview.
const configured=existsSync('worker/owner.sha256')?file('worker/owner.sha256','utf8').trim():''
const owner=preview&&configured?'preview:'+createHash('sha256').update('br-preview:'+configured).digest('hex'):configured
// Compiling every coordinate in the legacy area index as JS exhausted
// the host's startup budget. Keep the ID dictionary and decode one JSON
// value on first lookup. No area parsing is needed to play or log a visit.
function areaTable(index){
  return new Proxy(index,{
    get(rows,id){
      if(!Object.hasOwn(rows,id))return undefined
      const row=rows[id]
      return typeof row==='string'?(rows[id]=JSON.parse(row)):row
    }
  })
}
const packedAreas=Object.fromEntries(Object.entries(areas).map(([id,row])=>[id,JSON.stringify(row)]))
const areaModule='export const areas=('+areaTable.toString()+')('+JSON.stringify(packedAreas)+');'
const checkAreas=areaTable({...packedAreas})
for(const id of Object.keys(areas)){
  const decoded=checkAreas[id]
  if(!Object.hasOwn(checkAreas,id)||JSON.stringify(decoded)!==packedAreas[id]||checkAreas[id]!==decoded)
    throw Error('Legacy area encoding mismatch '+id)
}
if(checkAreas.__proto__!==undefined||checkAreas.constructor!==undefined)throw Error('Invalid area dictionary')
console.log('PASS '+Object.keys(areas).length+' legacy areas checked with deferred geometry decoding')
const data={assets,atlas,source,covers,owner}
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
if(existsSync('.openai/hosting.json'))cpSync('.openai/hosting.json','dist/.openai/hosting.json')
cpSync('drizzle','dist/drizzle',{recursive:true})
if(preview&&process.env.BR_KEEP_TRIALS==='1'||driveLab){
  const path='dist/drizzle/meta/_journal.json'
  const journal=JSON.parse(file(path))
  journal.entries.splice(4,0,{idx:4,version:'6',when:1798333200001,tag:'0004_drive_trials',breakpoints:true})
  if(pilot||process.env.BR_KEEP_PILOT_MIGRATION==='1'){
    journal.entries.splice(11,0,{idx:11,version:'6',when:1798711200000,tag:'0011_pilot_frames',breakpoints:true})
    cpSync('tools/drive-lab/0011_pilot_frames.sql','dist/drizzle/0011_pilot_frames.sql')
  }
  journal.entries.forEach((e,i)=>e.idx=i)
  writeFileSync(path,JSON.stringify(journal,null,2)+'\n')
  cpSync('tools/drive-lab/0004_drive_trials.sql','dist/drizzle/0004_drive_trials.sql')
}
await build({entryPoints:[pilot?'tools/drive-lab/pilot-server.js':driveLab?'tools/drive-lab/server.js':'worker/index.js'],outfile:'dist/server/index.js',bundle:true,minify:true,format:'esm',target:'es2022',plugins:[{name:'junction',setup(ctx){
 ctx.onResolve({filter:/generated\.js$/},()=>({path:'generated',namespace:'junction'}))
 ctx.onLoad({filter:/.*/,namespace:'junction'},()=>({contents:areaModule+Object.entries(data).map(([k,v])=>'export const '+k+'='+JSON.stringify(v)).join(';')+stockRange}))
}}]})
