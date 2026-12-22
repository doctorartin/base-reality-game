// Pedestrian collision broad phase only. Keep the two original axis tests,
// strict boundary, live references and 0.6 m footprint. No change to the player,
// line-of-sight rays, seats, AI cadence, speed, random choices or social state.
const cell=x=>Math.floor(x/5)
const intersects=(x,z,b)=>!b.broken&&Math.abs(x-b.x)*2<.6+b.w&&Math.abs(z-b.z)*2<.6+b.d
export function walkArea(obstacles,events=typeof window!=='undefined'?window:null){
  const grid=new Map(),moving=[]
  let count=-1
  const invalidate=()=>{count=-1}
  // Street/quay replacement can leave the obstacle count unchanged.
  events?.addEventListener?.('quaychange',invalidate)
  function rebuild(){
    grid.clear(); moving.length=0
    for(const b of obstacles){
      // Fleet proxies (including bus segments), authored sliding objects and
      // any unusual extents are tested at their current coordinates.
      if(b.vehicle||b.authored||!(b.w>=0&&b.d>=0)||!Number.isFinite(b.x+b.z+b.d+b.w)
           ||Math.max(Math.abs(b.x),Math.abs(b.z))>1e6||b.w>130||b.d>130){
        moving.push(b);continue
      }
      const w=.30001+b.w*.5,d=.30001+b.d*.5
      for(let x=cell(b.x-w);x<=cell(b.x+w);x++){
        let col=grid.get(x)
        if(!col)grid.set(x,col=new Map())
        for(let z=cell(b.z-d);z<=cell(b.z+d);z++){
          let bin=col.get(z)
          if(!bin)col.set(z,bin=[])
          bin.push(b)
        }
      }
    }
    count=obstacles.length
  }
  function clear(x,z){
    if(count!==obstacles.length)rebuild()
    const near=grid.get(cell(x))?.get(cell(z))
    if(near)for(let i=0;i<near.length;i++)if(intersects(x,z,near[i]))return false
    for(let i=0;i<moving.length;i++)if(intersects(x,z,moving[i]))return false
    return true
  }
  return clear
}
