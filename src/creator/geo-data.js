// Frozen OSM breaklines for surveyed regions. Elsewhere an equal-metre
// lattice is implicit. Instantiate only the requested cells. Live map
// labels, network errors, device resolution and tap order cannot move them.
import {geoVersion,nearLon,onSheet,boxOf,disjoint,ordered,worldLon} from './geo-ring.js'
import {patchKey,patchFrame,clearPatches} from './geo-patch.js'
const {abs,min,max,floor,round,cos,PI}=Math
const angles=i=>abs(i+.5)<85000?floor(i/1000)+.5:(i+.5)/1000
const columns=i=>abs(i+.5)<85000?360*round(1000*cos(angles(i)*PI/180)):
  4*max(4,round(90000*cos(angles(i)*PI/180)))
const degree=(i,n)=>round(i*360/n*1e8)/1e8
const wrapIndex=(i,n)=>((i+n/2)%n+n)%n-n/2
const pad=2e-8
export const worldStep=(lon,lat)=>{
  const y=min(89999,max(-90000,floor(lat*1000))),n=columns(y)
  return [wrapIndex(floor(worldLon(lon)*n/360),n),y]
}
function regionMap(region){
  const [key,city,[x0,y0,x1,y1],rows]=region
  const n=columns(y0)
  const l=degree(x0,n),r=degree(x1,n),b=y0/1000,t=y1/1000
  const xStart=round(l*1e8),yStart=y0*100000
  let buckets,rim
  function load(){
    if(buckets)return
    buckets=new Map()
    rim=new Map()
    for(let i=0;i<rows.length;i++){
      const data=rows[i][0]
      let left=Infinity,top=-Infinity,right=-Infinity,bottom=Infinity
      for(let j=0;j<data.length;j+=2){
        const x=(data[j]+xStart)/1e8,y=(data[j+1]+yStart)/1e8
        if(x===l||x===r||y===b||y===t)rim.set([x,y].join(),[x,y])
        left=min(left,x);right=max(right,x);top=max(top,y);bottom=min(bottom,y)
      }
      bucketsFor([left,bottom,right,top],k=>{
        if(!buckets.has(k))buckets.set(k,[])
        buckets.get(k).push(i)
      })
    }
    // Node both sides of the boundary, even if a street terminates one
    // centimetre before the next tile vertex.
    for(let i=x0;i<=x1;i++)for(const y of [b,t]){
      const x=degree(i,n)
      rim.set([x,y].join(),[x,y])
    }
    for(let i=y0;i<=y1;i++)for(const x of [l,r]){
      const y=i/1000
      rim.set([x,y].join(),[x,y])
    }
  }
  function bucketsFor([a,c,d,e],fn){
    const first=floor((a-pad)*n/360),last=floor((d+pad)*n/360)
    for(let i=first;i<=last;i++)for(let j=floor((c-pad)*1000);j<=floor((e+pad)*1000);j++)fn((i-x0)*2048+j-y0)
  }
  return {key,city,bounds:[l,b,r,t],owns:(x,y)=>x>=x0&&x<x1&&y>=y0&&y<y1,
    rim(){load();return rim.values()},
    query(bounds){
      const hits=new Set()
      load();bucketsFor(bounds,k=>{for(const i of buckets.get(k)||[])hits.add(i)})
      return hits
    },
    cell(index){
      const row=rows[index]
      if(!row)return
      const [data,terrain,name,houses,streets,corners]=row,ring=[]
      for(let i=0;i<data.length;i+=2)ring.push([(xStart+data[i])/1e8,(yStart+data[i+1])/1e8])
      return {base:key+'.'+index,city,terrain,name,ring,houses,streets,corners}
    }}
}
function stitch(ring,extra){
  if(!extra.length)return ring
  const result=[]
  for(let i=0;i<ring.length;i++){
    const [x,y]=ring[i],[u,v]=ring[(i+1)%ring.length]
    result.push([x,y])
    if(x!==u&&y!==v)continue
    const hits=extra.filter(([a,b])=>x===u?a===x&&(y-b)*(v-b)<0:b===y&&(x-a)*(u-a)<0)
    hits.sort(([a,b],[c,d])=>(a-c)*(u-x)+(b-d)*(v-y))
    for(const p of hits)if(p[0]!==result.at(-1)[0]||p[1]!==result.at(-1)[1])result.push(p)
  }
  return result
}
function bandCorners(y,l,r){
  if(y< -89999||y>89999||columns(y)===columns(y-1))return []
  const output=[]
  for(const n of [columns(y),columns(y-1)]){
    for(let i=floor(l*n/360);i<=Math.ceil(r*n/360);i++){
      const x=degree(i,n)
      if(x>l&&x<r)output.push([x,y/1000])
    }
  }
  return output
}
export function guideIndex(data){
  if(data?.version!==geoVersion||!Array.isArray(data.regions))throw Error('Refresh the geographic map.')
  const regions=data.regions.map(regionMap)
  const byKey=new Map(regions.map(r=>[r.key,r]))
  const patches=new Map()
  function patch(key){
    if(patches.has(key))return patches.get(key)
    const p=patchFrame(key,columns)
    if(!p||regions.some(r=>!disjoint(p.bounds,r.bounds)))return
    if(patches.size>=192)patches.delete(patches.keys().next().value)
    patches.set(key,p)
    return p
  }
  function overlay(survey){
  function sample(x,y){
    if(!survey||y< -85000||y>=85000)return
    const key=patchKey(x,y)
    return patch(key)&&survey(key)?.(x,y)
  }
  function cell(id){
    if(!/^(w\.-?\d{1,6}\.-?\d{1,5}|[a-zA-Z]{2,6}\.\d{1,6})$/.test(id))return
    const [key,i,j]=id.split('.')
    let value,extra=[]
    if(key==='w'){
      const x=+i,y=+j,n=columns(y)
      if(id!=='w.'+x+'.'+y||y< -90000||y>89999||x!==wrapIndex(x,n)||regions.some(row=>row.owns(x,y)))return
      const l=degree(x,n),r=degree(x+1,n),b=y/1000,t=(y+1)/1000
      extra=bandCorners(y,l,r).concat(bandCorners(y+1,l,r))
      const observed=sample(x,y)
      if(observed&&observed.base!==id)return
      value=observed?{...observed}:{base:id,ring:[[l,b],[l,t],[r,t],[r,b]],terrain:'sparse',name:'',city:'',houses:0,streets:0,corners:0}
    }else{
      value=byKey.get(key)?.cell(+i)
      if(!value||value.base!==id)return
    }
    const bounds=boxOf(value.ring)
    for(const reg of regions){
      if(disjoint(bounds,reg.bounds))continue
      const [l,b,r,t]=reg.bounds
      if(bounds[0]>l&&bounds[1]>b&&bounds[2]<r&&bounds[3]<t)continue
      extra.push(...reg.rim())
    }
    value.ring=ordered(stitch(value.ring,extra))
    return value
  }
  function search([l,b,r,t]){
    const seen=new Set()
    const margin=survey ? .231 : 0
    for(let y=max(-90000,floor((b-pad)*1000-margin));y<=min(89999,floor((t+pad)*1000+margin));y++){
      const n=columns(y)
      for(let i=floor((l-pad)*n/360-margin);i<=floor((r+pad)*n/360+margin);i++){
        const x=wrapIndex(i,n)
        if(regions.some(row=>row.owns(x,y)))continue
        const base=sample(x,y)
        if(base)seen.add(base.base)
        else if(y/1000<=t+pad&&(y+1)/1000>=b-pad&&degree(i,n)<=r+pad&&degree(i+1,n)>=l-pad)
          seen.add('w.'+x+'.'+y)
      }
    }
    for(const reg of regions){
      const bounds=[nearLon(l,reg.bounds[0]),b,nearLon(l,reg.bounds[0])+r-l,t]
      if(!disjoint(bounds,reg.bounds,pad))for(const index of reg.query(bounds))seen.add(reg.key+'.'+index)
    }
    return [...seen].sort()
  }
  return {cell,search,regions,patch,overlay,context:data.context}
  }
  return overlay()
}
let job
export function unloadGuides(){job=null;clearPatches()}
function decodeGuides(text){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text)
  const raw=atob(text),bytes=new Uint8Array(raw.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
  return bytes
}
export async function loadGuides(assets){
  if(typeof assets?.geography?.cell==='function')return assets.geography
  if(job)return job
  const task=(async()=>{
    const stream=assets?new Blob([decodeGuides(assets.geography)]).stream():
      (await fetch('/regions/geography-1.gz',{credentials:'same-origin',referrerPolicy:'no-referrer'})).body
    const data=await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).json()
    return guideIndex(data)
  })()
  job=task
  try{return await task}catch(err){if(job===task)job=null;throw err}
}
