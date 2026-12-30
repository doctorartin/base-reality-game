// Expose bounded projects only at neighbourhood scale. The topology pass is
// offline so the same coordinate always resolves to the same kit on the server.
import {shared} from './shared.js'
export function boundsFor(ring){
 const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1])
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
}
export function localCandidates(rows){
 return rows.map(([label,pin,ring,building,anchor,frontages=[],roads=[],legacy=false],i)=>({
   id:legacy?'M17-'+pin.map(v=>Math.round(v*10)).join('-'):'M17-R'+i,label,pin,rings:[ring],building,anchor,
   cityBlock:true,legacy,frontages,roads,bounds:boundsFor(ring),optional:!legacy&&!(Math.hypot(...pin)<600||building&&i%3===0)
 }))
}
const shown=new Set()
try{if(globalThis.document?.body?.dataset?.replayStage!=='1')
  for(const id of JSON.parse(localStorage.getItem('junction.projects')||'[]'))shown.add(id)}catch{}
export const active=z=>!z.legacy&&(!z.optional||shown.has(z.id))||!!z.unit?.loaded||!!shared(z.id)
export function candidates(list,view){
 if(view.metres>2.5)return []
 const found=[]
 for(const z of list){
   if(z.legacy||active(z))continue
   const [x,y]=z.geo?view.project(z.ll):view.scene(z.pin)
   if(x<0||y<62||x>view.w||y>view.h-105)continue
   found.push({z,rank:Math.hypot(x-view.w/2,y-view.h/2)})
 }
 return found.sort((a,b)=>a.rank-b.rank).slice(0,40).map(r=>r.z)
}
export function generate(list,view){
 const batch=candidates(list,view)
 for(const z of batch)shown.add(z.id)
 try{localStorage.setItem('junction.projects',JSON.stringify([...shown]))}catch{}
 return batch.length
}
