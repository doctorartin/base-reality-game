// One validator in the Builder Kit, at upload and at publication.
// tools/creator/portable.mjs inlines only reviewed, pure game data and checks.
import {artworks,originalPlacement} from './public-art.js'
import {fixtureKind,fixtureKinds} from './fixtures.js'
import {lineReach} from '../play/line-range.js'
import {buildingOptions} from './construction.js'
import {windowRow} from './window-rows.js'
export {buildingSchedule} from './construction.js'
import {playPlan} from '../play/placement.js'
export const format='base-reality.place/1'
export const districtFormat='base-reality.place/2'
export const currentFormat='base-reality.place/3'
// Names, never numeric shader offsets, user programs, URLs or arbitrary glTF.
// These handles resolve against the installed game on every load.
export const finishes=['granite','pavement','road','lawn','tiles','stone','brick','concrete','stucco','office','tower','shop','roof','gravel','crystal','bond','pantile','copper','reflection','plaster','dressed','cobble','oxidized','lintel','oak','arch','retail','frame','sash','curtain','cast','marble']
export const styles=['stone','masonry','render','house','works','office','port','modern','seaside','garage','civic','timber']
export const surfaces=['pavement','lawn','gravel','cobble','granite','stone','concrete','tiles','road']
export const paving=['road','pavement','brick','cobble','granite','stone','gravel','concrete']
// Keep old roads and explicit choices. A narrow, car-free path through
// an already hardscaped pedestrian area inherits that area's paving.
export function laneFinish(pkg,i){
  const {street}=pkg
  if(i<0||street.version<2)return 'road'
  if(street.paving)return street.paving[i]
  return street.lanes[i][4]<3.8&&['cobble','stone','granite','pavement'].includes(street.ground)&&
    !pkg.objects.some(o=>o.mesh==='br/car@1')?street.ground:'road'
}
// The new exterior format reserves independent cost buckets. A native
// walker must never consume the geometry allowance for a landmark.
// Guard decompressed data and generated geometry independently. Most
// placements are tiny handles; indexed art can still use a full MiB.
export const maxBytes=1048576
export const legacyBytes=98304
// Metres above the local ground. Vertical extent doesn't buy more geometry,
// another parcel, extra floors inside a room, or a larger collision footprint.
export const maxExteriorHeight=10000
// Storeys actually drive interior generation. Use panels or meshes for a
// spire, lattice, antenna or mountain rather than manufacturing empty floors.
export const maxStoreys=320
export const streetLimits={
  area:{frontages:24,objects:180,parts:8200,triangles:168000,interactive:32,architecture:96000,furniture:20000,actors:4,vehicles:1,definitions:64,context:28000},
  extension:{frontages:12,objects:112,parts:4600,triangles:117000,interactive:23,architecture:70000,furniture:15000,actors:3,vehicles:1,definitions:48,context:0}
}
export const limits={
  area:{objects:150,parts:4096,triangles:74000,interactive:16},
  extension:{objects:92,parts:2240,triangles:58000,interactive:14},
  infill:{objects:12,parts:150,triangles:5800,interactive:4},
  interior:{objects:14,parts:200,triangles:8400,interactive:6}
}
// name: [width,depth,height,upper triangle budget,part count]. Dimensions are in metres.
// Each object has one rigid collision envelope. Animation is local to it.
export const prefabs={
  townhouse:[7.6,6.2,11.4,1980,156],warehouse:[10,7,6.7,1280,70],kiosk:[3.8,2.7,3.55,700,23],
  spruce:[2.12,2.12,5.5,440,5],linden:[3.24,3.24,5.36,990,8],lamp:[.62,.62,3.6,350,7],
  planter:[1.35,.76,.98,480,8],bench:[1.88,.75,.93,450,12],plinth:[.98,.98,1.18,196,4],
  lantern:[.67,.67,1.39,386,9],telescope:[1.1,1.1,1.44,680,6],postbox:[.74,.61,1.36,300,5],
  display:[1.35,.66,1.54,360,7],windmill:[1.62,1.62,2.08,460,12],keeper:[1,1,1.89,712,19]
}
export const motions=['touch','inspect','brush','drum']
export const effects=['light','chime','signal','unfold','turn','wave']
const colors=/^#[0-9a-f]{6}$/i
const own=(o,k)=>Object.hasOwn(o,k)
function check(ok,text,step){if(!ok)throw Object.assign(Error(text),{step})}
const rec=o=>!!o&&Object.getPrototypeOf(Object(o))===Object.prototype&&typeof o==='object'
function spec(o,required,allowed,name){
  check(rec(o),name+' must be a plain JSON object.')
  for(const k of Object.keys(o))check(required.includes(k)||allowed.includes(k),name+'.'+k.slice(0,32)+' is unsupported. Use only the fields in the kit.')
  for(const k of required)check(own(o,k),name+' is missing '+k+'.','package.missing')
}
const words=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n&&!/[<>{}\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(s)&&!/(?:https?:|javascript:|data:|www\.)/i.test(s)
const validId=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,29}$/.test(s)
const num=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b
const round=n=>+n.toFixed(5)
const sequence=a=>Array.isArray(a)&&a.every(n=>Number.isFinite(n))
// Optional street outline in local metres. The surrounding square is a
// computation envelope only. This file is also the standalone ZIP checker.
export function edgeDistance(ring,x,z){
  let inside=false,best=Infinity
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i],u=b[0]-a[0],v=b[1]-a[1],dx=x-a[0],dz=z-a[1]
    if((a[1]>z)!==(b[1]>z)&&dx<dz*u/v)inside=!inside
    const f=Math.max(0,Math.min(1,(dx*u+dz*v)/(u*u+v*v||1)))
    best=Math.min(best,(dx-f*u)**2+(dz-f*v)**2)
  }
  return (inside?1:-1)*Math.sqrt(best)
}
export const areaOf=ring=>ring.reduce((sum,[x,z],i)=>{
  const p=ring[(i+1)%ring.length]
  return sum+x*p[1]-z*p[0]
},0)/2
// Intersect a straight segment with the true boundary. A route may cross
// several disjoint intervals of a concave block even with both ends inside.
export function blockIntervals(ring,p,q){
  if(!ring)return [[p,q]]
  const [x,z]=p,u=q[0]-x,v=q[1]-z,L=u*u+v*v
  if(!L)return []
  const times=[0,1],add=t=>{if(t>0&&t<1)times.push(t)}
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1]
    const s=a[0]-x,t=a[1]-z,k=u*dz-v*dx
    if(Math.abs(k)<1e-8){
      if(Math.abs(s*v-t*u)<1e-7){add((s*u+t*v)/L);add(((s+dx)*u+(t+dz)*v)/L)}
    }else{
      const f=(s*v-t*u)/k
      if(f>=-1e-8&&f<=1+1e-8)add((s*dz-t*dx)/k)
    }
  }
  times.sort((a,b)=>a-b)
  const at=d=>[x+u*d,z+v*d],kept=[]
  let last=-1
  for(let i=1;i<times.length;i++){
    const a=times[i-1],b=times[i]
    if(b-a<1e-9||edgeDistance(ring,...at((a+b)/2))<-.00001)continue
    if(Math.abs(a-last)<1e-8)kept.at(-1)[1]=at(b)
    else kept.push([at(a),at(b)])
    last=b
  }
  return kept
}
const fits=(site,ring,pad=.001)=>{
  if(!site.outline)return true
  const edge=site.outline
  // Check both families of vertices, then every interval. This also
  // catches a thin unselected street corner running into a wide facade.
  for(let i=0;i<ring.length;i++){
    const p=ring[i],q=ring[(i+1)%ring.length]
    if(edgeDistance(edge,...p)<pad-1e-6)return false
    const u=q[0]-p[0],v=q[1]-p[1],len=u*u+v*v
    if(len<1e-12)continue
    for(const a of edge){
      const x=a[0]-p[0],z=a[1]-p[1]
      const f=Math.max(0,Math.min(1,(u*x+v*z)/len))
      if((x-u*f)**2+(z-v*f)**2<pad*pad-1e-8)return false
    }
    const parts=blockIntervals(edge,p,q)
    if(parts.length!==1||Math.hypot(parts[0][1][0]-parts[0][0][0],parts[0][1][1]-parts[0][0][1])<Math.sqrt(len)-1e-5)return false
  }
  return true
}
// Cache only the outside mask, never an obstacle or a reachability verdict.
const borders=new WeakMap()
function outlineMask(site,w,h,l,t,step){
  const ring=site.outline
  let mask=borders.get(ring)
  if(!mask){
    // Fill the same even-odd intervals as the obstacle painter, then
    // seal the 33 cm player inset. A large street shouldn't need a full
    // edge-distance scan for every cell of its square envelope.
    mask=new Uint8Array(w*h).fill(1)
    paintFootprint(mask,w,h,l,t,step,houseBox({ring},0),.33,true)
    borders.set(ring,mask)
  }
  return mask
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// Keep the cheap broad phase. A rotated street prop and a surveyed wall
// need the same real outline in the walking proof and in the game.
export function touches(a,x,z,e=0){
  if(a.broken||Math.abs(a.x-x)>=a.w/2+e||Math.abs(a.z-z)>=a.d/2+e)return false
  if(a.contactPads){
    const p=a.contactPads,q=x-p.x,k=z-p.z,u=q*p.c-k*p.s,v=q*p.s+k*p.c
    for(const b of p.pads){
      const dx=Math.abs(u-b.x),dz=Math.abs(v-b.z)
      if(dx>b.w+e||dz>b.d+e)continue
      if(b.round?dx*dx+dz*dz<=(b.w+e)**2:Math.max(0,dx-b.w)**2+Math.max(0,dz-b.d)**2<=e*e)return true
    }
    return false
  }
  if(!a.ring)return true
  let inside=false
  for(let j=0;j<= (a.holes?.length||0);j++){
   const loop=j?a.holes[j-1]:a.ring
   for(let i=0;i<loop.length;i++){
    const [u,v]=loop[i],[p,q]=loop[(i+1)%loop.length]
    const dx=p-u,dz=q-v
    if((v>z)!==(q>z)&&x<u+(z-v)*dx/dz)inside=!inside
    const f=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
    if((x-u-dx*f)**2+(z-v-dz*f)**2<=e*e)return true
   }
  }
  return inside
}
const on=touches
const quad=({x,z,w,d},c=1,s=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
  [x+(u*w*c+v*d*s)/2,z+(-u*w*s+v*d*c)/2])
const sideOf=([x,z],[u,v],[p,q])=>(u-x)*(q-z)-(p-x)*(v-z)
export function conflict(a,b,e=0){
  if(Math.abs(a.x-b.x)>=(a.w+b.w)/2+e||Math.abs(a.z-b.z)>=(a.d+b.d)/2+e)return false
  if(!a.ring&&!b.ring)return true
  const p=a.ring||quad(a),q=b.ring||quad(b)
  if(a.holes?.some(ring=>crossRing(ring,q,e))||b.holes?.some(ring=>crossRing(ring,p,e)))return true
  if(p.some(v=>on(b,...v,e))||q.some(v=>on(a,...v,e)))return true
  return p.some((x,i)=>{
    const y=p[(i+1)%p.length]
    return q.some((u,j)=>{
      const v=q[(j+1)%q.length]
      return sideOf(x,y,u)*sideOf(x,y,v)<0&&sideOf(u,v,x)*sideOf(u,v,y)<0
    })
  })
}
// Permit a real shared party wall *within this upload*. Its supporting
// line must separate the complete rings, even for a concave footprint.
// Never apply this exemption to an existing claim, the lane or a door.
export function partyWall(ring,i,other){
  const a=ring[i],b=ring[(i+1)%ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1])
  if(length<.5)return 0
  const along=([x,z])=>((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/length
  const side=p=>sideOf(a,b,p)/length,eps=.000001
  const inner=ring.find(p=>Math.abs(side(p))>eps)
  if(!inner)return 0
  const sign=Math.sign(side(inner))
  if(ring.some(p=>sign*side(p)<-eps)||other.some(p=>sign*side(p)>eps))return 0
  let shared=0
  for(let j=0;j<other.length;j++){
    const p=other[j],q=other[(j+1)%other.length]
    if(Math.abs(side(p))>eps||Math.abs(side(q))>eps)continue
    const u=along(p),v=along(q)
    shared+=Math.max(0,Math.min(length,Math.max(u,v))-Math.max(0,Math.min(u,v)))
  }
  return shared>=.5-eps?Math.min(1,shared/length):0
}
const rect=([l,t,r,b,id])=>({x:(l+r)/2,z:(t+b)/2,w:r-l,d:b-t,id})
export const jointLimits={offset:.16,angle:1.5,width:.1,level:.035}
// A small seam correction is restricted to package-owned approach vertices.
// The runtime draws from this exact corrected strip, never the incoming JSON.
export function strip(j){
  const at=d=>[j.x+j.dx*d,j.z+j.dz*d]
  const [x,z]=at(8)
  const h=j.width*.5/Math.abs(j.dz)
  return [[j.x-h,0],[j.x+h,0],[x+h,z],[x-h,z]]
}
// The clearance reserve extends 8 m normal to the boundary. On an oblique
// seam this is further than walking 8 m along its centreline.
export function continuation(j){
  const x=j.x-8*j.dx/j.dz
  return [x,-8]
}
// An entirely wet geographic unit has no bank for the mandatory dry
// arrival. Keep the existing water, berth and dry-walk proofs. The one
// permitted inset is a small, explicitly approximate floating landing.
// It cannot change the site outline or give control over a neighbour.
export function openWaterPatch(site){
  if(!['water','river'].includes(site.units?.terrain)||site.units.version!=='ug1'||!site.outline)return
  const [x,z]=site.spawn
  const d=edgeDistance(site.outline,x,z)
  const [a,b]=[[7.2,4.8],[5.3,3.8],[3.25,3]].find(([u,v])=>d>Math.hypot(u,v)+.6)||[]
  if(!a)return
  const landing=[[x-a,z-b],[x-a,z+b],[x+a,z+b],[x+a,z-b]]
  return {surface:'water',ring:site.outline,holes:[landing]}
}
export function waterBox(p,index){
  return {...houseBox(p,index),id:'water '+(index+1),h:.02}
}
function straight(links,site,allowRepair,repairs){
  check(Array.isArray(links)&&links.length===site.joins.length,'joins must include all '+site.joins.length+' fixed connections in site.json, in order.')
  return site.joins.map((j,i)=>{
    const a=links[i],name='joins['+i+'] · '+j.id
    spec(a,Object.keys(j),[],name)
    check(j.kind===a.kind&&j.id===a.id,name+' must be the original '+j.kind+'.')
    for(const k of ['x','z','dx','dz','width','level','grade']){
      check(Number.isFinite(a[k]),name+'.'+k+' must be a number.')
    }
    const offset=gap(a,j),w=Math.abs(a.width-j.width),y=Math.abs(a.level-j.level)
    const length=Math.hypot(a.dx,a.dz)
    const angle=Math.abs(Math.atan2(a.dx*j.dz-j.dx*a.dz,a.dx*j.dx+a.dz*j.dz))*180/Math.PI
    const dirty=offset||w||y||j.dx!==a.dx||j.dz!==a.dz||j.grade!==a.grade
    if(dirty){
      const what=['x','z','dx','dz','width','level','grade'].filter(k=>j[k]!==a[k]).map(k=>k+' '+round(a[k])+' → '+j[k]).join(', ')
      check(allowRepair&&offset<=jointLimits.offset+1e-8&&w<=jointLimits.width+1e-8&&y<=jointLimits.level+1e-8&&angle<=jointLimits.angle+1e-8&&Math.abs(length-1)<.001&&j.grade===a.grade,
        name+' cannot be joined. Set '+what+'. Keep the street, entrances and targets fixed.')
      repairs.push(name+' · '+what)
    }
    return {...j}
  })
}
function indexed(m,n){
  spec(m,['id','vertices','faces'],[],n)
  check(Array.isArray(m.vertices)&&num(m.vertices.length,3,1024)&&Array.isArray(m.faces)&&num(m.faces.length,1,1536),n+' requires 3–1024 XYZUV vertices and 1–1536 faces.')
  let w=0,d=0,h=0,base=Infinity
  const used=new Set()
  for(const v of m.vertices){
    check(sequence(v)&&v.length===5&&num(v[1],0,maxExteriorHeight)&&Math.abs(v[3])<=128&&Math.abs(v[4])<=128,n+' expects finite [x,y,z,u,v] with y from 0 to '+maxExteriorHeight+' m.')
    w=Math.max(w,Math.abs(v[0])*2);d=Math.max(d,Math.abs(v[2])*2)
    h=Math.max(h,v[1]);base=Math.min(base,v[1])
  }
  check(base<.025&&num(w,.18,22)&&num(d,.18,22)&&h>=.25,n+' must touch ground and fit a 22 × 22 m footprint with at least 0.25 m height.')
  for(const [i,f] of m.faces.entries()){
    const fault=n+'.faces['+i+']'
    check(Array.isArray(f)&&f.length===5&&finishes.includes(f[3])&&typeof f[4]==='string'&&colors.test(f[4]),fault+' needs [i,j,k,finish,#rrggbb].')
    const [a,b,c]=f.slice(0,3).map(j=>{
      check(Number.isInteger(j)&&num(j,0,m.vertices.length-1),fault+' references an invalid vertex.')
      used.add(j);return m.vertices[j]
    })
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2]
    check(Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)>.0001,fault+' has no usable area.')
  }
  check(used.size===m.vertices.length,n+' has unused vertices that could widen collision.')
  return [w,d,h,m.faces.length,Math.ceil(m.faces.length/3)]
}
function meshInfo(meshes,advanced,max=22){
  check(Array.isArray(meshes)&&meshes.length<=max,'Use up to '+max+' reusable mesh definitions.')
  const lookup=new Map()
  for(const [i,m] of meshes.entries()){
    const n='meshes['+i+']'
    const tri=advanced&&rec(m)&&own(m,'vertices')
    if(!tri)spec(m,['id','parts'],[],n)
    check(validId(m.id)&&!own(prefabs,m.id)&&!lookup.has(m.id),n+' needs a unique lowercase mesh ID.')
    if(tri){lookup.set(m.id,indexed(m,n));continue}
    check(Array.isArray(m.parts)&&m.parts.length>0&&m.parts.length<=56,n+' needs 1–56 parts.')
    let w=0,d=0,h=0,base=Infinity,tris=0
    for(const [j,p] of m.parts.entries()){
      const a=n+'.parts['+j+']'
      spec(p,['shape','center','size','color'],[],a)
      check(['box','drum','orb','gable'].includes(p.shape)&&typeof p.color==='string'&&colors.test(p.color),a+' needs a supported shape and #rrggbb color.')
      check(sequence(p.center)&&p.center.length===3&&sequence(p.size)&&p.size.length===3&&p.size.every((n,k)=>num(n,.035,k===1?maxExteriorHeight:32)),a+' needs finite XYZ center and solid XYZ size (minimum 0.035 m, maximum height '+maxExteriorHeight+' m).')
      const [x,y,z]=p.center,[sx,sy,sz]=p.size
      w=Math.max(w,Math.abs(x)*2+sx);d=Math.max(d,Math.abs(z)*2+sz);h=Math.max(h,y+sy/2)
      base=Math.min(base,y-sy/2)
      tris+=({box:12,drum:48,orb:144,gable:8})[p.shape]
    }
    check(base>=-.003&&base<.025&&num(w,.18,22)&&num(d,.18,22)&&num(h,.25,maxExteriorHeight),n+' must rest at y=0 inside a 22 × 22 m footprint, 0.25–'+maxExteriorHeight+' m tall.')
    lookup.set(m.id,[w,d,h,tris,m.parts.length])
  }
  return lookup
}
function action(a,n){
  spec(a,['label','effect','motion','result'],['leadsTo'],n)
  check(words(a.label,26)&&words(a.result,96),n+' needs a short verb and a payoff (26 / 96 characters, plain text).')
  check(motions.includes(a.motion)&&effects.includes(a.effect),n+' requires a supported motion and effect.')
  if(own(a,'leadsTo'))check(validId(a.leadsTo),n+'.leadsTo must reference another interactive object.')
}
// For a long concave frontage, avoid testing every edge at every
// interior grid point. A filled strip uses the same even-odd rule as
// touches(). Only candidate cells alongside each edge need distances.
export function paintFootprint(map,w,h,l,t,step,a,e,inset=false){
  if(a.broken)return
  const dx=a.w/2+e,dz=a.d/2+e
  let i0=Math.max(0,Math.floor((a.x-dx-l)/step)),end=Math.min(w,Math.ceil((a.x+dx-l)/step)+1)
  while(i0<end&&Math.abs(a.x-(l+step*i0))>=dx)++i0
  while(end>i0&&Math.abs(a.x-(l+step*(end-1)))>=dx)--end
  if(i0>=end)return
  const edges=[],cuts=[],seal=[]
  for(const loop of [a.ring,...a.holes||[]]){
    for(const [k,[u,v]] of loop.entries()){
      const [p,q]=loop[(k+1)%loop.length],x=p-u,z=q-v
      edges.push({u,v,q,x,z,min:Math.min(v,q)-e,max:Math.max(v,q)+e,m:x*x+z*z||1})
    }
  }
  const low=Math.max(0,Math.floor((a.z-dz-t)/step)),stop=Math.min(h,Math.ceil((a.z+dz-t)/step)+1)
  for(let j=low;j<stop;j++){
    const Z=t+j*step,base=j*w
    if(Math.abs(a.z-Z)>=dz)continue
    cuts.length=seal.length=0
    for(const s of edges){
      if(Z<s.min-1e-8||Z>s.max+1e-8)continue
      const {x,z,u,v,q,m}=s
      if((v>Z)!==(q>Z))cuts.push(u+(Z-v)*x/z)
      const u1=z?u+Math.max(0,Math.min(1,(Z-v-e)/z))*x:u
      const u2=z?u+Math.max(0,Math.min(1,(Z-v+e)/z))*x:u+x
      const first=Math.max(i0,Math.floor((Math.min(u1,u2)-e-l)/step))
      const last=Math.min(end-1,Math.ceil((Math.max(u1,u2)+e-l)/step))
      for(let i=first;i<=last;i++){
        const X=l+i*step
        const f=Math.max(0,Math.min(1,((X-u)*x+(Z-v)*z)/m))
        const sq=(X-u-x*f)**2+(Z-v-z*f)**2
        if(inset){if(sq<e*e)seal.push(base+i)}
        else if(sq<=e*e)map[base+i]=1
      }
    }
    cuts.sort((x,z)=>x-z)
    for(let k=1;k<cuts.length;k+=2){
      const start=Math.max(i0,Math.ceil((cuts[k-1]-l)/step)),until=Math.min(end,Math.ceil((cuts[k]-l)/step))
      if(start<until)map.fill(inset?0:1,base+start,base+until)
    }
    if(inset)for(const index of seal)map[index]=1
  }
}
// Paint conservative Minkowski-expanded obstacles, flood-fill the actual
// walking component and require a reachable contact on each object. Check
// each external join and room circulation independently of the starting pose.
function walk(site,blockers,active,scan,trial,inspectEdge){
  let [l,t,r,b]=site.bounds
  const step=r-l<10?.17:.32
  const landing=site.units&&blockers.find(a=>a.id?.startsWith('water ')&&a.holes)?.holes[0]
  if(landing){
    // Only the interior landing is dry. Keep the normal sample spacing,
    // start, collision radius, flood, connected contacts and area ratio.
    const {x,z,w,d}=houseBox({ring:landing},0)
    l=x-w/2-2;t=z-d/2-2;r=x+w/2+2;b=z+d/2+2
  }else if(site.outline&&r-l>120){
    // Crop the work buffer only. The sample grid stays anchored to the
    // original frame and has a full blocked border on each cropped side.
    const {x,z,w,d}=houseBox({ring:site.outline},0)
    r=Math.min(r,l+step*(Math.ceil((x+w/2-l)/step)+2))
    b=Math.min(b,t+step*(Math.ceil((z+d/2-t)/step)+2))
    l+=step*Math.max(0,Math.floor((x-w/2-l)/step)-2)
    t+=step*Math.max(0,Math.floor((z-d/2-t)/step)-2)
  }
  const w=Math.ceil((r-l)/step)+1,h=Math.ceil((b-t)/step)+1
  const ix=x=>Math.round((x-l)/step),iz=z=>Math.round((z-t)/step)
  const X=i=>l+i*step,Z=j=>t+j*step
  const [x,z]=site.spawn
  // Only while assembling a single starter. The wall set stays fixed
  // while trying many doors and roofs. Test each target afresh against
  // the reachable cells. Never reuse that grid for changed geometry.
  const key=trial&&JSON.stringify([l,t,r,b,step,x,z,scan,blockers.map(q=>[q.x,q.z,q.w,q.d,q.ring,q.holes])])
  const {map,count}=trial&&trial.key===key?trial:flood()
  function flood(){
    const map=site.outline?outlineMask(landing?{outline:landing}:site,w,h,l,t,step).slice():new Uint8Array(w*h),queue=new Int32Array(w*h)
    const paint=(x,z,u,v)=>{
      const end=Math.min(w,Math.floor((u-l)/step)+1),start=Math.max(0,Math.ceil((x-l)/step))
      for(let j=Math.max(0,Math.ceil((z-t)/step));j<=Math.min(h-1,Math.floor((v-t)/step));j++)
        map.fill(1,j*w+start,j*w+end)
    }
    for(const a of blockers){
      const hw=a.w/2+.34,hd=a.d/2+.34
      if(!a.ring)paint(a.x-hw,a.z-hd,a.x+hw,a.z+hd)
      else if(scan)paintFootprint(map,w,h,l,t,step,a,.34)
      else for(let j=Math.max(0,iz(a.z-hd));j<=Math.min(h-1,iz(a.z+hd));j++)
        for(let i=Math.max(0,ix(a.x-hw));i<=Math.min(w-1,ix(a.x+hw));i++)
          if(on(a,X(i),Z(j),.34))map[j*w+i]=1
    }
    paint(l,t,r+step,t+.31);paint(l,b-.31,r+step,b+step)
    paint(l,t,l+.31,b+step);paint(r-.31,t,r+step,b+step)
    const start=iz(z)*w+ix(x)
    check(!map[start]&&!blockers.some(a=>on(a,x,z,.45)),'The arrival at ['+x+', '+z+'] is obstructed. Clear 0.55 m around it.')
    map[start]=2;queue[0]=start
    let count=1
    for(let i=0;i<count;i++){
      const p=queue[i]
      if(map[p-1]===0){map[p-1]=2;queue[count++]=p-1}
      if(map[p+1]===0){map[p+1]=2;queue[count++]=p+1}
      if(map[p-w]===0){map[p-w]=2;queue[count++]=p-w}
      if(map[p+w]===0){map[p+w]=2;queue[count++]=p+w}
    }
    if(trial)Object.assign(trial,{key,map,count})
    return {map,count}
  }
  const near=(x,z,radius,except)=>{
    for(let v=Math.max(0,iz(z-radius));v<=Math.min(h-1,iz(z+radius));v++)
      for(let u=Math.max(0,ix(x-radius));u<=Math.min(w-1,ix(x+radius));u++){
        if(map[v*w+u]!==2)continue
        const dx=X(u)-x,dz=Z(v)-z
        if(dx*dx+dz*dz>radius*radius)continue
        if(!except||!blockers.some(a=>a!==except&&
          [.2,.4,.6,.8].some(s=>on(a,x+s*dx,z+s*dz,.065))))return true
      }
    return false
  }
  for(const a of active){
    if(near(a.x,a.z,a.door?.38:1.96,a))continue
    if(a.automatic){a.automatic.unreachable=true;continue}
    check(false,'No clear path to '+a.id+' at ['+a.x+', '+a.z+']. Leave a 1.1 m aisle and a usable side.')
  }
  for(const j of site.joins)check(near(j.x+j.dx*.82/Math.abs(j.dz),-.82,.4),'No path to '+j.id+' at the city edge. Open the full approach.')
  if(site.entry)for(const [x,z] of [[0,2.22],[-1.33,-.1],[1.33,-.47]])check(near(x,z,.4),'Leave a clear route to the door, stairs and lift.')
  check(count*step*step>(landing?areaOf(landing):site.outline?areaOf(site.outline):(r-l)*(b-t))*.18,'Too little connected walking space. Open the main route.')
  // A city transition must be in the actual connected walking component.
  // Expose only this short-lived point query, never the mask itself.
  if(inspectEdge)inspectEdge(([x,z])=>near(x,z,1.05)&&!blockers.some(a=>on(a,x,z,.71)))
  return +((count*step*step).toFixed(1))
}
// Optional street/1 recipe. IDs outside the author mesh namespace resolve
// only to installed geometry. Dimensions, verbs and rigging are first-party.
export const streetAssets={
  'br/car@1':[4.54,1.98,1.65,12600,170,'Drive'],
  'br/panel@1':[2.24,.32,2.03,550,30,'Paint graffiti','Clean'],
  'br/crate@1':[.96,.84,.89,560,35,'Break crate'],
  'br/hedge@1':[2.72,.86,1.34,350,10],
  'br/lamp@1':[.48,.48,5.1,300,12],
  'br/tree@1':[.66,.66,7.1,1750,42]
}
export const livingAssets={
  'br/walker@1':[.62,.62,1.94,11000,85,'Interact'],
  'br/fountain@1':[3.52,3.52,1.76,1400,90],
  'br/bench@1':[2.05,.78,1.01,590,32,'Break bench'],
  'br/bin@1':[.62,.63,1.12,460,29,'Kick bin']
}
// Prior versions keep their exact prop identities, costs and verbs. The
// active kinds below bind to propPlay, including contextual availability.
export const cityProps={
  'br/produce@1':[2.18,.98,1.29,900,96,'Pick fruit'],
  'br/signal@1':[.32,.32,5.83,440,38,'Swing','Slam'],
  'br/shelter@1':[4.24,1.12,3.38,1450,95,'Sit'],
  'br/umbrella@1':[.54,.54,2.77,248,20,'Fold umbrella'],
  'br/fence@1':[2.6,.18,1.08,390,32,'Clean','Tag'],
  'br/bench@2':[2,.55,.95,240,11,'Sit','Break bench'],
  'br/lamp@2':[.23,.23,5.1,300,12,'Swing','Slam'],
  'br/tree@2':[.48,.48,7.1,1800,42,'Pick fruit','Take branch'],
  'br/sign@1':[.19,.19,2.1,240,14,'Swing','Tag'],
  'br/directory@1':[.76,.19,2.1,240,14,'Show on map','Set destination'],
  'br/bollard@1':[.32,.32,.56,140,4,'Sit','Slam'],
  'br/glass@1':[1.56,.09,2.18,54,4,'Polish','Break glass']
}
export const districts={...streetAssets,...livingAssets}
export const installed={...districts,...cityProps,...artworks}
// Whole blocks have more individually addressed fronts and short street
// segments. Retain the same total mesh, actor, memory and triangle limits.
export const blockBudget=Object.freeze({...streetLimits.area,frontages:64,segments:64})
export const budgetsFor=(site,format)=>format===currentFormat?(site.outline?blockBudget:streetLimits[site.kind]):limits[site.kind]
export function capabilities(format){
  const catalog=format===currentFormat?installed:format===districtFormat?districts:streetAssets
  return Object.fromEntries(Object.entries(catalog).map(([id,[width,depth,height,triangles,parts,primary,alternate]])=>[id,{
    size:[width,depth,height],triangles,parts,mode:primary?'native':'scenery',primary:primary||null,alternate:alternate||null,
    clearance:primary==='Swing'?'Keep a 1 m circle clear for a full turn.':id==='br/umbrella@1'?'Leave 1.24 m of clear canopy space around the pole.':
      id==='br/shelter@1'?'Align +Z to the pavement. Leave a clear approach to the bench and room for the overhanging canopy.':id==='br/bench@2'?'Keep the front (+Z before rotation) clear for sitting.':null,
    condition:own(artworks,id)?'Site-specific public art. Only at the exact placement in references.json. Never place elsewhere.':alternate==='Slam'?'Alternate only with an eligible bystander nearby.':id==='br/walker@1'?'Native context and player state determine actions.':id==='br/directory@1'?'Requires door:[building ID, entrance index]. Places a local marker or walking line to the doorway. Use again to cancel.':null
  }]))
}
export function streetBox(o){
  const [u,v,h]=installed[o.mesh],yaw=o.turn*Math.PI/180
  const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
  return {id:o.id,x:o.x,z:o.z,w:u*c+v*s,d:u*s+v*c,h,ring:quad({...o,w:u,d:v},Math.cos(yaw),Math.sin(yaw))}
}
export function houseBox({ring,levels=1,height,rise=0,holes},index){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  const l=Math.min(...xs),t=Math.min(...zs),r=Math.max(...xs),b=Math.max(...zs)
  return {id:'house '+(index+1),x:(l+r)/2,z:(t+b)/2,w:r-l,d:b-t,
    h:height?height+rise:levels>18?3.65+3.15*(levels-1)+rise:7.8+3*(levels-1),ring,...(holes?{holes}:{})}
}
// Edge numbers follow the submitted ring in either winding. The same
// outward normal defines the visible door and checked walkable approach.
export function threshold(ring,[edge,t]){
  const [a,b]=ring[edge],[u,v]=ring[(edge+1)%ring.length]
  const area=ring.reduce((s,[x,z],i)=>{const [p,q]=ring[(i+1)%ring.length];return s+x*q-z*p},0)
  const length=Math.hypot(u-a,v-b),k=Math.sign(area)/length
  const nx=(v-b)*k,nz=(a-u)*k,x=a+t*(u-a),z=b+t*(v-b)
  return {x,z,nx,nz,length,angle:Math.atan2(nx,nz)}
}
// Adapt the visible opening and the target together. Only new glazed
// shells get paired leaves. Keep the hardware inside the bay, respecting
// corners and other door slots regardless of ring winding.
export function glazedWidth(home,p){
  if(home.skin!=='glass'&&home.skin!=='curtain')return 0
  const {x,z,length}=threshold(home.ring,p)
  let span=Math.min(3.18,2*length*Math.min(p[1],1-p[1])-.37)
  for(const other of home.doors||[]){
    if(other[0]===p[0]&&other[1]===p[1])continue
    const a=threshold(home.ring,other)
    span=Math.min(span,Math.hypot(a.x-x,a.z-z)-.36)
  }
  return Math.max(1.28,span)
}
// A local room is part of the street return, never a second claim. The
// game alone supplies the door slot, location, attribution and room frame.
// Keep this module self-contained: it is also the ZIP's contract.mjs.
export const occupancyVersion=1,maxLocalRooms=4
// Native play rules, exported for authors to read. These are never fields
// supplied by a package. Keep the v1 validator and old uploads intact.
export const surfaceRules=Object.freeze({
  walls:'shared',windows:'shared',entranceRequired:false,
  contacts:Object.freeze(['strike','gun','pulse','vehicle']),
  response:Object.freeze({glass:'whole pane for direct shots, partial for blasts',masonry:'broken edges and rubble',
    pulse:'irregular blast through intersecting surfaces',vehicle:'low and wide at contact'}),
  generated:Object.freeze({upperFloors:'shared',roofs:'shared',ground:'protected',
    access:'stairs and lift to top occupied floor, final steps through roof hatch where fitted. In the lift tap for roof, double tap to choose floor. Game supplies hatch rifle and running climbs on supported ledges'}),
  passage:'clear ground-floor breaches and open upper slabs',unavailable:'visual openings only',
  grapple:Object.freeze({metres:lineReach,from:'current landing',targets:['accessible breach','supported balcony','clear roof']}),
  persistence:'current life',legacyDamageFlag:'door leaves only'
})
export const localDoorSlot=(site,i,k)=>'place.'+i+'.'+k+'.'+site.mark.join('.')
export function roomEnvelope(){
  return {bounds:[-4,-3,4,3],spawn:[0,.42,0],
    reserve:[[-1.02,-.75,1.02,3,'entry aisle'],[-2.41,-3,-.25,-.40,'stairs'],
      [.05,-3,2.66,-1.84,'lift'],[-1.81,-2.16,1.89,-.34,'landing']]}
}
export function localRoom(site,pkg,i,{entrance,meshes,objects}){
  const key=localDoorSlot(site,i,entrance),selection={kind:'interior',key}
  const {pin,name,detail,credit}=pkg
  return {
    site:{...selection,selection,pin,entry:{slot:key},joins:[],game:[[0,0],[1,0],[0,1]],...roomEnvelope()},
    pkg:{format:districtFormat,selection,pin,name,detail,credit,joins:[],meshes,objects}
  }
}
// Window runs use ring edge numbers, including a reversed ring. Share
// the exact door exclusions and balcony count with the scene generator.
function checkConstruction(h,n,levels,point,extension,site,projected){
  const c=h.construction,key=n+'.construction',v=buildingOptions
  spec(c,['version'],['description','deformation','thickness','windows'],key)
  check(c.version===v.version,key+' needs version '+v.version+'.')
  check(!own(c,'description')||words(c.description,v.descriptionLength),key+' needs a short, plain building description.')
  check(!own(c,'deformation')||v.deformation.includes(c.deformation),key+' needs an installed breakage material.')
  check(!own(c,'thickness')||num(c.thickness,v.thickness.min,v.thickness.max),key+' thickness must be 0.12–0.30 m.')
  if(!own(c,'windows'))return {parts:0,triangles:0}
  const rows=c.windows,limits=v.rows
  check(Array.isArray(rows)&&num(rows.length,1,v.maxRows),key+' needs 1–64 window rows, or omit windows for native defaults.')
  const storey=(h.height??3.65+(levels-1)*3.15)/levels
  const used=new Set()
  let parts=0,triangles=0,panes=0
  for(const [j,row] of rows.entries()){
    const at=key+'.windows['+j+']'
    const solid=row?.pattern==='solid'
    spec(row,['edge','from','to','pattern',...(solid?[]:['count','width','height','sill'])],solid?[]:['balconies'],at)
    const {edge,from,to,pattern,count,width,height,sill,balconies='none'}=row
    check(v.patterns.includes(pattern)&&Number.isInteger(edge)&&num(edge,0,h.ring.length-1),
      at+' needs a valid outer ring edge and window pattern.')
    check(Number.isInteger(from)&&Number.isInteger(to)&&num(from,0,levels-1)&&num(to,from,levels-1),
      at+' uses inclusive floor numbers, starting at ground floor 0.')
    const {length}=threshold(h.ring,[edge,0])
    if(!solid){
      check(Number.isInteger(count)&&num(count,1,limits.maxBays)&&num(width,...limits.width)&&num(height,...limits.height)&&
        num(sill,limits.minSill,storey-height-limits.headClearance+1e-6),
        at+' needs 1–24 bays, a 0.45–3.4 m width, a 0.65–4.9 m height, at least 0.16 m sill and 0.28 m head trim.')
      check(length/count>=width+(pattern==='arch'?limits.archTrim:limits.trim)-1e-6&&
        (pattern!=='arch'||height>=limits.archRise*width+limits.archHead),
        at+' windows or arches overlap. Reduce the count or width.')
      check(v.balconies.includes(balconies)&&(balconies==='none'||from>=limits.firstBalconyFloor&&length/count>=limits.minBalconyBay),
        at+' balconies must start above ground with at least 1.2 m per bay.')
    }
    for(let k=from;k<=to;k++){
      const id=edge+'.'+k
      check(!used.has(id),at+' overlaps another window row at floor '+k+'.')
      used.add(id)
      const lights=windowRow(h,edge,k).panes
      panes+=lights.length
      check(panes<=limits.maxPanes,key+' exceeds 384 detailed panes. Use shared finishes for the rest.')
      let rail=0
      for(const q of lights)if(q.balcony){
        rail++
        // One footprint per stack. Include the rail, and test the entire
        // rectangle so a re-entrant corner cannot hide between its vertices.
        if(k!==from)continue
        const d=threshold(h.ring,[edge,q.u/length]),half=Math.min(length/count-.2,width+.54)/2+.026
        const ring=[[-half,.025],[half,.025],[half,1.01],[-half,1.01]].map(([u,v])=>
          [d.x+v*d.nx+u*d.nz,d.z+v*d.nz-u*d.nx])
        const deck=houseBox({ring},0)
        check(ring.every(p=>point(p,.05)&&(!extension||p[1]< -8.45))&&fits(site,ring,.05)&&
          !site.reserve.some(r=>conflict(rect(r),deck,.05))&&!conflict(houseBox(h,0),deck,.01),
          at+' projects beyond the buildable edge, into a reserve or into its wing. Remove that balcony.')
        projected.push({deck,owner:h.ring,at,low:from*storey-.15})
      }
      // A detailed row replaces existing front bays. Only charge above
      // the native allowance already included in the architecture budget.
      const native=!h.skin&&(!h.front||h.front.includes(edge))?length:0
      const cost=lights.length*(pattern==='arch'?22:9)+rail*18
      parts+=Math.ceil(Math.max(0,2+cost-native*1.8))
      triangles+=Math.ceil(Math.max(0,4+2*cost+rail*50-native*37))
    }
  }
  return {parts,triangles}
}

