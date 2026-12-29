// A survey from nativePlan has inferred brick shells, standard prop
// placements and no authored gameplay. This signature also works when
// vector data is not installed on the server. Inspection of the actual
// architecture and evidence is still a builder responsibility.
const surveyObjects=new Set(['br/walker@1','br/car@1','br/bin@1','br/bench@2','br/lamp@2','br/tree@2'])
function hasLocalDetail(pkg){
  const {houses,patches=[],panels=[],roofDetails=[]}=pkg.street
  if(panels.length||roofDetails.length||
     Object.values(pkg.play||{}).some(rows=>Array.isArray(rows)&&rows.length))return true
  const designed=houses.filter(h=>h.wall!=='brick'||h.tint||h.fascia||h.doors?.length||h.occupancy?.rooms?.length||
    h.style||h.skin&&!['office','brick'].includes(h.skin)||h.roof&&!['clay','flat'].includes(h.roof)).length
  if(houses.length&&designed>=Math.ceil(houses.length/3))return true
  return patches.some(p=>p.surface!=='pavement')||pkg.objects.some(o=>!surveyObjects.has(o.mesh))
}

// The same checks run in the ZIP and at publication. The server independently
// derives all sites and crossing candidates from the submitted plan.
export function validateCityParts(checkPackage,sites,parts,seams,partial,scale){
  const valid=new Map(),chunks=[]
  const area=ring=>Math.abs(ring.reduce((sum,[x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    return sum+x*v-z*u
  },0)/2)
  let extent=0,frontage=0,roads=0
  if(parts.length!==sites.length)throw Error('Use the exact chunk list in plan.json.')
  for(const [index,site] of sites.entries()){
    const pkg=parts[index]
    if(!pkg&&partial)continue
    try{
      if(!pkg||pkg.format!=='base-reality.place/3'||pkg.update)throw Error('Supply a new place/3 street for this chunk.')
      const rows=seams.filter(s=>s.a===index||s.b===index)
      const checked=checkPackage(pkg,site,false,open=>{
        for(const row of rows){
          const side=row.a===index?'from':'to'
          const reachable=row.points.map(p=>open(p[side]))
          if(!valid.has(row))valid.set(row,{})
          valid.get(row)[side]=reachable
        }
      })
      // A playable scale example alone cannot establish progress or a credit.
      if(/^(?:Starter · |© OpenStreetMap contributors .* · Estimate only\.|OpenFreeMap · © OpenMapTiles .* · © OpenStreetMap contributors \(ODbL 1\.0\)$)/u.test(pkg.credit))
        throw Error('Complete the survey and replace the starter credit with sources and a description of your work.')
      const {houses,lanes,patches=[]}=pkg.street
      if(!houses.length&&!lanes.length&&!patches.length)
        throw Error('Model this location, including its real open surfaces. A generic lot with a prop is not a street.')
      if(!hasLocalDetail(pkg))
        throw Error('The survey still has only inferred finishes and stock props. Author local façades, surfaces, props or gameplay before checking this chunk.')
      // A token lane on a huge blank parcel fails. Count parks and water
      // as legitimate coverage, never require houses on every chunk.
      const size=area(site.outline),built=houses.reduce((s,h)=>s+area(h.ring)-(h.holes||[]).reduce((a,r)=>a+area(r),0),0)
      let surface=built+patches.reduce((s,p)=>s+area(p.ring),0)
      for(const [x,z,u,v,width] of lanes){
        const length=Math.hypot(u-x,v-z)
        roads+=length
        surface+=length*width
      }
      if(surface<size*.015)throw Error('Survey and build the full outline. Too little of the claimed land has any geometry.')
      extent+=size
      frontage+=built
      chunks.push({...checked,site,index})
    }catch(error){throw Object.assign(Error('Chunk '+(index+1)+' · '+error.message),{step:'package.chunk'})}
  }
  if(!chunks.length)throw Error('Complete at least one signed-off chunk first.')
  const links=[]
  for(const seam of seams){
    const {a,b,points}=seam,row=valid.get(seam)
    if(!row?.from||!row.to)continue
    const shared=points.find((_,i)=>row.from[i]&&row.to[i])
    if(shared)links.push({a,b,ll:shared.ll})
  }
  if(!partial){
    if(scale==='centre'&&(frontage<extent*.015||roads<extent*.0015))
      throw Error('A complete centre requires mapped streets and buildings. Verify all landmarks and approaches.')
    const joined=new Set([0])
    let previous
    do{
      previous=joined.size
      for(const {a,b} of links)if(joined.has(a)||joined.has(b)){joined.add(a);joined.add(b)}
    }while(previous<joined.size)
    if(joined.size<sites.length){
      const disconnected=chunks.filter(c=>!joined.has(c.index)).map(c=>c.index+1)
      throw Error('No walkable connection to chunk '+disconnected.join(', ')+'. Clear both sides of a shared approach in seams.json.')
    }
  }
  return {chunks,links}
}
