// A single geometry description for the renderer and the walk-in adapter.
// Some validated street houses have no door object to carry this metadata.
import {bounds} from '../stockholm/geometry.js'
import {styles} from './contract.js'
import {windowRow} from './window-rows.js'

const idOf=wall=>({brick:1,lime:2,ochre:0,timber:11})[wall]
export function districtHouse(home,i){
  const raw=home.ring,n=raw.length
  const reverse=raw.reduce((s,[x,z],k)=>{const [a,b]=raw[(k+1)%n];return s+x*b-z*a},0)<0
  const ring=reverse?raw.slice().reverse():raw
  const [l,t,r,d]=bounds(ring),x=(l+r)/2,z=(t+d)/2
  const floors=home.levels||1,open=ring.map((_,k)=>k)
  const front=home.front?.map(j=>reverse?(2*n-j-2)%n:j)||open
  // elevation() draws from the end of each normalized edge. Preserve
  // the submitted order of alternating balconies when reversing a ring.
  let windows
  if(home.construction?.windows?.length){
    windows=[]
    for(const {edge,from,to} of home.construction.windows){
      const side=reverse?(2*n-edge-2)%n:edge
      const [a,b]=raw[edge],[c,d]=raw[(edge+1)%n],length=Math.hypot(c-a,d-b)
      const rows=windows[side]??=[]
      for(let k=from;k<=to;k++){
        const row=windowRow(home,edge,k)
        if(!reverse)for(const p of row.panes)p.u=length-p.u
        rows[k]=row
      }
    }
  }
  const rise=home.rise??(n===4&&home.roof!=='flat'?Math.min(2.45,.27*Math.min(d-t,r-l)):0)
  const hip=rise?[[ring.map(([a,b])=>[x+(a-x)*.46,z+(b-z)*.46])]]:[]
  return {id:home.seed||143+37*i,style:home.style?styles.indexOf(home.style):idOf(home.wall),
    name:home.name||'',h:home.height||3.65+(floors-1)*3.15,floors,rise,hip,
    x,z,l,t,r,d,ring,windows,poly:[ring,...home.holes||[]],base:0,open,front,upper:{},plates:{},shops:[],bound:true}
}
