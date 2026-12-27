import {portable} from './portable.mjs'
// Run after BR_CREATOR_PREVIEW=1 npm run build. All requests below
// target the compiled Worker with a throwaway in-memory database.
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {setup} from './env.mjs'
import worker from '../../dist/server/index.js'
import {makeKit,engines,viewerSnapshot} from '../../src/creator/kit.js'
import {checkPackage,touches,paintFootprint,houseBox,panelDiagnostics,roofSet,deckHeight,maxBytes,legacyBytes,streetBox,glazedWidth} from '../../src/creator/contract.js'
import {siteFor} from '../../src/creator/site.js'
import {pavilion,sampleSelections} from '../../src/creator/examples.js'
import {focusSurvey,extractReference} from '../../src/creator/reference.js'
import {evidence} from '../../src/creator/evidence.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {rectLoop,bounds2,signed} from '../../src/creator/contours.js'
import {portableContext,mergeSurvey,carveBackdrop} from '../../src/creator/surround.js'
import {reviewViews} from '../../src/creator/survey.js'
import {exposedEdges} from '../../src/creator/contract.js'
import {doorPath} from '../../src/creator/directions.js'

const {env,atlas,db,req}=setup()
const issue=r=>worker.fetch(r,env),get=p=>issue(new Request('https://playtest.invalid'+p))
const core=await (await get('/api/creator/core')).json()
assert.equal(core.source,portable,'rebuild before testing')
const body=p=>issue(req('creator/publish','tester',{package:p}))
const profile=await issue(req('profile','tester',{handle:'Trialmaker',color:'mint'}))
assert.equal(profile.status,200)
const lot=siteFor(atlas,{...sampleSelections.husavik,lon:-17.392,size:36})
const demo=nativePlan(lot,{},'Studio · isolated test')
pavilion(demo)
demo.basis=core.basis
const check=p=>checkPackage(p,lot,false)
assert(check(demo).stats.budget.panels>0)
const glassFront={...demo.street.houses[0],skin:'glass'}
assert.equal(glazedWidth(glassFront,[2,.5]),3.18)
assert(glazedWidth(glassFront,[2,.15])<1.46)
assert(glazedWidth({...glassFront,doors:[[2,.5],[2,.8]]},[2,.5])<1.46)
assert.equal(glazedWidth(demo.street.houses[0],[2,.5]),0)
const copy=structuredClone

// One broken shard must not silently produce a network-dependent kit.
const prior=globalThis.fetch
try{
  const path='/api/creator/bytes/',bad=new Response('incomplete')
  let calls=0
  globalThis.fetch=async p=>{calls++;return bad.clone()}
  await assert.rejects(viewerSnapshot(core),/verify.*index.html/i)
  assert.equal(calls,2)
  assert.throws(()=>makeKit({site:lot,atlas,core,map:{source:'mock'},engine:engines[0],name:'offline',deadline:'test'}),/offline game/)
  globalThis.fetch=async p=>{assert(p.startsWith(path));calls++;return get(p)}
  const pack=await viewerSnapshot(core)
  for(const [name,sha] of Object.entries(core.hashes)){
    const bytes=gunzipSync(pack['viewer/'+name+'.gz'])
    assert.equal(bytes.length,core.sizes[name])
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sha)
    const p=path+core.parts[name][0][3]+'/'+name+'/0'
    const res=await get(p)
    assert.equal(res.headers.get('x-content-type-options'),'nosniff')
    assert((await get(path+'0'.repeat(64)+'/'+name+'/0')).status>=400)
    assert((await issue(new Request('https://playtest.invalid'+p,{method:'POST'}))).status>=400)
  }
  const done=calls
  assert.equal(await viewerSnapshot(core),pack)
  assert.equal(calls,done)
  console.log('PASS bad bytes stop export, retry repairs, all chunks match, cache reusable, no writes')
}finally{globalThis.fetch=prior}

