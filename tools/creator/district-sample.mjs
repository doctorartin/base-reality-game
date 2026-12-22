// A repeatable transcode benchmark, not a contributor draft, reservation or
// an assistant generation. The two buildings and through way come from the
// same survey that malmo/data.js decodes, outside the playable city edge.
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {metadata} from '../../worker/creator.js'
import {siteFor,precision} from '../../src/creator/site.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {styles,checkPackage} from '../../src/creator/contract.js'
const read=path=>JSON.parse(gunzipSync(readFileSync('src/'+path+'.gz')))
const east=953,south=-524
export function survey(){
  const atlas=read('creator/registry'),city=read('malmo/neighbourhood')
  const pin={kind:'area',lon:precision(12.99891+east/63000),lat:precision(55.60888-south/111320),size:36}
  const site=siteFor(atlas,pin)
  const houses=city.houses.filter(h=>h[6]===880818||h[6]===121193)
  const [route,width,,name]=city.ways.find(w=>w[3]==='Frihamnsallén'&&w[0][0]===9509)
  const points=a=>Array.from({length:a.length/2},(_,i)=>[(a[2*i]-east*10)/10,(a[2*i+1]-south*10)/10])
  const map={lookup:'regional',license:'© OpenStreetMap contributors · ODbL 1.0',
    source:'Malmö native survey · technical fixture. Furniture and people are staged.',vectors:[
      {geometry:'street centreline',points:points(route),width,name},
      ...houses.map(h=>({geometry:'building outline',points:points(h[0][0]),tags:{render_height:h[3]}}))
    ]}
  const pkg=nativePlan(site,map,name,{},2) // Frozen district/2 native parity reference.
  assert.equal(pkg.street.houses.length,2)
  // These are the independent reference rows for the native render. Only
  // translate the origin. Preserve its convention of tenths of a metre.
  const native=houses.map(row=>{
    const h=structuredClone(row)
    h[0]=row[0].map(r=>r.map((v,i)=>v-10*(i%2?south:east)))
    return h
  })
  // Record the two actual material seeds, rooflines and elevations. Each
  // opening is an ordinary, accessible street-side entrance on a ring.
  for(const [i,row] of houses.entries()){
    const [poly,,levels,height,style,rise,seed,,,front]=row
    const ring=points(poly[0]),principal=i?3:1
    const doors=[principal,...front.filter(j=>j!==principal)].map(j=>{
      // Native Funkis elevations count bays back from the right corner.
      const [x,z]=ring[j],[u,v]=ring[(j+1)%ring.length]
      const cols=Math.max(1,Math.round(Math.hypot(x-u,z-v)/2.87))
      return [j,1-((seed+j)%cols+.5)/cols]
    })
    const home=pkg.street.houses[i]
    delete home.entry
    Object.assign(home,{ring,levels,height,style:styles[style],rise,seed,front,roof:'flat',doors})
  }
  pkg.street.ground='pavement'
  pkg.credit='© OpenStreetMap contributors ODbL · Frihamnsallén · Malmö engine fixture. Buildings and road from the game survey. Doors, people and furnishings illustrative.'
  pkg.objects.push({id:'birch',mesh:'br/tree@1',x:-8,z:10,turn:0},
    {id:'seat',mesh:'br/bench@1',x:-5,z:9,turn:70},
    {id:'plane',mesh:'br/tree@1',x:-11,z:-10,turn:0},
    {id:'lamp',mesh:'br/lamp@1',x:-3.82,z:13.1,turn:90})
  const checked=checkPackage(pkg,site,false)
  const sample={place:{...metadata(site,checked.package),id:'frihamnsallen',rev:1,created:1797878400300,
    own:false,by:'Base Reality · Technical comparison',sample:true,study:true},package:checked.package}
  return {site,atlas,native,map,sample,stats:checked.stats}
}
