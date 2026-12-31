import {A} from '../malmo/materials.js'
import {edgeDistance} from './contract.js'

// Only validated water in an authored area gets an accessible basin. A
// reference canal is scenery and may never grant a swim route or a berth.
export function quayDepth(site,pkg){
  return site.kind==='area'&&pkg.street?.version===3&&
    pkg.street.patches?.some(q=>q.surface==='water') ? .97 : 0
}

export function quay(b,ring,depth,site,context=false){
  const [l,t,r,v]=site.bounds
  for(let i=0;i<ring.length;++i){
    const a=ring[i],c=ring[(i+1)%ring.length],x=(a[0]+c[0])/2,z=(a[1]+c[1])/2
    const d=Math.hypot(a[0]-c[0],a[1]-c[1])
    const inside=site.outline?edgeDistance(site.outline,x,z):Math.min(x-l,r-x,z-t,v-z)
    // Never dam a site-to-site mouth. A visual retaining wall at a
    // clipped waterfront is allowed only on the scenery side, backing up to the raised land.
    if(d<.15||(!context&&inside<.08)||(context&&inside>.04))continue
    b.wall(c,a,-depth-.04,depth,0x9a958d,A.dressed,[0,0,d/2.6,.57],.67)
    b.rail(c,a,-.102,.115,.126,0xcac1b2,A.granite)
    b.wall(c,a,-depth,.23,0x575955,A.cast,[0,0,d/2.5,.18],.65)
  }
}
