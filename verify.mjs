import assert from 'node:assert/strict'
import {readFileSync as read,readdirSync} from 'node:fs'
import {inspectPackage} from './worker/studio.js'
import {play} from './src/play-options.js'
import {visit} from './src/playtest.js'
const zip=read('studio/quay/proof/astra/3D-Package-Borshuset-Quay-A.zip'),kit=read('studio/quay/Build-Kit-Borshuset-Quay-A.zip')
const a=await inspectPackage(new Uint8Array(zip))
assert.equal(a.hash,'c7ce8236570fe4ff567c7e5aeea8d1030b2f89eb705a3143282defb4caba0294')
await assert.rejects(()=>inspectPackage(new Uint8Array(kit)))
const js=read('dist/game.js','utf8'),html=read('dist/index.html','utf8')
assert(js.includes(zip.toString('base64'))&&js.includes(kit.toString('base64')))
// The share cue persists a Boolean. A separate interrupted-save journal
// stores only pending wallet commands and their opaque profile revision
// guard. Builder consent may store only the explicit "yes" preference,
// read at startup and after a history restore. A separately consented
// replay may store its expiry and one short builder handoff. No samples
// or arbitrary values are allowed in tab storage.
const cueKey=js.match(/([\w$]+)="junction\.moment-cue\.1"/)?.[1]
assert(cueKey)
const readCue='sessionStorage.getItem('+cueKey+')==="1"',writeCue='sessionStorage.setItem('+cueKey+',"1")'
assert(js.includes(readCue)&&js.includes(writeCue))
const saveKey=js.match(/([\w$]+)="br\.play\.pending\.1"/)?.[1]
assert(saveKey)
const writeSave=js.match(/sessionStorage\.setItem\([\w$]+,JSON\.stringify\(\{tag:([\w$]+)\.tag,revision:\1\.revision,flight:[\w$]+,pending:[\w$]+\}\)\)/)?.[0]
assert(writeSave?.startsWith('sessionStorage.setItem('+saveKey+','))
const choiceKey=js.match(/([\w$]+)="br\.build-checks\.tab\.1"/)?.[1]
assert(choiceKey)
const readChoice='sessionStorage.getItem('+choiceKey+')==="yes"'
const writeChoice='sessionStorage.setItem('+choiceKey+',"yes")'
const replayTab=js.match(/([\w$]+)="br\.replay\.tab\.1"/)?.[1]
const replayStep=js.match(/([\w$]+)="br\.replay\.next\.1"/)?.[1]
assert(replayTab&&replayStep&&replayTab!==replayStep)
const writeTab=js.match(/sessionStorage\.setItem\([\w$]+,String\([\w$]+\)\)/)?.[0]
const writeStep=js.match(/sessionStorage\.setItem\([\w$]+,\[[\w$]+,[\w$]+,Math\.min\([\w$]+,Date\.now\(\)\+3e5\)\]\.join\("\/"\)\)/)?.[0]
assert(writeTab?.startsWith('sessionStorage.setItem('+replayTab+','))
assert(writeStep?.startsWith('sessionStorage.setItem('+replayStep+','))
let rest=js
for(const expected of [readCue,writeCue,writeSave,'sessionStorage.getItem('+saveKey+')','sessionStorage.removeItem('+saveKey+')',
    writeTab,writeStep,'sessionStorage.getItem('+replayTab+')','sessionStorage.removeItem('+replayTab+')',
    'sessionStorage.getItem('+replayStep+')','sessionStorage.removeItem('+replayStep+')',
    readChoice,readChoice,writeChoice,'sessionStorage.removeItem('+choiceKey+')']){
  assert(rest.includes(expected))
  rest=rest.replace(expected,'')
}
assert(!/sendBeacon\(|["']\/(playtest|quay)\b|sessionStorage/.test(rest))
assert(html.includes("connect-src 'self' blob: data:")&&!html.includes('id="report"'))
assert(Object.values(play).every(Boolean)&&!visit.enabled)
for(const f of readdirSync('src').filter(f=>f.endsWith('.js')))
 for(const m of read('src/'+f,'utf8').matchAll(/\bel\('([^']+)'\)/g))
  assert(html.includes('id="'+m[1]+'"'),m[1])
assert.deepEqual(readdirSync('dist').sort(),['.openai','admin-insights.js','admin-player.css','admin-replay.js','admin.css','admin.html','admin.js','drizzle','game.js','index.html','server','style.css','three-license.txt'])
console.log('Static files, links, flags, validator and fixture checked',a.hash)
if(read('src/game.js','utf8').includes("import historic from '../studio/ebbas/historical.zip'")){
 const {createHash}=await import('node:crypto')
 const {readShellPackage}=await import('./src/shell-profile.js')
 const {shellUnit}=await import('./src/shell-scope.js')
 const data=read('studio/ebbas/historical.zip')
 assert.equal(createHash('sha256').update(data).digest('hex'),'edbd8b6db9f44fe19728133de5a5cdaa9f574aec6cd0deeee4d0e9486066b6eb')
 assert(js.includes(data.toString('base64')))
 const parcel=await readShellPackage({...shellUnit,wholeBlock:true},new Uint8Array(data))
 assert(!parcel.ornament)
 console.log('Pinned historical street present and validated')
}
if(read('src/game.js','utf8').includes('offerStreet()')){
 const {createHash}=await import('node:crypto')
 const {kit,policy}=JSON.parse(read('src/neptuni.json'))
 assert.equal(policy.base,'e4c5da8a2f259478fbf4b4399368383a649347dc')
 assert.equal(policy.blockId,'MMA-REACH-NEPTUNIGATAN-1')
 assert.equal(createHash('sha256').update(Buffer.from(kit,'base64')).digest('hex'),'dd15ddcf71d1c625a1c92f986ab51dc5ffdca81eeeb244cf1ca88c054298bbf8')
 assert(js.includes(kit))
 const pins=JSON.parse(read('scene-pins.json'))
 assert.equal(pins.streetRevision,policy.revision)
 for(const file of Object.keys(policy.baseHashes))assert(file in pins.runtime)
 for(const [file,hash] of Object.entries(pins.runtime))
  assert.equal(createHash('sha256').update(read('src/'+file)).digest('hex'),hash)
 assert(!js.includes('MMA-REACH-CENTRALPLAN-1'))
 console.log('Neptunigatan Build Kit and shared scene pins verified')
}

// Test assets never enter an ordinary phone bundle, even by a hash or query.
if(read('src/game.js','utf8').includes('offerStreet()')){
 const qa=read('src/game.js','utf8').includes('offerCatalogQA()')
 const data=JSON.parse(read('src/reach-data.json'))
 for(const r of data.reaches){
  assert.equal(js.includes(r.id),qa,r.id)
  for(const k of Object.values(r.kits))assert.equal(js.includes(k.kit),qa,r.id+' kit')
 }
 assert.equal(js.includes(data.schema),qa,'resource loader')
 assert(js.includes('survey-')&&js.includes('Bruksgatan to Prostgatan'))
 console.log(qa?'QA-only catalog present':'No synthetic street IDs, return schema or fixture kits in shipped JS')
}
