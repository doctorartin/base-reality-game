// Public, pinned survey receipts. Optional BR_PBF_DIR supplies local,
// independently checksum-verified PBFs named e.g. 8802-5131.pbf.
// No browser or direct network access is required.
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {guideIndex,worldStep} from '../../src/creator/geo-data.js'
import {decodePatch,patchKey,planWithSurveys,clearPatches,side} from '../../src/creator/geo-patch.js'
import {geographicPlan,checkGeography,partition} from '../../src/creator/geo-plan.js'
import {measures,lift,interiorsOverlap,commonLength,boxOf} from '../../src/creator/geo-ring.js'
import {edgeDistance} from '../../src/creator/contract.js'
import {surveyExtract} from '../../src/creator/extract.js'
import {makeSurvey} from '../../worker/survey.js'
import {setup} from './env.mjs'
const map=guideIndex(JSON.parse(gunzipSync(file('src/creator/geographic-guides.gz'))))
const {cases}=JSON.parse(file('tools/creator/geographic-cases.json'))
const {atlas,send,db}=setup({asyncRun:true})
const local=process.env.BR_PBF_DIR
const patches=new Map(),origFetch=globalThis.fetch
const inside=(r,p)=>edgeDistance(lift(r,p),0,0)>=-1e-6
const hits=new Set()
const sheets=Object.assign({},...cases.map(c=>c.sheets))
globalThis.fetch=async (url,options)=>{
  if(!local||!sheets[url])throw Error('Sparse source')
  assert.equal(options.credentials,'omit')
  assert.equal(options.redirect,'error')
  assert.equal(options.referrerPolicy,'no-referrer')
  const bytes=file(join(local,url.split('/').slice(-2).join('-')))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sheets[url])
  hits.add(url)
  return new Response(bytes)
}
const owner='isolated-editor'
assert.equal((await send('profile',owner,{handle:'EditorOne',color:'mint'}))[0],200)
for(const key of ['g999999b0','g0b-85005','g00b0','g0b-2',null,'g7350b55585','https://invalid.invalid/']){
  assert.equal((await send('creator/survey',null,{key}))[0],400)
}
assert.equal(db.prepare('SELECT count(*) n FROM geographic_guides').get().n,0)
const retrieve=async key=>{
  const [status,data]=await send('creator/survey',null,{key})
  assert.equal(status,200)
  assert.deepEqual(Object.keys(data),['guide'])
  return data
}
for(const {name,point,patch,guide} of cases){
  const frame=map.patch(patch)
  assert.equal(patch,patchKey(...worldStep(...point)))
  if(local){
    const {vectors}=await surveyExtract(frame.bounds)
    assert.deepEqual(makeSurvey(frame,vectors),guide,name)
    assert.deepEqual((await retrieve(patch)).guide,guide,name)
  }else{
    // Emulate an already checked, previously cached public survey.
    db.prepare('INSERT INTO geographic_guides VALUES(?,?)').run(patch,JSON.stringify(guide))
  }
  patches.set(patch,decodePatch(frame,guide))
}
if(local)assert.equal(hits.size,Object.keys(sheets).length)
globalThis.fetch=async()=>{throw Error('No external network')}
const guides=map.overlay(key=>patches.get(key)),grid=partition(atlas,guides)
for(const {name,point,patch,guide,terrain} of cases){
  const frame=map.patch(patch),read=patches.get(patch)
  const {x,y,n}=frame,units=new Set()
  assert(JSON.stringify(guide).length<1024)
  for(let i=0;i<side;i++)for(let j=0;j<side;j++){
    const c=read(x+i,y+j)
    units.add(c)
    assert.deepEqual(guides.cell(c.base).ring,partition(atlas,guides).pieces(c.base)[0].ref.ring)
  }
  let total=0
  for(const a of units){
    const m=measures(a.ring)
    assert(m.area>1200)
    const ring=lift(a.ring,point)
    total+=Math.abs(ring.reduce((sum,[u,v],i)=>sum+u*ring.at(i-1)[1]-v*ring.at(i-1)[0],0))/2
    for(const b of units)if(a!==b)assert(!interiorsOverlap(a.ring,b.ring),name)
  }
  const lon=i=>Math.round(i*360/n*1e8)/1e8
  const area=(lon(x+side)-lon(x))*111320**2*Math.cos(point[1]*Math.PI/180)*side/1000
  assert(Math.abs(total-area)<1e-5,name)
  for(let i=0;i<side;i++){
    const edge=[lon(x),(y+i+.5)/1000],left=grid.at([edge[0]-.000001,edge[1]])
    const right=grid.at([edge[0]+.000001,edge[1]])
    assert(left&&right&&left.id!==right&&commonLength(left.ring,right.ring)>100)
    assert(!interiorsOverlap(left.ring,right.ring))
    assert(left.ring.filter(p=>right.ring.some(q=>p[0]===q[0]&&p[1]===q[1])).length>=2)
  }
  // Survey cache is independent of request order and provider availability.
  clearPatches()
  const plan=await planWithSurveys(map,retrieve,t=>geographicPlan(atlas,t,[],point))
  const a=plan.choices[0]
  assert.equal(a.terrain,terrain)
  assert(inside(a.site.ring,point))
  assert.equal(a.key,checkGeography(atlas,guides,[],a.site.selection).key)
  assert.equal(a.key,geographicPlan(atlas,guides,[],point).choices[0].key)
  const [code,lock]=await send('creator/reserve-area',owner,{selection:a.site.selection})
  assert.equal(code,200,JSON.stringify(lock))
  assert.equal((await send('creator/release-area',owner,lock))[0],200)
  const maxPlan=geographicPlan(atlas,guides,[],point)
  let count=1
  while(!maxPlan.choices[count-1].stop){
    const next=maxPlan.show(count++)
    assert(next.minutes<=600&&next.area>a.area)
    assert(count<48)
  }
  assert.equal(checkGeography(atlas,guides,[],maxPlan.choices.at(-1).site.selection).key,maxPlan.choices.at(-1).key)
  assert.equal(maxPlan.show(0).key,a.key)
  console.log('PASS',name,terrain,Math.round(a.area)+' m²',count,'unit limit',maxPlan.choices.at(-1).minutes+' min')
}
// Two isolated browsers racing an empty geographic patch obtain the
// identical first response. The map cache has no account or visit field.
const key='g7100b55250'
assert(map.patch(key))
const answers=await Promise.all([retrieve(key),retrieve(key)])
assert.deepEqual(answers[0],answers[1])
assert.equal(answers[0].guide,null)
assert.equal(db.prepare('SELECT count(*) n FROM geographic_guides WHERE patch=?').get(key).n,1)
assert.deepEqual(db.prepare('PRAGMA table_info(geographic_guides)').all().map(row=>row.name),['patch','guide'])
assert.equal(db.prepare('SELECT count(*) n FROM geographic_reservations').get().n,0)
assert.equal(db.prepare('SELECT count(*) n FROM creator_versions').get().n,0)
db.close()
globalThis.fetch=origFetch
console.log('PASS patch identity, all shared rims, no missing area, bounded data, concurrent sparse survey and reservation release')
