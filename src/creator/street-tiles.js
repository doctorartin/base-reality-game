// The walk map and the builder share this one visible-tile cache. Request
// only a settled viewport. The browser manages the provider's HTTP cache.
// Tile pixels are display only, never part of a kit or a geometry lookup.
const url='https://tile.openstreetmap.org/'
function layout(v,z){
  const n=2**z,size=360/n/v.scale
  const x=(v.x+180)*n/360-v.w/(2*size),y=(v.y+180)*n/360-v.h/(2*size)
  const l=Math.floor(x),t=Math.max(0,Math.floor(y))
  const r=Math.ceil(x+v.w/size),b=Math.min(n,Math.ceil(y+v.h/size))
  return {n,z,size,x,y,l,t,r,b,count:(r-l)*(b-t)}
}
function tiles({n,z,l,t,r,b},visit){
  for(let i=l;i<r;i++)for(let j=t;j<b;j++)visit(z+'/'+((i%n+n)%n)+'/'+j,i,j)
}
function draw(c,g,batch){
  for(const [img,x,y] of batch){
    const left=(x-g.x)*g.size,top=(y-g.y)*g.size
    c.drawImage(img,left,top,g.size+.45,g.size+.45)
  }
}
export function streetTiles(image=()=>new Image()){
  const cache=new Map()
  let refresh,wait,notice,active,retryView,settleTime,current=new Set()
  function request(key){
    const img=image()
    img.referrerPolicy='origin'
    const row={img}
    cache.set(key,row)
    const settle=failed=>{
      if(cache.get(key)!==row)return
      clearTimeout(row.timer)
      row.failed=failed
      row.ready=!failed
      // Avoid repainting a large vector underlay on every image callback.
      if(current.has(key)&&[...current].every(k=>cache.get(k)?.ready||cache.get(k)?.failed))refresh()
    }
    img.onload=()=>settle(!img.naturalWidth)
    img.onerror=()=>settle(true)
    // A late tile can still arrive and complete a frame. Never clear the
    // last good level because of a timeout, error or out-of-order load.
    row.timer=setTimeout(()=>settle(true),7500)
    img.src=url+key+'.png'
  }
  function discard(key,row){
    clearTimeout(row.timer)
    row.img.onload=row.img.onerror=null
    cache.delete(key)
  }
  function retry(){
    retryView=active
    for(const [key,row] of cache)if(row.failed)discard(key,row)
    active=null
    refresh?.()
  }
  function frame(v,invalidate,settled){
    refresh=invalidate
    const zoom=Math.min(19,Math.max(0,Math.round(Math.log2(360/v.scale/256))))
    const g=layout(v,zoom),wanted=new Set(),batch=[]
    let failed=0
    tiles(g,(key,i,j)=>{
      wanted.add(key)
      const row=cache.get(key)
      if(row?.ready)batch.push([row.img,i,j])
      if(row?.failed)failed++
    })
    const view=settled?[zoom,g.l,g.r,g.t,g.b].join(':'):null
    current=wanted
    if(active!==view){
      clearTimeout(wait);clearTimeout(notice);active=view;settleTime=performance.now()
      if(view&&batch.length<g.count)notice=setTimeout(()=>refresh(),950)
      if(view&&[...wanted].some(key=>!cache.has(key))){
        wait=setTimeout(()=>{
          for(const key of wanted)if(!cache.has(key))request(key)
        },120)
      }
    }
    const complete=batch.length===g.count
    const pending=!complete&&batch.length+failed<g.count
    if(!pending||view!==retryView)retryView=null
    if(!pending)clearTimeout(notice)
    // A complete covering set is committed as a unit. Retain *georeferenced*
    // tiles, never a screenshot frozen over a different pin or location.
    if(complete||!pending)for(const key of wanted){
      const row=cache.get(key)
      if(row?.ready){
        row.committed=true
        cache.delete(key);cache.set(key,row)
      }
    }
    const retained=new Set(),layers=[]
    let covered=complete
    if(!complete){
      // Prefer a single coherent level over a patchwork of incoming
      // responses. Reuse only previously displayed tiles during a gesture.
      for(const dz of [0,-1,1,-2,2,-3,3,-4,4]){
        const z=zoom+dz
        if(z<0||z>19)continue
        const prev=layout(v,z),group=[]
        if(prev.count>cache.size*4+64)continue
        tiles(prev,(key,i,j)=>{
          const row=cache.get(key)
          if(row?.committed){group.push([row.img,i,j]);retained.add(key)}
        })
        if(!group.length)continue
        if(group.length===prev.count){
          layers.length=0
          layers.push([prev,group]);covered=true
          break
        }
        layers.unshift([prev,group])
      }
    }
    if(complete)layers.push([g,batch])
    // Bound memory without evicting this frame, or a visible request that
    // is still in flight. Large displays may need more than one cacheful.
    for(const [key,row] of cache){
      if(cache.size<=120)break
      if(!wanted.has(key)&&!retained.has(key))discard(key,row)
    }
    return {complete,covered,partial:!covered&&!!layers.length,failed,pending,
      retrying:!!retryView,
      loading:pending&&!!view&&performance.now()-settleTime>900,
      paint(c){for(const [grid,items] of layers)draw(c,grid,items)}}
  }
  return {frame,retry}
}
