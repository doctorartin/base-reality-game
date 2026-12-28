// The compressed world index is fetched only by the creator map. The
// Worker expands the same bytes on first use and never trusts client IDs.
let loaded
export async function cityIndex(assets){
  const packed=assets?.cityIndex
  if(Array.isArray(packed))return packed
  if(!loaded)loaded=(async()=>{
    const stream=packed?new Blob([Uint8Array.from(atob(packed),c=>c.charCodeAt(0))]).stream():
      (await fetch('/cities.gz',{signal:AbortSignal.timeout(20000)})).body
    const data=await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).json()
    return data.map(([id,name,country,ll,population,cap,outline])=>({id,name,country,ll,population,capital:!!cap,outline}))
  })().catch(e=>{loaded=null;throw e})
  return loaded
}
export function density(c,m){
  return m>10000?c.capital||c.population>=5000000:
    m>2500?c.capital||c.population>=1000000:m>600?c.capital||c.population>=350000:true
}
export function cityState(c,live,rows){
  const row=rows.get(c.id)
  const built=live.filter(p=>p.kind!=='interior'&&!p.legacy&&
    (p.cityId?p.cityId===c.id:p.mark&&Math.abs(p.mark[1]-c.ll[1])<.08&&
      Math.hypot((p.mark[0]-c.ll[0])*Math.cos(c.ll[1]*Math.PI/180),p.mark[1]-c.ll[1])<.08))
  const founder=row?.founder
  return {built,founder,reservation:row?.reservation,status:founder?'Founded':built.length?'Partial':'Unfounded'}
}

export function cityLabels(cities,places,states){
  const rows=new Map(states.map(r=>[r.city,r]))
  const byCity=new Map()
  for(const p of places){
    if(p.kind==='interior'||p.legacy||!p.mark)continue
    let best=.08,id=p.cityId
    if(!id)for(const c of cities){
      const lat=c.ll[1]-p.mark[1]
      if(Math.abs(lat)>best)continue
      const d=Math.hypot((c.ll[0]-p.mark[0])*Math.cos(p.mark[1]*Math.PI/180),lat)
      if(d<best){best=d;id=c.id}
    }
    if(id){
      if(!byCity.has(id))byCity.set(id,[])
      byCity.get(id).push(p)
    }
  }
  const weights={Founded:0,Partial:1,Unfounded:2}
  return cities.map(c=>({...c,...cityState(c,byCity.get(c.id)||[],rows),
    term:term(c.name+' '+c.country)})).sort((a,b)=>weights[a.status]-weights[b.status])
}
export const term=text=>text.normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLowerCase()
