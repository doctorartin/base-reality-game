// One user-initiated offline vector download for the exterior kit. The
// OpenStreetMap editing API and standard raster tiles are never kit inputs.
// https://openfreemap.org/tos/ · https://openmaptiles.org/schema/
import Pbf from 'pbf'
import {classifyRings,VectorTile} from '@mapbox/vector-tile'
import {sourceDate} from './geo-patch.js'
const rad=Math.PI/180
const col=(lon,n)=>(lon+180)*n/360
const row=(lat,n)=>(1-Math.asinh(Math.tan(lat*rad))/Math.PI)*n/2
const url='https://tiles.openfreemap.org/planet/latest/14/'
const maxBytes=3000000
const kinds={building:'building outline',transportation:'street centreline',transportation_name:'street label',
  water:'water edge',waterway:'waterway',landuse:'land use',landcover:'land cover',park:'park'}
const within=(v,l,h)=>v>=l&&v<=h
const surveyLayers={...kinds,mountain_peak:'peak'}
delete surveyLayers.transportation_name
// Keep public landmark leads out of the canonical survey. Optional point
// labels never alter a street, building, selection, coverage statistic or
// attribution. No extra requests, contact fields or private place categories.
const publicTypes=new Set(['artwork','statue','sculpture','monument','memorial','fountain','historic',
  'castle','ruins','obelisk','museum','theatre','stadium','lighthouse','tower','archaeological_site'])
