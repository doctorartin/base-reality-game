// Authoring gate and runtime regression for the pinned Malmö street index.
// Keep source indices stable even when a decimetre snap fails for the base
// level. A checked larger envelope can still use that row as one component.
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {compactChoice} from '../../src/creator/compact-street.js'
import {local} from '../../src/creator/site.js'
import {edgeDistance} from '../../src/creator/contract.js'

const unpack=path=>JSON.parse(gunzipSync(file(path)))
const filter=process.argv.includes('--filter')
const db=filter?JSON.parse(file(0,'utf8')):unpack('src/malmo/street-offers.gz')
const atlas=unpack('src/creator/registry.gz'),city=unpack('src/malmo.gz')
const levels=[0,0,0,0],bad=[]
let single=0
for(const [id,row] of db.rows.entries()){
  if(row[8])continue
  let last
  for(let level=0;level<=row[7].length;level++){
    let c
    try{c=compactChoice(atlas,db,id,level,city.roads)}
    catch(e){
      if(!filter||!/^Choose a smaller, connected street block|^Incomplete sidewalk$|^Cut building$/.test(e.message))throw e
      bad.push([id,level])
      break
    }
    const {site,section,offer}=c
    assert(c.area>0&&offer.houses.length&&section.length===level+1)
    if(level===0&&section[0].sides.some(s=>!s.length))single++
    if(last){
      assert(last.area<c.area&&offer.houses.length>last.offer.houses.length)
      assert(last.site.ring.every(x=>edgeDistance(site.outline,...local(site.geo,x))>=-.12))
    }
    last=c
    levels[level]++
  }
}
assert(single>0&&levels.every(n=>n>0))
if(filter)console.log(JSON.stringify(bad))
else console.log('PASS every visible street and expansion, both pavement edges and whole frontages',levels,'including one-side proposals',single)
