import {stops as malmo} from './malmo/places.js'
import {stops as stockholm} from './stockholm/places.js'

// These labels are fixed map stops. Never accept names from a builder,
// search, profile or device location. Keep this out of the render loop.
const catalogue={malmo:[{id:'core',label:'Malmö Central',spawn:[-6,10]},...malmo],stockholm}
export const places=Object.fromEntries(Object.values(catalogue).flat().map(({id,label})=>[id,label]))
export function nearbyStop(city,x,z){
  if(city!=='malmo'&&city!=='stockholm')return
  let nearest,limit=60**2
  for(const stop of catalogue[city]){
    const distance=(stop.spawn[0]-x)**2+(stop.spawn[1]-z)**2
    if(distance<limit){nearest=stop.id;limit=distance}
  }
  return nearest
}
