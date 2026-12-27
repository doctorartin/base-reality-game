// The original station block and bundled Snapperupsgatan predate the district
// renderer. Their visible envelopes and collision proxies are in world x/z.
// Never use the coarse map parcel as a wall or remove boxes from the city.
import {cityEntrances} from '../entrances.js'
import {along,inside} from '../stockholm/streets.js'
import lots from '../shell-scope.json' with {type:'json'}

const {abs,min,max}=Math
const rect=(l,t,r,d)=>[[l,t],[r,t],[r,d],[l,d]]
const neighbours=new Map([[420820,0],[747339,1]])
const building=191759
const stationWing=[[-21.9,37.4],[51.7,37.4],[51.7,47.1],[54.76,47.1],[54.76,62.8]]
const quayWing=[ [51.7,72.5],[-21.9,72.5],[-21.9,62.8],[-25.8,62.8],[-25.8,47.1],[-21.9,47.1] ]
const upper=[...stationWing,[51.7,62.8],...quayWing]
const ground={ring:[...stationWing,[56.865,62.8],[56.865,72.5],...quayWing.slice(1)],holes:[]}
const exchangeBoxes=[[15,54.9,73.6,36],[15,54.95,81.4,15.78],[54.34,67.65,5.08,9.7]]
const same=(b,[x,z,w,d])=>abs(b.x-x)+abs(b.z-z)+abs(b.w-w)+abs(b.d-d)<.001

// Match the hipped ranges in exchange-exterior.js. The central lanterns and
// vents occupy the service deck. Leave the strip by the east return clear.
const hips=[
  [42,42.25,19.4,2.68],[26.25,42.12,12.1,3.63],[13.7,42.25,13,2.68],
  [5.4,42.25,3.6,2.22],[-17.2,42.25,9.4,2.71],[42,67.65,19.4,2.64],
  [19.7,67.85,25.2,3.52],[-16.95,67.65,9.9,2.62],
  [52.96,54.95,4.1,1.85,15.8,10.42],[-23.67,54.95,4.4,2.25,15.84,10.42]
]
function exchangeRoof(x,z){
  for(const [u,v,w,r,d=9.83,eave=10.46] of hips){
    const t=min((w/2-abs(u-x))/min(d*.45,w*.37),1-2*abs(v-z)/d)
    if(t>=0)return eave+t*r
  }
  if(z<47.1)return 10.44
  if(z>62.8)return 8.46
  return 8.4
}
function exchange(outside){
  const proxies=new Set((outside?.boxes||[]).filter(b=>exchangeBoxes.some(s=>same(b,s))))
  if(outside&&(!outside.block||proxies.size!==3))return
  const base=.18,top=8.4
  const doors=cityEntrances().filter(d=>d.label==='Börshuset')
  // An existing entrance is behind an attached glass winter garden. Carry
  // its slot through to the outside leaf, preserving the original anchor.
  for(const d of doors)if(d.lip>5)Object.assign(d,{reach:d.lip,height:2.86})
  const plant=[{x:29,z:54.8,w:32.08,d:8.84,h:2.85,angle:0},
    {x:-3,z:54.8,w:21.08,d:13.63,h:5.16,angle:0}]
  for(const z of [48.4,61.4]){
    for(const x of [47,44,11,8,-15,-17])plant.push({x,z,w:1,d:1,h:.89,angle:0})
    plant.push({x:11,z,w:6.36,d:2.6,h:1.425,angle:0})
  }
  // The old ranges are adjoining closed boxes. Remove only the internal
  // sides, stopping short of every outer face, the plinth and the roof.
  const voidAt=(l,t,r,d,h=7.16)=>({x:(l+r)/2,y:(base+h)/2,z:(t+d)/2,
    w:r-l,d:d-t,h:h-base,foot:base})
  return {ring:upper,holes:[],section:i=>i===0?ground:{ring:upper,holes:[]},
    label:'Börshuset',base,top,floors:2,roof:false,rise:5.69,roofY:exchangeRoof,plant,
    cap:[{ring:rect(45.1,47.23,51.36,62.64),holes:[]}],
    interiorCuts:[voidAt(-21.75,37.58,51.54,72.32),voidAt(-25.65,47.25,54.61,62.65,8.24),
      voidAt(51.34,62.95,56.74,72.35,3.37)],
    doors,proxies,shell:outside?.block}
}

// Each neighbour was built by shell-render.js. Only the matching small
// edge boxes are replaced. The museum keeps its original roof and entries.
function neighbour(q,outside){
  const row=neighbours.get(q.id)
  if(row===undefined)return
  const shell=outside?.block?.children.find(o=>o.userData.localFleet&&o.userData.entrances)
  if(!shell)return
  const ring=lots.neighbors[row].footprint
  const proxies=new Set(outside.boxes.filter(b=>b.w<=.341&&b.d<=.341&&b.h>6&&
    ring.some((a,i)=>along(b.x,b.z,a,ring[(i+1)%ring.length])<1e-8)))
  if(!proxies.size)return
  const top=proxies.values().next().value.h
  const doors=[]
  for(const [i,d] of shell.userData.entrances.entries()){
    if(d.label!=='Snapperupsgatan'||!ring.some((a,j)=>along(d.x,d.z,a,ring[(j+1)%ring.length])<.04))continue
    // Two older return faces were painted in reverse winding. Preserve
    // both stored anchors while projecting their hinges to the street side.
    const side=inside(ring,d.x+d.nx*.24,d.z+d.nz*.24)?-1:1
    doors.push({...d,nx:d.nx*side,nz:d.nz*side,slot:lots.scope.blockId+'.entry.'+i})
  }
  return {ring,holes:[],base:.061,top,floors:q.floors,label:'Snapperupsgatan',
    plant:[],roof:true,rise:0,shell,proxies,doors}
}

export function legacyBuilding(city,q,outside){
  const b=q.id===building?exchange(outside):neighbour(q,outside)
  if(!b)return
  const X=b.ring.map(v=>v[0]),Z=b.ring.map(v=>v[1])
  const l=min(...X)-3,r=max(...X)+3,t=min(...Z)-3,d=max(...Z)+3
  const fixed=(outside?.boxes||[]).filter(o=>!b.proxies.has(o)&&!o.vehicle&&
    o.x+o.w/2>=l&&o.x-o.w/2<=r&&o.z+o.d/2>=t&&o.z-o.d/2<=d)
  const clear=(x,z,y,r,top=y+1.74)=>!city.nav.solid(x,z,top,y+.13,r,q)&&
    !fixed.some(o=>!o.broken&&(!o.h||o.h>y+.12)&&abs(x-o.x)<o.w/2+r&&abs(z-o.z)<o.d/2+r)
  const accessible=p=>clear(p.x+p.nx*.72,p.z+p.nz*.72,b.base,.31)&&
    clear(p.x-p.nx*.83,p.z-p.nz*.83,b.base,.31)
  return {...b,id:'malmo:'+q.id,legacy:true,generic:true,damage:true,lift:true,kind:'stone',
    clear,accessible,active:()=>!q.covered&&(!outside||!!b.shell.parent)}
}
