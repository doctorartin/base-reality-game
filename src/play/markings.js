// Only trusted map context chooses the shared livery. An estimated world
// location never supplies text, identifiers, authority seals or real plates.
import {locality} from '../creator/locality.js'
export function streetMarks(site){
  if(!site)return 'SE'
  const {language,streets}=locality(site)
  if(streets==='SE')return 'SE'
  if(streets==='US')return 'US'
  return language==='en'?'EN':'symbol'
}

// Strokes in the existing patch frame, also used on small 3D door badges.
// Leave language-ambiguous sites unlettered.
export function officerWord(mark,stroke,width){
  if(mark!=='US'&&mark!=='EN')return
  const scale=width/32
  for(const [x,y,w,h] of [
    [0,0,1.4,8],[1.4,6.6,3.6,1.4],[3.6,4.7,1.4,1.9],[1.4,3.3,3.6,1.4],
    [6,0,1.4,8],[7.4,6.6,2.2,1.4],[7.4,0,2.2,1.4],[9.6,0,1.4,8],
    [12,0,1.4,8],[13.4,0,3.4,1.4],[18,0,1.4,8],
    [20.6,0,1.4,8],[22,6.6,3.8,1.4],[22,0,3.8,1.4],
    [27,0,1.4,8],[28.4,6.6,3.6,1.4],[28.4,3.3,3.1,1.4],[28.4,0,3.6,1.4]
  ])stroke(x*scale,y,w*scale,h)
}
