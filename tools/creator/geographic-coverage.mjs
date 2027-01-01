// npm run test:geographic also exercises real concurrent Worker claims.
// Optional BR_GEOGRAPHIC_MASK is a local public catalog snapshot. Never
// download live claims or include player data in fixtures.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync as file} from 'node:fs'
import {guideIndex} from '../../src/creator/geo-data.js'
import {partition} from '../../src/creator/geo-plan.js'
import {geographicSelection} from '../../src/creator/geo-ring.js'
import {siteFor,project} from '../../src/creator/site.js'
const read=s=>JSON.parse(gunzipSync(file('src/creator/'+s+'.gz')))
const atlas=read('registry'),db=read('geographic-guides')
const places=process.env.BR_GEOGRAPHIC_MASK?JSON.parse(file(process.env.BR_GEOGRAPHIC_MASK)).places:[]
const grid=partition(atlas,guideIndex(db),places),all=new Map()
for(const [region,,,rows] of db.regions){
  for(let i=0;i<rows.length;i++){
    for(const piece of grid.pieces(region+'.'+i)){
      const u=grid.unit(piece)
      if(u.taken||all.has(u.id))continue
      const choice=geographicSelection([u.id],u.ring,Math.max(u.minutes,Math.ceil(u.area/296)),u.terrain)
      assert.deepEqual(siteFor(atlas,choice).ring,u.ring)
      all.set(u.id,u.ring)
    }
  }
}
const mask=Object.values(atlas.cities).map(c=>c.outline.map(p=>project(c.geo,p)))
  .concat(places.filter(p=>p.kind!=='interior'&&p.ring?.length).map(p=>p.ring))
console.log(JSON.stringify({entries:[...all],mask}))
