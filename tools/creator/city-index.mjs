// Write the six-column seed to a scratch file, then run centres.py.
// Requires all-the-cities 3.1.0 on NODE_PATH.
// City data © GeoNames contributors, CC BY 4.0. See docs/city-index.md.
import {createRequire} from 'node:module'
import {gzipSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
const require=createRequire(import.meta.url)
const rows=require('all-the-cities')
const names=new Intl.DisplayNames(['en'],{type:'region'})
const seats=new Set([281184,282239,3911925,1238992,6697380,3369157,1018725,935048])
const result=[]
for(const {cityId:id,featureCode:code,country,name,loc,population} of rows){
  const capital=code==='PPLC'||seats.has(id)
  if(!capital&&(population<100000||['PPLH','PPLQ','PPLX'].includes(code)))continue
  result.push([String(id),id===1526273?'Astana':name,names.of(country),loc.coordinates,population,+capital])
}
if(!result.some(c=>c[1]==='Ciudad de la Paz'))result.push(['90000000001','Ciudad de la Paz','Equatorial Guinea',[10.82,1.59],0,1])
result.sort((a,b)=>b[5]-a[5]||b[4]-a[4]||Number(a[0])-Number(b[0]))
console.log(result.length,result.filter(x=>x[5]).length,result.filter(x=>seats.has(+x[0])).map(x=>x[1]))
if(!process.argv[2])throw Error('Provide an output path for the seed. See docs/city-index.md.')
writeFileSync(process.argv[2],gzipSync(JSON.stringify(result),{level:9}))
