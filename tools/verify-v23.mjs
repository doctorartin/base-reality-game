import assert from 'node:assert/strict'
// Push 3 replaced the old timed prompts. The per-tab, first-payoff and
// reshare cases are covered by tools/verify-loop.mjs in npm test.
import {makeDistrict,designFor} from '../src/world-kits.js'
import {containsPoint} from '../src/connections.js'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {cityPlan,localZone} from '../src/world-atlas.js'
import {localCandidates} from '../src/generation.js'
const read=n=>JSON.parse(gunzipSync(readFileSync('src/'+n+'.gz')))
const maps=read('city-maps')
const box=(x,z)=>[[-x,-z],[x,-z],[x,z],[-x,z]]
function check(spec,index){
 const area=makeDistrict({ring:spec.building,d:{finish:'ochre',roof:'flat',approach:'minX',floors:3,height:10,spacing:4,frontage:0}},index,{},spec)
 assert(containsPoint(area.corners,area.center))
 assert(area.barriers.length)
 assert(!area.barriers.some(b=>Math.abs(b.x-area.center[0])<b.w/2+.3&&Math.abs(b.z-area.center[1])<b.d/2+.3))
 return area
}
let cases=0
for(const [cityIndex,data] of Object.values(maps).entries()){
 const {areas}=cityPlan(data.row,null,maps)
 for(const z of areas.slice(0,4)){
   const spec={...z,cityIndex}
   assert.deepEqual(check(spec,0).center,check(spec,6).center)
   cases++
 }
}
for(const z of localCandidates(read('infill')).filter(z=>z.building).slice(0,18)){
 const spec=localZone(z)
 assert.deepEqual(check(spec,2).corners,z.rings[0])
 cases++
}
const spec={cityIndex:1,cityOffset:[0,0],city:'Test',label:'Street',id:'W-AA-4',ll:[0,0],building:box(5,5),boundary:box(10,10),roads:[['Street',[[-40,8],[40,8]]]]}
const first=check(spec,7),second=check({...spec,cityOffset:[20,0]},0)
assert.deepEqual(first.corners[1],second.corners[0])
assert.deepEqual(first.corners[2],second.corners[3])
assert(designFor(spec,'QA').prompt.includes('shared city frame'))
console.log('PASS',cases,'mapped landings, shared seam, package order independence')
