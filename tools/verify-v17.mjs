import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {localCandidates,candidates,generate,active} from '../src/generation.js'
import {cityPlan,localZone} from '../src/world-atlas.js'
import {designFor,inspectDesign,revision} from '../src/world-kits.js'
import {Viewport} from '../src/viewport.js'
import {districtAt,zones,addMalmoAreas} from '../src/districts.js'
import {geographic} from '../src/exterior.js'
const read=n=>JSON.parse(gunzipSync(readFileSync('src/'+n+'.gz')))
const maps=read('city-maps'),extra=localCandidates(read('infill'))
addMalmoAreas(read('malmo-areas'))
const stock=read('stockholm')
assert(Object.keys(maps).length>=10)
assert(extra.length>4000)
const verify=z=>{
 const d={building:null,floors:4,height:15,finish:'red-brick',roof:'flat',frontage:0,approach:'minX',spacing:3.4,source:'Synthetic test'}
 if(z.building)inspectDesign(z,{format:'junction/district/1',area:z.id,revision:revision(z),design:d,activity:'busy'})
}
for(const z of extra){
 assert(!districtAt(z.pin),z.label)
 verify(localZone(z))
}
function explore(list,point){
 const view=new Viewport(390,765,point,4)
 assert.equal(candidates(list,view).length,0)
 view.go(point,.7)
 const prior=candidates(list,view)
 assert(prior.length&&prior.length<=40)
 assert.equal(generate(list,view),prior.length)
 assert(prior.every(active))
 assert(!candidates(list,view).some(p=>prior.includes(p)))
}
explore(extra,geographic(extra.find(z=>z.optional).pin))
let count=0
for(const data of Object.values(maps)){
 const {areas}=cityPlan(data.row,stock,maps)
 count+=areas.length
 assert(areas.every(z=>z.building&&z.geo&&z.boundary.length>2))
 assert(data.lots.length>20&&data.roads.length>30)
 areas.forEach(verify)
 assert(designFor(areas[0],'guide').kit)
 explore(areas,areas.find(z=>z.optional).ll)
}
console.log('PASS',count,'new international projects,',extra.length,'Malmö candidates, zoom limits and per-view generation')

// A true neighbouring roof takes precedence over a temporary service platform.
import * as T from 'three'
import {higherDeck} from '../src/grapple.js'
const street=new T.Group()
const box=new T.Mesh(new T.BoxGeometry(10,12,10),new T.MeshBasicMaterial())
box.position.set(13,6,0)
street.add(box)
const site={x:0,z:0,level:5}
const deck=higherDeck(street,site)
assert(deck&&deck.level>12&&deck.supports(deck.x,deck.z))
assert(!deck.supports(0,0))
box.visible=false
assert.equal(higherDeck(street,site),null)
console.log('PASS higher roof and unsupported landing')
