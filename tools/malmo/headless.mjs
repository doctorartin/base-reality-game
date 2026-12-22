// The two node audits need coordinates and not a WebGL context.
import {registerHooks} from 'node:module'

const noop=()=>{}
globalThis.document={createElement(){
  const canvas={}
  canvas.getContext=()=>new Proxy({
    canvas,createLinearGradient:()=>({addColorStop:noop}),
    createRadialGradient:()=>({addColorStop:noop}),
    getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  },{get:(o,k)=>k in o?o[k]:noop})
  return canvas
}}
globalThis.Path2D=class{moveTo(){}lineTo(){}closePath(){}}
registerHooks({load(url,ctx,next){
  if(url.endsWith('.gz'))return {format:'module',shortCircuit:true,
    source:"import {readFileSync} from 'node:fs';export default readFileSync(new URL(import.meta.url))"}
  // No material is ever rendered by this exporter.
  if(url.endsWith('/central/render-station.js'))return {format:'module',shortCircuit:true,
    source:'export const stationMaps=()=>({})'}
  return next(url,ctx)
}})
