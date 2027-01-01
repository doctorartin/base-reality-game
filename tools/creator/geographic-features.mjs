// Optional, reproducible preprocessing. Read only the two local, decoded
// zoom-14 PBFs listed below. No downloads, private geometry or map edits.
// Public OSM land-cover / water breaklines missing from the road extract.
// Usage: node tools/creator/geographic-features.mjs <tile-directory>
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'

const src='https://tiles.openfreemap.org/planet/20261227_080001_pt/14/'
const checks=[
  [8783,5134,'f48397d042937f3effafc845868fab00452db8e6b8ab538bb832bf52062ecb85'],
  [8783,5135,'fe5399bf159b34eaab12d8884e51022f100a29388a05347068ed267abc737c08']]
const lat=y=>Math.atan(Math.sinh(Math.PI*(1-2*y/16384)))*180/Math.PI
const lon=x=>x*360/16384-180
const round=p=>p.map(c=>Math.round(c*1e8)/1e8)
const tiles=[]
for(const [x,y,sha] of checks){
  const buf=readFileSync(join(process.argv[2],x+'-'+y+'.pbf'))
  if(createHash('sha256').update(buf).digest('hex')!==sha)throw Error('Different geographic source')
  const tile=new VectorTile(new Pbf(buf))
  const names=[],areas=[],paths=[]
  for(const key of ['water','landcover','landuse','transportation','poi','water_name']){
    const layer=tile.layers[key]
    if(!layer)continue
    for(let i=0;i<layer.length;i++){
      const f=layer.feature(i),{name,brunnel,layer:level,class:c,subclass:s}=f.properties
      let kind
      if(key==='water')kind=c==='river'?'river':'water'
      if(key==='landcover')kind=c==='wood'?'forest':s==='park'?'park':undefined
      if(key==='landuse'&&['pitch','track','stadium'].includes(c))kind='sports'
      if(key==='transportation'&&c==='path'&&!brunnel&&!level)kind='path'
      if(name&&key==='water_name')kind='water'
      if(name&&key==='poi'&&['park','sports_centre','stadium'].includes(c))kind=c==='park'?c:'sports'
      if(!kind)continue
      const {geometry:g}=f.toGeoJSON(x,y,14)
      if(g.type==='Point'&&name)names.push([kind,name,round(g.coordinates)])
      if(g.type==='Polygon'||g.type==='MultiPolygon'){
        for(const polygon of g.type==='Polygon'?[g.coordinates]:g.coordinates)
          areas.push([kind,polygon.map(r=>r.map(round))])
      }
      if(kind==='path'&&(g.type==='LineString'||g.type==='MultiLineString'))
        for(const line of g.type==='LineString'?[g.coordinates]:g.coordinates)paths.push(line.map(round))
    }
  }
  tiles.push({source:src+x+'/'+y+'.pbf',sha,bounds:[lon(x),lat(y+1),lon(x+1),lat(y)],areas,paths,names})
}
const credit='OpenFreeMap · © OpenMapTiles (CC BY 4.0) · © OpenStreetMap contributors (ODbL 1.0)'
writeFileSync('src/creator/geographic-features.gz',gzipSync(JSON.stringify({credit,tiles}),{level:9}))
console.log(tiles.map(v=>[v.areas.length,v.paths.length,v.names.length]))