let seed=1327372182
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
// Compare every raster cell to the runtime's actual point test. Include
// courtyards, concavity, rotated props, corners exactly on cell centres.
for(let i=0;i<80;i++){
  const step=i%3?.32:.17,n=i%5?7+i%26:96
  const ring=Array.from({length:n},(_,j)=>{
    const a=2*Math.PI*j/n,r=2+rand()*3
    return [Math.sin(a)*r+.2,Math.cos(a)*r]
  })
  const box=i%4?houseBox({ring,holes:[rectLoop([-.8,-.4,.4,.65])]},0):
    streetBox({mesh:'br/bench@2',x:.4,z:.1,turn:360*rand()})
  const w=Math.ceil(12/step),d=new Uint8Array(w*w)
  paintFootprint(d,w,w,-6,-6,step,box,.34)
  for(let j=0;j<w;j++)for(let k=0;k<w;k++)
    assert.equal(!!d[j*w+k],touches(box,-6+k*step,-6+j*step,.34),[i,j,k].join(','))
}
const deck=roofSet(demo.street)
assert.deepEqual(deck.links.map(d=>[d.a,d.b]),[['ramp','west'],['east','ramp']])
assert(Math.abs(deckHeight(deck.surfaces[1],1,-3)-7.06)<1e-10)
assert(!touches(deck.surfaces[2],4,-6))
const bands=exposedEdges(deck)
assert.equal(bands.filter(b=>b.hole).length,4)
for(const x of [-7,1])assert(!bands.some(b=>b.from[0]===x&&b.to[0]===x&&Math.min(b.from[1],b.to[1])<-4&&Math.max(b.from[1],b.to[1])>-4))
const [bed,path,skylight]=deck.details.features
assert(bed.solid&&!path.solid&&skylight.solid)
assert.equal(bed.y,6.5)
assert.equal(skylight.y,7.06)
assert(!touches(bed.box,-10,-6,.27))
assert(touches(bed.box,-10,-6.27,.27))
const plaza={houses:[{...demo.street.houses[0],ring:rectLoop([-58,-58,58,58])}],decks:[]}
plaza.roofDetails=Array.from({length:15},(_,i)=>({...demo.street.roofDetails[0],id:'bed'+i,x:(i%3-1)*32,z:(Math.floor(i/3)-2)*12,w:24,d:6}))
assert.throws(()=>roofSet(plaza),/14,000/)
const route=doorPath(lot,[{x:0,z:0,w:1,d:8}],[-3,0],[3,0])
assert(route&&route.some(([,z])=>Math.abs(z)>4.34))
assert.equal(doorPath(lot,[{x:0,z:0,w:1,d:36}],[-3,0],[3,0]),null)
const buried=copy(demo.street)
for(const v of buried.panels[0].net.flat())v[2]-=3
assert.equal(panelDiagnostics(buried).length,1)
assert.equal(panelDiagnostics(demo.street).length,0)
console.log('PASS scanline vs collision, grades, holes, routing, hidden surface warning')

const ring=(u,z,w,d,n=36)=>Array.from({length:n},(_,i)=>[u+w*Math.cos(i*2*Math.PI/n),z+d*Math.sin(i*2*Math.PI/n)])
const big=siteFor(atlas,{...sampleSelections.husavik,size:120})
// A surrounding city can be dense. Extending the horizon must never make
// the block under the pin disappear because the source lists roads first.
const towns=JSON.parse(gunzipSync(file('src/city-maps.gz')))
for(const [key,lat,lon] of [['LEI',51.3401,12.37305],['UTR',52.09011,5.12019],['OPO',41.1498,-8.61022]]){
  const spot=siteFor(atlas,{kind:'area',lon,lat,size:120})
  const near=extractReference(spot,towns,61),wide=extractReference(spot,towns,475)
  assert.equal(near.vectors[0].extract,key)
  const ids=new Set(wide.vectors.map(q=>JSON.stringify([q.geometry,q.points])))
  const inferred=new Set(wide.vectors.filter(row=>row.inferredPaving&&row.geometry==='street area').map(q=>JSON.stringify(q.points)))
  for(const row of near.vectors)assert(ids.has(JSON.stringify([row.geometry,row.points]))||
    (row.geometry==='street centreline'&&inferred.has(JSON.stringify(row.points))),key+' lost a local feature')
  const known=evidence(spot,wide)
  assert(known.lines>0&&known.outlines>1,key+' missing roads or buildings')
  assert.deepEqual(evidence(spot,near).outlines,known.outlines,key+' bounded survey changed')
  assert.equal(known.surroundings.before-known.surroundings.retained,Object.values(known.surroundings.outsideOmitted).reduce((a,b)=>a+b,0))
  const audit={},pkg=nativePlan(spot,wide,key,audit)
  checkPackage(pkg,spot,false)
  assert.equal(pkg.street.version,3)
  if(key==='UTR'){
    assert.match(known.densityWarning,/outlines/)
    assert(pkg.street.houses.length>12&&pkg.street.houses.length<=24)
  }
  if(key==='OPO'){
    const small=siteFor(atlas,{kind:'area',lon,lat,size:36}),survey=extractReference(small,towns,475)
    const cut=nativePlan(small,survey,key,{})
    assert(survey.vectors.some(row=>row.geometry==='street area'&&row.inferredPaving))
    assert(cut.street.houses.length&&cut.street.patches?.some(q=>q.surface==='pavement'))
    checkPackage(cut,small,false)
  }
  assert(audit.sourceOutlines>0&&pkg.street.houses.length>0,key+' no buildings made it to the starter')
}
const loop=rectLoop([-5,-5,5,5]);loop.push(loop[0])
const surface=extractReference(big,{test:{row:['test',null,null,...big.mark],mx:65000,roads:[['Loop',loop]],lots:[],water:[]}},475)
assert.equal(surface.vectors[0].geometry,'street centreline','no evidence to reclassify a closed road')
const distant=Array.from({length:1550},(_,i)=>({geometry:'street centreline',points:[[230+i*.1,1],[230+i*.1,80]]}))
const edge=[{geometry:'street centreline',points:[[-500,59],[500,59]]},{geometry:'water edge',points:rectLoop([-300,-250,450,225])},
  {geometry:'building outline',points:rectLoop([59,59,86,82])}]
