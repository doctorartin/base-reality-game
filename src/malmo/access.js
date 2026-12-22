// Bind entry points to the wall drawings, rather than to feature centroids.
// Coordinates are east/south in the drawing and world x/z at the game API.
import {entry} from '../entrances.js'
import {inside} from '../stockholm/streets.js'
import {elevation} from './detail.js'
import {xz,es,bearing,edge} from './places.js'
import {landing} from './roofs.js'
const {abs,min,max,sin,cos,hypot,floor,round}=Math
const key=(u,v)=>floor(u/32)+floor(v/32)*1024
export function entrances(nav,roads){
  const test=(x,z,r)=>nav.test(x,z,1.76,.11,r,null,true)
  const grid=new Map(),catalog=new Map()
  function register(q,list){
    q.entries=list
    for(const d of list){
      catalog.set(d.slot,d)
      const k=key(d.x,d.z)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(d)
    }
  }
  function visit(b,q,build,near){
    if(!near||!q.ring||q.old||q.base>.58||q.h<2.1)return build(b,q,near)
    if(q.entries){
      build(b,q,near)
      if(q.service)service(b,...q.service)
      return
    }
    const candidates=[],panels=[]
    b.door=(pt,a,y,w,h,kind)=>{
      if(y<-.25||y>1.18||w<.46||h<1.46||!Number.isFinite(pt[0]+pt[1]+a+w+h+y))return
      ;(kind==='panel'?panels:candidates).push([pt,a,y,w,h])
    }
    build(b,q,near)
    b.door=null
    const list=[]
    function tryEntry([pt,a,y,w,h],forced=false){
      const [u,v]=pt,[x,z]=xz(u,v)
      const nx=sin(a+bearing),nz=cos(a+bearing)
      if(edge(x,z)<.18||list.some(d=>hypot(d.x-x,d.z-z)<min(.94,max(.61,w*.5))))return
      let lip=.15
      // Account for recessed entrances and Turning Torso's glass drum.
      for(;lip<=3.35;lip+=.21){
        const d=lip+.64
        const hit=test(u+sin(a)*d,v+cos(a)*d,.305)
        if(!hit)break
        if(hit.house&&hit.house!==q||hit.prop)return
      }
      if(lip>3.35||edge(x+nx*(lip+.64),z+nz*(lip+.64))<.32)return
      const heading=roads.road(u,v,false,true)
      const door=entry(q.name||heading?.name||'Malmö',x,z,nx,nz,max(.91,min(4.5,w)),min(4.9,h),lip,max(.015,y))
      door.slot='mma.'+q.id+'.'+round(u*100)+'.'+round(v*100)
      door.packageDoor=true
      door.district=q
      door.approximate=forced
      list.push(door)
      return door
    }
    for(const c of candidates)tryEntry(c)
    if(q.custom)for(const c of panels)tryEntry(c)
    if(!list.length){
      // A street-facing service entrance for otherwise solid ground floors.
      // Prefer the nearest real street, never open into a party wall, a
      // water polygon or a protected approach.
      const options=[]
      for(let j=0,k=q.ring.length-1;j<q.ring.length;k=j++){
        const f=elevation(b,q.ring[j],q.ring[k])
        if(f.w<1.23)continue
        for(const t of f.w>4?[.5,.23,.77]:[.5]){
          const u=f.w*t,pt=f.pt(u,.167),at=f.pt(u,1.23)
          if(inside(q.ring,...at)||test(...at,.38))continue
          const road=roads.road(...at)
          options.push({f,u,pt,cost:(road?0:20)-min(12,f.w)+(t===.5?0:1),args:[q.ring[j],q.ring[k],u]})
        }
      }
      options.sort((a,b)=>a.cost-b.cost)
      for(const row of options)if(tryEntry([row.pt,row.f.angle,.04,1.14,2.1],true)){
        q.service=row.args
        service(b,...row.args)
        break
      }
    }
    register(q,list)
  }
  function service(b,start,end,u){
    const f=elevation(b,start,end)
    f.box(u,1.09,1.173,2.17,.23,0x443832,.09)
    f.panel(u-.49,.069,.98,1.981,0x424844,.211)
    f.panel(u-.391,1.023,.782,.913,0x334049,.216)
    f.box(u+.36,.937,.115,.029,.064,0xc0ad87,.23)
  }
  let bx,bz,count,near=[]
  function nearby(player,base){
    const x=floor(player.x/32),z=floor(player.z/32)
    if(bx===x&&bz===z&&count===catalog.size&&near.base===base.length)return near
    bx=x;bz=z;count=catalog.size
    near=base.slice();near.base=base.length
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const rows=grid.get(i+j*1024)
      if(rows)near.push(...rows.filter(d=>!d.district.covered))
    }
    return near
  }
  return {visit,catalog,nearby,refresh(){bx=null},landing}
}
