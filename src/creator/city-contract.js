import {checkCityParts} from './contract.js'
import {selectionKey,mDist,local} from './site.js'
import {verifyPlan,sharedEdges} from './city-plan.js'

export const cityFormat='base-reality.city/1'
export const maxCityBytes=16*1024*1024

// Sample long common edges in both local frames. Neither player nor builder
// can submit custom teleport positions. Each end must be accessible from
// that chunk's real arrival through the normal player collision mask.
export function seamCandidates(sites){
  const seams=[]
  for(let a=0;a<sites.length;a++)for(let b=a+1;b<sites.length;b++){
    const points=[]
    const edges=sharedEdges(sites[a],sites[b]).map(([p,q])=>({p,q,length:mDist(p,q)}))
      .filter(s=>s.length>=1.8).sort((a,b)=>b.length-a.length)
    for(const {p,q,length} of edges){
      const samples=Math.min(31,Math.max(1,Math.floor(length/2)))
      for(let j=0;j<samples;j++){
        const f=.5+(j%2?1:-1)*Math.ceil(j/2)/(samples+1)
        const ll=p.map((v,i)=>v+(q[i]-v)*f)
        points.push({ll,from:local(sites[a].geo,ll),to:local(sites[b].geo,ll)})
      }
      if(points.length>=80)break
    }
    if(points.length)seams.push({a,b,points})
  }
  return seams
}

export function checkCityPackage(pkg,atlas,{partial=false}={}){
  if(pkg?.format!==cityFormat||Object.keys(pkg).sort().join(' ')!=='chunks format name plan'||
     !Array.isArray(pkg.chunks)||!pkg.chunks.length)throw Error('Use the combined .br.json produced by the City Builder Kit.')
  if(new TextEncoder().encode(JSON.stringify(pkg)).length>maxCityBytes)throw Error('Keep the combined package below 16 MiB.')
  const {plan,sites}=verifyPlan(atlas,pkg.plan)
  if(pkg.name!==plan.name)throw Error('The name must match the selected centre or district.')
  const positions=new Map(sites.map((s,i)=>[selectionKey(s.selection),i]))
  const parts=Array(sites.length).fill(null)
  for(const item of pkg.chunks){
    const i=positions.get(selectionKey(item?.selection||{}))
    if(i===undefined||parts[i])throw Error('Every chunk must have a unique location from the selected plan.')
    parts[i]=item
  }
  if(!partial&&parts.includes(null))throw Error('Finish every chunk before publishing. A checkpoint is private progress only.')
  const {chunks,links}=checkCityParts(sites,parts,seamCandidates(sites),partial,plan.scale)
  return {city:plan.cityId,scale:plan.scale,name:plan.name,plan,chunks,links,
    package:{format:cityFormat,name:plan.name,plan,chunks:chunks.map(c=>c.package)}}
}
