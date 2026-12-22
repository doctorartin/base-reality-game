// Filter candidate envelopes against the *same* runtime level and walk tests.
// No HTTP or DB. Called by atlas.py after the polygon pass.
import '../malmo/headless.mjs'
import {readFileSync as file} from 'node:fs'
import {Group,MeshBasicMaterial} from 'three'
import {project,siteFor} from '../../src/creator/site.js'
import {S} from '../../src/stockholm/places.js'
import {level} from '../../src/stockholm/streets.js'
import {makeStockholm} from '../../src/stockholm/model.js'
import {load} from '../../src/malmo/data.js'
import {navigation} from '../../src/malmo/navigation.js'
import {segmentIndex,kerbSigns,hardscape} from '../../src/malmo/paving.js'
import {install} from '../../src/malmo/sights.js'
import {populate} from '../../src/malmo/furniture.js'
import {walks} from '../../src/malmo/places.js'
const atlas=JSON.parse(file(0))
for(const [city,c] of Object.entries(atlas.cities)){
  let safe
  if(city==='malmo'){
    const data=await load(),g=new Group(),m=new MeshBasicMaterial()
    const nav=navigation(data),roads=segmentIndex(data),mats={ink:m,glass:m,label:m,leaf:m,letter:()=>[0,0,1,1]}
    kerbSigns(mats);hardscape(g,data,mats,nav,roads)
    install(g,data,mats,nav);populate(data,nav,roads,mats)
    safe=([x,z])=>nav.safe(x,z)&&!nav.ground(x,z)
    // Keep the entire approved walks free, including paths across open ground.
    const paths=Object.values(walks).flatMap(path=>path.slice(1).map((b,i)=>[path[i],b]))
    for(const [key,[x,z]] of Object.entries(c.pads)){
      if(paths.some(([[a,b],[u,v]])=>{
        u-=a;v-=b
        const k=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
        return Math.hypot(x-a-k*u,z-b-k*v)<8
      }))delete c.pads[key]
    }
  }else{
    const model=await makeStockholm()
    const occupied=new Set()
    const cell=(x,z)=>Math.floor(x/4)+Math.floor(z/4)*10000
    for(const q of model.objects){
      for(let x=-q.w/2-2;x<q.w/2+3;x++)for(let z=-q.d/2-2;z<q.d/2+3;z++)occupied.add(cell(q.x+x,q.z+z))
    }
    safe=([x,z])=>!occupied.has(cell(x,z))&&model.nav.clear(x-S,z-S,0)&&
      !model.tram?.blocks(x-S,z-S,.72)&&Math.abs(level(x-S,z-S))<.025
  }
  for(const [key,o] of Object.entries(c.pads)){
    let ok=true
    for(let i=-5;i<=5&&ok;i++)for(let j=-5;j<=5&&ok;j++)ok=safe(project(c.game,[o[0]+i,o[1]+j]))
    if(!ok)delete c.pads[key]
  }
  for(const key of Object.keys(c.extensions)){
    const site=siteFor(atlas,{kind:'extension',city,key})
    const clear=site.joins.every(j=>{
      for(let d=.33/Math.abs(j.dz);d<=3.21;d+=.12)
        if(!safe(project(site.game,[j.x-d*j.dx,-d*j.dz])))return false
      return true
    })
    if(!clear)delete c.extensions[key]
  }
}
process.stdout.write(JSON.stringify(atlas))