function landmarks(src,x,y,n,bounds,leads){
  if(!src||!within(src.extent,1,65536)||src.length>10000)return
  const [west,south,east,north]=bounds
  for(let i=0;i<src.length&&leads.size<128;i++){
    const f=src.feature(i)
    if(f.type!==1)continue
    const t=f.properties,kind=[t.subclass,t.class].find(v=>publicTypes.has(v))
    if(!kind)continue
    const [l,a,r,b]=f.bbox()
    if(l!==r||a!==b)continue
    const lon=+((x+l/src.extent)*360/n-180).toFixed(7)
    const lat=+(Math.atan(Math.sinh(Math.PI*(1-2*(y+a/src.extent)/n)))/rad).toFixed(7)
    if(!within(lon,west,east)||!within(lat,south,north))continue
    const name=typeof t.name==='string'?t.name.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,90):''
    const key=kind+' '+lon+' '+lat
    if(!leads.has(key))leads.set(key,{kind,lonLat:[lon,lat],...(name?{name}:{})})
  }
}
function decode(bytes,x,y,[west,south,east,north],vectors,seen,n,survey,leads){
  const pbf=new Pbf(bytes)
  const tile=new VectorTile(pbf)
  if(!Object.keys(tile.layers).length||pbf.pos!==bytes.length)throw Error('Invalid vector tile')
  if(!survey)landmarks(tile.layers.poi,x,y,n,[west,south,east,north],leads)
  for(const [layer,geometry] of Object.entries(survey?surveyLayers:kinds)){
    const src=tile.layers[layer]
    if(!src)continue
    if(src.length>50000||!within(src.extent,1,65536))throw Error('Unusable vector layer')
    // Filter using the tile-local bounding box before expanding any path.
    const left=(col(west,n)-x)*src.extent,right=(col(east,n)-x)*src.extent
    const top=(row(north,n)-y)*src.extent,bottom=(row(south,n)-y)*src.extent
    for(let i=0;i<src.length;i++){
      const f=src.feature(i)
      if(f.type!==2&&f.type!==3&&geometry!=='peak')continue
      const [l,t,r,b]=f.bbox()
      if(l>right||r<left||b<top||t>bottom)continue
      const tags={}
      for(const field of ['name','class','subclass','render_height','render_min_height','surface','brunnel','layer','bridge','tunnel','service','footway','cycleway']){
        const value=f.properties[field]
        if(typeof value==='string')tags[field]=value.slice(0,90)
        if(Number.isFinite(value))tags[field]=value
      }
      const geometryParts=f.loadGeometry()
      const groups=f.type===3?classifyRings(geometryParts):geometryParts.map(line=>[line])
      for(const [path,...inside] of groups){
        // One encoded feature can group hundreds of unrelated buildings.
        // Never include an entire tile because a single member is nearby.
        const enclosed=f.type===3&&path.reduce((hit,p,j)=>{
          const a=path[j?j-1:path.length-1]
          return (p.y>top)!==(a.y>top)&&left<p.x+(a.x-p.x)*(top-p.y)/(a.y-p.y)?!hit:hit
        },false)
        if(geometry!=='peak'&&path.length<2||!enclosed&&!path.some((p,j)=>{
          const prev=path[j-1]||p
          return Math.min(prev.x,p.x)<=right&&Math.max(prev.x,p.x)>=left&&
            Math.min(prev.y,p.y)<=bottom&&Math.max(prev.y,p.y)>=top
        }))continue
        // Bound raw work across tiles independently of the final context.
        // Ranking happens in site metres after all members have been seen.
        const count=path.length+inside.reduce((x,v)=>x+v.length,0)
        seen.points=(seen.points||0)+count
        if(count>4096||seen.points>128000||vectors.length>=8192)throw Error('Extract too complex')
        const convert=line=>line.map(p=>{
          const lon=(x+p.x/src.extent)*360/n-180
          const lat=Math.atan(Math.sinh(Math.PI*(1-2*(y+p.y/src.extent)/n)))/rad
          if(!Number.isFinite(lon+lat))throw Error('Invalid vector coordinates')
          return [+lon.toFixed(7),+lat.toFixed(7)]
        })
        const lonLat=convert(path),innerLonLat=inside.map(convert)
        const kind=geometry==='street centreline'&&f.type===3?'street area':geometry
        const key=kind+JSON.stringify(lonLat)
        if(!seen.has(key)){seen.add(key);vectors.push({geometry:kind,tags,lonLat,...(innerLonLat.length?{innerLonLat}:{})})}
      }
    }
  }
}
async function readTile(path,signal,survey){
  const r=await fetch(path,survey?{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal}:
    {credentials:'omit',referrerPolicy:'origin',signal})
  if(r.status!==200||!r.body||Number(r.headers.get('content-length'))>maxBytes||
    /(?:html|json|text\/)/i.test(r.headers.get('content-type')||''))throw Error('No vector tile')
  const reader=r.body.getReader(),parts=[]
  let bytes=0
  while(true){
    const {done,value}=await reader.read()
    if(done)break
    if((bytes+=value.length)>maxBytes){await reader.cancel();throw Error('Vector tile too large')}
    parts.push(value)
  }
  if(!bytes)throw Error('Missing tile data')
  return new Uint8Array(await new Blob(parts).arrayBuffer())
}
export const vectorExtract=bounds=>extract(bounds,false)
export const surveyExtract=bounds=>extract(bounds,true)
async function extract([west,south,east,north],survey){
  if(west< -180||east>180||south< -85.05||north>85.05)throw Error('Outside vector coverage')
  const lat=Math.max(Math.abs(south),Math.abs(north))
  const z=survey?lat>82?11:lat>75?12:lat>63?13:14:14
  const n=2**z
  const root=survey?'https://tiles.openfreemap.org/planet/'+sourceDate+'/'+z+'/':url
  const bounds=[west,south,east,north],tiles=[],vectors=[],seen=new Set(),leads=new Map()
  for(let x=Math.floor(col(west,n));x<=Math.min(n-1,Math.floor(col(east,n)));x++)
    for(let y=Math.floor(row(north,n));y<=Math.floor(row(south,n));y++)
      tiles.push([x,y,root+x+'/'+y+'.pbf'])
  if(!tiles.length||tiles.length>4)throw Error('Outside download limits')
  // Sequential, at most 12 MB decompressed, never requested on pan or zoom.
  // A single missing tile invalidates the whole lookup. No partial success.
  const signal=AbortSignal.timeout(survey?3600:6800)
  for(const [x,y,path] of tiles)decode(await readTile(path,signal,survey),x,y,bounds,vectors,seen,n,survey,leads)
  return {vectors,...(leads.size?{publicFeatures:[...leads.values()]}:{}),tiles:tiles.map(t=>t[2]),lookup:'openfreemap',source:'https://openfreemap.org/',
    license:'OpenFreeMap · © OpenMapTiles (CC BY 4.0) · © OpenStreetMap contributors (ODbL 1.0). Natural Earth places · public domain.',
    sparse:vectors.filter(v=>v.geometry!=='street label').length<9}
}