for(const list of [distant.concat(edge),edge.concat(distant)]){
  const q=focusSurvey(big,list)
  assert.equal(q.vectors.length,1500)
  assert(edge.every(v=>q.vectors.includes(v)))
}
console.log('PASS dense city extracts retain all local streets, large enclosing areas and late-arriving buildings')
const outline=ring(-13,-7,43,32)
const inner=rectLoop([-16,-15,-9,-10])
const large={geometry:'building outline',points:outline,holes:[inner],way:46622}
const visual={lookup:'openfreemap',vectors:[large,
  {geometry:'building outline',points:ring(137,0,64,76,51),height:38,way:46623},
  {geometry:'water edge',points:rectLoop([-220,-25,-76,180]),way:46624},
  {geometry:'land use',tags:{class:'farmland'},points:rectLoop([-110,77,-30,145]),way:46625}]}
const court={lookup:'openfreemap',vectors:[
  {geometry:'street centreline',points:[[-47,25],[47,25]],tags:{class:'secondary'}},
  {geometry:'street area',points:rectLoop([-7,14,7,21]),tags:{class:'pedestrian'}},
  {geometry:'street centreline',points:[[-17,-18],[9,-19]],tags:{class:'rail'}},
  {geometry:'building outline',points:[[-22,-15],[22,-15],[22,14],[6,14],[5,4],[-5,4],[-6,14],[-22,14]]}
]}
const index={},arcade=nativePlan(big,court,'Riverside',index)
const shot=reviewViews(big,court,arcade,index)
assert.deepEqual(arcade.street.lanes,[[-47,25,47,25,7]])
assert.equal(arcade.street.patches?.[0]?.surface,'pavement')
assert.equal(shot.suggested[0].witness,'recess')
assert(shot.suggested[0].recession>9.9)
assert(shot.suggested[0].view[1]>=25)
const coverage={},area=nativePlan(big,visual,'Mixed coastline',coverage)
assert.equal(coverage.modeledOutlines,1)
assert.equal(area.street.houses.length,1)
assert(area.street.houses[0].id)
const shortlist=reviewViews(big,visual,area,coverage)
assert.equal(shortlist.candidates[0].basis,'contains pin')
assert.equal(shortlist.suggested.length,0)
assert(area.street.houses[0].ring.length>12)
assert.equal(area.street.houses[0].holes.length,1)
assert(!touches(houseBox(area.street.houses[0],0),-12,-12))
area.street.context=portableContext(big,visual,area,coverage)
checkPackage(area,big,false)
const {items}=mergeSurvey(big,area,[visual,visual])
assert.equal(items.filter(p=>p.kind==='roof').length,1)
assert(items.some(p=>p.kind==='water')&&items.some(p=>p.kind==='field'))
const remote=items.find(p=>p.kind==='roof')
assert.equal(remote.height,38)
assert(remote.ring.length>18&&remote.span>80)
const masks=[[84,-20,113,5],[109,-6,148,5]].map(box=>({box,ring:rectLoop(box)}))
const total=ps=>ps.reduce((s,[r,...holes])=>s+Math.abs(signed(r))-holes.reduce((t,q)=>t+Math.abs(signed(q)),0),0)
const left=total(carveBackdrop(remote,masks)),right=total(carveBackdrop(remote,[...masks].reverse()))
assert(Math.abs(left-right)<.02)
assert(total(carveBackdrop(remote,[]))>left&&left>0)
assert.equal(mergeSurvey(big,{street:{}},[]).items.length,0)
console.log('PASS 36-point house and courtyard, large backdrop, water, field, clipped neighbors in both orders, empty fallback')

