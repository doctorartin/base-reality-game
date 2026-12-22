import {gunzipSync} from 'node:zlib'
import {readFileSync as file} from 'node:fs'
import assert from 'node:assert/strict'
import {zones,addMalmoAreas,districtAt} from '../src/districts.js'
import {localZone} from '../src/world-atlas.js'
import {makeDistrict,inspectDesign,revision,designFor} from '../src/world-kits.js'
import {streetPlan} from '../src/expansion-life.js'
import {guidedKit} from '../src/world-kits.js'
import {execFileSync} from 'node:child_process'
const legacy=guidedKit(file('studio/quay/Build-Kit-Borshuset-Quay-A.zip'))
assert.deepEqual(guidedKit(legacy),legacy)
execFileSync('python',['-c',`import io,sys,zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
 assert z.testzip() is None
 assert b'drive on the right' in z.read('STREET-LIFE.md')
`],{input:legacy})
for(const [x,z] of [[40,0],[0,40],[-40,0],[0,-40],[32,24]]){
 const spec={roads:[[[0,0],[x/2,z/2],[x,z]]]}
 const {lane,walks}=streetPlan(spec,()=>true)
 assert(lane&&walks.length===2&&x*lane.z-z*lane.x>0)
 assert(!streetPlan(spec,p=>Math.hypot(p.x,p.z)<20).lane)
}
console.log('PASS legacy ZIP, mapped lanes, clear sidewalks and blocked road rejection')
const guide=file('src/view-checklist.md','utf8')
addMalmoAreas(JSON.parse(gunzipSync(file('src/malmo-areas.gz'))))
const ids=new Set(),labels=new Set()
let footprints=0,surveys=0
for(const z of zones.filter(z=>z.cityBlock)){
  assert(!ids.has(z.id),z.id)
  assert(!labels.has(z.label),z.label)
  ids.add(z.id);labels.add(z.label)
  assert.equal(districtAt(z.pin)?.id,z.id)
  const zone=localZone(z)
  if(!zone.building){
    if(!surveys)assert(designFor(zone,guide).prompt.startsWith(guide))
    surveys++;continue
  }
  footprints++
  const d={building:null,floors:4,height:15,finish:'red-brick',roof:'tile',frontage:0,approach:'minX',spacing:3.4,source:'Internal test only'}
  const data={format:'junction/district/1',area:z.id,revision:revision(zone),design:d,activity:'busy'}
  const ring=inspectDesign(zone,data)
  const {scene}=makeDistrict({ring,d,activity:data.activity},0)
  assert.equal(scene.userData.entrances.length,1)
  assert.equal(scene.userData.streetLife.activity,'busy')
  for(const node of scene.children){
    assert(node.geometry.attributes.position.array.every(Number.isFinite))
    node.geometry.dispose();node.material.dispose()
  }
}
assert(footprints>=1000)
console.log('Verified Malmö pins and exterior meshes',footprints,'mapped,',surveys,'survey areas')

// A rectangle with a cutout catches edges that leave the zone between vertices.
const survey={id:'test',label:'QA',city:'QA',ll:[0,0],building:null,boundary:[[0,0],[40,0],[40,40],[25,40],[25,18],[15,18],[15,40],[0,40]]}
const d={building:[[2,1],[36,1],[36,16],[2,16]],floors:3,height:12,finish:'ochre',roof:'tile',frontage:0,approach:'minX',spacing:3.4,source:'Internal test only'}
const data={format:'junction/district/1',area:survey.id,revision:revision(survey),design:d,activity:'busy'}
assert.equal(inspectDesign(survey,data).length,4)
d.building=[[2,1],[36,1],[36,30],[2,30]]
assert.throws(()=>inspectDesign(survey,data),/boundary/)
import {authority,validateReach} from '../src/neptuni.js'
import {renderNeptuni} from '../src/neptuni-render.js'
import {MeshLambertMaterial} from 'three'
const {policy}=authority
const exteriors=policy.structures.map(({way,ringXZ},i)=>{
  const bays=ringXZ.map(([x,z],k)=>{
    const [u,v]=ringXZ[(k+1)%ringXZ.length]
    return Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/(i?1.65:2.6)))
  })
  return {way,ringXZ,facade:{height:i?26:19,levels:i?6:4,finish:i?'jade':'oxblood',sill:i?.2:.8,roof:i?'graphite':'verdigris',entryBay:1,bays}}
})
const maximum={schema:'wayfinder/neptunigatan/1',blockId:policy.blockId,revision:policy.revision,publicGround:policy.geometryDigest,coverage:['road','both-sidewalks','public-space'],exteriors}
const mat=new MeshLambertMaterial()
const {scene}=renderNeptuni(validateReach(maximum),{glass:mat},mat,{publicReturn:true})
assert.equal(scene.userData.entrances.length,3)
console.log('Maximum bay count including clock towers',scene.children.reduce((sum,o)=>sum+o.geometry.attributes.position.count/3,0),'triangles')