function checkOccupancy(pkg,site){
  let count=0
  for(const [i,h] of pkg.street.houses.entries()){
    if(!own(h,'occupancy'))continue
    const n='street.houses['+i+'].occupancy',o=h.occupancy
    spec(o,['version'],['lift','roof','damage','rooms'],n)
    check(o.version===occupancyVersion,n+' needs version '+occupancyVersion+'.')
    const doors=h.doors?.length||(h.entry?1:0)
    check(h.id&&doors,n+' needs a stable house or wing id and an existing entry or doors.')
    for(const k of ['lift','roof','damage'])check(!own(o,k)||typeof o[k]==='boolean',n+'.'+k+' must be true or false.')
    check(!o.roof||h.roof==='flat',n+' cannot open a pitched roof.')
    check(o.roof!==false||!h.terrace,n+' cannot close a walkable terrace.')
    check(!o.lift||h.levels>1||h.roof==='flat'&&o.roof!==false,n+' needs an upper destination for a lift.')
    if(!own(o,'rooms'))continue
    const used=new Set()
    check(Array.isArray(o.rooms)&&o.rooms.length&&o.rooms.length+count<=maxLocalRooms,
      n+' needs at least one authored room. Use at most '+maxLocalRooms+' per street.')
    for(const [j,room] of o.rooms.entries()){
      const label=n+'.rooms['+j+']'
      spec(room,['entrance','meshes','objects'],[],label)
      check(Number.isInteger(room.entrance)&&num(room.entrance,0,doors-1)&&!used.has(room.entrance),
        label+' needs a distinct entrance index on this house, starting at 0.')
      used.add(room.entrance);count++
      // Exactly one level of nesting. The synthesized interior cannot
      // contain a street, another override, arbitrary geometry or a URL.
      const nested=localRoom(site,pkg,i,room)
      try{checkPackage(nested.pkg,nested.site,false)}
      catch(error){throw Error(label+' · '+error.message)}
    }
  }
}
// Preserve the normal south arrival whenever it reaches this street.
// Otherwise start just inside the western/southern end of its first lane.
// The uploader cannot set a spawn, move a pin, or move an existing door.
export function approach(site,[x,z,u,v,w]){
  const [a,b]=site.spawn,L=Math.hypot(u-x,v-z),dx=(u-x)/L,dz=(v-z)/L
  const along=dx*(a-x)+dz*(b-z)
  if(L<13||along>=0&&along<=L&&Math.abs(dx*(b-z)-dz*(a-x))<=w/2+1.85)return site.spawn
  const f=Math.abs(dz)>=Math.abs(dx)?dz<0:dx>0
  const c=f?dx:-dx,s=f?-dz:dz
  const [l,t,r,h]=site.bounds
  for(const offset of [w/2-.55,.0,.55-w/2]){
    const p=(f?x:u)+3.32*c+offset*s,q=(f?z:v)-3.32*s+offset*c
    if(p>l+1.01&&p<r-1.01&&q>t+1.01&&q<h-1.01&&(!site.outline||edgeDistance(site.outline,p,q)>1.01))return [round(p),round(q),Math.atan2(-c,s)]
  }
  return site.spawn
}
export function laneBox([x,z,u,v,w]){
  const d=Math.hypot(u-x,v-z),a={x:(x+u)/2,z:(z+v)/2,w:Math.abs(x-u)+w,d:Math.abs(z-v)+w}
  return {...a,ring:quad({...a,w:d,d:w},(u-x)/d,(z-v)/d)}
}
// Reused by the offline packer for the inert outer street. Identical
// shape checks apply to the importer and to every roof it triangulates.
function dimensions(ring,n,ground=false,large=false,backdrop=false,perimeter=780){
  const cross=([x,z],[u,v],[a,b])=>(u-x)*(b-z)-(v-z)*(a-x)
  const a=houseBox({ring},0)
  let sum=0,length=0
  for(let j=0;j<ring.length;j++){
    const p=ring[j],q=ring[(j+1)%ring.length]
    const d=Math.hypot(p[0]-q[0],p[1]-q[1])
    check(d>=.5,n+' has a short edge at '+j+'.')
    sum+=cross([0,0],p,q);length+=d
    for(let k=j+1;k<ring.length;k++){
      if(k===j+1||j===0&&k===ring.length-1)continue
      const u=ring[k],v=ring[(k+1)%ring.length]
      const apart=[0,1].some(i=>Math.max(p[i],q[i])<Math.min(u[i],v[i])||Math.max(u[i],v[i])<Math.min(p[i],q[i]))
      check(apart||cross(p,q,u)*cross(p,q,v)>0||cross(u,v,p)*cross(u,v,q)>0,n+' has crossing edges '+j+' and '+k+'.')
    }
  }
  if(backdrop)check(Math.abs(sum)>=.5&&length<=4600,n+' needs a simple background ring.')
  else if(large)check(Math.abs(sum)>=8&&length<=perimeter,n+' needs a simple outline of at least 4 m² and no more than '+perimeter+' m around.')
  else if(ground)check(Math.abs(sum)>=1&&length<=500,n+' needs a simple ground polygon of at least 0.5 m², up to 500 m around.')
  else check(Math.abs(sum)>=8&&length<=110&&Math.max(a.w,a.d)<=39,n+' needs a simple house footprint, 4 m² or larger, up to 39 m wide and 110 m around.')
  return length
}
// Optional visual supplement. It never grants a wider claim, gives a
// background object an action, or carries URLs, materials or shaders.
export const backdropKinds=['roof','street','water','park','field','square','canal']
export function backdropCost(item){
  const n=item.ring.length+(item.holes||[]).reduce((s,r)=>s+r.length,0)
  return item.kind==='roof'?n*6+64:n*3+12
}
export function checkSupplement(features){
  check(Array.isArray(features)&&features.length<=220,'Use up to 220 context shapes.')
  const names=new Set()
  let cost=0,points=0
  for(const [i,row] of features.entries()){
    const n='street.context.features['+i+']'
    spec(row,['id','kind','ring'],['height','holes','finish'],n)
    check(validId(row.id)&&!names.has(row.id),n+' needs a unique context ID.')
    names.add(row.id)
    check(backdropKinds.includes(row.kind),n+' unsupported background shape.')
    const valid=p=>sequence(p)&&p.length===2&&Math.max(...p.map(Math.abs))<=560
    check(Array.isArray(row.ring)&&num(row.ring.length,3,96)&&row.ring.every(valid),n+' needs 3–96 points within 560 m of the pin.')
    dimensions(row.ring,n,false,false,true)
    if(own(row,'height'))check(row.kind==='roof'&&num(row.height,2.4,maxExteriorHeight),n+' needs a roof mass between 2.4 and '+maxExteriorHeight+' m.')
    if(own(row,'finish'))check(row.kind==='roof'?['stone','bond','office','cast','curtain','brick','stucco','concrete'].includes(row.finish):
      row.kind==='street'&&paving.includes(row.finish),n+' needs an installed surface.')
    points+=row.ring.length+checkCourts(row,n,valid)
    cost+=backdropCost(row)
    check(points<=2400&&cost<=24500,'Background supplement too dense. Simplify far silhouettes, keep major edges.')
  }
  return cost
}
export function checkBackdrop(context,h,modern=false,v3=false){
  spec(context,['roads','roofs'],v3?['heights','features']:modern?['heights']:[],'street.context')
  if(own(context,'features'))checkSupplement(context.features)
  const {roads,roofs}=context,limit=h+78
  const point=p=>sequence(p)&&p.length===2&&Math.max(...p.map(Math.abs))<=limit
  const outside=(ring,gap)=>[0,1].some(i=>[-1,1].some(sign=>ring.every(q=>sign*q[i]>=h+gap)))
  check(Array.isArray(roads)&&roads.length<=16&&Array.isArray(roofs)&&roofs.length<=28,'Use at most 16 background road segments and 28 roof outlines.')
  let span=0
  for(const [i,r] of roads.entries()){
    check(sequence(r)&&r.length===5&&num(r[4],3,11)&&[r.slice(0,2),r.slice(2,4)].every(point)&&outside([r,r.slice(2)],0),
      'street.context.roads['+i+'] must be a short continuation outside this claim.')
    const d=Math.hypot(r[2]-r[0],r[3]-r[1])
    check(d>=2&&d<=135,'Background road lengths must be 2–135 metres.')
    span+=d
  }
  check(span<=640,'Keep at most 640 m of non-playable roads.')
  for(const [i,q] of roofs.entries()){
    const n='street.context.roofs['+i+']'
    check(Array.isArray(q)&&num(q.length,3,12)&&q.every(point)&&outside(q,1.5),n+' must be an outside ring of 3–12 points.')
    dimensions(q,n)
  }
  if(own(context,'heights'))check(Array.isArray(context.heights)&&context.heights.length===roofs.length&&
    context.heights.every(v=>v===null||num(v,2.4,maxExteriorHeight)),'Use one height hint in metres (2.4–'+maxExteriorHeight+') or null per outside ring.')
}
// Public, deterministic support model. The same planes generate the roof
// mesh, check the landing and carry the player. There is no inferred link
// from a decorative overlap, or from mere contact at a single corner.
export const terraceFinishes=['roof','lawn','tiles','granite','gravel','stone','copper','pavement','plaster','concrete']
const crossRing=(p,q,e)=>p.some(([x,z],i)=>{
  const [u,v]=p[(i+1)%p.length]
  return q.some(([a,b],j)=>{
    const [c,d]=q[(j+1)%q.length]
    if(Math.max(x,u)+e<Math.min(a,c)||Math.max(a,c)+e<Math.min(x,u)||Math.max(z,v)+e<Math.min(b,d)||Math.max(b,d)+e<Math.min(z,v))return false
    const dist=(x,z,u,v,a,b)=>{
      const dx=u-x,dz=v-z
      const t=Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz||1)))
      return (x+t*dx-a)**2+(z+t*dz-b)**2
    }
    return ((u-x)*(b-z)-(v-z)*(a-x))*((u-x)*(d-z)-(v-z)*(c-x))<=0&&
      ((c-a)*(z-b)-(d-b)*(x-a))*((c-a)*(v-b)-(d-b)*(u-a))<=0||
      Math.min(dist(x,z,u,v,a,b),dist(x,z,u,v,c,d),dist(a,b,c,d,x,z),dist(a,b,c,d,u,v))<e*e
  })
})
function checkCourts(o,name,point){
  const outer=houseBox({ring:o.ring},0),prior=[]
  if(!own(o,'holes'))return 0
  check(Array.isArray(o.holes)&&o.holes.length<=6,name+' needs up to 6 courtyard or shaft outlines.')
  let points=0
  for(const [i,ring] of o.holes.entries()){
    const n=name+'.holes['+i+']'
    check(Array.isArray(ring)&&num(ring.length,3,32)&&ring.every(p=>point(p,.11)),n+' needs 3–32 footprint points.')
    dimensions(ring,n,true)
    check(on(outer,...ring[0])&&!crossRing(outer.ring,ring,.25),n+' must lie entirely inside the outer ring, at least 0.25 m from it.')
    const shape=houseBox({ring},0)
    check(prior.every(p=>!conflict(shape,p,.25)),n+' must be separate from other holes.')
    prior.push(shape);points+=ring.length
  }
  return points
}
export function deckHeight(node,x,z){
  const [u,v]=node.ring[0],g=node.grade
  return g?node.level+(x-u)*g[0]+(z-v)*g[1]:node.level
}
// Common line segment with usable room on opposite sides, not coinciding
// outlines that cover the same ground. Height must agree along the seam.
function joinsDeck(a,b){
  const gates=[]
  for(const [j,p] of a.ring.entries()){
    const q=a.ring[(j+1)%a.ring.length],d=Math.hypot(q[0]-p[0],q[1]-p[1])
    const dx=(q[0]-p[0])/d,dz=(q[1]-p[1])/d
    for(const [k,r] of b.ring.entries()){
      const s=b.ring[(k+1)%b.ring.length]
      if(Math.abs(sideOf(p,q,r))>d*.00001||Math.abs(sideOf(p,q,s))>d*.00001)continue
      const along=([x,z])=>(x-p[0])*dx+(z-p[1])*dz
      const l=Math.max(0,Math.min(along(r),along(s))),u=Math.min(d,Math.max(along(r),along(s)))
      if(u-l<1.38)continue
      const at=t=>[p[0]+dx*t,p[1]+dz*t]
      if([l,u].some(t=>Math.abs(deckHeight(a,...at(t))-deckHeight(b,...at(t)))>.055))continue
      const [x,z]=at((l+u)/2)
      const normal=(d)=>[x-d*dz,z+d*dx]
      if([1,-1].some(sign=>[.12,.34,.54].every(v=>on(a,...normal(v*sign))&&on(b,...normal(-v*sign)))))gates.push({left:j,right:k,ends:[at(l),at(u)],x,z,length:u-l})
    }
  }
  return gates.length?{...gates[0],gates}:null
}
// The same validated edges control wall gaps, debug geometry and the
// step between surfaces. A connection on one wing must never open the
// full perimeter, including a different contact on the other side.
export function exposedEdges(graph){
  const spans=new Map(),edges=[]
  function open(id,edge,points){
    const key=id+':'+edge
    if(!spans.has(key))spans.set(key,[])
    spans.get(key).push(points)
  }
  for(const {a,b,gates} of graph.links)for(const {left,right,ends} of gates){
    open(a,left,ends)
    open(b,right,ends)
  }
  for(const row of graph.surfaces)for(const [n,ring] of [row.ring,...row.holes||[]].entries()){
    for(const [i,[x,z]] of ring.entries()){
      const [u,v]=ring[(i+1)%ring.length],dx=u-x,dz=v-z,L=Math.hypot(dx,dz)
      const portion=([p,q])=>Math.min(1,Math.max(0,((p-x)*dx+(q-z)*dz)/(L*L)))
      const gaps=n?[]:(spans.get(row.id+':'+i)||[]).map(r=>r.map(portion).sort((a,b)=>a-b)).sort(([a],[b])=>a-b)
      const at=t=>[x+t*dx,z+t*dz]
      let prev=0
      function add(limit){
        if((limit-prev)*L>.004)edges.push({from:at(prev),to:at(limit),row,hole:n>0})
      }
      for(const [a,b] of gaps){
        add(a)
        prev=Math.max(prev,b)
      }
      add(1)
    }
  }
  return edges
}
function elevated(row){
  const heights=row.ring.map(p=>deckHeight(row,...p))
  return {...houseBox(row,0),...row,floor:Math.min(...heights),top:Math.max(...heights)}
}
// An explicit support, rather than projected ground coordinates, owns
// every element. A paving inlay is walkable. Only a visibly raised rim
// blocks movement. Shared corners, holes, seams and landings stay clear.
export const roofDetailKinds=['path','bed','skylight']
function roofDetails(def,surfaces,entries){
  const rows=own(def,'roofDetails')?def.roofDetails:[],features=[],ids=new Set()
  check(Array.isArray(rows)&&rows.length<=40,'Use at most 40 surface details on accessible roofs.')
  let triangles=0,parts=0
  for(const [i,r] of rows.entries()){
    const n='street.roofDetails['+i+']'
    spec(r,['id','on','kind','x','z','w','d','turn'],['finish'],n)
    check(validId(r.id)&&!ids.has(r.id),n+' needs a unique ID.')
    ids.add(r.id)
    const label=n+' '+r.id,s=surfaces.find(v=>v.id===r.on)
    check(s&&validId(r.on)&&s.floor===s.top,label+' needs a flat accessible support ID.')
    check(roofDetailKinds.includes(r.kind),label+' needs path, bed or skylight.')
    const solid=r.kind!=='path',pad=solid?1.2:.025
    check(num(r.x,-180,180)&&num(r.z,-180,180)&&num(r.turn,-360,360)&&
      num(r.w,1,solid?24:120)&&num(r.d,1,solid?6:120),label+' needs a centre, turn in degrees, width and depth. Raised details are at most 24 × 6 m.')
    check(!own(r,'finish')||!solid&&terraceFinishes.includes(r.finish),label+' can only select a terrace finish on a path.')
    const a=r.turn*Math.PI/180,ring=quad(r,Math.cos(a),Math.sin(a)),box=houseBox({ring},0)
    check(on(s,r.x,r.z)&&!crossRing(s.ring,ring,pad)&&
      !(s.holes||[]).some(h=>conflict(houseBox({ring:h},0),box,pad)),
      label+' must stay on '+r.on+' and clear its edges and holes by '+pad+' m.')
    for(const f of features)if(r.on===f.on)
      check(!conflict(f.box,box,solid&&f.solid?1.2:0),label+' overlaps '+f.id+' or leaves less than 1.2 m between raised features.')
    if(solid&&s.house!=null)for(const d of entries)if(d.owner.ring===s.ring){
      const point=roofLanding(s,d)
      check(point&&!touches(box,...point,1.52),label+' blocks the roof landing at '+d.id+'.')
    }
    const bays=Math.ceil(r.w/1.524),bands=Math.ceil(r.d/1.35)
    // Each planted strip uses up to 5 textured quads plus a crossed spray
    // per bay. Rooflights use paired four-sided frame members per bay.
    const cells=bays*bands
    triangles+=!solid?2:r.kind==='bed'?68+14*cells:84+16*(bays+1)
    parts+=!solid?1:r.kind==='bed'?7+7*cells:12+2*bays
    check(triangles<=14000,label+' exceeds the 14,000 triangle roof detail allowance. Limit bed depth and reuse larger paving runs.')
    features.push({...r,a,bays,bands,y:s.level,solid,box})
  }
  return {features,triangles,parts}
}
export function roofSet(def,entries=[]){
  const surfaces=[],links=[],index=new Map()
  for(const [i,h] of def.houses.entries())if(h.terrace){
    const row=elevated({id:h.id,ring:h.ring,holes:h.holes,level:h.height,house:i,finish:h.terrace})
    check(!index.has(h.id),'Duplicate building or deck ID '+h.id+'.')
    index.set(h.id,row);surfaces.push(row)
  }
  for(const deck of def.decks||[]){
    const row=elevated(deck),previous=index.get(deck.from)
    check(!index.has(row.id),'Duplicate building or deck ID '+row.id+'.')
    check(previous,row.id+' must link to the ID of an earlier terrace or deck.')
    const join=joinsDeck(row,previous)
    check(join,row.id+' has no clear shared edge with '+deck.from+'. Match heights within 0.055 m across at least 1.38 m.')
    links.push({a:row.id,b:deck.from,...join})
    index.set(row.id,row);surfaces.push(row)
  }
  for(const h of def.houses)if(h.connect){
    const a=index.get(h.id),b=index.get(h.connect)
    const join=b&&a!==b&&joinsDeck(a,b)
    check(join,h.id+' needs a real shared edge at the same height as '+h.connect+'.')
    links.push({a:h.id,b:h.connect,...join})
  }
  return {surfaces,links,details:roofDetails(def,surfaces,entries)}
}
export function roofLanding(surface,door){
  // Sample an inset in the actual entrance wall normal. Keep hatch and
  // actor clear of the parapet even on narrow, angled lots.
  const {x,z,nx,nz}=door
  for(const d of [1.75,1.35,1.04,.83,2.4,3.2]){
    for(const s of [0,.45,-.45,1.08,-1.08]){
      const u=x-d*nx+s*nz,v=z-d*nz-s*nx
      if(Array.from({length:16},(_,i)=>Math.PI*i/8).every(a=>on(surface,u+.73*Math.sin(a),v+.73*Math.cos(a)))&&on(surface,u,v))return [u,v]
    }
  }
}
// An L-shaped recess can touch two different sides of its canopy.
// Test every interval between boundary crossings; a single matching edge
// never excuses a second edge that enters the neighbour's interior.
function onlyContact(a,b){
  function enters(a,b){
    for(const [i,p] of a.ring.entries()){
      const q=a.ring[(i+1)%a.ring.length],dx=q[0]-p[0],dz=q[1]-p[1]
      const cuts=[0,1]
      for(const [j,u] of b.ring.entries()){
        const v=b.ring[(j+1)%b.ring.length],f=sideOf(p,q,u),g=sideOf(p,q,v)
        if(f*g>0)continue
        const l=sideOf(u,v,p),r=sideOf(u,v,q)
        if(l*r>0)continue
        if(Math.abs(l-r)>1e-10)cuts.push(l/(l-r))
        else for(const [x,z] of [u,v]){
          const m=((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz)
          if(m>0&&m<1)cuts.push(m)
        }
      }
      cuts.sort((x,y)=>x-y)
      for(let j=1;j<cuts.length;j++){
        if(cuts[j]-cuts[j-1]<1e-9)continue
        const t=(cuts[j]+cuts[j-1])/2,x=p[0]+t*dx,z=p[1]+t*dz
        const e=.000001/Math.hypot(dx,dz)
        for(const s of [-e,e])if(on(a,x+s*dz,z-s*dx)&&on(b,x+s*dz,z-s*dx))return true
      }
    }
    return false
  }
  return !enters(a,b)&&!enters(b,a)
}
function checkDecks(def,site,point,boxes,entries){
  const decks=own(def,'decks')?def.decks:[]
  check(Array.isArray(decks)&&decks.length<=18,'Use at most 18 connected decks.')
  let points=0
  for(const [i,row] of decks.entries()){
    const n='street.decks['+i+']'
    spec(row,['id','from','ring','level','finish'],['holes','grade'],n)
    check(validId(row.id)&&validId(row.from)&&row.from!==row.id,n+' needs a distinct ID and one parent ID.')
    check(Array.isArray(row.ring)&&num(row.ring.length,3,48)&&row.ring.every(p=>point(p,.12)&&(!site.joins.length||p[1]<-8.45)),n+' must stay inside the lot and off the join.')
    check(fits(site,row.ring,.12),n+' crosses the selected street outline.')
    dimensions(row.ring,n,true);points+=row.ring.length+checkCourts(row,n,point)
    check(terraceFinishes.includes(row.finish)&&num(row.level,3.5,maxExteriorHeight),n+' needs an installed finish and a level of 3.5–'+maxExteriorHeight+' m.')
    if(own(row,'grade'))check(sequence(row.grade)&&row.grade.length===2&&Math.hypot(...row.grade)<=.18,n+' slope must be [rise per metre east, rise per metre south], at most 18%.')
  }
  check(points<=240,'Keep attached deck edges including holes to 240 vertices.')
  const {surfaces,links,details}=roofSet(def,entries),seen=new Set()
  for(const s of surfaces){
    if(s.house!=null){
      for(const d of entries)if(d.owner.ring===s.ring){
        check(roofLanding(s,d),d.id+' needs a clear 1.5 m rooftop landing inside '+s.id+'.')
        seen.add(s.id)
      }
    }else{
      check(s.floor>=3.5&&s.top<=maxExteriorHeight,s.id+' grade leaves the 3.5–'+maxExteriorHeight+' m height range.')
      check(!site.reserve.some(b=>conflict(s,rect(b),.12)),s.id+' extends over protected geometry.')
      for(const b of boxes){
        if(!conflict(s,b))continue
        check(b.h+.44<s.floor||b.house&&onlyContact(s,b),
          s.id+' overlaps '+b.id+'. Use a shared edge or leave full clearance beneath the span.')
      }
      for(const t of surfaces){
        if(s===t||s.floor>=t.top+2.7||t.floor>=s.top+2.7||!conflict(s,t))continue
        check(onlyContact(s,t),s.id+' overlaps '+t.id+' or has too little overhead clearance.')
      }
    }
  }
  for(let i=0;i<links.length;i++)for(const {a,b} of links)if(seen.has(a)||seen.has(b)){seen.add(a);seen.add(b)}
  for(const s of surfaces)check(seen.has(s.id),s.id+' must connect to a real doorway. Omit terrace for an inaccessible roof.')
  return {points,edges:exposedEdges({surfaces,links}).length,details}
}

// A blocked prop is decoration, not a way to move the avatar through a
// wall. Require the actual seat exit or the whole 0.61 m animation orbit.
function actionSpace(site,o,a,box,active){
  const [l,t,r,d]=site.bounds,angle=o.turn*Math.PI/180
  const clear=(x,z,e)=>x>=l+e&&z>=t+e&&x<=r-e&&z<=d-e&&
    box.every(b=>b===a||!on(b,x,z,e))&&site.reserve.every(b=>!on(rect(b),x,z,e))
  if(o.mesh==='br/umbrella@1'){
    check(clear(o.x,o.z,1.24)&&(!site.outline||edgeDistance(site.outline,o.x,o.z)>1.24),
      o.id+' needs 1.24 m of clear space around the canopy.')
  }
  if(o.mesh==='br/shelter@1'){
    for(const k of [-2.16,0,2.16]){
      const x=o.x+k*Math.cos(angle)+Math.sin(angle)*.95,z=o.z-k*Math.sin(angle)+Math.cos(angle)*.95
      check(clear(x,z,.13)&&(!site.outline||edgeDistance(site.outline,x,z)>.13),o.id+' needs space in front of the shelter.')
    }
  }
  if(o.mesh==='br/produce@1'){
    const x=o.x+Math.sin(angle)*1.08,z=o.z+Math.cos(angle)*1.08
    check(clear(x,z,.42),o.id+' needs a clear counter front to pick fruit.')
    active.push({id:o.id+' counter front',x,z,door:true,probe:true})
  }
  if(o.mesh==='br/signal@1'){
    // The regional mast can extend to the player's right (+X locally).
    for(let k=.2;k<=2;k+=.2){
      const x=o.x+k*Math.cos(angle),z=o.z-k*Math.sin(angle)
      check(x>=l+.3&&x<=r-.3&&z>=t+.3&&z<=d-.3&&fits(site,[[x,z]],.3)&&!box.some(q=>q!==a&&q.h>4.26&&touches(q,x,z,.31)),
        o.id+' needs clear overhead space for the signal arm inside the selection.')
    }
  }
  if(o.mesh==='br/bench@2'||o.mesh==='br/shelter@1'){
    const reach=o.mesh==='br/shelter@1'?1.21:.89
    const x=o.x+Math.sin(angle)*reach,z=o.z+Math.cos(angle)*reach
    check(clear(x,z,.41),o.id+' needs a clear seat front at ['+round(x)+', '+round(z)+'].')
    active.push({id:o.id+' seat front',x,z,door:true,probe:true})
  }
  if(cityProps[o.mesh]?.[5]==='Swing'){
    for(let i=0;i<32;i++){
      const x=o.x+Math.sin(i*Math.PI/16)*.61,z=o.z+Math.cos(i*Math.PI/16)*.61
      check(clear(x,z,.39),o.id+' needs 1 m of free space all around for Swing. Use a static lamp where there is no clearance.')
    }
  }
}
// Tensor-product Bézier geometry. Local metres, rows from the base to the
// upper rim. The convex hull of all control points must remain in bounds.
// No scripts, image references, material programs or unchecked expansion.
export const panelMaterials=['glass','metal','ceramic','soffit']
export const patterns=['diamond','grid','vertical','plain']
export function panelAt(p,u,v){
  const weights=(n,x)=>{
    const y=1-x
    return n===2?[y,x]:n===3?[y*y,2*x*y,x*x]:[y*y*y,3*x*y*y,3*x*x*y,x*x*x]
  }
  const a=weights(p.net[0].length,u),b=weights(p.net.length,v),out=[0,0,0]
  for(let i=0;i<b.length;i++)for(let j=0;j<a.length;j++){
    const q=p.net[i][j],k=a[j]*b[i]
    out[0]+=k*q[0];out[1]+=k*q[1];out[2]+=k*q[2]
  }
  return out
}
export function panelBudget(p){
  const [x,y]=p.grid
  const nu=Math.max(x,Math.ceil(10/x)*x),nv=Math.max(y,Math.ceil(8/y)*y)
  // Four solid side faces on every straight frame length. On a
  // twisted sheet split each length to keep the bar on the surface.
  const du=nu/x,dv=nv/y
  const segments=p.pattern==='plain'?0:p.pattern==='diamond'?x*y*2*Math.max(du,dv)+2*nu+2*nv:
    (x+1)*nv+(p.pattern==='grid'?y+1:2)*nu
  return {nu,nv,segments,triangles:2*nu*nv+8*segments}
}
// Advisory only. A surface can be structurally valid but hidden inside
// its own hall. Name the affected net before an expensive browser pass.
export function panelDiagnostics(street){
  if(!street?.panels?.length)return []
  const walls=street.houses.map(houseBox),warnings=[]
  for(const p of street.panels){
    let inside=0
    for(let i=0;i<9;i++)for(let j=0;j<9;j++){
      const [x,y,z]=panelAt(p,(i+.5)/9,(j+.5)/9)
      if(walls.some(h=>y<h.h-.015&&touches(h,x,z)))inside++
    }
    if(inside)warnings.push(p.id+' · '+inside+'/81 sample points inside building mass. Check the visible silhouette and which side of the wall the skin faces.')
  }
  return warnings
}
function checkPanels(def,site,point,boxes){
  if(!own(def,'panels'))return 0
  check(Array.isArray(def.panels)&&def.panels.length<=36,'Use at most 36 primary façade or canopy panels.')
  const names=new Set()
  let triangles=0
  for(const [i,p] of def.panels.entries()){
    const n='street.panels['+i+']'
    spec(p,['id','net','pattern','grid','material','tint'],['wall','frame','width','depth','roughness'],n)
    check(validId(p.id)&&!names.has(p.id),n+' needs a unique panel ID.');names.add(p.id)
    check(panelMaterials.includes(p.material)&&patterns.includes(p.pattern),n+' needs a shared material and pattern.')
    check(typeof p.tint==='string'&&colors.test(p.tint)&&(!own(p,'frame')||typeof p.frame==='string'&&colors.test(p.frame)),n+' needs #rrggbb finishes.')
    for(const [key,l,h] of [['width',.018,.17],['depth',.018,.22],['roughness',.04,.92]]){
      if(own(p,key))check(num(p[key],l,h),n+'.'+key+' must be '+l+'–'+h+'.')
    }
    check(sequence(p.grid)&&p.grid.length===2&&p.grid.every(m=>Number.isSafeInteger(m)&&num(m,1,44)),n+' requires grid [columns,rows], 1–44 each.')
    triangles+=panelBudget(p).triangles
    check(triangles<=56000,n+' takes the panel total to '+triangles+' triangles. Reduce the grid. Maximum 56,000 within the architecture allowance.')
    check(Array.isArray(p.net)&&num(p.net.length,2,4)&&p.net.every(row=>Array.isArray(row)&&num(row.length,2,4)&&row.length===p.net[0].length),n+' needs a rectangular 2–4 by 2–4 control net.')
    let low=Infinity,top=0,l=Infinity,r=-Infinity,t=l,b=r
    const pad=Math.hypot((p.width||.066)/2,(p.depth||.092)/2)+.04
    for(const row of p.net)for(const v of row){
      check(sequence(v)&&v.length===3&&point([v[0],v[2]],pad)&&num(v[1],.12,maxExteriorHeight)&&(!site.joins.length||v[2]<-8.45-pad),
        n+' each [east,height,south] control must be inside the lot with frame clearance, between 0.12 and '+maxExteriorHeight+' m high and clear of joins.')
      l=Math.min(l,v[0]);r=Math.max(r,v[0]);t=Math.min(t,v[2]);b=Math.max(b,v[2])
      low=Math.min(low,v[1]);top=Math.max(top,v[1])
    }
    const bounds={x:(l+r)/2,z:(t+b)/2,w:r-l+2*pad,d:b-t+2*pad}
    check(fits(site,quad(bounds)),n+' extends past the selected block.')
    check(!site.reserve.some(q=>conflict(bounds,rect(q),.12)),n+' overlaps protected work.')
    if(own(p,'wall')){
      check(Array.isArray(p.wall)&&p.wall.length===2&&validId(p.wall[0]),n+' needs wall [house ID, edge].')
      const owner=def.houses.find(q=>q.id===p.wall[0]),edge=p.wall[1]
      check(owner&&Number.isInteger(edge)&&num(edge,0,owner.ring.length-1),n+' needs a real house edge.')
      const {x,z,nx,nz,length}=threshold(owner.ring,[edge,.5])
      const door=owner.doors||(owner.entry?[owner.entry]:[])
      let a=Infinity,b=-Infinity
      for(const row of p.net)for(const [u,,v] of row){
        const off=(u-x)*nx+(v-z)*nz,d=(u-x)*nz-(v-z)*nx
        check(Math.abs(off)<=.145&&Math.abs(d)<=length*.5+.002,n+' low skin must follow the actual wall within 0.145 m and stay on that edge.')
        a=Math.min(a,d);b=Math.max(b,d)
      }
      for(const q of door)if(q[0]===edge){
        const {x:u,z:v}=threshold(owner.ring,q),d=(u-x)*nz-(v-z)*nx
        const reveal=Math.max(.92,glazedWidth(owner,q)/2+.17)
        check(low>=3.2||a>d+reveal||b<d-reveal,n+' covers a working entrance. Split the ground-floor panels around the opening.')
      }
    }else check(low>=3.45,n+' freestanding canopy needs 3.45 m of clearance. Bind lower panels to a real wall.')
    for(const h of def.houses)if(h.terrace&&conflict(houseBox(h,0),bounds)){
      check(top<=h.height+.04||low>=h.height+2.55,n+' obstructs the public roof of '+h.id+'. Keep the rim at the roof line or above head height.')
    }
    for(const d of def.decks||[])if(conflict(houseBox(d,0),bounds)){
      const stage=elevated(d)
      check(top<=stage.floor-.26||low>=stage.top+2.55,n+' obstructs deck '+d.id+'.')
    }
    // A flat or collapsed control net must not reach normalization or
    // expand into thousands of zero-area faces on a client.
    const delta=(p,q)=>p.map((x,j)=>x-q[j])
    for(const u of [.01,.25,.5,.75,.99])for(const v of [.01,.25,.5,.75,.99]){
      const P=panelAt(p,u,v),a=delta(panelAt(p,u+.005,v),P),b=delta(panelAt(p,u,v+.005),P)
      const area=Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
      check(area>.000001,n+' surface collapses near ['+u+', '+v+']. Check the control order.')
      check(Math.hypot(...a)*200/p.grid[0]>=.07&&Math.hypot(...b)*200/p.grid[1]>=.07,n+' frame bays are too narrow near ['+u+', '+v+'].')
    }
  }
  return triangles
}
function checkStreet(def,site,box,modern,entries,v3){
  const extension=site.kind==='extension'
  check(site.kind==='area'&&!site.joins.length||modern&&extension,'Street recipes require a standalone exterior or a connected street.')
  spec(def,['version','lanes','houses'],modern?['context','ground','patches','paving',...(v3?['decks','panels','roofDetails']:[])]:['context'],'street')
  if(extension&&own(def,'context')){
    check(v3&&site.outline&&def.context?.roads?.length===0&&def.context?.roofs?.length===0,
      'Connected blocks may use checked context features only. Leave installed land to the game.')
  }
  if(own(def,'ground'))check(surfaces.includes(def.ground),'Choose an installed ground finish.')
  if(own(def,'context'))checkBackdrop(def.context,site.bounds[2],modern,v3)
  check(def.version===(v3?3:modern?2:1),'Street and package versions must agree.')
  const [l,t,r,b]=site.bounds
  const point=(p,e)=>sequence(p)&&p.length===2&&num(p[0],l+e,r-e)&&num(p[1],t+e,b-e)&&(!site.outline||edgeDistance(site.outline,...p)>=e-1e-6)
  const segments=site.outline?blockBudget.segments:32
  check(Array.isArray(def.lanes)&&(modern?def.lanes.length<=segments:num(def.lanes.length,1,8)),modern?'Use up to '+segments+' measured street segments.':'Add 1–8 playable street segments.')
  for(const [i,q] of def.lanes.entries()){
    check(sequence(q)&&q.length===5&&point(q.slice(0,2),0)&&point(q.slice(2,4),0)&&num(q[4],3,modern?16:11)&&
      Math.hypot(q[2]-q[0],q[3]-q[1])>=2,'street.lanes['+i+'] needs two in-bounds points at least 2 m apart and width 3–'+(modern?16:11)+' m.')
    check(fits(site,[q.slice(0,2),q.slice(2,4)],0),'street.lanes['+i+'] leaves the selected block. Split the lane at each crossing.')
    if(extension)check(Math.max(q[1],q[3])<=-7.99,'Keep the first 8 m of the join unchanged.')
  }
  const arrival=!extension&&def.lanes.length?approach(site,def.lanes[0]):site.spawn
  if(own(def,'paving'))check(Array.isArray(def.paving)&&def.paving.length===def.lanes.length&&
    def.paving.every(v=>paving.includes(v)),'street.paving needs one installed finish per lane.')
  if(extension)for(const j of site.joins){
    if(j.kind!=='road')continue
    const [x,z]=continuation(j)
    if(!point([x+2.02*j.dx,z+2.02*j.dz],0))continue // the road exits the site inside the reserve
    const aligned=([a,b,u,v,w])=>{
      if(Math.abs(w-j.width)>.02||Math.hypot(a-x,b-z)>.028)return false
      return ((u-a)*j.dx+(v-b)*j.dz)/Math.hypot(u-a,v-b)>.998
    }
    check(def.lanes.some(q=>aligned(q)||aligned([q[2],q[3],q[0],q[1],q[4]])),
      'Continue '+j.id+' at ['+round(x)+', -8] with width '+j.width+' m along ['+round(j.dx)+', '+round(j.dz)+']. Keep the start and heading fixed.')
  }
  check(Array.isArray(def.houses)&&def.houses.length<=(v3?budgetsFor(site,currentFormat).frontages:modern?12:8),'Too many frontages. Reduce the scope.')
  let parts=def.lanes.length*16,triangles=def.lanes.length*360
  if(own(def,'patches')){
    check(Array.isArray(def.patches)&&def.patches.length<=24,'Use at most 24 ground patches.')
    for(const [index,patch] of def.patches.entries()){
      const n='street.patches['+index+']'
      const inset=!!(site.units&&v3&&own(patch,'holes'))
      spec(patch,['ring','surface'],inset?['holes']:[],n)
      const {ring,surface}=patch
      check(surfaces.includes(surface)||surface==='water',n+' needs an installed ground surface or water.')
      if(inset){
        // No arbitrary holes or user-selected bypass of the ordinary patch
        // validator. This ring must equal the entire canonical geographic
        // outline, already validated on import and recomputed at publish.
        const required=openWaterPatch(site)
        check(required&&surface==='water'&&!def.lanes.length&&!def.houses.length&&def.patches.length===1&&
          JSON.stringify(required.ring)===JSON.stringify(ring)&&JSON.stringify(required.holes)===JSON.stringify(patch.holes),
          'Restore the original open-water outline and dry landing from the kit. Do not pave a route through water.')
      }else{
        check(Array.isArray(ring)&&num(ring.length,3,24)&&ring.every(p=>point(p,0)&&(!extension||p[1]<=-8.45)),n+' needs 3–24 points clear of any seam.')
        check(fits(site,ring,0),n+' crosses the selected block.')
        dimensions(ring,n,true)
      }
      const a=waterBox(patch,index)
      check(!box.some(other=>conflict(a,other,0)),n+' covers water.')
      if(surface==='water'){
        check(!on(a,arrival[0],arrival[1],.72)&&!site.reserve.map(rect).some(other=>conflict(a,other,.12))&&
          !def.lanes.some(q=>conflict(a,laneBox(q),.25)),n+' water covers the arrival, a reserve or a lane.')
        box.push(a)
      }
      parts++;triangles+=ring.length-2+(inset?8:0)
    }
  }
  const names=new Set(),projected=[]
  let roofPoints=0,signs=0
  for(const [i,home] of def.houses.entries()){
    const n='street.houses['+i+']'
    spec(home,['ring','wall','roof'],modern?['levels','style','height','front','name','seed','entry','doors','tint','rise',...(v3?['id','skin','holes','terrace','connect','fascia','occupancy','construction']:[])]:['levels'],n)
    const {ring,wall,roof}=home
    check(['lime','ochre','brick','timber'].includes(wall)&&['slate','clay','zinc','flat'].includes(roof),n+' needs an installed wall and roof finish.')
    check(Array.isArray(ring)&&num(ring.length,3,v3?96:12)&&ring.every(p=>point(p,.11)),n+' needs 3–'+(v3?96:12)+' points inside the footprint. Omit the repeated end point.')
    check(fits(site,ring,.11),n+' crosses the selected block.')
    const length=dimensions(ring,n,false,v3,false,site.outline?1280:780)
    if(v3){
      const holes=checkCourts(home,n,point)
      roofPoints+=ring.length+holes
      if(own(home,'id')){
        check(validId(home.id)&&!names.has(home.id),n+' needs a unique lowercase id.')
        names.add(home.id)
      }
      if(own(home,'fascia')){
        const f=home.fascia,slot=n+'.fascia'
        spec(f,['at','text','width','size','bottom','ink','back'],[],slot)
        check(++signs<=4&&words(f.text,24)&&typeof f.ink==='string'&&colors.test(f.ink)&&
          typeof f.back==='string'&&colors.test(f.back)&&f.ink.toLowerCase()!==f.back.toLowerCase(),
          slot+' needs up to 24 plain characters and contrasting #rrggbb colours. Use at most four signs per street.')
        check(sequence(f.at)&&f.at.length===2&&Number.isInteger(f.at[0])&&num(f.at[0],0,ring.length-1)&&
          num(f.at[1],0,1)&&num(f.size,.24,1.24)&&num(f.width,f.size,Math.min(f.size*14,9.5))&&
          num(home.height,3.2,maxExteriorHeight)&&num(f.bottom,2.85,home.height-f.size-.08),
          slot+' needs a wall [edge,fraction], sign dimensions, explicit building height and 2.85 m clear below it.')
        const {x,z,nx,nz,length}=threshold(ring,f.at)
        check(Math.min(f.at[1],1-f.at[1])*length>f.width/2+.065&&[-1,1].every(k=>
          point([x+.243*nx+k*f.width*.5*nz,z+.243*nz-k*f.width*.5*nx],.045))&&
          (!extension||Math.max(z+.243*nz+Math.abs(f.width*.5*nx),z)<-8.45),
          slot+' extends past a wall or the buildable edge. Shorten it or omit it.')
        parts+=2;triangles+=14
      }
      if(own(home,'holes'))check(roof==='flat',n+' needs a flat roof around courtyards.')
      if(own(home,'skin'))check(roof==='flat'&&['stone','bond','brick','plaster','office','cast','curtain','timber','glass','concrete'].includes(home.skin)&&own(home,'height'),n+' needs an installed skin and an explicit flat roof height.')
      if(own(home,'terrace'))check(roof==='flat'&&home.id&&own(home,'height')&&terraceFinishes.includes(home.terrace),n+' needs an ID, flat roof, terrace finish and height.')
      if(own(home,'connect'))check(home.terrace&&validId(home.connect),n+' needs a terrace and an adjoining terrace or deck ID.')
      triangles+=holes*22;parts+=holes*4
    }
    const levels=own(home,'levels')?home.levels:1
    check(Number.isInteger(levels)&&num(levels,1,modern?maxStoreys:5),n+' needs 1–'+(modern?maxStoreys:5)+' storeys.')
    const a=houseBox(home,i)
    if(modern){
      check(!extension||a.z+a.d/2< -8.45,n+' intrudes on the street connection.')
      check(!own(home,'style')||styles.includes(home.style),n+' needs an installed architectural style.')
      check(!own(home,'height')||num(home.height,levels*2.55,Math.min(maxExteriorHeight,levels*6.2)),n+' needs 2.55–6.2 m per storey. Use panels or meshes for unoccupied spires or towers.')
      check(!own(home,'name')||words(home.name,33),n+' needs a plain local name.')
      check(!own(home,'seed')||Number.isSafeInteger(home.seed)&&num(home.seed,1,2147483646),n+' needs a positive 31-bit seed.')
      check(!own(home,'tint')||typeof home.tint==='string'&&colors.test(home.tint),n+' needs #rrggbb tint.')
      check(!own(home,'rise')||num(home.rise,0,5.8)&&(home.rise===0||roof!=='flat'&&ring.length===4),n+' needs a four-sided pitched roof for a positive rise.')
      if(own(home,'front'))check(sequence(home.front)&&home.front.length&&home.front.length<=ring.length&&home.front.every(j=>Number.isInteger(j)&&num(j,0,ring.length-1)),n+' needs exterior edge indices.')
      if(own(home,'doors'))check(!own(home,'entry')&&Array.isArray(home.doors)&&num(home.doors.length,1,6),n+' needs 1–6 doors, or one entry.')
      const planned=own(home,'entry')?[home.entry]:home.doors||[]
      for(const [index,p] of planned.entries()){
        check(sequence(p)&&p.length===2&&Number.isInteger(p[0])&&num(p[0],0,ring.length-1)&&num(p[1],0,1)&&(!home.front||home.front.includes(p[0])),n+' needs entry [front edge index, fraction].')
        const door=threshold(ring,p)
        check(door.length*Math.min(p[1],1-p[1])>=.85,n+' entrance is too close to a corner.')
        check(entries.every(e=>Math.hypot(e.x-door.x,e.z-door.z)>1.75),n+' doors are too close together.')
        entries.push({...door,id:n+'.entry['+index+']',owner:a})
      }
      if(v3&&own(home,'construction')){
        const detail=checkConstruction(home,n,levels,point,extension,site,projected)
        triangles+=detail.triangles
        parts+=detail.parts
      }
      // Bound the number of full-detail bays as well as polygon complexity.
      // Includes the cost of surrounds, roof hardware and window trim.
      const front=(home.front||ring.map((_,j)=>j)).reduce((d,j)=>d+threshold(ring,[j,0]).length,0)
      if(!home.skin){
        triangles+=Math.ceil(front*levels*37)
        parts+=Math.ceil(front*levels*1.8)
      }
    }
    // A skinned hall is one envelope with a repeated atlas, independent
    // of its number of storeys. Charge the real structure and each door.
    if(!home.skin){
      parts+=(levels-1)*(ring.length*2+Math.ceil(length*1.65))
      triangles+=(levels-1)*(ring.length*14+Math.ceil(length*13))
    }
    check(!box.some(other=>conflict(a,other,.055)&&!(modern&&other.house&&ring.some((_,j)=>partyWall(ring,j,other.ring)>0)))&&!site.reserve.map(rect).some(other=>conflict(a,other,.12))&&
      !on(a,arrival[0],arrival[1],.72),n+' collides with a house, reserve or arrival.')
    for(const q of def.lanes)check(!conflict(a,laneBox(q),.075),n+' blocks the street. Check its outline.')
    a.house=true
    box.push(a)
    if(home.skin){
      const doors=home.doors?.length||(home.entry?1:0)
      // Per edge at most two quads, three rails, jambs and one
      // mullion every 1.82 m. Include the roof and native door trim.
      // paintEnvelope repeats mullions only across glazed walls and
      // entrance edges. An opaque bay uses two quads and one cap rail,
      // already covered by the per-edge allowance. Keep the same caps.
      const framed=!site.outline||['glass','curtain'].includes(home.skin)?length:
        (home.doors||(home.entry?[home.entry]:[])).reduce((d,at)=>d+threshold(ring,at).length,0)
      parts+=22+ring.length*9+Math.ceil(framed)+doors*29
      triangles+=120+ring.length*85+Math.ceil(framed*10)+doors*180
    }else{
      parts+=100+ring.length*17+Math.ceil(length*2.5)
      triangles+=1600+ring.length*220+Math.ceil(length*68)
    }
  }
  if(v3){
    check(roofPoints<=384,'Keep house outlines and courts to 384 vertices across the lot.')
    // Party walls may touch, but projecting a balcony into the next house
    // must fail regardless of the order in which the wings were submitted.
    for(const {deck,owner,at,low} of projected){
      check(!box.some(b=>b.house&&b.ring!==owner&&low<b.h+.02&&conflict(deck,b,.01)),
        at+' projects a balcony into another wing. Remove the balcony or move the row.')
    }
    const {points,edges,details}=checkDecks(def,site,point,box,entries)
    triangles+=points*10+edges*18+details.triangles+checkPanels(def,site,point,box)
    parts+=points+edges*3+details.parts+(def.panels?.length||0)
  }
  return {parts,triangles,arrival}
}
function checkVehicle(car,lanes,blocks,site){
  const angle=car.turn*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  const [l,t,r,b]=site.bounds
  const clear=(x,z,expand=.2)=>{
    const q=streetBox({...car,x,z})
    return x-q.w/2>l+expand&&x+q.w/2<r-expand&&z-q.d/2>t+expand&&z+q.d/2<b-expand&&fits(site,q.ring||quad(q),expand)&&
      !blocks.some(a=>a.id!==car.id&&conflict(q,a,expand))
  }
  check(lanes.some(([x,z,u,v,w])=>{
    const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
    const d=(car.x-x)*dx+(car.z-z)*dz
    return d>=2.25&&d<=length-2.25&&Math.abs((car.x-x)*dz-(car.z-z)*dx)<=w/2-.88&&
      Math.abs(dx*c-dz*s)>.985&&Math.max(d,length-d)>12
  }),'Park the car along a clear lane with at least 12 m of road.')
  check([1,-1].some(sign=>Array.from({length:21},(_,i)=>i*.5*sign).every(d=>clear(car.x+c*d,car.z-s*d))),
    'Give the car at least 10 m of clear driving room ahead or behind.')
  check([1,-1].some(f=>{
    const x=car.x+f*1.89*s,z=car.z+f*1.89*c
    return x>l+.45&&x<r-.45&&z>t+.45&&z<b-.45&&(!site.outline||edgeDistance(site.outline,x,z)>.45)&&!blocks.some(a=>a.id!==car.id&&on(a,x,z,.48))
  }),'Keep at least one side of the car open to enter and exit.')
}

export function checkPackage(pkg,site,allowRepair=true,inspectEdge){
  return inspect(pkg,site,allowRepair,null,inspectEdge)
}
// The generator can try alternative openings on an unchanged block.
// The final ZIP, upload and publish each run the independent full check.
export function starterChecks(site,geometryOnly=false){
  const trial=site.outline||geometryOnly?{geometryOnly}:null
  return pkg=>inspect(pkg,site,false,trial)
}
function inspect(pkg,site,allowRepair,trial,inspectEdge){
  const repairs=[]
  spec(pkg,['format','selection','pin','name','detail','credit','joins','meshes','objects'],['update','street','basis','play'],'package')
  if(own(pkg,'basis')){
    spec(pkg.basis,['source','renderer','schema'],[],'basis')
    for(const stamp of Object.values(pkg.basis))check(typeof stamp==='string'&&/^[a-f0-9]{64}$/.test(stamp),'Restore the build fingerprints supplied in the kit.')
  }
  // Put the expected revision on the file itself so a second download
  // or a device switch cannot silently rebase a stale upload.
  if(own(pkg,'update')){
    spec(pkg.update,['id','revision'],[],'update')
    const {id,revision}=pkg.update
    check(typeof id==='string'&&/^[a-z0-9-]{1,48}$/.test(id)&&Number.isSafeInteger(revision)&&revision>=1,
      'Preserve the update ID and original revision from the kit.')
  }
  if(site.update)check(pkg.update?.id===site.update.id&&pkg.update.revision===site.update.revision,
    'Restore the exact update ID and base revision from site.json.')
  const v3=pkg.format===currentFormat,modern=v3||pkg.format===districtFormat
  check(!site.outline||v3,'Street blocks need the supplied version 3 street recipe.','package.version')
  if(v3)check(['area','extension'].includes(site.kind),'Version 3 is for streets only. Retain the supplied room or infill format.')
  check((pkg.format===format||modern)&&pkg.pin===site.pin,'This kit targets another map version. Rebase against a fresh site.json.',pkg.pin!==site.pin?'package.pin':'package.version')
  spec(pkg.selection,Object.keys(site.selection),[],'selection')
  for(const k of Object.keys(site.selection))check(pkg.selection[k]===site.selection[k],'selection.'+k+' does not match the requested place.')
  check(words(pkg.name,48)&&words(pkg.credit,190),'Add a title (48 characters) and source credit (190 characters). Use plain text.')
  check(['mapped','approximate'].includes(pkg.detail),'Set detail to mapped or approximate. Clearly flag sparse coverage.')
  const joins=straight(pkg.joins,site,allowRepair,repairs)
  const cap=budgetsFor(site,pkg.format)
  const meshes=meshInfo(pkg.meshes,modern,cap.definitions)
  const isRoom=!!site.entry,small=site.kind==='infill'||isRoom
  if(modern&&!small)check(own(pkg,'street'),'Keep the matching street version for an exterior. Empty lanes or houses are allowed where appropriate.','package.missing')
  check(Array.isArray(pkg.objects)&&(modern||pkg.objects.length>=1)&&pkg.objects.length<=cap.objects,'Use '+(modern?'0':'1')+'–'+cap.objects+' objects in this place.')
  const box=[],byId=new Map(),active=[],entries=[],walkers=[],[l,t,r,b]=site.bounds
  let {parts,triangles,arrival}=own(pkg,'street')?checkStreet(pkg.street,site,box,modern,entries,v3):{parts:0,triangles:0}
  if(v3)checkOccupancy(pkg,site)
  if(own(pkg,'play'))check(v3&&pkg.street.version===3,'play/1 needs a place/3 street. Keep older packages unchanged or use the latest street kit.')
  const catalog=v3?installed:modern?districts:streetAssets
  if(arrival)site={...site,spawn:arrival}
  let car=null,furniture=0,actors=0,vehicles=0
  for(const [i,o] of pkg.objects.entries()){
    const n='objects['+i+']'
    const native=pkg.street&&typeof o?.mesh==='string'&&own(catalog,o.mesh)&&catalog[o.mesh]
    const walker=o?.mesh==='br/walker@1'
    spec(o,['id','mesh','x','z','turn'],native?(walker?['to','outfit']:o.mesh==='br/directory@1'?['door']:native[5]&&o.mesh!=='br/car@1'&&!own(cityProps,o.mesh)?['next']:[]):['primary','alternate','color','scale',...(v3?['fixture']:[])],n)
    check(validId(o.id)&&!byId.has(o.id),n+' needs a unique lowercase ID.')
    const id=o.id,scale=o.scale??1
    check(!modern||o.mesh!=='keeper',id+' uses an old display figure. Use br/walker@1 for a person in a street.')
    check(typeof o.mesh==='string'&&(native||own(prefabs,o.mesh)||meshes.has(o.mesh)),id+' uses an unknown mesh. Choose from assets.json or include its parts.')
    if(native)check(num(o.turn,-360,360)&&num(o.x,l,r)&&num(o.z,t,b),id+' needs an in-bounds point and heading in degrees.')
    else check((modern?num(o.turn,-360,360):[0,90,180,270].includes(o.turn))&&num(o.x,l,r)&&num(o.z,t,b)&&num(scale,.55,1.65),id+' needs valid X/Z, heading and scale 0.55–1.65.')
    if(own(o,'color'))check(typeof o.color==='string'&&colors.test(o.color),id+'.color must be #rrggbb.')
    const [width,depth,height,cost,pieces=1]=native||meshes.get(o.mesh)||prefabs[o.mesh]
    let w=width*scale,d=depth*scale,h=height*scale
    if(own(o,'fixture')){
      check(!native&&meshes.has(o.mesh)&&fixtureKinds.includes(o.fixture)&&fixtureKind(o,w,d,h)===o.fixture,
        id+' needs a valid fixture type and footprint. Preserve fixed masonry, buildings, heavy objects and monuments.')
      check(o.fixture!=='produce'||!o.primary,id+' uses the shared produce action. Remove custom actions.')
    }
    if(own(artworks,o.mesh))check(v3&&originalPlacement(site,o),id+' needs the exact public art placement for this site. See references.json.')
    if(native)({w,d}=streetBox(o))
    else if(modern){
      const c=Math.abs(Math.cos(o.turn*Math.PI/180)),s=Math.abs(Math.sin(o.turn*Math.PI/180))
      ;[w,d]=[w*c+d*s,w*s+d*c]
    }
    else if(o.turn%180)[w,d]=[d,w]
    check(h<=(isRoom?2.45:small?3.5:maxExteriorHeight)&&(!small||Math.max(w,d)<=3.2),id+' is too large for this space.')
    const a=native?streetBox(o):{id,x:o.x,z:o.z,w,d,h}
    check(a.x-w/2>=l+.11&&a.x+w/2<=r-.11&&a.z-d/2>=t+.11&&a.z+d/2<=b-.11&&fits(site,a.ring||quad(a),.11),id+' crosses the approved footprint at ['+o.x+', '+o.z+'].')
    const obstacle=box.find(other=>conflict(a,other,.08))||site.reserve.map(rect).find(other=>conflict(a,other,.12))
    check(!obstacle,id+' touches '+obstacle?.id+' at ['+a.x+', '+a.z+']. Clear this obstruction without moving protected work.')
    check(!on(a,site.spawn[0],site.spawn[1],.72),id+' blocks the fixed spawn. Leave 0.72 m clear.')
    if(joins.length)check(a.z+d/2< -8.45,id+' intrudes on the protected 8 m street approach.')
    if(native?.[5]){
      if(walker){
        check(walkers.length<(cap.actors||4)&&(!own(o,'outfit')||Number.isInteger(o.outfit)&&num(o.outfit,1,11)),id+' needs outfit 1–11. Use up to '+(cap.actors||4)+' nearby people.')
        if(own(o,'to'))check(sequence(o.to)&&o.to.length===2&&num(o.to[0],l+.55,r-.55)&&num(o.to[1],t+.55,b-.55)&&
          (!joins.length||o.to[1]< -8.95)&&fits(site,[[o.x,o.z],o.to],.38)&&Math.hypot(o.to[0]-o.x,o.to[1]-o.z)>=2,id+' needs a safe walking destination [x,z].')
        walkers.push(o)
      }
      if(o.mesh==='br/car@1'){
        check(!car,'Only one drivable car is supported per standalone street.')
        car=o
      }
      if(own(o,'next'))check(validId(o.next),id+' needs a valid next ID.')
      active.push(a)
    }
    if(own(o,'alternate'))check(own(o,'primary'),id+' needs a primary action before an alternate.')
    if(own(o,'primary')){
      check(Math.max(w,d)<=2.9&&h<=3.6,id+' has no reachable interaction point. Use a smaller control object.')
      action(o.primary,id+'.primary')
      if(own(o,'alternate')){
        action(o.alternate,id+'.alternate')
        check(o.primary.label!==o.alternate.label&&o.primary.effect!==o.alternate.effect,id+' needs a distinct alternate action.')
      }
      active.push(a)
    }
    if(v3&&pkg.street.decks){
      for(const row of pkg.street.decks){
        const roof=elevated(row)
        check(!conflict(roof,a,.09)||a.h+.52<=roof.floor,id+' extends into deck '+row.id+'.')
      }
    }
    if(v3&&native){
      if(o.mesh==='br/directory@1'){
        check(Array.isArray(o.door)&&o.door.length===2&&validId(o.door[0])&&Number.isInteger(o.door[1]),
          id+' needs door:[house ID, zero-based entrance index].')
        const house=pkg.street.houses.find(h=>h.id===o.door[0])
        const slot=(house?.doors||(house?.entry?[house.entry]:[]))[o.door[1]]
        check(!!slot,id+' must refer to an actual entrance in this build.')
      }
      if(walker)actors+=cost
      else if(o.mesh==='br/car@1')vehicles+=cost
      // Fixed public art shares the architecture cap with custom sculptures.
      else if(!own(artworks,o.mesh))furniture+=cost
    }
    triangles+=cost;parts+=pieces;box.push(a);byId.set(id,o)
  }
  if(car)checkVehicle(car,pkg.street.lanes,box,site)
  check(triangles<=cap.triangles&&parts<=cap.parts&&active.length<=cap.interactive,
    'Performance limit exceeded. Found '+triangles+' triangles, '+parts+' mesh parts and '+active.length+' interactive objects. Limits are '+cap.triangles+', '+cap.parts+' and '+cap.interactive+'.')
  if(v3){
    check(furniture<=cap.furniture,'Street furniture costs '+furniture+' triangles. Keep it at or below '+cap.furniture+'.')
    const architecture=triangles-actors-vehicles-furniture
    check(architecture<=cap.architecture,'Architecture costs '+architecture+' triangles. Keep it at or below '+cap.architecture+'.')
    for(const a of active.slice()){
      const o=byId.get(a.id)
      if(own(cityProps,o.mesh))actionSpace(site,o,a,box,active)
    }
  }
  const ids=new Map(active.filter(a=>!a.probe).map(a=>[a.id,a]))
  let links=0
  for(const a of ids.values()){
    const o=byId.get(a.id)
    for(const op of [o.primary,o.alternate,{leadsTo:o.next}]){
      if(!op?.leadsTo)continue
      const end=ids.get(op.leadsTo)
      check(end&&end.id!==car?.id&&end!==a&&gap(a,end)>=(small?1:3),a.id+' must lead to a different reachable interaction.')
      links++
    }
  }
  for(const o of walkers)if(o.to){
    const dx=o.to[0]-o.x,dz=o.to[1]-o.z,steps=Math.ceil(Math.hypot(dx,dz)/.18)
    for(let k=0;k<=steps;k++){
      const x=o.x+k*dx/steps,z=o.z+k*dz/steps
      const hit=box.find(a=>a.id!==o.id&&on(a,x,z,.34))||site.reserve.map(rect).find(a=>on(a,x,z,.34))
      check(!hit,o.id+' walk blocked by '+hit?.id+' near ['+round(x)+', '+round(z)+'].')
    }
  }
  for(const d of entries){
    const x=d.x+d.nx*1.08,z=d.z+d.nz*1.08
    const blocked=box.concat(site.reserve.map(rect)).some(a=>[.51,.8,1.08].some(k=>on(a,d.x+d.nx*k,d.z+d.nz*k,.39)))
    check(x>l+.45&&x<r-.45&&z>t+.45&&z<b-.45&&!blocked&&(!joins.length||z< -8.45),d.id+' needs clear pavement at ['+round(x)+', '+round(z)+'].')
    active.push({x,z,id:d.id,door:true})
  }
  check(active.length>0||v3&&['activities','vehicles','items','props'].some(k=>pkg.play?.[k]?.length),
    'Give the player a reachable activity such as a working door, pedestrian or usable vehicle.')
  let play,walking
  if(v3&&(!trial?.geometryOnly||own(pkg,'play'))){
    const confirm=auto=>{
      const {out,blocks,targets}=playPlan({pkg,site,box,entries,active,walkers,auto})
      if(car&&blocks.length!==box.length)checkVehicle(car,pkg.street.lanes,blocks,site)
      const n=walk(site,blocks,targets,v3,trial,inspectEdge)
      out.vehicles=out.vehicles.filter(row=>{
        if(row.unreachable)out.diagnostics.push(row.id+' · No safe approach to this bank. Open a path from the arrival.')
        return !row.unreachable
      })
      out.routes=out.routes.filter(row=>{
        if(row.unreachable)out.diagnostics.push(row.id+' · No safe walking route to this start. Clear the approach.')
        return !row.unreachable
      })
      play=out
      return n
    }
    // A suggested object cannot invalidate an authored street. If its
    // collider seals a path, remove the suggestion and repeat the proof.
    try{walking=confirm(true)}catch(error){
      if(pkg.play?.activities?.length)throw error
      walking=confirm(false)
      play.diagnostics.push('Automatic street additions skipped · '+error.message)
    }
  }else walking=walk(site,isRoom?box.concat([rect([-2.215,-2.985,-.465,-.655,'stairs']),rect([.27,-3,2.41,-2.24,'lift'])]):box,active,v3,trial)
  const result={...pkg,joins}
  const bytes=new TextEncoder().encode(JSON.stringify(result)).length
  const limit=v3?maxBytes:legacyBytes
  check(bytes<=limit,'Keep this format below '+(limit/1024)+' KiB.',v3?'file.place_limit':'file.legacy_limit')
  const stats={bytes,triangles,parts,actions:active.filter(a=>!a.probe).length,links,walkable:walking,joins:joins.length}
  if(v3){
    stats.budget={architecture:triangles-furniture-actors-vehicles,furniture,actors:{count:walkers.length,triangles:actors},
      vehicles:{count:car?1:0,triangles:vehicles},definitions:meshes.size,instances:pkg.objects.length,context:(pkg.street.context?.features||[]).reduce((n,r)=>n+backdropCost(r),0),contextCeiling:cap.context,panels:(pkg.street.panels||[]).reduce((s,p)=>s+panelBudget(p).triangles,0)}
  }
  if(repairs.length){
    const confirmed=checkPackage(result,site,false)
    return {...confirmed,repairs}
  }
  return {package:result,stats,repairs,...(play?{play}:{}),...(arrival?{arrival}:{})}
}

// The offline city assembler and the live server share the exact same gates.
import {validateCityParts} from './city-safety.js'
export const checkCityParts=(sites,parts,seams,partial=false,scale)=>validateCityParts(checkPackage,sites,parts,seams,partial,scale)

// Offline quality reports never grant publication or change map geometry.
export {reviewStreet,reviewSeams} from './quality.js'