// Same negative fixtures run in the offline, browser and publication
// validator. There is no live player, API or reviewer involved.
for(const [change,why] of [
  [p=>p.street.panels[0].material='https://invalid.invalid/',/material/],
  [p=>p.street.panels[0].script='unsupported',/unsupported/],
  [p=>p.street.panels[0].net[0][0][1]=1.7,/clearance/],
  [p=>p.street.panels[0].net[0][0][0]=34,/inside the lot/],
  [p=>p.street.panels[0].net=p.street.panels[0].net.map(()=>[[4,4,0],[4,4,0]]),/collapses/],
  [p=>p.street.panels=[0,1].map(n=>({...p.street.panels[0],net:[[[0,4,10+n],[7,4,10+n]],[[0,10,10+n],[7,10,10+n]]],grid:[44,44],id:'net'+n})),/panel total/],
  [p=>p.street.panels[0]={...p.street.panels[0],net:[[[-13,.5,-1.92],[-7,.5,-1.92]],[[-13,3,-1.92],[-7,3,-1.92]]],wall:['west',2]},/working entrance/],
  [p=>p.street.roofDetails[0].script='unsupported',/unsupported/],
  [p=>p.street.roofDetails[0].kind='madeup',/skylight/],
  [p=>p.street.roofDetails[0].on='ramp',/flat accessible/],
  [p=>p.street.roofDetails[0].on='missing',/flat accessible/],
  [p=>p.street.roofDetails[0].z=-4.4,/roof landing/],
  [p=>p.street.roofDetails[2].x=4,/holes/],
  [p=>p.street.roofDetails[2].x=9,/edges/],
  [p=>p.street.roofDetails[1].z=-6.1,/overlaps/],
  [p=>p.street.decks[1].level=9,/shared edge|join|seam/],
  [p=>p.street.decks[0].grade=[.6,0],/18%/],
  [p=>p.street.decks[1].from='no-such-parent',/parent|earlier|previous|order|before/],
  [p=>p.street.decks[1].holes[0][0]=[0,-6],/hole|inside|shaft/],
  [p=>p.street.houses[0].fascia.width=6,/dimensions|extends past/],
  [p=>p.street.houses[0].fascia.text='https://invalid',/plain/],
  [p=>p.street.houses[0].entry=[2,0],/corner/],
  [p=>p.objects.at(-1).door=['west',5],/actual entrance/],
  [p=>p.objects.push({id:'seatguard',x:-12,z:6.99,turn:0,mesh:'br/bollard@1'}),/seat front/],
  [p=>p.objects.push({id:'lampguard',x:-7.2,z:6.88,turn:0,mesh:'br/bollard@1'}),/free space/],
  [p=>p.objects[0].onClick='x',/unsupported/],
  [p=>p.street.context={roads:[],roofs:[],features:[{id:'one',kind:'roof',ring:rectLoop([30,34,41,46]),url:'file'}]},/unsupported/]
]){
  const p=copy(demo)
  change(p)
  assert.throws(()=>check(p),why)
  const result=await body(p)
  assert.equal(result.status,400,await result.text())
}
assert.equal(db.prepare('SELECT count(*) n FROM creator_current').get().n,0)
console.log('PASS invalid, excessive and inaccessible content blocked in checker and at server')

function detail(id){
  // Nondegenerate indexed curtain sample with repeated sections.
  const vertices=[],faces=[]
  for(let j=0;j<16;j++)for(let i=0;i<24;i++){
    const u=i/23,v=j/15,a=vertices.length
    vertices.push([u-.5,v,Math.sin(i*.27)*.11,u,v])
    if(i&&j)for(const tri of [[a-25,a-24,a],[a-25,a,a-1]])faces.push([...tri,'copper','#9f6849'])
  }
  return {id,vertices,faces}
}
const rich=copy(demo)
for(let i=0;i<5;i++){
  const id='trim-'+i
  rich.meshes.push(detail(id))
  rich.objects.push({id,mesh:id,x:-8+2.6*i,z:10,turn:0})
}
const checked=check(rich)
assert(checked.stats.bytes>legacyBytes&&checked.stats.bytes<maxBytes)
assert.equal((await issue(req('creator/publish',null,{package:rich}))).status,401)
const first=await body(rich)
if(first.status!==200)throw Error('Local publish failed '+await first.text())
const published=await first.json()
assert.deepEqual((await (await issue(req('creator/play?id='+published.id,null))).json()).package,rich)
assert.equal((await body(rich)).status,409)
const edited={...rich,name:'Same link',update:{id:published.id,revision:1}}
const updated=await issue(req('creator/publish?id='+published.id,'tester',{package:edited,revision:1}))
assert.equal(updated.status,200)
assert.equal((await updated.json()).href,published.href)
assert.equal((await issue(req('creator/rollback?id='+published.id,'tester',{revision:2,to:1}))).status,200)
assert.deepEqual((await (await issue(req('creator/play?id='+published.id,null))).json()).package,rich)
console.log('PASS larger file round trip, profile, duplicate conflict, stable update and rollback in memory',checked.stats.bytes,'bytes')
db.close()
