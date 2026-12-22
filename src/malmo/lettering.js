// Same deterministic skyline allocator in the renderer and in the
// headless coverage check. Reserve the complete printed atlas once, then
// keep all UVs stable even as individual buildings stream in and out.
export const printWidth=2816,printHeight=3072
export const symbols=new Set(['Pedestrian crossing','Parking','Cycle path'])
export function spec(text,bg='#24363a',fg='#ffffff',ratio=4,style='bold',size=22){
  const key=(size>=29||bg==='#00000000')&&!symbols.has(text)?text+'|'+bg+'|'+fg:text
  // Snap neighbouring text sizes to shared shelves. Illustrated emblems,
  // enamel plate callbacks and exceptionally large landmark signs retain
  // their native pixel grid, including padding on both sides for mipmaps.
  const art=typeof style==='function'||style?.[0]==='@'
  const H=art||size>52?size:size===19?16:size===39?34:size>=23?Math.round(size*.448)*2:size===22?21:size
  const width=Math.min(750,Math.max(H,Math.ceil(ratio*H)))
  // Long store names rarely need square texels. Keep the cap height,
  // glyph spacing and physical sign width. Save horizontal pixels in
  // the shared sheet without allocating a second sampler for the city.
  const wide=!art&&ratio>=3&&width>=91
  const W=wide?Math.ceil(width*(H<=26?.827:.775)):width
  return {key,args:[text,bg,fg,ratio,style,size],W,H,width}
}

export function printRoom(write=()=>{},w=printWidth,h=printHeight){
  const cache=new Map(),jobs=new Map(),shelves=[]
  let used=0,miss=0,locked=false,late=0
  function place(job){
    const {W,H,key}=job
    let row
    for(const slot of shelves)if(slot.h>=H&&slot.x+W+2<=w&&
      (!row||slot.h<row.h||slot.h===row.h&&slot.x>row.x))row=slot
    if(!row){
      if(used+H+4>h){miss++;return null}
      row={x:2,y:used+2,h:H};shelves.push(row)
      used+=H+4
    }
    const {x,y}=row
    write(job,x,y)
    row.x+=W+4
    const uv=[x/w,1-(y+H)/h,(x+W)/w,1-y/h]
    cache.set(key,uv)
    return uv
  }
  function letter(...args){
    const job=spec(...args),k=job.key
    if(!locked){
      if(!jobs.has(k))jobs.set(k,job)
      return null
    }
    if(cache.has(k))return cache.get(k)
    // An unlisted decal while editing is drawable, too. Release checks
    // require zero of these to avoid mid-walk GPU texture uploads.
    late++
    return place(job)
  }
  function lock(extra=[]){
    if(locked)return
    for(const a of extra)letter(...a)
    locked=true
    const list=[...jobs.values()].sort((a,b)=>b.H-a.H||b.W-a.W)
    for(const job of list)place(job)
    jobs.clear()
  }
  return {letter,lock,get count(){return cache.size},get late(){return late},
    get miss(){return miss},get used(){return used}}
}
